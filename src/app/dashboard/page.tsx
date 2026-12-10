import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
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
          customer:customers ( id, owner_name, contact_note, pet_name, vaccine_info, allergies, notes )
        `
        )
        .eq("business_id", user.id)
        .order("booking_date", { ascending: true })
        .order("start_time", { ascending: true })
        .returns<BookingWithDetails[]>(),
      supabase
        .from("services")
        .select("id", { count: "exact", head: true })
        .eq("business_id", user.id),
    ]);

  if (!business) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Bookings Dashboard</h1>
        <p className="mt-1 text-sm text-stone-600">
          Track today&apos;s appointments and mark each booking Paid or Unpaid.
        </p>
      </div>

      <BookingsBoard
        bookings={bookings ?? []}
        currency={business.currency}
        businessSlug={business.slug}
        servicesCount={servicesCount ?? 0}
      />
    </div>
  );
}
