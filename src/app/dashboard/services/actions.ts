"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkBusinessWriteAccess } from "@/lib/business";
import { isSupportedCurrency } from "@/lib/format";

export type ServiceActionState = {
  error?: string;
  success?: string;
};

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

  const name = String(formData.get("name") ?? "").trim();
  const price = Number(formData.get("price"));
  const durationMinutes = Number(formData.get("durationMinutes"));

  if (!name) {
    return { error: "Please enter a service name." };
  }
  if (!Number.isFinite(price) || price < 0) {
    return { error: "Please enter a valid price (0 or higher)." };
  }
  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes < 15 ||
    durationMinutes > 480
  ) {
    return { error: "Duration must be between 15 and 480 minutes." };
  }

  const { error } = await supabase.from("services").insert({
    business_id: user.id,
    name,
    price,
    duration_minutes: durationMinutes,
    is_active: true,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard/services");
  return { success: `Added "${name}".` };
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
  if (!access.allowed) {
    return { error: access.error ?? "Account is read-only." };
  }

  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const price = Number(formData.get("price"));
  const durationMinutes = Number(formData.get("durationMinutes"));

  if (!id || !name) {
    return { error: "Service name is required." };
  }
  if (!Number.isFinite(price) || price < 0) {
    return { error: "Please enter a valid price." };
  }
  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes < 15 ||
    durationMinutes > 480
  ) {
    return { error: "Duration must be between 15 and 480 minutes." };
  }

  const { error } = await supabase
    .from("services")
    .update({
      name,
      price,
      duration_minutes: durationMinutes,
    })
    .eq("id", id)
    .eq("business_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard/services");
  return { success: `Updated "${name}".` };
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
  if (!access.allowed) return;

  await supabase
    .from("services")
    .update({ is_active: nextActive })
    .eq("id", id)
    .eq("business_id", user.id);

  revalidatePath("/dashboard/services");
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
  if (!access.allowed) {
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
      return {
        success:
          "This service already has bookings, so it was hidden from your booking page instead of deleted.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/dashboard/services");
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
  revalidatePath("/dashboard/hours");
  revalidatePath(`/book/${access.business.slug}`);
  return { success: `Shop currency updated to ${code}.` };
}
