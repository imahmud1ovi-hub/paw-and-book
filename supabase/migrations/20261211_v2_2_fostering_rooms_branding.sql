-- ============================================================================
-- Paw&Book Migration: v2.2
-- Features:
--   1. Shop Branding: compact logo_url, public shop_phone (Call button),
--      map_address + map_url (Map location sharing), social_links (JSONB)
--   2. Services: service_type (grooming / walking / sitting / fostering / other),
--      service_note, pricing_unit (per_session / per_day),
--      per-pet custom pricing (price_dog, price_cat, price_other)
--   3. Fostering / Sitting Rooms & Hall-Seat Cell Booking (`public.boarding_rooms`)
--      with AC/Non-AC, Premium/Economy, total_cells, blocked_cells, per-pet rates
--   4. Multi-day booking support on `public.bookings` + overlap-safe RPCs
--
-- Safe & idempotent: preserves all existing data, RLS, trial, 500/mo limit,
-- Telegram notifications, v2 reports/staff/expenses, and admin panel.
-- ============================================================================

-- 1. Shop branding, contact phone, map location, and social media links
alter table public.businesses
  add column if not exists logo_url text not null default '',
  add column if not exists shop_phone text not null default '',
  add column if not exists map_address text not null default '',
  add column if not exists map_url text not null default '',
  add column if not exists social_links jsonb not null default '{}'::jsonb;

-- 2. Service categories, custom note, per-day pricing unit, and per-pet pricing
alter table public.services
  add column if not exists service_type text not null default 'grooming',
  add column if not exists service_note text not null default '',
  add column if not exists pricing_unit text not null default 'per_session',
  add column if not exists price_dog numeric(10, 2),
  add column if not exists price_cat numeric(10, 2),
  add column if not exists price_other numeric(10, 2);

alter table public.services
  drop constraint if exists services_service_type_check;
alter table public.services
  add constraint services_service_type_check
  check (service_type in ('grooming', 'walking', 'sitting', 'fostering', 'other'));

alter table public.services
  drop constraint if exists services_pricing_unit_check;
alter table public.services
  add constraint services_pricing_unit_check
  check (pricing_unit in ('per_session', 'per_day'));

