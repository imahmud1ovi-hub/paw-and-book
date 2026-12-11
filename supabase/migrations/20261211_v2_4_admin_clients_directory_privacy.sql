-- ============================================================================
-- Paw&Book Migration: v2.4
-- Features:
--   1. Provider profile location & privacy opt-ins:
--      owner_name, country, region_city, area (no exact GPS),
--      public_listing_opt_in (default false), publish_phone_opt_in (default false),
--      provider_consent_accepted_at
--   2. Client email (optional) + booking_consent_accepted_at on public.customers
--   3. Admin audit logs (`public.admin_audit_logs`) for masked PII reveal,
--      CSV exports, and client data export/delete requests
--   4. Admin-only SECURITY DEFINER RPCs:
--      admin_list_providers, admin_list_clients, admin_log_audit_event,
--      admin_list_audit_logs, admin_export_client_data, admin_delete_client_data
--   5. Public aggregate counts & opt-in directory RPCs:
--      get_public_directory_counts, get_public_provider_directory
--
-- Safe & idempotent: preserves all existing data, RLS, v1–v2.3 features.
-- ============================================================================

-- 1. Provider profile fields on public.businesses
alter table public.businesses
  add column if not exists owner_name text not null default '',
  add column if not exists country text not null default '',
  add column if not exists region_city text not null default '',
  add column if not exists area text not null default '',
  add column if not exists public_listing_opt_in boolean not null default false,
  add column if not exists publish_phone_opt_in boolean not null default false,
  add column if not exists provider_consent_accepted_at timestamptz;

create index if not exists idx_businesses_location_public
  on public.businesses(country, region_city, public_listing_opt_in);

-- 2. Optional client email + booking consent timestamp on public.customers
alter table public.customers
  add column if not exists email text not null default '',
  add column if not exists booking_consent_accepted_at timestamptz;

-- 3. Admin audit log table (strictly admin-only via SECURITY DEFINER RPCs)
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null,
  admin_email text not null,
  action text not null,
  target_type text not null,
  target_id text not null default '',
  detail text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_audit_logs_created_at
  on public.admin_audit_logs(created_at desc);

alter table public.admin_audit_logs enable row level security;
revoke all on table public.admin_audit_logs from anon, authenticated;
grant all privileges on table public.admin_audit_logs to service_role;

-- 4. Update create_public_booking RPC to accept optional p_client_email + p_consent_accepted
drop function if exists public.create_public_booking(
  text, uuid, date, time, text, text, text, text, text, text, text, text, text,
  date, date, uuid, integer, text
);
drop function if exists public.create_public_booking(
  text, uuid, date, time, text, text, text, text, text, text, text, text, text,
  date, date, uuid, integer, text, text, boolean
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
  p_service_note text default '',
  p_client_email text default '',
  p_consent_accepted boolean default true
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
  if not coalesce(p_consent_accepted, false) then
    raise exception 'Please agree to share your name and phone with this shop for your booking.';
  end if;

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

  if v_pet_lower = 'dog' then
    v_unit_price := coalesce(v_service.price_dog, v_service.price);
  elsif v_pet_lower = 'cat' then
    v_unit_price := coalesce(v_service.price_cat, v_service.price);
  else
    v_unit_price := coalesce(v_service.price_other, v_service.price);
  end if;

  if v_service.pricing_unit = 'per_day' then
    if found and v_hours.is_open then
      v_start_time := coalesce(p_start_time, v_hours.open_time);
      v_end_time := v_hours.close_time;
    else
      v_start_time := coalesce(p_start_time, '09:00'::time);
      v_end_time := '18:00'::time;
    end if;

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
    email,
    address,
    contact_note,
    pet_name,
    pet_type,
    vaccine_info,
    allergies,
    notes,
    booking_consent_accepted_at
  )
  values (
    v_business.id,
    trim(p_owner_name),
    v_clean_phone,
    lower(trim(coalesce(p_client_email, ''))),
    trim(coalesce(p_address, '')),
    trim(coalesce(p_contact_note, '')),
    trim(p_pet_name),
    v_clean_pet_type,
    trim(coalesce(p_vaccine_info, '')),
    trim(coalesce(p_allergies, '')),
    trim(coalesce(p_notes, '')),
    now()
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
  date, date, uuid, integer, text, text, boolean
) to anon, authenticated, service_role;

