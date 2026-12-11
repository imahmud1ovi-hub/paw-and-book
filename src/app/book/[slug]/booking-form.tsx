"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import {
  AirVent,
  AlertTriangle,
  BedDouble,
  Calendar,
  CalendarRange,
  CheckCircle2,
  Clock,
  Crown,
  MapPin,
  PawPrint,
  Phone,
  Scissors,
  StickyNote,
  User,
  Wind,
} from "lucide-react";
import {
  DAY_NAMES,
  type BoardingRoom,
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
import {
  addDaysToDateString,
  calculateFosteringTotal,
  formatRoomCellCode,
  getServiceTypeLabel,
  resolvePriceForPetType,
} from "@/lib/fostering";
import { PET_TYPE_OPTIONS } from "@/lib/pet-types";
import {
  fetchBookedRoomCellsAction,
  fetchBookedSlotsAction,
  submitPublicBookingAction,
  type BookedRoomCell,
  type PublicBookingState,
} from "./actions";

const initialState: PublicBookingState = {};
const STAY_PRESETS = [1, 2, 3, 5, 7, 14];

export function PublicBookingForm({
  business,
  services,
  rooms,
  workingHours,
  initialMonthlyCount,
  initialDate,
}: {
  business: Business;
  services: Service[];
  rooms: BoardingRoom[];
  workingHours: WorkingHour[];
  initialMonthlyCount: number;
  initialDate: string;
}) {
  const [today, setToday] = useState<string>(initialDate);
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    services[0]?.id ?? ""
  );
  const [bookingDate, setBookingDate] = useState<string>(initialDate);
  const [checkInDate, setCheckInDate] = useState<string>(initialDate);
  const [checkOutDate, setCheckOutDate] = useState<string>(() =>
    addDaysToDateString(initialDate, 1)
  );

  // Sync to the visitor's exact local date after hydration (avoids UTC vs local mismatch)
  useEffect(() => {
    const localToday = getTodayDateString();
    setToday(localToday);
    setBookingDate((prev) => (prev === initialDate ? localToday : prev));
    setCheckInDate((prev) => (prev === initialDate ? localToday : prev));
    setCheckOutDate((prev) =>
      prev === addDaysToDateString(initialDate, 1)
        ? addDaysToDateString(localToday, 1)
        : prev
    );
  }, [initialDate]);

  const [selectedTime, setSelectedTime] = useState<string>("");
  const [bookedSlots, setBookedSlots] = useState<BookedSlotRange[]>([]);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(true);
  const [slotError, setSlotError] = useState<string | null>(null);

  // Fostering / Sitting room hall-seat picker state
  const [bookedRoomCells, setBookedRoomCells] = useState<BookedRoomCell[]>([]);
  const [loadingRooms, setLoadingRooms] = useState<boolean>(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [acFilter, setAcFilter] = useState<"all" | "ac" | "non_ac">("all");
  const [tierFilter, setTierFilter] = useState<"all" | "premium" | "economy">(
    "all"
  );
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [selectedCellNumber, setSelectedCellNumber] = useState<number | null>(
    null
  );

  const [monthlyCount, setMonthlyCount] = useState<number>(initialMonthlyCount);
  const [maxBookingsPerMonth, setMaxBookingsPerMonth] = useState<number>(
    business.max_bookings_per_month ?? 500
  );
  const [phoneValue, setPhoneValue] = useState<string>("");
  const [phoneTouched, setPhoneTouched] = useState<boolean>(false);
  const [petTypeValue, setPetTypeValue] = useState<string>("Dog");
  const [clientServiceNote, setClientServiceNote] = useState<string>("");

  const [state, formAction, isSubmitting] = useActionState(
    submitPublicBookingAction,
    initialState
  );

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? null,
    [services, selectedServiceId]
  );

  const isMultiDay = selectedService?.pricing_unit === "per_day";
  const showRoomPicker = isMultiDay && rooms.length > 0;

  const selectedRoom = useMemo(
    () => rooms.find((r) => r.id === selectedRoomId) ?? null,
    [rooms, selectedRoomId]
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

  // Fetch hourly slots when booking a per_session service
  useEffect(() => {
    if (isMultiDay) {
      setLoadingSlots(false);
      return;
    }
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
  }, [business.id, bookingDate, isMultiDay]);

  // Fetch booked room cells when booking a multi-day fostering/sitting service
  useEffect(() => {
    if (!isMultiDay) return;
    let active = true;
    setLoadingRooms(true);
    setRoomError(null);

    fetchBookedRoomCellsAction(business.id, checkInDate, checkOutDate).then(
      (res) => {
        if (!active) return;
        setBookedRoomCells(res.bookedCells);
        setRoomError(res.error ?? null);
        if (typeof res.monthlyCount === "number") {
          setMonthlyCount(res.monthlyCount);
        }
        if (typeof res.maxBookingsPerMonth === "number") {
          setMaxBookingsPerMonth(res.maxBookingsPerMonth);
        }
        setLoadingRooms(false);
      }
    );

    return () => {
      active = false;
    };
  }, [business.id, checkInDate, checkOutDate, isMultiDay]);

  const bookedCellSet = useMemo(() => {
    const set = new Set<string>();
    for (const c of bookedRoomCells) {
      set.add(`${c.room_id}:${c.cell_number}`);
    }
    return set;
  }, [bookedRoomCells]);

  // Clear selected cell if dates changed and that cell is now booked/blocked
  useEffect(() => {
    if (!selectedRoomId || !selectedCellNumber) return;
    const room = rooms.find((r) => r.id === selectedRoomId);
    const blocked = new Set(room?.blocked_cells ?? []);
    if (
      !room ||
      blocked.has(selectedCellNumber) ||
      bookedCellSet.has(`${selectedRoomId}:${selectedCellNumber}`)
    ) {
      setSelectedRoomId("");
      setSelectedCellNumber(null);
    }
  }, [bookedCellSet, rooms, selectedRoomId, selectedCellNumber]);

  const availableSlots = useMemo(() => {
    if (isMultiDay || !selectedService || !dayHours || !dayHours.is_open) {
      return [];
    }

    return computeAvailableSlots({
      openTime: dayHours.open_time,
      closeTime: dayHours.close_time,
      durationMinutes: selectedService.duration_minutes,
      bookedSlots,
    });
  }, [isMultiDay, selectedService, dayHours, bookedSlots]);

  useEffect(() => {
    if (selectedTime && !availableSlots.includes(selectedTime)) {
      setSelectedTime("");
    }
  }, [availableSlots, selectedTime]);

  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (acFilter !== "all" && r.ac_type !== acFilter) return false;
      if (tierFilter !== "all" && r.room_tier !== tierFilter) return false;
      return true;
    });
  }, [rooms, acFilter, tierFilter]);

  const livePricing = useMemo(() => {
    if (!selectedService) {
      return { days: 1, dailyRate: 0, total: 0 };
    }
    if (isMultiDay) {
      return calculateFosteringTotal({
        servicePricing: selectedService,
        roomPricing: selectedRoom,
        petType: petTypeValue,
        checkInDate,
        checkOutDate,
      });
    }
    const sessionPrice = resolvePriceForPetType(selectedService, petTypeValue);
    return { days: 1, dailyRate: sessionPrice, total: sessionPrice };
  }, [
    selectedService,
    isMultiDay,
    selectedRoom,
    petTypeValue,
    checkInDate,
    checkOutDate,
  ]);

  const isMonthlyLimitReached = monthlyCount >= maxBookingsPerMonth;
  const phoneInvalid =
    phoneTouched &&
    phoneValue.trim().length > 0 &&
    !isValidInternationalPhone(phoneValue);

  const canSubmit =
    !isSubmitting &&
    !isMonthlyLimitReached &&
    Boolean(selectedServiceId) &&
    isValidInternationalPhone(phoneValue) &&
    (isMultiDay
      ? Boolean(checkInDate && checkOutDate && checkOutDate >= checkInDate) &&
        (!showRoomPicker || (Boolean(selectedRoomId) && selectedCellNumber != null))
      : Boolean(selectedTime));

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
          {c.businessName} has saved your booking for{" "}
          <strong>{c.petName}</strong>.
        </p>

        <div className="mt-6 rounded-xl bg-stone-50 border border-stone-200/80 p-4 text-left text-sm space-y-2">
          <div className="flex justify-between gap-2">
            <span className="text-stone-500">Service</span>
            <span className="font-semibold text-stone-900">{c.serviceName}</span>
          </div>
          {c.checkInDate && c.checkOutDate ? (
            <div className="flex justify-between gap-2">
              <span className="text-stone-500">Stay dates</span>
              <span className="font-semibold text-stone-900 text-right">
                {c.checkInDate} → {c.checkOutDate} ({c.totalDays}{" "}
                {c.totalDays === 1 ? "day" : "days"})
              </span>
            </div>
          ) : (
            <>
              <div className="flex justify-between gap-2">
                <span className="text-stone-500">Date</span>
                <span className="font-semibold text-stone-900">
                  {c.bookingDate}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-stone-500">Time</span>
                <span className="font-semibold text-stone-900">
                  {formatTime12h(c.startTime)} – {formatTime12h(c.endTime)}
                </span>
              </div>
            </>
          )}
          {c.roomLabel && (
            <div className="flex justify-between gap-2">
              <span className="text-stone-500">Room &amp; Cell</span>
              <span className="font-semibold text-teal-800 text-right">
                {c.roomLabel}
              </span>
            </div>
          )}
          {c.serviceNote && (
            <div className="flex justify-between gap-2">
              <span className="text-stone-500">Service note</span>
              <span className="font-semibold text-stone-900 text-right">
                {c.serviceNote}
              </span>
            </div>
          )}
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
            <span className="text-stone-500">Total price (pay at shop)</span>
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
      <input
        type="hidden"
        name="pricingUnit"
        value={selectedService?.pricing_unit ?? "per_session"}
      />
      <input type="hidden" name="bookingDate" value={bookingDate} />
      <input type="hidden" name="startTime" value={selectedTime} />
      <input type="hidden" name="checkInDate" value={checkInDate} />
      <input type="hidden" name="checkOutDate" value={checkOutDate} />
      <input type="hidden" name="roomId" value={selectedRoomId} />
      <input
        type="hidden"
        name="cellNumber"
        value={selectedCellNumber != null ? String(selectedCellNumber) : ""}
      />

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
              New bookings for this month are temporarily full. Try picking a
              date in the next month or contact the shop directly.
            </p>
          </div>
        </div>
      )}

      {/* Step 1: Pet Type (for live custom pet pricing) + Pick a service */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Scissors className="h-4 w-4 text-teal-600" />
            1. Choose your pet type &amp; service
          </h2>

          {/* Quick Pet Type Pill Switcher — updates all prices live */}
          <div className="flex flex-wrap items-center gap-1.5">
            {PET_TYPE_OPTIONS.map((type) => {
              const active = petTypeValue === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setPetTypeValue(type)}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                    active
                      ? "bg-teal-600 text-white border-teal-600"
                      : "bg-stone-50 text-stone-700 border-stone-200 hover:border-teal-400"
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {services.map((service) => {
            const isSelected = service.id === selectedServiceId;
            const petPrice = resolvePriceForPetType(service, petTypeValue);
            const perDay = service.pricing_unit === "per_day";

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
                  <div>
                    <span className="font-semibold text-stone-900 block">
                      {service.name}
                    </span>
                    <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                      {getServiceTypeLabel(service.service_type)}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-bold text-teal-700 block">
                      {formatPrice(petPrice, business.currency)}
                    </span>
                    <span className="text-[10px] text-stone-500">
                      {perDay ? "per day / 1 pet" : `for ${petTypeValue}`}
                    </span>
                  </div>
                </div>

                <div className="mt-2 flex items-center gap-1 text-xs text-stone-500">
                  {perDay ? (
                    <>
                      <CalendarRange className="h-3.5 w-3.5 text-teal-600" />
                      Custom stay (1 to many days)
                    </>
                  ) : (
                    <>
                      <Clock className="h-3.5 w-3.5" />
                      {service.duration_minutes} minutes
                    </>
                  )}
                </div>

                {service.service_note && (
                  <p className="mt-1.5 text-xs text-stone-500 flex items-start gap-1">
                    <StickyNote className="h-3 w-3 text-stone-400 shrink-0 mt-0.5" />
                    <span>{service.service_note}</span>
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {/* Optional client custom note for "Other" service */}
        {selectedService?.service_type === "other" && (
          <div className="rounded-xl bg-stone-50 border border-stone-200/80 p-3.5">
            <label
              htmlFor="book-serviceNote"
              className="block text-xs font-semibold text-stone-700 mb-1"
            >
              Describe what type of service you need (optional)
            </label>
            <input
              id="book-serviceNote"
              name="serviceNote"
              type="text"
              value={clientServiceNote}
              onChange={(e) => setClientServiceNote(e.target.value)}
              placeholder={
                selectedService.service_note ||
                "e.g. Ear cleaning, medicated bath, special request..."
              }
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900"
            />
          </div>
        )}
      </section>

      {/* Step 2: Either Multi-Day Fostering + Hall-Seat Room Picker OR Single-Session Date & Time */}
      {isMultiDay ? (
        <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-5">
          <div>
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <CalendarRange className="h-4 w-4 text-teal-600" />
              2. Pick stay dates (1 day to many days)
              {showRoomPicker ? " & choose your room cell" : ""}
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Cost is calculated per day for 1 pet ({petTypeValue}).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="book-checkin"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Check-in date *
              </label>
              <input
                id="book-checkin"
                type="date"
                min={today}
                value={checkInDate}
                onChange={(e) => {
                  const nextIn = e.target.value;
                  setCheckInDate(nextIn);
                  if (checkOutDate < nextIn) {
                    setCheckOutDate(addDaysToDateString(nextIn, 1));
                  }
                }}
                required
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900"
              />
            </div>

            <div>
              <label
                htmlFor="book-checkout"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Check-out date *
              </label>
              <input
                id="book-checkout"
                type="date"
                min={checkInDate}
                value={checkOutDate}
                onChange={(e) => setCheckOutDate(e.target.value)}
                required
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900"
              />
            </div>
          </div>

          {/* Quick day presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-stone-500 mr-1">
              Quick stay:
            </span>
            {STAY_PRESETS.map((days) => {
              const targetOut = addDaysToDateString(checkInDate, days);
              const isPresetActive = livePricing.days === days;
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => setCheckOutDate(targetOut)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    isPresetActive
                      ? "bg-teal-600 text-white border-teal-600"
                      : "bg-stone-50 text-stone-700 border-stone-200 hover:border-teal-400"
                  }`}
                >
                  {days} {days === 1 ? "day" : "days"}
                </button>
              );
            })}
          </div>

          {/* Live Per-Day Price Summary */}
          <div className="rounded-xl bg-teal-50/70 border border-teal-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-teal-950">
              <strong>
                {livePricing.days} {livePricing.days === 1 ? "day" : "days"}
              </strong>{" "}
              × {formatPrice(livePricing.dailyRate, business.currency)}/day (1{" "}
              {petTypeValue})
              {selectedRoom && selectedCellNumber != null && (
                <span className="block text-[11px] text-teal-800 mt-0.5">
                  Selected: <strong>{selectedRoom.name}</strong> — Cell{" "}
                  <strong>
                    {formatRoomCellCode(
                      selectedRoom.cell_prefix,
                      selectedCellNumber
                    )}
                  </strong>
                </span>
              )}
            </div>
            <div className="text-lg font-extrabold text-teal-800">
              {formatPrice(livePricing.total, business.currency)}
            </div>
          </div>

          {/* Hall Seat-Booking Room & Cell Selector */}
          {showRoomPicker && (
            <div className="space-y-4 pt-2 border-t border-stone-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                  <BedDouble className="h-4 w-4 text-teal-600" />
                  Select Room Type &amp; Available Cell *
                </h3>

                {/* Room Type & Tier Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(["all", "ac", "non_ac"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setAcFilter(v)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                        acFilter === v
                          ? "bg-sky-600 text-white border-sky-600"
                          : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
                      }`}
                    >
                      {v === "all" ? "All AC" : v === "ac" ? "AC" : "Non-AC"}
                    </button>
                  ))}
                  {(["all", "premium", "economy"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setTierFilter(v)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                        tierFilter === v
                          ? "bg-amber-600 text-white border-amber-600"
                          : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
                      }`}
                    >
                      {v === "all"
                        ? "All Tiers"
                        : v === "premium"
                          ? "Premium"
                          : "Economy"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Seat Legend */}
              <div className="flex flex-wrap items-center gap-4 text-xs text-stone-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3.5 w-3.5 rounded bg-emerald-50 border-2 border-emerald-500 inline-block" />
                  Available
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3.5 w-3.5 rounded bg-teal-600 border-2 border-teal-700 inline-block" />
                  Selected
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3.5 w-3.5 rounded bg-rose-100 border-2 border-rose-300 inline-block" />
                  Booked
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3.5 w-3.5 rounded bg-stone-200 border-2 border-stone-300 inline-block" />
                  Unavailable
                </span>
              </div>

              {roomError && (
                <p className="text-xs text-rose-700">
                  Could not load room availability: {roomError}
                </p>
              )}

              {loadingRooms ? (
                <p className="text-sm text-stone-500">
                  Checking available rooms &amp; cells...
                </p>
              ) : filteredRooms.length === 0 ? (
                <p className="text-sm text-stone-500 bg-stone-50 rounded-xl p-4 border border-stone-200">
                  No rooms match this filter. Try switching back to All AC / All
                  Tiers.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-xl bg-gradient-to-r from-stone-800 via-stone-700 to-stone-800 text-stone-100 text-center py-1.5 text-[10px] font-bold uppercase tracking-widest">
                    Care Station / Front Desk
                  </div>

                  {filteredRooms.map((room) => {
                    const blockedSet = new Set(room.blocked_cells ?? []);
                    const roomDailyRate = resolvePriceForPetType(
                      {
                        price: room.price_per_day,
                        price_dog: room.price_dog,
                        price_cat: room.price_cat,
                        price_other: room.price_other,
                      },
                      petTypeValue
                    );
                    let openCount = 0;
                    const cells = Array.from(
                      { length: room.total_cells },
                      (_, idx) => {
                        const num = idx + 1;
                        const isBooked = bookedCellSet.has(`${room.id}:${num}`);
                        const isBlocked = blockedSet.has(num);
                        if (!isBooked && !isBlocked) openCount += 1;
                        return { num, isBooked, isBlocked };
                      }
                    );

                    return (
                      <div
                        key={room.id}
                        className="rounded-2xl border border-stone-200 bg-stone-50/50 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-bold text-stone-900">
                                {room.name}
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
                                {room.ac_type === "ac" ? (
                                  <AirVent className="h-3 w-3" />
                                ) : (
                                  <Wind className="h-3 w-3" />
                                )}
                                {room.ac_type === "ac" ? "AC" : "Non-AC"}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  room.room_tier === "premium"
                                    ? "bg-amber-50 text-amber-900 border-amber-200"
                                    : "bg-stone-100 text-stone-700 border-stone-200"
                                }`}
                              >
                                {room.room_tier === "premium" && (
                                  <Crown className="h-3 w-3 text-amber-600" />
                                )}
                                {room.room_tier === "premium"
                                  ? "Premium"
                                  : "Economy"}
                              </span>
                            </div>
                            {room.description && (
                              <p className="text-[11px] text-stone-500">
                                {room.description}
                              </p>
                            )}
                          </div>

                          <div className="text-right text-xs">
                            <div className="font-bold text-teal-700">
                              {formatPrice(
                                roomDailyRate > 0
                                  ? roomDailyRate
                                  : livePricing.dailyRate,
                                business.currency
                              )}
                              /day
                            </div>
                            <div className="text-[11px] text-stone-500">
                              <strong className="text-emerald-700">
                                {openCount}
                              </strong>{" "}
                              of {room.total_cells} open
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                          {cells.map(({ num, isBooked, isBlocked }) => {
                            const code = formatRoomCellCode(
                              room.cell_prefix,
                              num
                            );
                            const isSelected =
                              selectedRoomId === room.id &&
                              selectedCellNumber === num;
                            const disabled =
                              isBooked || isBlocked || isMonthlyLimitReached;

                            return (
                              <button
                                key={num}
                                type="button"
                                disabled={disabled}
                                onClick={() => {
                                  setSelectedRoomId(room.id);
                                  setSelectedCellNumber(num);
                                }}
                                className={`rounded-xl border-2 px-1.5 py-2 text-center transition ${
                                  isSelected
                                    ? "border-teal-700 bg-teal-600 text-white shadow-xs cursor-pointer"
                                    : isBooked
                                      ? "border-rose-200 bg-rose-100/80 text-rose-500 cursor-not-allowed"
                                      : isBlocked
                                        ? "border-stone-200 bg-stone-200/80 text-stone-400 cursor-not-allowed"
                                        : "border-emerald-400 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 cursor-pointer"
                                }`}
                              >
                                <div className="text-xs font-extrabold">
                                  {code}
                                </div>
                                <div className="text-[10px] font-medium">
                                  {isSelected
                                    ? "Picked"
                                    : isBooked
                                      ? "Booked"
                                      : isBlocked
                                        ? "Hold"
                                        : "Open"}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      ) : (
        <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-teal-600" />
            2. Pick a date &amp; time
          </h2>

          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div>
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

            {dayHours && dayHours.is_open && (
              <span className="text-xs text-stone-500 pb-2">
                Open {DAY_NAMES[dayOfWeek]}:{" "}
                <strong className="text-stone-700">
                  {formatTime12h(dayHours.open_time)} –{" "}
                  {formatTime12h(dayHours.close_time)}
                </strong>
              </span>
            )}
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
                {business.name} is closed on {DAY_NAMES[dayOfWeek]}s. Please
                choose another day.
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
      )}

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
          <div className="text-xs text-stone-600 flex items-center gap-1.5">
            <PawPrint className="h-3.5 w-3.5 text-teal-600 shrink-0" />
            <span>
              Total:{" "}
              <strong className="text-teal-700">
                {formatPrice(livePricing.total, business.currency)}
              </strong>{" "}
              — pay directly at the shop.
            </span>
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-semibold transition shadow-xs cursor-pointer"
          >
            {isSubmitting
              ? "Booking..."
              : showRoomPicker && !selectedRoomId
                ? "Pick a room cell first"
                : "Confirm booking"}
          </button>
        </div>
      </section>
    </form>
  );
}
