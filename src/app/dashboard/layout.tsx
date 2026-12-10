import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { ensureBusinessProfile } from "@/lib/business";
import { SetupNotice } from "@/components/setup-notice";
import { DashboardNav } from "@/components/dashboard-nav";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const business = await ensureBusinessProfile(supabase, user);

  if (!business) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 p-6 text-center">
          <h1 className="text-lg font-bold text-stone-900">
            Could not load your business profile
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            Make sure you ran{" "}
            <code className="bg-stone-100 px-1.5 py-0.5 rounded text-xs">
              supabase/schema.sql
            </code>{" "}
            in your Supabase SQL Editor, then refresh this page.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <DashboardNav businessName={business.name} businessSlug={business.slug} />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
