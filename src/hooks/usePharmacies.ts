import { useEffect, useState } from "react";
import { CASABLANCA_DEFAULT_CENTER } from "../data/quartierZones";
import type {
  CityOption,
  GardeShift,
  MoroccoCitiesDataset,
  MoroccoCityRaw,
  MoroccoParapharmaciesDataset,
  MoroccoParapharmacyCityRaw,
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

export function normalizeCityParapharmacies(
  city: MoroccoParapharmacyCityRaw
): PharmacyRecord[] {
  return (city.parapharmacies ?? []).map((p, idx) => ({
    id:
      p.id ||
      `PARA-${city.slug.toUpperCase()}-${String(idx + 1).padStart(3, "0")}`,
    name: p.name,
    name_ar: "",
    category: "parapharmacy",
    garde_shift: "",
    garde_date: "",
    garde_sources: "",
    quartier: p.quartier || city.name_fr,
    address: p.address || city.name_fr,
    city: p.city_fr || city.name_fr,
    phone: p.phone || "",
    lat: p.lat ?? null,
    lon: p.lon ?? null,
    has_exact_gps: p.lat != null && p.lon != null,
    google_maps_url: p.google_maps_url,
    sources: p.sources || "",
    source_url: p.website || "",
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

    const paraReq = fetch("/data/morocco_parapharmacies.json", {
      signal: controller.signal,
    })
      .then((res) =>
        res.ok ? (res.json() as Promise<MoroccoParapharmaciesDataset>) : null
      )
      .catch(() => null);

    Promise.all([casaReq, moroccoReq, paraReq])
      .then(([casaJson, moroccoJson, paraJson]) => {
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

        if (paraJson?.cities?.length) {
          for (const pc of paraJson.cities) {
            const normalizedParas = normalizeCityParapharmacies(pc);
            if (!normalizedParas.length) continue;
            if (byCity[pc.slug]) {
              byCity[pc.slug] = [...byCity[pc.slug], ...normalizedParas];
              const existingCity = cityList.find((c) => c.slug === pc.slug);
              if (existingCity) {
                existingCity.totalCount += normalizedParas.length;
              }
            } else {
              cityList.push({
                slug: pc.slug,
                nameFr: pc.name_fr,
                nameAr: pc.name_ar,
                center: pc.center,
                gardeCount: 0,
                totalCount: normalizedParas.length,
                hasFullDirectory: false,
              });
              byCity[pc.slug] = normalizedParas;
            }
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
