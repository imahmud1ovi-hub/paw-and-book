import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./env";
export { getAdminEmails, isAdminEmail } from "@/lib/admin-auth";

/**
 * Server-only Supabase Admin client using SUPABASE_SERVICE_ROLE_KEY.
 * ONLY used inside /admin server routes & actions after verifying isAdminEmail().
 */
export function createAdminClient() {
  const env = getSupabaseEnv();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!env || !serviceRoleKey) {
    return null;
  }

  return createSupabaseClient(env.url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
