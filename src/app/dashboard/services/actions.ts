"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkBusinessWriteAccess } from "@/lib/business";
import { isSupportedCurrency } from "@/lib/format";
import type { PricingUnit, ServiceType } from "@/types/database";

export type ServiceActionState = {
  error?: string;
  success?: string;
};

const VALID_SERVICE_TYPES = new Set<ServiceType>([
  "grooming",
  "walking",
  "sitting",
  "fostering",
  "other",
]);

function parseOptionalPrice(raw: FormDataEntryValue | null): {
  value: number | null;
  invalid: boolean;
} {
  const str = String(raw ?? "").trim();
  if (!str) return { value: null, invalid: false };
  const n = Number(str);
  if (!Number.isFinite(n) || n < 0) return { value: null, invalid: true };
  return { value: Math.round(n * 100) / 100, invalid: false };
}

function parseServiceFields(formData: FormData): {
  error?: string;
  payload?: {
    name: string;
    service_type: ServiceType;
    service_note: string;
    pricing_unit: PricingUnit;
    price: number;
    price_dog: number | null;
    price_cat: number | null;
    price_other: number | null;
    duration_minutes: number;
  };
} {
  const name = String(formData.get("name") ?? "").trim();
  const rawType = String(formData.get("serviceType") ?? "grooming").trim();
  const serviceType: ServiceType = VALID_SERVICE_TYPES.has(
    rawType as ServiceType
  )
    ? (rawType as ServiceType)
    : "grooming";
  const serviceNote = String(formData.get("serviceNote") ?? "").trim();
  const rawPricingUnit = String(formData.get("pricingUnit") ?? "").trim();

  // Fostering is always per-day; Sitting can be per_day or per_session; others per_session
  const pricingUnit: PricingUnit =
    serviceType === "fostering"
      ? "per_day"
      : serviceType === "sitting" && rawPricingUnit === "per_day"
        ? "per_day"
        : "per_session";

  const price = Number(formData.get("price"));
  const durationMinutes =
    pricingUnit === "per_day"
      ? 60
      : Number(formData.get("durationMinutes") ?? 60);

  if (!name) {
    return { error: "Please enter a service name." };
  }
  if (serviceType === "other" && !serviceNote) {
    return {
      error:
        "Please add a short note describing what type of service this is (for 'Other').",
    };
  }
  if (!Number.isFinite(price) || price < 0) {
    return { error: "Please enter a valid base price (0 or higher)." };
  }
  if (
    pricingUnit === "per_session" &&
    (!Number.isInteger(durationMinutes) ||
      durationMinutes < 15 ||
      durationMinutes > 480)
  ) {
    return { error: "Duration must be between 15 and 480 minutes." };
  }

  const dogPrice = parseOptionalPrice(formData.get("priceDog"));
  const catPrice = parseOptionalPrice(formData.get("priceCat"));
  const otherPrice = parseOptionalPrice(formData.get("priceOther"));

  if (dogPrice.invalid || catPrice.invalid || otherPrice.invalid) {
    return {
      error: "Custom pet prices (Dog, Cat, Other) must be 0 or higher.",
    };
  }

  return {
    payload: {
      name,
      service_type: serviceType,
      service_note: serviceNote,
      pricing_unit: pricingUnit,
      price: Math.round(price * 100) / 100,
      price_dog: dogPrice.value,
      price_cat: catPrice.value,
      price_other: otherPrice.value,
      duration_minutes: durationMinutes,
    },
  };
}

export async function createServiceAction(
  _prevState: ServiceActionState,
  formData: FormData
): Promise<ServiceActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in again." };
  }

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed || !access.business) {
    return { error: access.error ?? "Account is read-only." };
  }

  const maxServices = access.business.max_services ?? 50;
  const { count } = await supabase
    .from("services")
    .select("id", { count: "exact", head: true })
    .eq("business_id", user.id);

  if ((count ?? 0) >= maxServices) {
    return {
      error: `You've reached your limit of ${maxServices} services — contact Paw&Book to increase your limit.`,
    };
  }

  const parsed = parseServiceFields(formData);
  if (parsed.error || !parsed.payload) {
    return { error: parsed.error ?? "Invalid service details." };
  }

  const { error } = await supabase.from("services").insert({
    business_id: user.id,
    ...parsed.payload,
    is_active: true,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/services");
  revalidatePath("/dashboard/rooms");
  revalidatePath(`/book/${access.business.slug}`);
  return {
    success:
      parsed.payload.service_type === "fostering" ||
      parsed.payload.service_type === "sitting"
        ? `Added "${parsed.payload.name}"! Fostering/Sitting Rooms tab is now unlocked.`
        : `Added "${parsed.payload.name}".`,
  };
}

export async function updateServiceAction(
  _prevState: ServiceActionState,
  formData: FormData
): Promise<ServiceActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in again." };
  }

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed || !access.business) {
    return { error: access.error ?? "Account is read-only." };
  }

  const id = String(formData.get("id") ?? "");
  if (!id) {
    return { error: "Service ID is missing." };
  }

  const parsed = parseServiceFields(formData);
  if (parsed.error || !parsed.payload) {
    return { error: parsed.error ?? "Invalid service details." };
  }

  const { error } = await supabase
    .from("services")
    .update(parsed.payload)
    .eq("id", id)
    .eq("business_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/services");
  revalidatePath("/dashboard/rooms");
  revalidatePath(`/book/${access.business.slug}`);
  return { success: `Updated "${parsed.payload.name}".` };
}

export async function toggleServiceActiveAction(
  id: string,
  nextActive: boolean
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed || !access.business) return;

  await supabase
    .from("services")
    .update({ is_active: nextActive })
    .eq("id", id)
    .eq("business_id", user.id);

  revalidatePath("/dashboard/services");
  revalidatePath(`/book/${access.business.slug}`);
}

export async function deleteServiceAction(
  id: string
): Promise<ServiceActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in again." };
  }

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed || !access.business) {
    return { error: access.error ?? "Account is read-only." };
  }

  const { error } = await supabase
    .from("services")
    .delete()
    .eq("id", id)
    .eq("business_id", user.id);

  if (error) {
    if (error.code === "23503") {
      await supabase
        .from("services")
        .update({ is_active: false })
        .eq("id", id)
        .eq("business_id", user.id);
      revalidatePath("/dashboard/services");
      revalidatePath(`/book/${access.business.slug}`);
      return {
        success:
          "This service already has bookings, so it was hidden from your booking page instead of deleted.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/services");
  revalidatePath("/dashboard/rooms");
  revalidatePath(`/book/${access.business.slug}`);
  return { success: "Service deleted." };
}

export async function updateCurrencyAction(
  nextCurrency: string
): Promise<ServiceActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in again." };
  }

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed || !access.business) {
    return { error: access.error ?? "Account is read-only." };
  }

  const code = nextCurrency.trim().toUpperCase();
  if (!isSupportedCurrency(code)) {
    return { error: "Unsupported currency." };
  }

  const { error } = await supabase
    .from("businesses")
    .update({ currency: code })
    .eq("id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/services");
  revalidatePath("/dashboard/rooms");
  revalidatePath("/dashboard/hours");
  revalidatePath(`/book/${access.business.slug}`);
  return { success: `Shop currency updated to ${code}.` };
}
