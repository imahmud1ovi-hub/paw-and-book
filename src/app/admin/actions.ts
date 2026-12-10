"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, isAdminEmail } from "@/lib/supabase/admin";
import type { SubscriptionStatus } from "@/types/database";

export type AdminActionResult = {
  error?: string;
  success?: string;
};

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return {
      ok: false as const,
      error: "403 Forbidden: Paw&Book team access required.",
    };
  }

  const adminClient = createAdminClient();
  if (!adminClient) {
    return {
      ok: false as const,
      error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server.",
    };
  }

  return { ok: true as const, adminClient, adminEmail: user.email! };
}

export async function adminExtendTrialAction(
  businessId: string,
  extraDays: 7 | 14 | 30
): Promise<AdminActionResult> {
  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };

  const { data: business, error: fetchErr } = await guard.adminClient
    .from("businesses")
    .select("name, trial_ends_at, subscription_status")
    .eq("id", businessId)
    .single();

  if (fetchErr || !business) {
    return { error: "Shop not found." };
  }

  const nowMs = Date.now();
  const currentEndMs = Date.parse(business.trial_ends_at || "");
  const baseMs =
    Number.isFinite(currentEndMs) && currentEndMs > nowMs
      ? currentEndMs
      : nowMs;
  const newEndIso = new Date(
    baseMs + extraDays * 24 * 60 * 60 * 1000
  ).toISOString();

  // If expired/past_due/suspended, move back to trial so the shop unlocks right away
  const nextStatus: SubscriptionStatus =
    business.subscription_status === "active" ? "active" : "trial";

  const { error } = await guard.adminClient
    .from("businesses")
    .update({
      trial_ends_at: newEndIso,
      subscription_status: nextStatus,
    })
    .eq("id", businessId);

  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/dashboard");
  return {
    success: `Extended trial for "${business.name}" by +${extraDays} days.`,
  };
}

export async function adminSetStatusAction(
  businessId: string,
  status: SubscriptionStatus
): Promise<AdminActionResult> {
  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };

  const allowed: SubscriptionStatus[] = [
    "trial",
    "active",
    "past_due",
    "expired",
    "suspended",
  ];
  if (!allowed.includes(status)) {
    return { error: "Invalid subscription status." };
  }

  const { data: updated, error } = await guard.adminClient
    .from("businesses")
    .update({ subscription_status: status })
    .eq("id", businessId)
    .select("name")
    .single();

  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/dashboard");
  return {
    success: `Updated "${updated?.name ?? "shop"}" status to ${status}.`,
  };
}

export async function adminUpdateLimitsAction(
  businessId: string,
  limits: {
    maxBookingsPerMonth: number;
    maxServices: number;
    maxCustomers: number;
  }
): Promise<AdminActionResult> {
  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };

  const { maxBookingsPerMonth, maxServices, maxCustomers } = limits;
  if (
    !Number.isInteger(maxBookingsPerMonth) ||
    maxBookingsPerMonth < 1 ||
    !Number.isInteger(maxServices) ||
    maxServices < 1 ||
    !Number.isInteger(maxCustomers) ||
    maxCustomers < 1
  ) {
    return { error: "All limits must be whole numbers of 1 or higher." };
  }

  const { data: updated, error } = await guard.adminClient
    .from("businesses")
    .update({
      max_bookings_per_month: maxBookingsPerMonth,
      max_services: maxServices,
      max_customers: maxCustomers,
    })
    .eq("id", businessId)
    .select("name")
    .single();

  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/dashboard");
  return {
    success: `Updated limits for "${updated?.name ?? "shop"}" (${maxBookingsPerMonth} bookings/mo, ${maxServices} services, ${maxCustomers} customers).`,
  };
}

export async function adminDeleteShopAction(
  businessId: string
): Promise<AdminActionResult> {
  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };

  const { data: business } = await guard.adminClient
    .from("businesses")
    .select("name")
    .eq("id", businessId)
    .maybeSingle();

  const { error } = await guard.adminClient
    .from("businesses")
    .delete()
    .eq("id", businessId);

  if (error) return { error: error.message };

  revalidatePath("/admin");
  return {
    success: `Deleted shop "${business?.name ?? businessId}".`,
  };
}
