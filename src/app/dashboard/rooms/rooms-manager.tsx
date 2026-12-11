"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import {
  AirVent,
  Calendar,
  Crown,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Wind,
  X,
} from "lucide-react";
import type { BoardingRoom, RoomAcType, RoomTier } from "@/types/database";
import { formatPrice } from "@/lib/format";
import {
  addDaysToDateString,
  calculateStayDays,
  formatRoomBadge,
  formatRoomCellCode,
} from "@/lib/fostering";
import {
  createBoardingRoomAction,
  deleteBoardingRoomAction,
  toggleCellBlockedAction,
  toggleRoomActiveAction,
  updateBoardingRoomAction,
  type RoomActionState,
} from "./actions";

export type ActiveRoomBooking = {
  id: string;
  room_id: string | null;
  cell_number: number | null;
  booking_date: string;
  check_in_date: string | null;
  check_out_date: string | null;
  status: string;
  customer: {
    owner_name: string;
    pet_name: string;
    pet_type: string;
  } | null;
};

const initialState: RoomActionState = {};

function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  const normAEnd = aEnd > aStart ? aEnd : addDaysToDateString(aStart, 1);
  const normBEnd = bEnd > bStart ? bEnd : addDaysToDateString(bStart, 1);
  return aStart < normBEnd && normAEnd > bStart;
}

