# Paw&Book Telegram Bot Setup Guide

All bot secrets (`TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET`) live **only** in Supabase Edge Function secrets — never in frontend code, GitHub, or `NEXT_PUBLIC_`.

## 1. Create your bot with @BotFather
1. Open Telegram and message **@BotFather**.
2. Send `/newbot`, give it a display name (e.g. `Paw&Book Alerts`) and a username ending in `bot` (e.g. `PawAndBookBot`).
3. Save the **HTTP API token** privately (only for Step 3 below) and note your public **bot username** (e.g. `PawAndBookBot`).

## 2. Add the public bot username to Netlify & Vercel
Add **ONLY** the public username (NOT the token!):
- `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` = `PawAndBookBot` (without `@`)

## 3. Set Supabase secrets & deploy the 3 Edge Functions
```bash
supabase login
supabase link --project-ref tksyzcdepmrppgqdrvmn

# Generate any random secret string for webhook verification (example: openssl rand -hex 24)
supabase secrets set TELEGRAM_BOT_TOKEN="YOUR_BOTFATHER_TOKEN"
supabase secrets set TELEGRAM_WEBHOOK_SECRET="YOUR_RANDOM_WEBHOOK_SECRET"
supabase secrets set APP_URL="https://paw-and-book.netlify.app"

supabase functions deploy telegram-webhook --no-verify-jwt
supabase functions deploy telegram-test
supabase functions deploy notify-new-booking --no-verify-jwt
```

## 4. Register the Telegram Webhook URL (with secret token verification)
Run once (replacing `<BOT_TOKEN>` and `<WEBHOOK_SECRET>`):
```bash
curl -X POST "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://tksyzcdepmrppgqdrvmn.supabase.co/functions/v1/telegram-webhook",
    "secret_token": "<WEBHOOK_SECRET>"
  }'
```

## 5. Create the Database Webhook for New Bookings (in Supabase Dashboard)
1. Go to **Database → Webhooks → Create a new hook**.
2. **Name:** `notify-new-booking`
3. **Table:** `public.bookings`
4. **Events:** check **Insert** only.
5. **Type:** **Supabase Edge Functions** → select **`notify-new-booking`**.
6. Click **Create webhook**.
