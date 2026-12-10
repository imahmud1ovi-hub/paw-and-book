-- ============================================================================
-- Paw&Book MVP — Optional Sample / Fake Data Seed
-- IMPORTANT: Contains ONLY fake sample data (never real customer phone numbers).
-- Replace 'YOUR_BUSINESS_USER_ID' with your test user's UUID from auth.users
-- after signing up in the app.
-- ============================================================================

do $$
declare
  v_business_id uuid := '00000000-0000-0000-0000-000000000000'; -- <-- replace with your test user UUID
  v_service_groom uuid;
  v_service_bath uuid;
  v_customer_1 uuid;
  v_customer_2 uuid;
begin
  if v_business_id = '00000000-0000-0000-0000-000000000000' then
    raise notice 'Replace v_business_id with your test user UUID before running this seed.';
    return;
  end if;

  insert into public.services (business_id, name, price, duration_minutes)
  values (v_business_id, 'Full Grooming', 45, 60)
  returning id into v_service_groom;

  insert into public.services (business_id, name, price, duration_minutes)
  values (v_business_id, 'Bath & Brush', 25, 45)
  returning id into v_service_bath;

  insert into public.services (business_id, name, price, duration_minutes)
  values (v_business_id, 'Half-Day Pet Sitting', 35, 120);

  insert into public.customers (business_id, owner_name, contact_note, pet_name, vaccine_info, allergies, notes)
  values (
    v_business_id,
    'Amina Rahman (Sample)',
    'Sample ID #101',
    'Milo',
    'Rabies & DHPP up to date',
    'Chicken treats',
    'Friendly golden retriever, shy around loud hair dryers'
  )
  returning id into v_customer_1;

  insert into public.customers (business_id, owner_name, contact_note, pet_name, vaccine_info, allergies, notes)
  values (
    v_business_id,
    'Rafiq Hasan (Sample)',
    'Sample ID #102',
    'Luna',
    'FVRCP & Rabies updated Jan 2026',
    'None known',
    'Persian cat, prefers gentle brushing'
  )
  returning id into v_customer_2;

  insert into public.bookings (business_id, service_id, customer_id, booking_date, start_time, end_time, price_at_booking, status, payment_status)
  values
    (v_business_id, v_service_groom, v_customer_1, current_date, '10:00', '11:00', 45, 'confirmed', 'unpaid'),
    (v_business_id, v_service_bath, v_customer_2, current_date, '12:00', '12:45', 25, 'confirmed', 'paid');
end $$;
