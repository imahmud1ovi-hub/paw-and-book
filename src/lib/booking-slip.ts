/**
 * Pure helpers for downloadable client booking slips (proof of booking)
 * with booking reference ID, QR code payload, and standard Code-39 barcode encoding.
 */

export type BookingSlipData = {
  bookingId: string;
  businessName: string;
  businessLogoUrl?: string;
  businessPhone?: string;
  businessAddress?: string;
  serviceName: string;
  serviceNote?: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  checkInDate?: string | null;
  checkOutDate?: string | null;
  totalDays?: number;
  roomLabel?: string;
  ownerName: string;
  phone: string;
  address?: string;
  petName: string;
  petType: string;
  priceLabel: string;
  paymentStatus: "paid" | "unpaid";
  bookingStatus?: "confirmed" | "completed" | "cancelled";
};

export function formatBookingRef(bookingId: string): string {
  const hex = (bookingId ?? "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 8);
  return `PB-${hex || "00000000"}`;
}

export function buildBookingQrPayload(
  slip: BookingSlipData,
  scheduleLabel: string
): string {
  const ref = formatBookingRef(slip.bookingId);
  const paymentText =
    slip.paymentStatus === "paid" ? "PAID" : "UNPAID (Pay at shop)";
  return [
    `PAW&BOOK BOOKING PROOF`,
    `Ref: ${ref}`,
    `Shop: ${slip.businessName}`,
    `Service: ${slip.serviceName}`,
    `Schedule: ${scheduleLabel}`,
    slip.roomLabel ? `Room: ${slip.roomLabel}` : null,
    slip.serviceNote ? `Note: ${slip.serviceNote}` : null,
    `Pet: ${slip.petName} (${slip.petType})`,
    `Client: ${slip.ownerName}`,
    `Total: ${slip.priceLabel}`,
    `Payment: ${paymentText}`,
  ]
    .filter(Boolean)
    .join("\n");
}

// ISO/IEC 16388 Code 39 character table (9 elements per char: B S B S B S B S B; n=narrow(1), w=wide(3))
const CODE39_PATTERNS: Record<string, string> = {
  "0": "nnnwwnwnn",
  "1": "wnnwnnnnw",
  "2": "nnwwnnnnw",
  "3": "wnwwnnnnn",
  "4": "nnnwwnnnw",
  "5": "wnnwwnnnn",
  "6": "nnwwwnnnn",
  "7": "nnnwnnwnw",
  "8": "wnnwnnwnn",
  "9": "nnwwnnwnn",
  A: "wnnnnwnnw",
  B: "nnwnnwnnw",
  C: "wnwnnwnnn",
  D: "nnnnwwnnw",
  E: "wnnnwwnnn",
  F: "nnwnwwnnn",
  G: "nnnnnwwnw",
  H: "wnnnnwwnn",
  I: "nnwnnwwnn",
  J: "nnnnwwwnn",
  K: "wnnnnnnww",
  L: "nnwnnnnww",
  M: "wnwnnnnwn",
  N: "nnnnwnnww",
  O: "wnnnwnnwn",
  P: "nnwnwnnwn",
  Q: "nnnnnnwww",
  R: "wnnnnnwwn",
  S: "nnwnnnwwn",
  T: "nnnnwnwwn",
  U: "wwnnnnnnw",
  V: "nwwnnnnnw",
  W: "wwwnnnnnn",
  X: "nwnnwnnnw",
  Y: "wwnnwnnnn",
  Z: "nwwnwnnnn",
  "-": "nwnnnnwnw",
  ".": "wwnnnnwnn",
  " ": "nwwnnnwnn",
  "*": "nwnnwnwnn",
};

export type BarcodeModule = {
  isBar: boolean;
  width: number; // 1 = narrow, 3 = wide
};

/**
 * Encodes a booking reference (e.g. "PB-8F3A12C9") into a standard scannable Code-39 sequence
 * wrapped with '*' start and stop delimiters.
 */
export function encodeCode39Modules(rawText: string): BarcodeModule[] {
  const clean = (rawText ?? "")
    .toUpperCase()
    .split("")
    .filter((ch) => ch !== "*" && ch in CODE39_PATTERNS)
    .join("");
  const full = `*${clean || "PB-0000"}*`;
  const modules: BarcodeModule[] = [];

  for (let i = 0; i < full.length; i++) {
    const pattern = CODE39_PATTERNS[full[i]];
    for (let j = 0; j < pattern.length; j++) {
      modules.push({
        isBar: j % 2 === 0,
        width: pattern[j] === "w" ? 3 : 1,
      });
    }
    // Narrow inter-character gap
    if (i < full.length - 1) {
      modules.push({ isBar: false, width: 1 });
    }
  }

  return modules;
}
