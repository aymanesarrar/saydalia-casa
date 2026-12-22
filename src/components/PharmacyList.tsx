import { useEffect, useState } from "react";
import {
  Bookmark,
  Download,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  RotateCcw,
} from "lucide-react";
import type { EnrichedPharmacy, SortMode } from "../types/pharmacy";
import { formatDistance } from "../lib/filters";
import { trackOutboundClick } from "../lib/analytics";

interface PharmacyListProps {
  records: EnrichedPharmacy[];
  selectedId: string | null;
  onSelect: (record: EnrichedPharmacy) => void;
  favorites: ReadonlySet<string>;
  onToggleFavorite: (id: string) => void;
  sort: SortMode;
  onSortChange: (sort: SortMode) => void;
  hasUserLocation: boolean;
  gpsOnly: boolean;
  onToggleGpsOnly: () => void;
  onExportCsv: () => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
  cityName?: string;
  citySlug?: string;
}

const PAGE_STEP = 50;

export function PharmacyList({
  records,
  selectedId,
  onSelect,
  favorites,
  onToggleFavorite,
  sort,
  onSortChange,
  hasUserLocation,
  gpsOnly,
  onToggleGpsOnly,
  onExportCsv,
  onResetFilters,
  hasActiveFilters,
  cityName = "Casablanca",
  citySlug = "casablanca",
}: PharmacyListProps) {
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);

  // Reset pagination whenever result set changes
  useEffect(() => {
    setVisibleCount(PAGE_STEP);
  }, [records]);

  const visible = records.slice(0, visibleCount);
  const mappedCount = records.filter((r) => r.has_exact_gps).length;

  return (
    <section
      aria-label={`Liste des pharmacies de ${cityName}`}
      className="flex h-full flex-col"
      style={{ background: "var(--surface)" }}
    >
      {/* List Control Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5"
        style={{
          borderColor: "var(--border)",
          background: "var(--surface-subtle)",
        }}
      >
        <div className="text-xs font-semibold" style={{ color: "var(--ink)" }}>
          <span className="tabular-nums">
            {records.length.toLocaleString("fr-FR")}
          </span>{" "}
          résultat{records.length > 1 ? "s" : ""}
          <span
            className="ml-1.5 font-normal"
            style={{ color: "var(--ink-muted)" }}
          >
            ({mappedCount} sur carte)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs"
            style={{ color: "var(--ink-secondary)" }}
          >
            <input
              type="checkbox"
              checked={gpsOnly}
              onChange={onToggleGpsOnly}
              className="h-3.5 w-3.5 rounded accent-[var(--pharmacy)]"
            />
            <span>GPS</span>
          </label>

          <select
            aria-label="Trier les résultats"
            value={sort}
            onChange={(e) => onSortChange(e.target.value as SortMode)}
            className="rounded-lg border px-2 py-1 text-xs font-medium"
            style={{
              background: "var(--surface)",
              borderColor: "var(--border)",
              color: "var(--ink)",
            }}
          >
            <option value="relevance">Pertinence</option>
            {hasUserLocation && <option value="distance">Plus proche</option>}
            <option value="quartier">Quartier</option>
            <option value="name">Nom A–Z</option>
          </select>

          <button
            type="button"
            onClick={onExportCsv}
            disabled={records.length === 0}
            title="Télécharger cette liste filtrée en CSV"
            className="pressable inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold disabled:opacity-40"
            style={{
              background: "var(--surface)",
              borderColor: "var(--border)",
              color: "var(--ink-secondary)",
            }}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Results List (pb-20 on mobile so floating map pill never covers last row) */}
      <div className="thin-scroll flex-1 overflow-y-auto pb-20 md:pb-0">
        {records.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div
              className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl"
              style={{
                background: "var(--surface-subtle)",
                color: "var(--ink-muted)",
              }}
            >
              <MapPin className="h-5 w-5" />
            </div>
            <h2
              className="font-display text-base font-bold"
              style={{ color: "var(--ink)" }}
            >
              Aucun établissement trouvé
            </h2>
            <p
              className="mt-1 max-w-xs text-sm"
              style={{ color: "var(--ink-muted)" }}
            >
              Essayez d’élargir le filtre de quartier, de changer de créneau de
              garde ou d’effacer votre recherche.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="pressable mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                style={{
                  background: "var(--pharmacy)",
                  color: "var(--pharmacy-on)",
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Réinitialiser les filtres
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y" style={{ borderColor: "var(--border)" }}>
            {visible.map((r) => {
              const isSelected = r.id === selectedId;
              const isSaved = favorites.has(r.id);

              return (
                <li
                  key={r.id}
                  style={{ borderColor: "var(--border)" }}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelect(r)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelect(r);
                      }
                    }}
                    className="hover-lift group cursor-pointer px-4 py-3.5 transition-colors"
                    style={{
                      background: isSelected
                        ? r.category === "pharmacy_de_garde"
                          ? "var(--garde-soft)"
                          : r.category === "parapharmacy"
                          ? "var(--para-soft)"
                          : "var(--pharmacy-soft)"
                        : "transparent",
                      boxShadow: isSelected
                        ? `inset 3px 0 0 ${
                            r.category === "pharmacy_de_garde"
                              ? "var(--garde)"
                              : r.category === "parapharmacy"
                              ? "var(--para)"
                              : "var(--pharmacy)"
                          }`
                        : "none",
                    }}
                  >
                    {/* Top row: Name + Favorite */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <CategoryBadge record={r} />
                          {r.distanceKm != null && (
                            <span
                              className="tabular-nums rounded-md px-1.5 py-0.5 text-[0.7rem] font-semibold"
                              style={{
                                background: "var(--surface-subtle)",
                                color: "var(--ink-secondary)",
                              }}
                            >
                              {formatDistance(r.distanceKm)}
                            </span>
                          )}
                        </div>
                        <h3
                          className="mt-1.5 truncate font-display text-[0.95rem] font-bold leading-snug"
                          style={{ color: "var(--ink)" }}
                        >
                          {r.name}
                        </h3>
                        {r.name_ar && (
                          <p
                            className="text-xs font-medium"
                            style={{ color: "var(--ink-muted)" }}
                            dir="rtl"
                          >
                            {r.name_ar}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        aria-label={
                          isSaved
                            ? `Retirer ${r.name} des favoris`
                            : `Enregistrer ${r.name} dans les favoris`
                        }
                        aria-pressed={isSaved}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(r.id);
                        }}
                        className="pressable flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                        style={{
                          color: isSaved
                            ? "var(--shift-day)"
                            : "var(--ink-muted)",
                        }}
                      >
                        <Bookmark
                          className="h-4 w-4"
                          fill={isSaved ? "currentColor" : "none"}
                        />
                      </button>
                    </div>

                    {/* Quartier & Address */}
                    <div
                      className="mt-1.5 flex items-start gap-1.5 text-[0.81rem] leading-snug"
                      style={{ color: "var(--ink-secondary)" }}
                    >
                      <MapPin
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        style={{ color: "var(--ink-muted)" }}
                        aria-hidden="true"
                      />
                      <span className="line-clamp-2">
                        <strong
                          className="font-semibold"
                          style={{ color: "var(--ink)" }}
                        >
                          {r.quartier}
                        </strong>
                        {r.address &&
                          r.address !== `Quartier ${r.quartier}, ${cityName}` &&
                          r.address !== cityName && (
                            <span> — {r.address}</span>
                          )}
                      </span>
                    </div>

                    {/* Bottom Quick Actions */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {r.phone && (
                        <a
                          href={`tel:${r.phone.replace(/\s+/g, "")}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            trackOutboundClick("call", r);
                          }}
                          className="pressable tabular-nums inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold"
                          style={{
                            background: "var(--surface)",
                            borderColor: "var(--border)",
                            color: "var(--ink)",
                          }}
                        >
                          <Phone
                            className="h-3.5 w-3.5"
                            style={{ color: "var(--pharmacy)" }}
                            aria-hidden="true"
                          />
                          {r.phone}
                        </a>
                      )}
                      <a
                        href={r.google_maps_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          e.stopPropagation();
                          trackOutboundClick("google_maps", r);
                        }}
                        className="pressable inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold"
                        style={{
                          background: "var(--surface)",
                          borderColor: "var(--border)",
                          color: "var(--ink-secondary)",
                        }}
                      >
                        <Navigation className="h-3 w-3" aria-hidden="true" />
                        <span>Itinéraire</span>
                        <ExternalLink
                          className="h-3 w-3 opacity-60"
                          aria-hidden="true"
                        />
                      </a>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {visibleCount < records.length && (
          <div className="p-4 text-center">
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + PAGE_STEP)}
              className="pressable w-full rounded-xl border py-2.5 text-xs font-semibold"
              style={{
                background: "var(--surface-subtle)",
                borderColor: "var(--border)",
                color: "var(--ink)",
              }}
            >
              Afficher plus ({records.length - visibleCount} restants)
            </button>
          </div>
        )}

        {/* Crawlable SEO & Emergency Utility Footer Links */}
        <footer
          className="border-t px-4 py-3 text-[0.74rem]"
          style={{
            borderColor: "var(--border)",
            background: "var(--surface-subtle)",
            color: "var(--ink-muted)",
          }}
        >
          <nav
            aria-label="Pages par quartier, villes du Maroc et urgences"
            className="flex flex-wrap items-center gap-x-3 gap-y-1.5 font-medium"
          >
            <a href="/pharmacies-de-garde/maroc/" className="font-semibold hover:underline" style={{ color: "var(--pharmacy)" }}>
              Maroc (16 villes)
            </a>
            <a href={`/pharmacies-de-garde/${citySlug}/`} className="hover:underline" style={{ color: "var(--ink-secondary)" }}>
              Garde {cityName}
            </a>
            <a href={`/ar/pharmacies-de-garde/${citySlug}/`} className="hover:underline" style={{ color: "var(--ink-secondary)" }}>
              العربية
            </a>
            <a href="/parapharmacies/casablanca/" className="hover:underline" style={{ color: "var(--ink-secondary)" }}>
              Parapharmacies
            </a>
            <a href="/urgences-casablanca/" className="hover:underline" style={{ color: "var(--garde)" }}>
              Urgences 141
            </a>
            <a href="/partenaires-parapharmacie/" className="hover:underline" style={{ color: "var(--para)" }}>
              Espace Parapharmacies
            </a>
          </nav>
        </footer>
      </div>
    </section>
  );
}

function CategoryBadge({ record }: { record: EnrichedPharmacy }) {
  if (record.category === "pharmacy_de_garde") {
    const isDay = record.garde_shift === "Jour (9h-23h)";
    const isNight = record.garde_shift === "Nuit";
    return (
      <>
        <span
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[0.72rem] font-bold"
          style={{
            background: "var(--garde-soft)",
            color: "var(--garde)",
            border: "1px solid var(--garde-border)",
          }}
        >
          <span
            className="live-dot h-1.5 w-1.5 rounded-full"
            style={{ background: "var(--garde)" }}
          />
          De garde
        </span>
        {record.garde_shift && (
          <span
            className="rounded-md px-1.5 py-0.5 text-[0.72rem] font-semibold"
            style={
              isDay
                ? {
                    background: "var(--shift-day-soft)",
                    color: "var(--shift-day)",
                    border: "1px solid var(--shift-day-border)",
                  }
                : isNight
                ? {
                    background: "var(--shift-night-soft)",
                    color: "var(--shift-night)",
                    border: "1px solid var(--shift-night-border)",
                  }
                : {
                    background: "var(--garde)",
                    color: "var(--garde-on)",
                  }
            }
          >
            {record.garde_shift}
          </span>
        )}
      </>
    );
  }

  if (record.category === "parapharmacy") {
    return (
      <span
        className="rounded-md px-2 py-0.5 text-[0.72rem] font-semibold"
        style={{
          background: "var(--para-soft)",
          color: "var(--para)",
          border: "1px solid var(--para-border)",
        }}
      >
        Parapharmacie
      </span>
    );
  }

  return (
    <span
      className="rounded-md px-2 py-0.5 text-[0.72rem] font-semibold"
      style={{
        background: "var(--pharmacy-soft)",
        color: "var(--pharmacy)",
        border: "1px solid var(--pharmacy-border)",
      }}
    >
      Pharmacie
    </span>
  );
}
