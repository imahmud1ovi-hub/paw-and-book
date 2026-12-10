import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { evaluateBusinessAccess } from "@/lib/subscription";
import type { Business, Service } from "@/types/database";
import { ServicesManager } from "./services-manager";

export default async function ServicesPage() {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [{ data: business }, { data: services }] = await Promise.all([
    supabase
      .from("businesses")
      .select("*")
      .eq("id", user.id)
      .single<Business>(),
    supabase
      .from("services")
      .select("*")
      .eq("business_id", user.id)
      .order("created_at", { ascending: true })
      .returns<Service[]>(),
  ]);

  const isReadOnly = business
    ? evaluateBusinessAccess(business).isReadOnly
    : false;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">
          Services &amp; Prices
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Add the grooming or pet sitting services customers can book online.
        </p>
      </div>

      <ServicesManager
        services={services ?? []}
        currency={business?.currency ?? "USD"}
        isReadOnly={isReadOnly}
      />
    </div>
  );
}
