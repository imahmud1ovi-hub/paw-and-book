"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { Pencil, Plus, Receipt, Trash2, X } from "lucide-react";
import { EXPENSE_CATEGORIES, type Expense } from "@/types/database";
import { formatPrice } from "@/lib/format";
import {
  createExpenseAction,
  deleteExpenseAction,
  updateExpenseAction,
  type ExpenseActionState,
} from "./actions";

const initialState: ExpenseActionState = {};

export function ExpensesManager({
  expenses,
  currency,
  initialToday,
  initialMonth,
  isReadOnly,
}: {
  expenses: Expense[];
  currency: string;
  initialToday: string;
  initialMonth: string;
  isReadOnly: boolean;
}) {
  const [createState, createFormAction, isCreating] = useActionState(
    createExpenseAction,
    initialState
  );
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState(initialMonth);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<ExpenseActionState | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      if (monthFilter && !e.expense_date.startsWith(monthFilter)) return false;
      if (categoryFilter !== "all" && e.category !== categoryFilter) return false;
      return true;
    });
  }, [expenses, monthFilter, categoryFilter]);

  const filteredTotal = useMemo(
    () => filtered.reduce((sum, e) => sum + Number(e.amount), 0),
    [filtered]
  );

  function handleDelete(expense: Expense) {
    if (isReadOnly) return;
    if (
      !confirm(
        `Delete ${expense.category} expense (${formatPrice(
          Number(expense.amount),
          currency
        )})?`
      )
    ) {
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteExpenseAction(expense.id);
      setFeedback(res);
    });
  }

  return (
    <div className="space-y-6">
      {/* Add Expense Form */}
      {!isReadOnly && (
        <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Plus className="h-4 w-4 text-teal-600" />
            Add expense
          </h2>

          {createState.error && (
            <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-800">
              {createState.error}
            </div>
          )}
          {createState.success && (
            <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
              {createState.success}
            </div>
          )}

          <form
            action={createFormAction}
            className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-3">
              <label
                htmlFor="exp-date"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Date *
              </label>
              <input
                id="exp-date"
                name="expenseDate"
                type="date"
                required
                defaultValue={initialToday}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="exp-category"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Category *
              </label>
              <select
                id="exp-category"
                name="category"
                defaultValue="Shampoo"
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="exp-amount"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Amount ({currency}) *
              </label>
              <input
                id="exp-amount"
                name="amount"
                type="number"
                step="0.01"
                min={0}
                required
                placeholder="50"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="exp-note"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Note (optional)
              </label>
              <input
                id="exp-note"
                name="note"
                type="text"
                placeholder="e.g. Monthly shop rent"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900"
              />
            </div>

            <div className="sm:col-span-1">
              <button
                type="submit"
                disabled={isCreating}
                className="w-full py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
              >
                {isCreating ? "..." : "Add"}
              </button>
            </div>
          </form>
        </section>
      )}

      {feedback?.error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-800">
          {feedback.error}
        </div>
      )}
      {feedback?.success && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
          {feedback.success}
        </div>
      )}

      {/* Expenses List */}
      <section className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <Receipt className="h-4 w-4 text-teal-600" />
              Expenses ({filtered.length}) — Total:{" "}
              <span className="text-rose-700">
                {formatPrice(filteredTotal, currency)}
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              aria-label="Filter expenses by month"
              className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-800"
            />
            {monthFilter && (
              <button
                type="button"
                onClick={() => setMonthFilter("")}
                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                All months
              </button>
            )}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter expenses by category"
              className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-800"
            >
              <option value="all">All categories</option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-stone-500">
            No expenses recorded for this period.
          </div>
        ) : (
          <ul className="divide-y divide-stone-100">
            {filtered.map((expense) => (
              <li key={expense.id} className="px-5 sm:px-6 py-3.5">
                {editingId === expense.id && !isReadOnly ? (
                  <EditExpenseRow
                    expense={expense}
                    currency={currency}
                    onCancel={() => setEditingId(null)}
                    onDone={(res) => {
                      setEditingId(null);
                      setFeedback(res);
                    }}
                  />
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3 min-w-0">
                      <span className="text-xs font-semibold text-stone-500 bg-stone-100 px-2.5 py-1 rounded-lg">
                        {expense.expense_date}
                      </span>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900">
                        {expense.category}
                      </span>
                      <span className="font-bold text-stone-900">
                        {formatPrice(Number(expense.amount), currency)}
                      </span>
                      {expense.note && (
                        <span className="text-sm text-stone-600 truncate">
                          {expense.note}
                        </span>
                      )}
                    </div>

                    {!isReadOnly && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingId(expense.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleDelete(expense)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function EditExpenseRow({
  expense,
  currency,
  onCancel,
  onDone,
}: {
  expense: Expense;
  currency: string;
  onCancel: () => void;
  onDone: (res: ExpenseActionState) => void;
}) {
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const res = await updateExpenseAction({}, formData);
      onDone(res);
    });
  }

  return (
    <form
      action={handleSubmit}
      className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end bg-stone-50 p-3.5 rounded-xl border border-stone-200"
    >
      <input type="hidden" name="id" value={expense.id} />

      <div className="sm:col-span-3">
        <label className="block text-[11px] font-semibold text-stone-600 mb-1">
          Date
        </label>
        <input
          name="expenseDate"
          type="date"
          required
          defaultValue={expense.expense_date}
          className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
        />
      </div>

      <div className="sm:col-span-2">
        <label className="block text-[11px] font-semibold text-stone-600 mb-1">
          Category
        </label>
        <select
          name="category"
          defaultValue={expense.category}
          className="w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm"
        >
          {EXPENSE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      <div className="sm:col-span-2">
        <label className="block text-[11px] font-semibold text-stone-600 mb-1">
          Amount ({currency})
        </label>
        <input
          name="amount"
          type="number"
          step="0.01"
          min={0}
          required
          defaultValue={expense.amount}
          className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
        />
      </div>

      <div className="sm:col-span-3">
        <label className="block text-[11px] font-semibold text-stone-600 mb-1">
          Note
        </label>
        <input
          name="note"
          type="text"
          defaultValue={expense.note}
          className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
        />
      </div>

      <div className="sm:col-span-2 flex items-center gap-1.5">
        <button
          type="submit"
          disabled={isPending}
          className="flex-1 py-1.5 px-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
        >
          Save
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="p-1.5 rounded-lg border border-stone-200 bg-white text-stone-600 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </form>
  );
}
