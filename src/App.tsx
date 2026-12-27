import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { List, Map as MapIcon } from "lucide-react";
import { Header } from "./components/Header";
import { CategoryBar } from "./components/CategoryBar";
import { QuartierFilter } from "./components/QuartierFilter";
import { PharmacyList } from "./components/PharmacyList";
import { PharmacyMap } from "./components/PharmacyMap";
import { PharmacyDetailSheet } from "./components/PharmacyDetailSheet";
import { Toast } from "./components/Toast";
import { usePharmacies } from "./hooks/usePharmacies";
import { useFavorites } from "./hooks/useFavorites";
import { useGeolocation } from "./hooks/useGeolocation";
import { useTheme } from "./hooks/useTheme";
import { useInstallPrompt } from "./hooks/useInstallPrompt";
import {
  computeCategoryCounts,
  computeQuartierCounts,
  filterAndSortPharmacies,
  findNearestGarde,
  findNearestParapharmacy,
  formatDistance,
  recordsToCsv,
} from "./lib/filters";
import { trackOutboundClick } from "./lib/analytics";
import type {
  CategoryFilter,
  EnrichedPharmacy,
  FilterState,
  PharmacyRecord,
  ShiftFilter,
  SortMode,
} from "./types/pharmacy";

function readInitialCity(): string {
  const params = new URLSearchParams(window.location.search);
  return (params.get("city") ?? "casablanca").trim().toLowerCase() || "casablanca";
}

function readInitialFilters(initialCity: string): FilterState {
  const params = new URLSearchParams(window.location.search);
  const rawCat = params.get("cat");
  const category: CategoryFilter =
    rawCat === "all" ||
    rawCat === "pharmacy_de_garde" ||
    rawCat === "parapharmacy" ||
    rawCat === "pharmacy"
      ? rawCat
      : initialCity === "casablanca"
      ? "all"
      : "pharmacy_de_garde";
  const rawShift = params.get("shift");
  const shift: ShiftFilter =
    rawShift === "24h/24" ||
    rawShift === "Nuit" ||
    rawShift === "Jour (9h-23h)" ||
    rawShift === "Garde"
      ? rawShift
      : "all";
  const rawQuartiers = params.get("quartiers");
  const quartiers = rawQuartiers
    ? rawQuartiers
        .split(",")
        .map((q) => q.trim())
        .filter(Boolean)
    : [];

  return {
    search: params.get("q") ?? "",
    category,
    shift,
    quartiers,
    gpsOnly: params.get("gps") === "1",
    favoritesOnly: false,
    sort: "relevance",
  };
}

