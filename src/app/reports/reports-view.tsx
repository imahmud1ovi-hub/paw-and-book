"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  CircleDollarSign,
  Percent,
  Receipt,
  TrendingUp,
} from "lucide-react";
import type {
  AttendanceRecord,
  Booking,
  Expense,
  Service,
  StaffMember,
} from "@/types/database";
import { formatPrice } from "@/lib/format";
import {
  calculatePeriodReport,
  getPresetDateRange,
  type ReportPreset,
} from "@/lib/reports";

type ReportsBooking = Pick<
  Booking,
  | "id"
  | "service_id"
  | "staff_id"
  | "booking_date"
  | "price_at_booking"
  | "status"
  | "payment_status"
>;

export function ReportsView({
  bookings,
  expenses,
  staff,
  attendance,
  services,
  currency,
  initialToday,
}: {
  bookings: ReportsBooking[];
  expenses: Pick<Expense, "expense_date" | "amount" | "category">[];
  staff: StaffMember[];
  attendance: Pick<
    AttendanceRecord,
    "staff_id" | "attendance_date" | "status"
  >[];
  services: Pick<Service, "id" | "name">[];
  currency: string;
  initialToday: string;
}) {
  const initialRange = useMemo(
    () => getPresetDateRange("this_month", initialToday),
    [initialToday]
  );

  const [preset, setPreset] = useState<ReportPreset>("this_month");
  const [customStart, setCustomStart] = useState<string>(
    initialRange.startDate
  );
  const [customEnd, setCustomEnd] = useState<string>(initialRange.endDate);

  const activeRange = useMemo(() => {
    if (preset === "custom") {
      const start = customStart <= customEnd ? customStart : customEnd;
      const end = customStart <= customEnd ? customEnd : customStart;
      return { startDate: start, endDate: end };
    }
    return getPresetDateRange(preset, initialToday);
  }, [preset, customStart, customEnd, initialToday]);

  const report = useMemo(
    () =>
      calculatePeriodReport({
        bookings,
        expenses,
        staff,
        attendance,
        services,
        startDate: activeRange.startDate,
        endDate: activeRange.endDate,
      }),
    [bookings, expenses, staff, attendance, services, activeRange]
  );

  const monthForLink = activeRange.startDate.slice(0, 7);

  return (
    <div className="space-y-6">
      {/* Period Filters */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1.5">
          {(
            [
              { id: "today", label: "Today" },
              { id: "this_week", label: "This Week" },
              { id: "this_month", label: "This Month" },
              { id: "last_month", label: "Last Month" },
              { id: "custom", label: "Custom" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPreset(item.id)}
              className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                preset === item.id
                  ? "bg-teal-600 text-white border-teal-600"
                  : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {preset === "custom" ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold text-stone-900"
            />
            <span className="text-stone-500">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold text-stone-900"
            />
          </div>
        ) : (
          <span className="text-xs font-medium text-stone-500">
            {activeRange.startDate} to {activeRange.endDate}
          </span>
        )}
      </section>

      {/* Top 6 KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
        <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-emerald-700">
            <span>Revenue</span>
            <CircleDollarSign className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-xl font-extrabold text-emerald-700">
            {formatPrice(report.revenue, currency)}
          </div>
          <p className="mt-0.5 text-[11px] text-stone-500">Paid bookings only</p>
        </div>

        <div className="bg-white rounded-2xl border border-rose-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-rose-700">
            <span>Costs</span>
            <Receipt className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 text-xl font-extrabold text-rose-700">
            {formatPrice(report.totalCosts, currency)}
          </div>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Staff {formatPrice(report.staffCost, currency)} + Exp{" "}
            {formatPrice(report.otherCosts, currency)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-teal-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-teal-800">
            <span>Profit</span>
            <TrendingUp className="h-4 w-4 text-teal-600" />
          </div>
          <div
            className={`mt-2 text-xl font-extrabold ${
              report.profit >= 0 ? "text-teal-700" : "text-rose-700"
            }`}
          >
            {formatPrice(report.profit, currency)}
          </div>
          <p className="mt-0.5 text-[11px] text-stone-500">Revenue − Costs</p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-stone-500">
            <span>Profit %</span>
            <Percent className="h-4 w-4 text-teal-600" />
          </div>
          <div
            className={`mt-2 text-xl font-extrabold ${
              report.profitPercent >= 0 ? "text-stone-900" : "text-rose-700"
            }`}
          >
            {report.profitPercent.toFixed(1)}%
          </div>
          <p className="mt-0.5 text-[11px] text-stone-500">Profit margin</p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-stone-500">
            <span>Bookings</span>
            <CalendarCheck className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 text-xl font-extrabold text-stone-900">
            {report.totalBookings}
          </div>
          <p className="mt-0.5 text-[11px] text-stone-500">
            {report.cancelledBookings} cancelled
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-amber-800">
            <span>Paid vs Unpaid</span>
            <CheckCircle2 className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-xl font-extrabold text-stone-900">
            <span className="text-emerald-700">{report.paidBookings}</span>
            <span className="text-stone-400 mx-1">/</span>
            <span className="text-amber-700">{report.unpaidBookings}</span>
          </div>
          <p className="mt-0.5 text-[11px] text-stone-500">Paid / Unpaid</p>
        </div>
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bar Chart: Revenue vs Cost vs Profit */}
        <div className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-xs">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-teal-600" />
            Revenue vs Costs vs Profit (per {report.chartGranularity})
          </h2>
          <p className="text-xs text-stone-500 mt-0.5 mb-4">
            Currency: {currency}
          </p>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.chartBuckets}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(value) =>
                    formatPrice(Number(value ?? 0), currency)
                  }
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="revenue"
                  name="Revenue"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="costs"
                  name="Costs"
                  fill="#e11d48"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="profit"
                  name="Profit"
                  fill="#0d9488"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Line Chart: Profit Trend */}
        <div className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-xs">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-teal-600" />
            Profit Trend (per {report.chartGranularity})
          </h2>
          <p className="text-xs text-stone-500 mt-0.5 mb-4">
            Net profit after staff salary &amp; shop expenses
          </p>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={report.chartBuckets}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(value) =>
                    formatPrice(Number(value ?? 0), currency)
                  }
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="profit"
                  name="Profit"
                  stroke="#0d9488"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#059669"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Breakdown Tables */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Breakdown by Service */}
        <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-100">
            <h2 className="text-base font-bold text-stone-900">
              Breakdown by Service
            </h2>
          </div>

          {report.serviceBreakdown.length === 0 ? (
            <div className="p-6 text-center text-sm text-stone-500">
              No bookings in this date range.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-stone-50 text-xs uppercase text-stone-500">
                  <tr>
                    <th className="px-5 py-3">Service</th>
                    <th className="px-4 py-3 text-right">Bookings</th>
                    <th className="px-4 py-3 text-right">Paid</th>
                    <th className="px-5 py-3 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {report.serviceBreakdown.map((row) => (
                    <tr key={row.serviceId}>
                      <td className="px-5 py-3 font-semibold text-stone-900">
                        {row.serviceName}
                      </td>
                      <td className="px-4 py-3 text-right text-stone-700">
                        {row.bookingsCount}
                      </td>
                      <td className="px-4 py-3 text-right text-emerald-700 font-semibold">
                        {row.paidCount}
                      </td>
                      <td className="px-5 py-3 text-right font-bold text-stone-900">
                        {formatPrice(row.revenue, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Breakdown by Staff */}
        <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-900">
              Breakdown by Staff
            </h2>
            <Link
              href={`/staff/bill?month=${monthForLink}`}
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Open Payslips →
            </Link>
          </div>

          {report.staffBreakdown.length === 0 ? (
            <div className="p-6 text-center text-sm text-stone-500">
              No staff added yet.{" "}
              <Link href="/staff" className="text-teal-700 font-semibold underline">
                Add staff
              </Link>{" "}
              to track staff costs &amp; performance.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-stone-50 text-xs uppercase text-stone-500">
                  <tr>
                    <th className="px-5 py-3">Staff</th>
                    <th className="px-3 py-3 text-right">Services</th>
                    <th className="px-3 py-3 text-right">Present</th>
                    <th className="px-3 py-3 text-right">Revenue</th>
                    <th className="px-5 py-3 text-right">Salary Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {report.staffBreakdown.map((row) => (
                    <tr key={row.staffId}>
                      <td className="px-5 py-3">
                        <Link
                          href={`/staff/${row.staffId}?month=${monthForLink}`}
                          className="font-semibold text-stone-900 hover:text-teal-700"
                        >
                          {row.name}
                        </Link>
                        <div className="text-[11px] text-stone-500">
                          {row.role} • {row.salaryType}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right text-stone-700">
                        {row.servicesDone}
                      </td>
                      <td className="px-3 py-3 text-right text-stone-700">
                        {row.presentDays}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-emerald-700">
                        {formatPrice(row.revenueGenerated, currency)}
                      </td>
                      <td className="px-5 py-3 text-right font-bold text-amber-800">
                        {formatPrice(row.salaryDue, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
