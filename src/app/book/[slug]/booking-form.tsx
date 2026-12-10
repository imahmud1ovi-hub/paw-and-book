"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  PawPrint,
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
  type BookedSlotRange,
} from "@/lib/format";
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
}: {
  business: Business;
  services: Service[];
  workingHours: WorkingHour[];
}) {
  const today = useMemo(() => getTodayDateString(), []);
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    services[0]?.id ?? ""
  );
  const [bookingDate, setBookingDate] = useState<string>(today);
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [bookedSlots, setBookedSlots] = useState<BookedSlotRange[]>([]);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(true);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);

  const [state, formAction, isSubmitting] = useActionState(
    submitPublicBookingAction,
    initialState
  );

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? null,
    [services, selectedServiceId]
  );

  const dayOfWeek = useMemo(() => {
    // Parse YYYY-MM-DD safely in local time without UTC timezone drift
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
      setLoadingSlots(false);
    });

    return () => {
      active = false;
    };
  }, [business.id, bookingDate, resetKey]);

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

  // Clear selected time if switching service makes that slot unavailable
  useEffect(() => {
    if (selectedTime && !availableSlots.includes(selectedTime)) {
      setSelectedTime("");
    }
  }, [availableSlots, selectedTime]);

  if (state.confirmation && resetKey >= 0) {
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
          <div className="flex justify-between">
            <span className="text-stone-500">Service</span>
            <span className="font-semibold text-stone-900">{c.serviceName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Date</span>
            <span className="font-semibold text-stone-900">{c.bookingDate}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Time</span>
            <span className="font-semibold text-stone-900">
              {formatTime12h(c.startTime)} – {formatTime12h(c.endTime)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Owner &amp; Pet</span>
            <span className="font-semibold text-stone-900">
              {c.ownerName} ({c.petName})
            </span>
          </div>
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
    <form
      key={resetKey}
      action={formAction}
      className="space-y-6"
    >
      <input type="hidden" name="slug" value={business.slug} />
      <input type="hidden" name="serviceId" value={selectedServiceId} />
      <input type="hidden" name="bookingDate" value={bookingDate} />
      <input type="hidden" name="startTime" value={selectedTime} />

      {state.error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
          {state.error}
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
                    onClick={() => setSelectedTime(slot)}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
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

        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              htmlFor="book-contactNote"
              className="block text-xs font-semibold text-stone-700 mb-1"
            >
              Contact note (optional)
            </label>
            <input
              id="book-contactNote"
              name="contactNote"
              type="text"
              placeholder="e.g. Email or sample note"
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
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
            disabled={isSubmitting || !selectedServiceId || !selectedTime}
            className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-semibold transition shadow-xs cursor-pointer"
          >
            {isSubmitting ? "Booking..." : "Confirm booking"}
          </button>
        </div>
      </section>

      {/* Helper to allow quick refresh if needed */}
      <button
        type="button"
        onClick={() => setResetKey((k) => k + 1)}
        className="hidden"
        aria-hidden="true"
      />
    </form>
  );
}
