import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { evaluateBusinessAccess } from "@/lib/subscription";
import { getMonthPrefix, getTodayDateString } from "@/lib/format";
import { calculatePeriodReport, getMonthDateRange } from "@/lib/reports";
import type {
  AttendanceRecord,
  BookingWithDetails,
  Business,
  Expense,
  Service,
  StaffMember,
} from "@/types/database";
import { BookingsBoard } from "./bookings-board";

export default async function DashboardPage() {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const today = getTodayDateString();
  const monthPrefix = getMonthPrefix();
  const monthRange = getMonthDateRange(monthPrefix);

  const [
    businessRes,
    bookingsRes,
    servicesRes,
    staffRes,
    expensesRes,
    attendanceRes,
  ] = await Promise.all([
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
        service:services ( id, name, duration_minutes, service_type, pricing_unit ),
        customer:customers ( id, owner_name, phone, address, contact_note, pet_name, pet_type, vaccine_info, allergies, notes )
      `
      )
      .eq("business_id", user.id)
      .order("created_at", { ascending: false })
      .returns<BookingWithDetails[]>(),
    supabase
      .from("services")
      .select("id, name")
      .eq("business_id", user.id)
      .returns<Pick<Service, "id" | "name">[]>(),
    supabase
      .from("staff")
      .select("*")
      .eq("business_id", user.id)
      .order("name", { ascending: true })
      .returns<StaffMember[]>(),
    supabase
      .from("expenses")
      .select("expense_date, amount, category")
      .eq("business_id", user.id)
      .gte("expense_date", monthRange.startDate)
      .lte("expense_date", monthRange.endDate)
      .returns<Pick<Expense, "expense_date" | "amount" | "category">[]>(),
    supabase
      .from("attendance")
      .select("staff_id, attendance_date, status")
      .eq("business_id", user.id)
      .gte("attendance_date", monthRange.startDate)
      .lte("attendance_date", monthRange.endDate)
      .returns<
        Pick<AttendanceRecord, "staff_id" | "attendance_date" | "status">[]
      >(),
  ]);

  const business = businessRes.data;
  if (!business) return null;

  const access = evaluateBusinessAccess(business);
  const bookings = bookingsRes.data ?? [];
  const services = servicesRes.data ?? [];
  const staff = staffRes.data ?? [];
  const expenses = expensesRes.data ?? [];
  const attendance = attendanceRes.data ?? [];

  const monthlyProfit = calculatePeriodReport({
    bookings,
    expenses,
    staff,
    attendance,
    services,
    startDate: monthRange.startDate,
    endDate: monthRange.endDate,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Bookings Dashboard</h1>
        <p className="mt-1 text-sm text-stone-600">
          Track today&apos;s appointments, assign staff, contact pet owners via
          WhatsApp, and monitor this month&apos;s profit.
        </p>
      </div>

      <BookingsBoard
        businessId={business.id}
        businessName={business.name}
        businessLogoUrl={business.logo_url}
        businessPhone={business.shop_phone}
        businessAddress={business.map_address}
        bookings={bookings}
        staff={staff}
        currency={business.currency}
        businessSlug={business.slug}
        servicesCount={services.length}
        maxBookingsPerMonth={business.max_bookings_per_month ?? 500}
        isReadOnly={access.isReadOnly}
        initialToday={today}
        initialMonthPrefix={monthPrefix}
        monthlyProfitSummary={{
          revenue: monthlyProfit.revenue,
          totalCosts: monthlyProfit.totalCosts,
          profit: monthlyProfit.profit,
          profitPercent: monthlyProfit.profitPercent,
        }}
      />
    </div>
  );
}
