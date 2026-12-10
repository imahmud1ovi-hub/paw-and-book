"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  PawPrint,
  Phone,
  Scissors,
  User,
} from "lucide-react";
import {
  DAY_NAMES,
  type Business,
  type Service,
  type WorkingHour,
} from "@/types/database";
import {
  computeAvailableSlots,
  formatPrice,
  formatTime12h,
  getTodayDateString,
  isValidInternationalPhone,
  type BookedSlotRange,
} from "@/lib/format";
import { PET_TYPE_OPTIONS } from "@/lib/pet-types";
import {
  fetchBookedSlotsAction,
  submitPublicBookingAction,
  type PublicBookingState,
} from "./actions";

const initialState: PublicBookingState = {};

export function PublicBookingForm({
  business,
  services,
  workingHours,
  initialMonthlyCount,
  initialDate,
}: {
  business: Business;
  services: Service[];
  workingHours: WorkingHour[];
  initialMonthlyCount: number;
  initialDate: string;
}) {
  const [today, setToday] = useState<string>(initialDate);
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    services[0]?.id ?? ""
  );
  const [bookingDate, setBookingDate] = useState<string>(initialDate);

  // Sync to the visitor's exact local date after hydration (avoids UTC vs local mismatch)
  useEffect(() => {
    const localToday = getTodayDateString();
    setToday(localToday);
    setBookingDate((prev) => (prev === initialDate ? localToday : prev));
  }, [initialDate]);
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [bookedSlots, setBookedSlots] = useState<BookedSlotRange[]>([]);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(true);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [monthlyCount, setMonthlyCount] = useState<number>(initialMonthlyCount);
  const [maxBookingsPerMonth, setMaxBookingsPerMonth] = useState<number>(
    business.max_bookings_per_month ?? 500
  );
  const [phoneValue, setPhoneValue] = useState<string>("");
  const [phoneTouched, setPhoneTouched] = useState<boolean>(false);
  const [petTypeValue, setPetTypeValue] = useState<string>("Dog");

  const [state, formAction, isSubmitting] = useActionState(
    submitPublicBookingAction,
    initialState
  );

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? null,
    [services, selectedServiceId]
  );

  const dayOfWeek = useMemo(() => {
    const [y, m, d] = bookingDate.split("-").map(Number);
    if (!y || !m || !d) return 0;
    return new Date(y, m - 1, d).getDay();
  }, [bookingDate]);

  const dayHours = useMemo(
    () => workingHours.find((h) => h.day_of_week === dayOfWeek) ?? null,
    [workingHours, dayOfWeek]
  );

  useEffect(() => {
    let active = true;
    setLoadingSlots(true);
    setSlotError(null);
    setSelectedTime("");

    fetchBookedSlotsAction(business.id, bookingDate).then((res) => {
      if (!active) return;
      setBookedSlots(res.slots);
      setSlotError(res.error ?? null);
      if (typeof res.monthlyCount === "number") {
        setMonthlyCount(res.monthlyCount);
      }
      if (typeof res.maxBookingsPerMonth === "number") {
        setMaxBookingsPerMonth(res.maxBookingsPerMonth);
      }
      setLoadingSlots(false);
    });

    return () => {
      active = false;
    };
  }, [business.id, bookingDate]);

  const availableSlots = useMemo(() => {
    if (!selectedService || !dayHours || !dayHours.is_open) {
      return [];
    }

    return computeAvailableSlots({
      openTime: dayHours.open_time,
      closeTime: dayHours.close_time,
      durationMinutes: selectedService.duration_minutes,
      bookedSlots,
    });
  }, [selectedService, dayHours, bookedSlots]);

  useEffect(() => {
    if (selectedTime && !availableSlots.includes(selectedTime)) {
      setSelectedTime("");
    }
  }, [availableSlots, selectedTime]);

  const isMonthlyLimitReached = monthlyCount >= maxBookingsPerMonth;
  const phoneInvalid =
    phoneTouched && phoneValue.trim().length > 0 && !isValidInternationalPhone(phoneValue);

  if (state.confirmation) {
    const c = state.confirmation;
    return (
      <div className="bg-white rounded-2xl border border-emerald-200 p-6 sm:p-8 shadow-sm text-center">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
          <CheckCircle2 className="h-7 w-7" />
        </div>

        <h2 className="mt-4 text-2xl font-bold text-stone-900">
          Booking confirmed!
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          {c.businessName} has saved your appointment for{" "}
          <strong>{c.petName}</strong>.
        </p>

        <div className="mt-6 rounded-xl bg-stone-50 border border-stone-200/80 p-4 text-left text-sm space-y-2">
          <div className="flex justify-between gap-2">
            <span className="text-stone-500">Service</span>
            <span className="font-semibold text-stone-900">{c.serviceName}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-stone-500">Date</span>
            <span className="font-semibold text-stone-900">{c.bookingDate}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-stone-500">Time</span>
            <span className="font-semibold text-stone-900">
              {formatTime12h(c.startTime)} – {formatTime12h(c.endTime)}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-stone-500">Owner &amp; Pet</span>
            <span className="font-semibold text-stone-900">
              {c.ownerName} ({c.petName} — {c.petType})
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-stone-500">Phone</span>
            <span className="font-semibold text-stone-900">{c.phone}</span>
          </div>
          {c.address && (
            <div className="flex justify-between gap-2">
              <span className="text-stone-500">Address</span>
              <span className="font-semibold text-stone-900 text-right">
                {c.address}
              </span>
            </div>
          )}
          <div className="flex justify-between border-t border-stone-200 pt-2">
            <span className="text-stone-500">Price (pay at shop)</span>
            <span className="font-bold text-teal-700">
              {formatPrice(c.price, business.currency)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition cursor-pointer"
        >
          Book another appointment
        </button>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="slug" value={business.slug} />
      <input type="hidden" name="serviceId" value={selectedServiceId} />
      <input type="hidden" name="bookingDate" value={bookingDate} />
      <input type="hidden" name="startTime" value={selectedTime} />

      {state.error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
          {state.error}
        </div>
      )}

      {isMonthlyLimitReached && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3.5 text-sm text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              You&apos;ve reached {maxBookingsPerMonth} bookings this month —
              contact Paw&amp;Book to increase your limit.
            </p>
            <p className="mt-0.5 text-xs text-amber-800">
              New bookings for this month are temporarily full. Try picking a date
              in the next month or contact the shop directly.
            </p>
          </div>
        </div>
      )}

      {/* Step 1: Pick a service */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
        <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
          <Scissors className="h-4 w-4 text-teal-600" />
          1. Pick a service
        </h2>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {services.map((service) => {
            const isSelected = service.id === selectedServiceId;
            return (
              <button
                key={service.id}
                type="button"
                onClick={() => setSelectedServiceId(service.id)}
                className={`text-left rounded-xl border p-4 transition cursor-pointer ${
                  isSelected
                    ? "border-teal-600 bg-teal-50/70 ring-2 ring-teal-600/20"
                    : "border-stone-200 hover:border-stone-300 bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-stone-900">
                    {service.name}
                  </span>
                  <span className="font-bold text-teal-700 shrink-0">
                    {formatPrice(Number(service.price), business.currency)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-1 text-xs text-stone-500">
                  <Clock className="h-3.5 w-3.5" />
                  {service.duration_minutes} minutes
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Pick a date and time */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
        <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
          <Calendar className="h-4 w-4 text-teal-600" />
          2. Pick a date &amp; time
        </h2>

        <div className="mt-4">
          <label
            htmlFor="bookingDateInput"
            className="block text-xs font-semibold text-stone-700 mb-1"
          >
            Date ({DAY_NAMES[dayOfWeek]})
          </label>
          <input
            id="bookingDateInput"
            type="date"
            min={today}
            value={bookingDate}
            onChange={(e) => setBookingDate(e.target.value)}
            required
            className="rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="mt-4">
          <div className="text-xs font-semibold text-stone-700 mb-2">
            Available times
          </div>

          {slotError && (
            <p className="text-sm text-rose-700">
              Could not load time slots: {slotError}
            </p>
          )}

          {loadingSlots ? (
            <p className="text-sm text-stone-500">Checking open times...</p>
          ) : !dayHours || !dayHours.is_open ? (
            <p className="text-sm text-stone-500 bg-stone-50 rounded-xl p-3.5 border border-stone-200/70">
              {business.name} is closed on {DAY_NAMES[dayOfWeek]}s. Please choose
              another day.
            </p>
          ) : availableSlots.length === 0 ? (
            <p className="text-sm text-stone-500 bg-stone-50 rounded-xl p-3.5 border border-stone-200/70">
              No open time slots left on this day. Please pick another date.
            </p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
              {availableSlots.map((slot) => {
                const isSelected = slot === selectedTime;
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={isMonthlyLimitReached}
                    onClick={() => setSelectedTime(slot)}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer disabled:opacity-40 ${
                      isSelected
                        ? "bg-teal-600 border-teal-600 text-white shadow-xs"
                        : "bg-white border-stone-200 text-stone-700 hover:border-teal-500 hover:bg-teal-50/50"
                    }`}
                  >
                    {formatTime12h(slot)}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Step 3: Pet owner & pet details */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
        <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
          <User className="h-4 w-4 text-teal-600" />
          3. Your &amp; your pet&apos;s details
        </h2>
        <p className="mt-1 text-xs text-stone-500">
          Your phone and address are shared privately with {business.name} only.
        </p>

        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="book-ownerName"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Your name *
              </label>
              <input
                id="book-ownerName"
                name="ownerName"
                type="text"
                required
                placeholder="e.g. Amina Rahman"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="book-petName"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Pet&apos;s name *
              </label>
              <input
                id="book-petName"
                name="petName"
                type="text"
                required
                placeholder="e.g. Milo"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="book-petType"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Pet type *
              </label>
              <select
                id="book-petType"
                name="petType"
                value={petTypeValue}
                onChange={(e) => setPetTypeValue(e.target.value)}
                required
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {PET_TYPE_OPTIONS.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {petTypeValue === "Other" && (
            <div>
              <label
                htmlFor="book-customPetType"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                What kind of pet? (optional)
              </label>
              <input
                id="book-customPetType"
                name="customPetType"
                type="text"
                placeholder="e.g. Guinea pig, Hamster, Turtle"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="book-phone"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-teal-600" />
                  Phone * (international format)
                </span>
              </label>
              <input
                id="book-phone"
                name="phone"
                type="tel"
                required
                value={phoneValue}
                onChange={(e) => setPhoneValue(e.target.value)}
                onBlur={() => setPhoneTouched(true)}
                placeholder="+351 912 345 678"
                className={`w-full rounded-xl border px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 ${
                  phoneInvalid
                    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                    : "border-stone-300 focus:border-teal-600 focus:ring-teal-600/20"
                }`}
              />
              {phoneInvalid ? (
                <p className="mt-1 text-xs text-rose-600">
                  Start with + and country code, e.g. +351 912 345 678.
                </p>
              ) : (
                <p className="mt-1 text-xs text-stone-400">
                  Include country code (e.g. +351..., +1..., +880...)
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="book-address"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-stone-500" />
                  Address (optional)
                </span>
              </label>
              <input
                id="book-address"
                name="address"
                type="text"
                placeholder="Street, City — for pickup / home service"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="book-vaccineInfo"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Vaccine status
              </label>
              <input
                id="book-vaccineInfo"
                name="vaccineInfo"
                type="text"
                placeholder="e.g. Rabies up to date"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="book-allergies"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Allergies (if any)
              </label>
              <input
                id="book-allergies"
                name="allergies"
                type="text"
                placeholder="e.g. None, or sensitive skin"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="book-notes"
              className="block text-xs font-semibold text-stone-700 mb-1"
            >
              Notes for the groomer / sitter
            </label>
            <textarea
              id="book-notes"
              name="notes"
              rows={2}
              placeholder="e.g. Nervous around loud dryers, likes gentle brushing"
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-stone-100">
          <div className="text-xs text-stone-500 flex items-center gap-1.5">
            <PawPrint className="h-3.5 w-3.5 text-teal-600" />
            No online payment needed — pay directly at the shop.
          </div>

          <button
            type="submit"
            disabled={
              isSubmitting ||
              isMonthlyLimitReached ||
              !selectedServiceId ||
              !selectedTime ||
              !isValidInternationalPhone(phoneValue)
            }
            className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-semibold transition shadow-xs cursor-pointer"
          >
            {isSubmitting ? "Booking..." : "Confirm booking"}
          </button>
        </div>
      </section>
    </form>
  );
}
