import Link from "next/link";
import { ArrowLeft, CalendarCheck, CircleDollarSign, Clock, Scissors } from "lucide-react";
import { AppShell, getAuthedBusinessContext } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { formatPrice, formatTime12h, getMonthPrefix } from "@/lib/format";
import { calculateStaffRowForRange, getMonthDateRange } from "@/lib/reports";
import type {
  AttendanceRecord,
  BookingWithDetails,
  StaffMember,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function StaffDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const month =
    sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : getMonthPrefix();
  const range = getMonthDateRange(month);

  const ctx = await getAuthedBusinessContext(`/staff/${id}`);

  let member: StaffMember | null = null;
  let bookings: BookingWithDetails[] = [];
  let attendance: AttendanceRecord[] = [];

  if (ctx) {
    const supabase = await createClient();
    const [memberRes, bookingsRes, attendanceRes] = await Promise.all([
      supabase
        .from("staff")
        .select("*")
        .eq("id", id)
        .eq("business_id", ctx.business.id)
        .maybeSingle<StaffMember>(),
      supabase
        .from("bookings")
        .select(
          `
          *,
          service:services ( id, name, duration_minutes ),
          customer:customers ( id, owner_name, phone, address, contact_note, pet_name, pet_type, vaccine_info, allergies, notes )
        `
        )
        .eq("business_id", ctx.business.id)
        .eq("staff_id", id)
        .gte("booking_date", range.startDate)
        .lte("booking_date", range.endDate)
        .order("booking_date", { ascending: false })
        .order("start_time", { ascending: true })
        .returns<BookingWithDetails[]>(),
      supabase
        .from("attendance")
        .select("*")
        .eq("business_id", ctx.business.id)
        .eq("staff_id", id)
        .gte("attendance_date", range.startDate)
        .lte("attendance_date", range.endDate)
        .order("attendance_date", { ascending: false })
        .returns<AttendanceRecord[]>(),
    ]);

    member = memberRes.data ?? null;
    bookings = bookingsRes.data ?? [];
    attendance = attendanceRes.data ?? [];
  }

  return (
    <AppShell redirectNext={`/staff/${id}`}>
      {ctx && !member && (
        <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center">
          <h1 className="text-lg font-bold text-stone-900">
            Staff member not found
          </h1>
          <Link
            href="/staff"
            className="mt-4 inline-block text-sm font-semibold text-teal-700 hover:underline"
          >
            Back to staff list
          </Link>
        </div>
      )}

      {ctx && member && (() => {
        const stats = calculateStaffRowForRange({
          member,
          bookings,
          attendance,
          startDate: range.startDate,
          endDate: range.endDate,
        });

        // Group services per day
        const byDay = new Map<
          string,
          { date: string; services: number; paidRevenue: number }
        >();
        for (const b of bookings) {
          if (b.status === "cancelled") continue;
          const cur = byDay.get(b.booking_date) ?? {
            date: b.booking_date,
            services: 0,
            paidRevenue: 0,
          };
          if (b.payment_status === "paid" || b.status === "completed") {
            cur.services += 1;
          }
          if (b.payment_status === "paid") {
            cur.paidRevenue += Number(b.price_at_booking);
          }
          byDay.set(b.booking_date, cur);
        }
        const dailyRows = Array.from(byDay.values()).sort((a, b) =>
          b.date.localeCompare(a.date)
        );

        const currency = ctx.business.currency;

        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Link
                  href="/staff"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline mb-2"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Staff
                </Link>
                <h1 className="text-2xl font-bold text-stone-900">
                  {member.name}{" "}
                  <span className="text-base font-semibold text-teal-700">
                    ({member.role})
                  </span>
                </h1>
                <p className="mt-1 text-xs text-stone-500 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    Duty: {formatTime12h(member.duty_start)} –{" "}
                    {formatTime12h(member.duty_end)}
                  </span>
                  <span>Salary type: {member.salary_type}</span>
                  <span>Joined: {member.joined_date}</span>
                </p>
              </div>

              <form className="flex items-center gap-2">
                <input
                  type="month"
                  name="month"
                  defaultValue={month}
                  className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm font-semibold text-stone-900"
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-semibold cursor-pointer"
                >
                  Load month
                </button>
              </form>
            </div>

            {/* Summary KPI Cards */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-stone-500">
                  <span>Services done</span>
                  <Scissors className="h-4 w-4 text-teal-600" />
                </div>
                <div className="mt-2 text-3xl font-extrabold text-stone-900">
                  {stats.servicesDone}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-emerald-700">
                  <span>Revenue generated</span>
                  <CircleDollarSign className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="mt-2 text-3xl font-extrabold text-emerald-700">
                  {formatPrice(stats.revenueGenerated, currency)}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-amber-200 p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-amber-800">
                  <span>Salary due ({month})</span>
                  <CircleDollarSign className="h-4 w-4 text-amber-600" />
                </div>
                <div className="mt-2 text-3xl font-extrabold text-amber-800">
                  {formatPrice(stats.salaryDue, currency)}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-stone-500">
                  <span>Attendance</span>
                  <CalendarCheck className="h-4 w-4 text-teal-600" />
                </div>
                <div className="mt-2 text-sm font-bold text-stone-900 space-y-0.5">
                  <div className="text-emerald-700">
                    Present: {stats.presentDays}
                  </div>
                  <div className="text-rose-700">Absent: {stats.absentDays}</div>
                  <div className="text-amber-700">Leave: {stats.leaveDays}</div>
                </div>
              </div>
            </section>

            {/* Services per Day */}
            <section className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between">
                <h2 className="text-base font-bold text-stone-900">
                  Services per day ({month})
                </h2>
                <Link
                  href={`/staff/bill?month=${month}`}
                  className="text-xs font-semibold text-teal-700 hover:underline"
                >
                  Open monthly payslip →
                </Link>
              </div>
              {dailyRows.length === 0 ? (
                <div className="p-6 text-center text-sm text-stone-500">
                  No assigned bookings in {month}. Assign bookings to{" "}
                  {member.name} from the Bookings Dashboard.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-stone-50 text-xs uppercase text-stone-500">
                      <tr>
                        <th className="px-5 py-3">Date</th>
                        <th className="px-5 py-3">Services Done</th>
                        <th className="px-5 py-3 text-right">
                          Paid Revenue Generated
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {dailyRows.map((row) => (
                        <tr key={row.date}>
                          <td className="px-5 py-3 font-semibold text-stone-900">
                            {row.date}
                          </td>
                          <td className="px-5 py-3 text-stone-700">
                            {row.services}
                          </td>
                          <td className="px-5 py-3 text-right font-bold text-emerald-700">
                            {formatPrice(row.paidRevenue, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        );
      })()}
    </AppShell>
  );
}