-- 5. Admin RPC: /admin/providers list (admin-only)
create or replace function public.admin_list_providers()
returns table (
  id uuid,
  name text,
  slug text,
  owner_name text,
  shop_phone text,
  owner_email text,
  notification_email text,
  country text,
  region_city text,
  area text,
  public_listing_opt_in boolean,
  publish_phone_opt_in boolean,
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  subscription_status text,
  clients_count integer,
  bookings_count integer,
  bookings_this_month integer,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.admin_check_access() then
    raise exception 'Forbidden: admin access only.';
  end if;

  return query
  select
    b.id,
    b.name,
    b.slug,
    b.owner_name,
    b.shop_phone,
    b.owner_email,
    b.notification_email,
    b.country,
    b.region_city,
    b.area,
    b.public_listing_opt_in,
    b.publish_phone_opt_in,
    b.trial_started_at,
    b.trial_ends_at,
    b.subscription_status,
    (
      select count(*)::integer
      from public.customers c
      where c.business_id = b.id
    ) as clients_count,
    (
      select count(*)::integer
      from public.bookings bk
      where bk.business_id = b.id
        and bk.status <> 'cancelled'
    ) as bookings_count,
    (
      select count(*)::integer
      from public.bookings bk
      where bk.business_id = b.id
        and bk.status <> 'cancelled'
        and bk.booking_date >= date_trunc('month', current_date)::date
        and bk.booking_date < (date_trunc('month', current_date) + interval '1 month')::date
    ) as bookings_this_month,
    b.created_at
  from public.businesses b
  order by b.created_at desc;
end;
$$;

grant execute on function public.admin_list_providers() to authenticated;

-- 6. Admin RPC: /admin/clients list (admin-only, never visible to other providers)
create or replace function public.admin_list_clients()
returns table (
  customer_id uuid,
  client_name text,
  phone text,
  email text,
  country text,
  region_city text,
  area text,
  provider_id uuid,
  provider_name text,
  provider_slug text,
  pet_name text,
  pet_type text,
  total_bookings integer,
  last_booking_date date,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.admin_check_access() then
    raise exception 'Forbidden: admin access only.';
  end if;

  return query
  select
    c.id as customer_id,
    c.owner_name as client_name,
    c.phone,
    c.email,
    b.country,
    b.region_city,
    b.area,
    b.id as provider_id,
    b.name as provider_name,
    b.slug as provider_slug,
    c.pet_name,
    c.pet_type,
    (
      select count(*)::integer
      from public.bookings bk
      where bk.customer_id = c.id
        and bk.status <> 'cancelled'
    ) as total_bookings,
    (
      select max(bk.booking_date)
      from public.bookings bk
      where bk.customer_id = c.id
    ) as last_booking_date,
    c.created_at
  from public.customers c
  join public.businesses b on b.id = c.business_id
  order by coalesce(b.country, ''), coalesce(b.region_city, ''), b.name, c.created_at desc;
end;
$$;

grant execute on function public.admin_list_clients() to authenticated;

-- 7. Admin RPCs: Audit log write + read
create or replace function public.admin_log_audit_event(
  p_action text,
  p_target_type text,
  p_target_id text default '',
  p_detail text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_email text;
  v_id uuid;
begin
  if not public.admin_check_access() then
    raise exception 'Forbidden: admin access only.';
  end if;

  select coalesce(email, '') into v_admin_email
  from auth.users
  where id = auth.uid();

  insert into public.admin_audit_logs (
    admin_user_id,
    admin_email,
    action,
    target_type,
    target_id,
    detail
  )
  values (
    auth.uid(),
    coalesce(v_admin_email, ''),
    trim(coalesce(p_action, 'view')),
    trim(coalesce(p_target_type, 'unknown')),
    trim(coalesce(p_target_id, '')),
    trim(coalesce(p_detail, ''))
  )
  returning id into v_id;

  return v_id;
end;
$$;

grant execute on function public.admin_log_audit_event(text, text, text, text) to authenticated;

create or replace function public.admin_list_audit_logs(p_limit integer default 40)
returns table (
  id uuid,
  admin_email text,
  action text,
  target_type text,
  target_id text,
  detail text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.admin_check_access() then
    raise exception 'Forbidden: admin access only.';
  end if;

  return query
  select
    l.id,
    l.admin_email,
    l.action,
    l.target_type,
    l.target_id,
    l.detail,
    l.created_at
  from public.admin_audit_logs l
  order by l.created_at desc
  limit greatest(1, least(coalesce(p_limit, 40), 200));
end;
$$;

grant execute on function public.admin_list_audit_logs(integer) to authenticated;

-- 8. Admin RPCs: Client Data Export & Deletion Request Handling (privacy compliance)
create or replace function public.admin_export_client_data(p_customer_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer jsonb;
  v_bookings jsonb;
  v_owner_name text;
begin
  if not public.admin_check_access() then
    raise exception 'Forbidden: admin access only.';
  end if;

  select to_jsonb(c), c.owner_name into v_customer, v_owner_name
  from public.customers c
  where c.id = p_customer_id;

  if v_customer is null then
    raise exception 'Client record not found.';
  end if;

  select coalesce(jsonb_agg(to_jsonb(bk) order by bk.created_at desc), '[]'::jsonb)
  into v_bookings
  from public.bookings bk
  where bk.customer_id = p_customer_id;

  perform public.admin_log_audit_event(
    'export_client_data',
    'client',
    p_customer_id::text,
    'Exported JSON data package for ' || coalesce(v_owner_name, 'client')
  );

  return jsonb_build_object(
    'exported_at', now(),
    'customer', v_customer,
    'bookings', v_bookings
  );
end;
$$;

grant execute on function public.admin_export_client_data(uuid) to authenticated;

create or replace function public.admin_delete_client_data(p_customer_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_name text;
begin
  if not public.admin_check_access() then
    raise exception 'Forbidden: admin access only.';
  end if;

  select owner_name into v_owner_name
  from public.customers
  where id = p_customer_id;

  if v_owner_name is null then
    raise exception 'Client record not found.';
  end if;

  delete from public.bookings where customer_id = p_customer_id;
  delete from public.customers where id = p_customer_id;

  perform public.admin_log_audit_event(
    'delete_client_data',
    'client',
    p_customer_id::text,
    'Deleted client & booking records for ' || v_owner_name
  );

  return v_owner_name;
end;
$$;

grant execute on function public.admin_delete_client_data(uuid) to authenticated;

-- 9. Public Aggregate Provider Counts (privacy-safe: counts ONLY, never personal data)
create or replace function public.get_public_directory_counts()
returns table (
  country text,
  region_city text,
  provider_count integer,
  listed_count integer
)
language sql
security definer
set search_path = public
as $$
  select
    trim(b.country) as country,
    trim(b.region_city) as region_city,
    count(*)::integer as provider_count,
    count(*) filter (where b.public_listing_opt_in = true)::integer as listed_count
  from public.businesses b
  where b.subscription_status in ('trial', 'active')
    and (b.subscription_status <> 'trial' or now() < b.trial_ends_at)
  group by trim(b.country), trim(b.region_city)
  order by provider_count desc, country asc, region_city asc;
$$;

grant execute on function public.get_public_directory_counts() to anon, authenticated, service_role;

-- 10. Public Directory RPC: ONLY public_listing_opt_in = true providers!
--     NEVER returns owner_email, notification_email, or exact home map_address.
--     Returns shop_phone ONLY when publish_phone_opt_in = true.
create or replace function public.get_public_provider_directory()
returns table (
  id uuid,
  name text,
  slug text,
  logo_url text,
  currency text,
  country text,
  region_city text,
  area text,
  public_phone text,
  starting_price numeric,
  services jsonb,
  photos jsonb
)
language sql
security definer
set search_path = public
as $$
  select
    b.id,
    b.name,
    b.slug,
    b.logo_url,
    b.currency,
    b.country,
    b.region_city,
    b.area,
    case when b.publish_phone_opt_in = true then b.shop_phone else '' end as public_phone,
    (
      select min(s.price)
      from public.services s
      where s.business_id = b.id
        and s.is_active = true
    ) as starting_price,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', s.id,
            'name', s.name,
            'price', s.price,
            'service_type', s.service_type,
            'pricing_unit', s.pricing_unit
          )
          order by s.price asc, s.created_at asc
        )
        from public.services s
        where s.business_id = b.id
          and s.is_active = true
      ),
      '[]'::jsonb
    ) as services,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', m.id,
            'public_url', m.public_url,
            'caption', m.caption,
            'category', m.category
          )
          order by m.created_at desc
        )
        from (
          select id, public_url, caption, category, created_at
          from public.business_media
          where business_id = b.id
            and media_type = 'image'
          order by created_at desc
          limit 4
        ) m
      ),
      '[]'::jsonb
    ) as photos
  from public.businesses b
  where b.public_listing_opt_in = true
    and b.subscription_status in ('trial', 'active')
    and (b.subscription_status <> 'trial' or now() < b.trial_ends_at)
  order by b.created_at desc;
$$;

grant execute on function public.get_public_provider_directory() to anon, authenticated, service_role;

grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
