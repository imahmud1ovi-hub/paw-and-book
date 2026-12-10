"use client";

import { useMemo, useState, useTransition } from "react";
import { CalendarDays, CheckCircle2, Clock } from "lucide-react";
import type {
  AttendanceRecord,
  AttendanceStatus,
  StaffMember,
} from "@/types/database";
import { getDaysInMonth } from "@/lib/reports";
import { markAttendanceAction } from "./actions";

const STATUS_BUTTONS: {
  value: AttendanceStatus;
  label: string;
  short: string;
  activeClass: string;
  pillClass: string;
}[] = [
  {
    value: "present",
    label: "Present",
    short: "P",
    activeClass: "bg-emerald-600 text-white border-emerald-600",
    pillClass: "bg-emerald-100 text-emerald-800",
  },
  {
    value: "late",
    label: "Late",
    short: "Lt",
    activeClass: "bg-sky-600 text-white border-sky-600",
    pillClass: "bg-sky-100 text-sky-800",
  },
  {
    value: "absent",
    label: "Absent",
    short: "A",
    activeClass: "bg-rose-600 text-white border-rose-600",
    pillClass: "bg-rose-100 text-rose-800",
  },
  {
    value: "leave",
    label: "Leave",
    short: "L",
    activeClass: "bg-amber-500 text-white border-amber-500",
    pillClass: "bg-amber-100 text-amber-900",
  },
];

