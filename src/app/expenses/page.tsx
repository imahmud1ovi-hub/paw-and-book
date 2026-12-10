import { AppShell, getAuthedBusinessContext } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { getMonthPrefix, getTodayDateString } from "@/lib/format";
import type { Expense } from "@/types/database";
import { ExpensesManager } from "./expenses-manager";

export const dynamic = "force-dynamic";

export default async function ExpensesPage() {
  const ctx = await getAuthedBusinessContext("/expenses");

  let expenses: Expense[] = [];
  if (ctx) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("expenses")
      .select("*")
      .eq("business_id", ctx.business.id)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<Expense[]>();
    expenses = data ?? [];
  }

  return (
    <AppShell redirectNext="/expenses">
      {ctx && (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-stone-900">
              Shop Expenses &amp; Costs
            </h1>
            <p className="mt-1 text-sm text-stone-600">
              Track rent, shampoo, food, transport, electricity, and other shop
              costs — automatically included in your Profit Reports.
            </p>
          </div>

          <ExpensesManager
            expenses={expenses}
            currency={ctx.business.currency}
            initialToday={getTodayDateString()}
            initialMonth={getMonthPrefix()}
            isReadOnly={ctx.access.isReadOnly}
          />
        </div>
      )}
    </AppShell>
  );
}
