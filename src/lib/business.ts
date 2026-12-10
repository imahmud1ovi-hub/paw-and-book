import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Business } from "@/types/database";
import { slugifyBusinessName } from "@/lib/format";

/**
 * Ensures the logged-in user has a `businesses` profile and 7 default `working_hours` rows.
 * Safe to call multiple times (idempotent).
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

  // Try the clean slug first; fall back to slug + short suffix if already taken
  let created: Business | null = null;

  for (const candidateSlug of [baseSlug, `${baseSlug}-${suffix}`]) {
    const { data, error } = await supabase
      .from("businesses")
      .insert({
        id: user.id,
        name: rawName,
        slug: candidateSlug,
        currency: "USD",
      })
      .select("*")
      .single<Business>();

    if (!error && data) {
      created = data;
      break;
    }

    // If a race condition already inserted the business, fetch it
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

  // Create default working hours for all 7 days (Sunday=0 .. Saturday=6)
  // Default: 9:00 AM - 6:00 PM open Sat-Thu, Friday closed (easy to change anytime)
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
