-- ============================================================================
-- Paw&Book Migration: v1.0 MVP -> v1.1 + v1.2
-- Safe & idempotent: keeps all existing businesses, services, hours, customers,
-- and bookings intact without deleting any data.
-- Paste into Supabase SQL Editor -> New snippet -> Run.
-- ============================================================================

-- 1. Businesses: notification email, 50-day free trial, subscription, limits
alter table public.businesses
  add column if not exists owner_email text not null default '',
  add column if not exists notification_email text not null default '',
  add column if not exists trial_started_at timestamptz not null default now(),
  add column if not exists trial_ends_at timestamptz not null default (now() + interval '50 days'),
  add column if not exists subscription_status text not null default 'trial',
  add column if not exists paddle_customer_id text,
  add column if not exists max_bookings_per_month integer not null default 500,
  add column if not exists max_services integer not null default 50,
  add column if not exists max_customers integer not null default 1000;

-- Backfill owner_email & notification_email from auth.users for existing businesses
update public.businesses b
set
  owner_email = coalesce(nullif(b.owner_email, ''), u.email, ''),
  notification_email = coalesce(nullif(b.notification_email, ''), u.email, '')
from auth.users u
where b.id = u.id
  and (b.owner_email = '' or b.notification_email = '');

-- Ensure subscription_status check constraint exists
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'businesses_subscription_status_check'
  ) then
    alter table public.businesses
      add constraint businesses_subscription_status_check
      check (subscription_status in ('trial', 'active', 'past_due', 'expired', 'suspended'));
  end if;
end $$;

-- 2. Customers: phone + address (private to shop owner via RLS)
alter table public.customers
  add column if not exists phone text not null default '',
  add column if not exists address text not null default '';

-- 3. Bookings: phone + address + is_seen (in-app "New" badge)
alter table public.bookings
  add column if not exists phone text not null default '',
  add column if not exists address text not null default '',
  add column if not exists is_seen boolean not null default false;

create index if not exists idx_bookings_business_created
  on public.bookings(business_id, created_at desc);

-- 4. Enable Realtime on bookings for live in-app dashboard notifications
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'bookings'
  ) then
    alter publication supabase_realtime add table public.bookings;
  end if;
end $$;

-- 5. Confirm grants remain strict (anon can NEVER read customers or bookings)
grant usage on schema public to anon, authenticated;
grant select on table public.businesses to anon;
grant select on table public.services to anon;
grant select on table public.working_hours to anon;
grant select, insert, update, delete on table public.businesses to authenticated;
grant select, insert, update, delete on table public.services to authenticated;
grant select, insert, update, delete on table public.working_hours to authenticated;
grant select, insert, update, delete on table public.customers to authenticated;
grant select, insert, update, delete on table public.bookings to authenticated;

-- 6. Safe public monthly usage helper (returns counts only, zero customer data)
create or replace function public.get_monthly_booking_usage(
  p_business_id uuid,
  p_for_date date default current_date
)
returns table (
  monthly_count integer,
  max_bookings_per_month integer
)
language sql
security definer
set search_path = public
as $$
  select
    (
      select count(*)::integer
      from public.bookings b
      where b.business_id = p_business_id
        and b.status <> 'cancelled'
        and b.booking_date >= date_trunc('month', p_for_date)::date
        and b.booking_date < (date_trunc('month', p_for_date) + interval '1 month')::date
    ) as monthly_count,
    bus.max_bookings_per_month
  from public.businesses bus
  where bus.id = p_business_id;
$$;

grant execute on function public.get_monthly_booking_usage(uuid, date) to anon, authenticated;

