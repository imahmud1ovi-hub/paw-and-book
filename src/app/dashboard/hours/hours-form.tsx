"use client";

import { useActionState, useState } from "react";
import { DAY_NAMES, type Business, type WorkingHour } from "@/types/database";
import { toTimeInputValue } from "@/lib/format";
import {
  saveWorkingHoursAction,
  updateShopSettingsAction,
  type HoursActionState,
} from "./actions";

const initialState: HoursActionState = {};

export function HoursAndSettingsForm({
  business,
  hours,
}: {
  business: Business;
  hours: WorkingHour[];
}) {
  const [hoursState, hoursFormAction, isSavingHours] = useActionState(
    saveWorkingHoursAction,
    initialState
  );
  const [shopState, shopFormAction, isSavingShop] = useActionState(
    updateShopSettingsAction,
    initialState
  );

  // Build initial 7-day controlled schedule state
  const [schedule, setSchedule] = useState<
    Record<number, { isOpen: boolean; openTime: string; closeTime: string }>
  >(() => {
    const byDay = new Map(hours.map((h) => [h.day_of_week, h]));
    const initial: Record<
      number,
      { isOpen: boolean; openTime: string; closeTime: string }
    > = {};
    for (let day = 0; day <= 6; day++) {
      const existing = byDay.get(day);
      initial[day] = {
        isOpen: existing?.is_open ?? day !== 5,
        openTime: toTimeInputValue(existing?.open_time ?? "09:00"),
        closeTime: toTimeInputValue(existing?.close_time ?? "18:00"),
      };
    }
    return initial;
  });

  return (
    <div className="space-y-6">
      {/* Weekly Working Hours */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
        <h2 className="text-base font-bold text-stone-900">Weekly schedule</h2>
        <p className="mt-1 text-sm text-stone-600">
          Turn off days you are closed. Pet owners will only see available time slots
          during your open hours.
        </p>

        {hoursState.error && (
          <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-800">
            {hoursState.error}
          </div>
        )}
        {hoursState.success && (
          <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
            {hoursState.success}
          </div>
        )}

        <form action={hoursFormAction} className="mt-5 space-y-3">
          {DAY_NAMES.map((dayName, day) => {
            const row = schedule[day];

            return (
              <div
                key={day}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200/80 px-4 py-3 bg-stone-50/40"
              >
                <label className="flex items-center gap-3 min-w-[140px] cursor-pointer">
                  <input
                    type="checkbox"
                    name={`is_open_${day}`}
                    checked={row.isOpen}
                    onChange={(e) =>
                      setSchedule((prev) => ({
                        ...prev,
                        [day]: { ...prev[day], isOpen: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 rounded border-stone-300 text-teal-600 focus:ring-teal-600"
                  />
                  <span className="text-sm font-semibold text-stone-900">
                    {dayName}
                  </span>
                </label>

                {row.isOpen ? (
                  <div key="open" className="flex items-center gap-2">
                    <input
                      type="time"
                      name={`open_time_${day}`}
                      value={row.openTime}
                      onChange={(e) =>
                        setSchedule((prev) => ({
                          ...prev,
                          [day]: { ...prev[day], openTime: e.target.value },
                        }))
                      }
                      required
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900"
                    />
                    <span className="text-xs text-stone-500">to</span>
                    <input
                      type="time"
                      name={`close_time_${day}`}
                      value={row.closeTime}
                      onChange={(e) =>
                        setSchedule((prev) => ({
                          ...prev,
                          [day]: { ...prev[day], closeTime: e.target.value },
                        }))
                      }
                      required
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900"
                    />
                  </div>
                ) : (
                  <div key="closed" className="flex items-center gap-2">
                    <input
                      type="hidden"
                      name={`open_time_${day}`}
                      value={row.openTime}
                    />
                    <input
                      type="hidden"
                      name={`close_time_${day}`}
                      value={row.closeTime}
                    />
                    <span className="text-xs font-medium text-stone-400 px-2.5 py-1 rounded-full bg-stone-100">
                      Closed
                    </span>
                  </div>
                )}
              </div>
            );
          })}

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSavingHours}
              className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
            >
              {isSavingHours ? "Saving..." : "Save working hours"}
            </button>
          </div>
        </form>
      </section>

      {/* Basic Shop Info */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
        <h2 className="text-base font-bold text-stone-900">Shop details</h2>
        <p className="mt-1 text-sm text-stone-600">
          Your public booking link is{" "}
          <code className="bg-stone-100 px-1.5 py-0.5 rounded text-xs text-teal-800">
            /book/{business.slug}
          </code>
        </p>

        {shopState.error && (
          <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-800">
            {shopState.error}
          </div>
        )}
        {shopState.success && (
          <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
            {shopState.success}
          </div>
        )}

        <form
          action={shopFormAction}
          className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-6">
            <label
              htmlFor="shop-name"
              className="block text-xs font-semibold text-stone-700 mb-1"
            >
              Shop name
            </label>
            <input
              id="shop-name"
              name="name"
              type="text"
              required
              defaultValue={business.name}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="shop-currency"
              className="block text-xs font-semibold text-stone-700 mb-1"
            >
              Currency
            </label>
            <select
              id="shop-currency"
              name="currency"
              defaultValue={business.currency}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white text-stone-900"
            >
              <option value="USD">USD ($)</option>
              <option value="BDT">BDT (৳)</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={isSavingShop}
              className="w-full py-2 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
            >
              {isSavingShop ? "Saving..." : "Save shop"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
