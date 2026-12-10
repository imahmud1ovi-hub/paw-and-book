"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkBusinessWriteAccess } from "@/lib/business";
import type { SalaryType } from "@/types/database";

export type StaffActionState = {
  error?: string;
  success?: string;
};

const VALID_SALARY_TYPES: SalaryType[] = [
  "per_service",
  "per_day",
  "monthly",
  "percent",
];

function extractWorkingDays(formData: FormData): number[] {
  const days: number[] = [];
  for (let d = 0; d <= 6; d++) {
    if (formData.get(`day_${d}`) === "on") {
      days.push(d);
    }
  }
  return days.length > 0 ? days : [0, 1, 2, 3, 4, 6];
}

export async function createStaffAction(
  _prevState: StaffActionState,
  formData: FormData
): Promise<StaffActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please log in again." };

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed) return { error: access.error ?? "Account is read-only." };

  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const role = String(formData.get("role") ?? "Groomer").trim() || "Groomer";
  const dutyStart = String(formData.get("dutyStart") ?? "09:00");
  const dutyEnd = String(formData.get("dutyEnd") ?? "18:00");
  const salaryType = String(formData.get("salaryType") ?? "monthly") as SalaryType;
  const salaryAmount = Number(formData.get("salaryAmount"));
  const joinedDate = String(formData.get("joinedDate") ?? "").trim();
  const active = formData.get("active") !== "off";
  const workingDays = extractWorkingDays(formData);

  if (!name) return { error: "Staff name is required." };
  if (!VALID_SALARY_TYPES.includes(salaryType)) {
    return { error: "Invalid salary type." };
  }
  if (!Number.isFinite(salaryAmount) || salaryAmount < 0) {
    return { error: "Salary amount must be 0 or higher." };
  }
  if (salaryType === "percent" && salaryAmount > 100) {
    return { error: "Commission percent cannot exceed 100%." };
  }

  const { error } = await supabase.from("staff").insert({
    business_id: user.id,
    name,
    phone,
    role,
    duty_start: dutyStart,
    duty_end: dutyEnd,
    working_days: workingDays,
    salary_type: salaryType,
    salary_amount: salaryAmount,
    joined_date: joinedDate || undefined,
    active,
  });

  if (error) return { error: error.message };

  revalidatePath("/staff");
  revalidatePath("/staff/attendance");
  revalidatePath("/staff/bill");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  return { success: `Added staff member "${name}".` };
}

export async function updateStaffAction(
  _prevState: StaffActionState,
  formData: FormData
): Promise<StaffActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please log in again." };

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed) return { error: access.error ?? "Account is read-only." };

  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const role = String(formData.get("role") ?? "Groomer").trim() || "Groomer";
  const dutyStart = String(formData.get("dutyStart") ?? "09:00");
  const dutyEnd = String(formData.get("dutyEnd") ?? "18:00");
  const salaryType = String(formData.get("salaryType") ?? "monthly") as SalaryType;
  const salaryAmount = Number(formData.get("salaryAmount"));
  const joinedDate = String(formData.get("joinedDate") ?? "").trim();
  const active = formData.get("active") === "on";
  const workingDays = extractWorkingDays(formData);

  if (!id || !name) return { error: "Staff name is required." };
  if (!VALID_SALARY_TYPES.includes(salaryType)) {
    return { error: "Invalid salary type." };
  }
  if (!Number.isFinite(salaryAmount) || salaryAmount < 0) {
    return { error: "Salary amount must be 0 or higher." };
  }
  if (salaryType === "percent" && salaryAmount > 100) {
    return { error: "Commission percent cannot exceed 100%." };
  }

  const { error } = await supabase
    .from("staff")
    .update({
      name,
      phone,
      role,
      duty_start: dutyStart,
      duty_end: dutyEnd,
      working_days: workingDays,
      salary_type: salaryType,
      salary_amount: salaryAmount,
      joined_date: joinedDate || undefined,
      active,
    })
    .eq("id", id)
    .eq("business_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/staff");
  revalidatePath(`/staff/${id}`);
  revalidatePath("/staff/attendance");
  revalidatePath("/staff/bill");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  return { success: `Updated "${name}".` };
}

export async function deleteStaffAction(id: string): Promise<StaffActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please log in again." };

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed) return { error: access.error ?? "Account is read-only." };

  const { error } = await supabase
    .from("staff")
    .delete()
    .eq("id", id)
    .eq("business_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/staff");
  revalidatePath("/staff/attendance");
  revalidatePath("/staff/bill");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  return { success: "Staff member deleted." };
}
