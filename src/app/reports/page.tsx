import { AppShell, getAuthedBusinessContext } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { getTodayDateString } from "@/lib/format";
import type {
  AttendanceRecord,
  Booking,
  Expense,
  Service,
  StaffMember,
} from "@/types/database";
import { ReportsView } from "./reports-view";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const ctx = await getAuthedBusinessContext("/reports");

  let bookings: Pick<
    Booking,
    | "id"
    | "service_id"
    | "staff_id"
    | "booking_date"
    | "price_at_booking"
    | "status"
    | "payment_status"
  >[] = [];
  let expenses: Pick<Expense, "expense_date" | "amount" | "category">[] = [];
  let staff: StaffMember[] = [];
  let attendance: Pick<
    AttendanceRecord,
    "staff_id" | "attendance_date" | "status"
  >[] = [];
  let services: Pick<Service, "id" | "name">[] = [];

  if (ctx) {
    const supabase = await createClient();
    const [bkRes, expRes, staffRes, attRes, svcRes] = await Promise.all([
      supabase
        .from("bookings")
        .select(
          "id, service_id, staff_id, booking_date, price_at_booking, status, payment_status"
        )
        .eq("business_id", ctx.business.id)
        .returns<typeof bookings>(),
      supabase
        .from("expenses")
        .select("expense_date, amount, category")
        .eq("business_id", ctx.business.id)
        .returns<typeof expenses>(),
      supabase
        .from("staff")
        .select("*")
        .eq("business_id", ctx.business.id)
        .order("name", { ascending: true })
        .returns<StaffMember[]>(),
      supabase
        .from("attendance")
        .select("staff_id, attendance_date, status")
        .eq("business_id", ctx.business.id)
        .returns<typeof attendance>(),
      supabase
        .from("services")
        .select("id, name")
        .eq("business_id", ctx.business.id)
        .returns<typeof services>(),
    ]);

    bookings = bkRes.data ?? [];
    expenses = expRes.data ?? [];
    staff = staffRes.data ?? [];
    attendance = attRes.data ?? [];
    services = svcRes.data ?? [];
  }

  return (
    <AppShell redirectNext="/reports">
      {ctx && (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-stone-900">
              Profit &amp; Business Reports
            </h1>
            <p className="mt-1 text-sm text-stone-600">
              Revenue from paid bookings minus staff costs and shop expenses.
            </p>
          </div>

          <ReportsView
            bookings={bookings}
            expenses={expenses}
            staff={staff}
            attendance={attendance}
            services={services}
            currency={ctx.business.currency}
            initialToday={getTodayDateString()}
          />
        </div>
      )}
    </AppShell>
  );
}
