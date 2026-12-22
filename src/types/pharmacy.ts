export type PharmacyCategory =
  | "pharmacy_de_garde"
  | "parapharmacy"
  | "pharmacy";

export type CategoryFilter = "all" | PharmacyCategory;

export type GardeShift = "" | "24h/24" | "Nuit" | "Jour (9h-23h)" | "Garde";

export type ShiftFilter = "all" | "24h/24" | "Nuit" | "Jour (9h-23h)" | "Garde";

export type SortMode = "relevance" | "distance" | "quartier" | "name";

export interface PharmacyRecord {
  id: string;
  name: string;
  name_ar: string;
  category: PharmacyCategory;
  garde_shift: GardeShift;
  garde_date: string;
  garde_sources: string;
  quartier: string;
  address: string;
  city: string;
  phone: string;
  lat: number | null;
  lon: number | null;
  has_exact_gps: boolean;
  google_maps_url: string;
  sources: string;
  source_url: string;
}

export interface DatasetMetadata {
  generated_at_utc: string;
  garde_date: string;
  city: string;
  total_records: number;
  by_category: Record<PharmacyCategory, number>;
  garde_shifts_today: Record<string, number>;
  with_exact_gps: {
    total: number;
    by_category: Record<PharmacyCategory, number>;
  };
  with_phone: number;
  with_street_or_quartier_address: number;
  with_google_maps_url: number;
  top_20_quartiers: Array<{ quartier: string; count: number }>;
  sources_used: string[];
}

export interface PharmacyDataset {
  metadata: DatasetMetadata;
  records: PharmacyRecord[];
}

export interface UserCoordinates {
  lat: number;
  lon: number;
  accuracy?: number;
}

export interface EnrichedPharmacy extends PharmacyRecord {
  distanceKm: number | null;
}

export interface FilterState {
  search: string;
  category: CategoryFilter;
  shift: ShiftFilter;
  quartiers: string[];
  gpsOnly: boolean;
  favoritesOnly: boolean;
  sort: SortMode;
}

export interface MoroccoCityGardeRaw {
  name: string;
  garde_shift: GardeShift;
  garde_sources: string;
  quartier: string;
  address: string;
  phone: string;
  lat: number | null;
  lon: number | null;
  google_maps_url: string;
}

export interface MoroccoCityRaw {
  slug: string;
  name_fr: string;
  name_ar: string;
  center: [number, number];
  garde_count: number;
  gardes: MoroccoCityGardeRaw[];
}

export interface MoroccoCitiesDataset {
  generated_at_utc: string;
  garde_date: string;
  cities_count: number;
  total_garde_outside_casablanca: number;
  cities: MoroccoCityRaw[];
}

export interface MoroccoParapharmacyRaw {
  id: string;
  name: string;
  quartier: string;
  address: string;
  phone: string;
  website?: string;
  lat: number | null;
  lon: number | null;
  google_maps_url: string;
  sources: string;
  city_slug: string;
  city_fr: string;
  city_ar: string;
}

export interface MoroccoParapharmacyCityRaw {
  slug: string;
  name_fr: string;
  name_ar: string;
  center: [number, number];
  count: number;
  parapharmacies: MoroccoParapharmacyRaw[];
}

export interface MoroccoParapharmaciesDataset {
  generated_at_utc: string;
  cities_count: number;
  total_parapharmacies_outside_casablanca: number;
  cities: MoroccoParapharmacyCityRaw[];
}

export interface CityOption {
  slug: string;
  nameFr: string;
  nameAr: string;
  center: [number, number];
  gardeCount: number;
  totalCount: number;
  hasFullDirectory: boolean;
}
