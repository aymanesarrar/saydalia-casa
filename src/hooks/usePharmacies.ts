import { useEffect, useState } from "react";
import { CASABLANCA_DEFAULT_CENTER } from "../data/quartierZones";
import type {
  CityOption,
  GardeShift,
  MoroccoCitiesDataset,
  MoroccoCityRaw,
  PharmacyDataset,
  PharmacyRecord,
} from "../types/pharmacy";

export function normalizeCityGardes(
  city: MoroccoCityRaw,
  gardeDate: string
): PharmacyRecord[] {
  return (city.gardes ?? []).map((g, idx) => ({
    id: `${city.slug.toUpperCase()}-${String(idx + 1).padStart(3, "0")}`,
    name: g.name,
    name_ar: "",
    category: "pharmacy_de_garde",
    garde_shift: (g.garde_shift || "Garde") as GardeShift,
    garde_date: gardeDate,
    garde_sources: g.garde_sources || "",
    quartier: g.quartier || city.name_fr,
    address: g.address || city.name_fr,
    city: city.name_fr,
    phone: g.phone || "",
    lat: g.lat ?? null,
    lon: g.lon ?? null,
    has_exact_gps: g.lat != null && g.lon != null,
    google_maps_url: g.google_maps_url,
    sources: g.garde_sources || "",
    source_url: "",
  }));
}

export function usePharmacies() {
  const [data, setData] = useState<PharmacyDataset | null>(null);
  const [cities, setCities] = useState<CityOption[]>([
    {
      slug: "casablanca",
      nameFr: "Casablanca",
      nameAr: "الدار البيضاء",
      center: CASABLANCA_DEFAULT_CENTER,
      gardeCount: 0,
      totalCount: 0,
      hasFullDirectory: true,
    },
  ]);
  const [recordsByCity, setRecordsByCity] = useState<
    Record<string, PharmacyRecord[]>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const casaReq = fetch("/data/casablanca_pharmacies.json", {
      signal: controller.signal,
    }).then((res) => {
      if (!res.ok) {
        throw new Error(`Impossible de charger les données (${res.status})`);
      }
      return res.json() as Promise<PharmacyDataset>;
    });

    const moroccoReq = fetch("/data/morocco_cities_garde.json", {
      signal: controller.signal,
    })
      .then((res) =>
        res.ok ? (res.json() as Promise<MoroccoCitiesDataset>) : null
      )
      .catch(() => null);

    Promise.all([casaReq, moroccoReq])
      .then(([casaJson, moroccoJson]) => {
        setData(casaJson);
        const casaGardeCount =
          casaJson.metadata?.by_category?.pharmacy_de_garde ??
          casaJson.records.filter((r) => r.category === "pharmacy_de_garde")
            .length;

        const cityList: CityOption[] = [
          {
            slug: "casablanca",
            nameFr: "Casablanca",
            nameAr: "الدار البيضاء",
            center: CASABLANCA_DEFAULT_CENTER,
            gardeCount: casaGardeCount,
            totalCount: casaJson.records.length,
            hasFullDirectory: true,
          },
        ];

        const byCity: Record<string, PharmacyRecord[]> = {
          casablanca: casaJson.records,
        };

        if (moroccoJson?.cities?.length) {
          const gDate =
            moroccoJson.garde_date || casaJson.metadata?.garde_date || "";
          for (const c of moroccoJson.cities) {
            const normalized = normalizeCityGardes(c, gDate);
            cityList.push({
              slug: c.slug,
              nameFr: c.name_fr,
              nameAr: c.name_ar,
              center: c.center,
              gardeCount: normalized.length,
              totalCount: normalized.length,
              hasFullDirectory: false,
            });
            byCity[c.slug] = normalized;
          }
        }

        setCities(cityList);
        setRecordsByCity(byCity);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Erreur de chargement des données."
        );
        setLoading(false);
      });

    return () => controller.abort();
  }, []);

  return { data, cities, recordsByCity, loading, error };
}
