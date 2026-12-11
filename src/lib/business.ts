import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Business } from "@/types/database";
import { slugifyBusinessName } from "@/lib/format";
import {
  DEFAULT_MONTHLY_BOOKING_LIMIT,
  TRIAL_DURATION_DAYS,
  evaluateBusinessAccess,
} from "@/lib/subscription";

/**
 * Ensures the logged-in user has a `businesses` profile (with 50-day free trial,
 * owner_email, default notification_email, and 500/mo limit) plus 7 default
 * `working_hours` rows. Safe to call multiple times (idempotent).
 */
export async function ensureBusinessProfile(
  supabase: SupabaseClient,
  user: User,
  preferredName?: string
): Promise<Business | null> {
  const { data: existing } = await supabase
    .from("businesses")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<Business>();

  if (existing) {
    // Backfill owner_email / notification_email for pre-v1.1 shops if blank
    const userEmail = (user.email ?? "").trim();
    if (userEmail && (!existing.owner_email || !existing.notification_email)) {
      const updates: Partial<Business> = {};
      if (!existing.owner_email) updates.owner_email = userEmail;
      if (!existing.notification_email) updates.notification_email = userEmail;
      const { data: updated } = await supabase
        .from("businesses")
        .update(updates)
        .eq("id", user.id)
        .select("*")
        .maybeSingle<Business>();
      return updated ?? { ...existing, ...updates };
    }
    return existing;
  }

  const rawName =
    preferredName?.trim() ||
    (typeof user.user_metadata?.business_name === "string"
      ? user.user_metadata.business_name.trim()
      : "") ||
    "My Pet Shop";

  const baseSlug = slugifyBusinessName(rawName);
  const suffix = user.id.slice(0, 6);
  const now = new Date();
  const trialEnds = new Date(
    now.getTime() + TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000
  );
  const userEmail = (user.email ?? "").trim();

  let created: Business | null = null;

  const meta = user.user_metadata ?? {};
  const ownerName =
    typeof meta.owner_name === "string" ? meta.owner_name.trim() : "";
  const shopPhone =
    typeof meta.shop_phone === "string" ? meta.shop_phone.trim() : "";
  const country = typeof meta.country === "string" ? meta.country.trim() : "";
  const regionCity =
    typeof meta.region_city === "string" ? meta.region_city.trim() : "";
  const area = typeof meta.area === "string" ? meta.area.trim() : "";
  const publicListingOptIn = meta.public_listing_opt_in === true;

  for (const candidateSlug of [baseSlug, `${baseSlug}-${suffix}`]) {
    const { data, error } = await supabase
      .from("businesses")
      .insert({
        id: user.id,
        name: rawName,
        slug: candidateSlug,
        currency: "USD",
        owner_name: ownerName,
        shop_phone: shopPhone,
        owner_email: userEmail,
        notification_email: userEmail,
        country,
        region_city: regionCity,
        area,
        public_listing_opt_in: publicListingOptIn,
        publish_phone_opt_in: false,
        provider_consent_accepted_at: now.toISOString(),
        trial_started_at: now.toISOString(),
        trial_ends_at: trialEnds.toISOString(),
        subscription_status: "trial",
        max_bookings_per_month: DEFAULT_MONTHLY_BOOKING_LIMIT,
        max_services: 50,
        max_customers: 1000,
      })
      .select("*")
      .single<Business>();

    if (!error && data) {
      created = data;
      break;
    }

    if (error?.code === "23505" && error.message.includes("businesses_pkey")) {
      const { data: fetched } = await supabase
        .from("businesses")
        .select("*")
        .eq("id", user.id)
        .maybeSingle<Business>();
      created = fetched;
      break;
    }
  }

  if (!created) {
    return null;
  }

  const defaultHours = Array.from({ length: 7 }, (_, day) => ({
    business_id: created.id,
    day_of_week: day,
    is_open: day !== 5,
    open_time: "09:00",
    close_time: "18:00",
  }));

  await supabase
    .from("working_hours")
    .upsert(defaultHours, { onConflict: "business_id,day_of_week" });

  return created;
}

/**
 * Server-side guard for dashboard mutations: blocks writes if trial expired or shop suspended.
 */
export async function checkBusinessWriteAccess(
  supabase: SupabaseClient,
  userId: string
): Promise<{ allowed: boolean; business: Business | null; error?: string }> {
  const { data: business } = await supabase
    .from("businesses")
    .select("*")
    .eq("id", userId)
    .maybeSingle<Business>();

  if (!business) {
    return { allowed: false, business: null, error: "Business profile not found." };
  }

  const access = evaluateBusinessAccess(business);
  if (access.isReadOnly) {
    return {
      allowed: false,
      business,
      error:
        access.effectiveStatus === "suspended"
          ? "Your shop is currently suspended (read-only). Contact Paw&Book support."
          : "Your 50-day free trial has ended (read-only mode). Subscribe on /billing to make changes.",
    };
  }

  return { allowed: true, business };
}