-- 3. Fostering / Sitting Rooms & Cells (Hall-Seat Booking Grid)
create table if not exists public.boarding_rooms (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  ac_type text not null default 'ac' check (ac_type in ('ac', 'non_ac')),
  room_tier text not null default 'economy' check (room_tier in ('premium', 'economy')),
  cell_prefix text not null default 'R',
  total_cells integer not null default 4 check (total_cells >= 1 and total_cells <= 100),
  blocked_cells integer[] not null default '{}',
  price_per_day numeric(10, 2) not null default 0 check (price_per_day >= 0),
  price_dog numeric(10, 2) check (price_dog is null or price_dog >= 0),
  price_cat numeric(10, 2) check (price_cat is null or price_cat >= 0),
  price_other numeric(10, 2) check (price_other is null or price_other >= 0),
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_boarding_rooms_business_id
  on public.boarding_rooms(business_id, created_at asc);

grant select on table public.boarding_rooms to anon;
grant select, insert, update, delete on table public.boarding_rooms to authenticated;
grant all privileges on table public.boarding_rooms to service_role;

alter table public.boarding_rooms enable row level security;

drop policy if exists "Public can view active boarding rooms" on public.boarding_rooms;
create policy "Public can view active boarding rooms"
  on public.boarding_rooms for select
  using (is_active = true or auth.uid() = business_id);

drop policy if exists "Owners can manage own boarding rooms" on public.boarding_rooms;
create policy "Owners can manage own boarding rooms"
  on public.boarding_rooms for all
  using (auth.uid() = business_id)
  with check (auth.uid() = business_id);

-- 4. Multi-day stay & room cell columns on bookings
alter table public.bookings
  add column if not exists check_in_date date,
  add column if not exists check_out_date date,
  add column if not exists total_days integer not null default 1,
  add column if not exists room_id uuid references public.boarding_rooms(id) on delete set null,
  add column if not exists cell_number integer,
  add column if not exists room_label text not null default '',
  add column if not exists service_note text not null default '';

create index if not exists idx_bookings_room_dates
  on public.bookings(business_id, room_id, check_in_date, check_out_date)
  where room_id is not null and status <> 'cancelled';

-- 5. Privacy-safe public RPC: returns only booked (room_id, cell_number) for date range
create or replace function public.get_booked_room_cells(
  p_business_id uuid,
  p_check_in date,
  p_check_out date
)
returns table (
  room_id uuid,
  cell_number integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_end date;
begin
  -- Treat same-day check-in/check-out as a 1-day stay [p_check_in, p_check_in + 1)
  v_end := greatest(p_check_out, p_check_in + 1);

  return query
  select b.room_id, b.cell_number
  from public.bookings b
  where b.business_id = p_business_id
    and b.room_id is not null
    and b.cell_number is not null
    and b.status <> 'cancelled'
    and coalesce(b.check_in_date, b.booking_date) < v_end
    and greatest(
      coalesce(b.check_out_date, coalesce(b.check_in_date, b.booking_date) + 1),
      coalesce(b.check_in_date, b.booking_date) + 1
    ) > p_check_in;
end;
$$;

grant execute on function public.get_booked_room_cells(uuid, date, date)
  to anon, authenticated, service_role;

-- Update get_booked_slots so multi-day fostering/boarding stays don't block hourly grooming slots
create or replace function public.get_booked_slots(
  p_business_id uuid,
  p_booking_date date
)
returns table (
  start_time time,
  end_time time
)
language sql
security definer
set search_path = public
as $$
  select b.start_time, b.end_time
  from public.bookings b
  join public.services s on s.id = b.service_id
  where b.business_id = p_business_id
    and b.booking_date = p_booking_date
    and b.status <> 'cancelled'
    and coalesce(s.pricing_unit, 'per_session') = 'per_session'
  order by b.start_time;
$$;

grant execute on function public.get_booked_slots(uuid, date)
  to anon, authenticated, service_role;

-- 6. Upgrade create_public_booking RPC (supports per-pet pricing, multi-day fostering,
--    room cell lock + double-booking prevention, and custom service notes while
--    preserving full backward compatibility for regular hourly bookings)
drop function if exists public.create_public_booking(
  text, uuid, date, time, text, text, text, text, text, text, text, text, text
);
drop function if exists public.create_public_booking(
  text, uuid, date, time, text, text, text, text, text, text, text, text, text,
  date, date, uuid, integer, text
);

create or replace function public.create_public_booking(
  p_business_slug text,
  p_service_id uuid,
  p_booking_date date,
  p_start_time time,
  p_owner_name text,
  p_phone text,
  p_address text,
  p_contact_note text,
  p_pet_name text,
  p_pet_type text,
  p_vaccine_info text,
  p_allergies text,
  p_notes text,
  p_check_in_date date default null,
  p_check_out_date date default null,
  p_room_id uuid default null,
  p_cell_number integer default null,
  p_service_note text default ''
)
returns table (
  booking_id uuid,
  business_name text,
  service_name text,
  price numeric,
  start_time time,
  end_time time,
  check_in_date date,
  check_out_date date,
  total_days integer,
  room_label text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_business public.businesses%rowtype;
  v_service public.services%rowtype;
  v_room public.boarding_rooms%rowtype;
  v_hours public.working_hours%rowtype;
  v_effective_booking_date date;
  v_check_in date;
  v_check_out date;
  v_stay_end date;
  v_total_days integer := 1;
  v_start_time time;
  v_end_time time;
  v_day_of_week smallint;
  v_customer_id uuid;
  v_booking_id uuid;
  v_clean_phone text;
  v_phone_digits text;
  v_clean_pet_type text;
  v_pet_lower text;
  v_monthly_count integer;
  v_unit_price numeric(10, 2);
  v_final_price numeric(10, 2);
  v_room_label text := '';
  v_final_service_note text := '';
  v_ac_label text;
  v_tier_label text;
begin
  if trim(coalesce(p_owner_name, '')) = '' or trim(coalesce(p_pet_name, '')) = '' then
    raise exception 'Owner name and pet name are required.';
  end if;

  v_clean_pet_type := coalesce(nullif(trim(coalesce(p_pet_type, '')), ''), 'Dog');
  v_pet_lower := lower(v_clean_pet_type);

  v_clean_phone := trim(coalesce(p_phone, ''));
  v_phone_digits := regexp_replace(v_clean_phone, '[^0-9]', '', 'g');
  if v_clean_phone = '' or left(v_clean_phone, 1) <> '+' or length(v_phone_digits) < 7 or length(v_phone_digits) > 15 then
    raise exception 'Please enter a valid international phone number (e.g. +351 912 345 678).';
  end if;

  select * into v_business
  from public.businesses
  where slug = p_business_slug
  for update;

  if not found then
    raise exception 'Business not found.';
  end if;

  if v_business.subscription_status in ('suspended', 'expired', 'past_due')
     or (v_business.subscription_status = 'trial' and now() >= v_business.trial_ends_at) then
    raise exception 'This shop is paused and cannot accept new bookings right now.';
  end if;

  select * into v_service
  from public.services
  where id = p_service_id
    and business_id = v_business.id
    and is_active = true;

  if not found then
    raise exception 'Selected service is not available.';
  end if;

  -- Determine effective booking date (check_in_date for multi-day stays)
  if v_service.pricing_unit = 'per_day' or p_check_in_date is not null then
    v_check_in := coalesce(p_check_in_date, p_booking_date);
    v_check_out := coalesce(p_check_out_date, v_check_in + 1);
    if v_check_out < v_check_in then
      raise exception 'Check-out date must be on or after check-in date.';
    end if;
    v_total_days := greatest(1, (v_check_out - v_check_in));
    if v_total_days > 365 then
      raise exception 'Stay duration cannot exceed 365 days per booking.';
    end if;
    v_effective_booking_date := v_check_in;
    v_stay_end := greatest(v_check_out, v_check_in + 1);
  else
    v_effective_booking_date := p_booking_date;
    v_check_in := null;
    v_check_out := null;
    v_total_days := 1;
  end if;

  -- Enforce monthly booking limit (500/month default)
  select count(*)::integer into v_monthly_count
  from public.bookings b
  where b.business_id = v_business.id
    and b.status <> 'cancelled'
    and b.booking_date >= date_trunc('month', v_effective_booking_date)::date
    and b.booking_date < (date_trunc('month', v_effective_booking_date) + interval '1 month')::date;

  if v_monthly_count >= v_business.max_bookings_per_month then
    raise exception 'You''ve reached % bookings this month — contact Paw&Book to increase your limit.', v_business.max_bookings_per_month;
  end if;

  v_day_of_week := extract(dow from v_effective_booking_date)::smallint;

  select * into v_hours
  from public.working_hours
  where business_id = v_business.id
    and day_of_week = v_day_of_week;

  -- Resolve pet-type price for service
  if v_pet_lower = 'dog' then
    v_unit_price := coalesce(v_service.price_dog, v_service.price);
  elsif v_pet_lower = 'cat' then
    v_unit_price := coalesce(v_service.price_cat, v_service.price);
  else
    v_unit_price := coalesce(v_service.price_other, v_service.price);
  end if;

  if v_service.pricing_unit = 'per_day' then
    -- Multi-day fostering / sitting booking
    if found and v_hours.is_open then
      v_start_time := coalesce(p_start_time, v_hours.open_time);
      v_end_time := v_hours.close_time;
    else
      v_start_time := coalesce(p_start_time, '09:00'::time);
      v_end_time := '18:00'::time;
    end if;

    -- Optional room / cell validation & lock
    if p_room_id is not null then
      select * into v_room
      from public.boarding_rooms
      where id = p_room_id
        and business_id = v_business.id
        and is_active = true
      for update;

      if not found then
        raise exception 'Selected room is no longer available.';
      end if;

      if p_cell_number is null or p_cell_number < 1 or p_cell_number > v_room.total_cells then
        raise exception 'Please select a valid room cell.';
      end if;

      if p_cell_number = any(v_room.blocked_cells) then
        raise exception 'That room cell is currently unavailable. Please pick another cell.';
      end if;

      if exists (
        select 1
        from public.bookings b
        where b.business_id = v_business.id
          and b.room_id = v_room.id
          and b.cell_number = p_cell_number
          and b.status <> 'cancelled'
          and coalesce(b.check_in_date, b.booking_date) < v_stay_end
          and greatest(
            coalesce(b.check_out_date, coalesce(b.check_in_date, b.booking_date) + 1),
            coalesce(b.check_in_date, b.booking_date) + 1
          ) > v_check_in
      ) then
        raise exception 'That room cell was just booked for those dates. Please pick another available cell.';
      end if;

      -- Use room's pet-specific daily rate if configured (> 0)
      if v_pet_lower = 'dog' and coalesce(v_room.price_dog, v_room.price_per_day) > 0 then
        v_unit_price := coalesce(v_room.price_dog, v_room.price_per_day);
      elsif v_pet_lower = 'cat' and coalesce(v_room.price_cat, v_room.price_per_day) > 0 then
        v_unit_price := coalesce(v_room.price_cat, v_room.price_per_day);
      elsif v_pet_lower not in ('dog', 'cat') and coalesce(v_room.price_other, v_room.price_per_day) > 0 then
        v_unit_price := coalesce(v_room.price_other, v_room.price_per_day);
      elsif v_room.price_per_day > 0 then
        v_unit_price := v_room.price_per_day;
      end if;

      v_ac_label := case when v_room.ac_type = 'ac' then 'AC' else 'Non-AC' end;
      v_tier_label := case when v_room.room_tier = 'premium' then 'Premium' else 'Economy' end;
      v_room_label := v_room.name || ' (' || v_ac_label || ' • ' || v_tier_label || ') — Cell ' || v_room.cell_prefix || '-' || p_cell_number::text;
    end if;

    v_final_price := round((v_unit_price * v_total_days)::numeric, 2);
  else
    -- Standard single-session booking (Grooming, Walking, standard Sitting, Other)
    if not found or not v_hours.is_open then
      raise exception 'This business is closed on the selected day.';
    end if;

    v_start_time := p_start_time;
    v_end_time := (p_start_time + make_interval(mins => v_service.duration_minutes))::time;

    if v_start_time < v_hours.open_time or v_end_time > v_hours.close_time or v_end_time <= v_start_time then
      raise exception 'Selected time is outside working hours.';
    end if;

    if exists (
      select 1
      from public.bookings b
      join public.services s on s.id = b.service_id
      where b.business_id = v_business.id
        and b.booking_date = v_effective_booking_date
        and b.status <> 'cancelled'
        and s.pricing_unit = 'per_session'
        and b.start_time < v_end_time
        and b.end_time > v_start_time
    ) then
      raise exception 'That time slot was just booked. Please pick another time.';
    end if;

    v_final_price := round(v_unit_price::numeric, 2);
  end if;

  v_final_service_note := trim(coalesce(nullif(trim(coalesce(p_service_note, '')), ''), v_service.service_note, ''));

  insert into public.customers (
    business_id,
    owner_name,
    phone,
    address,
    contact_note,
    pet_name,
    pet_type,
    vaccine_info,
    allergies,
    notes
  )
  values (
    v_business.id,
    trim(p_owner_name),
    v_clean_phone,
    trim(coalesce(p_address, '')),
    trim(coalesce(p_contact_note, '')),
    trim(p_pet_name),
    v_clean_pet_type,
    trim(coalesce(p_vaccine_info, '')),
    trim(coalesce(p_allergies, '')),
    trim(coalesce(p_notes, ''))
  )
  returning id into v_customer_id;

  insert into public.bookings (
    business_id,
    service_id,
    customer_id,
    booking_date,
    start_time,
    end_time,
    price_at_booking,
    phone,
    address,
    pet_type,
    check_in_date,
    check_out_date,
    total_days,
    room_id,
    cell_number,
    room_label,
    service_note,
    status,
    payment_status,
    is_seen
  )
  values (
    v_business.id,
    v_service.id,
    v_customer_id,
    v_effective_booking_date,
    v_start_time,
    v_end_time,
    v_final_price,
    v_clean_phone,
    trim(coalesce(p_address, '')),
    v_clean_pet_type,
    v_check_in,
    v_check_out,
    v_total_days,
    case when v_service.pricing_unit = 'per_day' then p_room_id else null end,
    case when v_service.pricing_unit = 'per_day' then p_cell_number else null end,
    v_room_label,
    v_final_service_note,
    'confirmed',
    'unpaid',
    false
  )
  returning id into v_booking_id;

  return query
  select
    v_booking_id,
    v_business.name,
    v_service.name,
    v_final_price,
    v_start_time,
    v_end_time,
    v_check_in,
    v_check_out,
    v_total_days,
    v_room_label;
end;
$$;

grant execute on function public.create_public_booking(
  text, uuid, date, time, text, text, text, text, text, text, text, text, text,
  date, date, uuid, integer, text
) to anon, authenticated, service_role;

-- Ensure service_role always has privileges across public schema
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
