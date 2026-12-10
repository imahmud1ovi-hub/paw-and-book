import Link from "next/link";
import { PawPrint } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { SetupNotice } from "@/components/setup-notice";
import type { Business, Service, WorkingHour } from "@/types/database";
import { PublicBookingForm } from "./booking-form";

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

  const [{ data: services }, { data: workingHours }] = await Promise.all([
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
  ]);

  const activeServices = services ?? [];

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

        {activeServices.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center">
            <h2 className="font-bold text-stone-900">
              Online booking is almost ready
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              {business.name} hasn&apos;t added any active services yet. Please check
              back soon.
            </p>
          </div>
        ) : (
          <PublicBookingForm
            business={business}
            services={activeServices}
            workingHours={workingHours ?? []}
          />
        )}

        <footer className="text-center text-xs text-stone-400 pt-2">
          Powered by{" "}
          <Link href="/" className="hover:text-stone-600 underline">
            Paw&amp;Book
          </Link>
        </footer>
      </div>
    </div>
  );
}
