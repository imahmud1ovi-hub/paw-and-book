# `notify-new-booking` Supabase Edge Function

Sends a new-booking email to the shop's `notification_email` (falling back to `owner_email`) via [Resend](https://resend.com) whenever a new row is inserted into `public.bookings`.

> **Important note on sender email:** By default, this function sends from `onboarding@resend.dev`, which Resend only allows sending to **your own Resend account email** for testing. To email other providers, verify your own domain in Resend and set `RESEND_FROM_EMAIL` (e.g. `Paw&Book <bookings@yourdomain.com>`).

## Setup Steps

1. **Add your Resend API key as a Supabase secret** (never put it in `.env.local` or `NEXT_PUBLIC_`):
   ```bash
   supabase secrets set RESEND_API_KEY=re_xxxxxxxxx
   supabase secrets set APP_URL=https://paw-and-book.vercel.app
   # Optional after verifying your domain in Resend:
   # supabase secrets set RESEND_FROM_EMAIL="Paw&Book <bookings@yourdomain.com>"
   ```

2. **Deploy the Edge Function:**
   ```bash
   supabase functions deploy notify-new-booking --no-verify-jwt
   ```

3. **Create the Database Webhook in Supabase Dashboard:**
   - Go to **Database → Webhooks → Create a new hook**.
   - **Name:** `notify-new-booking`
   - **Table:** `public.bookings`
   - **Events:** check **Insert** only.
   - **Type:** **Supabase Edge Functions** → select `notify-new-booking`.
   - Click **Create webhook**.

If the email fails for any reason, the booking is **never** deleted — the error is logged in Supabase Edge Function logs.
