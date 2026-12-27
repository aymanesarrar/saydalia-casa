import { Clock, Moon, Navigation, Sparkles, Stethoscope, Sun } from "lucide-react";
import type {
  CategoryFilter,
  PharmacyCategory,
  ShiftFilter,
} from "../types/pharmacy";

interface CategoryBarProps {
  category: CategoryFilter;
  onCategoryChange: (cat: CategoryFilter) => void;
  counts: Record<"all" | PharmacyCategory, number>;
  shift: ShiftFilter;
  onShiftChange: (shift: ShiftFilter) => void;
  shiftCounts: Record<string, number>;
  onNearestGarde?: () => void;
  onNearestParapharmacy?: () => void;
  locating?: boolean;
}

const CATEGORIES: Array<{
  id: CategoryFilter;
  label: string;
  shortLabel: string;
  accentVar: string;
  softVar: string;
  borderVar: string;
}> = [
  {
    id: "all",
    label: "Tout Casablanca",
    shortLabel: "Tout",
    accentVar: "var(--ink)",
    softVar: "var(--surface-subtle)",
    borderVar: "var(--border-strong)",
  },
  {
    id: "pharmacy_de_garde",
    label: "Pharmacies de garde",
    shortLabel: "De garde",
    accentVar: "var(--garde)",
    softVar: "var(--garde-soft)",
    borderVar: "var(--garde-border)",
  },
  {
    id: "parapharmacy",
    label: "Parapharmacies",
    shortLabel: "Parapharma",
    accentVar: "var(--para)",
    softVar: "var(--para-soft)",
    borderVar: "var(--para-border)",
  },
  {
    id: "pharmacy",
    label: "Pharmacies",
    shortLabel: "Pharmacies",
    accentVar: "var(--pharmacy)",
    softVar: "var(--pharmacy-soft)",
    borderVar: "var(--pharmacy-border)",
  },
];

const SHIFTS: Array<{
  id: ShiftFilter;
  label: string;
}> = [
  { id: "all", label: "Tous les créneaux" },
  { id: "24h/24", label: "24h/24" },
  { id: "Nuit", label: "Garde de nuit" },
  { id: "Jour (9h-23h)", label: "Garde de jour (9h–23h)" },
  { id: "Garde", label: "Autre garde" },
];

