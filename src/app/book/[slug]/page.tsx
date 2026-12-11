import Link from "next/link";
import {
  Clock,
  ExternalLink,
  Globe,
  MapPin,
  PauseCircle,
  PawPrint,
  Phone,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { evaluateBusinessAccess } from "@/lib/subscription";
import { formatTime12h, getTodayDateString } from "@/lib/format";
import {
  buildGoogleMapsLink,
  hasRoomEligibleServices,
  sanitizeExternalUrl,
} from "@/lib/fostering";
import { formatAggregateCountLabel } from "@/lib/directory-privacy";
import { SetupNotice } from "@/components/setup-notice";
import {
  SHORT_DAY_NAMES,
  type BoardingRoom,
  type Business,
  type BusinessMedia,
  type Service,
  type WorkingHour,
} from "@/types/database";
import { PublicBookingForm } from "./booking-form";
import { PublicShopGallery } from "./shop-gallery";

export const dynamic = "force-dynamic";

export default async function PublicBookingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const { slug } = await params;
  const supabase = await createClient();

  const { data: business } = await supabase
    .from("businesses")
    .select("*")
    .eq("slug", slug)
    .maybeSingle<Business>();

  if (!business) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-stone-200 p-6 text-center">
          <h1 className="text-xl font-bold text-stone-900">Shop not found</h1>
          <p className="mt-2 text-sm text-stone-600">
            We couldn&apos;t find a pet business with the link{" "}
            <code className="bg-stone-100 px-1.5 py-0.5 rounded text-xs">
              /book/{slug}
            </code>
            .
          </p>
          <Link
            href="/"
            className="mt-5 inline-block text-sm font-semibold text-teal-700 hover:text-teal-800"
          >
            Back to Paw&amp;Book
          </Link>
        </div>
      </div>
    );
  }

  const access = evaluateBusinessAccess(business);
  if (access.isPublicPaused) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-amber-200 p-8 text-center shadow-xs">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <PauseCircle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-stone-900">
            This shop is paused
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            <strong>{business.name}</strong> is not accepting online bookings
            right now. Please check back later.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block text-sm font-semibold text-teal-700 hover:text-teal-800"
          >
            Back to Paw&amp;Book
          </Link>
        </div>
      </div>
    );
  }

  const [
    { data: services },
    { data: workingHours },
    usageRes,
    mediaRes,
    roomsRes,
    countsRes,
  ] = await Promise.all([
    supabase
      .from("services")
      .select("*")
      .eq("business_id", business.id)
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .returns<Service[]>(),
    supabase
      .from("working_hours")
      .select("*")
      .eq("business_id", business.id)
      .order("day_of_week", { ascending: true })
      .returns<WorkingHour[]>(),
    supabase.rpc("get_monthly_booking_usage", {
      p_business_id: business.id,
    }),
    supabase
      .from("business_media")
      .select("*")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false })
      .returns<BusinessMedia[]>(),
    supabase
      .from("boarding_rooms")
      .select("*")
      .eq("business_id", business.id)
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .returns<BoardingRoom[]>(),
    supabase.rpc("get_public_directory_counts"),
  ]);

  const activeServices = services ?? [];
  const shopMedia = mediaRes.data ?? [];
  const activeRooms = hasRoomEligibleServices(activeServices)
    ? (roomsRes.data ?? [])
    : [];
  const hours = workingHours ?? [];

  const usageRow = Array.isArray(usageRes.data)
    ? usageRes.data[0]
    : usageRes.data;
  const initialMonthlyCount =
    typeof usageRow?.monthly_count === "number" ? usageRow.monthly_count : 0;

  const shopPhone = (business.shop_phone ?? "").trim();
  const mapAddress = (business.map_address ?? "").trim();
  const mapLink = buildGoogleMapsLink(business.map_url, mapAddress);
  const socials = business.social_links ?? {};
  const socialEntries = [
    { label: "Facebook", url: sanitizeExternalUrl(socials.facebook) },
    { label: "Instagram", url: sanitizeExternalUrl(socials.instagram) },
    { label: "TikTok", url: sanitizeExternalUrl(socials.tiktok) },
    { label: "YouTube", url: sanitizeExternalUrl(socials.youtube) },
    { label: "Website", url: sanitizeExternalUrl(socials.website) },
  ].filter((s) => Boolean(s.url));

  // Aggregate provider count only (privacy-safe: never exposes other shops' private details)
  const directoryCounts = (countsRes.data ?? []) as Array<{
    country: string;
    region_city: string;
    provider_count: number;
  }>;
  const shopCity = (business.region_city ?? "").trim();
  const shopCountry = (business.country ?? "").trim();
  const matchingLocationRow =
    shopCity || shopCountry
      ? directoryCounts.find(
          (row) =>
            row.country.trim().toLowerCase() === shopCountry.toLowerCase() &&
            row.region_city.trim().toLowerCase() === shopCity.toLowerCase()
        )
      : null;
  const totalActiveProviders = directoryCounts.reduce(
    (sum, r) => sum + Number(r.provider_count ?? 0),
    0
  );
  const aggregateBadgeText = matchingLocationRow
    ? formatAggregateCountLabel({
        count: Number(matchingLocationRow.provider_count),
        regionCity: shopCity,
        country: shopCountry,
      })
    : formatAggregateCountLabel({
        count: totalActiveProviders,
        regionCity: shopCity,
        country: shopCountry,
      });

  return (
    <div className="min-h-screen py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Compact Shop Header with Logo beside Name + Call / Map / Socials */}
        <header className="bg-white rounded-2xl border border-stone-200/80 p-5 sm:p-6 shadow-xs text-center space-y-3">
          <div className="inline-flex items-center justify-center gap-3">
            {business.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={business.logo_url}
                alt={`${business.name} logo`}
                className="h-11 w-11 rounded-xl object-cover border border-stone-200 bg-white shadow-2xs shrink-0"
              />
            ) : (
              <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-xs">
                <PawPrint className="h-5 w-5" />
              </div>
            )}
            <div className="text-left">
              <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 leading-tight">
                {business.name}
              </h1>
              <p className="text-xs text-stone-500">
                Book an appointment or stay for your pet online
              </p>
            </div>
          </div>

          {mapAddress && (
            <p className="text-xs text-stone-600 flex items-center justify-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-teal-600 shrink-0" />
              <span>{mapAddress}</span>
            </p>
          )}

          {/* Call Provider + View on Map + Social Links */}
          {(shopPhone || mapLink || socialEntries.length > 0) && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {shopPhone && (
                <a
                  href={`tel:${shopPhone}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition shadow-2xs"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Call Shop ({shopPhone})
                </a>
              )}

              {mapLink && (
                <a
                  href={mapLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-800 text-xs font-semibold transition"
                >
                  <MapPin className="h-3.5 w-3.5 text-rose-600" />
                  Open in Maps
                  <ExternalLink className="h-3 w-3 text-stone-400" />
                </a>
              )}

              {socialEntries.map((item) => (
                <a
                  key={item.label}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold transition"
                >
                  <Globe className="h-3 w-3 text-teal-600" />
                  {item.label}
                </a>
              ))}
            </div>
          )}

          {/* Individual Daily Opening & Closing Hours Pill */}
          {hours.length > 0 && (
            <details className="pt-1 text-left">
              <summary className="list-none cursor-pointer inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-teal-700 mx-auto w-full">
                <Clock className="h-3.5 w-3.5 text-teal-600" />
                View weekly opening &amp; closing hours
              </summary>
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] bg-stone-50 rounded-xl p-3 border border-stone-200/70">
                {hours.map((h) => (
                  <div
                    key={h.day_of_week}
                    className="flex flex-col rounded-lg bg-white px-2.5 py-1.5 border border-stone-200/60"
                  >
                    <span className="font-bold text-stone-800">
                      {SHORT_DAY_NAMES[h.day_of_week]}
                    </span>
                    <span className="text-stone-600">
                      {h.is_open
                        ? `${formatTime12h(h.open_time)} – ${formatTime12h(h.close_time)}`
                        : "Closed"}
                    </span>
                  </div>
                ))}
              </div>
            </details>
          )}
        </header>

        <PublicShopGallery businessName={business.name} media={shopMedia} />

        {activeServices.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center">
            <h2 className="font-bold text-stone-900">
              Online booking is almost ready
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              {business.name} hasn&apos;t added any active services yet. Please
              check back soon.
            </p>
          </div>
        ) : (
          <PublicBookingForm
            business={business}
            services={activeServices}
            rooms={activeRooms}
            workingHours={hours}
            initialMonthlyCount={initialMonthlyCount}
            initialDate={getTodayDateString()}
          />
        )}

        <footer className="text-center text-xs text-stone-400 pt-2 space-y-2">
          {totalActiveProviders > 0 && (
            <div>
              <Link
                href="/providers"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-stone-200 text-stone-600 hover:border-teal-300 hover:text-teal-800 font-medium transition"
              >
                <PawPrint className="h-3 w-3 text-teal-600" />
                {aggregateBadgeText} • Browse directory
              </Link>
            </div>
          )}
          <div className="flex items-center justify-center gap-3">
            <span>
              Powered by{" "}
              <Link href="/" className="hover:text-stone-600 underline">
                Paw&amp;Book
              </Link>
            </span>
            <span>•</span>
            <Link href="/privacy" className="hover:text-stone-600 underline">
              Privacy
            </Link>
            <span>•</span>
            <Link href="/terms" className="hover:text-stone-600 underline">
              Terms
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
