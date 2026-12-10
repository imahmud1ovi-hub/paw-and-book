export const SUPPORTED_CURRENCIES = [
  { code: "USD", label: "USD ($)" },
  { code: "BDT", label: "BDT (৳)" },
  { code: "EUR", label: "EUR (€)" },
  { code: "INR", label: "INR (₹)" },
  { code: "AED", label: "AED (د.إ)" },
] as const;

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number]["code"];

export function isSupportedCurrency(code: string): code is SupportedCurrency {
  return SUPPORTED_CURRENCIES.some((c) => c.code === code.toUpperCase());
}

export function formatPrice(amount: number, currency = "USD"): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const code = currency.toUpperCase();

  if (code === "BDT") {
    return `৳${safeAmount.toLocaleString("en-BD", {
      maximumFractionDigits: 2,
    })}`;
  }

  if (code === "INR") {
    return `₹${safeAmount.toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    })}`;
  }

  if (code === "AED") {
    return `AED ${safeAmount.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      maximumFractionDigits: 2,
    }).format(safeAmount);
  } catch {
    return `${code} ${safeAmount}`;
  }
}

/**
 * Convert "09:30" or "09:30:00" to "9:30 AM".
 */
export function formatTime12h(timeStr: string): string {
  const [rawH, rawM] = timeStr.split(":");
  const hours = Number(rawH);
  const minutes = Number(rawM);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return timeStr;
  const suffix = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${displayHour}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

/**
 * Normalize "09:30:00" to "09:30" for HTML <input type="time" />.
 */
export function toTimeInputValue(timeStr: string): string {
  return timeStr.slice(0, 5);
}

/**
 * Convert "HH:MM" or "HH:MM:SS" to minutes since midnight.
 */
export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Convert minutes since midnight to "HH:MM".
 */
export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Build a URL-friendly slug from a business name, e.g. "Happy Paws BD!" -> "happy-paws-bd".
 */
export function slugifyBusinessName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return base || "my-pet-shop";
}

/**
 * Get today's date as YYYY-MM-DD in local time.
 */
export function getTodayDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Get YYYY-MM prefix for calendar-month comparisons.
 */
export function getMonthPrefix(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

/**
 * Validate international phone number (must start with '+', 7-15 digits total).
 * Example: +351 912 345 678, +1 (555) 010-2030, +880 1700-000001
 */
export function isValidInternationalPhone(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("+")) return false;
  if (!/^\+[0-9\s\-().]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

/**
 * Extract digits only for WhatsApp wa.me links (no +, no spaces, no dashes).
 */
export function phoneToWhatsAppDigits(raw: string): string {
  return raw.replace(/\D/g, "");
}

/**
 * Build a WhatsApp chat URL: https://wa.me/<digits only>
 */
export function buildWhatsAppUrl(rawPhone: string): string {
  const digits = phoneToWhatsAppDigits(rawPhone);
  return digits ? `https://wa.me/${digits}` : "";
}

/**
 * Validate standard email format (works with Gmail, Outlook/Hotmail, Yahoo, iCloud, custom domains).
 */
export function isValidEmail(raw: string): boolean {
  const trimmed = raw.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export type BookedSlotRange = {
  start_time: string;
  end_time: string;
};

/**
 * Generate available start times (every 30 minutes) that fit inside working hours
 * and do not overlap any already-booked slot.
 */
export function computeAvailableSlots(params: {
  openTime: string;
  closeTime: string;
  durationMinutes: number;
  bookedSlots: BookedSlotRange[];
  stepMinutes?: number;
}): string[] {
  const { openTime, closeTime, durationMinutes, bookedSlots, stepMinutes = 30 } = params;
  const openMin = timeToMinutes(openTime);
  const closeMin = timeToMinutes(closeTime);

  if (durationMinutes <= 0 || closeMin <= openMin) {
    return [];
  }

  const bookedRanges = bookedSlots.map((slot) => ({
    start: timeToMinutes(slot.start_time),
    end: timeToMinutes(slot.end_time),
  }));

  const available: string[] = [];

  for (let start = openMin; start + durationMinutes <= closeMin; start += stepMinutes) {
    const end = start + durationMinutes;
    const overlaps = bookedRanges.some(
      (booked) => start < booked.end && end > booked.start
    );
    if (!overlaps) {
      available.push(minutesToTime(start));
    }
  }

  return available;
}
