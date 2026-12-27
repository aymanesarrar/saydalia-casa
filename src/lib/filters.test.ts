import { describe, expect, it } from "vitest";
import {
  computeCategoryCounts,
  computeQuartierCounts,
  distanceKm,
  filterAndSortPharmacies,
  findNearestGarde,
  findNearestParapharmacy,
  normalizeText,
  recordsToCsv,
} from "./filters";
import type { FilterState, PharmacyRecord } from "../types/pharmacy";

const SAMPLE: PharmacyRecord[] = [
  {
    id: "CASA-0001",
    name: "Pharmacie Aïn Diab",
    name_ar: "",
    category: "pharmacy_de_garde",
    garde_shift: "24h/24",
    garde_date: "2026-12-21",
    garde_sources: "PharmacieGarde24 + Pharmap",
    quartier: "Aïn Diab",
    address: "6 Rue de la Mer Jaune, Corniche",
    city: "Casablanca",
    phone: "05 22 79 80 13",
    lat: 33.5944,
    lon: -7.67646,
    has_exact_gps: true,
    google_maps_url: "https://www.google.com/maps/search/?api=1&query=33.594400,-7.676460",
    sources: "Annuaire-Gratuit",
    source_url: "",
  },
  {
    id: "CASA-0002",
    name: "Anfa Para Shop",
    name_ar: "",
    category: "parapharmacy",
    garde_shift: "",
    garde_date: "",
    garde_sources: "",
    quartier: "Bourgogne",
    address: "31 rue d'Algérie, Quartier Bourgogne",
    city: "Casablanca",
    phone: "05 22 20 11 22",
    lat: 33.597,
    lon: -7.638,
    has_exact_gps: true,
    google_maps_url: "https://www.google.com/maps/search/?api=1&query=33.597000,-7.638000",
    sources: "Telecontact",
    source_url: "",
  },
  {
    id: "CASA-0003",
    name: "Pharmacie Maârif Centrale",
    name_ar: "",
    category: "pharmacy",
    garde_shift: "",
    garde_date: "",
    garde_sources: "",
    quartier: "Maârif",
    address: "Bd Zerktouni, Maârif",
    city: "Casablanca",
    phone: "",
    lat: null,
    lon: null,
    has_exact_gps: false,
    google_maps_url: "https://www.google.com/maps/search/?api=1&query=Maarif",
    sources: "Annuaire-Gratuit",
    source_url: "",
  },
];

const DEFAULT_FILTERS: FilterState = {
  search: "",
  category: "all",
  shift: "all",
  quartiers: [],
  gpsOnly: false,
  favoritesOnly: false,
  sort: "relevance",
};

