import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { SetupNotice } from "@/components/setup-notice";
import type { Business } from "@/types/database";
import { AdminConsole, type AdminShopRow } from "./admin-console";

export const dynamic = "force-dynamic";

type AdminListRpcRow = Business & {
  bookings_this_month: number;
  customers_count: number;
  services_count: number;
};

export default async function AdminPage() {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin");
  }

  const { data: isAllowed } = await supabase.rpc("admin_check_access");

  if (isAllowed !== true) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 p-8 text-center shadow-xs">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-stone-900">
            403 — Forbidden
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            This admin panel is restricted to the Paw&amp;Book team.
          </p>
          <Link
            href="/dashboard"
            className="mt-6 inline-block px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const { data: rows, error } = await supabase.rpc("admin_list_businesses");

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 p-6 text-center">
          <h1 className="text-lg font-bold text-stone-900">
            Could not load admin data
          </h1>
          <p className="mt-2 text-sm text-rose-700">{error.message}</p>
        </div>
      </div>
    );
  }

  const shops: AdminShopRow[] = ((rows ?? []) as AdminListRpcRow[]).map(
    (r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      currency: r.currency,
      owner_email: r.owner_email,
      notification_email: r.notification_email,
      trial_started_at: r.trial_started_at,
      trial_ends_at: r.trial_ends_at,
      subscription_status: r.subscription_status,
      paddle_customer_id: r.paddle_customer_id,
      max_bookings_per_month: r.max_bookings_per_month,
      max_services: r.max_services,
      max_customers: r.max_customers,
      telegram_chat_id: r.telegram_chat_id ?? null,
      telegram_username: r.telegram_username ?? null,
      telegram_connected_at: r.telegram_connected_at ?? null,
      last_telegram_notification_at: r.last_telegram_notification_at ?? null,
      created_at: r.created_at,
      bookingsThisMonth: r.bookings_this_month ?? 0,
      customersCount: r.customers_count ?? 0,
      servicesCount: r.services_count ?? 0,
    })
  );

  return <AdminConsole adminEmail={user.email ?? ""} shops={shops} />;
}
