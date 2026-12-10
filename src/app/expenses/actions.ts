"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkBusinessWriteAccess } from "@/lib/business";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/types/database";

export type ExpenseActionState = {
  error?: string;
  success?: string;
};

function isValidCategory(val: string): val is ExpenseCategory {
  return (EXPENSE_CATEGORIES as readonly string[]).includes(val);
}

export async function createExpenseAction(
  _prevState: ExpenseActionState,
  formData: FormData
): Promise<ExpenseActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please log in again." };

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed) return { error: access.error ?? "Account is read-only." };

  const expenseDate = String(formData.get("expenseDate") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const amount = Number(formData.get("amount"));
  const note = String(formData.get("note") ?? "").trim();

  if (!expenseDate) return { error: "Please choose a date." };
  if (!isValidCategory(category)) return { error: "Please pick a valid category." };
  if (!Number.isFinite(amount) || amount < 0) {
    return { error: "Please enter a valid amount (0 or higher)." };
  }

  const { error } = await supabase.from("expenses").insert({
    business_id: user.id,
    expense_date: expenseDate,
    category,
    amount,
    note,
  });

  if (error) return { error: error.message };

  revalidatePath("/expenses");
  revalidatePath("/reports");
  revalidatePath("/dashboard");
  return { success: `Added ${category} expense.` };
}

export async function updateExpenseAction(
  _prevState: ExpenseActionState,
  formData: FormData
): Promise<ExpenseActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please log in again." };

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed) return { error: access.error ?? "Account is read-only." };

  const id = String(formData.get("id") ?? "");
  const expenseDate = String(formData.get("expenseDate") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const amount = Number(formData.get("amount"));
  const note = String(formData.get("note") ?? "").trim();

  if (!id || !expenseDate) return { error: "Date is required." };
  if (!isValidCategory(category)) return { error: "Please pick a valid category." };
  if (!Number.isFinite(amount) || amount < 0) {
    return { error: "Please enter a valid amount." };
  }

  const { error } = await supabase
    .from("expenses")
    .update({
      expense_date: expenseDate,
      category,
      amount,
      note,
    })
    .eq("id", id)
    .eq("business_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/expenses");
  revalidatePath("/reports");
  revalidatePath("/dashboard");
  return { success: "Expense updated." };
}

export async function deleteExpenseAction(
  id: string
): Promise<ExpenseActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please log in again." };

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed) return { error: access.error ?? "Account is read-only." };

  const { error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", id)
    .eq("business_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/expenses");
  revalidatePath("/reports");
  revalidatePath("/dashboard");
  return { success: "Expense deleted." };
}
