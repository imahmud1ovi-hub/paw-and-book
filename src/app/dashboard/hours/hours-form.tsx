"use client";

import { useActionState, useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { DAY_NAMES, type Business, type WorkingHour } from "@/types/database";
import { SUPPORTED_CURRENCIES, toTimeInputValue } from "@/lib/format";
import { getEffectiveNotificationEmail } from "@/lib/subscription";
import {
  saveWorkingHoursAction,
  updateShopSettingsAction,
  type HoursActionState,
} from "./actions";

const initialState: HoursActionState = {};

export function HoursAndSettingsForm({
  business,
  hours,
  isReadOnly,
}: {
  business: Business;
  hours: WorkingHour[];
  isReadOnly: boolean;
}) {
  const [hoursState, hoursFormAction, isSavingHours] = useActionState(
    saveWorkingHoursAction,
    initialState
  );
  const [shopState, shopFormAction, isSavingShop] = useActionState(
    updateShopSettingsAction,
    initialState
  );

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

  const effectiveEmail = getEffectiveNotificationEmail(business);

  const [shopName, setShopName] = useState(business.name);
  const [currency, setCurrency] = useState(business.currency || "USD");
  const [notificationEmail, setNotificationEmail] = useState(effectiveEmail);

  useEffect(() => {
    setShopName(business.name);
    setCurrency(business.currency || "USD");
    setNotificationEmail(getEffectiveNotificationEmail(business));
  }, [business.name, business.currency, business.notification_email, business.owner_email]);

  return (
    <div className="space-y-6">
      {/* Weekly Working Hours */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
        <h2 className="text-base font-bold text-stone-900">Weekly schedule</h2>
        <p className="mt-1 text-sm text-stone-600">
          Turn off days you are closed. Pet owners will only see available time
          slots during your open hours.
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
                    disabled={isReadOnly}
                    onChange={(e) =>
                      setSchedule((prev) => ({
                        ...prev,
                        [day]: { ...prev[day], isOpen: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 rounded border-stone-300 text-teal-600 focus:ring-teal-600 disabled:opacity-50"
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
                      disabled={isReadOnly}
                      onChange={(e) =>
                        setSchedule((prev) => ({
                          ...prev,
                          [day]: { ...prev[day], openTime: e.target.value },
                        }))
                      }
                      required
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 disabled:opacity-50"
                    />
                    <span className="text-xs text-stone-500">to</span>
                    <input
                      type="time"
                      name={`close_time_${day}`}
                      value={row.closeTime}
                      disabled={isReadOnly}
                      onChange={(e) =>
                        setSchedule((prev) => ({
                          ...prev,
                          [day]: { ...prev[day], closeTime: e.target.value },
                        }))
                      }
                      required
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 disabled:opacity-50"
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

          {!isReadOnly && (
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSavingHours}
                className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
              >
                {isSavingHours ? "Saving..." : "Save working hours"}
              </button>
            </div>
          )}
        </form>
      </section>

      {/* Shop Settings & Notification Email */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
        <h2 className="text-base font-bold text-stone-900">
          Shop details &amp; notification email
        </h2>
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

        <form action={shopFormAction} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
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
                disabled={isReadOnly}
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 disabled:opacity-50"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="shop-currency"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Currency
              </label>
              <select
                id="shop-currency"
                name="currency"
                disabled={isReadOnly}
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white text-stone-900 disabled:opacity-50"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="shop-notification-email"
              className="block text-xs font-semibold text-stone-700 mb-1"
            >
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-teal-600" />
                Notification email (for new booking alerts)
              </span>
            </label>
            <input
              id="shop-notification-email"
              name="notificationEmail"
              type="email"
              disabled={isReadOnly}
              value={notificationEmail}
              onChange={(e) => setNotificationEmail(e.target.value)}
              placeholder={business.owner_email || "shop@example.com"}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:opacity-50"
            />
            <p className="mt-1 text-xs text-stone-500">
              Defaults to your signup email ({business.owner_email || "account email"}).
              You can change this anytime to any email (Gmail, Outlook/Hotmail,
              Yahoo, or custom domain). Leave blank to fall back to your signup
              email.
            </p>
          </div>

          {!isReadOnly && (
            <button
              type="submit"
              disabled={isSavingShop}
              className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
            >
              {isSavingShop ? "Saving..." : "Save shop settings"}
            </button>
          )}
        </form>
      </section>
    </div>
  );
}