export function App() {
  const { data, cities, recordsByCity, loading, error } = usePharmacies();
  const { favorites, toggleFavorite } = useFavorites();
  const {
    coords: userCoords,
    locating,
    error: geoError,
    requestLocation,
    clearLocation,
  } = useGeolocation();
  const { theme, toggleTheme } = useTheme();
  const { canInstall, promptInstall } = useInstallPrompt();

  const [selectedCitySlug, setSelectedCitySlug] = useState<string>(readInitialCity);
  const [filters, setFilters] = useState<FilterState>(() =>
    readInitialFilters(readInitialCity())
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"list" | "map">("list");
  const [isSplitPane, setIsSplitPane] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 768px)").matches : true
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = (e: MediaQueryListEvent) => setIsSplitPane(e.matches);
    setIsSplitPane(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2400);
  }, []);

  useEffect(() => {
    if (geoError) showToast(geoError);
  }, [geoError, showToast]);

  // Sync shareable city + filters to URL cleanly without polluting history
  useEffect(() => {
    const params = new URLSearchParams();
    if (selectedCitySlug !== "casablanca") params.set("city", selectedCitySlug);
    if (filters.category !== "all" || selectedCitySlug !== "casablanca") {
      params.set("cat", filters.category);
    }
    if (filters.shift !== "all") params.set("shift", filters.shift);
    if (filters.quartiers.length > 0)
      params.set("quartiers", filters.quartiers.join(","));
    if (filters.search.trim()) params.set("q", filters.search.trim());
    if (filters.gpsOnly) params.set("gps", "1");
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);
  }, [filters, selectedCitySlug]);

  const activeCity = useMemo(
    () => cities.find((c) => c.slug === selectedCitySlug) ?? cities[0],
    [cities, selectedCitySlug]
  );

  const records = useMemo(
    () => recordsByCity[activeCity.slug] ?? data?.records ?? [],
    [recordsByCity, activeCity.slug, data?.records]
  );

  const handleCityChange = (nextSlug: string) => {
    setSelectedCitySlug(nextSlug);
    setSelectedId(null);
    const targetCity = cities.find((c) => c.slug === nextSlug);
    const nextRecords = recordsByCity[nextSlug] ?? [];
    setFilters((f) => {
      const hasCategoryRecords =
        f.category === "all"
          ? nextRecords.length > 0
          : nextRecords.some((r) => r.category === f.category);
      const nextCategory: CategoryFilter = hasCategoryRecords
        ? f.category
        : nextSlug === "casablanca"
        ? "all"
        : "pharmacy_de_garde";
      return {
        ...f,
        search: "",
        quartiers: [],
        shift: "all",
        category: nextCategory,
      };
    });
    if (targetCity) {
      const paraCount = Math.max(0, targetCity.totalCount - targetCity.gardeCount);
      showToast(
        !targetCity.hasFullDirectory && paraCount > 0
          ? `${targetCity.nameFr} · ${targetCity.gardeCount} de garde · ${paraCount} parapharmacie${paraCount > 1 ? "s" : ""}`
          : `${targetCity.nameFr} · ${targetCity.gardeCount} pharmacies de garde`
      );
    }
  };

  const allQuartiers = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => set.add(r.quartier));
    return [...set].sort((a, b) => a.localeCompare(b, "fr"));
  }, [records]);

  const filtered = useMemo(
    () => filterAndSortPharmacies(records, filters, favorites, userCoords),
    [records, filters, favorites, userCoords]
  );

  const quartierCounts = useMemo(
    () => computeQuartierCounts(records, filters, favorites),
    [records, filters, favorites]
  );

  const categoryCounts = useMemo(
    () => computeCategoryCounts(records, filters, favorites),
    [records, filters, favorites]
  );

  const shiftCounts = useMemo(() => {
    const quartierSet =
      filters.quartiers.length > 0 ? new Set(filters.quartiers) : null;
    const map: Record<string, number> = {};
    for (const r of records) {
      if (r.category !== "pharmacy_de_garde") continue;
      if (quartierSet && !quartierSet.has(r.quartier)) continue;
      if (filters.gpsOnly && !r.has_exact_gps) continue;
      if (filters.favoritesOnly && !favorites.has(r.id)) continue;
      map[r.garde_shift] = (map[r.garde_shift] ?? 0) + 1;
    }
    return map;
  }, [records, filters.quartiers, filters.gpsOnly, filters.favoritesOnly, favorites]);

  const selectedRecord: EnrichedPharmacy | null = useMemo(
    () => filtered.find((r) => r.id === selectedId) ?? null,
    [filtered, selectedId]
  );

  const handleLocate = () => {
    requestLocation(() => {
      setFilters((f) => ({ ...f, sort: "distance" }));
      showToast("Trié par distance depuis votre position");
    });
  };

  const handleNearestByCategory = (
    targetCategory: "pharmacy_de_garde" | "parapharmacy",
    finder: (
      recs: PharmacyRecord[],
      coords: NonNullable<typeof userCoords>
    ) => EnrichedPharmacy | null,
    emptyMessage: string
  ) => {
    const applyNearest = (coords: NonNullable<typeof userCoords>) => {
      const nearest = finder(records, coords);
      setFilters((f) => ({
        ...f,
        category: targetCategory,
        shift: "all",
        quartiers: [],
        search: "",
        favoritesOnly: false,
        sort: "distance",
      }));
      if (nearest) {
        setSelectedId(nearest.id);
        if (!isSplitPane) setMobileView("map");
        showToast(
          `Plus proche : ${nearest.name} (${formatDistance(nearest.distanceKm)})`
        );
      } else {
        setSelectedId(null);
        showToast(emptyMessage);
      }
    };

    if (userCoords) {
      applyNearest(userCoords);
    } else {
      requestLocation((coords) => applyNearest(coords));
    }
  };

  const handleNearestGarde = () =>
    handleNearestByCategory(
      "pharmacy_de_garde",
      findNearestGarde,
      "Aucune pharmacie de garde géolocalisée trouvée"
    );

  const handleNearestParapharmacy = () =>
    handleNearestByCategory(
      "parapharmacy",
      findNearestParapharmacy,
      "Aucune parapharmacie géolocalisée trouvée"
    );

  const handleClearLocation = () => {
    clearLocation();
    setFilters((f) => ({
      ...f,
      sort: f.sort === "distance" ? "relevance" : f.sort,
    }));
    showToast("Localisation désactivée");
  };

  const handleToggleFavorite = (id: string) => {
    const added = toggleFavorite(id);
    showToast(added ? "Ajouté aux favoris" : "Retiré des favoris");
  };

  const handleCopyAddress = (r: EnrichedPharmacy) => {
    trackOutboundClick("copy_address", r);
    const cityLabel = r.city || activeCity.nameFr;
    const text = `${r.name} — ${r.address}, ${r.quartier}, ${cityLabel}${
      r.phone ? ` (${r.phone})` : ""
    }`;
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopiedId(r.id);
        showToast("Adresse copiée");
        window.setTimeout(() => setCopiedId((cur) => (cur === r.id ? null : cur)), 1800);
      })
      .catch(() => showToast("Impossible de copier l'adresse"));
  };

  const handleExportCsv = () => {
    const csv = recordsToCsv(filtered);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const qSlug =
      filters.quartiers.length === 1
        ? `_${filters.quartiers[0].toLowerCase().replace(/\s+/g, "-")}`
        : "";
    a.href = url;
    a.download = `pharmacie24_${activeCity.slug}_${filters.category}${qSlug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${filtered.length} entrées exportées en CSV`);
  };

  const handleResetFilters = () => {
    setFilters({
      search: "",
      category: "all",
      shift: "all",
      quartiers: [],
      gpsOnly: false,
      favoritesOnly: false,
      sort: userCoords ? "distance" : "relevance",
    });
    setSelectedId(null);
  };

  const hasActiveFilters =
    filters.search !== "" ||
    filters.category !== "all" ||
    filters.shift !== "all" ||
    filters.quartiers.length > 0 ||
    filters.gpsOnly ||
    filters.favoritesOnly;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <Header
        search={filters.search}
        onSearchChange={(search) => setFilters((f) => ({ ...f, search }))}
        cities={cities}
        selectedCity={activeCity.slug}
        onCityChange={handleCityChange}
        gardeDate={data?.metadata.garde_date ?? ""}
        locating={locating}
        hasLocation={Boolean(userCoords)}
        onLocate={handleLocate}
        onClearLocation={handleClearLocation}
        favoritesCount={favorites.size}
        favoritesOnly={filters.favoritesOnly}
        onToggleFavoritesOnly={() =>
          setFilters((f) => ({ ...f, favoritesOnly: !f.favoritesOnly }))
        }
        theme={theme}
        onToggleTheme={toggleTheme}
        canInstall={canInstall}
        onInstall={() => {
          void promptInstall();
        }}
      />

      <CategoryBar
        category={filters.category}
        onCategoryChange={(category) =>
          setFilters((f) => ({ ...f, category }))
        }
        counts={categoryCounts}
        shift={filters.shift}
        onShiftChange={(shift) => setFilters((f) => ({ ...f, shift }))}
        shiftCounts={shiftCounts}
        onNearestGarde={handleNearestGarde}
        onNearestParapharmacy={handleNearestParapharmacy}
        locating={locating}
      />

      {allQuartiers.length > 1 && (
        <QuartierFilter
          selected={filters.quartiers}
          onChange={(quartiers) => setFilters((f) => ({ ...f, quartiers }))}
          counts={quartierCounts}
          allQuartiers={allQuartiers}
        />
      )}

      {/* Main Split-Pane Workspace */}
      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        {loading ? (
          <div className="flex flex-1 items-center justify-center p-8">
            <div className="text-center">
              <div
                className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-t-transparent"
                style={{ borderColor: "var(--pharmacy)", borderTopColor: "transparent" }}
              />
              <p
                className="mt-3 text-sm font-medium"
                style={{ color: "var(--ink-secondary)" }}
              >
                Chargement de Pharmacie24.ma...
              </p>
            </div>
          </div>
        ) : error ? (
          <div className="flex flex-1 items-center justify-center p-8">
            <div
              className="max-w-md rounded-2xl border p-6 text-center"
              style={{
                background: "var(--surface)",
                borderColor: "var(--garde-border)",
              }}
            >
              <h2
                className="font-display text-base font-bold"
                style={{ color: "var(--garde)" }}
              >
                Erreur de chargement
              </h2>
              <p
                className="mt-1.5 text-sm"
                style={{ color: "var(--ink-secondary)" }}
              >
                {error}
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Left List Panel (split-pane from 768px tablet+, toggleable on mobile < 768px) */}
            <div
              className={`h-full w-full shrink-0 border-r md:block md:w-[340px] lg:w-[420px] xl:w-[460px] ${
                mobileView === "list" ? "block" : "hidden"
              }`}
              style={{ borderColor: "var(--border)" }}
            >
              <PharmacyList
                records={filtered}
                selectedId={selectedId}
                onSelect={(r) => {
                  setSelectedId(r.id);
                  if (!isSplitPane) setMobileView("map");
                }}
                favorites={favorites}
                onToggleFavorite={handleToggleFavorite}
                sort={filters.sort}
                onSortChange={(sort: SortMode) =>
                  setFilters((f) => ({ ...f, sort }))
                }
                hasUserLocation={Boolean(userCoords)}
                gpsOnly={filters.gpsOnly}
                onToggleGpsOnly={() =>
                  setFilters((f) => ({ ...f, gpsOnly: !f.gpsOnly }))
                }
                onExportCsv={handleExportCsv}
                onResetFilters={handleResetFilters}
                hasActiveFilters={hasActiveFilters}
                cityName={activeCity.nameFr}
                citySlug={activeCity.slug}
              />
            </div>

            {/* Right Live Map Canvas */}
            <div
              className={`relative h-full flex-1 md:block ${
                mobileView === "map" ? "block" : "hidden"
              }`}
            >
              <PharmacyMap
                records={filtered}
                selected={selectedRecord}
                onSelect={(r) => setSelectedId(r.id)}
                selectedQuartiers={filters.quartiers}
                userCoords={userCoords}
                cityCenter={activeCity.center}
                cityName={activeCity.nameFr}
                citySlug={activeCity.slug}
                isVisible={mobileView === "map" || isSplitPane}
              />

              <PharmacyDetailSheet
                record={selectedRecord}
                onClose={() => setSelectedId(null)}
                isSaved={selectedRecord ? favorites.has(selectedRecord.id) : false}
                onToggleFavorite={handleToggleFavorite}
                onCopyAddress={handleCopyAddress}
                copiedId={copiedId}
                onFilterByQuartier={(q) => {
                  setFilters((f) => ({ ...f, quartiers: [q] }));
                  showToast(`Filtré sur le quartier ${q}`);
                }}
              />
            </div>

            {/* Mobile Floating List / Map Toggle — hidden when Detail Sheet is open on Map so buttons never collide */}
            {!(mobileView === "map" && selectedRecord) && (
              <div className="fixed bottom-4 left-1/2 z-[500] -translate-x-1/2 md:hidden">
                <button
                  type="button"
                  onClick={() =>
                    setMobileView((v) => (v === "list" ? "map" : "list"))
                  }
                  className="pressable inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold"
                  style={{
                    background: "var(--ink)",
                    color: "var(--surface)",
                    boxShadow: "var(--shadow-lg)",
                  }}
                >
                  {mobileView === "list" ? (
                    <>
                      <MapIcon className="h-4 w-4" />
                      Voir la carte
                    </>
                  ) : (
                    <>
                      <List className="h-4 w-4" />
                      Voir la liste ({filtered.length})
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <Toast message={toastMsg} />
    </div>
  );
}

export default App;
