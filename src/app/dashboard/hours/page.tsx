import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { evaluateBusinessAccess } from "@/lib/subscription";
import { sanitizeBotUsername } from "@/lib/telegram";
import type { Business, WorkingHour } from "@/types/database";
import { HoursAndSettingsForm } from "./hours-form";
import { TelegramSettingsCard } from "./telegram-card";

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

  const isReadOnly = evaluateBusinessAccess(business).isReadOnly;
  const botUsername = sanitizeBotUsername(
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">
          Working Hours &amp; Settings
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Set when your shop is open, pick your currency, connect Telegram
          alerts, and choose which email receives new-booking notifications.
        </p>
      </div>

      <TelegramSettingsCard
        business={business}
        botUsername={botUsername}
        isReadOnly={isReadOnly}
      />

      <HoursAndSettingsForm
        business={business}
        hours={hours ?? []}
        isReadOnly={isReadOnly}
      />
    </div>
  );
}
