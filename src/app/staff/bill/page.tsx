import { AppShell, getAuthedBusinessContext } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { getMonthPrefix } from "@/lib/format";
import { calculateStaffRowForRange, getMonthDateRange } from "@/lib/reports";
import type {
  AttendanceRecord,
  Booking,
  StaffMember,
  StaffPayslip,
} from "@/types/database";
import { StaffSubNav } from "../staff-subnav";
import { StaffBillManager, type PayslipDisplayRow } from "./bill-manager";

export const dynamic = "force-dynamic";

export default async function StaffBillPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const sp = await searchParams;
  const month =
    sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : getMonthPrefix();
  const range = getMonthDateRange(month);

  const ctx = await getAuthedBusinessContext(`/staff/bill?month=${month}`);

  let rows: PayslipDisplayRow[] = [];

  if (ctx) {
    const supabase = await createClient();
    const [staffRes, bookingsRes, attRes, payslipRes] = await Promise.all([
      supabase
        .from("staff")
        .select("*")
        .eq("business_id", ctx.business.id)
        .order("name", { ascending: true })
        .returns<StaffMember[]>(),
      supabase
        .from("bookings")
        .select(
          "id, service_id, staff_id, booking_date, price_at_booking, status, payment_status"
        )
        .eq("business_id", ctx.business.id)
        .gte("booking_date", range.startDate)
        .lte("booking_date", range.endDate)
        .returns<
          Pick<
            Booking,
            | "id"
            | "service_id"
            | "staff_id"
            | "booking_date"
            | "price_at_booking"
            | "status"
            | "payment_status"
          >[]
        >(),
      supabase
        .from("attendance")
        .select("staff_id, attendance_date, status")
        .eq("business_id", ctx.business.id)
        .gte("attendance_date", range.startDate)
        .lte("attendance_date", range.endDate)
        .returns<
          Pick<AttendanceRecord, "staff_id" | "attendance_date" | "status">[]
        >(),
      supabase
        .from("staff_payslips")
        .select("*")
        .eq("business_id", ctx.business.id)
        .eq("bill_month", month)
        .returns<StaffPayslip[]>(),
    ]);

    const payslipMap = new Map(
      (payslipRes.data ?? []).map((p) => [p.staff_id, p.payment_status])
    );

    rows = (staffRes.data ?? []).map((member) => {
      const calc = calculateStaffRowForRange({
        member,
        bookings: bookingsRes.data ?? [],
        attendance: attRes.data ?? [],
        startDate: range.startDate,
        endDate: range.endDate,
      });

      return {
        ...calc,
        paymentStatus: payslipMap.get(member.id) ?? "unpaid",
      };
    });
  }

  return (
    <AppShell redirectNext={`/staff/bill?month=${month}`}>
      {ctx && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div>
              <h1 className="text-2xl font-bold text-stone-900">
                Staff Bill &amp; Payslips
              </h1>
              <p className="mt-1 text-sm text-stone-600">
                Monthly salary summary matching your Profit Reports — mark paid,
                print, or download individual payslips.
              </p>
            </div>
            <StaffSubNav />
          </div>

          <StaffBillManager
            businessName={ctx.business.name}
            month={month}
            currency={ctx.business.currency}
            rows={rows}
            isReadOnly={ctx.access.isReadOnly}
          />
        </div>
      )}
    </AppShell>
  );
}
