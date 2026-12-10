-- ============================================================================
-- Paw&Book Migration: v2 (Profit Calculator, Expenses, Staff, Attendance, Payslips)
-- Safe & idempotent: keeps all existing businesses, services, hours, customers,
-- bookings, media, and admin_users intact.
-- Paste into Supabase SQL Editor -> Create a new snippet -> Run.
-- ============================================================================

-- 1. Expenses (Other Costs — private to owning shop)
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

-- 2. Staff (private to owning shop)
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

-- 3. Bookings: optional staff assignment (1 staff per booking)
alter table public.bookings
  add column if not exists staff_id uuid references public.staff(id) on delete set null;

create index if not exists idx_bookings_staff_id
  on public.bookings(staff_id);

-- 4. Attendance (daily Present / Absent / Leave / Late per staff)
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

-- 5. Staff Payslips (Paid / Unpaid status per staff per month YYYY-MM)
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

-- ============================================================================
-- Strict Table Grants & Row Level Security (PRIVATE to owning shop only)
-- ============================================================================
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
