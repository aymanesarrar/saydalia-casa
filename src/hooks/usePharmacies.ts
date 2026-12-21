import { useEffect, useState } from "react";
import type { PharmacyDataset } from "../types/pharmacy";

export function usePharmacies() {
  const [data, setData] = useState<PharmacyDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetch("/data/casablanca_pharmacies.json", { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Impossible de charger les données (${res.status})`);
        }
        return res.json() as Promise<PharmacyDataset>;
      })
      .then((json) => {
        setData(json);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Erreur de chargement des données."
        );
        setLoading(false);
      });

    return () => controller.abort();
  }, []);

  return { data, loading, error };
}
