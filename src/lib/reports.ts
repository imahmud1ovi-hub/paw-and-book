import type {
  AttendanceRecord,
  Booking,
  Expense,
  Service,
  StaffMember,
} from "@/types/database";

export type ReportPreset =
  | "today"
  | "this_week"
  | "this_month"
  | "last_month"
  | "custom";

export type DateRange = {
  startDate: string; // YYYY-MM-DD (inclusive)
  endDate: string; // YYYY-MM-DD (inclusive)
};

export type StaffReportRow = {
  staffId: string;
  name: string;
  role: string;
  salaryType: StaffMember["salary_type"];
  salaryAmount: number;
  active: boolean;
  servicesDone: number;
  revenueGenerated: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  lateDays: number;
  salaryDue: number;
};

export type ServiceBreakdownRow = {
  serviceId: string;
  serviceName: string;
  bookingsCount: number;
  paidCount: number;
  revenue: number;
};

export type ChartBucket = {
  label: string;
  revenue: number;
  costs: number;
  profit: number;
};

export type PeriodReport = {
  startDate: string;
  endDate: string;
  revenue: number;
  staffCost: number;
  otherCosts: number;
  totalCosts: number;
  profit: number;
  profitPercent: number;
  totalBookings: number;
  paidBookings: number;
  unpaidBookings: number;
  cancelledBookings: number;
  staffBreakdown: StaffReportRow[];
  serviceBreakdown: ServiceBreakdownRow[];
  chartBuckets: ChartBucket[];
  chartGranularity: "day" | "week";
};

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseDateStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export function getMonthDateRange(monthStr: string): DateRange {
  const [rawY, rawM] = monthStr.split("-").map(Number);
  const year = Number.isFinite(rawY) ? rawY : new Date().getFullYear();
  const month = Number.isFinite(rawM) ? rawM : new Date().getMonth() + 1;
  const lastDay = getDaysInMonth(year, month - 1);
  const mm = String(month).padStart(2, "0");
  return {
    startDate: `${year}-${mm}-01`,
    endDate: `${year}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}

export function getPresetDateRange(
  preset: Exclude<ReportPreset, "custom">,
  todayStr: string
): DateRange {
  const today = parseDateStr(todayStr);

  if (preset === "today") {
    return { startDate: todayStr, endDate: todayStr };
  }

  if (preset === "this_week") {
    // 7-day window starting Sunday of current week through Saturday (or today)
    const start = new Date(today);
    start.setDate(today.getDate() - today.getDay());
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { startDate: toDateStr(start), endDate: toDateStr(end) };
  }

  if (preset === "this_month") {
    const y = today.getFullYear();
    const m = today.getMonth();
    const lastDay = getDaysInMonth(y, m);
    const mm = String(m + 1).padStart(2, "0");
    return {
      startDate: `${y}-${mm}-01`,
      endDate: `${y}-${mm}-${String(lastDay).padStart(2, "0")}`,
    };
  }

  // last_month
  const prevMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const y = prevMonthDate.getFullYear();
  const m = prevMonthDate.getMonth();
  const lastDay = getDaysInMonth(y, m);
  const mm = String(m + 1).padStart(2, "0");
  return {
    startDate: `${y}-${mm}-01`,
    endDate: `${y}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Compute monthly salary due across [startDate, endDate] with pro-rata support
 * when a staff member joined mid-month or when viewing a partial month range.
 */
export function computeMonthlySalaryForRange(
  salaryAmount: number,
  joinedDateStr: string,
  startDateStr: string,
  endDateStr: string
): number {
  if (salaryAmount <= 0) return 0;

  const rangeStart = parseDateStr(startDateStr);
  const rangeEnd = parseDateStr(endDateStr);
  const joined = parseDateStr(joinedDateStr || startDateStr);

  if (rangeEnd < rangeStart || joined > rangeEnd) return 0;

  const effectiveStart = joined > rangeStart ? joined : rangeStart;

  // Iterate month by month overlapping [effectiveStart, rangeEnd]
  let total = 0;
  let cursorYear = effectiveStart.getFullYear();
  let cursorMonth = effectiveStart.getMonth();

  while (
    cursorYear < rangeEnd.getFullYear() ||
    (cursorYear === rangeEnd.getFullYear() &&
      cursorMonth <= rangeEnd.getMonth())
  ) {
    const daysInThisMonth = getDaysInMonth(cursorYear, cursorMonth);
    const monthStart = new Date(cursorYear, cursorMonth, 1);
    const monthEnd = new Date(cursorYear, cursorMonth, daysInThisMonth);

    const overlapStart =
      effectiveStart > monthStart ? effectiveStart : monthStart;
    const overlapEnd = rangeEnd < monthEnd ? rangeEnd : monthEnd;

    if (overlapEnd >= overlapStart) {
      const activeDays =
        Math.round(
          (overlapEnd.getTime() - overlapStart.getTime()) /
            (24 * 60 * 60 * 1000)
        ) + 1;
      total += salaryAmount * (activeDays / daysInThisMonth);
    }

    cursorMonth++;
    if (cursorMonth > 11) {
      cursorMonth = 0;
      cursorYear++;
    }
  }

  return round2(total);
}

type ReportBookingInput = Pick<
  Booking,
  | "id"
  | "service_id"
  | "staff_id"
  | "booking_date"
  | "price_at_booking"
  | "status"
  | "payment_status"
>;

type ReportExpenseInput = Pick<Expense, "expense_date" | "amount" | "category">;

type ReportAttendanceInput = Pick<
  AttendanceRecord,
  "staff_id" | "attendance_date" | "status"
>;

type ReportStaffInput = Pick<
  StaffMember,
  | "id"
  | "name"
  | "role"
  | "salary_type"
  | "salary_amount"
  | "joined_date"
  | "active"
>;

type ReportServiceInput = Pick<Service, "id" | "name">;

export function calculateStaffRowForRange(params: {
  member: ReportStaffInput;
  bookings: ReportBookingInput[];
  attendance: ReportAttendanceInput[];
  startDate: string;
  endDate: string;
}): StaffReportRow {
  const { member, bookings, attendance, startDate, endDate } = params;

  const staffBookings = bookings.filter(
    (b) =>
      b.staff_id === member.id &&
      b.booking_date >= startDate &&
      b.booking_date <= endDate &&
      b.status !== "cancelled"
  );

  // Paid bookings count toward revenue; paid or completed count as services done
  const paidBookings = staffBookings.filter((b) => b.payment_status === "paid");
  const completedOrPaid = staffBookings.filter(
    (b) => b.payment_status === "paid" || b.status === "completed"
  );

  const servicesDone = completedOrPaid.length;
  const revenueGenerated = round2(
    paidBookings.reduce((sum, b) => sum + Number(b.price_at_booking), 0)
  );

  const staffAttendance = attendance.filter(
    (a) =>
      a.staff_id === member.id &&
      a.attendance_date >= startDate &&
      a.attendance_date <= endDate
  );

  let presentDays = 0;
  let absentDays = 0;
  let leaveDays = 0;
  let lateDays = 0;

  for (const a of staffAttendance) {
    if (a.status === "present") presentDays++;
    else if (a.status === "late") {
      lateDays++;
      presentDays++; // late counts as worked/present day for per_day salary
    } else if (a.status === "absent") absentDays++;
    else if (a.status === "leave") leaveDays++;
  }

  const rate = Number(member.salary_amount) || 0;
  let salaryDue = 0;

  if (member.salary_type === "per_service") {
    salaryDue = round2(servicesDone * rate);
  } else if (member.salary_type === "per_day") {
    salaryDue = round2(presentDays * rate);
  } else if (member.salary_type === "percent") {
    salaryDue = round2((revenueGenerated * rate) / 100);
  } else if (member.salary_type === "monthly") {
    salaryDue = member.active
      ? computeMonthlySalaryForRange(
          rate,
          member.joined_date,
          startDate,
          endDate
        )
      : 0;
  }

  return {
    staffId: member.id,
    name: member.name,
    role: member.role,
    salaryType: member.salary_type,
    salaryAmount: rate,
    active: member.active,
    servicesDone,
    revenueGenerated,
    presentDays,
    absentDays,
    leaveDays,
    lateDays,
    salaryDue,
  };
}

export function calculatePeriodReport(params: {
  bookings: ReportBookingInput[];
  expenses: ReportExpenseInput[];
  staff: ReportStaffInput[];
  attendance: ReportAttendanceInput[];
  services: ReportServiceInput[];
  startDate: string;
  endDate: string;
}): PeriodReport {
  const {
    bookings,
    expenses,
    staff,
    attendance,
    services,
    startDate,
    endDate,
  } = params;

  const rangeBookings = bookings.filter(
    (b) => b.booking_date >= startDate && b.booking_date <= endDate
  );

  const nonCancelled = rangeBookings.filter((b) => b.status !== "cancelled");
  const paidList = nonCancelled.filter((b) => b.payment_status === "paid");
  const unpaidList = nonCancelled.filter((b) => b.payment_status === "unpaid");
  const cancelledList = rangeBookings.filter((b) => b.status === "cancelled");

  // Revenue = sum of price_at_booking for Paid & non-cancelled bookings ONLY
  const revenue = round2(
    paidList.reduce((sum, b) => sum + Number(b.price_at_booking), 0)
  );

  // Other costs = sum of expenses in date range
  const rangeExpenses = expenses.filter(
    (e) => e.expense_date >= startDate && e.expense_date <= endDate
  );
  const otherCosts = round2(
    rangeExpenses.reduce((sum, e) => sum + Number(e.amount), 0)
  );

  // Staff costs
  const staffBreakdown = staff.map((member) =>
    calculateStaffRowForRange({
      member,
      bookings: rangeBookings,
      attendance,
      startDate,
      endDate,
    })
  );

  const staffCost = round2(
    staffBreakdown.reduce((sum, row) => sum + row.salaryDue, 0)
  );

  const totalCosts = round2(staffCost + otherCosts);
  const profit = round2(revenue - totalCosts);
  const profitPercent = revenue > 0 ? round2((profit / revenue) * 100) : 0;

  // Service breakdown
  const serviceNameMap = new Map(services.map((s) => [s.id, s.name]));
  const serviceAgg = new Map<string, ServiceBreakdownRow>();

  for (const b of nonCancelled) {
    const key = b.service_id;
    const existing = serviceAgg.get(key) ?? {
      serviceId: key,
      serviceName: serviceNameMap.get(key) ?? "Service",
      bookingsCount: 0,
      paidCount: 0,
      revenue: 0,
    };
    existing.bookingsCount += 1;
    if (b.payment_status === "paid") {
      existing.paidCount += 1;
      existing.revenue = round2(existing.revenue + Number(b.price_at_booking));
    }
    serviceAgg.set(key, existing);
  }

  const serviceBreakdown = Array.from(serviceAgg.values()).sort(
    (a, b) => b.revenue - a.revenue
  );

  // Build chart buckets: per day if <= 14 days, per week if > 14 days
  const startDt = parseDateStr(startDate);
  const endDt = parseDateStr(endDate);
  const spanDays =
    Math.max(
      1,
      Math.round((endDt.getTime() - startDt.getTime()) / (24 * 60 * 60 * 1000)) +
        1
    );

  const chartGranularity: "day" | "week" = spanDays <= 14 ? "day" : "week";
  const chartBuckets: ChartBucket[] = [];

  if (chartGranularity === "day") {
    for (let i = 0; i < spanDays; i++) {
      const cur = new Date(startDt);
      cur.setDate(startDt.getDate() + i);
      const dayStr = toDateStr(cur);
      const bucketRev = round2(
        paidList
          .filter((b) => b.booking_date === dayStr)
          .reduce((s, b) => s + Number(b.price_at_booking), 0)
      );
      const bucketExp = round2(
        rangeExpenses
          .filter((e) => e.expense_date === dayStr)
          .reduce((s, e) => s + Number(e.amount), 0)
      );
      const bucketStaff = round2(
        staff.reduce(
          (s, member) =>
            s +
            calculateStaffRowForRange({
              member,
              bookings: rangeBookings,
              attendance,
              startDate: dayStr,
              endDate: dayStr,
            }).salaryDue,
          0
        )
      );
      const bucketCosts = round2(bucketExp + bucketStaff);
      chartBuckets.push({
        label: cur.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        revenue: bucketRev,
        costs: bucketCosts,
        profit: round2(bucketRev - bucketCosts),
      });
    }
  } else {
    // Group into 7-day week chunks covering [startDate, endDate]
    let chunkStart = new Date(startDt);
    let weekNum = 1;
    while (chunkStart <= endDt) {
      const chunkEnd = new Date(chunkStart);
      chunkEnd.setDate(chunkStart.getDate() + 6);
      const actualEnd = chunkEnd > endDt ? endDt : chunkEnd;

      const sStr = toDateStr(chunkStart);
      const eStr = toDateStr(actualEnd);

      const bucketRev = round2(
        paidList
          .filter((b) => b.booking_date >= sStr && b.booking_date <= eStr)
          .reduce((s, b) => s + Number(b.price_at_booking), 0)
      );
      const bucketExp = round2(
        rangeExpenses
          .filter((e) => e.expense_date >= sStr && e.expense_date <= eStr)
          .reduce((s, e) => s + Number(e.amount), 0)
      );
      const bucketStaff = round2(
        staff.reduce(
          (s, member) =>
            s +
            calculateStaffRowForRange({
              member,
              bookings: rangeBookings,
              attendance,
              startDate: sStr,
              endDate: eStr,
            }).salaryDue,
          0
        )
      );
      const bucketCosts = round2(bucketExp + bucketStaff);
      chartBuckets.push({
        label: `Wk ${weekNum} (${chunkStart.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        })})`,
        revenue: bucketRev,
        costs: bucketCosts,
        profit: round2(bucketRev - bucketCosts),
      });

      chunkStart = new Date(actualEnd);
      chunkStart.setDate(actualEnd.getDate() + 1);
      weekNum++;
    }
  }

  return {
    startDate,
    endDate,
    revenue,
    staffCost,
    otherCosts,
    totalCosts,
    profit,
    profitPercent,
    totalBookings: nonCancelled.length,
    paidBookings: paidList.length,
    unpaidBookings: unpaidList.length,
    cancelledBookings: cancelledList.length,
    staffBreakdown,
    serviceBreakdown,
    chartBuckets,
    chartGranularity,
  };
}
