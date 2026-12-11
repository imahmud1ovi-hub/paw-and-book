"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import {
  Copy,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Mail,
  MapPin,
  PawPrint,
  Phone,
  Share2,
  Trash2,
  Upload,
} from "lucide-react";
import { DAY_NAMES, type Business, type WorkingHour } from "@/types/database";
import { SUPPORTED_CURRENCIES, toTimeInputValue } from "@/lib/format";
import { getEffectiveNotificationEmail } from "@/lib/subscription";
import { buildGoogleMapsLink, formatDurationLabel } from "@/lib/fostering";
import { createClient } from "@/lib/supabase/client";
import {
  saveShopLogoAction,
  saveWorkingHoursAction,
  updateShopSettingsAction,
  type HoursActionState,
} from "./actions";

const initialState: HoursActionState = {};
const MAX_LOGO_MB = 5;

export function HoursAndSettingsForm({
  business,
  hours,
  isReadOnly,
}: {
  business: Business;
  hours: WorkingHour[];
  isReadOnly: boolean;
}) {
  const [hoursState, hoursFormAction, isSavingHours] = useActionState(
    saveWorkingHoursAction,
    initialState
  );
  const [shopState, shopFormAction, isSavingShop] = useActionState(
    updateShopSettingsAction,
    initialState
  );

  const [schedule, setSchedule] = useState<
    Record<number, { isOpen: boolean; openTime: string; closeTime: string }>
  >(() => {
    const byDay = new Map(hours.map((h) => [h.day_of_week, h]));
    const initial: Record<
      number,
      { isOpen: boolean; openTime: string; closeTime: string }
    > = {};
    for (let day = 0; day <= 6; day++) {
      const existing = byDay.get(day);
      initial[day] = {
        isOpen: existing?.is_open ?? day !== 5,
        openTime: toTimeInputValue(existing?.open_time ?? "09:00"),
        closeTime: toTimeInputValue(existing?.close_time ?? "18:00"),
      };
    }
    return initial;
  });

  const effectiveEmail = getEffectiveNotificationEmail(business);
  const existingSocials = business.social_links ?? {};

  const [shopName, setShopName] = useState(business.name);
  const [ownerName, setOwnerName] = useState(business.owner_name ?? "");
  const [country, setCountry] = useState(business.country ?? "");
  const [regionCity, setRegionCity] = useState(business.region_city ?? "");
  const [area, setArea] = useState(business.area ?? "");
  const [publicListingOptIn, setPublicListingOptIn] = useState(
    Boolean(business.public_listing_opt_in)
  );
  const [publishPhoneOptIn, setPublishPhoneOptIn] = useState(
    Boolean(business.publish_phone_opt_in)
  );
  const [currency, setCurrency] = useState(business.currency || "USD");
  const [notificationEmail, setNotificationEmail] = useState(effectiveEmail);
  const [shopPhone, setShopPhone] = useState(business.shop_phone ?? "");
  const [mapAddress, setMapAddress] = useState(business.map_address ?? "");
  const [mapUrl, setMapUrl] = useState(business.map_url ?? "");
  const [socialFacebook, setSocialFacebook] = useState(
    existingSocials.facebook ?? ""
  );
  const [socialInstagram, setSocialInstagram] = useState(
    existingSocials.instagram ?? ""
  );
  const [socialTiktok, setSocialTiktok] = useState(existingSocials.tiktok ?? "");
  const [socialYoutube, setSocialYoutube] = useState(
    existingSocials.youtube ?? ""
  );
  const [socialWebsite, setSocialWebsite] = useState(
    existingSocials.website ?? ""
  );

  const [logoUrl, setLogoUrl] = useState(business.logo_url ?? "");
  const [logoFeedback, setLogoFeedback] = useState<HoursActionState | null>(
    null
  );
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isLogoPending, startLogoTransition] = useTransition();
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setShopName(business.name);
    setOwnerName(business.owner_name ?? "");
    setCountry(business.country ?? "");
    setRegionCity(business.region_city ?? "");
    setArea(business.area ?? "");
    setPublicListingOptIn(Boolean(business.public_listing_opt_in));
    setPublishPhoneOptIn(Boolean(business.publish_phone_opt_in));
    setCurrency(business.currency || "USD");
    setNotificationEmail(getEffectiveNotificationEmail(business));
    setShopPhone(business.shop_phone ?? "");
    setMapAddress(business.map_address ?? "");
    setMapUrl(business.map_url ?? "");
    setLogoUrl(business.logo_url ?? "");
    const s = business.social_links ?? {};
    setSocialFacebook(s.facebook ?? "");
    setSocialInstagram(s.instagram ?? "");
    setSocialTiktok(s.tiktok ?? "");
    setSocialYoutube(s.youtube ?? "");
    setSocialWebsite(s.website ?? "");
  }, [business]);

  function applyDayHoursTo(targetDays: number[], sourceDay: number) {
    const source = schedule[sourceDay];
    if (!source) return;
    setSchedule((prev) => {
      const next = { ...prev };
      for (const day of targetDays) {
        if (next[day]?.isOpen) {
          next[day] = {
            ...next[day],
            openTime: source.openTime,
            closeTime: source.closeTime,
          };
        }
      }
      return next;
    });
  }

  async function handleLogoUpload(file: File | undefined) {
    if (!file || isReadOnly) return;
    setLogoFeedback(null);

    if (!file.type.startsWith("image/")) {
      setLogoFeedback({
        error: "Please choose an image file (PNG, JPG, or WebP).",
      });
      return;
    }
    if (file.size > MAX_LOGO_MB * 1024 * 1024) {
      setLogoFeedback({
        error: `Logo image is too large. Max size is ${MAX_LOGO_MB} MB.`,
      });
      return;
    }

    setIsUploadingLogo(true);
    try {
      const supabase = createClient();
      const rawExt = file.name
        .split(".")
        .pop()
        ?.toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      const ext = rawExt && rawExt.length <= 5 ? rawExt : "png";
      const path = `${business.id}/logo-${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("shop-media")
        .upload(path, file, {
          cacheControl: "3600",
          upsert: true,
          contentType: file.type,
        });

      if (uploadErr) {
        setLogoFeedback({ error: uploadErr.message });
        return;
      }

      const { data: publicData } = supabase.storage
        .from("shop-media")
        .getPublicUrl(path);

      const url = publicData.publicUrl;
      setLogoUrl(url);
      startLogoTransition(async () => {
        const res = await saveShopLogoAction(url);
        setLogoFeedback(res);
      });
    } catch (err) {
      setLogoFeedback({
        error: err instanceof Error ? err.message : "Logo upload failed.",
      });
    } finally {
      setIsUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  }

  function handleRemoveLogo() {
    if (isReadOnly) return;
    setLogoFeedback(null);
    setLogoUrl("");
    startLogoTransition(async () => {
      const res = await saveShopLogoAction("");
      setLogoFeedback(res);
    });
  }

  const previewMapLink = buildGoogleMapsLink(mapUrl, mapAddress);

  return (
    <div className="space-y-6">
      {/* Individual Weekly Working Hours */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-stone-900">
              Individual daily opening &amp; closing hours
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Customize a separate opening and closing time for every day of the
              week, or toggle off days you are closed.
            </p>
          </div>

          {!isReadOnly && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyDayHoursTo([1, 2, 3, 4, 5], 1)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-medium text-stone-700 cursor-pointer"
                title="Copy Monday's open & close time to Monday–Friday"
              >
                <Copy className="h-3 w-3" />
                Copy Mon → Mon–Fri
              </button>
              <button
                type="button"
                onClick={() => applyDayHoursTo([0, 1, 2, 3, 4, 5, 6], 1)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-medium text-stone-700 cursor-pointer"
                title="Copy Monday's open & close time to all open days"
              >
                <Copy className="h-3 w-3" />
                Apply Mon → All open
              </button>
            </div>
          )}
        </div>

        {hoursState.error && (
          <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-800">
            {hoursState.error}
          </div>
        )}
        {hoursState.success && (
          <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
            {hoursState.success}
          </div>
        )}

        <form action={hoursFormAction} className="mt-5 space-y-2.5">
          {DAY_NAMES.map((dayName, day) => {
            const row = schedule[day];
            const durationText = row.isOpen
              ? formatDurationLabel(row.openTime, row.closeTime)
              : "";

            return (
              <div
                key={day}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200/80 px-4 py-3 bg-stone-50/40"
              >
                <label className="flex items-center gap-3 min-w-[140px] cursor-pointer">
                  <input
                    type="checkbox"
                    name={`is_open_${day}`}
                    checked={row.isOpen}
                    disabled={isReadOnly}
                    onChange={(e) =>
                      setSchedule((prev) => ({
                        ...prev,
                        [day]: { ...prev[day], isOpen: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 rounded border-stone-300 text-teal-600 focus:ring-teal-600 disabled:opacity-50"
                  />
                  <span className="text-sm font-semibold text-stone-900">
                    {dayName}
                  </span>
                </label>

                {row.isOpen ? (
                  <div
                    key="open"
                    className="flex flex-wrap items-center gap-2"
                  >
                    <input
                      type="time"
                      name={`open_time_${day}`}
                      aria-label={`${dayName} opening time`}
                      value={row.openTime}
                      disabled={isReadOnly}
                      onChange={(e) =>
                        setSchedule((prev) => ({
                          ...prev,
                          [day]: { ...prev[day], openTime: e.target.value },
                        }))
                      }
                      required
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 disabled:opacity-50"
                    />
                    <span className="text-xs text-stone-500">to</span>
                    <input
                      type="time"
                      name={`close_time_${day}`}
                      aria-label={`${dayName} closing time`}
                      value={row.closeTime}
                      disabled={isReadOnly}
                      onChange={(e) =>
                        setSchedule((prev) => ({
                          ...prev,
                          [day]: { ...prev[day], closeTime: e.target.value },
                        }))
                      }
                      required
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-900 disabled:opacity-50"
                    />
                    {durationText && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200/70">
                        {durationText}
                      </span>
                    )}
                  </div>
                ) : (
                  <div key="closed" className="flex items-center gap-2">
                    <input
                      type="hidden"
                      name={`open_time_${day}`}
                      value={row.openTime}
                    />
                    <input
                      type="hidden"
                      name={`close_time_${day}`}
                      value={row.closeTime}
                    />
                    <span className="text-xs font-medium text-stone-400 px-2.5 py-1 rounded-full bg-stone-100">
                      Closed
                    </span>
                  </div>
                )}
              </div>
            );
          })}

          {!isReadOnly && (
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSavingHours}
                className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
              >
                {isSavingHours ? "Saving..." : "Save working hours"}
              </button>
            </div>
          )}
        </form>
      </section>

      {/* Custom Compact Shop Logo */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-teal-600" />
            Shop Logo (shown beside your shop name)
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Upload a square logo (PNG, JPG, or WebP, max 5 MB). It appears in a
            clean, compact size right beside your shop name on your booking page
            and dashboard.
          </p>
        </div>

        {logoFeedback?.error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-800">
            {logoFeedback.error}
          </div>
        )}
        {logoFeedback?.success && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
            {logoFeedback.success}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4">
          {/* Live compact preview */}
          <div className="inline-flex items-center gap-2.5 rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUrl}
                alt={`${shopName} logo`}
                className="h-11 w-11 rounded-xl object-cover border border-stone-200 bg-white shrink-0"
              />
            ) : (
              <div className="h-11 w-11 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                <PawPrint className="h-5 w-5" />
              </div>
            )}
            <div>
              <div className="text-sm font-bold text-stone-900 leading-tight">
                {shopName || business.name}
              </div>
              <div className="text-[11px] text-stone-500">
                Booking header preview
              </div>
            </div>
          </div>

          {!isReadOnly && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => handleLogoUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                disabled={isUploadingLogo || isLogoPending}
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold transition cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                {isUploadingLogo
                  ? "Uploading..."
                  : logoUrl
                    ? "Change logo"
                    : "Upload logo"}
              </button>

              {logoUrl && (
                <button
                  type="button"
                  disabled={isUploadingLogo || isLogoPending}
                  onClick={handleRemoveLogo}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-60 text-xs font-semibold transition cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Shop Profile, Public Call Phone, Map Location, Social Links & Notification Email */}
      <section className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs">
        <h2 className="text-base font-bold text-stone-900">
          Shop profile, contact phone, map &amp; social media
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Displayed on your public booking page{" "}
          <code className="bg-stone-100 px-1.5 py-0.5 rounded text-xs text-teal-800">
            /book/{business.slug}
          </code>{" "}
          so pet owners can call you, find your shop on Maps, and follow your
          social pages.
        </p>

        {shopState.error && (
          <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-800">
            {shopState.error}
          </div>
        )}
        {shopState.success && (
          <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
            {shopState.success}
          </div>
        )}

        <form action={shopFormAction} className="mt-4 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <label
                htmlFor="shop-name"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Shop name
              </label>
              <input
                id="shop-name"
                name="name"
                type="text"
                required
                disabled={isReadOnly}
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 disabled:opacity-50"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="shop-owner-name"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Owner name
              </label>
              <input
                id="shop-owner-name"
                name="ownerName"
                type="text"
                disabled={isReadOnly}
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g. Amina Rahman"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 disabled:opacity-50"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="shop-currency"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                Currency
              </label>
              <select
                id="shop-currency"
                name="currency"
                disabled={isReadOnly}
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white text-stone-900 disabled:opacity-50"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Location (Country / City / Area — no exact GPS) + Public Directory Privacy Opt-ins */}
          <div className="rounded-xl bg-teal-50/50 border border-teal-200/80 p-4 space-y-3">
            <div className="text-xs font-bold text-teal-950">
              Location &amp; Public Directory Privacy (no exact GPS)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="shop-country"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Country
                </label>
                <input
                  id="shop-country"
                  name="country"
                  type="text"
                  disabled={isReadOnly}
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="e.g. Bangladesh, Portugal"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 disabled:opacity-50"
                />
              </div>

              <div>
                <label
                  htmlFor="shop-region-city"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Region / City
                </label>
                <input
                  id="shop-region-city"
                  name="regionCity"
                  type="text"
                  disabled={isReadOnly}
                  value={regionCity}
                  onChange={(e) => setRegionCity(e.target.value)}
                  placeholder="e.g. Dhaka, Lisbon"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 disabled:opacity-50"
                />
              </div>

              <div>
                <label
                  htmlFor="shop-area"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Area / Neighborhood
                </label>
                <input
                  id="shop-area"
                  name="area"
                  type="text"
                  disabled={isReadOnly}
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g. Banani, Chiado"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 disabled:opacity-50"
                />
              </div>
            </div>

            <div className="space-y-2 pt-1 text-xs text-stone-700">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  name="publicListingOptIn"
                  disabled={isReadOnly}
                  checked={publicListingOptIn}
                  onChange={(e) => setPublicListingOptIn(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-stone-300 text-teal-600 focus:ring-teal-600 disabled:opacity-50"
                />
                <span>
                  <strong>List my shop in the public /providers directory</strong>{" "}
                  (default OFF). Shows shop name, city/area, services, starting
                  price, photos, and your Book link — never your personal email
                  or exact home address.
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  name="publishPhoneOptIn"
                  disabled={isReadOnly}
                  checked={publishPhoneOptIn}
                  onChange={(e) => setPublishPhoneOptIn(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-stone-300 text-teal-600 focus:ring-teal-600 disabled:opacity-50"
                />
                <span>
                  <strong>Show my public shop phone on the /providers directory</strong>{" "}
                  (default OFF). Leave OFF to hide your phone on the directory
                  listing.
                </span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="shop-phone"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-teal-600" />
                  Public shop phone (adds Call button on booking page)
                </span>
              </label>
              <input
                id="shop-phone"
                name="shopPhone"
                type="tel"
                disabled={isReadOnly}
                value={shopPhone}
                onChange={(e) => setShopPhone(e.target.value)}
                placeholder="e.g. +880 1712 345678 or +1 555 019 2834"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 disabled:opacity-50"
              />
            </div>

            <div>
              <label
                htmlFor="shop-notification-email"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-teal-600" />
                  Notification email (private — new booking alerts)
                </span>
              </label>
              <input
                id="shop-notification-email"
                name="notificationEmail"
                type="email"
                disabled={isReadOnly}
                value={notificationEmail}
                onChange={(e) => setNotificationEmail(e.target.value)}
                placeholder={business.owner_email || "shop@example.com"}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 disabled:opacity-50"
              />
            </div>
          </div>

          {/* Map Location Sharing */}
          <div className="rounded-xl bg-stone-50/70 border border-stone-200/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-teal-600" />
                Map Location Sharing (shown to clients)
              </div>
              {previewMapLink && (
                <a
                  href={previewMapLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                >
                  Test map link
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="shop-map-address"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Shop street address / area
                </label>
                <input
                  id="shop-map-address"
                  name="mapAddress"
                  type="text"
                  disabled={isReadOnly}
                  value={mapAddress}
                  onChange={(e) => setMapAddress(e.target.value)}
                  placeholder="e.g. House 12, Road 7, Banani, Dhaka"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 disabled:opacity-50"
                />
              </div>

              <div>
                <label
                  htmlFor="shop-map-url"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Google Maps share link (optional)
                </label>
                <input
                  id="shop-map-url"
                  name="mapUrl"
                  type="url"
                  disabled={isReadOnly}
                  value={mapUrl}
                  onChange={(e) => setMapUrl(e.target.value)}
                  placeholder="https://maps.app.goo.gl/..."
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 disabled:opacity-50"
                />
              </div>
            </div>
            <p className="text-[11px] text-stone-500">
              Paste a Google Maps share link, or just type your address and we
              automatically generate a Google Maps button for your clients.
            </p>
          </div>

          {/* Social Media Links */}
          <div className="rounded-xl bg-stone-50/70 border border-stone-200/80 p-4 space-y-3">
            <div className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
              <Share2 className="h-4 w-4 text-teal-600" />
              Social Media &amp; Website Links (optional — shown to clients)
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="social-facebook"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Facebook
                </label>
                <input
                  id="social-facebook"
                  name="socialFacebook"
                  type="text"
                  disabled={isReadOnly}
                  value={socialFacebook}
                  onChange={(e) => setSocialFacebook(e.target.value)}
                  placeholder="https://facebook.com/yourshop"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 disabled:opacity-50"
                />
              </div>

              <div>
                <label
                  htmlFor="social-instagram"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Instagram
                </label>
                <input
                  id="social-instagram"
                  name="socialInstagram"
                  type="text"
                  disabled={isReadOnly}
                  value={socialInstagram}
                  onChange={(e) => setSocialInstagram(e.target.value)}
                  placeholder="https://instagram.com/yourshop"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 disabled:opacity-50"
                />
              </div>

              <div>
                <label
                  htmlFor="social-tiktok"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  TikTok
                </label>
                <input
                  id="social-tiktok"
                  name="socialTiktok"
                  type="text"
                  disabled={isReadOnly}
                  value={socialTiktok}
                  onChange={(e) => setSocialTiktok(e.target.value)}
                  placeholder="https://tiktok.com/@yourshop"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 disabled:opacity-50"
                />
              </div>

              <div>
                <label
                  htmlFor="social-youtube"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  YouTube
                </label>
                <input
                  id="social-youtube"
                  name="socialYoutube"
                  type="text"
                  disabled={isReadOnly}
                  value={socialYoutube}
                  onChange={(e) => setSocialYoutube(e.target.value)}
                  placeholder="https://youtube.com/@yourshop"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 disabled:opacity-50"
                />
              </div>

              <div>
                <label
                  htmlFor="social-website"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  <span className="inline-flex items-center gap-1">
                    <Globe className="h-3 w-3 text-stone-500" />
                    Website
                  </span>
                </label>
                <input
                  id="social-website"
                  name="socialWebsite"
                  type="text"
                  disabled={isReadOnly}
                  value={socialWebsite}
                  onChange={(e) => setSocialWebsite(e.target.value)}
                  placeholder="https://yourshop.com"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 disabled:opacity-50"
                />
              </div>
            </div>
          </div>

          {!isReadOnly && (
            <button
              type="submit"
              disabled={isSavingShop}
              className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
            >
              {isSavingShop ? "Saving..." : "Save shop profile"}
            </button>
          )}
        </form>
      </section>
    </div>
  );
}
