import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  MessageCircle,
  PawPrint,
  ShieldCheck,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { ensureBusinessProfile } from "@/lib/business";
import {
  PLAN_PRICE_USD,
  TRIAL_DURATION_DAYS,
  evaluateBusinessAccess,
} from "@/lib/subscription";
import { getMonthPrefix } from "@/lib/format";
import { SetupNotice } from "@/components/setup-notice";
import { DashboardNav } from "@/components/dashboard-nav";

export const dynamic = "force-dynamic";

export default async function BillingPage() {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/billing");
  }

  const business = await ensureBusinessProfile(supabase, user);
  if (!business) {
    redirect("/dashboard");
  }

  const monthPrefix = getMonthPrefix();
  const monthStart = `${monthPrefix}-01`;

  const [{ count: unreadCount }, { count: monthlyCount }] = await Promise.all([
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("business_id", business.id)
      .eq("is_seen", false),
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("business_id", business.id)
      .neq("status", "cancelled")
      .gte("booking_date", monthStart),
  ]);

  const access = evaluateBusinessAccess(business);
  const checkoutUrl = (
    process.env.NEXT_PUBLIC_PADDLE_CHECKOUT_URL ?? ""
  ).trim();
  const supportEmail = (
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@pawandbook.com"
  ).trim();
  const trialEndsDate = new Date(business.trial_ends_at).toLocaleDateString(
    "en-US",
    { year: "numeric", month: "short", day: "numeric" }
  );

  return (
    <div className="min-h-screen flex flex-col">
      <DashboardNav
        businessName={business.name}
        businessSlug={business.slug}
        access={access}
        unreadCount={unreadCount ?? 0}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-stone-900">
              Billing &amp; Plan
            </h1>
            <p className="mt-1 text-sm text-stone-600">
              Simple, flat pricing for your pet grooming or sitting business.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to dashboard
          </Link>
        </div>

        {/* Current Status Card */}
        <section className="bg-white rounded-2xl border border-stone-200/80 p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                Current status
              </div>
              <div className="mt-1 text-lg font-bold text-stone-900 capitalize">
                {access.effectiveStatus === "trial" &&
                  `Free Trial — ${access.trialDaysLeft} days left`}
                {access.effectiveStatus === "active" &&
                  "Paw&Book Pro — Active"}
                {access.effectiveStatus === "expired" &&
                  "Trial Ended (Read-Only)"}
                {access.effectiveStatus === "past_due" &&
                  "Payment Past Due (Read-Only)"}
                {access.effectiveStatus === "suspended" &&
                  "Shop Suspended (Read-Only)"}
              </div>
              {access.effectiveStatus === "trial" && (
                <p className="text-xs text-stone-500 mt-0.5">
                  Your {TRIAL_DURATION_DAYS}-day free trial ends on{" "}
                  <strong>{trialEndsDate}</strong>. No credit card needed during
                  trial.
                </p>
              )}
            </div>

            <div className="rounded-xl bg-stone-50 border border-stone-200/80 px-4 py-2.5 text-right">
              <div className="text-xs text-stone-500">Bookings this month</div>
              <div className="text-base font-extrabold text-stone-900">
                {monthlyCount ?? 0} / {business.max_bookings_per_month ?? 500}
              </div>
            </div>
          </div>

          {access.isReadOnly && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-900">
              Your dashboard is currently read-only and your public booking page
              shows <strong>&ldquo;This shop is paused&rdquo;</strong>. None of
              your existing bookings or customer records have been deleted.
              Subscribe below to re-open your booking page immediately.
            </div>
          )}
        </section>

        {/* Single Plan Card ($14.99/mo via Paddle/Polar — NO Stripe) */}
        <section className="bg-white rounded-2xl border-2 border-teal-600 p-6 sm:p-8 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-xs font-bold text-teal-800">
                <PawPrint className="h-3.5 w-3.5" />
                One simple plan
              </span>
              <h2 className="mt-3 text-2xl font-extrabold text-stone-900">
                Paw&amp;Book Pro
              </h2>
              <p className="mt-1 text-sm text-stone-600">
                Everything your grooming or sitting shop needs — billed securely
                via Paddle (no Stripe).
              </p>
            </div>

            <div className="text-left sm:text-right">
              <div className="text-3xl font-extrabold text-stone-900">
                ${PLAN_PRICE_USD.toFixed(2)}
                <span className="text-sm font-medium text-stone-500">
                  {" "}
                  USD / month
                </span>
              </div>
              <div className="text-xs text-teal-700 font-semibold mt-0.5">
                Includes {TRIAL_DURATION_DAYS}-day free trial
              </div>
            </div>
          </div>

          <ul className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-stone-700">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
              Up to {business.max_bookings_per_month ?? 500} bookings per month
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
              Public booking link with double-booking block
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
              One-click WhatsApp, Call &amp; Copy phone
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
              Email + live in-app booking notifications
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
              Customer &amp; pet vaccine / allergy records
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
              Multi-currency support (USD, BDT, EUR, INR, AED)
            </li>
          </ul>

          <div className="mt-8 pt-6 border-t border-stone-100 flex flex-wrap items-center justify-between gap-4">
            {access.effectiveStatus === "active" ? (
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
                <ShieldCheck className="h-5 w-5" />
                Your subscription is active!
              </div>
            ) : checkoutUrl ? (
              <a
                href={checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold transition shadow-sm"
              >
                <CreditCard className="h-4 w-4" />
                Subscribe — ${PLAN_PRICE_USD.toFixed(2)}/mo
                <ExternalLink className="h-4 w-4" />
              </a>
            ) : (
              <div className="space-y-2 w-full sm:w-auto">
                <a
                  href={`mailto:${supportEmail}?subject=${encodeURIComponent(
                    `Activate Paw&Book Pro — ${business.name}`
                  )}&body=${encodeURIComponent(
                    `Hi Paw&Book team,\n\nI would like to activate the $14.99/mo Pro plan for my shop:\nShop name: ${business.name}\nBooking link: /book/${business.slug}\nAccount email: ${business.owner_email}\n`
                  )}`}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold transition shadow-sm"
                >
                  <CreditCard className="h-4 w-4" />
                  Subscribe — ${PLAN_PRICE_USD.toFixed(2)}/mo
                </a>
                <p className="text-xs text-stone-500">
                  Direct checkout opens soon — click above to email{" "}
                  <span className="font-medium text-stone-700">
                    {supportEmail}
                  </span>{" "}
                  and we&apos;ll activate your Pro plan right away.{" "}
                  <Link href="/terms" className="underline hover:text-stone-700">
                    Terms &amp; Refunds
                  </Link>
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
              <span className="inline-flex items-center gap-1.5">
                <CalendarCheck className="h-4 w-4 text-stone-400" />
                Need help or more than {business.max_bookings_per_month ?? 500}{" "}
                bookings/month?
              </span>
              <a
                href="/api/support-whatsapp?topic=billing%20and%20plan"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Chat on WhatsApp
              </a>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
