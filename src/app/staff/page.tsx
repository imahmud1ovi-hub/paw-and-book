import { AppShell, getAuthedBusinessContext } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { getTodayDateString } from "@/lib/format";
import type { StaffMember } from "@/types/database";
import { StaffSubNav } from "./staff-subnav";
import { StaffManager } from "./staff-manager";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const ctx = await getAuthedBusinessContext("/staff");

  let staff: StaffMember[] = [];
  if (ctx) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("staff")
      .select("*")
      .eq("business_id", ctx.business.id)
      .order("created_at", { ascending: true })
      .returns<StaffMember[]>();
    staff = data ?? [];
  }

  return (
    <AppShell redirectNext="/staff">
      {ctx && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-stone-900">
                Staff &amp; Payroll
              </h1>
              <p className="mt-1 text-sm text-stone-600">
                Manage groomers and sitters, duty hours, attendance, and monthly
                payslips.
              </p>
            </div>
            <StaffSubNav />
          </div>

          <StaffManager
            staff={staff}
            currency={ctx.business.currency}
            initialToday={getTodayDateString()}
            isReadOnly={ctx.access.isReadOnly}
          />
        </div>
      )}
    </AppShell>
  );
}
