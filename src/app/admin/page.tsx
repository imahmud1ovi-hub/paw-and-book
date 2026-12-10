import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, isAdminEmail } from "@/lib/supabase/admin";
import { getMonthPrefix } from "@/lib/format";
import { SetupNotice } from "@/components/setup-notice";
import type { Business } from "@/types/database";
import { AdminConsole, type AdminShopRow } from "./admin-console";

export const dynamic = "force-dynamic";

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

  if (!isAdminEmail(user.email)) {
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

  const adminClient = createAdminClient();
  if (!adminClient) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white rounded-2xl border border-amber-200 p-6 sm:p-8 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-amber-800 font-bold text-lg">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            Add SUPABASE_SERVICE_ROLE_KEY for Admin Panel
          </div>
          <p className="text-sm text-stone-600">
            You are signed in as an admin (<strong>{user.email}</strong>), but{" "}
            <code className="bg-stone-100 px-1.5 py-0.5 rounded text-xs">
              SUPABASE_SERVICE_ROLE_KEY
            </code>{" "}
            is not set in your server environment variables yet.
          </p>
          <p className="text-xs text-stone-500">
            Add your Supabase Secret / Service Role key as{" "}
            <code>SUPABASE_SERVICE_ROLE_KEY</code> in{" "}
            <code>.env.local</code> and Vercel Environment Variables (never
            prefix it with <code>NEXT_PUBLIC_</code>).
          </p>
        </div>
      </div>
    );
  }

  const monthStart = `${getMonthPrefix()}-01`;

  const [businessesRes, bookingsRes, customersRes, servicesRes] =
    await Promise.all([
      adminClient
        .from("businesses")
        .select("*")
        .order("created_at", { ascending: false })
        .returns<Business[]>(),
      adminClient
        .from("bookings")
        .select("business_id, booking_date, status")
        .neq("status", "cancelled")
        .gte("booking_date", monthStart),
      adminClient.from("customers").select("business_id"),
      adminClient.from("services").select("business_id"),
    ]);

  const bookingsByShop = new Map<string, number>();
  for (const b of bookingsRes.data ?? []) {
    bookingsByShop.set(
      b.business_id,
      (bookingsByShop.get(b.business_id) ?? 0) + 1
    );
  }

  const customersByShop = new Map<string, number>();
  for (const c of customersRes.data ?? []) {
    customersByShop.set(
      c.business_id,
      (customersByShop.get(c.business_id) ?? 0) + 1
    );
  }

  const servicesByShop = new Map<string, number>();
  for (const s of servicesRes.data ?? []) {
    servicesByShop.set(
      s.business_id,
      (servicesByShop.get(s.business_id) ?? 0) + 1
    );
  }

  const shops: AdminShopRow[] = (businessesRes.data ?? []).map((b) => ({
    ...b,
    bookingsThisMonth: bookingsByShop.get(b.id) ?? 0,
    customersCount: customersByShop.get(b.id) ?? 0,
    servicesCount: servicesByShop.get(b.id) ?? 0,
  }));

  return <AdminConsole adminEmail={user.email ?? ""} shops={shops} />;
}
