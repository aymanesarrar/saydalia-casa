import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildWhatsAppShareUrl,
  getOutboundMetrics,
  trackOutboundClick,
} from "./analytics";
import { normalizeCityGardes } from "../hooks/usePharmacies";

const memoryStorage = new Map<string, string>();

const mockLocalStorage = {
  getItem: (k: string) => memoryStorage.get(k) ?? null,
  setItem: (k: string, v: string) => {
    memoryStorage.set(k, v);
  },
  removeItem: (k: string) => {
    memoryStorage.delete(k);
  },
  clear: () => {
    memoryStorage.clear();
  },
};

describe("analytics & WhatsApp share helpers", () => {
  beforeEach(() => {
    memoryStorage.clear();
    (globalThis as unknown as { window?: unknown }).window = {
      localStorage: mockLocalStorage,
      dataLayer: [] as unknown[],
    };
  });

  it("tracks outbound clicks by action, category, and quartier and pushes to dataLayer", () => {
    trackOutboundClick("call", {
      id: "CASA-0001",
      category: "pharmacy_de_garde",
      quartier: "Maârif",
    });
    const snap = trackOutboundClick("whatsapp_share", {
      id: "CASA-0002",
      category: "parapharmacy",
      quartier: "Maârif",
    });

    expect(snap.total).toBe(2);
    expect(snap.byAction.call).toBe(1);
    expect(snap.byAction.whatsapp_share).toBe(1);
    expect(snap.byCategory.pharmacy_de_garde).toBe(1);
    expect(snap.byCategory.parapharmacy).toBe(1);
    expect(snap.byQuartier["Maârif"]).toBe(2);

    const persisted = getOutboundMetrics();
    expect(persisted.total).toBe(2);

    const dl = (globalThis as unknown as { window: { dataLayer: unknown[] } })
      .window.dataLayer;
    expect(dl).toHaveLength(2);
  });

  it("dispatches Vercel Web Analytics event via window.va when available", () => {
    const vaMock = vi.fn();
    (globalThis as unknown as { window: { va?: unknown } }).window.va = vaMock;

    trackOutboundClick("google_maps", {
      id: "CASA-0009",
      category: "pharmacy_de_garde",
      quartier: "Gauthier",
    });

    expect(vaMock).toHaveBeenCalledTimes(1);
    expect(vaMock).toHaveBeenCalledWith("event", {
      name: "outbound_click",
      data: {
        action: "google_maps",
        category: "pharmacy_de_garde",
        quartier: "Gauthier",
      },
    });
  });

  it("builds a clean WhatsApp share URL with phone, address, and Maps link", () => {
    const url = buildWhatsAppShareUrl({
      name: "Pharmacie Al Amal",
      category: "pharmacy_de_garde",
      garde_shift: "24h/24",
      quartier: "Bourgogne",
      address: "12 Bd Bourgogne, Casablanca",
      phone: "05 22 36 10 20",
      google_maps_url: "https://www.google.com/maps/search/?api=1&query=33.59,-7.63",
    });

    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    const decoded = decodeURIComponent(url.replace("https://wa.me/?text=", ""));
    expect(decoded).toContain("Pharmacie Al Amal");
    expect(decoded).toContain("24h/24");
    expect(decoded).toContain("05 22 36 10 20");
    expect(decoded).toContain("google.com/maps");
    expect(decoded).toContain("Pharmacie24.ma");
  });

  it("normalizes national city garde records with city name & GPS flags", () => {
    const records = normalizeCityGardes(
      {
        slug: "rabat",
        name_fr: "Rabat",
        name_ar: "الرباط",
        center: [34.0209, -6.8416],
        garde_count: 1,
        gardes: [
          {
            name: "Pharmacie Agdal",
            garde_shift: "24h/24",
            garde_sources: "Pharmap",
            quartier: "Agdal",
            address: "Av Fal Ould Oumeir, Rabat",
            phone: "05 37 68 10 10",
            lat: 34.001,
            lon: -6.848,
            google_maps_url: "https://www.google.com/maps/search/?api=1&query=34.001,-6.848",
          },
        ],
      },
      "2026-12-22"
    );

    expect(records).toHaveLength(1);
    expect(records[0].id).toBe("RABAT-001");
    expect(records[0].city).toBe("Rabat");
    expect(records[0].category).toBe("pharmacy_de_garde");
    expect(records[0].has_exact_gps).toBe(true);

    const shareUrl = buildWhatsAppShareUrl(records[0]);
    expect(decodeURIComponent(shareUrl)).toContain("Agdal, Rabat");
  });
});
