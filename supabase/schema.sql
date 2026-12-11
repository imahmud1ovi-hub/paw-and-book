-- ============================================================================
-- Paw&Book v1.2 — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- For fresh databases: paste into Supabase SQL Editor and click Run.
-- For existing MVP databases: run supabase/migrations/20261210_v1_1_v1_2.sql instead.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Businesses (1 row per logged-in business owner)
create table if not exists public.businesses (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  slug text not null unique,
  currency text not null default 'USD',
  owner_email text not null default '',
  notification_email text not null default '',
  trial_started_at timestamptz not null default now(),
  trial_ends_at timestamptz not null default (now() + interval '50 days'),
  subscription_status text not null default 'trial'
    check (subscription_status in ('trial', 'active', 'past_due', 'expired', 'suspended')),
  paddle_customer_id text,
  max_bookings_per_month integer not null default 500 check (max_bookings_per_month > 0),
  max_services integer not null default 50 check (max_services > 0),
  max_customers integer not null default 1000 check (max_customers > 0),
  created_at timestamptz not null default now()
);

-- 2. Services (grooming / sitting services offered by a business)
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  price numeric(10, 2) not null check (price >= 0),
  duration_minutes integer not null default 60 check (duration_minutes >= 15 and duration_minutes <= 480),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_services_business_id on public.services(business_id);

-- 3. Working hours (Sunday = 0 ... Saturday = 6)
create table if not exists public.working_hours (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  is_open boolean not null default true,
  open_time time not null default '09:00',
  close_time time not null default '18:00',
  unique (business_id, day_of_week)
);

create index if not exists idx_working_hours_business_id on public.working_hours(business_id);

-- 4. Customer + Pet records (PRIVATE — visible only to owning shop)
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_name text not null,
  phone text not null default '',
  address text not null default '',
  contact_note text not null default '',
  pet_name text not null,
  pet_type text not null default 'Dog',
  vaccine_info text not null default '',
  allergies text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_customers_business_id on public.customers(business_id);

-- 5. Bookings (PRIVATE — visible only to owning shop; manual paid/unpaid tracking)
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete restrict,
  customer_id uuid not null references public.customers(id) on delete cascade,
  booking_date date not null,
  start_time time not null,
  end_time time not null,
  price_at_booking numeric(10, 2) not null check (price_at_booking >= 0),
  phone text not null default '',
  address text not null default '',
  pet_type text not null default 'Dog',
  status text not null default 'confirmed' check (status in ('confirmed', 'completed', 'cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid')),
  is_seen boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_bookings_business_date on public.bookings(business_id, booking_date);
create index if not exists idx_bookings_business_created on public.bookings(business_id, created_at desc);

-- ============================================================================
-- Table Grants (RLS policies below still enforce per-business access)
-- ============================================================================
grant usage on schema public to anon, authenticated;
grant select on table public.businesses to anon;
grant select on table public.services to anon;
grant select on table public.working_hours to anon;
grant select, insert, update, delete on table public.businesses to authenticated;
grant select, insert, update, delete on table public.services to authenticated;
grant select, insert, update, delete on table public.working_hours to authenticated;
grant select, insert, update, delete on table public.customers to authenticated;
grant select, insert, update, delete on table public.bookings to authenticated;

-- ============================================================================
-- Enable Row Level Security (RLS) on all tables
-- ============================================================================
alter table public.businesses enable row level security;
alter table public.services enable row level security;
alter table public.working_hours enable row level security;
alter table public.customers enable row level security;
alter table public.bookings enable row level security;

-- Businesses: public can read basic shop info for booking pages; owner manages own row
drop policy if exists "Public can view businesses" on public.businesses;
create policy "Public can view businesses"
  on public.businesses for select
  using (true);

drop policy if exists "Owners can insert own business" on public.businesses;
create policy "Owners can insert own business"
  on public.businesses for insert
  with check (auth.uid() = id);

drop policy if exists "Owners can update own business" on public.businesses;
create policy "Owners can update own business"
  on public.businesses for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Services: public can view active services; owner manages own services
drop policy if exists "Public can view active services" on public.services;
create policy "Public can view active services"
  on public.services for select
  using (is_active = true or auth.uid() = business_id);

drop policy if exists "Owners can manage own services" on public.services;
create policy "Owners can manage own services"
  on public.services for all
  using (auth.uid() = business_id)
  with check (auth.uid() = business_id);

-- Working hours: public can view shop hours; owner manages own hours
drop policy if exists "Public can view working hours" on public.working_hours;
create policy "Public can view working hours"
  on public.working_hours for select
  using (true);

drop policy if exists "Owners can manage own working hours" on public.working_hours;
create policy "Owners can manage own working hours"
  on public.working_hours for all
  using (auth.uid() = business_id)
  with check (auth.uid() = business_id);

