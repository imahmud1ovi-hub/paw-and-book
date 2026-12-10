import Link from "next/link";
import { PauseCircle, PawPrint } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { evaluateBusinessAccess } from "@/lib/subscription";
import { getTodayDateString } from "@/lib/format";
import { SetupNotice } from "@/components/setup-notice";
import type {
  Business,
  BusinessMedia,
  Service,
  WorkingHour,
} from "@/types/database";
import { PublicBookingForm } from "./booking-form";
import { PublicShopGallery } from "./shop-gallery";

export const dynamic = "force-dynamic";

export default async function PublicBookingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const { slug } = await params;
  const supabase = await createClient();

  const { data: business } = await supabase
    .from("businesses")
    .select("*")
    .eq("slug", slug)
    .maybeSingle<Business>();

  if (!business) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-stone-200 p-6 text-center">
          <h1 className="text-xl font-bold text-stone-900">Shop not found</h1>
          <p className="mt-2 text-sm text-stone-600">
            We couldn&apos;t find a pet business with the link{" "}
            <code className="bg-stone-100 px-1.5 py-0.5 rounded text-xs">
              /book/{slug}
            </code>
            .
          </p>
          <Link
            href="/"
            className="mt-5 inline-block text-sm font-semibold text-teal-700 hover:text-teal-800"
          >
            Back to Paw&amp;Book
          </Link>
        </div>
      </div>
    );
  }

  const access = evaluateBusinessAccess(business);
  if (access.isPublicPaused) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-amber-200 p-8 text-center shadow-xs">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <PauseCircle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-stone-900">
            This shop is paused
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            <strong>{business.name}</strong> is not accepting online bookings
            right now. Please check back later.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block text-sm font-semibold text-teal-700 hover:text-teal-800"
          >
            Back to Paw&amp;Book
          </Link>
        </div>
      </div>
    );
  }

  const [{ data: services }, { data: workingHours }, usageRes, mediaRes] =
    await Promise.all([
      supabase
        .from("services")
        .select("*")
        .eq("business_id", business.id)
        .eq("is_active", true)
        .order("created_at", { ascending: true })
        .returns<Service[]>(),
      supabase
        .from("working_hours")
        .select("*")
        .eq("business_id", business.id)
        .order("day_of_week", { ascending: true })
        .returns<WorkingHour[]>(),
      supabase.rpc("get_monthly_booking_usage", {
        p_business_id: business.id,
      }),
      supabase
        .from("business_media")
        .select("*")
        .eq("business_id", business.id)
        .order("created_at", { ascending: false })
        .returns<BusinessMedia[]>(),
    ]);

  const activeServices = services ?? [];
  const shopMedia = mediaRes.data ?? [];
  const usageRow = Array.isArray(usageRes.data)
    ? usageRes.data[0]
    : usageRes.data;
  const initialMonthlyCount =
    typeof usageRow?.monthly_count === "number" ? usageRow.monthly_count : 0;

  return (
    <div className="min-h-screen py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <header className="text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-xs">
            <PawPrint className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold text-stone-900">
            {business.name}
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Book an appointment for your pet in under a minute.
          </p>
        </header>

        <PublicShopGallery businessName={business.name} media={shopMedia} />

        {activeServices.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center">
            <h2 className="font-bold text-stone-900">
              Online booking is almost ready
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              {business.name} hasn&apos;t added any active services yet. Please
              check back soon.
            </p>
          </div>
        ) : (
          <PublicBookingForm
            business={business}
            services={activeServices}
            workingHours={workingHours ?? []}
            initialMonthlyCount={initialMonthlyCount}
            initialDate={getTodayDateString()}
          />
        )}

        <footer className="text-center text-xs text-stone-400 pt-2 flex items-center justify-center gap-3">
          <span>
            Powered by{" "}
            <Link href="/" className="hover:text-stone-600 underline">
              Paw&amp;Book
            </Link>
          </span>
          <span>•</span>
          <Link href="/privacy" className="hover:text-stone-600 underline">
            Privacy
          </Link>
          <span>•</span>
          <Link href="/terms" className="hover:text-stone-600 underline">
            Terms
          </Link>
        </footer>
      </div>
    </div>
  );
}
