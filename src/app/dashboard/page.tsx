import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { evaluateBusinessAccess } from "@/lib/subscription";
import { getMonthPrefix, getTodayDateString } from "@/lib/format";
import type { BookingWithDetails, Business } from "@/types/database";
import { BookingsBoard } from "./bookings-board";

export default async function DashboardPage() {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [{ data: business }, { data: bookings }, { count: servicesCount }] =
    await Promise.all([
      supabase
        .from("businesses")
        .select("*")
        .eq("id", user.id)
        .single<Business>(),
      supabase
        .from("bookings")
        .select(
          `
          *,
          service:services ( id, name, duration_minutes ),
          customer:customers ( id, owner_name, phone, address, contact_note, pet_name, pet_type, vaccine_info, allergies, notes )
        `
        )
        .eq("business_id", user.id)
        .order("created_at", { ascending: false })
        .returns<BookingWithDetails[]>(),
      supabase
        .from("services")
        .select("id", { count: "exact", head: true })
        .eq("business_id", user.id),
    ]);

  if (!business) return null;

  const access = evaluateBusinessAccess(business);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Bookings Dashboard</h1>
        <p className="mt-1 text-sm text-stone-600">
          Track today&apos;s appointments, contact pet owners via WhatsApp, and
          mark each booking Paid or Unpaid.
        </p>
      </div>

      <BookingsBoard
        businessId={business.id}
        bookings={bookings ?? []}
        currency={business.currency}
        businessSlug={business.slug}
        servicesCount={servicesCount ?? 0}
        maxBookingsPerMonth={business.max_bookings_per_month ?? 500}
        isReadOnly={access.isReadOnly}
        initialToday={getTodayDateString()}
        initialMonthPrefix={getMonthPrefix()}
      />
    </div>
  );
}
