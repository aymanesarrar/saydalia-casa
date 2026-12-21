import { useEffect, useRef } from "react";
import L from "leaflet";
import { Crosshair } from "lucide-react";
import type { EnrichedPharmacy, UserCoordinates } from "../types/pharmacy";
import {
  CASABLANCA_DEFAULT_CENTER,
  QUARTIER_CENTERS,
} from "../data/quartierZones";

interface PharmacyMapProps {
  records: EnrichedPharmacy[];
  selected: EnrichedPharmacy | null;
  onSelect: (record: EnrichedPharmacy) => void;
  selectedQuartiers: string[];
  userCoords: UserCoordinates | null;
}

function createPinIcon(record: EnrichedPharmacy, isSelected: boolean): L.DivIcon {
  const isGarde = record.category === "pharmacy_de_garde";
  const isPara = record.category === "parapharmacy";
  const size = isGarde ? (isSelected ? 26 : 20) : isSelected ? 22 : 14;
  const bg = isGarde ? "#D1382B" : isPara ? "#6B42B8" : "#0B7D56";
  const mod = isGarde ? "casa-pin--garde" : isPara ? "casa-pin--para" : "";
  const inner = isGarde
    ? `<svg width="${size - 9}" height="${size - 9}" viewBox="0 0 24 24" fill="white"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3Z"/></svg>`
    : "";

  return L.divIcon({
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div class="casa-pin ${mod} ${isSelected ? "casa-pin--selected" : ""}" style="width:${size}px;height:${size}px;background:${bg};">${inner}</div>`,
  });
}

export function PharmacyMap({
  records,
  selected,
  onSelect,
  selectedQuartiers,
  userCoords,
}: PharmacyMapProps) {
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const markersByIdRef = useRef<Map<string, L.Marker>>(new Map());
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;

    const map = L.map(mapElRef.current, {
      center: CASABLANCA_DEFAULT_CENTER,
      zoom: 12,
      zoomControl: false,
    });

    L.control.zoom({ position: "bottomright" }).addTo(map);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // ResizeObserver keeps tiles crisp when toggling responsive panes
    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(mapElRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      userLayerRef.current = null;
    };
  }, []);

  // Render category pins whenever filtered records change
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    markersByIdRef.current.clear();

    // Draw regular pharmacies first, then parapharmacies, then Garde on top!
    const ordered = [...records]
      .filter((r) => r.lat != null && r.lon != null)
      .sort((a, b) => {
        const z = (c: string) =>
          c === "pharmacy" ? 1 : c === "parapharmacy" ? 2 : 3;
        return z(a.category) - z(b.category);
      });

    for (const r of ordered) {
      const isSel = selected?.id === r.id;
      const marker = L.marker([r.lat!, r.lon!], {
        icon: createPinIcon(r, isSel),
        zIndexOffset: isSel
          ? 1000
          : r.category === "pharmacy_de_garde"
          ? 500
          : r.category === "parapharmacy"
          ? 250
          : 0,
      });

      marker.bindTooltip(
        `<strong>${r.name}</strong><br/>${
          r.category === "pharmacy_de_garde"
            ? `De garde (${r.garde_shift || "Garde"})`
            : r.category === "parapharmacy"
            ? "Parapharmacie"
            : "Pharmacie"
        } — ${r.quartier}`,
        { direction: "top", offset: [0, -10], opacity: 0.96 }
      );

      marker.on("click", () => {
        onSelectRef.current(r);
      });

      marker.addTo(layer);
      markersByIdRef.current.set(r.id, marker);
    }
  }, [records, selected?.id]);

  // Fly to selected pharmacy with smart viewport offset so the floating Detail Sheet never occludes the pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected) return;

    const flyWithSheetOffset = (lat: number, lon: number, targetZoom: number) => {
      const size = map.getSize();
      const projected = map.project([lat, lon], targetZoom);
      // Desktop: Detail Sheet is 400px wide on bottom-left -> shift map center left so pin lands cleanly to its right
      // Mobile: Detail Sheet sits on bottom -> shift map center down so pin lands cleanly in the upper half
      const offsetPoint =
        size.x >= 680
          ? L.point(projected.x - 195, projected.y)
          : L.point(projected.x, projected.y + Math.min(130, size.y * 0.24));
      const targetLatLng = map.unproject(offsetPoint, targetZoom);
      map.flyTo(targetLatLng, targetZoom, { duration: 0.55 });
    };

    if (selected.lat != null && selected.lon != null) {
      flyWithSheetOffset(selected.lat, selected.lon, Math.max(map.getZoom(), 15));
    } else if (selected.quartier && QUARTIER_CENTERS[selected.quartier]) {
      const [qlat, qlon] = QUARTIER_CENTERS[selected.quartier];
      flyWithSheetOffset(qlat, qlon, 14);
    }
  }, [selected]);

  // Fit bounds automatically when user filters by specific quartier(s)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (selectedQuartiers.length === 0) return;

    const coords: [number, number][] = [];
    for (const r of records) {
      if (r.lat != null && r.lon != null) {
        coords.push([r.lat, r.lon]);
      }
    }

    if (coords.length >= 2) {
      const bounds = L.latLngBounds(coords);
      map.flyToBounds(bounds.pad(0.18), { maxZoom: 15, duration: 0.6 });
    } else if (coords.length === 1) {
      map.flyTo(coords[0], 15, { duration: 0.55 });
    } else {
      // Fallback to known Casablanca quartier center(s)
      const qCenters = selectedQuartiers
        .map((q) => QUARTIER_CENTERS[q])
        .filter((c): c is [number, number] => Boolean(c));
      if (qCenters.length === 1) {
        map.flyTo(qCenters[0], 14, { duration: 0.55 });
      } else if (qCenters.length > 1) {
        map.flyToBounds(L.latLngBounds(qCenters).pad(0.25), {
          maxZoom: 14,
          duration: 0.6,
        });
      }
    }
  }, [selectedQuartiers, records]);

  // Render User Geolocation Marker
  useEffect(() => {
    const layer = userLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;

    layer.clearLayers();
    if (!userCoords) return;

    if (userCoords.accuracy && userCoords.accuracy < 2000) {
      L.circle([userCoords.lat, userCoords.lon], {
        radius: Math.min(userCoords.accuracy, 500),
        color: "#2563EB",
        fillColor: "#3B82F6",
        fillOpacity: 0.12,
        weight: 1,
      }).addTo(layer);
    }

    L.circleMarker([userCoords.lat, userCoords.lon], {
      radius: 8,
      color: "#FFFFFF",
      weight: 3,
      fillColor: "#2563EB",
      fillOpacity: 1,
    })
      .bindTooltip("Votre position", { direction: "top", offset: [0, -8] })
      .addTo(layer);

    map.flyTo([userCoords.lat, userCoords.lon], 14, { duration: 0.65 });
  }, [userCoords]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (userCoords) {
      map.flyTo([userCoords.lat, userCoords.lon], 14, { duration: 0.5 });
    } else {
      map.flyTo(CASABLANCA_DEFAULT_CENTER, 12, { duration: 0.5 });
    }
  };

  return (
    <div className="relative h-full w-full">
      <div
        ref={mapElRef}
        className="h-full w-full"
        aria-label="Carte interactive des pharmacies de Casablanca"
      />

      {/* Translucent Floating Map Legend */}
      <div
        className="glass-surface pointer-events-auto absolute left-3 top-3 z-[400] flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2 text-xs font-medium"
        style={{
          borderColor: "var(--border)",
          boxShadow: "var(--shadow-md)",
          color: "var(--ink)",
        }}
      >
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: "#D1382B" }}
          />
          De garde
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: "#6B42B8" }}
          />
          Parapharmacie
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: "#0B7D56" }}
          />
          Pharmacie
        </span>
      </div>

      {/* Floating Recenter Button */}
      <button
        type="button"
        onClick={handleRecenter}
        title="Recentrer sur Casablanca"
        aria-label="Recentrer la carte sur Casablanca"
        className="glass-surface pressable absolute right-3 top-3 z-[400] flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold"
        style={{
          borderColor: "var(--border)",
          boxShadow: "var(--shadow-md)",
          color: "var(--ink)",
        }}
      >
        <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Recentrer</span>
      </button>
    </div>
  );
}
