import type { PharmacyCategory, PharmacyRecord } from "../types/pharmacy";

export type OutboundAction =
  | "call"
  | "google_maps"
  | "waze"
  | "whatsapp_share"
  | "copy_address";

export interface OutboundMetricsSnapshot {
  total: number;
  byAction: Record<OutboundAction, number>;
  byCategory: Record<PharmacyCategory, number>;
  byQuartier: Record<string, number>;
  lastUpdated: string;
}

const STORAGE_KEY = "saydalia-casa:metrics:v1";

function emptySnapshot(): OutboundMetricsSnapshot {
  return {
    total: 0,
    byAction: {
      call: 0,
      google_maps: 0,
      waze: 0,
      whatsapp_share: 0,
      copy_address: 0,
    },
    byCategory: {
      pharmacy_de_garde: 0,
      parapharmacy: 0,
      pharmacy: 0,
    },
    byQuartier: {},
    lastUpdated: new Date().toISOString(),
  };
}

export function getOutboundMetrics(): OutboundMetricsSnapshot {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return emptySnapshot();
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptySnapshot();
    const parsed = JSON.parse(raw) as Partial<OutboundMetricsSnapshot>;
    const base = emptySnapshot();
    return {
      total: typeof parsed.total === "number" ? parsed.total : 0,
      byAction: { ...base.byAction, ...(parsed.byAction ?? {}) },
      byCategory: { ...base.byCategory, ...(parsed.byCategory ?? {}) },
      byQuartier: { ...(parsed.byQuartier ?? {}) },
      lastUpdated:
        typeof parsed.lastUpdated === "string"
          ? parsed.lastUpdated
          : base.lastUpdated,
    };
  } catch {
    return emptySnapshot();
  }
}

export function trackOutboundClick(
  action: OutboundAction,
  record: Pick<PharmacyRecord, "id" | "category" | "quartier">
): OutboundMetricsSnapshot {
  const snap = getOutboundMetrics();
  snap.total += 1;
  snap.byAction[action] = (snap.byAction[action] ?? 0) + 1;
  snap.byCategory[record.category] =
    (snap.byCategory[record.category] ?? 0) + 1;
  const q = record.quartier || "Casablanca";
  snap.byQuartier[q] = (snap.byQuartier[q] ?? 0) + 1;
  snap.lastUpdated = new Date().toISOString();

  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snap));
    }
  } catch {
    // Ignore private-browsing / quota storage errors
  }

  try {
    if (typeof window !== "undefined") {
      const w = window as unknown as {
        dataLayer?: unknown[];
        va?: (
          type: "event",
          payload: { name: string; data?: Record<string, string | number | boolean> }
        ) => void;
      };
      if (Array.isArray(w.dataLayer)) {
        w.dataLayer.push({
          event: "pharmacie24_outbound_click",
          action,
          category: record.category,
          quartier: q,
          establishment_id: record.id,
        });
      }
      w.va?.("event", {
        name: "outbound_click",
        data: { action, category: record.category, quartier: q },
      });
    }
  } catch {
    // Never break navigation on analytics push failure
  }

  return snap;
}

export function buildWhatsAppShareUrl(
  record: Pick<
    PharmacyRecord,
    | "name"
    | "category"
    | "garde_shift"
    | "quartier"
    | "address"
    | "phone"
    | "google_maps_url"
  > & { city?: string }
): string {
  const label =
    record.category === "pharmacy_de_garde"
      ? `Pharmacie de garde (${record.garde_shift || "Garde"})`
      : record.category === "parapharmacy"
      ? "Parapharmacie"
      : "Pharmacie";

  const city = record.city || "Casablanca";
  const locPrefix =
    record.quartier && record.quartier !== city
      ? `${record.quartier}, ${city}`
      : city;

  const lines = [
    `💊 ${record.name} — ${label}`,
    `📍 ${locPrefix}: ${record.address}`,
  ];
  if (record.phone) {
    lines.push(`📞 Tél: ${record.phone}`);
  }
  lines.push(`🗺️ GPS: ${record.google_maps_url}`);
  lines.push("Via Pharmacie24.ma (https://pharmacie24.ma)");

  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
}
