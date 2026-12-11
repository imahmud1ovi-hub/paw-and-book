import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { SetupNotice } from "@/components/setup-notice";
import type { AdminClientRow } from "@/lib/directory-privacy";
import type { AdminAuditLogRow } from "../providers/providers-console";
import { ClientsConsole } from "./clients-console";

export const dynamic = "force-dynamic";

export default async function AdminClientsPage() {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin/clients");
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
            The Admin Clients page is restricted to the Paw&amp;Book team. Other
            providers can never view client data outside their own shop.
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

  const [clientsRes, logsRes] = await Promise.all([
    supabase.rpc("admin_list_clients"),
    supabase.rpc("admin_list_audit_logs", { p_limit: 30 }),
  ]);

  if (clientsRes.error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 p-6 text-center">
          <h1 className="text-lg font-bold text-stone-900">
            Could not load clients
          </h1>
          <p className="mt-2 text-sm text-rose-700">
            {clientsRes.error.message}
          </p>
        </div>
      </div>
    );
  }

  return (
    <ClientsConsole
      adminEmail={user.email ?? ""}
      clients={(clientsRes.data ?? []) as AdminClientRow[]}
      auditLogs={(logsRes.data ?? []) as AdminAuditLogRow[]}
    />
  );
}
