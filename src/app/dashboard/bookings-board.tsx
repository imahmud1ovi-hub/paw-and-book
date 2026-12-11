"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Bell,
  Calendar,
  CalendarCheck,
  Check,
  CheckCheck,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  Copy,
  Filter,
  MapPin,
  MessageCircle,
  PawPrint,
  Phone,
  QrCode,
  RotateCcw,
  ShieldCheck,
  StickyNote,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import type { BookingWithDetails, StaffMember } from "@/types/database";
import { BookingSlipCard } from "@/components/booking-slip-card";
import {
  buildWhatsAppUrl,
  formatPrice,
  formatTime12h,
  getMonthPrefix,
  getTodayDateString,
} from "@/lib/format";
import { PET_TYPE_OPTIONS } from "@/lib/pet-types";
import { createClient } from "@/lib/supabase/client";
import {
  assignBookingStaffAction,
  markAllBookingsSeenAction,
  markBookingSeenAction,
  toggleBookingPaymentAction,
  updateBookingStatusAction,
} from "./actions";

type FilterTab = "today" | "upcoming" | "all";

export function BookingsBoard({
  businessId,
  businessName,
  businessLogoUrl,
  businessPhone,
  businessAddress,
  bookings,
  staff,
  currency,
  businessSlug,
  servicesCount,
  maxBookingsPerMonth,
  isReadOnly,
  initialToday,
  initialMonthPrefix,
  monthlyProfitSummary,
}: {
  businessId: string;
  businessName: string;
  businessLogoUrl?: string;
  businessPhone?: string;
  businessAddress?: string;
  bookings: BookingWithDetails[];
  staff: StaffMember[];
  currency: string;
  businessSlug: string;
  servicesCount: number;
  maxBookingsPerMonth: number;
  isReadOnly: boolean;
  initialToday: string;
  initialMonthPrefix: string;
  monthlyProfitSummary: {
    revenue: number;
    totalCosts: number;
    profit: number;
    profitPercent: number;
  };
}) {
  const router = useRouter();
  const [tab, setTab] = useState<FilterTab>("today");
  const [paymentFilter, setPaymentFilter] = useState<"all" | "paid" | "unpaid">(
    "all"
  );
  const [clientFilter, setClientFilter] = useState("");
  const [petFilter, setPetFilter] = useState("");
  const [petTypeFilter, setPetTypeFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [slipBooking, setSlipBooking] = useState<BookingWithDetails | null>(
    null
  );
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);
  const [locallySeenIds, setLocallySeenIds] = useState<Set<string>>(
    () => new Set()
  );
  const [isPending, startTransition] = useTransition();

  const [today, setToday] = useState<string>(initialToday);
  const [currentMonthPrefix, setCurrentMonthPrefix] =
    useState<string>(initialMonthPrefix);

  useEffect(() => {
    setToday(getTodayDateString());
    setCurrentMonthPrefix(getMonthPrefix());
  }, []);

  // Supabase Realtime subscription + gentle 30s fallback refresh for new bookings
  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null =
      null;
    try {
      const supabase = createClient();
      channel = supabase
        .channel(`bookings-live-${businessId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "bookings",
            filter: `business_id=eq.${businessId}`,
          },
          () => {
            router.refresh();
          }
        )
        .subscribe();
    } catch {
      // Fallback interval still refreshes
    }

    const interval = setInterval(() => {
      router.refresh();
    }, 30000);

    return () => {
      clearInterval(interval);
      if (channel) {
        try {
          const supabase = createClient();
          supabase.removeChannel(channel);
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, [businessId, router]);

  const isBookingUnseen = (b: BookingWithDetails) =>
    !b.is_seen && !locallySeenIds.has(b.id);

  const unreadCount = useMemo(
    () => bookings.filter((b) => isBookingUnseen(b)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bookings, locallySeenIds]
  );

  // Calendar-month booking usage (non-cancelled bookings in current calendar month)
  const monthlyBookingsCount = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.status !== "cancelled" &&
          b.booking_date.startsWith(currentMonthPrefix)
      ).length,
    [bookings, currentMonthPrefix]
  );

  const isMonthlyLimitHit = monthlyBookingsCount >= maxBookingsPerMonth;

  const petTypeChoices = useMemo(() => {
    const set = new Set<string>(PET_TYPE_OPTIONS);
    for (const b of bookings) {
      const t = (b.pet_type || b.customer?.pet_type || "").trim();
      if (t) set.add(t);
    }
    return Array.from(set);
  }, [bookings]);

  const hasActiveSearchFilters =
    clientFilter.trim() !== "" ||
    petFilter.trim() !== "" ||
    petTypeFilter !== "all" ||
    dateFilter !== "";

  const dateFiltered = useMemo(() => {
    if (dateFilter) {
      return bookings.filter((b) => b.booking_date === dateFilter);
    }
    if (tab === "today") {
      return bookings.filter((b) => b.booking_date === today);
    }
    if (tab === "upcoming") {
      return bookings.filter((b) => b.booking_date > today);
    }
    return bookings;
  }, [bookings, tab, today, dateFilter]);

  const visibleBookings = useMemo(() => {
    const clientQ = clientFilter.trim().toLowerCase();
    const clientDigits = clientQ.replace(/\D/g, "");
    const petQ = petFilter.trim().toLowerCase();

    return dateFiltered.filter((b) => {
      if (paymentFilter !== "all" && b.payment_status !== paymentFilter) {
        return false;
      }

      if (clientQ) {
        const ownerName = (b.customer?.owner_name ?? "").toLowerCase();
        const phone = (b.phone || b.customer?.phone || "").toLowerCase();
        const phoneDigits = phone.replace(/\D/g, "");
        const matchesClient =
          ownerName.includes(clientQ) ||
          phone.includes(clientQ) ||
          (clientDigits.length > 0 && phoneDigits.includes(clientDigits));
        if (!matchesClient) return false;
      }

      if (petQ) {
        const petName = (b.customer?.pet_name ?? "").toLowerCase();
        const petType = (b.pet_type || b.customer?.pet_type || "").toLowerCase();
        if (!petName.includes(petQ) && !petType.includes(petQ)) return false;
      }

      if (petTypeFilter !== "all") {
        const petType = (b.pet_type || b.customer?.pet_type || "Dog").toLowerCase();
        if (petType !== petTypeFilter.toLowerCase()) return false;
      }

      return true;
    });
  }, [dateFiltered, paymentFilter, clientFilter, petFilter, petTypeFilter]);

  function clearFilters() {
    setClientFilter("");
    setPetFilter("");
    setPetTypeFilter("all");
    setDateFilter("");
    setPaymentFilter("all");
  }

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

  function handleOpenBooking(booking: BookingWithDetails) {
    setExpandedId((prev) => (prev === booking.id ? null : booking.id));
    if (isBookingUnseen(booking)) {
      setLocallySeenIds((prev) => new Set(prev).add(booking.id));
      startTransition(async () => {
        await markBookingSeenAction(booking.id);
      });
    }
  }

  function handleMarkAllSeen() {
    const unseenIds = bookings
      .filter((b) => isBookingUnseen(b))
      .map((b) => b.id);
    if (unseenIds.length === 0) return;

    setLocallySeenIds((prev) => {
      const next = new Set(prev);
      unseenIds.forEach((id) => next.add(id));
      return next;
    });

    startTransition(async () => {
      await markAllBookingsSeenAction();
    });
  }

  function handleTogglePayment(booking: BookingWithDetails) {
    if (isReadOnly) return;
    const next = booking.payment_status === "paid" ? "unpaid" : "paid";
    setLocallySeenIds((prev) => new Set(prev).add(booking.id));
    startTransition(async () => {
      await toggleBookingPaymentAction(booking.id, next);
    });
  }

  function handleStatusChange(
    bookingId: string,
    nextStatus: "confirmed" | "completed" | "cancelled"
  ) {
    if (isReadOnly) return;
    setLocallySeenIds((prev) => new Set(prev).add(bookingId));
    startTransition(async () => {
      await updateBookingStatusAction(bookingId, nextStatus);
    });
  }

  function handleAssignStaff(bookingId: string, staffId: string) {
    if (isReadOnly) return;
    setLocallySeenIds((prev) => new Set(prev).add(bookingId));
    startTransition(async () => {
      await assignBookingStaffAction(bookingId, staffId || null);
    });
  }

  async function handleCopyPhone(bookingId: string, phone: string) {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedPhoneId(bookingId);
      setTimeout(() => setCopiedPhoneId(null), 1800);
    } catch {
      // Clipboard may be restricted
    }
  }

  return (
    <div className="space-y-6">
      {/* Quick-start helper when business has no services yet */}
      {servicesCount === 0 && !isReadOnly && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-teal-950">
              Finish setting up your shop in 2 quick steps
            </h2>
            <p className="mt-1 text-sm text-teal-900/80">
              Add at least one service and confirm your working hours so pet
              owners can book at{" "}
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

      {/* Monthly Profit Summary Strip (links to /reports) */}
      <section className="rounded-2xl border border-stone-200/80 bg-white p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5 sm:gap-8">
          <div className="flex items-center gap-2 text-stone-900 font-bold text-sm">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <BarChart3 className="h-4 w-4" />
            </span>
            <span>This Month</span>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase text-stone-500">
              Revenue (Paid)
            </div>
            <div className="text-base font-extrabold text-stone-900">
              {formatPrice(monthlyProfitSummary.revenue, currency)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase text-stone-500">
              Costs
            </div>
            <div className="text-base font-extrabold text-stone-700">
              {formatPrice(monthlyProfitSummary.totalCosts, currency)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase text-stone-500">
              Profit
            </div>
            <div
              className={`text-base font-extrabold ${
                monthlyProfitSummary.profit >= 0
                  ? "text-emerald-700"
                  : "text-rose-700"
              }`}
            >
              {formatPrice(monthlyProfitSummary.profit, currency)}{" "}
              <span className="text-xs font-semibold opacity-80">
                ({monthlyProfitSummary.profitPercent.toFixed(1)}%)
              </span>
            </div>
          </div>
        </div>

        <Link
          href="/reports"
          className="px-3.5 py-2 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-xs font-bold text-teal-800 transition"
        >
          View Reports &amp; Charts →
        </Link>
      </section>

      {/* Monthly limit usage + Unread new bookings bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span
            className={`inline-flex items-center gap-1.5 font-semibold ${
              isMonthlyLimitHit ? "text-rose-700" : "text-stone-800"
            }`}
          >
            <CalendarCheck className="h-4 w-4 text-teal-600" />
            Bookings this month: {monthlyBookingsCount} / {maxBookingsPerMonth}
          </span>
          {isMonthlyLimitHit && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full">
              <AlertTriangle className="h-3.5 w-3.5" />
              You&apos;ve reached {maxBookingsPerMonth} bookings this month —
              contact Paw&amp;Book to increase your limit.
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 ? (
            <>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-600 text-white text-xs font-bold">
                <Bell className="h-3.5 w-3.5" />
                {unreadCount} new
              </span>
              <button
                type="button"
                onClick={handleMarkAllSeen}
                disabled={isPending}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all seen
              </button>
            </>
          ) : (
            <span className="text-xs text-stone-400">All bookings seen</span>
          )}
        </div>
      </div>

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
          <span className="text-stone-500 font-medium">Payment:</span>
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

      {/* Filter by Client, Pet, Pet Type, and Date */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-stone-600">
            <Filter className="h-3.5 w-3.5 text-teal-600" />
            Filter bookings
          </span>
          {hasActiveSearchFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="filter-client"
              className="block text-[11px] font-semibold text-stone-500 mb-1"
            >
              Client (name or phone)
            </label>
            <input
              id="filter-client"
              type="text"
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
              placeholder="e.g. Amina or +351..."
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="filter-pet"
              className="block text-[11px] font-semibold text-stone-500 mb-1"
            >
              Pet name
            </label>
            <input
              id="filter-pet"
              type="text"
              value={petFilter}
              onChange={(e) => setPetFilter(e.target.value)}
              placeholder="e.g. Milo"
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="filter-pet-type"
              className="block text-[11px] font-semibold text-stone-500 mb-1"
            >
              Pet type
            </label>
            <select
              id="filter-pet-type"
              value={petTypeFilter}
              onChange={(e) => setPetTypeFilter(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            >
              <option value="all">All pet types</option>
              {petTypeChoices.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-date"
              className="block text-[11px] font-semibold text-stone-500 mb-1"
            >
              Specific date
            </label>
            <input
              id="filter-date"
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-sm text-stone-900 focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>
        </div>
      </section>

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
            {dateFilter
              ? `Bookings on ${dateFilter}`
              : tab === "today"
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
              const isUnseen = isBookingUnseen(booking);
              const isExpanded = expandedId === booking.id;
              const phone = (
                booking.phone ||
                booking.customer?.phone ||
                ""
              ).trim();
              const address = (
                booking.address ||
                booking.customer?.address ||
                ""
              ).trim();
              const whatsappUrl = buildWhatsAppUrl(phone);

              return (
                <li
                  key={booking.id}
                  onClick={() => handleOpenBooking(booking)}
                  className={`px-5 sm:px-6 py-4 transition cursor-pointer ${
                    isCancelled
                      ? "bg-stone-50/70 opacity-70"
                      : isUnseen
                      ? "bg-teal-50/40 hover:bg-teal-50/70"
                      : "hover:bg-stone-50/60"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0">
                      {/* Time, service, price, New badge */}
                      <div className="flex flex-wrap items-center gap-2">
                        {isUnseen && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-teal-600 text-white text-[11px] font-bold uppercase tracking-wide">
                            New
                          </span>
                        )}

                        {booking.check_in_date && booking.check_out_date ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200 text-teal-900 text-xs font-bold">
                            <Calendar className="h-3.5 w-3.5 text-teal-700" />
                            {booking.check_in_date} → {booking.check_out_date} (
                            {booking.total_days ?? 1}{" "}
                            {(booking.total_days ?? 1) === 1 ? "day" : "days"})
                          </span>
                        ) : (
                          <>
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
                          </>
                        )}

                        <span className="font-bold text-stone-900">
                          {booking.service?.name ?? "Service"}
                        </span>

                        <span className="text-sm font-bold text-teal-700">
                          {formatPrice(Number(booking.price_at_booking), currency)}
                        </span>

                        {booking.room_label && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-sky-50 text-sky-900 border border-sky-200 font-semibold">
                            {booking.room_label}
                          </span>
                        )}

                        {booking.service_note && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200 font-medium">
                            {booking.service_note}
                          </span>
                        )}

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
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-stone-100 border border-stone-200 text-xs font-semibold text-stone-700">
                              {booking.pet_type ||
                                booking.customer.pet_type ||
                                "Dog"}
                            </span>
                          </div>

                          {/* Phone + Address + WhatsApp / Call / Copy buttons */}
                          {(phone || address) && (
                            <div
                              className="space-y-1.5 pt-0.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {phone && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-stone-700">
                                    <Phone className="h-3.5 w-3.5 text-stone-500" />
                                    {phone}
                                  </span>

                                  {whatsappUrl && (
                                    <a
                                      href={whatsappUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                                    >
                                      <MessageCircle className="h-3.5 w-3.5" />
                                      WhatsApp
                                    </a>
                                  )}

                                  <a
                                    href={`tel:${phone}`}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-medium transition"
                                  >
                                    <Phone className="h-3.5 w-3.5" />
                                    Call
                                  </a>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopyPhone(booking.id, phone)
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-medium transition cursor-pointer"
                                  >
                                    {copiedPhoneId === booking.id ? (
                                      <>
                                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                                        <span className="text-emerald-700">
                                          Copied
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3.5 w-3.5" />
                                        Copy phone
                                      </>
                                    )}
                                  </button>
                                </div>
                              )}

                              {address && (
                                <p className="text-xs text-stone-600 flex items-start gap-1">
                                  <MapPin className="h-3.5 w-3.5 text-stone-400 shrink-0 mt-0.5" />
                                  <span>{address}</span>
                                </p>
                              )}
                            </div>
                          )}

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

                          {isExpanded && (
                            <p className="text-[11px] text-stone-400 pt-1">
                              Booked on{" "}
                              {new Date(booking.created_at).toLocaleString()}
                              {isUnseen ? " • Marked as seen" : ""}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Right actions: Paid / Unpaid toggle + Status */}
                    <div
                      className="flex flex-wrap sm:flex-col items-center sm:items-end gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={isPending || isCancelled || isReadOnly}
                        onClick={() => handleTogglePayment(booking)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-50 ${
                          isPaid
                            ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                            : "bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300"
                        }`}
                        title={
                          isReadOnly
                            ? "Dashboard is read-only — subscribe to edit"
                            : "Click to switch between Paid and Unpaid"
                        }
                      >
                        {isPaid ? "Paid ✓" : "Unpaid — Mark paid"}
                      </button>

                      {/* Assign to staff dropdown */}
                      <div
                        className="flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <UserCheck className="h-3.5 w-3.5 text-stone-400 shrink-0" />
                        <select
                          aria-label="Assign booking to staff"
                          disabled={isPending || isReadOnly || isCancelled}
                          value={booking.staff_id ?? ""}
                          onChange={(e) =>
                            handleAssignStaff(booking.id, e.target.value)
                          }
                          className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs font-medium text-stone-700 focus:border-teal-600 focus:outline-none disabled:opacity-50"
                        >
                          <option value="">Assign to staff...</option>
                          {staff
                            .filter((s) => s.active || s.id === booking.staff_id)
                            .map((member) => (
                              <option key={member.id} value={member.id}>
                                {member.name} ({member.role})
                              </option>
                            ))}
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSlipBooking(booking)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-teal-200 bg-teal-50/70 hover:bg-teal-100 text-xs font-semibold text-teal-800 cursor-pointer"
                          title="View or download proof slip with QR & barcode"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          Slip
                        </button>

                        {!isReadOnly && (
                          <>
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
                          </>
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

      {/* Downloadable Proof Slip Modal */}
      {slipBooking && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0"
          onClick={() => setSlipBooking(null)}
        >
          <div
            className="w-full max-w-xl space-y-2 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end print:hidden">
              <button
                type="button"
                onClick={() => setSlipBooking(null)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white text-stone-800 text-xs font-bold shadow-xs cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                Close
              </button>
            </div>
            <BookingSlipCard
              slip={{
                bookingId: slipBooking.id,
                businessName,
                businessLogoUrl,
                businessPhone,
                businessAddress,
                serviceName: slipBooking.service?.name ?? "Service",
                serviceNote: slipBooking.service_note,
                bookingDate: slipBooking.booking_date,
                startTime: slipBooking.start_time,
                endTime: slipBooking.end_time,
                checkInDate: slipBooking.check_in_date,
                checkOutDate: slipBooking.check_out_date,
                totalDays: slipBooking.total_days,
                roomLabel: slipBooking.room_label,
                ownerName: slipBooking.customer?.owner_name ?? "Client",
                phone: (
                  slipBooking.phone ||
                  slipBooking.customer?.phone ||
                  ""
                ).trim(),
                address: (
                  slipBooking.address ||
                  slipBooking.customer?.address ||
                  ""
                ).trim(),
                petName: slipBooking.customer?.pet_name ?? "Pet",
                petType:
                  slipBooking.pet_type ||
                  slipBooking.customer?.pet_type ||
                  "Dog",
                priceLabel: formatPrice(
                  Number(slipBooking.price_at_booking),
                  currency
                ),
                paymentStatus: slipBooking.payment_status,
                bookingStatus: slipBooking.status,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