-- Customers: PRIVATE — only the business owner can view or edit their customer + pet records
drop policy if exists "Owners can manage own customers" on public.customers;
create policy "Owners can manage own customers"
  on public.customers for all
  using (auth.uid() = business_id)
  with check (auth.uid() = business_id);

-- Bookings: PRIVATE — only the business owner can view or edit their bookings
drop policy if exists "Owners can manage own bookings" on public.bookings;
create policy "Owners can manage own bookings"
  on public.bookings for all
  using (auth.uid() = business_id)
  with check (auth.uid() = business_id);

-- ============================================================================
-- Enable Supabase Realtime for bookings (in-app "New" notifications)
-- ============================================================================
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

-- ============================================================================
-- Safe Public RPC Functions (never leak customer names, phones, or addresses)
-- ============================================================================

-- 1. Return only booked time ranges for a shop on a given date (zero customer info)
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
  where b.business_id = p_business_id
    and b.booking_date = p_booking_date
    and b.status <> 'cancelled'
  order by b.start_time;
$$;

grant execute on function public.get_booked_slots(uuid, date) to anon, authenticated;

-- 2. Return monthly booking count vs limit for public page check (no customer info)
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

-- 3. Create a booking from the public booking page with:
--    - phone validation
--    - paused/expired trial enforcement
--    - monthly booking limit enforcement (default 500/month)
--    - double-booking protection
--    - phone + address saved to BOTH customers and bookings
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
  p_pet_type text,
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
  v_clean_pet_type text;
  v_monthly_count integer;
begin
  if trim(coalesce(p_owner_name, '')) = '' or trim(coalesce(p_pet_name, '')) = '' then
    raise exception 'Owner name and pet name are required.';
  end if;

  v_clean_pet_type := coalesce(nullif(trim(coalesce(p_pet_type, '')), ''), 'Dog');

  v_clean_phone := trim(coalesce(p_phone, ''));
  v_phone_digits := regexp_replace(v_clean_phone, '[^0-9]', '', 'g');
  if v_clean_phone = '' or left(v_clean_phone, 1) <> '+' or length(v_phone_digits) < 7 or length(v_phone_digits) > 15 then
    raise exception 'Please enter a valid international phone number (e.g. +351 912 345 678).';
  end if;

  -- Lock business row so concurrent bookings for the same slot or monthly cap don't race
  select * into v_business
  from public.businesses
  where slug = p_business_slug
  for update;

  if not found then
    raise exception 'Business not found.';
  end if;

  -- Enforce subscription / 50-day free trial status
  if v_business.subscription_status in ('suspended', 'expired', 'past_due')
     or (v_business.subscription_status = 'trial' and now() >= v_business.trial_ends_at) then
    raise exception 'This shop is paused and cannot accept new bookings right now.';
  end if;

  -- Enforce monthly booking limit (calendar month, default 500)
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
    v_clean_pet_type,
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
  text, uuid, date, time, text, text, text, text, text, text, text, text, text
) to anon, authenticated;

