"use client";

import { useMemo, useState, useTransition } from "react";
import {
  Building2,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Globe,
  History,
  MapPin,
  PawPrint,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import {
  buildAdminClientsCsv,
  formatLocationLabel,
  groupClientsByLocationAndProvider,
  maskEmail,
  maskPhone,
  type AdminClientRow,
} from "@/lib/directory-privacy";
import { AdminNav } from "../admin-nav";
import {
  adminDeleteClientDataAction,
  adminExportClientDataAction,
  adminLogAuditAction,
  type AdminActionResult,
} from "../actions";
import type { AdminAuditLogRow } from "../providers/providers-console";

export function ClientsConsole({
  adminEmail,
  clients,
  auditLogs,
}: {
  adminEmail: string;
  clients: AdminClientRow[];
  auditLogs: AdminAuditLogRow[];
}) {
  const [query, setQuery] = useState("");
  const [countryFilter, setCountryFilter] = useState("all");
  const [regionFilter, setRegionFilter] = useState("all");
  const [providerFilter, setProviderFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grouped" | "table">("grouped");
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());
  const [feedback, setFeedback] = useState<AdminActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  const countries = useMemo(() => {
    const set = new Set<string>();
    for (const c of clients) {
      set.add(c.country.trim() || "Unspecified Country");
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [clients]);

  const regions = useMemo(() => {
    const set = new Set<string>();
    for (const c of clients) {
      const ctry = c.country.trim() || "Unspecified Country";
      if (countryFilter !== "all" && ctry !== countryFilter) continue;
      set.add(c.region_city.trim() || "Unspecified City / Region");
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [clients, countryFilter]);

  const providers = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of clients) {
      map.set(c.provider_id, c.provider_name);
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [clients]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients.filter((c) => {
      const ctry = c.country.trim() || "Unspecified Country";
      const reg = c.region_city.trim() || "Unspecified City / Region";
      if (countryFilter !== "all" && ctry !== countryFilter) return false;
      if (regionFilter !== "all" && reg !== regionFilter) return false;
      if (providerFilter !== "all" && c.provider_id !== providerFilter)
        return false;
      if (!q) return true;
      return [
        c.client_name,
        c.pet_name,
        c.pet_type,
        c.provider_name,
        c.country,
        c.region_city,
        c.area,
        c.phone,
        c.email,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [clients, countryFilter, regionFilter, providerFilter, query]);

  const groupedTree = useMemo(
    () => groupClientsByLocationAndProvider(filtered),
    [filtered]
  );

  function handleToggleReveal(client: AdminClientRow) {
    const alreadyRevealed = revealedIds.has(client.customer_id);
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (alreadyRevealed) next.delete(client.customer_id);
      else next.add(client.customer_id);
      return next;
    });

    if (!alreadyRevealed) {
      startTransition(async () => {
        await adminLogAuditAction({
          action: "reveal_client_contact",
          targetType: "client",
          targetId: client.customer_id,
          detail: `Revealed phone & email for client "${client.client_name}" (provider: ${client.provider_name})`,
        });
      });
    }
  }

  function handleExportCsv(includeFullContact: boolean) {
    const csv = buildAdminClientsCsv(filtered, { includeFullContact });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pawandbook-clients-${includeFullContact ? "full" : "masked"}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    startTransition(async () => {
      await adminLogAuditAction({
        action: "export_clients_csv",
        targetType: "clients_csv",
        targetId: includeFullContact ? "full" : "masked",
        detail: `Exported ${filtered.length} clients CSV (${includeFullContact ? "full contact" : "masked"}; country=${countryFilter}, region=${regionFilter})`,
      });
    });
    setFeedback({
      success: `Exported ${filtered.length} clients as ${includeFullContact ? "Full" : "Masked"} CSV (logged in audit trail).`,
    });
  }

  function handleExportClientJson(client: AdminClientRow) {
    setFeedback(null);
    startTransition(async () => {
      const res = await adminExportClientDataAction(client.customer_id);
      setFeedback(res);
      if (res.data) {
        const blob = new Blob([JSON.stringify(res.data, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `client-data-${client.customer_id.slice(0, 8)}.json`;
        link.click();
        URL.revokeObjectURL(url);
      }
    });
  }

  function handleDeleteClientData(client: AdminClientRow) {
    if (
      !confirm(
        `Permanently delete client "${client.client_name}" (Pet: ${client.pet_name}) and ALL their booking records from "${client.provider_name}"? This fulfills a privacy deletion request and cannot be undone.`
      )
    ) {
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const res = await adminDeleteClientDataAction(client.customer_id);
      setFeedback(res);
    });
  }

  function renderClientTable(rows: AdminClientRow[]) {
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 uppercase tracking-wide text-[10px]">
            <tr>
              <th className="px-4 py-2.5 font-bold">Client Name</th>
              <th className="px-4 py-2.5 font-bold">Phone / Email (Masked)</th>
              <th className="px-4 py-2.5 font-bold">City / Region / Country</th>
              <th className="px-4 py-2.5 font-bold">Provider Shop</th>
              <th className="px-4 py-2.5 font-bold">Pet</th>
              <th className="px-4 py-2.5 font-bold text-right">Bookings</th>
              <th className="px-4 py-2.5 font-bold">Last Booking</th>
              <th className="px-4 py-2.5 font-bold text-right">
                Privacy Request
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map((c) => {
              const revealed = revealedIds.has(c.customer_id);
              return (
                <tr key={c.customer_id} className="hover:bg-stone-50/70">
                  <td className="px-4 py-3 font-semibold text-stone-900">
                    {c.client_name}
                  </td>

                  <td className="px-4 py-3 space-y-1">
                    <div className="font-mono text-stone-800">
                      {revealed ? c.phone || "—" : maskPhone(c.phone)}
                    </div>
                    <div className="font-mono text-stone-500">
                      {revealed ? c.email || "—" : maskEmail(c.email)}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleReveal(c)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[10px] font-semibold text-stone-700 cursor-pointer"
                    >
                      {revealed ? (
                        <>
                          <EyeOff className="h-3 w-3" />
                          Hide
                        </>
                      ) : (
                        <>
                          <Eye className="h-3 w-3" />
                          Reveal
                        </>
                      )}
                    </button>
                  </td>

                  <td className="px-4 py-3 text-stone-700">
                    {formatLocationLabel({
                      area: c.area,
                      regionCity: c.region_city,
                      country: c.country,
                    })}
                  </td>

                  <td className="px-4 py-3 font-medium text-stone-800">
                    {c.provider_name}
                  </td>

                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-semibold">
                      <PawPrint className="h-3 w-3" />
                      {c.pet_name} ({c.pet_type || "Dog"})
                    </span>
                  </td>

                  <td className="px-4 py-3 text-right font-bold text-stone-900">
                    {c.total_bookings}
                  </td>

                  <td className="px-4 py-3 text-stone-600">
                    {c.last_booking_date ?? "—"}
                  </td>

                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleExportClientJson(c)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-[11px] font-semibold text-stone-700 cursor-pointer"
                        title="Export client personal data (JSON)"
                      >
                        <FileJson className="h-3 w-3 text-teal-600" />
                        Export
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDeleteClientData(c)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-[11px] font-semibold text-rose-700 cursor-pointer"
                        title="Delete client data & bookings"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <AdminNav adminEmail={adminEmail} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-stone-900 flex items-center gap-2">
              <Users className="h-6 w-6 text-teal-600" />
              Clients Directory (Admin Only)
            </h1>
            <p className="mt-1 text-sm text-stone-600">
              Grouped by <strong>Country → Region/City → Provider</strong>.
              Never visible to other providers. Supports masked reveal, CSV
              export, and privacy data export/deletion requests.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() => handleExportCsv(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 disabled:opacity-50 text-xs font-bold text-stone-800 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-teal-600" />
              Export CSV (Masked)
            </button>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() => handleExportCsv(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV (Full Admin)
            </button>
          </div>
        </div>

        {feedback?.error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-800">
            {feedback.error}
          </div>
        )}
        {feedback?.success && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
            {feedback.success}
          </div>
        )}

        {/* Filter bar */}
        <div className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-4 w-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search client, pet, shop, city, country..."
              className="w-full rounded-xl border border-stone-300 pl-9 pr-3 py-2 text-sm text-stone-900"
            />
          </div>

          <select
            aria-label="Filter clients by country"
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setRegionFilter("all");
            }}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
          >
            <option value="all">All countries ({countries.length})</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter clients by region or city"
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

          <select
            aria-label="Filter clients by provider"
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900"
          >
            <option value="all">All providers</option>
            {providers.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-stone-200 p-0.5 bg-stone-50 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode("grouped")}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                viewMode === "grouped"
                  ? "bg-teal-600 text-white"
                  : "text-stone-600"
              }`}
            >
              Grouped
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                viewMode === "table"
                  ? "bg-teal-600 text-white"
                  : "text-stone-600"
              }`}
            >
              Flat Table
            </button>
          </div>
        </div>

        {/* Clients Content */}
        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-sm text-stone-500">
            No clients match the selected filters.
          </div>
        ) : viewMode === "table" ? (
          <section className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
            {renderClientTable(filtered)}
          </section>
        ) : (
          <div className="space-y-5">
            {groupedTree.map((countryGroup) => (
              <section
                key={countryGroup.country}
                className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden"
              >
                <div className="bg-stone-900 text-white px-5 py-3 flex items-center justify-between">
                  <div className="font-bold text-sm flex items-center gap-2">
                    <Globe className="h-4 w-4 text-teal-400" />
                    {countryGroup.country}
                  </div>
                  <span className="text-xs font-semibold text-stone-300">
                    {countryGroup.totalClients}{" "}
                    {countryGroup.totalClients === 1 ? "client" : "clients"}
                  </span>
                </div>

                <div className="divide-y divide-stone-200">
                  {countryGroup.regions.map((regionGroup) => (
                    <div key={regionGroup.regionCity} className="p-4 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-bold uppercase tracking-wider text-teal-800 flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-teal-600" />
                          {regionGroup.regionCity}
                        </div>
                        <span className="text-xs font-semibold text-stone-500">
                          {regionGroup.totalClients}{" "}
                          {regionGroup.totalClients === 1 ? "client" : "clients"}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {regionGroup.providers.map((provGroup) => (
                          <div
                            key={provGroup.providerId}
                            className="rounded-xl border border-stone-200 overflow-hidden"
                          >
                            <div className="bg-stone-50 px-4 py-2.5 border-b border-stone-200 flex items-center justify-between">
                              <div className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                                <Building2 className="h-3.5 w-3.5 text-teal-600" />
                                {provGroup.providerName}
                              </div>
                              <span className="text-[11px] font-semibold text-stone-600">
                                {provGroup.clients.length}{" "}
                                {provGroup.clients.length === 1
                                  ? "client"
                                  : "clients"}
                              </span>
                            </div>

                            {renderClientTable(provGroup.clients)}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* Recent Privacy & Export Audit Log */}
        <section className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
              <History className="h-4 w-4 text-teal-600" />
              Recent Admin Privacy Audit Log
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Audited
            </span>
          </div>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-stone-500">No audit entries yet.</p>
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
