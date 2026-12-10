"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  PawPrint,
  ShieldCheck,
  StickyNote,
  XCircle,
} from "lucide-react";
import type { BookingWithDetails } from "@/types/database";
import { formatPrice, formatTime12h, getTodayDateString } from "@/lib/format";
import {
  toggleBookingPaymentAction,
  updateBookingStatusAction,
} from "./actions";

type FilterTab = "today" | "upcoming" | "all";

export function BookingsBoard({
  bookings,
  currency,
  businessSlug,
  servicesCount,
}: {
  bookings: BookingWithDetails[];
  currency: string;
  businessSlug: string;
  servicesCount: number;
}) {
  const [tab, setTab] = useState<FilterTab>("today");
  const [paymentFilter, setPaymentFilter] = useState<"all" | "paid" | "unpaid">(
    "all"
  );
  const [isPending, startTransition] = useTransition();

  const today = useMemo(() => getTodayDateString(), []);

  const dateFiltered = useMemo(() => {
    if (tab === "today") {
      return bookings.filter((b) => b.booking_date === today);
    }
    if (tab === "upcoming") {
      return bookings.filter((b) => b.booking_date > today);
    }
    return bookings;
  }, [bookings, tab, today]);

  const visibleBookings = useMemo(() => {
    if (paymentFilter === "all") return dateFiltered;
    return dateFiltered.filter((b) => b.payment_status === paymentFilter);
  }, [dateFiltered, paymentFilter]);

  const summary = useMemo(() => {
    const active = dateFiltered.filter((b) => b.status !== "cancelled");
    const paid = active.filter((b) => b.payment_status === "paid");
    const unpaid = active.filter((b) => b.payment_status === "unpaid");

    return {
      totalCount: active.length,
      paidCount: paid.length,
      paidAmount: paid.reduce((sum, b) => sum + Number(b.price_at_booking), 0),
      unpaidCount: unpaid.length,
      unpaidAmount: unpaid.reduce(
        (sum, b) => sum + Number(b.price_at_booking),
        0
      ),
    };
  }, [dateFiltered]);

  function handleTogglePayment(booking: BookingWithDetails) {
    const next = booking.payment_status === "paid" ? "unpaid" : "paid";
    startTransition(async () => {
      await toggleBookingPaymentAction(booking.id, next);
    });
  }

  function handleStatusChange(
    bookingId: string,
    nextStatus: "confirmed" | "completed" | "cancelled"
  ) {
    startTransition(async () => {
      await updateBookingStatusAction(bookingId, nextStatus);
    });
  }

  return (
    <div className="space-y-6">
      {/* Quick-start helper when business has no services yet */}
      {servicesCount === 0 && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-teal-950">
              Finish setting up your shop in 2 quick steps
            </h2>
            <p className="mt-1 text-sm text-teal-900/80">
              Add at least one service and confirm your working hours so pet owners can
              book at{" "}
              <code className="bg-white/80 px-1.5 py-0.5 rounded text-xs">
                /book/{businessSlug}
              </code>
              .
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/services"
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition"
            >
              Add services
            </Link>
            <Link
              href="/dashboard/hours"
              className="px-4 py-2 rounded-xl bg-white hover:bg-stone-50 border border-teal-200 text-teal-900 text-sm font-semibold transition"
            >
              Working hours
            </Link>
          </div>
        </div>
      )}

      {/* Tabs + Payment Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-stone-200/70 p-1">
          {(
            [
              { id: "today", label: "Today" },
              { id: "upcoming", label: "Upcoming" },
              { id: "all", label: "All bookings" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold transition cursor-pointer ${
                tab === item.id
                  ? "bg-white text-stone-900 shadow-xs"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs">
          <span className="text-stone-500 font-medium">Filter:</span>
          {(["all", "unpaid", "paid"] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setPaymentFilter(status)}
              className={`px-3 py-1.5 rounded-lg border font-semibold capitalize transition cursor-pointer ${
                paymentFilter === status
                  ? "bg-stone-900 text-white border-stone-900"
                  : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between text-stone-500 text-xs font-semibold uppercase tracking-wide">
            <span>
              {tab === "today"
                ? "Today's bookings"
                : tab === "upcoming"
                ? "Upcoming bookings"
                : "Total active"}
            </span>
            <CalendarCheck className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-stone-900">
            {summary.totalCount}
          </div>
          <p className="mt-1 text-xs text-stone-500">
            {tab === "today" ? today : "Excludes cancelled bookings"}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between text-emerald-700 text-xs font-semibold uppercase tracking-wide">
            <span>Paid ({summary.paidCount})</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-emerald-700">
            {formatPrice(summary.paidAmount, currency)}
          </div>
          <p className="mt-1 text-xs text-stone-500">Marked paid manually</p>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between text-amber-800 text-xs font-semibold uppercase tracking-wide">
            <span>Unpaid ({summary.unpaidCount})</span>
            <CircleDollarSign className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-amber-800">
            {formatPrice(summary.unpaidAmount, currency)}
          </div>
          <p className="mt-1 text-xs text-stone-500">Collect at the shop</p>
        </div>
      </div>

      {/* Bookings List */}
      <section className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-stone-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-stone-900">
            {tab === "today"
              ? "Today's schedule"
              : tab === "upcoming"
              ? "Upcoming schedule"
              : "All bookings"}{" "}
            ({visibleBookings.length})
          </h2>
          <Link
            href={`/book/${businessSlug}`}
            target="_blank"
            className="text-xs font-semibold text-teal-700 hover:text-teal-800"
          >
            + Open public booking page
          </Link>
        </div>

        {visibleBookings.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-stone-700">
              {tab === "today"
                ? "No bookings for today yet."
                : "No bookings in this view."}
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Share your booking link{" "}
              <code className="bg-stone-100 px-1.5 py-0.5 rounded">
                /book/{businessSlug}
              </code>{" "}
              with pet owners so new appointments appear here automatically.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-stone-100">
            {visibleBookings.map((booking) => {
              const isPaid = booking.payment_status === "paid";
              const isCancelled = booking.status === "cancelled";

              return (
                <li
                  key={booking.id}
                  className={`px-5 sm:px-6 py-4 ${
                    isCancelled ? "bg-stone-50/70 opacity-70" : ""
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0">
                      {/* Time, service, price */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 text-stone-900 text-xs font-bold">
                          <Clock className="h-3.5 w-3.5 text-teal-700" />
                          {formatTime12h(booking.start_time)} –{" "}
                          {formatTime12h(booking.end_time)}
                        </span>

                        {tab !== "today" && (
                          <span className="text-xs font-medium text-stone-500">
                            {booking.booking_date}
                          </span>
                        )}

                        <span className="font-bold text-stone-900">
                          {booking.service?.name ?? "Service"}
                        </span>

                        <span className="text-sm font-bold text-teal-700">
                          {formatPrice(Number(booking.price_at_booking), currency)}
                        </span>

                        {booking.status === "completed" && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-semibold">
                            Completed
                          </span>
                        )}
                        {isCancelled && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-stone-200 text-stone-700 font-semibold">
                            Cancelled
                          </span>
                        )}
                      </div>

                      {/* Owner & Pet */}
                      {booking.customer && (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-semibold text-stone-800">
                              {booking.customer.owner_name}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-800">
                              <PawPrint className="h-3 w-3" />
                              {booking.customer.pet_name}
                            </span>
                            {booking.customer.contact_note && (
                              <span className="text-xs text-stone-500">
                                {booking.customer.contact_note}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-2 text-xs">
                            {booking.customer.vaccine_info && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200/70">
                                <ShieldCheck className="h-3 w-3" />
                                {booking.customer.vaccine_info}
                              </span>
                            )}
                            {booking.customer.allergies && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 font-medium">
                                <AlertCircle className="h-3 w-3" />
                                Allergy: {booking.customer.allergies}
                              </span>
                            )}
                          </div>

                          {booking.customer.notes && (
                            <p className="text-xs text-stone-600 flex items-start gap-1">
                              <StickyNote className="h-3.5 w-3.5 text-stone-400 shrink-0 mt-0.5" />
                              <span>{booking.customer.notes}</span>
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Right actions: Paid / Unpaid toggle + Status */}
                    <div className="flex flex-wrap sm:flex-col items-center sm:items-end gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isPending || isCancelled}
                        onClick={() => handleTogglePayment(booking)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-50 ${
                          isPaid
                            ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                            : "bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300"
                        }`}
                        title="Click to switch between Paid and Unpaid"
                      >
                        {isPaid ? "Paid ✓" : "Unpaid — Mark paid"}
                      </button>

                      <div className="flex items-center gap-1.5">
                        {booking.status === "confirmed" && (
                          <>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                handleStatusChange(booking.id, "completed")
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
                              Done
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                handleStatusChange(booking.id, "cancelled")
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Cancel
                            </button>
                          </>
                        )}

                        {booking.status !== "confirmed" && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              handleStatusChange(booking.id, "confirmed")
                            }
                            className="px-2.5 py-1 rounded-lg border border-stone-200 text-xs font-medium text-stone-600 hover:bg-stone-50 cursor-pointer"
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
