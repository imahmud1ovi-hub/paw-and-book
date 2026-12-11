-- ============================================================================
-- Paw&Book Migration: v2.1 (Telegram Bot New Booking Notifications)
-- Safe & idempotent: keeps all existing data intact.
-- Paste into Supabase SQL Editor -> Create a new snippet -> Run.
-- ============================================================================

-- 1. Add Telegram status fields to businesses
alter table public.businesses
  add column if not exists telegram_chat_id text,
  add column if not exists telegram_username text,
  add column if not exists telegram_connected_at timestamptz,
  add column if not exists last_telegram_notification_at timestamptz;

-- 2. Private one-time link codes table (NEVER readable by anon!)
create table if not exists public.telegram_link_codes (
  code text primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_telegram_link_codes_business_id
  on public.telegram_link_codes(business_id);

-- 3. Notification send logs table (tracks Telegram & email deliveries without ever blocking bookings)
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

-- 4. Strict Grants & RLS (zero anon access)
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

-- 5. Update admin_list_businesses() RPC to include Telegram connected status & last notification time
drop function if exists public.admin_list_businesses();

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
  telegram_chat_id text,
  telegram_username text,
  telegram_connected_at timestamptz,
  last_telegram_notification_at timestamptz,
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
    b.telegram_chat_id,
    b.telegram_username,
    b.telegram_connected_at,
    b.last_telegram_notification_at,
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

-- Ensure Edge Functions using SUPABASE_SERVICE_ROLE_KEY can read/write public tables
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant all on sequences to service_role;
