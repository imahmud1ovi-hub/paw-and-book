"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkBusinessWriteAccess } from "@/lib/business";

export async function togglePayslipPaidAction(
  staffId: string,
  billMonth: string,
  nextStatus: "paid" | "unpaid"
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please log in again." };

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed) return { error: access.error ?? "Account is read-only." };

  const { error } = await supabase.from("staff_payslips").upsert(
    {
      business_id: user.id,
      staff_id: staffId,
      bill_month: billMonth,
      payment_status: nextStatus,
      paid_at: nextStatus === "paid" ? new Date().toISOString() : null,
    },
    { onConflict: "staff_id,bill_month" }
  );

  if (error) return { error: error.message };

  revalidatePath("/staff/bill");
  return {};
}
