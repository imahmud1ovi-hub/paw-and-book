/**
 * Pure privacy, PII masking, grouping, directory filtering, and CSV export helpers
 * for Admin Providers, Admin Clients, and Public Directory.
 */

export function maskPhone(phone: string | null | undefined): string {
  const clean = (phone ?? "").trim();
  if (!clean) return "—";
  const digits = clean.replace(/\D/g, "");
  if (digits.length <= 4) return "••••";
  const prefix = clean.startsWith("+") ? clean.slice(0, 4) : clean.slice(0, 2);
  const last2 = digits.slice(-2);
  return `${prefix} •••• ••${last2}`;
}

export function maskEmail(email: string | null | undefined): string {
  const clean = (email ?? "").trim();
  if (!clean || !clean.includes("@")) return "—";
  const [local, domain] = clean.split("@");
  if (!local || !domain) return "—";
  const visibleLocal =
    local.length <= 2 ? `${local[0]}•` : `${local.slice(0, 2)}•••`;
  return `${visibleLocal}@${domain}`;
}

export function formatLocationLabel(params: {
  area?: string | null;
  regionCity?: string | null;
  country?: string | null;
}): string {
  const parts = [params.area, params.regionCity, params.country]
    .map((p) => (p ?? "").trim())
    .filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Location not set";
}

export function formatAggregateCountLabel(params: {
  count: number;
  regionCity?: string | null;
  country?: string | null;
}): string {
  const city = (params.regionCity ?? "").trim();
  const country = (params.country ?? "").trim();
  const noun = params.count === 1 ? "provider" : "providers";
  if (city && country) {
    return `${params.count} ${noun} in ${city}, ${country}`;
  }
  if (city) {
    return `${params.count} ${noun} in ${city}`;
  }
  if (country) {
    return `${params.count} ${noun} in ${country}`;
  }
  return `${params.count} ${noun} on Paw&Book`;
}

export type PublicDirectoryProviderInput = {
  id: string;
  name: string;
  slug: string;
  country?: string;
  region_city?: string;
  area?: string;
  shop_phone?: string;
  owner_email?: string;
  notification_email?: string;
  map_address?: string;
  public_listing_opt_in: boolean;
  publish_phone_opt_in: boolean;
};

export type SanitizedPublicProvider = {
  id: string;
  name: string;
  slug: string;
  country: string;
  region_city: string;
  area: string;
  public_phone: string;
};

/**
 * Pure privacy filter used in tests & UI defense-in-depth:
 * - Excludes any provider with public_listing_opt_in !== true
 * - Excludes shop_phone unless publish_phone_opt_in === true
 * - Never includes personal email or exact home address
 */
export function filterPublicDirectoryProviders(
  providers: PublicDirectoryProviderInput[]
): SanitizedPublicProvider[] {
  return providers
    .filter((p) => p.public_listing_opt_in === true)
    .map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      country: (p.country ?? "").trim(),
      region_city: (p.region_city ?? "").trim(),
      area: (p.area ?? "").trim(),
      public_phone:
        p.publish_phone_opt_in === true ? (p.shop_phone ?? "").trim() : "",
    }));
}

export type AdminClientRow = {
  customer_id: string;
  client_name: string;
  phone: string;
  email: string;
  country: string;
  region_city: string;
  area: string;
  provider_id: string;
  provider_name: string;
  provider_slug: string;
  pet_name: string;
  pet_type: string;
  total_bookings: number;
  last_booking_date: string | null;
  created_at: string;
};

export type GroupedClientsTree = Array<{
  country: string;
  totalClients: number;
  regions: Array<{
    regionCity: string;
    totalClients: number;
    providers: Array<{
      providerId: string;
      providerName: string;
      providerSlug: string;
      clients: AdminClientRow[];
    }>;
  }>;
}>;

export function groupClientsByLocationAndProvider(
  clients: AdminClientRow[]
): GroupedClientsTree {
  const countryMap = new Map<
    string,
    Map<
      string,
      Map<
        string,
        {
          providerId: string;
          providerName: string;
          providerSlug: string;
          clients: AdminClientRow[];
        }
      >
    >
  >();

  for (const row of clients) {
    const country = row.country.trim() || "Unspecified Country";
    const region = row.region_city.trim() || "Unspecified City / Region";
    const provKey = row.provider_id;

    if (!countryMap.has(country)) countryMap.set(country, new Map());
    const regionMap = countryMap.get(country)!;
    if (!regionMap.has(region)) regionMap.set(region, new Map());
    const provMap = regionMap.get(region)!;

    if (!provMap.has(provKey)) {
      provMap.set(provKey, {
        providerId: row.provider_id,
        providerName: row.provider_name,
        providerSlug: row.provider_slug,
        clients: [],
      });
    }
    provMap.get(provKey)!.clients.push(row);
  }

  return Array.from(countryMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([country, regionMap]) => {
      const regions = Array.from(regionMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([regionCity, provMap]) => {
          const providers = Array.from(provMap.values()).sort((a, b) =>
            a.providerName.localeCompare(b.providerName)
          );
          const totalClients = providers.reduce(
            (sum, p) => sum + p.clients.length,
            0
          );
          return { regionCity, totalClients, providers };
        });

      const totalClients = regions.reduce((sum, r) => sum + r.totalClients, 0);
      return { country, totalClients, regions };
    });
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  // Prevent CSV formula injection in Excel/Sheets
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function buildAdminClientsCsv(
  clients: AdminClientRow[],
  options: { includeFullContact?: boolean } = {}
): string {
  const header = [
    "Client Name",
    "Phone",
    "Email",
    "Country",
    "Region/City",
    "Area",
    "Provider Shop",
    "Pet Name",
    "Pet Type",
    "Total Bookings",
    "Last Booking Date",
  ];

  const lines = [header.map(escapeCsvCell).join(",")];

  for (const row of clients) {
    lines.push(
      [
        row.client_name,
        options.includeFullContact ? row.phone : maskPhone(row.phone),
        options.includeFullContact ? row.email : maskEmail(row.email),
        row.country || "Unspecified",
        row.region_city || "Unspecified",
        row.area || "",
        row.provider_name,
        row.pet_name,
        row.pet_type,
        row.total_bookings,
        row.last_booking_date ?? "",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  return lines.join("\r\n");
}
