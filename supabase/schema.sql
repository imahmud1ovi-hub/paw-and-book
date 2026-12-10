-- ============================================================================
-- Paw&Book MVP — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Paste this entire file into Supabase Dashboard -> SQL Editor and click Run.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Businesses (1 row per logged-in business owner)
create table if not exists public.businesses (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  slug text not null unique,
  currency text not null default 'USD',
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

-- 4. Customer + Pet records (sample/fake data only during dev & testing)
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_name text not null,
  contact_note text not null default '',
  pet_name text not null,
  vaccine_info text not null default '',
  allergies text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_customers_business_id on public.customers(business_id);

-- 5. Bookings (manual paid / unpaid tracking — no payment gateway yet)
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  service_id uuid not null references public.services(id) on delete restrict,
  customer_id uuid not null references public.customers(id) on delete cascade,
  booking_date date not null,
  start_time time not null,
  end_time time not null,
  price_at_booking numeric(10, 2) not null check (price_at_booking >= 0),
  status text not null default 'confirmed' check (status in ('confirmed', 'completed', 'cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid')),
  created_at timestamptz not null default now()
);

create index if not exists idx_bookings_business_date on public.bookings(business_id, booking_date);

-- ============================================================================
-- Table Grants (RLS policies below still enforce per-business access)
-- ============================================================================
grant usage on schema public to anon, authenticated;
grant select on public.businesses, public.services, public.working_hours to anon;
grant select, insert, update, delete on
  public.businesses,
  public.services,
  public.working_hours,
  public.customers,
  public.bookings
to authenticated;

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
-- Safe Public RPC Functions (so public booking pages never leak customer data)
-- ============================================================================

-- Return only booked time ranges for a shop on a given date (no customer info)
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

-- Create a booking from the public booking page with double-booking protection
create or replace function public.create_public_booking(
  p_business_slug text,
  p_service_id uuid,
  p_booking_date date,
  p_start_time time,
  p_owner_name text,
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
begin
  if trim(coalesce(p_owner_name, '')) = '' or trim(coalesce(p_pet_name, '')) = '' then
    raise exception 'Owner name and pet name are required.';
  end if;

  -- Lock business row so concurrent bookings for the same slot don't race
  select * into v_business
  from public.businesses
  where slug = p_business_slug
  for update;

  if not found then
    raise exception 'Business not found.';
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
    contact_note,
    pet_name,
    vaccine_info,
    allergies,
    notes
  )
  values (
    v_business.id,
    trim(p_owner_name),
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
    status,
    payment_status
  )
  values (
    v_business.id,
    v_service.id,
    v_customer_id,
    p_booking_date,
    p_start_time,
    v_end_time,
    v_service.price,
    'confirmed',
    'unpaid'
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
  text, uuid, date, time, text, text, text, text, text, text
) to anon, authenticated;
