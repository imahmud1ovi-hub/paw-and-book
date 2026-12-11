"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  Building2,
  Eye,
  EyeOff,
  ExternalLink,
  History,
  MapPin,
  Search,
  ShieldCheck,
} from "lucide-react";
import type { SubscriptionStatus } from "@/types/database";
import { evaluateBusinessAccess } from "@/lib/subscription";
import {
  formatLocationLabel,
  maskEmail,
  maskPhone,
} from "@/lib/directory-privacy";
import { AdminNav } from "../admin-nav";
import { adminLogAuditAction } from "../actions";

export type AdminProviderRow = {
  id: string;
  name: string;
  slug: string;
  owner_name: string;
  shop_phone: string;
  owner_email: string;
  notification_email: string;
  country: string;
  region_city: string;
  area: string;
  public_listing_opt_in: boolean;
  publish_phone_opt_in: boolean;
  trial_started_at: string;
  trial_ends_at: string;
  subscription_status: SubscriptionStatus;
  clients_count: number;
  bookings_count: number;
  bookings_this_month: number;
  created_at: string;
};

export type AdminAuditLogRow = {
  id: string;
  admin_email: string;
  action: string;
  target_type: string;
  target_id: string;
  detail: string;
  created_at: string;
};

export function ProvidersConsole({
  adminEmail,
  providers,
  auditLogs,
}: {
  adminEmail: string;
  providers: AdminProviderRow[];
  auditLogs: AdminAuditLogRow[];
}) {
  const [query, setQuery] = useState("");
  const [countryFilter, setCountryFilter] = useState("all");
  const [regionFilter, setRegionFilter] = useState("all");
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());
  const [, startTransition] = useTransition();

  const countries = useMemo(() => {
    const set = new Set<string>();
    for (const p of providers) {
      if (p.country.trim()) set.add(p.country.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [providers]);

  const regions = useMemo(() => {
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
        regionFilter !== "all" &&
        p.region_city.trim().toLowerCase() !== regionFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return [
        p.name,
        p.owner_name,
        p.slug,
        p.country,
        p.region_city,
        p.area,
        p.owner_email,
        p.shop_phone,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [providers, countryFilter, regionFilter, query]);

  const summary = useMemo(() => {
    let optedIn = 0;
    let totalClients = 0;
    let totalBookings = 0;
    for (const p of filtered) {
      if (p.public_listing_opt_in) optedIn += 1;
      totalClients += p.clients_count;
      totalBookings += p.bookings_count;
    }
    return { count: filtered.length, optedIn, totalClients, totalBookings };
  }, [filtered]);

  function handleToggleReveal(provider: AdminProviderRow) {
    const isAlreadyRevealed = revealedIds.has(provider.id);
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (isAlreadyRevealed) next.delete(provider.id);
      else next.add(provider.id);
      return next;
    });

    if (!isAlreadyRevealed) {
      startTransition(async () => {
        await adminLogAuditAction({
          action: "reveal_provider_contact",
          targetType: "provider",
          targetId: provider.id,
          detail: `Revealed phone & email for provider "${provider.name}"`,
        });
      });
    }
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <AdminNav adminEmail={adminEmail} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 flex items-center gap-2">
            <Building2 className="h-6 w-6 text-teal-600" />
            Service Providers Directory (Admin Only)
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Phones and emails are masked by default. Clicking{" "}
            <strong>Reveal</strong> records an entry in the admin audit log.
          </p>
        </div>

        {/* Summary KPI cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl border border-stone-200 p-4">
            <div className="text-xs font-medium text-stone-500">
              Providers shown
            </div>
            <div className="mt-1 text-2xl font-extrabold text-stone-900">
              {summary.count}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-teal-200 p-4">
            <div className="text-xs font-medium text-teal-800">
              Public directory opt-in
            </div>
            <div className="mt-1 text-2xl font-extrabold text-teal-700">
              {summary.optedIn}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-stone-200 p-4">
            <div className="text-xs font-medium text-stone-500">
              Clients onboarded
            </div>
            <div className="mt-1 text-2xl font-extrabold text-stone-900">
              {summary.totalClients}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-stone-200 p-4">
            <div className="text-xs font-medium text-stone-500">
              Total bookings
            </div>
            <div className="mt-1 text-2xl font-extrabold text-stone-900">
              {summary.totalBookings}
            </div>
          </div>
        </div>

        {/* Search + Country + Region/City Filters */}
        <div className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search shop name, owner, city, country..."
              className="w-full rounded-xl border border-stone-300 pl-9 pr-3 py-2 text-sm text-stone-900"
            />
          </div>

          <select
            aria-label="Filter by country"
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setRegionFilter("all");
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
            aria-label="Filter by city or region"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
          >
            <option value="all">All cities / regions</option>
            {regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        {/* Providers Table */}
        <section className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 uppercase tracking-wide text-[11px]">
                <tr>
                  <th className="px-4 py-3 font-bold">Shop &amp; Owner</th>
                  <th className="px-4 py-3 font-bold">Contact (Masked)</th>
                  <th className="px-4 py-3 font-bold">City / Region / Country</th>
                  <th className="px-4 py-3 font-bold">Status &amp; Privacy</th>
                  <th className="px-4 py-3 font-bold text-right">Clients</th>
                  <th className="px-4 py-3 font-bold text-right">Bookings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-sm text-stone-500"
                    >
                      No providers match the current filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((p) => {
                    const revealed = revealedIds.has(p.id);
                    const access = evaluateBusinessAccess(p);

                    return (
                      <tr key={p.id} className="hover:bg-stone-50/60">
                        <td className="px-4 py-3.5 align-top">
                          <div className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                            <span>{p.name}</span>
                            <Link
                              href={`/book/${p.slug}`}
                              target="_blank"
                              className="text-teal-700 hover:text-teal-800"
                              title="Open public booking page"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                          <div className="text-stone-600 mt-0.5">
                            Owner: {p.owner_name || "—"}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top space-y-1">
                          <div className="font-mono text-stone-800">
                            {revealed ? p.shop_phone || "—" : maskPhone(p.shop_phone)}
                          </div>
                          <div className="font-mono text-stone-600">
                            {revealed
                              ? p.owner_email || "—"
                              : maskEmail(p.owner_email)}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleReveal(p)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[11px] font-semibold text-stone-700 cursor-pointer"
                          >
                            {revealed ? (
                              <>
                                <EyeOff className="h-3 w-3" />
                                Hide
                              </>
                            ) : (
                              <>
                                <Eye className="h-3 w-3" />
                                Reveal (logged)
                              </>
                            )}
                          </button>
                        </td>

                        <td className="px-4 py-3.5 align-top text-stone-700">
                          <span className="inline-flex items-start gap-1">
                            <MapPin className="h-3.5 w-3.5 text-stone-400 shrink-0 mt-0.5" />
                            <span>
                              {formatLocationLabel({
                                area: p.area,
                                regionCity: p.region_city,
                                country: p.country,
                              })}
                            </span>
                          </span>
                        </td>

                        <td className="px-4 py-3.5 align-top space-y-1">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              access.effectiveStatus === "active"
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                : access.effectiveStatus === "trial"
                                  ? "bg-amber-50 text-amber-900 border border-amber-200"
                                  : "bg-rose-50 text-rose-800 border border-rose-200"
                            }`}
                          >
                            {access.effectiveStatus === "trial"
                              ? `Trial (${access.trialDaysLeft}d left)`
                              : access.effectiveStatus}
                          </span>
                          <div className="flex flex-wrap gap-1">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                p.public_listing_opt_in
                                  ? "bg-teal-50 text-teal-800"
                                  : "bg-stone-100 text-stone-500"
                              }`}
                            >
                              Dir: {p.public_listing_opt_in ? "ON" : "OFF"}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                p.publish_phone_opt_in
                                  ? "bg-teal-50 text-teal-800"
                                  : "bg-stone-100 text-stone-500"
                              }`}
                            >
                              Phone: {p.publish_phone_opt_in ? "ON" : "OFF"}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top text-right font-bold text-stone-900">
                          {p.clients_count}
                        </td>

                        <td className="px-4 py-3.5 align-top text-right">
                          <div className="font-bold text-stone-900">
                            {p.bookings_count}
                          </div>
                          <div className="text-[11px] text-stone-500">
                            {p.bookings_this_month} this mo
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Admin Audit Log Panel */}
        <section className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
              <History className="h-4 w-4 text-teal-600" />
              Recent Admin PII Access &amp; Privacy Audit Log
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Audited
            </span>
          </div>

          {auditLogs.length === 0 ? (
            <p className="text-xs text-stone-500">
              No PII reveal or privacy actions logged yet.
            </p>
          ) : (
            <ul className="divide-y divide-stone-100 text-xs">
              {auditLogs.slice(0, 12).map((log) => (
                <li
                  key={log.id}
                  className="py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-mono font-bold text-teal-800">
                      {log.action}
                    </span>{" "}
                    <span className="text-stone-700">— {log.detail}</span>
                  </div>
                  <div className="text-[11px] text-stone-400">
                    {log.admin_email} •{" "}
                    {new Date(log.created_at).toLocaleString()}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
