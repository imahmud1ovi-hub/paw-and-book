import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { SetupNotice } from "@/components/setup-notice";
import {
  ProvidersConsole,
  type AdminAuditLogRow,
  type AdminProviderRow,
} from "./providers-console";

export const dynamic = "force-dynamic";

export default async function AdminProvidersPage() {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin/providers");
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
            The Admin Providers directory is restricted to the Paw&amp;Book team.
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

  const [providersRes, logsRes] = await Promise.all([
    supabase.rpc("admin_list_providers"),
    supabase.rpc("admin_list_audit_logs", { p_limit: 30 }),
  ]);

  if (providersRes.error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 p-6 text-center">
          <h1 className="text-lg font-bold text-stone-900">
            Could not load providers
          </h1>
          <p className="mt-2 text-sm text-rose-700">
            {providersRes.error.message}
          </p>
        </div>
      </div>
    );
  }

  return (
    <ProvidersConsole
      adminEmail={user.email ?? ""}
      providers={(providersRes.data ?? []) as AdminProviderRow[]}
      auditLogs={(logsRes.data ?? []) as AdminAuditLogRow[]}
    />
  );
}
