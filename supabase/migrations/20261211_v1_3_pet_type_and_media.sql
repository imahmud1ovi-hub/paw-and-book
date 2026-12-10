-- ============================================================================
-- Paw&Book Migration: v1.3 (Pet Type + Shop Photos & 30s Service Video)
-- Safe & idempotent: keeps all existing businesses, services, hours, customers,
-- bookings, and admin_users intact.
-- Paste into Supabase SQL Editor -> Create a new snippet -> Run.
-- ============================================================================

-- 1. Add pet_type to customers and bookings
alter table public.customers
  add column if not exists pet_type text not null default 'Dog';

alter table public.bookings
  add column if not exists pet_type text not null default 'Dog';

-- 2. Create business_media table (grooming center photos, past service photos, and max 1 video <= 30s)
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

-- Enforce at most 1 video per business at the database level
create unique index if not exists idx_business_media_one_video_per_shop
  on public.business_media(business_id)
  where category = 'video';

-- Grants & RLS for business_media (public can view shop gallery; only owner manages own media)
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

-- 3. Create public Supabase Storage bucket `shop-media` + Storage RLS policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'shop-media',
  'shop-media',
  true,
  41943040, -- 40 MB max file size (for 30-second video)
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

-- 4. Update create_public_booking RPC to accept and store p_pet_type
drop function if exists public.create_public_booking(
  text, uuid, date, time, text, text, text, text, text, text, text, text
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
