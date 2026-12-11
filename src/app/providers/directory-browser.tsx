"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  MapPin,
  PawPrint,
  Phone,
  Search,
  Sparkles,
} from "lucide-react";
import { formatPrice } from "@/lib/format";
import {
  formatAggregateCountLabel,
  formatLocationLabel,
} from "@/lib/directory-privacy";

export type DirectoryCountRow = {
  country: string;
  region_city: string;
  provider_count: number;
  listed_count: number;
};

export type PublicProviderCardRow = {
  id: string;
  name: string;
  slug: string;
  logo_url: string;
  currency: string;
  country: string;
  region_city: string;
  area: string;
  public_phone: string;
  starting_price: number | null;
  services: Array<{
    id: string;
    name: string;
    price: number;
    service_type?: string;
    pricing_unit?: string;
  }>;
  photos: Array<{
    id: string;
    public_url: string;
    caption: string;
    category: string;
  }>;
};

export function DirectoryBrowser({
  counts,
  providers,
}: {
  counts: DirectoryCountRow[];
  providers: PublicProviderCardRow[];
}) {
  const [query, setQuery] = useState("");
  const [countryFilter, setCountryFilter] = useState("all");
  const [cityFilter, setCityFilter] = useState("all");

  const totalPlatformProviders = useMemo(
    () => counts.reduce((sum, r) => sum + Number(r.provider_count ?? 0), 0),
    [counts]
  );

  const locationCounts = useMemo(
    () => counts.filter((c) => c.country.trim() || c.region_city.trim()),
    [counts]
  );

  const countries = useMemo(() => {
    const set = new Set<string>();
    for (const p of providers) {
      if (p.country.trim()) set.add(p.country.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [providers]);

  const cities = useMemo(() => {
    const set = new Set<string>();
    for (const p of providers) {
      if (
        countryFilter !== "all" &&
        p.country.trim().toLowerCase() !== countryFilter.toLowerCase()
      ) {
        continue;
      }
      if (p.region_city.trim()) set.add(p.region_city.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [providers, countryFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return providers.filter((p) => {
      if (
        countryFilter !== "all" &&
        p.country.trim().toLowerCase() !== countryFilter.toLowerCase()
      ) {
        return false;
      }
      if (
        cityFilter !== "all" &&
        p.region_city.trim().toLowerCase() !== cityFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      const serviceText = (p.services ?? []).map((s) => s.name).join(" ");
      return [p.name, p.country, p.region_city, p.area, serviceText]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [providers, countryFilter, cityFilter, query]);

  return (
    <div className="space-y-6">
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold">
          <Sparkles className="h-3.5 w-3.5" />
          {totalPlatformProviders}{" "}
          {totalPlatformProviders === 1 ? "provider" : "providers"} active on
          Paw&amp;Book
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900">
          Public Pet Care Provider Directory
        </h1>
        <p className="text-sm text-stone-600">
          Browse verified pet groomers, sitters, and fostering centers who opted
          into public listing. Pick a shop to book directly online.
        </p>
      </div>

      {/* Aggregate Provider Counts by City, Country */}
      {locationCounts.length > 0 && (
        <section className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-xs space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wide text-stone-500">
            Providers by Location (Aggregate Counts)
          </div>
          <div className="flex flex-wrap gap-2">
            {locationCounts.map((row, idx) => (
              <button
                key={`${row.country}-${row.region_city}-${idx}`}
                type="button"
                onClick={() => {
                  if (row.country.trim()) setCountryFilter(row.country.trim());
                  if (row.region_city.trim())
                    setCityFilter(row.region_city.trim());
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-50 hover:bg-teal-50 border border-stone-200 hover:border-teal-300 text-xs font-semibold text-stone-800 transition cursor-pointer"
              >
                <MapPin className="h-3.5 w-3.5 text-teal-600" />
                {formatAggregateCountLabel({
                  count: Number(row.provider_count),
                  regionCity: row.region_city,
                  country: row.country,
                })}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Search + Filters */}
      <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search shop name, city, area, or service (grooming, fostering)..."
            className="w-full rounded-xl border border-stone-300 pl-9 pr-3 py-2 text-sm text-stone-900"
          />
        </div>

        <select
          aria-label="Filter directory by country"
          value={countryFilter}
          onChange={(e) => {
            setCountryFilter(e.target.value);
            setCityFilter("all");
          }}
          className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
        >
          <option value="all">All countries</option>
          {countries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter directory by city"
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
        >
          <option value="all">All cities</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Opted-in Provider Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-stone-800">
            No publicly listed providers match this filter yet.
          </p>
          <p className="text-xs text-stone-500">
            Providers appear here only when they opt in from{" "}
            <strong>Hours &amp; Settings</strong>. Have a direct shop booking
            link? You can always book directly at <code>/book/shop-name</code>.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((shop) => {
            const services = Array.isArray(shop.services) ? shop.services : [];
            const photos = Array.isArray(shop.photos) ? shop.photos : [];
            const locationText = formatLocationLabel({
              area: shop.area,
              regionCity: shop.region_city,
              country: shop.country,
            });

            return (
              <article
                key={shop.id}
                className="bg-white rounded-2xl border border-stone-200/80 p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Header with compact logo */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {shop.logo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={shop.logo_url}
                          alt={`${shop.name} logo`}
                          className="h-11 w-11 rounded-xl object-cover border border-stone-200 bg-white shrink-0"
                        />
                      ) : (
                        <div className="h-11 w-11 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                          <PawPrint className="h-5 w-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-stone-900 truncate">
                          {shop.name}
                        </h2>
                        <p className="text-xs text-stone-500 flex items-center gap-1 truncate">
                          <MapPin className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                          <span>{locationText}</span>
                        </p>
                      </div>
                    </div>

                    {shop.starting_price != null && (
                      <div className="text-right shrink-0">
                        <div className="text-[10px] font-semibold uppercase text-stone-400">
                          From
                        </div>
                        <div className="text-sm font-extrabold text-teal-700">
                          {formatPrice(
                            Number(shop.starting_price),
                            shop.currency || "USD"
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Photos strip */}
                  {photos.length > 0 && (
                    <div className="grid grid-cols-4 gap-1.5">
                      {photos.slice(0, 4).map((photo) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={photo.id}
                          src={photo.public_url}
                          alt={photo.caption || shop.name}
                          className="h-16 w-full rounded-lg object-cover border border-stone-200/80"
                        />
                      ))}
                    </div>
                  )}

                  {/* Services pills */}
                  {services.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {services.slice(0, 5).map((svc) => (
                        <span
                          key={svc.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-50 border border-stone-200 text-[11px] font-medium text-stone-700"
                        >
                          <span>{svc.name}</span>
                          <strong className="text-teal-700">
                            {formatPrice(
                              Number(svc.price),
                              shop.currency || "USD"
                            )}
                            {svc.pricing_unit === "per_day" ? "/d" : ""}
                          </strong>
                        </span>
                      ))}
                      {services.length > 5 && (
                        <span className="px-2 py-1 text-[11px] font-semibold text-stone-400">
                          +{services.length - 5} more
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Actions: Book Now + Optional Phone (ONLY if publish_phone_opt_in = ON) */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-100">
                  {shop.public_phone ? (
                    <a
                      href={`tel:${shop.public_phone}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-800 transition"
                    >
                      <Phone className="h-3.5 w-3.5 text-teal-600" />
                      {shop.public_phone}
                    </a>
                  ) : (
                    <span className="text-[11px] text-stone-400">
                      Book online directly
                    </span>
                  )}

                  <Link
                    href={`/book/${shop.slug}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition shadow-2xs"
                  >
                    <CalendarCheck className="h-3.5 w-3.5" />
                    Book Now
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
