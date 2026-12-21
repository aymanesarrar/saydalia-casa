import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, MapPin, RotateCcw, Search, X } from "lucide-react";
import { CASABLANCA_ZONES, QUICK_QUARTIERS } from "../data/quartierZones";
import { normalizeText } from "../lib/filters";

interface QuartierFilterProps {
  selected: string[];
  onChange: (quartiers: string[]) => void;
  counts: Map<string, number>;
  allQuartiers: string[];
}

export function QuartierFilter({
  selected,
  onChange,
  counts,
  allQuartiers,
}: QuartierFilterProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    } else {
      setQuery("");
    }
  }, [open]);

  const toggleQuartier = (q: string) => {
    if (selectedSet.has(q)) {
      onChange(selected.filter((x) => x !== q));
    } else {
      onChange([...selected, q]);
    }
  };

  const toggleZone = (zoneQuartiers: string[]) => {
    const available = zoneQuartiers.filter((q) => (counts.get(q) ?? 0) > 0);
    if (available.length === 0) return;
    const allSelected = available.every((q) => selectedSet.has(q));
    if (allSelected) {
      const toRemove = new Set(available);
      onChange(selected.filter((q) => !toRemove.has(q)));
    } else {
      const merged = new Set(selected);
      available.forEach((q) => merged.add(q));
      onChange([...merged]);
    }
  };

  // Build grouped zones including any unmapped quartiers in "Autres secteurs"
  const groupedZones = useMemo(() => {
    const assigned = new Set<string>();
    const normQ = normalizeText(query);

    const zones = CASABLANCA_ZONES.map((zone) => {
      zone.quartiers.forEach((q) => assigned.add(q));
      const items = zone.quartiers
        .filter((q) => allQuartiers.includes(q))
        .filter((q) => !normQ || normalizeText(q).includes(normQ))
        .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));
      return { ...zone, items };
    }).filter((z) => z.items.length > 0);

    const extras = allQuartiers
      .filter((q) => !assigned.has(q))
      .filter((q) => !normQ || normalizeText(q).includes(normQ))
      .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));

    if (extras.length > 0) {
      zones.push({
        id: "autres",
        label: "Autres secteurs & Grand Casablanca",
        quartiers: extras,
        items: extras,
      });
    }
    return zones;
  }, [allQuartiers, counts, query]);

  const quickChips = useMemo(
    () =>
      QUICK_QUARTIERS.filter(
        (q) => (counts.get(q) ?? 0) > 0 || selectedSet.has(q)
      ),
    [counts, selectedSet]
  );

  const buttonLabel =
    selected.length === 0
      ? "Filtrer par quartier"
      : selected.length === 1
      ? selected[0]
      : `${selected[0]} +${selected.length - 1}`;

  return (
    <div
      className="border-b px-3 py-1.5 sm:px-5 sm:py-2"
      style={{
        background: "var(--bg)",
        borderColor: "var(--border)",
      }}
    >
      <div className="mx-auto flex max-w-[1600px] items-center gap-2">
        {/* Multi-Quartier Zone Picker Trigger */}
        <div ref={containerRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-haspopup="dialog"
            className="pressable inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-[0.82rem] font-semibold"
            style={
              selected.length > 0
                ? {
                    background: "var(--pharmacy)",
                    borderColor: "var(--pharmacy)",
                    color: "var(--pharmacy-on)",
                  }
                : {
                    background: "var(--surface)",
                    borderColor: "var(--border-strong)",
                    color: "var(--ink)",
                    boxShadow: "var(--shadow-sm)",
                  }
            }
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{buttonLabel}</span>
            <ChevronDown
              className="h-3.5 w-3.5 transition-transform duration-150"
              style={{ transform: open ? "rotate(180deg)" : "rotate(0deg)" }}
              aria-hidden="true"
            />
          </button>

          {/* Origin-Aware Multi-Quartier Popover (z-[600] sits cleanly above mobile toggle) */}
          {open && (
            <div
              role="dialog"
              aria-label="Choisir un ou plusieurs quartiers de Casablanca"
              className="popover-surface absolute left-0 top-full z-[600] mt-2 w-[min(92vw,420px)] overflow-hidden rounded-2xl border"
              style={{
                background: "var(--surface)",
                borderColor: "var(--border)",
                boxShadow: "var(--shadow-lg)",
              }}
            >
              {/* Search inside quartiers */}
              <div
                className="flex items-center gap-2 border-b p-3"
                style={{ borderColor: "var(--border)" }}
              >
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
                    style={{ color: "var(--ink-muted)" }}
                  />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Chercher un quartier (ex. Maârif, Oulfa, Aïn Chock...)"
                    className="w-full rounded-lg border py-1.5 pl-8 pr-3 text-xs"
                    style={{
                      background: "var(--surface-subtle)",
                      borderColor: "var(--border)",
                      color: "var(--ink)",
                    }}
                  />
                </div>
                {selected.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onChange([])}
                    className="pressable inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold"
                    style={{ color: "var(--garde)" }}
                  >
                    <RotateCcw className="h-3 w-3" />
                    Effacer
                  </button>
                )}
              </div>

              {/* Active Selection Pills */}
              {selected.length > 0 && (
                <div
                  className="flex flex-wrap gap-1.5 border-b px-3 py-2"
                  style={{
                    background: "var(--surface-subtle)",
                    borderColor: "var(--border)",
                  }}
                >
                  {selected.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => toggleQuartier(q)}
                      className="pressable inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                      style={{
                        background: "var(--pharmacy-soft)",
                        color: "var(--pharmacy-strong)",
                        border: "1px solid var(--pharmacy-border)",
                      }}
                    >
                      <span>{q}</span>
                      <X className="h-3 w-3" />
                    </button>
                  ))}
                </div>
              )}

              {/* Grouped Casablanca Zones */}
              <div className="thin-scroll max-h-[min(52vh,340px)] overflow-y-auto p-2">
                {groupedZones.length === 0 ? (
                  <p
                    className="px-3 py-6 text-center text-xs"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    Aucun quartier ne correspond à « {query} ».
                  </p>
                ) : (
                  groupedZones.map((zone) => {
                    const zoneActiveCount = zone.items.filter((q) =>
                      selectedSet.has(q)
                    ).length;
                    return (
                      <div key={zone.id} className="mb-3 last:mb-1">
                        <div className="flex items-center justify-between px-2 py-1">
                          <span
                            className="text-xs font-bold"
                            style={{ color: "var(--ink-secondary)" }}
                          >
                            {zone.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleZone(zone.items)}
                            className="text-[0.72rem] font-semibold hover:underline"
                            style={{ color: "var(--pharmacy)" }}
                          >
                            {zoneActiveCount === zone.items.length
                              ? "Tout retirer"
                              : "Tout le secteur"}
                          </button>
                        </div>

                        <div className="mt-0.5 grid grid-cols-1 gap-0.5 sm:grid-cols-2 sm:gap-1">
                          {zone.items.map((q) => {
                            const isChecked = selectedSet.has(q);
                            const cnt = counts.get(q) ?? 0;
                            return (
                              <button
                                key={q}
                                type="button"
                                onClick={() => toggleQuartier(q)}
                                className="pressable flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs"
                                style={
                                  isChecked
                                    ? {
                                        background: "var(--pharmacy-soft)",
                                        color: "var(--pharmacy-strong)",
                                        fontWeight: 600,
                                      }
                                    : {
                                        background: "transparent",
                                        color:
                                          cnt > 0
                                            ? "var(--ink)"
                                            : "var(--ink-muted)",
                                      }
                                }
                              >
                                <span className="flex min-w-0 items-center gap-1.5">
                                  <span
                                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                                    style={
                                      isChecked
                                        ? {
                                            background: "var(--pharmacy)",
                                            borderColor: "var(--pharmacy)",
                                            color: "var(--pharmacy-on)",
                                          }
                                        : {
                                            borderColor: "var(--border-strong)",
                                          }
                                    }
                                  >
                                    {isChecked && (
                                      <Check className="h-3 w-3 stroke-[2.6]" />
                                    )}
                                  </span>
                                  <span className="truncate">{q}</span>
                                </span>
                                <span
                                  className="tabular-nums shrink-0 text-[0.72rem]"
                                  style={{ color: "var(--ink-muted)" }}
                                >
                                  {cnt}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div
                className="flex items-center justify-between border-t px-3 py-2"
                style={{
                  borderColor: "var(--border)",
                  background: "var(--surface-subtle)",
                }}
              >
                <span
                  className="text-xs"
                  style={{ color: "var(--ink-muted)" }}
                >
                  {selected.length === 0
                    ? `${allQuartiers.length} quartiers disponibles`
                    : `${selected.length} quartier${selected.length > 1 ? "s" : ""} sélectionné${selected.length > 1 ? "s" : ""}`}
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="pressable rounded-lg px-3 py-1 text-xs font-semibold"
                  style={{
                    background: "var(--pharmacy)",
                    color: "var(--pharmacy-on)",
                  }}
                >
                  Appliquer
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Reset pill when quartiers selected */}
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="pressable inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold"
            style={{
              background: "var(--garde-soft)",
              borderColor: "var(--garde-border)",
              color: "var(--garde)",
            }}
            title="Afficher tous les quartiers de Casablanca"
          >
            <X className="h-3 w-3" />
            <span>Tous</span>
          </button>
        )}

        {/* Horizontal 1-Tap Popular Quartier Chips */}
        <div
          className="chip-scroll flex items-center gap-1.5 overflow-x-auto py-0.5 pr-6"
          aria-label="Accès rapide aux quartiers populaires de Casablanca"
        >
          {quickChips.map((q) => {
            const active = selectedSet.has(q);
            const cnt = counts.get(q) ?? 0;
            return (
              <button
                key={q}
                type="button"
                aria-pressed={active}
                onClick={() => toggleQuartier(q)}
                className="pressable inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium"
                style={
                  active
                    ? {
                        background: "var(--pharmacy-soft)",
                        borderColor: "var(--pharmacy-border)",
                        color: "var(--pharmacy-strong)",
                        fontWeight: 600,
                      }
                    : {
                        background: "var(--surface)",
                        borderColor: "var(--border)",
                        color: "var(--ink-secondary)",
                      }
                }
              >
                <span>{q}</span>
                <span
                  className="tabular-nums text-[0.7rem]"
                  style={{
                    color: active ? "var(--pharmacy)" : "var(--ink-muted)",
                  }}
                >
                  {cnt}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