describe("Saydalia Casa filters & geospatial helpers", () => {
  it("normalizes accents and punctuation for forgiving Casablanca search", () => {
    expect(normalizeText("Aïn Sebaâ · Maârif")).toBe("ain sebaa · maarif");
    expect(normalizeText("Sidi-Maârouf")).toBe("sidi maarouf");
  });

  it("filters by multiple specific quartiers simultaneously", () => {
    const res = filterAndSortPharmacies(
      SAMPLE,
      { ...DEFAULT_FILTERS, quartiers: ["Maârif", "Bourgogne"] },
      new Set(),
      null
    );
    expect(res.map((r) => r.id)).toEqual(["CASA-0002", "CASA-0003"]);
  });

  it("matches multi-token accent-insensitive search queries", () => {
    const res = filterAndSortPharmacies(
      SAMPLE,
      { ...DEFAULT_FILTERS, search: "ain diab 24h" },
      new Set(),
      null
    );
    expect(res).toHaveLength(1);
    expect(res[0].id).toBe("CASA-0001");
  });

  it("computes accurate haversine distance and sorts nearest first", () => {
    const d = distanceKm(33.597, -7.638, 33.5944, -7.67646);
    expect(d).toBeGreaterThan(3.0);
    expect(d).toBeLessThan(4.0);

    const res = filterAndSortPharmacies(
      SAMPLE,
      { ...DEFAULT_FILTERS, sort: "distance" },
      new Set(),
      { lat: 33.5968, lon: -7.6385 }
    );
    expect(res[0].id).toBe("CASA-0002");
    expect(res[1].id).toBe("CASA-0001");
    expect(res[2].distanceKm).toBeNull();
  });

  it("computes scoped quartier & category counts accurately", () => {
    const qCounts = computeQuartierCounts(
      SAMPLE,
      { ...DEFAULT_FILTERS, category: "pharmacy_de_garde" },
      new Set()
    );
    expect(qCounts.get("Aïn Diab")).toBe(1);
    expect(qCounts.get("Maârif")).toBeUndefined();

    const cCounts = computeCategoryCounts(
      SAMPLE,
      { ...DEFAULT_FILTERS, quartiers: ["Maârif"] },
      new Set()
    );
    expect(cCounts).toEqual({
      all: 1,
      pharmacy_de_garde: 0,
      parapharmacy: 0,
      pharmacy: 1,
    });
  });

  it("exports valid UTF-8 BOM CSV escaping quotes", () => {
    const csv = recordsToCsv(
      filterAndSortPharmacies(SAMPLE, DEFAULT_FILTERS, new Set(), null)
    );
    expect(csv.startsWith("\ufeffid,name,category")).toBe(true);
    expect(csv).toContain('"Pharmacie Aïn Diab"');
  });

  it("finds nearest pharmacy_de_garde with valid coordinates and ignores non-garde or null coords", () => {
    const extra: PharmacyRecord[] = [
      ...SAMPLE,
      {
        id: "CASA-GARDE-NULL",
        name: "Pharmacie Sans GPS",
        name_ar: "",
        category: "pharmacy_de_garde",
        garde_shift: "Nuit",
        garde_date: "2026-12-21",
        garde_sources: "Pharmap",
        quartier: "Bourgogne",
        address: "Rue X",
        city: "Casablanca",
        phone: "",
        lat: null,
        lon: null,
        has_exact_gps: false,
        google_maps_url: "https://www.google.com/maps",
        sources: "Pharmap",
        source_url: "",
      },
      {
        id: "CASA-GARDE-NEAR",
        name: "Pharmacie Garde Bourgogne",
        name_ar: "",
        category: "pharmacy_de_garde",
        garde_shift: "24h/24",
        garde_date: "2026-12-21",
        garde_sources: "Pharmap",
        quartier: "Bourgogne",
        address: "Rue Y",
        city: "Casablanca",
        phone: "",
        lat: 33.596,
        lon: -7.639,
        has_exact_gps: true,
        google_maps_url: "https://www.google.com/maps",
        sources: "Pharmap",
        source_url: "",
      },
    ];
    // User is right next to Anfa Para Shop (CASA-0002), but findNearestGarde must pick CASA-GARDE-NEAR
    const nearest = findNearestGarde(extra, { lat: 33.597, lon: -7.638 });
    expect(nearest).not.toBeNull();
    expect(nearest?.id).toBe("CASA-GARDE-NEAR");
    expect(nearest?.distanceKm).toBeGreaterThan(0);
    expect(nearest?.distanceKm).toBeLessThan(0.5);

    // Returns null when no pharmacy_de_garde has coordinates
    expect(
      findNearestGarde(
        extra.filter((r) => r.category !== "pharmacy_de_garde" || r.lat == null),
        { lat: 33.597, lon: -7.638 }
      )
    ).toBeNull();
  });

  it("finds nearest parapharmacy with valid coordinates and ignores non-parapharmacy or null coords", () => {
    const extra: PharmacyRecord[] = [
      ...SAMPLE,
      {
        id: "CASA-PARA-NULL",
        name: "Para Sans GPS",
        name_ar: "",
        category: "parapharmacy",
        garde_shift: "",
        garde_date: "",
        garde_sources: "",
        quartier: "Maârif",
        address: "Rue Z",
        city: "Casablanca",
        phone: "",
        lat: null,
        lon: null,
        has_exact_gps: false,
        google_maps_url: "https://www.google.com/maps",
        sources: "Telecontact",
        source_url: "",
      },
      {
        id: "CASA-PARA-NEAR",
        name: "Para Maârif Proche",
        name_ar: "",
        category: "parapharmacy",
        garde_shift: "",
        garde_date: "",
        garde_sources: "",
        quartier: "Maârif",
        address: "Bd Zerktouni",
        city: "Casablanca",
        phone: "",
        lat: 33.58,
        lon: -7.633,
        has_exact_gps: true,
        google_maps_url: "https://www.google.com/maps",
        sources: "Telecontact",
        source_url: "",
      },
    ];
    // User is in Maârif right next to CASA-PARA-NEAR, closer than CASA-0002 (Bourgogne)
    const nearest = findNearestParapharmacy(extra, { lat: 33.5795, lon: -7.6335 });
    expect(nearest).not.toBeNull();
    expect(nearest?.id).toBe("CASA-PARA-NEAR");
    expect(nearest?.distanceKm).toBeGreaterThan(0);
    expect(nearest?.distanceKm).toBeLessThan(0.5);
  });

  it("returns null from findNearestParapharmacy when no parapharmacy has coordinates", () => {
    const noParaGps = SAMPLE.filter(
      (r) => r.category !== "parapharmacy" || r.lat == null
    );
    expect(findNearestParapharmacy(noParaGps, { lat: 33.597, lon: -7.638 })).toBeNull();
  });
});