export function CategoryBar({
  category,
  onCategoryChange,
  counts,
  shift,
  onShiftChange,
  shiftCounts,
  onNearestGarde,
  onNearestParapharmacy,
  locating = false,
}: CategoryBarProps) {
  const showShifts =
    category === "pharmacy_de_garde" ||
    (category === "all" && shift !== "all");

  return (
    <div
      className="border-b px-3 py-1.5 sm:px-5 sm:py-2"
      style={{
        background: "var(--surface)",
        borderColor: "var(--border)",
      }}
    >
      <div className="mx-auto flex max-w-[1600px] flex-col gap-1.5 xl:flex-row xl:items-center xl:justify-between xl:gap-2.5">
        {/* Primary Category Segmented Control — single horizontal row on mobile/tablet */}
        <div className="chip-scroll flex items-center gap-1.5 overflow-x-auto pr-5 xl:overflow-visible xl:pr-0">
          <div
            role="tablist"
            aria-label="Catégories d'établissements"
            className="flex shrink-0 items-center gap-1.5"
          >
            {CATEGORIES.map((item) => {
              const active = category === item.id;
              const count = counts[item.id] ?? 0;
              return (
                <button
                  key={item.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => {
                    onCategoryChange(item.id);
                    if (item.id !== "pharmacy_de_garde" && item.id !== "all") {
                      onShiftChange("all");
                    }
                  }}
                  className="pressable inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold sm:gap-2 sm:px-3 sm:py-1.5 sm:text-[0.83rem]"
                  style={
                    active
                      ? {
                          background: item.softVar,
                          borderColor: item.borderVar,
                          color: item.accentVar,
                        }
                      : {
                          background: "transparent",
                          borderColor: "var(--border)",
                          color: "var(--ink-secondary)",
                        }
                  }
                >
                  {item.id === "pharmacy_de_garde" && (
                    <span
                      className="live-dot h-2 w-2 rounded-full"
                      style={{ background: "var(--garde)" }}
                      aria-hidden="true"
                    />
                  )}
                  {item.id === "parapharmacy" && (
                    <Sparkles
                      className="h-3.5 w-3.5"
                      style={{ color: "var(--para)" }}
                      aria-hidden="true"
                    />
                  )}
                  {item.id === "pharmacy" && (
                    <Stethoscope
                      className="h-3.5 w-3.5"
                      style={{ color: "var(--pharmacy)" }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.shortLabel}</span>
                  <span
                    className="tabular-nums rounded-md px-1.5 py-0.5 text-[0.72rem] font-bold"
                    style={{
                      background: active
                        ? "var(--surface)"
                        : "var(--surface-subtle)",
                      color: active ? item.accentVar : "var(--ink-muted)",
                    }}
                  >
                    {count.toLocaleString("fr-FR")}
                  </span>
                </button>
              );
            })}
          </div>

          {category === "parapharmacy" && onNearestParapharmacy ? (
            <button
              type="button"
              onClick={onNearestParapharmacy}
              disabled={locating}
              className="pressable inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold sm:px-3 sm:py-1.5 sm:text-[0.82rem]"
              style={{
                background: "var(--para-soft)",
                borderColor: "var(--para-border)",
                color: "var(--para)",
              }}
              title="Trouver la parapharmacie la plus proche par GPS — أقرب بارافارماسي"
            >
              <Navigation
                className={`h-3.5 w-3.5 ${locating ? "animate-pulse" : ""}`}
                aria-hidden="true"
              />
              <span>Parapharmacie la plus proche</span>
              <span className="hidden md:inline opacity-80" dir="rtl">
                · أقرب بارافارماسي
              </span>
            </button>
          ) : (
            onNearestGarde && (
              <button
                type="button"
                onClick={onNearestGarde}
                disabled={locating}
                className="pressable inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold sm:px-3 sm:py-1.5 sm:text-[0.82rem]"
                style={{
                  background: "var(--garde-soft)",
                  borderColor: "var(--garde-border)",
                  color: "var(--garde)",
                }}
                title="Trouver la pharmacie de garde la plus proche par GPS — أقرب صيدلية حراسة"
              >
                <Navigation
                  className={`h-3.5 w-3.5 ${locating ? "animate-pulse" : ""}`}
                  aria-hidden="true"
                />
                <span>Garde la plus proche</span>
                <span className="hidden md:inline opacity-80" dir="rtl">
                  · أقرب حراسة
                </span>
              </button>
            )
          )}
        </div>

        {/* Contextual Garde Shift Selector — single horizontal row on mobile/tablet */}
        {showShifts && (
          <div
            className="chip-scroll flex items-center gap-1.5 overflow-x-auto pr-5 xl:overflow-visible xl:pr-0"
            aria-label="Filtrer par horaire de garde"
          >
            {SHIFTS.filter((s) => s.id !== "Garde" || (shiftCounts["Garde"] ?? 0) > 0 || shift === "Garde").map((s) => {
              const active = shift === s.id;
              const cnt =
                s.id === "all"
                  ? counts.pharmacy_de_garde
                  : shiftCounts[s.id] ?? 0;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onShiftChange(s.id)}
                  className="pressable inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold"
                  style={
                    active
                      ? {
                          background: "var(--garde)",
                          borderColor: "var(--garde)",
                          color: "var(--garde-on)",
                        }
                      : {
                          background: "var(--surface-subtle)",
                          borderColor: "transparent",
                          color: "var(--ink-secondary)",
                        }
                  }
                >
                  {s.id === "24h/24" && <Clock className="h-3.5 w-3.5" />}
                  {s.id === "Nuit" && <Moon className="h-3.5 w-3.5" />}
                  {s.id === "Jour (9h-23h)" && <Sun className="h-3.5 w-3.5" />}
                  <span>{s.label}</span>
                  <span className="tabular-nums opacity-80">({cnt})</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
