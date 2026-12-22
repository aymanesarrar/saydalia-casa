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
  cityCenter?: [number, number];
  cityName?: string;
  citySlug?: string;
  isVisible?: boolean;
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
  cityCenter = CASABLANCA_DEFAULT_CENTER,
  cityName = "Casablanca",
  citySlug = "casablanca",
  isVisible = true,
}: PharmacyMapProps) {
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const markersByIdRef = useRef<Map<string, L.Marker>>(new Map());
  const prevCitySlugRef = useRef<string>(citySlug);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;

    const map = L.map(mapElRef.current, {
      center: cityCenter,
      zoom: 12,
      zoomControl: false,
    });

    L.control.zoom({ position: "topright" }).addTo(map);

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

  // Keep Leaflet viewport dimensions synced when toggled visible on mobile
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isVisible) return;
    const id = requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });
    return () => cancelAnimationFrame(id);
  }, [isVisible]);

  // Fly to selected pharmacy with safe viewport offset so the floating Detail Sheet never occludes the pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected || !isVisible) return;

    const flyWithSheetOffset = (lat: number, lon: number, targetZoom: number) => {
      map.invalidateSize({ animate: false });
      const size = map.getSize();
      // Guard against hidden/0x0 containers (prevents Leaflet NaN LatLng crash!)
      if (!Number.isFinite(size.x) || !Number.isFinite(size.y) || size.x < 80 || size.y < 80) {
        map.setView([lat, lon], targetZoom, { animate: false });
        return;
      }
      const projected = map.project([lat, lon], targetZoom);
      if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y)) {
        map.setView([lat, lon], targetZoom, { animate: false });
        return;
      }
      // Wide map (>= 680px): Detail Sheet sits bottom-left (400px wide) -> shift map center left so pin lands to its right
      // Compact map (< 680px, mobile/narrow split): Detail Sheet sits on bottom -> shift center down so pin sits cleanly above sheet
      const offsetPoint =
        size.x >= 680
          ? L.point(projected.x - 195, projected.y)
          : L.point(projected.x, projected.y + Math.min(135, size.y * 0.23));
      const targetLatLng = map.unproject(offsetPoint, targetZoom);
      if (!Number.isFinite(targetLatLng.lat) || !Number.isFinite(targetLatLng.lng)) {
        map.setView([lat, lon], targetZoom, { animate: false });
        return;
      }
      map.flyTo(targetLatLng, targetZoom, { duration: 0.5 });
    };

    const raf = requestAnimationFrame(() => {
      if (selected.lat != null && selected.lon != null) {
        flyWithSheetOffset(selected.lat, selected.lon, Math.max(map.getZoom(), 15));
      } else if (selected.quartier && QUARTIER_CENTERS[selected.quartier]) {
        const [qlat, qlon] = QUARTIER_CENTERS[selected.quartier];
        flyWithSheetOffset(qlat, qlon, 14);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [selected, isVisible]);

  // Fly smoothly to the newly selected Moroccan city when the user switches city
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (prevCitySlugRef.current === citySlug) return;
    prevCitySlugRef.current = citySlug;

    const raf = requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
      const size = map.getSize();
      if (!Number.isFinite(size.x) || size.x < 80 || size.y < 80) {
        map.setView(cityCenter, 12, { animate: false });
        return;
      }
      const coords: [number, number][] = [];
      for (const r of records) {
        if (r.lat != null && r.lon != null) coords.push([r.lat, r.lon]);
      }
      if (citySlug !== "casablanca" && coords.length >= 2) {
        map.flyToBounds(L.latLngBounds(coords).pad(0.16), {
          maxZoom: 13,
          duration: 0.65,
        });
      } else {
        map.flyTo(cityCenter, 12, { duration: 0.65 });
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [citySlug, cityCenter, records]);

  // Fit bounds automatically when user filters by specific quartier(s)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isVisible) return;

    if (selectedQuartiers.length === 0) return;

    const raf = requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
      const size = map.getSize();
      if (size.x < 80 || size.y < 80) return;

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
    });
    return () => cancelAnimationFrame(raf);
  }, [selectedQuartiers, records, isVisible]);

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
      map.flyTo(cityCenter, 12, { duration: 0.5 });
    }
  };

  return (
    <div className="relative h-full w-full">
      <div
        ref={mapElRef}
        className="h-full w-full"
        aria-label={`Carte interactive des pharmacies de ${cityName}`}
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

      {/* Floating Recenter Button — sits beside top-right zoom controls so bottom sheet never overlaps */}
      <button
        type="button"
        onClick={handleRecenter}
        title={`Recentrer sur ${cityName}`}
        aria-label={`Recentrer la carte sur ${cityName}`}
        className="glass-surface pressable absolute right-14 top-2.5 z-[400] flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold sm:px-3"
        style={{
          borderColor: "var(--border)",
          boxShadow: "var(--shadow-md)",
          color: "var(--ink)",
        }}
      >
        <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden lg:inline">Recentrer</span>
      </button>
    </div>
  );
}
