import type {
  EnrichedPharmacy,
  FilterState,
  PharmacyCategory,
  PharmacyRecord,
  UserCoordinates,
} from "../types/pharmacy";

const SHIFT_PRIORITY: Record<string, number> = {
  "24h/24": 1,
  Nuit: 2,
  "Jour (9h-23h)": 3,
  Garde: 4,
};

const CATEGORY_PRIORITY: Record<PharmacyCategory, number> = {
  pharmacy_de_garde: 0,
  parapharmacy: 1,
  pharmacy: 2,
};

/** Normalize French/Arabic/Latin strings for forgiving, accent-insensitive search. */
export function normalizeText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’\-_.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Haversine distance in kilometers between two WGS84 coordinates. */
export function distanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(km: number | null): string {
  if (km == null) return "";
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

function findNearestByCategory(
  records: PharmacyRecord[],
  userCoords: UserCoordinates,
  category: PharmacyCategory
): EnrichedPharmacy | null {
  let best: EnrichedPharmacy | null = null;
  for (const r of records) {
    if (r.category !== category) continue;
    if (r.lat == null || r.lon == null) continue;
    const dist = distanceKm(userCoords.lat, userCoords.lon, r.lat, r.lon);
    if (best === null || dist < (best.distanceKm ?? Infinity)) {
      best = { ...r, distanceKm: dist };
    }
  }
  return best;
}

/** Find the closest pharmacy_de_garde with valid WGS84 coordinates. */
export function findNearestGarde(
  records: PharmacyRecord[],
  userCoords: UserCoordinates
): EnrichedPharmacy | null {
  return findNearestByCategory(records, userCoords, "pharmacy_de_garde");
}

/** Find the closest parapharmacy with valid WGS84 coordinates. */
export function findNearestParapharmacy(
  records: PharmacyRecord[],
  userCoords: UserCoordinates
): EnrichedPharmacy | null {
  return findNearestByCategory(records, userCoords, "parapharmacy");
}

export function buildWazeUrl(record: PharmacyRecord): string {
  if (record.lat != null && record.lon != null) {
    return `https://waze.com/ul?ll=${record.lat.toFixed(6)},${record.lon.toFixed(6)}&navigate=yes`;
  }
  const q = encodeURIComponent(`${record.name}, ${record.address}, Casablanca`);
  return `https://waze.com/ul?q=${q}&navigate=yes`;
}

export function matchesSearch(record: PharmacyRecord, query: string): boolean {
  const trimmed = normalizeText(query);
  if (!trimmed) return true;
  const haystack = normalizeText(
    `${record.name} ${record.name_ar} ${record.quartier} ${record.address} ${record.phone} ${record.garde_shift}`
  );
  // All space-separated tokens must appear (so "maarif 24h" or "ain chock raji" works!)
  const tokens = trimmed.split(" ").filter(Boolean);
  return tokens.every((tok) => haystack.includes(tok));
}

export function filterAndSortPharmacies(
  records: PharmacyRecord[],
  filters: FilterState,
  favorites: ReadonlySet<string>,
  userCoords: UserCoordinates | null
): EnrichedPharmacy[] {
  const quartierSet =
    filters.quartiers.length > 0 ? new Set(filters.quartiers) : null;

  const filtered: EnrichedPharmacy[] = [];

  for (const r of records) {
    if (filters.category !== "all" && r.category !== filters.category) continue;
    if (filters.shift !== "all" && r.garde_shift !== filters.shift) continue;
    if (quartierSet && !quartierSet.has(r.quartier)) continue;
    if (filters.gpsOnly && !r.has_exact_gps) continue;
    if (filters.favoritesOnly && !favorites.has(r.id)) continue;
    if (!matchesSearch(r, filters.search)) continue;

    const dist =
      userCoords && r.lat != null && r.lon != null
        ? distanceKm(userCoords.lat, userCoords.lon, r.lat, r.lon)
        : null;

    filtered.push({ ...r, distanceKm: dist });
  }

  filtered.sort((a, b) => {
    if (filters.sort === "distance") {
      if (a.distanceKm != null && b.distanceKm != null) {
        return a.distanceKm - b.distanceKm;
      }
      if (a.distanceKm != null) return -1;
      if (b.distanceKm != null) return 1;
    }

    if (filters.sort === "name") {
      return a.name.localeCompare(b.name, "fr", { sensitivity: "base" });
    }

    if (filters.sort === "quartier") {
      const qa = a.quartier === "Casablanca" ? "ZZZ" : a.quartier;
      const qb = b.quartier === "Casablanca" ? "ZZZ" : b.quartier;
      const cmp = qa.localeCompare(qb, "fr", { sensitivity: "base" });
      if (cmp !== 0) return cmp;
      return a.name.localeCompare(b.name, "fr", { sensitivity: "base" });
    }

    // Default "relevance": Garde (24h -> Nuit -> Jour) first, then Distance if known, then Parapharmacy/Pharmacy
    const catDiff = CATEGORY_PRIORITY[a.category] - CATEGORY_PRIORITY[b.category];
    if (catDiff !== 0) return catDiff;

    if (a.category === "pharmacy_de_garde") {
      const shDiff =
        (SHIFT_PRIORITY[a.garde_shift] ?? 9) -
        (SHIFT_PRIORITY[b.garde_shift] ?? 9);
      if (shDiff !== 0) return shDiff;
    }

    if (a.distanceKm != null && b.distanceKm != null) {
      return a.distanceKm - b.distanceKm;
    }

    return a.name.localeCompare(b.name, "fr", { sensitivity: "base" });
  });

  return filtered;
}

/**
 * Counts how many listings exist in each quartier under the current
 * category / shift / search / gps / favorites filters (excluding quartier filter itself,
 * so multi-select stays discoverable and accurate).
 */
export function computeQuartierCounts(
  records: PharmacyRecord[],
  filters: FilterState,
  favorites: ReadonlySet<string>
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const r of records) {
    if (filters.category !== "all" && r.category !== filters.category) continue;
    if (filters.shift !== "all" && r.garde_shift !== filters.shift) continue;
    if (filters.gpsOnly && !r.has_exact_gps) continue;
    if (filters.favoritesOnly && !favorites.has(r.id)) continue;
    if (!matchesSearch(r, filters.search)) continue;
    counts.set(r.quartier, (counts.get(r.quartier) ?? 0) + 1);
  }
  return counts;
}

