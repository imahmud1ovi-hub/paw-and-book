"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkBusinessWriteAccess } from "@/lib/business";
import {
  isSupportedCurrency,
  isValidEmail,
  isValidInternationalPhone,
} from "@/lib/format";
import { sanitizeExternalUrl } from "@/lib/fostering";
import type { SocialLinks } from "@/types/database";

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
  revalidatePath(`/book/${access.business.slug}`);
  return { success: "Individual daily opening & closing hours saved!" };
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
  const ownerName = String(formData.get("ownerName") ?? "").trim();
  const country = String(formData.get("country") ?? "").trim();
  const regionCity = String(formData.get("regionCity") ?? "").trim();
  const area = String(formData.get("area") ?? "").trim();
  const publicListingOptIn = formData.get("publicListingOptIn") === "on";
  const publishPhoneOptIn = formData.get("publishPhoneOptIn") === "on";
  const currency = String(formData.get("currency") ?? "USD")
    .trim()
    .toUpperCase();
  const rawNotificationEmail = String(
    formData.get("notificationEmail") ?? ""
  ).trim();
  const shopPhone = String(formData.get("shopPhone") ?? "").trim();
  const mapAddress = String(formData.get("mapAddress") ?? "").trim();
  const rawMapUrl = String(formData.get("mapUrl") ?? "").trim();

  if (!name) {
    return { error: "Shop name cannot be empty." };
  }

  if (shopPhone && !isValidInternationalPhone(shopPhone)) {
    return {
      error:
        "Public shop phone must be in international format (e.g. +880 1712 345678 or +351 912 345 678).",
    };
  }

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

  const mapUrl = sanitizeExternalUrl(rawMapUrl);
  if (rawMapUrl && !mapUrl) {
    return {
      error: "Please enter a valid Google Maps URL starting with https://.",
    };
  }

  const socialLinks: SocialLinks = {};
  const socialFields = [
    ["facebook", "socialFacebook"],
    ["instagram", "socialInstagram"],
    ["tiktok", "socialTiktok"],
    ["youtube", "socialYoutube"],
    ["website", "socialWebsite"],
  ] as const;

  for (const [key, fieldName] of socialFields) {
    const raw = String(formData.get(fieldName) ?? "").trim();
    if (raw) {
      const clean = sanitizeExternalUrl(raw);
      if (!clean) {
        return {
          error: `Please enter a valid ${key} link (e.g. https://${key}.com/yourshop).`,
        };
      }
      socialLinks[key] = clean;
    }
  }

  const safeCurrency = isSupportedCurrency(currency) ? currency : "USD";

  const { error } = await supabase
    .from("businesses")
    .update({
      name,
      owner_name: ownerName,
      country,
      region_city: regionCity,
      area,
      public_listing_opt_in: publicListingOptIn,
      publish_phone_opt_in: publishPhoneOptIn,
      currency: safeCurrency,
      notification_email: finalNotificationEmail,
      shop_phone: shopPhone,
      map_address: mapAddress,
      map_url: mapUrl,
      social_links: socialLinks,
    })
    .eq("id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/hours");
  revalidatePath("/dashboard/services");
  revalidatePath("/providers");
  revalidatePath("/admin");
  revalidatePath("/admin/providers");
  revalidatePath(`/book/${access.business.slug}`);
  return {
    success: `Shop profile saved! Currency: ${safeCurrency} • Alerts: ${finalNotificationEmail}.`,
  };
}

export async function saveShopLogoAction(
  logoUrl: string
): Promise<HoursActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: "Please log in again." };

  const access = await checkBusinessWriteAccess(supabase, user.id);
  if (!access.allowed || !access.business) {
    return { error: access.error ?? "Account is read-only." };
  }

  const cleanUrl = logoUrl.trim();
  const { error } = await supabase
    .from("businesses")
    .update({ logo_url: cleanUrl })
    .eq("id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/hours");
  revalidatePath(`/book/${access.business.slug}`);
  return {
    success: cleanUrl
      ? "Shop logo updated! Clients will see it neatly next to your shop name."
      : "Shop logo removed.",
  };
}