-- ============================================================================
-- Team-Only Admin Panel (locked admin_users table + SECURITY DEFINER RPCs)
-- ============================================================================
create table if not exists public.admin_users (
  email text primary key,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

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

-- ============================================================================
-- Shop Media (Grooming Center Photos, Past Service Photos, and Max 1 Video <= 30s)
-- ============================================================================
create table if not exists public.business_media (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  category text not null check (category in ('center', 'service', 'video')),
  media_type text not null check (media_type in ('image', 'video')),
  storage_path text not null,
  public_url text not null,
  caption text not null default '',
  duration_seconds numeric(5, 2) check (
    duration_seconds is null or (duration_seconds > 0 and duration_seconds <= 30.5)
  ),
  created_at timestamptz not null default now()
);

create index if not exists idx_business_media_business_id
  on public.business_media(business_id, created_at desc);

create unique index if not exists idx_business_media_one_video_per_shop
  on public.business_media(business_id)
  where category = 'video';

grant select on table public.business_media to anon;
grant select, insert, update, delete on table public.business_media to authenticated;

alter table public.business_media enable row level security;

drop policy if exists "Public can view business media" on public.business_media;
create policy "Public can view business media"
  on public.business_media for select
  using (true);

drop policy if exists "Owners can manage own business media" on public.business_media;
create policy "Owners can manage own business media"
  on public.business_media for all
  using (auth.uid() = business_id)
  with check (auth.uid() = business_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'shop-media',
  'shop-media',
  true,
  41943040,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view shop media files" on storage.objects;
create policy "Public can view shop media files"
  on storage.objects for select
  using (bucket_id = 'shop-media');

drop policy if exists "Owners can upload own shop media files" on storage.objects;
create policy "Owners can upload own shop media files"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'shop-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owners can update own shop media files" on storage.objects;
create policy "Owners can update own shop media files"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'shop-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owners can delete own shop media files" on storage.objects;
create policy "Owners can delete own shop media files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'shop-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================================
-- v2: Expenses, Staff, Attendance, Staff Payslips & Booking Staff Assignment
-- ============================================================================
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  expense_date date not null default current_date,
  category text not null check (category in ('Rent', 'Shampoo', 'Food', 'Transport', 'Electricity', 'Other')),
  amount numeric(10, 2) not null check (amount >= 0),
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_expenses_business_date
  on public.expenses(business_id, expense_date desc);

create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  phone text not null default '',
  role text not null default 'Groomer',
  duty_start time not null default '09:00',
  duty_end time not null default '18:00',
  working_days smallint[] not null default array[0, 1, 2, 3, 4, 6]::smallint[],
  salary_type text not null default 'monthly'
    check (salary_type in ('per_service', 'per_day', 'monthly', 'percent')),
  salary_amount numeric(10, 2) not null default 0 check (salary_amount >= 0),
  joined_date date not null default current_date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_staff_business_id
  on public.staff(business_id);

alter table public.bookings
  add column if not exists staff_id uuid references public.staff(id) on delete set null;

create index if not exists idx_bookings_staff_id
  on public.bookings(staff_id);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  staff_id uuid not null references public.staff(id) on delete cascade,
  attendance_date date not null,
  status text not null check (status in ('present', 'absent', 'leave', 'late')),
  check_in time,
  check_out time,
  created_at timestamptz not null default now(),
  unique (staff_id, attendance_date)
);

create index if not exists idx_attendance_business_date
  on public.attendance(business_id, attendance_date desc);

create table if not exists public.staff_payslips (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  staff_id uuid not null references public.staff(id) on delete cascade,
  bill_month text not null check (bill_month ~ '^[0-9]{4}-[0-9]{2}$'),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (staff_id, bill_month)
);

create index if not exists idx_staff_payslips_business_month
  on public.staff_payslips(business_id, bill_month);

grant select, insert, update, delete on table public.expenses to authenticated;
grant select, insert, update, delete on table public.staff to authenticated;
grant select, insert, update, delete on table public.attendance to authenticated;
grant select, insert, update, delete on table public.staff_payslips to authenticated;

alter table public.expenses enable row level security;
alter table public.staff enable row level security;
alter table public.attendance enable row level security;
alter table public.staff_payslips enable row level security;

drop policy if exists "Owners can manage own expenses" on public.expenses;
create policy "Owners can manage own expenses"
  on public.expenses for all
  using (auth.uid() = business_id)
  with check (auth.uid() = business_id);

drop policy if exists "Owners can manage own staff" on public.staff;
create policy "Owners can manage own staff"
  on public.staff for all
  using (auth.uid() = business_id)
  with check (auth.uid() = business_id);

drop policy if exists "Owners can manage own attendance" on public.attendance;
create policy "Owners can manage own attendance"
  on public.attendance for all
  using (auth.uid() = business_id)
  with check (auth.uid() = business_id);

drop policy if exists "Owners can manage own staff payslips" on public.staff_payslips;
create policy "Owners can manage own staff payslips"
  on public.staff_payslips for all
  using (auth.uid() = business_id)
  with check (auth.uid() = business_id);

-- ============================================================================
-- v2.1: Telegram Bot Notifications & Delivery Logs
-- ============================================================================
alter table public.businesses
  add column if not exists telegram_chat_id text,
  add column if not exists telegram_username text,
  add column if not exists telegram_connected_at timestamptz,
  add column if not exists last_telegram_notification_at timestamptz;

create table if not exists public.telegram_link_codes (
  code text primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_telegram_link_codes_business_id
  on public.telegram_link_codes(business_id);

create table if not exists public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  channel text not null check (channel in ('telegram', 'email')),
  status text not null check (status in ('sent', 'failed', 'skipped')),
  detail text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_notification_logs_business_created
  on public.notification_logs(business_id, created_at desc);

grant select, insert, update, delete on table public.telegram_link_codes to authenticated;
grant select on table public.notification_logs to authenticated;

alter table public.telegram_link_codes enable row level security;
alter table public.notification_logs enable row level security;

drop policy if exists "Owners can manage own telegram link codes" on public.telegram_link_codes;
create policy "Owners can manage own telegram link codes"
  on public.telegram_link_codes for all
  using (auth.uid() = business_id)
  with check (auth.uid() = business_id);

drop policy if exists "Owners can view own notification logs" on public.notification_logs;
create policy "Owners can view own notification logs"
  on public.notification_logs for select
  using (auth.uid() = business_id);
