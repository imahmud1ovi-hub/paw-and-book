import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, Lock } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { ensureBusinessProfile } from "@/lib/business";
import { evaluateBusinessAccess, type AccessSummary } from "@/lib/subscription";
import { SetupNotice } from "@/components/setup-notice";
import { DashboardNav } from "@/components/dashboard-nav";
import type { Business } from "@/types/database";

export async function getAuthedBusinessContext(redirectNext = "/dashboard"): Promise<{
  business: Business;
  access: AccessSummary;
  unreadCount: number;
  hasBoardingRoomsFeature: boolean;
} | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(redirectNext)}`);
  }

  const business = await ensureBusinessProfile(supabase, user);
  if (!business) {
    return null;
  }

  const [{ count: unreadCount }, { data: roomEligibleServices }] =
    await Promise.all([
      supabase
        .from("bookings")
        .select("id", { count: "exact", head: true })
        .eq("business_id", business.id)
        .eq("is_seen", false),
      supabase
        .from("services")
        .select("id, service_type")
        .eq("business_id", business.id)
        .in("service_type", ["fostering", "sitting"])
        .limit(1),
    ]);

  return {
    business,
    access: evaluateBusinessAccess(business),
    unreadCount: unreadCount ?? 0,
    hasBoardingRoomsFeature: (roomEligibleServices?.length ?? 0) > 0,
  };
}

export async function AppShell({
  children,
  redirectNext = "/dashboard",
}: {
  children: React.ReactNode;
  redirectNext?: string;
}) {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const ctx = await getAuthedBusinessContext(redirectNext);

  if (!ctx) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 p-6 text-center">
          <h1 className="text-lg font-bold text-stone-900">
            Could not load your business profile
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            Make sure you ran the latest SQL migration in your Supabase SQL
            Editor, then refresh this page.
          </p>
        </div>
      </div>
    );
  }

  const { business, access, unreadCount, hasBoardingRoomsFeature } = ctx;

  return (
    <div className="min-h-screen flex flex-col">
      <DashboardNav
        businessName={business.name}
        businessSlug={business.slug}
        logoUrl={business.logo_url}
        hasBoardingRoomsFeature={hasBoardingRoomsFeature}
        access={access}
        unreadCount={unreadCount}
      />

      {access.isReadOnly && (
        <div className="bg-rose-50 border-b border-rose-200 print:hidden">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm text-rose-900">
              <Lock className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <span>
                {access.effectiveStatus === "suspended" ? (
                  <>
                    <strong>Your shop is suspended (read-only).</strong> Your
                    public booking page is paused and all existing data is safe.
                    Contact Paw&amp;Book support.
                  </>
                ) : (
                  <>
                    <strong>Your 50-day free trial has ended.</strong> Your
                    dashboard is read-only and your public booking page shows
                    &ldquo;This shop is paused&rdquo;. All existing data is
                    safe.
                  </>
                )}
              </span>
            </div>
            <Link
              href="/billing"
              className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shrink-0"
            >
              Subscribe ($14.99/mo)
            </Link>
          </div>
        </div>
      )}

      {!access.isReadOnly && access.reminderMessage && (
        <div className="bg-amber-50 border-b border-amber-200 print:hidden">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm text-amber-900 font-medium">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              <span>{access.reminderMessage}</span>
            </div>
            <Link
              href="/billing"
              className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shrink-0"
            >
              Upgrade now
            </Link>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
