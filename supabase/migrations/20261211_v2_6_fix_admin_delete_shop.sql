-- ============================================================================
-- Paw&Book Migration: v2.6 — Fix admin_delete_shop FK-safe cascade deletion
-- Deletes child tables in exact dependency order before deleting public.businesses
-- so shops with bookings, services, rooms, staff, expenses, or media delete cleanly.
-- ============================================================================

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
  if not public.admin_check_access() then
    raise exception '403 Forbidden: Paw&Book team admin access required.';
  end if;

  select name into v_name
  from public.businesses
  where id = p_business_id;

  if v_name is null then
    raise exception 'Shop not found.';
  end if;

  -- Delete dependent child rows in exact foreign-key-safe order
  delete from public.notification_logs where business_id = p_business_id;
  delete from public.telegram_link_codes where business_id = p_business_id;
  delete from public.bookings where business_id = p_business_id;
  delete from public.staff_payslips where business_id = p_business_id;
  delete from public.attendance where business_id = p_business_id;
  delete from public.expenses where business_id = p_business_id;
  delete from public.staff where business_id = p_business_id;
  delete from public.boarding_rooms where business_id = p_business_id;
  delete from public.business_media where business_id = p_business_id;
  delete from public.working_hours where business_id = p_business_id;
  delete from public.services where business_id = p_business_id;
  delete from public.customers where business_id = p_business_id;

  delete from public.businesses where id = p_business_id;

  perform public.admin_log_audit_event(
    'delete_provider_shop',
    'provider',
    p_business_id::text,
    'Deleted shop "' || v_name || '" and all associated data'
  );

  return v_name;
end;
$$;

grant execute on function public.admin_delete_shop(uuid) to authenticated;
