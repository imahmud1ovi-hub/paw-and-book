import assert from "node:assert/strict";
import test from "node:test";
import {
  calculatePeriodReport,
  calculateStaffRowForRange,
  computeMonthlySalaryForRange,
  getMonthDateRange,
} from "./reports.ts";

test("v2 profit calculator: 2 staff, 20 paid bookings $30 each, 1 staff per_service $10, expenses $80 => Rev $600, Staff $200, Costs $280, Profit $320", () => {
  const staff = [
    {
      id: "staff-1",
      name: "Nadia (Groomer)",
      role: "Groomer",
      salary_type: "per_service" as const,
      salary_amount: 10,
      joined_date: "2026-01-01",
      active: true,
    },
    {
      id: "staff-2",
      name: "Karim (Assistant)",
      role: "Assistant",
      salary_type: "per_day" as const,
      salary_amount: 15,
      joined_date: "2026-01-01",
      active: true,
    },
  ];

  // 20 paid bookings $30 each assigned to staff-1 + 1 unpaid + 1 cancelled (must count as $0 revenue)
  const bookings = [
    ...Array.from({ length: 20 }, (_, i) => ({
      id: `bk-${i + 1}`,
      service_id: "svc-1",
      staff_id: "staff-1",
      booking_date: `2026-12-${String((i % 20) + 1).padStart(2, "0")}`,
      price_at_booking: 30,
      status: "completed" as const,
      payment_status: "paid" as const,
    })),
    {
      id: "bk-unpaid",
      service_id: "svc-1",
      staff_id: null,
      booking_date: "2026-12-21",
      price_at_booking: 50,
      status: "confirmed" as const,
      payment_status: "unpaid" as const,
    },
    {
      id: "bk-cancelled",
      service_id: "svc-1",
      staff_id: "staff-1",
      booking_date: "2026-12-22",
      price_at_booking: 30,
      status: "cancelled" as const,
      payment_status: "paid" as const,
    },
  ];

  const expenses = [
    { expense_date: "2026-12-05", amount: 50, category: "Rent" as const },
    { expense_date: "2026-12-10", amount: 30, category: "Shampoo" as const },
  ];

  const services = [{ id: "svc-1", name: "Full Grooming" }];
  const { startDate, endDate } = getMonthDateRange("2026-12");

  const report = calculatePeriodReport({
    bookings,
    expenses,
    staff,
    attendance: [],
    services,
    startDate,
    endDate,
  });

  assert.equal(report.revenue, 600);
  assert.equal(report.staffCost, 200);
  assert.equal(report.otherCosts, 80);
  assert.equal(report.totalCosts, 280);
  assert.equal(report.profit, 320);
  assert.equal(report.profitPercent, 53.33);
  assert.equal(report.paidBookings, 20);
  assert.equal(report.unpaidBookings, 1);

  // Payslip row for staff-1 matches reports total identically
  const payslipRow = calculateStaffRowForRange({
    member: staff[0],
    bookings,
    attendance: [],
    startDate,
    endDate,
  });
  assert.equal(payslipRow.servicesDone, 20);
  assert.equal(payslipRow.revenueGenerated, 600);
  assert.equal(payslipRow.salaryDue, 200);
  assert.equal(payslipRow.salaryDue, report.staffBreakdown[0].salaryDue);
});

test("attendance: marking 1 absent drops per_day salary by 1 day", () => {
  const member = {
    id: "staff-day",
    name: "Tariq",
    role: "Sitter",
    salary_type: "per_day" as const,
    salary_amount: 20,
    joined_date: "2026-01-01",
    active: true,
  };

  const { startDate, endDate } = getMonthDateRange("2026-12");

  const allPresent = [
    { staff_id: "staff-day", attendance_date: "2026-12-01", status: "present" as const },
    { staff_id: "staff-day", attendance_date: "2026-12-02", status: "present" as const },
    { staff_id: "staff-day", attendance_date: "2026-12-03", status: "present" as const },
  ];

  const oneAbsent = [
    { staff_id: "staff-day", attendance_date: "2026-12-01", status: "present" as const },
    { staff_id: "staff-day", attendance_date: "2026-12-02", status: "absent" as const },
    { staff_id: "staff-day", attendance_date: "2026-12-03", status: "present" as const },
  ];

  const rowFull = calculateStaffRowForRange({
    member,
    bookings: [],
    attendance: allPresent,
    startDate,
    endDate,
  });
  const rowDrop = calculateStaffRowForRange({
    member,
    bookings: [],
    attendance: oneAbsent,
    startDate,
    endDate,
  });

  assert.equal(rowFull.presentDays, 3);
  assert.equal(rowFull.salaryDue, 60);
  assert.equal(rowDrop.presentDays, 2);
  assert.equal(rowDrop.absentDays, 1);
  assert.equal(rowDrop.salaryDue, 40);
  assert.equal(rowFull.salaryDue - rowDrop.salaryDue, 20);
});

test("monthly salary pro-rata when staff joins mid-month and percent commission", () => {
  // Joined Dec 16 in a 31-day month => 16 active days (16..31 inclusive)
  const proRata = computeMonthlySalaryForRange(
    310,
    "2026-12-16",
    "2026-12-01",
    "2026-12-31"
  );
  assert.equal(proRata, 160);

  // Full month when joined earlier
  const full = computeMonthlySalaryForRange(
    310,
    "2026-01-01",
    "2026-12-01",
    "2026-12-31"
  );
  assert.equal(full, 310);

  // Percent commission: 25% of $400 paid revenue = $100
  const percentRow = calculateStaffRowForRange({
    member: {
      id: "staff-pct",
      name: "Maya",
      role: "Senior Groomer",
      salary_type: "percent",
      salary_amount: 25,
      joined_date: "2026-01-01",
      active: true,
    },
    bookings: [
      {
        id: "b1",
        service_id: "s1",
        staff_id: "staff-pct",
        booking_date: "2026-12-05",
        price_at_booking: 400,
        status: "confirmed",
        payment_status: "paid",
      },
    ],
    attendance: [],
    startDate: "2026-12-01",
    endDate: "2026-12-31",
  });
  assert.equal(percentRow.salaryDue, 100);
});
