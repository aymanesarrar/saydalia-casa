import { useEffect, useRef } from "react";
import {
  Bookmark,
  Download,
  LocateFixed,
  MapPin,
  Moon,
  Search,
  Sun,
  X,
} from "lucide-react";
import type { CityOption } from "../types/pharmacy";

interface HeaderProps {
  search: string;
  onSearchChange: (value: string) => void;
  cities: CityOption[];
  selectedCity: string;
  onCityChange: (slug: string) => void;
  gardeDate: string;
  locating: boolean;
  hasLocation: boolean;
  onLocate: () => void;
  onClearLocation: () => void;
  favoritesCount: number;
  favoritesOnly: boolean;
  onToggleFavoritesOnly: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  canInstall?: boolean;
  onInstall?: () => void;
}

function getTodayCasablancaIso(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Casablanca",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return "";
  }
}

function formatFrenchDate(iso: string): string {
  if (!iso) return "";
  try {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return new Intl.DateTimeFormat("fr-FR", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(dt);
  } catch {
    return iso;
  }
}

export function Header({
  search,
  onSearchChange,
  cities,
  selectedCity,
  onCityChange,
  gardeDate,
  locating,
  hasLocation,
  onLocate,
  onClearLocation,
  favoritesCount,
  favoritesOnly,
  onToggleFavoritesOnly,
  theme,
  onToggleTheme,
  canInstall = false,
  onInstall,
}: HeaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Instant keyboard shortcut '/' to focus search — zero animation per emil-design-eng
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header
      className="glass-surface sticky top-0 z-30 border-b"
      style={{ borderColor: "var(--border)" }}
    >
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-2 px-3 py-2 sm:gap-3 sm:px-5 sm:py-2.5 md:flex-nowrap">
        {/* Brand mark — iconic Moroccan pharmacy cross */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl"
            style={{
              background: "var(--pharmacy)",
              color: "var(--pharmacy-on)",
              boxShadow: "var(--shadow-sm)",
            }}
            aria-hidden="true"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M9.5 3.5h5v6h6v5h-6v6h-5v-6h-6v-5h6v-6Z"
                fill="currentColor"
                rx="1.5"
              />
            </svg>
          </div>
          <div className="leading-tight">
            <div className="flex items-baseline gap-2">
              <h1
                className="font-display text-[1.06rem] font-extrabold tracking-[-0.025em]"
                style={{ color: "var(--ink)" }}
              >
                Pharmacie24<span style={{ color: "var(--pharmacy)" }}>.ma</span>
              </h1>
              <span
                className="hidden text-xs font-medium sm:inline"
                style={{ color: "var(--ink-muted)" }}
                dir="rtl"
              >
                صيدلية 24 المغرب
              </span>
            </div>
            {gardeDate && (() => {
              const todayCasa = getTodayCasablancaIso();
              const isFresh = !todayCasa || gardeDate === todayCasa;
              return (
                <p
                  className="flex items-center gap-1.5 text-[0.72rem] font-medium"
                  style={{
                    color: isFresh ? "var(--ink-muted)" : "var(--shift-day)",
                  }}
                  title={
                    isFresh
                      ? "Planning des pharmacies de garde synchronisé pour aujourd'hui"
                      : `Dernier planning synchronisé : ${gardeDate}. Appelez pour confirmer.`
                  }
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      background: isFresh
                        ? "var(--pharmacy)"
                        : "var(--shift-day)",
                    }}
                    aria-hidden="true"
                  />
                  <span>
                    {isFresh
                      ? `Garde du ${formatFrenchDate(gardeDate)}`
                      : `Planning du ${formatFrenchDate(gardeDate)} (à confirmer)`}
                  </span>
                </p>
              );
            })()}
          </div>
        </div>

        {/* City Switcher + Search Input (zero extra mobile height!) */}
        <div className="order-3 flex w-full flex-1 items-center gap-2 md:order-2 md:w-auto md:min-w-[280px] md:max-w-xl">
          <div className="relative shrink-0">
            <MapPin
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: "var(--pharmacy)" }}
              aria-hidden="true"
            />
            <select
              aria-label="Choisir une ville au Maroc"
              value={selectedCity}
              onChange={(e) => onCityChange(e.target.value)}
              className="max-w-[138px] cursor-pointer appearance-none truncate rounded-xl border py-1.5 pl-7 pr-6 text-xs font-bold transition-colors sm:max-w-[175px] sm:py-2 sm:text-sm"
              style={{
                background: "var(--surface)",
                borderColor:
                  selectedCity === "casablanca"
                    ? "var(--border)"
                    : "var(--pharmacy-border)",
                color: "var(--ink)",
              }}
            >
              {cities.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.nameFr} ({c.gardeCount})
                </option>
              ))}
            </select>
            <span
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[0.65rem]"
              style={{ color: "var(--ink-muted)" }}
              aria-hidden="true"
            >
              ▾
            </span>
          </div>

          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: "var(--ink-muted)" }}
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Pharmacie, rue, quartier ou tél..."
              aria-label="Rechercher une pharmacie, rue, quartier ou numéro de téléphone"
              className="w-full rounded-xl border py-1.5 pl-9 pr-9 text-sm transition-colors sm:py-2 sm:pr-12"
              style={{
                background: "var(--surface)",
                borderColor: "var(--border)",
                color: "var(--ink)",
              }}
            />
            {search ? (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Effacer la recherche"
                className="pressable absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md"
                style={{ color: "var(--ink-muted)" }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <kbd
                className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border px-1.5 py-0.5 text-[0.7rem] font-medium sm:inline"
                style={{
                  borderColor: "var(--border)",
                  color: "var(--ink-muted)",
                  background: "var(--surface-subtle)",
                }}
              >
                /
              </kbd>
            )}
          </div>
        </div>

        {/* Right Utilities */}
        <div className="order-2 ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2 md:order-3">
          {/* Primary Action: Near Me */}
          <button
            type="button"
            onClick={hasLocation ? onClearLocation : onLocate}
            disabled={locating}
            className="pressable inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold sm:text-[0.82rem]"
            style={
              hasLocation
                ? {
                    background: "var(--pharmacy)",
                    borderColor: "var(--pharmacy)",
                    color: "var(--pharmacy-on)",
                  }
                : {
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                    color: "var(--ink)",
                  }
            }
            title={
              hasLocation
                ? "Position active — cliquer pour désactiver"
                : "Trouver les pharmacies les plus proches"
            }
          >
            <LocateFixed
              className={`h-4 w-4 ${locating ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span className="hidden md:inline">
              {locating
                ? "Localisation..."
                : hasLocation
                ? "Position active"
                : "Autour de moi"}
            </span>
          </button>

          {/* Favorites Filter */}
          <button
            type="button"
            onClick={onToggleFavoritesOnly}
            aria-pressed={favoritesOnly}
            className="pressable inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold sm:text-[0.82rem]"
            style={
              favoritesOnly
                ? {
                    background: "var(--shift-day-soft)",
                    borderColor: "var(--shift-day-border)",
                    color: "var(--shift-day)",
                  }
                : {
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                    color: "var(--ink-secondary)",
                  }
            }
            title="Afficher vos pharmacies enregistrées"
          >
            <Bookmark
              className="h-4 w-4"
              fill={favoritesOnly ? "currentColor" : "none"}
              aria-hidden="true"
            />
            <span className="hidden lg:inline">Favoris</span>
            {favoritesCount > 0 && (
              <span
                className="tabular-nums rounded-full px-1.5 py-0.2 text-[0.72rem] font-bold"
                style={{
                  background: favoritesOnly
                    ? "var(--shift-day)"
                    : "var(--surface-subtle)",
                  color: favoritesOnly ? "#fff" : "var(--ink)",
                }}
              >
                {favoritesCount}
              </span>
            )}
          </button>

          {/* Install PWA CTA — only shown when browser install prompt is available */}
          {canInstall && onInstall && (
            <button
              type="button"
              onClick={onInstall}
              className="pressable inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold sm:text-[0.82rem]"
              style={{
                background: "var(--pharmacy-soft)",
                borderColor: "var(--pharmacy-border)",
                color: "var(--pharmacy)",
              }}
              title="Installer l'application Pharmacie24.ma"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Installer</span>
            </button>
          )}

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === "light" ? "Activer le mode nuit" : "Activer le mode jour"
            }
            className="pressable flex h-9 w-9 items-center justify-center rounded-xl border"
            style={{
              background: "var(--surface)",
              borderColor: "var(--border)",
              color: "var(--ink-secondary)",
            }}
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
