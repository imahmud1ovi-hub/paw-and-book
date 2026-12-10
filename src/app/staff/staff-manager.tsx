"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Pencil,
  Phone,
  Plus,
  Trash2,
  UserCog,
  X,
} from "lucide-react";
import {
  SHORT_DAY_NAMES,
  type SalaryType,
  type StaffMember,
} from "@/types/database";
import { formatPrice, formatTime12h, toTimeInputValue } from "@/lib/format";
import {
  createStaffAction,
  deleteStaffAction,
  updateStaffAction,
  type StaffActionState,
} from "./actions";

const initialState: StaffActionState = {};

const SALARY_LABELS: Record<SalaryType, string> = {
  per_service: "Per service",
  per_day: "Per present day",
  monthly: "Monthly (fixed)",
  percent: "% of revenue",
};

function formatSalaryBadge(
  type: SalaryType,
  amount: number,
  currency: string
): string {
  if (type === "percent") return `${amount}% of revenue`;
  const price = formatPrice(amount, currency);
  if (type === "per_service") return `${price} / service`;
  if (type === "per_day") return `${price} / day`;
  return `${price} / month`;
}

export function StaffManager({
  staff,
  currency,
  initialToday,
  isReadOnly,
}: {
  staff: StaffMember[];
  currency: string;
  initialToday: string;
  isReadOnly: boolean;
}) {
  const [createState, createFormAction, isCreating] = useActionState(
    createStaffAction,
    initialState
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<StaffActionState | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleDelete(member: StaffMember) {
    if (isReadOnly) return;
    if (
      !confirm(
        `Delete "${member.name}"? Past bookings will remain (unassigned), while their attendance records will be removed.`
      )
    ) {
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteStaffAction(member.id);
      setFeedback(res);
    });
  }

  return (
    <div className="space-y-6">
      {/* Add Staff Form */}
      {!isReadOnly && (
        <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Plus className="h-4 w-4 text-teal-600" />
            Add staff member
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

          <form action={createFormAction} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Name *
                </label>
                <input
                  name="name"
                  type="text"
                  required
                  placeholder="e.g. Nadia Islam"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Phone
                </label>
                <input
                  name="phone"
                  type="tel"
                  placeholder="e.g. +880 1700-000001"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Role
                </label>
                <input
                  name="role"
                  type="text"
                  defaultValue="Groomer"
                  placeholder="Groomer, Bather, Sitter..."
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Duty start
                </label>
                <input
                  name="dutyStart"
                  type="time"
                  defaultValue="09:00"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Duty end
                </label>
                <input
                  name="dutyEnd"
                  type="time"
                  defaultValue="18:00"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Salary type
                </label>
                <select
                  name="salaryType"
                  defaultValue="per_service"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  {(Object.keys(SALARY_LABELS) as SalaryType[]).map((type) => (
                    <option key={type} value={type}>
                      {SALARY_LABELS[type]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Amount ({currency} or %) *
                </label>
                <input
                  name="salaryAmount"
                  type="number"
                  step="0.01"
                  min={0}
                  required
                  placeholder="10"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Joined date
                </label>
                <input
                  name="joinedDate"
                  type="date"
                  defaultValue={initialToday}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-stone-700 mb-1.5">
                Working days
              </div>
              <div className="flex flex-wrap gap-2">
                {SHORT_DAY_NAMES.map((label, day) => (
                  <label
                    key={day}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-stone-200 bg-stone-50 text-xs font-medium text-stone-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      name={`day_${day}`}
                      defaultChecked={day !== 5}
                      className="rounded border-stone-300 text-teal-600"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={isCreating}
              className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
            >
              {isCreating ? "Adding..." : "Add staff member"}
            </button>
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

      {/* Staff List */}
      <section className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-stone-100">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <UserCog className="h-4 w-4 text-teal-600" />
            Your team ({staff.length})
          </h2>
        </div>

        {staff.length === 0 ? (
          <div className="p-8 text-center text-sm text-stone-500">
            No staff members yet. Add your groomers or sitters above so you can
            assign bookings, track attendance, and calculate salaries.
          </div>
        ) : (
          <ul className="divide-y divide-stone-100">
            {staff.map((member) => (
              <li key={member.id} className="px-5 sm:px-6 py-4">
                {editingId === member.id && !isReadOnly ? (
                  <EditStaffRow
                    member={member}
                    currency={currency}
                    onCancel={() => setEditingId(null)}
                    onDone={(res) => {
                      setEditingId(null);
                      setFeedback(res);
                    }}
                  />
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/staff/${member.id}`}
                          className="font-bold text-stone-900 hover:text-teal-700 transition"
                        >
                          {member.name}
                        </Link>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 font-semibold text-teal-800">
                          {member.role}
                        </span>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 font-semibold text-amber-900">
                          {formatSalaryBadge(
                            member.salary_type,
                            Number(member.salary_amount),
                            currency
                          )}
                        </span>
                        {!member.active && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-stone-200 text-stone-600 font-semibold">
                            Inactive
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-stone-600">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-stone-400" />
                          {formatTime12h(member.duty_start)} –{" "}
                          {formatTime12h(member.duty_end)}
                        </span>
                        {member.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3.5 w-3.5 text-stone-400" />
                            {member.phone}
                          </span>
                        )}
                        <span className="text-stone-500">
                          Days:{" "}
                          {(member.working_days ?? [])
                            .map((d) => SHORT_DAY_NAMES[d])
                            .join(", ")}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <Link
                        href={`/staff/${member.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-xs font-semibold text-teal-800"
                      >
                        Details
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      {!isReadOnly && (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditingId(member.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleDelete(member)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </>
                      )}
                    </div>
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

function EditStaffRow({
  member,
  currency,
  onCancel,
  onDone,
}: {
  member: StaffMember;
  currency: string;
  onCancel: () => void;
  onDone: (res: StaffActionState) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const workingSet = new Set(member.working_days ?? []);

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const res = await updateStaffAction({}, formData);
      onDone(res);
    });
  }

  return (
    <form
      action={handleSubmit}
      className="space-y-3 bg-stone-50 p-4 rounded-xl border border-stone-200"
    >
      <input type="hidden" name="id" value={member.id} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Name *
          </label>
          <input
            name="name"
            type="text"
            required
            defaultValue={member.name}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Phone
          </label>
          <input
            name="phone"
            type="tel"
            defaultValue={member.phone}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Role
          </label>
          <input
            name="role"
            type="text"
            defaultValue={member.role}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Duty start
          </label>
          <input
            name="dutyStart"
            type="time"
            defaultValue={toTimeInputValue(member.duty_start)}
            className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Duty end
          </label>
          <input
            name="dutyEnd"
            type="time"
            defaultValue={toTimeInputValue(member.duty_end)}
            className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Salary type
          </label>
          <select
            name="salaryType"
            defaultValue={member.salary_type}
            className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
          >
            {(Object.keys(SALARY_LABELS) as SalaryType[]).map((type) => (
              <option key={type} value={type}>
                {SALARY_LABELS[type]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Amount ({currency} / %)
          </label>
          <input
            name="salaryAmount"
            type="number"
            step="0.01"
            min={0}
            required
            defaultValue={member.salary_amount}
            className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Joined date
          </label>
          <input
            name="joinedDate"
            type="date"
            defaultValue={member.joined_date}
            className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {SHORT_DAY_NAMES.map((label, day) => (
            <label
              key={day}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-stone-200 bg-white text-xs cursor-pointer"
            >
              <input
                type="checkbox"
                name={`day_${day}`}
                defaultChecked={workingSet.has(day)}
              />
              {label}
            </label>
          ))}
        </div>

        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 cursor-pointer">
          <input
            type="checkbox"
            name="active"
            defaultChecked={member.active}
          />
          Active staff
        </label>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
        >
          {isPending ? "Saving..." : "Save changes"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-medium text-stone-600 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
          Cancel
        </button>
      </div>
    </form>
  );
}
