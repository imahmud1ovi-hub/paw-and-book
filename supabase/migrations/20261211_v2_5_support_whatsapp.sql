-- ============================================================================
-- Paw&Book Migration: v2.5 (Admin Support WhatsApp via Hidden Server Redirect)
-- Stores admin WhatsApp support digits privately in `public.platform_settings`
-- so it is NEVER hardcoded in GitHub or displayed as raw text in the UI.
-- ============================================================================

create table if not exists public.platform_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.platform_settings enable row level security;
revoke all on table public.platform_settings from anon, authenticated;
grant all privileges on table public.platform_settings to service_role;

-- Returns support WhatsApp digits ONLY to authenticated providers (used server-side by /api/support-whatsapp)
create or replace function public.get_support_whatsapp_digits()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_digits text;
begin
  if auth.uid() is null then
    return '';
  end if;

  select value into v_digits
  from public.platform_settings
  where key = 'support_whatsapp_digits';

  return coalesce(v_digits, '');
end;
$$;

grant execute on function public.get_support_whatsapp_digits() to authenticated, service_role;

-- Admin-only RPC to set or update the support WhatsApp number
create or replace function public.admin_set_support_whatsapp(p_phone text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_digits text;
begin
  if not public.admin_check_access() then
    raise exception 'Forbidden: admin access only.';
  end if;

  v_digits := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  -- Normalize local Bangladesh 11-digit mobile numbers starting with 01 -> 8801...
  if length(v_digits) = 11 and left(v_digits, 2) = '01' then
    v_digits := '88' || v_digits;
  end if;

  if length(v_digits) < 7 or length(v_digits) > 15 then
    raise exception 'Please enter a valid WhatsApp phone number.';
  end if;

  insert into public.platform_settings (key, value, updated_at)
  values ('support_whatsapp_digits', v_digits, now())
  on conflict (key) do update
  set value = excluded.value, updated_at = now();

  return v_digits;
end;
$$;

grant execute on function public.admin_set_support_whatsapp(text) to authenticated;
