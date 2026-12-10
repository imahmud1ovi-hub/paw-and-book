import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { Business, WorkingHour } from "@/types/database";
import { HoursAndSettingsForm } from "./hours-form";

export default async function WorkingHoursPage() {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [{ data: business }, { data: hours }] = await Promise.all([
    supabase
      .from("businesses")
      .select("*")
      .eq("id", user.id)
      .single<Business>(),
    supabase
      .from("working_hours")
      .select("*")
      .eq("business_id", user.id)
      .order("day_of_week", { ascending: true })
      .returns<WorkingHour[]>(),
  ]);

  if (!business) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Working Hours</h1>
        <p className="mt-1 text-sm text-stone-600">
          Set when your shop is open so customers can book available times.
        </p>
      </div>

      <HoursAndSettingsForm business={business} hours={hours ?? []} />
    </div>
  );
}
