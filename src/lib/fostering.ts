/**
 * Pure helpers for Fostering / Sitting multi-day pricing, per-pet custom pricing,
 * boarding room cell labels, and shop branding URLs (maps & social media).
 */

export const SERVICE_TYPE_OPTIONS = [
  { value: "grooming", label: "Grooming" },
  { value: "walking", label: "Walking" },
  { value: "sitting", label: "Pet Sitting" },
  { value: "fostering", label: "Fostering / Boarding" },
  { value: "other", label: "Other (custom)" },
] as const;

export type ServiceTypeValue = (typeof SERVICE_TYPE_OPTIONS)[number]["value"];

export function getServiceTypeLabel(type?: string | null): string {
  switch (type) {
    case "grooming":
      return "Grooming";
    case "walking":
      return "Walking";
    case "sitting":
      return "Pet Sitting";
    case "fostering":
      return "Fostering / Boarding";
    case "other":
      return "Other";
    default:
      return "Service";
  }
}

export function isRoomEligibleServiceType(type?: string | null): boolean {
  return type === "fostering" || type === "sitting";
}

export function hasRoomEligibleServices(
  services: Array<{ service_type?: string | null; is_active?: boolean }>
): boolean {
  return services.some((s) => isRoomEligibleServiceType(s.service_type));
}

export type PetPricingFields = {
  price: number;
  price_dog?: number | null;
  price_cat?: number | null;
  price_other?: number | null;
};

export function resolvePriceForPetType(
  pricing: PetPricingFields,
  petType: string | undefined | null
): number {
  const lower = (petType ?? "Dog").trim().toLowerCase();
  if (lower === "dog" && pricing.price_dog != null && Number.isFinite(Number(pricing.price_dog))) {
    return Number(pricing.price_dog);
  }
  if (lower === "cat" && pricing.price_cat != null && Number.isFinite(Number(pricing.price_cat))) {
    return Number(pricing.price_cat);
  }
  if (
    lower !== "dog" &&
    lower !== "cat" &&
    pricing.price_other != null &&
    Number.isFinite(Number(pricing.price_other))
  ) {
    return Number(pricing.price_other);
  }
  return Number(pricing.price ?? 0);
}

/**
 * Calculate total stay days between check-in and check-out (YYYY-MM-DD).
 * Minimum 1 day (same-day drop-off/pick-up = 1 day).
 */
export function calculateStayDays(
  checkInDate: string,
  checkOutDate: string
): number {
  const [y1, m1, d1] = (checkInDate ?? "").split("-").map(Number);
  const [y2, m2, d2] = (checkOutDate ?? "").split("-").map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 1;
  const startMs = Date.UTC(y1, m1 - 1, d1);
  const endMs = Date.UTC(y2, m2 - 1, d2);
  if (endMs <= startMs) return 1;
  return Math.max(1, Math.round((endMs - startMs) / (24 * 60 * 60 * 1000)));
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function calculateFosteringTotal(params: {
  servicePricing: PetPricingFields;
  roomPricing?: {
    price_per_day: number;
    price_dog?: number | null;
    price_cat?: number | null;
    price_other?: number | null;
  } | null;
  petType: string;
  checkInDate: string;
  checkOutDate: string;
}): { days: number; dailyRate: number; total: number } {
  const days = calculateStayDays(params.checkInDate, params.checkOutDate);
  let dailyRate = resolvePriceForPetType(params.servicePricing, params.petType);

  if (params.roomPricing) {
    const roomRate = resolvePriceForPetType(
      {
        price: params.roomPricing.price_per_day,
        price_dog: params.roomPricing.price_dog,
        price_cat: params.roomPricing.price_cat,
        price_other: params.roomPricing.price_other,
      },
      params.petType
    );
    if (roomRate > 0) {
      dailyRate = roomRate;
    }
  }

  return {
    days,
    dailyRate,
    total: Math.round(dailyRate * days * 100) / 100,
  };
}

export function formatRoomCellCode(prefix: string, cellNumber: number): string {
  const clean = (prefix || "R").trim().toUpperCase().replace(/[^A-Z0-9]/g, "") || "R";
  return `${clean}-${cellNumber}`;
}

export function formatRoomBadge(acType: string, roomTier: string): string {
  const ac = acType === "ac" ? "AC" : "Non-AC";
  const tier = roomTier === "premium" ? "Premium" : "Economy";
  return `${ac} • ${tier}`;
}

export function sanitizeExternalUrl(raw: string | undefined | null): string {
  const value = (raw ?? "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(value)) {
    return `https://${value}`;
  }
  return "";
}

export function buildGoogleMapsLink(
  mapUrl?: string | null,
  mapAddress?: string | null
): string {
  const safeUrl = sanitizeExternalUrl(mapUrl);
  if (safeUrl) return safeUrl;
  const addr = (mapAddress ?? "").trim();
  if (!addr) return "";
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
}

export function formatDurationLabel(openTime: string, closeTime: string): string {
  const [oh, om] = openTime.split(":").map(Number);
  const [ch, cm] = closeTime.split(":").map(Number);
  if (
    Number.isNaN(oh) ||
    Number.isNaN(om) ||
    Number.isNaN(ch) ||
    Number.isNaN(cm)
  ) {
    return "";
  }
  const diff = ch * 60 + cm - (oh * 60 + om);
  if (diff <= 0) return "";
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  if (mins === 0) return `${hrs}h`;
  if (hrs === 0) return `${mins}m`;
  return `${hrs}h ${mins}m`;
}
