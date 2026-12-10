import { AppShell, getAuthedBusinessContext } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { getMonthPrefix, getTodayDateString } from "@/lib/format";
import type { AttendanceRecord, StaffMember } from "@/types/database";
import { StaffSubNav } from "../staff-subnav";
import { AttendanceManager } from "./attendance-manager";

export const dynamic = "force-dynamic";

export default async function StaffAttendancePage() {
  const ctx = await getAuthedBusinessContext("/staff/attendance");

  let staff: StaffMember[] = [];
  let attendance: AttendanceRecord[] = [];

  if (ctx) {
    const supabase = await createClient();
    const [staffRes, attRes] = await Promise.all([
      supabase
        .from("staff")
        .select("*")
        .eq("business_id", ctx.business.id)
        .order("name", { ascending: true })
        .returns<StaffMember[]>(),
      supabase
        .from("attendance")
        .select("*")
        .eq("business_id", ctx.business.id)
        .order("attendance_date", { ascending: false })
        .returns<AttendanceRecord[]>(),
    ]);
    staff = staffRes.data ?? [];
    attendance = attRes.data ?? [];
  }

  return (
    <AppShell redirectNext="/staff/attendance">
      {ctx && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-stone-900">
                Staff Attendance
              </h1>
              <p className="mt-1 text-sm text-stone-600">
                Mark Present, Late, Absent, or Leave daily — automatically
                calculates per-day salaries.
              </p>
            </div>
            <StaffSubNav />
          </div>

          <AttendanceManager
            staff={staff}
            attendance={attendance}
            initialDate={getTodayDateString()}
            initialMonth={getMonthPrefix()}
            isReadOnly={ctx.access.isReadOnly}
          />
        </div>
      )}
    </AppShell>
  );
}
