"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkBusinessWriteAccess } from "@/lib/business";
import { isSupportedCurrency, isValidEmail } from "@/lib/format";

export type HoursActionState = {
  error?: string;
  success?: string;
};

export async function saveWorkingHoursAction(
  _prevState: HoursActionState,
  formData: FormData
): Promise<HoursActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in again." };
  }

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed || !access.business) {
    return { error: access.error ?? "Account is read-only." };
  }

  const rows = [];

  for (let day = 0; day <= 6; day++) {
    const isOpen = formData.get(`is_open_${day}`) === "on";
    const openTime = String(formData.get(`open_time_${day}`) ?? "09:00");
    const closeTime = String(formData.get(`close_time_${day}`) ?? "18:00");

    if (isOpen && closeTime <= openTime) {
      return {
        error: "Closing time must be later than opening time on every open day.",
      };
    }

    rows.push({
      business_id: user.id,
      day_of_week: day,
      is_open: isOpen,
      open_time: openTime,
      close_time: closeTime,
    });
  }

  const { error } = await supabase
    .from("working_hours")
    .upsert(rows, { onConflict: "business_id,day_of_week" });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard/hours");
  return { success: "Working hours saved!" };
}

export async function updateShopSettingsAction(
  _prevState: HoursActionState,
  formData: FormData
): Promise<HoursActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Please log in again." };
  }

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed || !access.business) {
    return { error: access.error ?? "Account is read-only." };
  }

  const name = String(formData.get("name") ?? "").trim();
  const currency = String(formData.get("currency") ?? "USD")
    .trim()
    .toUpperCase();
  const rawNotificationEmail = String(
    formData.get("notificationEmail") ?? ""
  ).trim();

  if (!name) {
    return { error: "Shop name cannot be empty." };
  }

  // Blank falls back to signup email; non-blank must be a valid email address
  let finalNotificationEmail = (user.email ?? "").trim();
  if (rawNotificationEmail) {
    if (!isValidEmail(rawNotificationEmail)) {
      return {
        error:
          "Please enter a valid notification email (e.g. bookings@yourshop.com or your Outlook/Gmail).",
      };
    }
    finalNotificationEmail = rawNotificationEmail;
  }

  const safeCurrency = isSupportedCurrency(currency) ? currency : "USD";

  const { error } = await supabase
    .from("businesses")
    .update({
      name,
      currency: safeCurrency,
      notification_email: finalNotificationEmail,
    })
    .eq("id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/hours");
  revalidatePath("/dashboard/services");
  revalidatePath(`/book/${access.business.slug}`);
  return {
    success: `Shop settings updated! Currency: ${safeCurrency} • New-booking emails: ${finalNotificationEmail}.`,
  };
}
