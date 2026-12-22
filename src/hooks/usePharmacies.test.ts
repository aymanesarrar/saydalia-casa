import { describe, expect, it } from "vitest";
import {
  normalizeCityGardes,
  normalizeCityParapharmacies,
} from "./usePharmacies";
import type {
  MoroccoCityRaw,
  MoroccoParapharmacyCityRaw,
} from "../types/pharmacy";

describe("usePharmacies national normalizers", () => {
  it("normalizes national city garde records with defaults and GPS flag", () => {
    const city: MoroccoCityRaw = {
      slug: "rabat",
      name_fr: "Rabat",
      name_ar: "الرباط",
      center: [34.0209, -6.8416],
      garde_count: 2,
      gardes: [
        {
          name: "Pharmacie Agdal",
          garde_shift: "24h/24",
          garde_sources: "Pharmap",
          quartier: "Agdal",
          address: "Avenue Fal Ould Oumeir, Agdal",
          phone: "05 37 67 11 22",
          lat: 33.9981,
          lon: -6.8482,
          google_maps_url: "https://www.google.com/maps/search/?api=1&query=33.9981,-6.8482",
        },
        {
          name: "Pharmacie Hassan",
          garde_shift: "",
          garde_sources: "",
          quartier: "",
          address: "",
          phone: "",
          lat: null,
          lon: null,
          google_maps_url: "https://www.google.com/maps/search/?api=1&query=Rabat",
        },
      ],
    };

    const res = normalizeCityGardes(city, "2026-12-22");
    expect(res).toHaveLength(2);
    expect(res[0]).toMatchObject({
      id: "RABAT-001",
      name: "Pharmacie Agdal",
      category: "pharmacy_de_garde",
      garde_shift: "24h/24",
      garde_date: "2026-12-22",
      quartier: "Agdal",
      city: "Rabat",
      has_exact_gps: true,
    });
    expect(res[1]).toMatchObject({
      id: "RABAT-002",
      garde_shift: "Garde",
      quartier: "Rabat",
      address: "Rabat",
      city: "Rabat",
      has_exact_gps: false,
    });
  });

  it("normalizes national city parapharmacies into PharmacyRecord entries", () => {
    const city: MoroccoParapharmacyCityRaw = {
      slug: "rabat",
      name_fr: "Rabat",
      name_ar: "الرباط",
      center: [34.0209, -6.8416],
      count: 2,
      parapharmacies: [
        {
          id: "PARA-RABAT-001",
          name: "Parapharmacie Didoucha - Rabat",
          quartier: "Océan",
          address: "11, avenue Abdelkrim Al Khattabi",
          phone: "06 10 37 26 23",
          website: "https://example.ma",
          lat: null,
          lon: null,
          google_maps_url: "https://www.google.com/maps/search/?api=1&query=Rabat",
          sources: "ag_pharmacies",
          city_slug: "rabat",
          city_fr: "Rabat",
          city_ar: "الرباط",
        },
        {
          id: "",
          name: "Para Jeunesse",
          quartier: "",
          address: "",
          phone: "",
          lat: 34.01,
          lon: -6.84,
          google_maps_url: "https://www.google.com/maps/search/?api=1&query=34.01,-6.84",
          sources: "marocannuaire_parapharmacie",
          city_slug: "rabat",
          city_fr: "Rabat",
          city_ar: "الرباط",
        },
      ],
    };

    const res = normalizeCityParapharmacies(city);
    expect(res).toHaveLength(2);
    expect(res[0]).toMatchObject({
      id: "PARA-RABAT-001",
      name: "Parapharmacie Didoucha - Rabat",
      category: "parapharmacy",
      garde_shift: "",
      garde_date: "",
      quartier: "Océan",
      city: "Rabat",
      has_exact_gps: false,
      source_url: "https://example.ma",
    });
    expect(res[1]).toMatchObject({
      id: "PARA-RABAT-002",
      category: "parapharmacy",
      quartier: "Rabat",
      address: "Rabat",
      has_exact_gps: true,
    });
  });
});