-- 7. Update create_public_booking RPC with phone+address, paused check, and 500/month cap
drop function if exists public.create_public_booking(
  text, uuid, date, time, text, text, text, text, text, text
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
  p_vaccine_info text,
  p_allergies text,
  p_notes text
)
returns table (
  booking_id uuid,
  business_name text,
  service_name text,
  price numeric,
  start_time time,
  end_time time
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_business public.businesses%rowtype;
  v_service public.services%rowtype;
  v_hours public.working_hours%rowtype;
  v_end_time time;
  v_day_of_week smallint;
  v_customer_id uuid;
  v_booking_id uuid;
  v_clean_phone text;
  v_phone_digits text;
  v_monthly_count integer;
begin
  if trim(coalesce(p_owner_name, '')) = '' or trim(coalesce(p_pet_name, '')) = '' then
    raise exception 'Owner name and pet name are required.';
  end if;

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

  select count(*)::integer into v_monthly_count
  from public.bookings b
  where b.business_id = v_business.id
    and b.status <> 'cancelled'
    and b.booking_date >= date_trunc('month', p_booking_date)::date
    and b.booking_date < (date_trunc('month', p_booking_date) + interval '1 month')::date;

  if v_monthly_count >= v_business.max_bookings_per_month then
    raise exception 'You''ve reached % bookings this month — contact Paw&Book to increase your limit.', v_business.max_bookings_per_month;
  end if;

  select * into v_service
  from public.services
  where id = p_service_id
    and business_id = v_business.id
    and is_active = true;

  if not found then
    raise exception 'Selected service is not available.';
  end if;

  v_day_of_week := extract(dow from p_booking_date)::smallint;

  select * into v_hours
  from public.working_hours
  where business_id = v_business.id
    and day_of_week = v_day_of_week;

  if not found or not v_hours.is_open then
    raise exception 'This business is closed on the selected day.';
  end if;

  v_end_time := (p_start_time + make_interval(mins => v_service.duration_minutes))::time;

  if p_start_time < v_hours.open_time or v_end_time > v_hours.close_time or v_end_time <= p_start_time then
    raise exception 'Selected time is outside working hours.';
  end if;

  if exists (
    select 1
    from public.bookings b
    where b.business_id = v_business.id
      and b.booking_date = p_booking_date
      and b.status <> 'cancelled'
      and b.start_time < v_end_time
      and b.end_time > p_start_time
  ) then
    raise exception 'That time slot was just booked. Please pick another time.';
  end if;

  insert into public.customers (
    business_id,
    owner_name,
    phone,
    address,
    contact_note,
    pet_name,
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
    status,
    payment_status,
    is_seen
  )
  values (
    v_business.id,
    v_service.id,
    v_customer_id,
    p_booking_date,
    p_start_time,
    v_end_time,
    v_service.price,
    v_clean_phone,
    trim(coalesce(p_address, '')),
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
    v_service.price,
    p_start_time,
    v_end_time;
end;
$$;

grant execute on function public.create_public_booking(
  text, uuid, date, time, text, text, text, text, text, text, text, text
) to anon, authenticated;

-- ============================================================================
-- 8. Team-Only Admin Panel (no extra Vercel env vars or service_role key needed)
--    Only emails in public.admin_users can access /admin or run admin_* RPCs.
--    Replace 'admin@pawandbook.com' below with your dedicated admin email if you prefer.
-- ============================================================================
create table if not exists public.admin_users (
  email text primary key,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
-- No select/insert/update/delete policies for anon or authenticated:
-- ONLY the database owner in Supabase SQL Editor can add or remove admin emails.

insert into public.admin_users (email)
values ('admin@pawandbook.com')
on conflict (email) do nothing;

create or replace function public.is_current_user_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create or replace function public.admin_check_access()
returns boolean
language sql
security definer
set search_path = public
as $$
  select public.is_current_user_admin();
$$;

grant execute on function public.admin_check_access() to authenticated;

create or replace function public.admin_list_businesses()
returns table (
  id uuid,
  name text,
  slug text,
  currency text,
  owner_email text,
  notification_email text,
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  subscription_status text,
  paddle_customer_id text,
  max_bookings_per_month integer,
  max_services integer,
  max_customers integer,
  created_at timestamptz,
  bookings_this_month integer,
  customers_count integer,
  services_count integer
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_current_user_admin() then
    raise exception '403 Forbidden: Paw&Book team admin access required.';
  end if;

  return query
  select
    b.id,
    b.name,
    b.slug,
    b.currency,
    b.owner_email,
    b.notification_email,
    b.trial_started_at,
    b.trial_ends_at,
    b.subscription_status,
    b.paddle_customer_id,
    b.max_bookings_per_month,
    b.max_services,
    b.max_customers,
    b.created_at,
    (
      select count(*)::integer
      from public.bookings bk
      where bk.business_id = b.id
        and bk.status <> 'cancelled'
        and bk.booking_date >= date_trunc('month', current_date)::date
        and bk.booking_date < (date_trunc('month', current_date) + interval '1 month')::date
    ) as bookings_this_month,
    (
      select count(*)::integer
      from public.customers c
      where c.business_id = b.id
    ) as customers_count,
    (
      select count(*)::integer
      from public.services s
      where s.business_id = b.id
    ) as services_count
  from public.businesses b
  order by b.created_at desc;
end;
$$;

grant execute on function public.admin_list_businesses() to authenticated;

create or replace function public.admin_extend_trial(
  p_business_id uuid,
  p_extra_days integer
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_business public.businesses%rowtype;
  v_base timestamptz;
  v_next_status text;
begin
  if not public.is_current_user_admin() then
    raise exception '403 Forbidden: Paw&Book team admin access required.';
  end if;

  if p_extra_days not in (7, 14, 30) then
    raise exception 'Invalid trial extension days.';
  end if;

  select * into v_business from public.businesses where id = p_business_id;
  if not found then
    raise exception 'Shop not found.';
  end if;

  v_base := greatest(now(), coalesce(v_business.trial_ends_at, now()));
  v_next_status := case when v_business.subscription_status = 'active' then 'active' else 'trial' end;

  update public.businesses
  set
    trial_ends_at = v_base + make_interval(days => p_extra_days),
    subscription_status = v_next_status
  where id = p_business_id;

  return v_business.name;
end;
$$;

grant execute on function public.admin_extend_trial(uuid, integer) to authenticated;

create or replace function public.admin_set_status(
  p_business_id uuid,
  p_status text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  if not public.is_current_user_admin() then
    raise exception '403 Forbidden: Paw&Book team admin access required.';
  end if;

  if p_status not in ('trial', 'active', 'past_due', 'expired', 'suspended') then
    raise exception 'Invalid subscription status.';
  end if;

  update public.businesses
  set subscription_status = p_status
  where id = p_business_id
  returning name into v_name;

  if v_name is null then
    raise exception 'Shop not found.';
  end if;

  return v_name;
end;
$$;

grant execute on function public.admin_set_status(uuid, text) to authenticated;

create or replace function public.admin_update_limits(
  p_business_id uuid,
  p_max_bookings integer,
  p_max_services integer,
  p_max_customers integer
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  if not public.is_current_user_admin() then
    raise exception '403 Forbidden: Paw&Book team admin access required.';
  end if;

  if p_max_bookings < 1 or p_max_services < 1 or p_max_customers < 1 then
    raise exception 'All limits must be 1 or higher.';
  end if;

  update public.businesses
  set
    max_bookings_per_month = p_max_bookings,
    max_services = p_max_services,
    max_customers = p_max_customers
  where id = p_business_id
  returning name into v_name;

  if v_name is null then
    raise exception 'Shop not found.';
  end if;

  return v_name;
end;
$$;

grant execute on function public.admin_update_limits(uuid, integer, integer, integer) to authenticated;

create or replace function public.admin_delete_shop(
  p_business_id uuid
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  if not public.is_current_user_admin() then
    raise exception '403 Forbidden: Paw&Book team admin access required.';
  end if;

  delete from public.businesses
  where id = p_business_id
  returning name into v_name;

  if v_name is null then
    raise exception 'Shop not found.';
  end if;

  return v_name;
end;
$$;

grant execute on function public.admin_delete_shop(uuid) to authenticated;