export function RoomsManager({
  rooms,
  bookings,
  currency,
  initialToday,
  isReadOnly,
}: {
  rooms: BoardingRoom[];
  bookings: ActiveRoomBooking[];
  currency: string;
  initialToday: string;
  isReadOnly: boolean;
}) {
  const [createState, createFormAction, isCreating] = useActionState(
    createBoardingRoomAction,
    initialState
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<RoomActionState | null>(null);
  const [isPending, startTransition] = useTransition();

  // Live hall-seat board date filter
  const [checkInDate, setCheckInDate] = useState<string>(initialToday);
  const [checkOutDate, setCheckOutDate] = useState<string>(() =>
    addDaysToDateString(initialToday, 1)
  );

  // Add form helpers
  const [newAcType, setNewAcType] = useState<RoomAcType>("ac");
  const [newTier, setNewTier] = useState<RoomTier>("premium");

  const stayDays = useMemo(
    () => calculateStayDays(checkInDate, checkOutDate),
    [checkInDate, checkOutDate]
  );

  // Map "<roomId>:<cellNumber>" -> booking info overlapping [checkInDate, checkOutDate)
  const bookedCellMap = useMemo(() => {
    const map = new Map<string, ActiveRoomBooking>();
    for (const b of bookings) {
      if (!b.room_id || !b.cell_number) continue;
      const bStart = b.check_in_date || b.booking_date;
      const bEnd = b.check_out_date || addDaysToDateString(bStart, 1);
      if (rangesOverlap(checkInDate, checkOutDate, bStart, bEnd)) {
        map.set(`${b.room_id}:${b.cell_number}`, b);
      }
    }
    return map;
  }, [bookings, checkInDate, checkOutDate]);

  // Overall capacity stats across all active rooms
  const totals = useMemo(() => {
    let totalCells = 0;
    let booked = 0;
    let blocked = 0;
    for (const room of rooms) {
      if (!room.is_active) continue;
      const blockedSet = new Set(room.blocked_cells ?? []);
      totalCells += room.total_cells;
      for (let i = 1; i <= room.total_cells; i++) {
        if (bookedCellMap.has(`${room.id}:${i}`)) booked += 1;
        else if (blockedSet.has(i)) blocked += 1;
      }
    }
    return {
      totalCells,
      booked,
      blocked,
      available: Math.max(0, totalCells - booked - blocked),
    };
  }, [rooms, bookedCellMap]);

  function handleToggleBlockCell(roomId: string, cellNumber: number) {
    if (isReadOnly) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await toggleCellBlockedAction(roomId, cellNumber);
      setFeedback(res);
    });
  }

  function handleToggleRoomActive(room: BoardingRoom) {
    if (isReadOnly) return;
    startTransition(async () => {
      await toggleRoomActiveAction(room.id, !room.is_active);
    });
  }

  function handleDeleteRoom(room: BoardingRoom) {
    if (isReadOnly) return;
    if (!confirm(`Delete room section "${room.name}"?`)) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteBoardingRoomAction(room.id);
      setFeedback(res);
    });
  }

  const suggestedPrefix = `${newAcType === "ac" ? "A" : "N"}${
    newTier === "premium" ? "P" : "E"
  }`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT COLUMN: Add & Manage Room Sections */}
      <div className="lg:col-span-5 space-y-5">
        {!isReadOnly && (
          <section className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                <Plus className="h-4 w-4 text-teal-600" />
                Add room section
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Create AC or Non-AC, Premium or Economy room groups and set how
                many cells each section has.
              </p>
            </div>

            {createState.error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-800">
                {createState.error}
              </div>
            )}
            {createState.success && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs text-emerald-800">
                {createState.success}
              </div>
            )}

            <form action={createFormAction} className="space-y-3">
              <div>
                <label
                  htmlFor="room-name"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Room section name *
                </label>
                <input
                  id="room-name"
                  name="name"
                  type="text"
                  required
                  placeholder={
                    newAcType === "ac" && newTier === "premium"
                      ? "e.g. AC Premium Suite"
                      : newAcType === "ac"
                        ? "e.g. AC Economy Cabin"
                        : newTier === "premium"
                          ? "e.g. Non-AC Premium Garden Room"
                          : "e.g. Non-AC Economy Kennel"
                  }
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="room-ac"
                    className="block text-xs font-semibold text-stone-700 mb-1"
                  >
                    Cooling type
                  </label>
                  <select
                    id="room-ac"
                    name="acType"
                    value={newAcType}
                    onChange={(e) => setNewAcType(e.target.value as RoomAcType)}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
                  >
                    <option value="ac">AC</option>
                    <option value="non_ac">Non-AC</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="room-tier"
                    className="block text-xs font-semibold text-stone-700 mb-1"
                  >
                    Room tier
                  </label>
                  <select
                    id="room-tier"
                    name="roomTier"
                    value={newTier}
                    onChange={(e) => setNewTier(e.target.value as RoomTier)}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
                  >
                    <option value="premium">Premium</option>
                    <option value="economy">Economy</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="room-cells"
                    className="block text-xs font-semibold text-stone-700 mb-1"
                  >
                    Total cells / rooms *
                  </label>
                  <input
                    id="room-cells"
                    name="totalCells"
                    type="number"
                    min={1}
                    max={100}
                    defaultValue={6}
                    required
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="room-prefix"
                    className="block text-xs font-semibold text-stone-700 mb-1"
                  >
                    Cell label prefix
                  </label>
                  <input
                    id="room-prefix"
                    name="cellPrefix"
                    type="text"
                    maxLength={4}
                    placeholder={suggestedPrefix}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900 uppercase"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-stone-50/70 border border-stone-200/80 p-3 space-y-2">
                <div className="text-xs font-bold text-stone-800">
                  Per-day price for 1 pet ({currency})
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="room-price"
                      className="block text-[11px] font-semibold text-stone-700 mb-1"
                    >
                      Default / day *
                    </label>
                    <input
                      id="room-price"
                      name="pricePerDay"
                      type="number"
                      min={0}
                      step="0.01"
                      required
                      placeholder="20"
                      className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="room-price-dog"
                      className="block text-[11px] font-semibold text-stone-700 mb-1"
                    >
                      Dog / day (opt.)
                    </label>
                    <input
                      id="room-price-dog"
                      name="priceDog"
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="Default"
                      className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="room-price-cat"
                      className="block text-[11px] font-semibold text-stone-700 mb-1"
                    >
                      Cat / day (opt.)
                    </label>
                    <input
                      id="room-price-cat"
                      name="priceCat"
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="Default"
                      className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="room-price-other"
                      className="block text-[11px] font-semibold text-stone-700 mb-1"
                    >
                      Other pet / day (opt.)
                    </label>
                    <input
                      id="room-price-other"
                      name="priceOther"
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="Default"
                      className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="room-desc"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Short description (optional)
                </label>
                <input
                  id="room-desc"
                  name="description"
                  type="text"
                  placeholder="e.g. Private play area, CCTV, cozy bedding"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900"
                />
              </div>

              <button
                type="submit"
                disabled={isCreating}
                className="w-full py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
              >
                {isCreating ? "Adding..." : "Add room section"}
              </button>
            </form>
          </section>
        )}

        {/* Room sections quick list */}
        <section className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-stone-100">
            <h2 className="text-sm font-bold text-stone-900">
              Configured Room Sections ({rooms.length})
            </h2>
          </div>

          {rooms.length === 0 ? (
            <div className="p-6 text-center text-xs text-stone-500">
              No rooms added yet. Create your first AC/Non-AC room section above.
            </div>
          ) : (
            <ul className="divide-y divide-stone-100">
              {rooms.map((room) => (
                <li key={room.id} className="px-5 py-3.5">
                  {editingId === room.id ? (
                    <EditRoomForm
                      room={room}
                      currency={currency}
                      onCancel={() => setEditingId(null)}
                      onDone={(res) => {
                        setEditingId(null);
                        setFeedback(res);
                      }}
                    />
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`text-sm font-bold ${
                                room.is_active
                                  ? "text-stone-900"
                                  : "text-stone-400 line-through"
                              }`}
                            >
                              {room.name}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200">
                              {formatRoomBadge(room.ac_type, room.room_tier)}
                            </span>
                          </div>
                          <div className="mt-1 text-xs text-stone-600">
                            <strong className="text-teal-700">
                              {formatPrice(Number(room.price_per_day), currency)}
                              /day
                            </strong>{" "}
                            • {room.total_cells} cells ({room.cell_prefix}-1 to{" "}
                            {room.cell_prefix}-{room.total_cells})
                          </div>
                          {room.description && (
                            <p className="mt-0.5 text-[11px] text-stone-500">
                              {room.description}
                            </p>
                          )}
                        </div>

                        {!isReadOnly && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleRoomActive(room)}
                              className="p-1.5 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-50 cursor-pointer"
                              title={room.is_active ? "Hide room" : "Show room"}
                            >
                              {room.is_active ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(room.id)}
                              className="p-1.5 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-50 cursor-pointer"
                              title="Edit room"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRoom(room)}
                              className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Delete room"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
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

      {/* RIGHT COLUMN: Hall Seat-Booking Live Availability Board */}
      <div className="lg:col-span-7 space-y-4">
        <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-teal-600" />
                Live Room &amp; Cell Map (Hall-Seat View)
              </h2>
              <p className="mt-0.5 text-xs text-stone-500">
                Inspect live availability for any check-in / check-out range.
                Click any green cell to hold/block it for cleaning, or click a
                gray cell to reopen it.
              </p>
            </div>
          </div>

          {feedback?.error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-800">
              {feedback.error}
            </div>
          )}
          {feedback?.success && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs text-emerald-800">
              {feedback.success}
            </div>
          )}

          {/* Date range selector */}
          <div className="flex flex-wrap items-end gap-3 rounded-xl bg-stone-50 border border-stone-200/80 p-3.5">
            <div>
              <label
                htmlFor="board-checkin"
                className="block text-[11px] font-semibold text-stone-600 mb-1"
              >
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-teal-600" />
                  Check-in
                </span>
              </label>
              <input
                id="board-checkin"
                type="date"
                value={checkInDate}
                onChange={(e) => {
                  const nextIn = e.target.value;
                  setCheckInDate(nextIn);
                  if (checkOutDate < nextIn) {
                    setCheckOutDate(addDaysToDateString(nextIn, 1));
                  }
                }}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-900"
              />
            </div>

            <div>
              <label
                htmlFor="board-checkout"
                className="block text-[11px] font-semibold text-stone-600 mb-1"
              >
                Check-out
              </label>
              <input
                id="board-checkout"
                type="date"
                min={checkInDate}
                value={checkOutDate}
                onChange={(e) => setCheckOutDate(e.target.value)}
                className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-900"
              />
            </div>

            <span className="px-2.5 py-1.5 rounded-lg bg-teal-50 border border-teal-200 text-xs font-bold text-teal-800">
              {stayDays} {stayDays === 1 ? "day" : "days"}
            </span>
          </div>

          {/* Capacity summary pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-center">
              <div className="text-lg font-extrabold text-stone-900">
                {totals.totalCells}
              </div>
              <div className="text-[11px] font-medium text-stone-500">
                Total cells
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-center">
              <div className="text-lg font-extrabold text-emerald-700">
                {totals.available}
              </div>
              <div className="text-[11px] font-medium text-emerald-800">
                Available
              </div>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-center">
              <div className="text-lg font-extrabold text-rose-700">
                {totals.booked}
              </div>
              <div className="text-[11px] font-medium text-rose-800">Booked</div>
            </div>
            <div className="rounded-xl border border-stone-200 bg-stone-100/80 p-3 text-center">
              <div className="text-lg font-extrabold text-stone-600">
                {totals.blocked}
              </div>
              <div className="text-[11px] font-medium text-stone-600">
                Blocked / Hold
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-stone-600 pt-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded bg-emerald-50 border-2 border-emerald-500 inline-block" />
              Available
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded bg-rose-100 border-2 border-rose-400 inline-block" />
              Booked
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded bg-stone-200 border-2 border-stone-400 inline-block" />
              Unavailable / Hold
            </span>
          </div>

          {/* Theater / Hall Front Indicator */}
          {rooms.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-stone-200 p-10 text-center text-sm text-stone-500">
              Add a room section on the left to see your interactive hall-seat
              cell grid here.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="rounded-xl bg-gradient-to-r from-stone-800 via-stone-700 to-stone-800 text-stone-100 text-center py-2 text-[11px] font-bold uppercase tracking-widest shadow-xs">
                Care Station / Front Desk
              </div>

              {rooms.map((room) => {
                const blockedSet = new Set(room.blocked_cells ?? []);
                let roomAvailable = 0;
                const cells = Array.from(
                  { length: room.total_cells },
                  (_, idx) => {
                    const num = idx + 1;
                    const booking = bookedCellMap.get(`${room.id}:${num}`);
                    const isBlocked = blockedSet.has(num);
                    if (!booking && !isBlocked) roomAvailable += 1;
                    return { num, booking, isBlocked };
                  }
                );

                return (
                  <div
                    key={room.id}
                    className={`rounded-2xl border p-4 space-y-3 ${
                      room.is_active
                        ? "border-stone-200 bg-stone-50/40"
                        : "border-stone-200 bg-stone-100/60 opacity-60"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-stone-900">
                          {room.name}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-800 border border-sky-200">
                          {room.ac_type === "ac" ? (
                            <AirVent className="h-3 w-3" />
                          ) : (
                            <Wind className="h-3 w-3" />
                          )}
                          {room.ac_type === "ac" ? "AC" : "Non-AC"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            room.room_tier === "premium"
                              ? "bg-amber-50 text-amber-900 border-amber-200"
                              : "bg-stone-100 text-stone-700 border-stone-200"
                          }`}
                        >
                          {room.room_tier === "premium" && (
                            <Crown className="h-3 w-3 text-amber-600" />
                          )}
                          {room.room_tier === "premium" ? "Premium" : "Economy"}
                        </span>
                      </div>

                      <div className="text-xs font-semibold text-stone-600">
                        <span className="text-emerald-700 font-bold">
                          {roomAvailable}
                        </span>{" "}
                        / {room.total_cells} open •{" "}
                        <span className="text-teal-700">
                          {formatPrice(Number(room.price_per_day), currency)}/day
                        </span>
                      </div>
                    </div>

                    {/* Seat-style grid */}
                    <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                      {cells.map(({ num, booking, isBlocked }) => {
                        const code = formatRoomCellCode(room.cell_prefix, num);
                        if (booking) {
                          const petLabel = booking.customer
                            ? `${booking.customer.pet_name} (${booking.customer.owner_name})`
                            : "Booked";
                          return (
                            <div
                              key={num}
                              title={`Booked: ${petLabel} (${booking.check_in_date || booking.booking_date} → ${booking.check_out_date || booking.booking_date})`}
                              className="rounded-xl border-2 border-rose-300 bg-rose-100/90 px-1.5 py-2 text-center select-none"
                            >
                              <div className="text-xs font-extrabold text-rose-900">
                                {code}
                              </div>
                              <div className="text-[10px] font-semibold text-rose-700 truncate">
                                {booking.customer?.pet_name ?? "Booked"}
                              </div>
                            </div>
                          );
                        }

                        return (
                          <button
                            key={num}
                            type="button"
                            disabled={isReadOnly || isPending}
                            onClick={() => handleToggleBlockCell(room.id, num)}
                            title={
                              isBlocked
                                ? "Blocked — click to reopen for clients"
                                : "Available — click to block for cleaning/maintenance"
                            }
                            className={`rounded-xl border-2 px-1.5 py-2 text-center transition cursor-pointer disabled:opacity-50 ${
                              isBlocked
                                ? "border-stone-300 bg-stone-200/90 text-stone-600 hover:bg-stone-300/80"
                                : "border-emerald-400 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 shadow-2xs"
                            }`}
                          >
                            <div className="text-xs font-extrabold">{code}</div>
                            <div className="text-[10px] font-medium">
                              {isBlocked ? "Hold" : "Open"}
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
        </section>
      </div>
    </div>
  );
}

function EditRoomForm({
  room,
  currency,
  onCancel,
  onDone,
}: {
  room: BoardingRoom;
  currency: string;
  onCancel: () => void;
  onDone: (res: RoomActionState) => void;
}) {
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const res = await updateBoardingRoomAction({}, formData);
      onDone(res);
    });
  }

  return (
    <form action={handleSubmit} className="space-y-2.5">
      <input type="hidden" name="id" value={room.id} />

      <div>
        <label className="block text-[11px] font-semibold text-stone-700 mb-1">
          Room name
        </label>
        <input
          name="name"
          type="text"
          required
          defaultValue={room.name}
          className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <select
          name="acType"
          defaultValue={room.ac_type}
          className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="ac">AC</option>
          <option value="non_ac">Non-AC</option>
        </select>
        <select
          name="roomTier"
          defaultValue={room.room_tier}
          className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="premium">Premium</option>
          <option value="economy">Economy</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[11px] font-semibold text-stone-700 mb-0.5">
            Cells count
          </label>
          <input
            name="totalCells"
            type="number"
            min={1}
            max={100}
            required
            defaultValue={room.total_cells}
            className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-stone-700 mb-0.5">
            Prefix
          </label>
          <input
            name="cellPrefix"
            type="text"
            maxLength={4}
            defaultValue={room.cell_prefix}
            className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs uppercase"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[11px] font-semibold text-stone-700 mb-0.5">
            Default ({currency}/day)
          </label>
          <input
            name="pricePerDay"
            type="number"
            min={0}
            step="0.01"
            required
            defaultValue={room.price_per_day}
            className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-stone-700 mb-0.5">
            Dog / day
          </label>
          <input
            name="priceDog"
            type="number"
            min={0}
            step="0.01"
            defaultValue={room.price_dog ?? ""}
            className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-stone-700 mb-0.5">
            Cat / day
          </label>
          <input
            name="priceCat"
            type="number"
            min={0}
            step="0.01"
            defaultValue={room.price_cat ?? ""}
            className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-stone-700 mb-0.5">
            Other / day
          </label>
          <input
            name="priceOther"
            type="number"
            min={0}
            step="0.01"
            defaultValue={room.price_other ?? ""}
            className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
          />
        </div>
      </div>

      <input
        name="description"
        type="text"
        defaultValue={room.description}
        placeholder="Description"
        className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
      />

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
        >
          {isPending ? "Saving..." : "Save"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 text-stone-600 text-xs cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
          Cancel
        </button>
      </div>
    </form>
  );
}
