import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { Customer } from "@/types/database";
import { CustomersManager } from "./customers-manager";

export default async function CustomersPage() {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: customers } = await supabase
    .from("customers")
    .select("*")
    .eq("business_id", user.id)
    .order("created_at", { ascending: false })
    .returns<Customer[]>();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">
          Customers &amp; Pet Records
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Keep track of owner names, pet names, vaccines, allergies, and special care
          notes.
        </p>
      </div>

      <CustomersManager customers={customers ?? []} />
    </div>
  );
}
