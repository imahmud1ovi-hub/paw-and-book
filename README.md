# Paw&Book (v1.2)

A simple SaaS web app for pet groomers and pet sitters.

## Features Included
1. **Business Sign Up / Login** (Supabase Auth — works with any email: Gmail, Outlook/Hotmail, Yahoo, iCloud, custom domains)
2. **Services, Prices & Working Hours** (`/dashboard/services`, `/dashboard/hours`) — USD ($) default with BDT (৳) per-shop option
3. **Public Booking Page** (`/book/[your-shop-slug]`) — required international phone + optional address, double-booking protection, monthly 500-booking cap, and automatic pause if trial expired/suspended
4. **Today's Bookings Dashboard** (`/dashboard`) — newest-first list, **New** badge + unread count + Supabase Realtime auto-refresh, green **WhatsApp** / Call / Copy phone buttons, monthly usage (`X / 500`), and manual **Paid / Unpaid** toggle
5. **Customer + Pet Records** (`/dashboard/customers`) — owner name, phone, address, pet name, vaccine info, allergies, notes, searchable by phone/name
6. **Provider Notification Email + Resend Edge Function** (`supabase/functions/notify-new-booking`) — emails go to `businesses.notification_email` (falling back to signup email)
7. **50-Day Free Trial & Billing** (`/billing`) — `$14.99 USD/mo` single plan with Paddle checkout placeholder (**no Stripe**), Day 40/47/49 reminders, read-only dashboard + paused public page after trial expires
8. **Team Admin Panel** (`/admin`) — restricted to emails in `ADMIN_EMAILS` (HTTP 403 for everyone else), with shop search/filters, extend trial (+7/+14/+30d), status toggles, limit overrides, and shop delete

## Database Migration (Existing Projects)
Run `supabase/migrations/20261210_v1_1_v1_2.sql` in **Supabase Dashboard → SQL Editor** (safe and idempotent — preserves all existing data). For brand-new databases, run `supabase/schema.sql`.

## Environment Variables
Copy `.env.example` to `.env.local` (and set in Vercel Project Settings → Environment Variables):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_PADDLE_CHECKOUT_URL` *(optional placeholder until Paddle link is ready)*

## Admin Panel (`/admin`)
- No extra Vercel env vars or secret keys required!
- Add your dedicated team admin email into `public.admin_users` (default `admin@pawandbook.com` is inserted by the migration) and create that user + password in **Supabase Dashboard → Authentication → Users**.
- Log in at `/login` with that dedicated admin email + password to go straight to `/admin`. All other accounts get **403 Forbidden**.

For new-booking emails via Resend, see `supabase/functions/notify-new-booking/README.md` (keep `RESEND_API_KEY` only as a Supabase secret).
