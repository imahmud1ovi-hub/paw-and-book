"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Ban,
  Building2,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  LogOut,
  PawPrint,
  Search,
  Shield,
  Sliders,
  Trash2,
  XCircle,
} from "lucide-react";
import type { Business, SubscriptionStatus } from "@/types/database";
import { evaluateBusinessAccess } from "@/lib/subscription";
import { logoutAction } from "@/app/auth/actions";
import { AdminNav } from "./admin-nav";
import {
  adminDeleteShopAction,
  adminExtendTrialAction,
  adminSetStatusAction,
  adminUpdateLimitsAction,
  adminUpdateSupportWhatsappAction,
  type AdminActionResult,
} from "./actions";

export type AdminShopRow = Business & {
  bookingsThisMonth: number;
  customersCount: number;
  servicesCount: number;
};

type StatusFilter = "all" | "trial" | "active" | "expired" | "suspended";

export function AdminConsole({
  adminEmail,
  shops,
}: {
  adminEmail: string;
  shops: AdminShopRow[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [editingLimitsId, setEditingLimitsId] = useState<string | null>(null);
  const [limitForm, setLimitForm] = useState({
    maxBookingsPerMonth: 500,
    maxServices: 50,
    maxCustomers: 1000,
  });
  const [feedback, setFeedback] = useState<AdminActionResult | null>(null);
  const [supportWaInput, setSupportWaInput] = useState("");
  const [isPending, startTransition] = useTransition();

  const enriched = useMemo(
    () =>
      shops.map((shop) => ({
        ...shop,
        access: evaluateBusinessAccess(shop),
      })),
    [shops]
  );

  const totals = useMemo(() => {
    let activeTrials = 0;
    let payingShops = 0;
    let expiredShops = 0;
    let suspendedShops = 0;

    for (const s of enriched) {
      if (s.access.effectiveStatus === "trial") activeTrials++;
      else if (s.access.effectiveStatus === "active") payingShops++;
      else if (
        s.access.effectiveStatus === "expired" ||
        s.access.effectiveStatus === "past_due"
      ) {
        expiredShops++;
      } else if (s.access.effectiveStatus === "suspended") {
        suspendedShops++;
      }
    }

    return {
      total: enriched.length,
      activeTrials,
      payingShops,
      expiredShops,
      suspendedShops,
    };
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enriched.filter((s) => {
      if (filter !== "all") {
        if (filter === "expired") {
          if (
            s.access.effectiveStatus !== "expired" &&
            s.access.effectiveStatus !== "past_due"
          ) {
            return false;
          }
        } else if (s.access.effectiveStatus !== filter) {
          return false;
        }
      }

      if (!q) return true;
      return [s.name, s.slug, s.owner_email, s.notification_email]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [enriched, filter, query]);

  function runAction(fn: () => Promise<AdminActionResult>) {
    setFeedback(null);
    startTransition(async () => {
      const res = await fn();
      setFeedback(res);
      if (!res.error) {
        router.refresh();
      }
    });
  }

  function startEditLimits(shop: AdminShopRow) {
    setEditingLimitsId(shop.id);
    setLimitForm({
      maxBookingsPerMonth: shop.max_bookings_per_month ?? 500,
      maxServices: shop.max_services ?? 50,
      maxCustomers: shop.max_customers ?? 1000,
    });
  }

  function handleSaveLimits(shopId: string) {
    runAction(async () => {
      const res = await adminUpdateLimitsAction(shopId, limitForm);
      if (!res.error) setEditingLimitsId(null);
      return res;
    });
  }

  function handleDelete(shop: AdminShopRow) {
    if (
      !confirm(
        `Permanently delete "${shop.name}" (${shop.owner_email}) and ALL its services, customers, and bookings?`
      )
    ) {
      return;
    }
    runAction(() => adminDeleteShopAction(shop.id));
  }

  return (
    <div className="min-h-screen flex flex-col">
      <AdminNav adminEmail={adminEmail} />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Totals */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-stone-500">
              <span>Total providers</span>
              <Building2 className="h-4 w-4 text-teal-600" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-stone-900">
              {totals.total}
            </div>
            <p className="mt-1 text-xs text-stone-500">Shops onboarded</p>
          </div>

          <div className="bg-white rounded-2xl border border-amber-200 p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-amber-800">
              <span>Free Trial</span>
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-amber-800">
              {totals.activeTrials}
            </div>
            <p className="mt-1 text-xs text-stone-500">50-day free trial</p>
          </div>

          <div className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-emerald-700">
              <span>Pro ($14.99/mo)</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-emerald-700">
              {totals.payingShops}
            </div>
            <p className="mt-1 text-xs text-stone-500">Paying subscribers</p>
          </div>

          <div className="bg-white rounded-2xl border border-rose-200 p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-rose-700">
              <span>Expired / Paused</span>
              <XCircle className="h-4 w-4 text-rose-600" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-rose-700">
              {totals.expiredShops}
            </div>
            {totals.suspendedShops > 0 ? (
              <p className="mt-1 text-xs text-stone-500">
                + {totals.suspendedShops} suspended
              </p>
            ) : (
              <p className="mt-1 text-xs text-stone-500">Read-only shops</p>
            )}
          </div>
        </section>

        {/* Support WhatsApp Setting (hidden from provider UI, powers the Help button) */}
        <section className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-stone-900">
              Provider Help Button — Admin Support WhatsApp
            </div>
            <p className="text-[11px] text-stone-500">
              Connected privately behind <code>/api/support-whatsapp</code> (the
              number is never shown in the provider UI). Update anytime below.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="tel"
              value={supportWaInput}
              onChange={(e) => setSupportWaInput(e.target.value)}
              placeholder="New WhatsApp number..."
              className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs text-stone-900 w-48"
            />
            <button
              type="button"
              disabled={isPending || !supportWaInput.trim()}
              onClick={() => {
                const val = supportWaInput.trim();
                runAction(async () => {
                  const res = await adminUpdateSupportWhatsappAction(val);
                  if (!res.error) setSupportWaInput("");
                  return res;
                });
              }}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              Update WhatsApp
            </button>
          </div>
        </section>

        {/* Feedback */}
        {feedback?.error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
            {feedback.error}
          </div>
        )}
        {feedback?.success && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
            {feedback.success}
          </div>
        )}

        {/* Search + Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "trial", label: "Trial" },
                { id: "active", label: "Active" },
                { id: "expired", label: "Expired" },
                { id: "suspended", label: "Suspended" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                  filter === item.id
                    ? "bg-stone-900 text-white border-stone-900"
                    : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search shop, owner or alert email..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>

        {/* Shops List */}
        <section className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-100">
            <h2 className="text-base font-bold text-stone-900">
              All businesses ({filtered.length})
            </h2>
          </div>

          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-stone-500">
              No businesses match this filter.
            </div>
          ) : (
            <ul className="divide-y divide-stone-100">
              {filtered.map((shop) => {
                const eff = shop.access.effectiveStatus;
                const badgeClass =
                  eff === "active"
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : eff === "trial"
                    ? "bg-amber-50 text-amber-900 border-amber-200"
                    : eff === "suspended"
                    ? "bg-stone-200 text-stone-800 border-stone-300"
                    : "bg-rose-50 text-rose-800 border-rose-200";

                const signupDate = new Date(shop.created_at).toLocaleDateString(
                  "en-US",
                  { year: "numeric", month: "short", day: "numeric" }
                );

                return (
                  <li key={shop.id} className="p-5 space-y-4">
                    <div className="space-y-3">
                      {/* Shop Header + Full-Width Metadata (no email overlap) */}
                      <div className="space-y-2.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-stone-900 text-base">
                            {shop.name}
                          </span>
                          <span
                            className={`text-xs px-2.5 py-0.5 rounded-full border font-semibold ${badgeClass}`}
                          >
                            {eff === "active"
                              ? "Pro ($14.99/mo)"
                              : eff === "trial"
                              ? `Free Trial (${shop.access.trialDaysLeft}d left)`
                              : eff === "suspended"
                              ? "Suspended"
                              : "Expired"}
                          </span>
                          <Link
                            href={`/book/${shop.slug}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 text-xs text-teal-700 hover:underline"
                          >
                            /book/{shop.slug}
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </div>

                        {/* Dedicated 2-column email row with break-all so long emails never overlap */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 rounded-xl bg-stone-50/80 border border-stone-200/70 px-3.5 py-2.5 text-xs text-stone-700">
                          <div className="min-w-0 break-all">
                            <span className="font-semibold text-stone-500 block text-[11px]">
                              Owner email
                            </span>
                            <span className="font-medium text-stone-900">
                              {shop.owner_email || "—"}
                            </span>
                          </div>
                          <div className="min-w-0 break-all">
                            <span className="font-semibold text-stone-500 block text-[11px]">
                              Notify email
                            </span>
                            <span className="font-medium text-stone-900">
                              {shop.notification_email ||
                                shop.owner_email ||
                                "—"}
                            </span>
                          </div>
                        </div>

                        {/* Stats Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-2 text-xs text-stone-600">
                          <div>
                            <strong className="text-stone-500 block text-[11px]">
                              Signed up
                            </strong>
                            <span className="font-medium text-stone-900">
                              {signupDate}
                            </span>
                          </div>
                          <div>
                            <strong className="text-stone-500 block text-[11px]">
                              Bookings / mo
                            </strong>
                            <span
                              className={
                                shop.bookingsThisMonth >=
                                (shop.max_bookings_per_month ?? 500)
                                  ? "font-bold text-rose-700"
                                  : "font-semibold text-stone-900"
                              }
                            >
                              {shop.bookingsThisMonth} /{" "}
                              {shop.max_bookings_per_month ?? 500}
                            </span>
                          </div>
                          <div>
                            <strong className="text-stone-500 block text-[11px]">
                              Customers
                            </strong>
                            <span className="font-medium text-stone-900">
                              {shop.customersCount} /{" "}
                              {shop.max_customers ?? 1000}
                            </span>
                          </div>
                          <div>
                            <strong className="text-stone-500 block text-[11px]">
                              Services
                            </strong>
                            <span className="font-medium text-stone-900">
                              {shop.servicesCount} / {shop.max_services ?? 50}
                            </span>
                          </div>
                          <div>
                            <strong className="text-stone-500 block text-[11px]">
                              Telegram
                            </strong>
                            {shop.telegram_chat_id ? (
                              <span className="font-semibold text-emerald-700">
                                Yes{" "}
                                {shop.telegram_username
                                  ? `(${shop.telegram_username})`
                                  : ""}
                              </span>
                            ) : (
                              <span className="text-stone-400">No</span>
                            )}
                          </div>
                          <div>
                            <strong className="text-stone-500 block text-[11px]">
                              Last alert
                            </strong>
                            <span className="font-medium text-stone-700">
                              {shop.last_telegram_notification_at
                                ? new Date(
                                    shop.last_telegram_notification_at
                                  ).toLocaleString()
                                : "Never"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Quick Action Buttons on their own clean toolbar row */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-100">
                        {([7, 14, 30] as const).map((days) => (
                          <button
                            key={days}
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              runAction(() =>
                                adminExtendTrialAction(shop.id, days)
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" />+{days}d
                          </button>
                        ))}

                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            runAction(() =>
                              adminSetStatusAction(
                                shop.id,
                                "active" as SubscriptionStatus
                              )
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark Paid / Active
                        </button>

                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            runAction(() =>
                              adminSetStatusAction(
                                shop.id,
                                "expired" as SubscriptionStatus
                              )
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Mark Expired
                        </button>

                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            runAction(() =>
                              adminSetStatusAction(
                                shop.id,
                                eff === "suspended" ? "active" : "suspended"
                              )
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-300 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          {eff === "suspended" ? "Activate" : "Suspend"}
                        </button>

                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            editingLimitsId === shop.id
                              ? setEditingLimitsId(null)
                              : startEditLimits(shop)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold cursor-pointer"
                        >
                          <Sliders className="h-3.5 w-3.5" />
                          Limits
                        </button>

                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleDelete(shop)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          title="Delete shop"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>

                    {/* Inline Edit Limits Drawer */}
                    {editingLimitsId === shop.id && (
                      <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 flex flex-wrap items-end gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Max bookings / month
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={limitForm.maxBookingsPerMonth}
                            onChange={(e) =>
                              setLimitForm((prev) => ({
                                ...prev,
                                maxBookingsPerMonth: Number(e.target.value),
                              }))
                            }
                            className="w-36 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Max services
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={limitForm.maxServices}
                            onChange={(e) =>
                              setLimitForm((prev) => ({
                                ...prev,
                                maxServices: Number(e.target.value),
                              }))
                            }
                            className="w-28 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Max customers
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={limitForm.maxCustomers}
                            onChange={(e) =>
                              setLimitForm((prev) => ({
                                ...prev,
                                maxCustomers: Number(e.target.value),
                              }))
                            }
                            className="w-32 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                          />
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleSaveLimits(shop.id)}
                            className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                          >
                            Save limits
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingLimitsId(null)}
                            className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
