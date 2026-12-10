# Paw&Book MVP

A simple SaaS web app for pet groomers and pet sitters.

## MVP Features Included
1. **Business Sign Up / Login** (Supabase Auth)
2. **Services, Prices & Working Hours** (`/dashboard/services`, `/dashboard/hours`)
3. **Public Booking Page** (`/book/[your-shop-slug]`) with automatic double-booking prevention
4. **Today's Bookings Dashboard** (`/dashboard`) with manual **Paid / Unpaid** toggle
5. **Customer + Pet Records** (`/dashboard/customers`) with owner name, pet name, vaccine info, allergies, and notes

> **Note:** No Stripe (we are in Bangladesh; Paddle will be added later). Use only fake/sample data during development and testing — never real customer phone numbers.

## Quick Setup

### 1. Set up Supabase (free)
1. Create a project at [supabase.com](https://supabase.com).
2. In **Supabase Dashboard → SQL Editor**, paste and run `supabase/schema.sql`.
3. In **Project Settings → API**, copy your **Project URL** and **Anon / Publishable Key**.

### 2. Add environment variables
Copy `.env.example` to `.env.local` and paste your Supabase values:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-or-publishable-key
```

### 3. Run locally
```bash
npm run dev
```
Open `http://localhost:3000`.

### 4. Deploy to Vercel
1. Push this folder to GitHub (or run `npx vercel`).
2. In Vercel Project Settings → **Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Deploy!