export function AttendanceManager({
  staff,
  attendance,
  initialDate,
  initialMonth,
  isReadOnly,
}: {
  staff: StaffMember[];
  attendance: AttendanceRecord[];
  initialDate: string;
  initialMonth: string;
  isReadOnly: boolean;
}) {
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedMonth, setSelectedMonth] = useState(initialMonth);
  const [optimisticMap, setOptimisticMap] = useState<
    Record<string, { status: AttendanceStatus; check_in?: string | null; check_out?: string | null }>
  >({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const recordMap = useMemo(() => {
    const map = new Map<
      string,
      { status: AttendanceStatus; check_in?: string | null; check_out?: string | null }
    >();
    for (const r of attendance) {
      map.set(`${r.staff_id}|${r.attendance_date}`, {
        status: r.status,
        check_in: r.check_in,
        check_out: r.check_out,
      });
    }
    for (const [k, v] of Object.entries(optimisticMap)) {
      map.set(k, v);
    }
    return map;
  }, [attendance, optimisticMap]);

  const [monthYear, monthNum] = useMemo(() => {
    const [y, m] = selectedMonth.split("-").map(Number);
    return [y || 2026, m || 12];
  }, [selectedMonth]);

  const daysInMonth = useMemo(
    () => getDaysInMonth(monthYear, monthNum - 1),
    [monthYear, monthNum]
  );

  const dayNumbers = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => i + 1),
    [daysInMonth]
  );

  function handleMark(
    staffId: string,
    date: string,
    status: AttendanceStatus,
    checkIn?: string | null,
    checkOut?: string | null
  ) {
    if (isReadOnly) return;
    setFeedback(null);
    const key = `${staffId}|${date}`;
    const prev = recordMap.get(key);
    const finalIn = checkIn !== undefined ? checkIn : prev?.check_in ?? null;
    const finalOut = checkOut !== undefined ? checkOut : prev?.check_out ?? null;

    setOptimisticMap((cur) => ({
      ...cur,
      [key]: { status, check_in: finalIn, check_out: finalOut },
    }));

    startTransition(async () => {
      const res = await markAttendanceAction({
        staffId,
        date,
        status,
        checkIn: finalIn,
        checkOut: finalOut,
      });
      if (res.error) setFeedback(res.error);
    });
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-800">
          {feedback}
        </div>
      )}

      {/* Daily Attendance Marking */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-teal-600" />
              Daily Attendance
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Present &amp; Late days count toward{" "}
              <strong>per-day salary</strong>; Absent &amp; Leave days do not.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="att-date"
              className="text-xs font-semibold text-stone-600"
            >
              Date:
            </label>
            <input
              id="att-date"
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                if (e.target.value.length >= 7) {
                  setSelectedMonth(e.target.value.slice(0, 7));
                }
              }}
              className="rounded-xl border border-stone-300 px-3 py-1.5 text-sm font-semibold text-stone-900"
            />
          </div>
        </div>

        {staff.length === 0 ? (
          <p className="text-sm text-stone-500 py-4 text-center">
            Add staff members first on the Staff List tab to mark daily
            attendance.
          </p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {staff.map((member) => {
              const rec = recordMap.get(`${member.id}|${selectedDate}`);
              const currentStatus = rec?.status;

              return (
                <li
                  key={member.id}
                  className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-stone-900 text-sm">
                      {member.name}{" "}
                      <span className="font-medium text-xs text-stone-500">
                        ({member.role})
                      </span>
                    </div>
                    <div className="text-xs text-stone-500">
                      Salary: {member.salary_type}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex flex-wrap gap-1.5">
                      {STATUS_BUTTONS.map((btn) => {
                        const isSelected = currentStatus === btn.value;
                        return (
                          <button
                            key={btn.value}
                            type="button"
                            disabled={isReadOnly || isPending}
                            onClick={() =>
                              handleMark(member.id, selectedDate, btn.value)
                            }
                            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                              isSelected
                                ? btn.activeClass
                                : "bg-white border-stone-200 text-stone-700 hover:bg-stone-50"
                            }`}
                          >
                            {btn.label}
                          </button>
                        );
                      })}
                    </div>

                    {currentStatus &&
                      (currentStatus === "present" ||
                        currentStatus === "late") && (
                        <div className="inline-flex items-center gap-1.5 text-xs text-stone-600">
                          <Clock className="h-3.5 w-3.5 text-stone-400" />
                          <input
                            type="time"
                            aria-label="Check-in time"
                            disabled={isReadOnly}
                            value={(rec?.check_in ?? "").slice(0, 5)}
                            onChange={(e) =>
                              handleMark(
                                member.id,
                                selectedDate,
                                currentStatus,
                                e.target.value,
                                rec?.check_out
                              )
                            }
                            className="rounded-lg border border-stone-200 px-2 py-1 text-xs"
                          />
                          <span>–</span>
                          <input
                            type="time"
                            aria-label="Check-out time"
                            disabled={isReadOnly}
                            value={(rec?.check_out ?? "").slice(0, 5)}
                            onChange={(e) =>
                              handleMark(
                                member.id,
                                selectedDate,
                                currentStatus,
                                rec?.check_in,
                                e.target.value
                              )
                            }
                            className="rounded-lg border border-stone-200 px-2 py-1 text-xs"
                          />
                        </div>
                      )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Monthly Calendar View */}
      <section className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-teal-600" />
              Monthly Calendar ({selectedMonth})
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              P = Present, Lt = Late, A = Absent, L = Leave
            </p>
          </div>

          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label="Select attendance month"
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-900"
          />
        </div>

        {staff.length === 0 ? (
          <div className="p-6 text-center text-sm text-stone-500">
            No staff members yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-stone-50 text-stone-500">
                <tr>
                  <th className="px-3 py-2.5 sticky left-0 bg-stone-50 z-10 min-w-[130px] border-r border-stone-200">
                    Staff
                  </th>
                  {dayNumbers.map((d) => (
                    <th
                      key={d}
                      className="px-1.5 py-2 text-center font-semibold min-w-[28px]"
                    >
                      {d}
                    </th>
                  ))}
                  <th className="px-2.5 py-2 text-center font-bold text-emerald-700 border-l border-stone-200">
                    P
                  </th>
                  <th className="px-2.5 py-2 text-center font-bold text-rose-700">
                    A
                  </th>
                  <th className="px-2.5 py-2 text-center font-bold text-amber-800">
                    L
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {staff.map((member) => {
                  let pCount = 0;
                  let aCount = 0;
                  let lCount = 0;

                  return (
                    <tr key={member.id}>
                      <td className="px-3 py-2 font-semibold text-stone-900 sticky left-0 bg-white border-r border-stone-200 truncate max-w-[160px]">
                        {member.name}
                      </td>
                      {dayNumbers.map((d) => {
                        const dateStr = `${selectedMonth}-${String(d).padStart(
                          2,
                          "0"
                        )}`;
                        const status = recordMap.get(
                          `${member.id}|${dateStr}`
                        )?.status;
                        if (status === "present" || status === "late") pCount++;
                        else if (status === "absent") aCount++;
                        else if (status === "leave") lCount++;

                        const btnMeta = STATUS_BUTTONS.find(
                          (b) => b.value === status
                        );

                        return (
                          <td key={d} className="px-0.5 py-1.5 text-center">
                            <button
                              type="button"
                              disabled={isReadOnly || isPending}
                              onClick={() => {
                                const order: AttendanceStatus[] = [
                                  "present",
                                  "absent",
                                  "leave",
                                  "late",
                                ];
                                const nextIdx = status
                                  ? (order.indexOf(status) + 1) % order.length
                                  : 0;
                                handleMark(member.id, dateStr, order[nextIdx]);
                              }}
                              title={`${member.name} on ${dateStr} — click to mark`}
                              className={`h-6 w-6 rounded-md text-[10px] font-bold transition cursor-pointer ${
                                btnMeta
                                  ? btnMeta.pillClass
                                  : "bg-stone-50 text-stone-300 hover:bg-stone-100"
                              }`}
                            >
                              {btnMeta ? btnMeta.short : "·"}
                            </button>
                          </td>
                        );
                      })}
                      <td className="px-2.5 py-2 text-center font-bold text-emerald-700 border-l border-stone-200">
                        {pCount}
                      </td>
                      <td className="px-2.5 py-2 text-center font-bold text-rose-700">
                        {aCount}
                      </td>
                      <td className="px-2.5 py-2 text-center font-bold text-amber-800">
                        {lCount}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