/** Counts per category under the active quartier + search + gps + favorites scope. */
export function computeCategoryCounts(
  records: PharmacyRecord[],
  filters: FilterState,
  favorites: ReadonlySet<string>
): Record<"all" | PharmacyCategory, number> {
  const quartierSet =
    filters.quartiers.length > 0 ? new Set(filters.quartiers) : null;
  const res: Record<"all" | PharmacyCategory, number> = {
    all: 0,
    pharmacy_de_garde: 0,
    parapharmacy: 0,
    pharmacy: 0,
  };
  for (const r of records) {
    if (quartierSet && !quartierSet.has(r.quartier)) continue;
    if (filters.gpsOnly && !r.has_exact_gps) continue;
    if (filters.favoritesOnly && !favorites.has(r.id)) continue;
    if (!matchesSearch(r, filters.search)) continue;
    res.all += 1;
    res[r.category] += 1;
  }
  return res;
}

/** Serialize filtered records into RFC-4180 UTF-8 CSV (with Excel BOM). */
export function recordsToCsv(records: EnrichedPharmacy[]): string {
  const headers = [
    "id",
    "name",
    "category",
    "garde_shift",
    "garde_date",
    "garde_sources",
    "quartier",
    "address",
    "phone",
    "lat",
    "lon",
    "distance_km",
    "google_maps_url",
    "sources",
  ];
  const esc = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const rows = records.map((r) =>
    [
      r.id,
      r.name,
      r.category,
      r.garde_shift,
      r.garde_date,
      r.garde_sources,
      r.quartier,
      r.address,
      r.phone,
      r.lat ?? "",
      r.lon ?? "",
      r.distanceKm != null ? r.distanceKm.toFixed(2) : "",
      r.google_maps_url,
      r.sources,
    ]
      .map(esc)
      .join(",")
  );
  return "\ufeff" + [headers.join(","), ...rows].join("\n");
}
