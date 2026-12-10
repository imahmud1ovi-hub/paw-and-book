"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkBusinessWriteAccess } from "@/lib/business";
import type { AttendanceStatus } from "@/types/database";

const VALID_STATUSES: AttendanceStatus[] = [
  "present",
  "absent",
  "leave",
  "late",
];

export async function markAttendanceAction(input: {
  staffId: string;
  date: string;
  status: AttendanceStatus;
  checkIn?: string | null;
  checkOut?: string | null;
}): Promise<{ error?: string; success?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please log in again." };

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed) return { error: access.error ?? "Account is read-only." };

  if (!VALID_STATUSES.includes(input.status)) {
    return { error: "Invalid attendance status." };
  }

  const { error } = await supabase.from("attendance").upsert(
    {
      business_id: user.id,
      staff_id: input.staffId,
      attendance_date: input.date,
      status: input.status,
      check_in: input.checkIn || null,
      check_out: input.checkOut || null,
    },
    { onConflict: "staff_id,attendance_date" }
  );

  if (error) return { error: error.message };

  revalidatePath("/staff/attendance");
  revalidatePath("/staff/bill");
  revalidatePath(`/staff/${input.staffId}`);
  revalidatePath("/reports");
  revalidatePath("/dashboard");
  return { success: "Attendance saved." };
}
