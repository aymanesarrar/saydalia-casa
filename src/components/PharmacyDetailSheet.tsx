import { useEffect } from "react";
import {
  Bookmark,
  Check,
  Clock,
  Copy,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  Share2,
  ShieldAlert,
  X,
} from "lucide-react";
import type { EnrichedPharmacy } from "../types/pharmacy";
import { buildWazeUrl, formatDistance } from "../lib/filters";
import { buildWhatsAppShareUrl, trackOutboundClick } from "../lib/analytics";

interface PharmacyDetailSheetProps {
  record: EnrichedPharmacy | null;
  onClose: () => void;
  isSaved: boolean;
  onToggleFavorite: (id: string) => void;
  onCopyAddress: (record: EnrichedPharmacy) => void;
  copiedId: string | null;
  onFilterByQuartier: (quartier: string) => void;
}

export function PharmacyDetailSheet({
  record,
  onClose,
  isSaved,
  onToggleFavorite,
  onCopyAddress,
  copiedId,
  onFilterByQuartier,
}: PharmacyDetailSheetProps) {
  useEffect(() => {
    if (!record) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [record, onClose]);

  if (!record) return null;

  const isGarde = record.category === "pharmacy_de_garde";
  const isPara = record.category === "parapharmacy";
  const isCopied = copiedId === record.id;

  return (
    <aside
      role="dialog"
      aria-label={`Détails de ${record.name}`}
      className="detail-sheet absolute bottom-2.5 left-2.5 right-2.5 z-[450] max-h-[56vh] overflow-y-auto rounded-2xl border p-3 sm:bottom-4 sm:left-4 sm:right-auto sm:max-h-[75vh] sm:w-[370px] sm:p-4 lg:w-[400px]"
      style={{
        background: "var(--surface)",
        borderColor: "var(--border)",
        boxShadow: "var(--shadow-lg)",
      }}
    >
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-bold"
            style={
              isGarde
                ? {
                    background: "var(--garde-soft)",
                    color: "var(--garde)",
                    border: "1px solid var(--garde-border)",
                  }
                : isPara
                ? {
                    background: "var(--para-soft)",
                    color: "var(--para)",
                    border: "1px solid var(--para-border)",
                  }
                : {
                    background: "var(--pharmacy-soft)",
                    color: "var(--pharmacy)",
                    border: "1px solid var(--pharmacy-border)",
                  }
            }
          >
            {isGarde
              ? "Pharmacie de garde"
              : isPara
              ? "Parapharmacie"
              : "Pharmacie"}
          </span>

          {isGarde && record.garde_shift && (
            <span
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold"
              style={{
                background: "var(--garde)",
                color: "var(--garde-on)",
              }}
            >
              <Clock className="h-3 w-3" />
              {record.garde_shift}
            </span>
          )}

          {record.distanceKm != null && (
            <span
              className="tabular-nums rounded-md px-2 py-0.5 text-xs font-semibold"
              style={{
                background: "var(--surface-subtle)",
                color: "var(--ink-secondary)",
              }}
            >
              à {formatDistance(record.distanceKm)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleFavorite(record.id)}
            aria-label={isSaved ? "Retirer des favoris" : "Enregistrer"}
            aria-pressed={isSaved}
            className="pressable flex h-8 w-8 items-center justify-center rounded-lg border"
            style={{
              background: isSaved ? "var(--shift-day-soft)" : "var(--surface)",
              borderColor: isSaved
                ? "var(--shift-day-border)"
                : "var(--border)",
              color: isSaved ? "var(--shift-day)" : "var(--ink-secondary)",
            }}
          >
            <Bookmark
              className="h-4 w-4"
              fill={isSaved ? "currentColor" : "none"}
            />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fiche"
            className="pressable flex h-8 w-8 items-center justify-center rounded-lg border"
            style={{
              background: "var(--surface)",
              borderColor: "var(--border)",
              color: "var(--ink-secondary)",
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Title */}
      <h2
        className="mt-2 font-display text-base font-extrabold leading-snug tracking-[-0.02em] sm:mt-2.5 sm:text-lg"
        style={{ color: "var(--ink)" }}
      >
        {record.name}
      </h2>
      {record.name_ar && (
        <p
          className="mt-0.5 text-sm font-semibold"
          style={{ color: "var(--ink-secondary)" }}
          dir="rtl"
        >
          {record.name_ar}
        </p>
      )}

      {/* Location Details */}
      <div
        className="mt-2 space-y-1.5 rounded-xl border p-2.5 text-xs sm:mt-3 sm:space-y-2 sm:p-3"
        style={{
          background: "var(--surface-subtle)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <MapPin
              className="mt-0.5 h-4 w-4 shrink-0"
              style={{ color: "var(--pharmacy)" }}
            />
            <div>
              <button
                type="button"
                onClick={() => onFilterByQuartier(record.quartier)}
                className="font-semibold hover:underline"
                style={{ color: "var(--ink)" }}
                title={`Filtrer par le quartier ${record.quartier}`}
              >
                {record.quartier}
              </button>
              <p
                className="mt-0.5 leading-relaxed"
                style={{ color: "var(--ink-secondary)" }}
              >
                {record.address}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onCopyAddress(record)}
            className="pressable inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[0.72rem] font-semibold"
            style={{
              background: "var(--surface)",
              borderColor: "var(--border)",
              color: isCopied ? "var(--pharmacy)" : "var(--ink-secondary)",
            }}
          >
            {isCopied ? (
              <>
                <Check className="h-3 w-3" />
                Copié
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                Copier
              </>
            )}
          </button>
        </div>

        {record.has_exact_gps && record.lat != null && record.lon != null && (
          <div
            className="tabular-nums border-t pt-2 text-[0.72rem]"
            style={{
              borderColor: "var(--border)",
              color: "var(--ink-muted)",
            }}
          >
            Coordonnées GPS : {record.lat.toFixed(5)}, {record.lon.toFixed(5)}
          </div>
        )}
      </div>

      {/* Garde Confirmation Note */}
      {isGarde && (
        <div
          className="mt-2 flex items-start gap-2 rounded-xl border px-2.5 py-1.5 text-[0.72rem] sm:mt-3 sm:px-3 sm:py-2 sm:text-[0.74rem]"
          style={{
            background: "var(--garde-soft)",
            borderColor: "var(--garde-border)",
            color: "var(--ink-secondary)",
          }}
        >
          <ShieldAlert
            className="mt-0.5 h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
            style={{ color: "var(--garde)" }}
          />
          <div>
            <p style={{ color: "var(--ink)" }}>
              Appelez avant de vous déplacer la nuit pour confirmer.
            </p>
            {record.garde_sources && (
              <p className="mt-0.5 hidden sm:block" style={{ color: "var(--ink-muted)" }}>
                Planning {record.garde_date} ({record.garde_sources})
              </p>
            )}
          </div>
        </div>
      )}

      {/* Primary Action Row — Single filled primary action per better-colors */}
      <div className="mt-2.5 grid grid-cols-2 gap-2 sm:mt-3.5">
        <a
          href={record.google_maps_url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackOutboundClick("google_maps", record)}
          className="pressable inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold sm:py-2.5"
          style={{
            background: isGarde ? "var(--garde)" : "var(--pharmacy)",
            color: isGarde ? "var(--garde-on)" : "var(--pharmacy-on)",
          }}
        >
          <Navigation className="h-3.5 w-3.5" />
          Google Maps
          <ExternalLink className="h-3 w-3 opacity-75" />
        </a>

        <a
          href={buildWazeUrl(record)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackOutboundClick("waze", record)}
          className="pressable inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold sm:py-2.5"
          style={{
            background: "var(--surface)",
            borderColor: "var(--border-strong)",
            color: "var(--ink)",
          }}
        >
          <Navigation className="h-3.5 w-3.5" />
          Ouvrir Waze
        </a>
      </div>

      {/* Call + 1-Tap WhatsApp Family Share Row */}
      <div className={`mt-2 grid gap-2 ${record.phone ? "grid-cols-2" : "grid-cols-1"}`}>
        {record.phone && (
          <a
            href={`tel:${record.phone.replace(/\s+/g, "")}`}
            onClick={() => trackOutboundClick("call", record)}
            className="pressable tabular-nums inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold sm:py-2.5"
            style={{
              background: "var(--surface-subtle)",
              borderColor: "var(--border)",
              color: "var(--ink)",
            }}
          >
            <Phone
              className="h-3.5 w-3.5 shrink-0"
              style={{ color: "var(--pharmacy)" }}
            />
            <span className="truncate">{record.phone}</span>
          </a>
        )}
        <a
          href={buildWhatsAppShareUrl(record)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackOutboundClick("whatsapp_share", record)}
          className="pressable inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold sm:py-2.5"
          style={{
            background: "var(--pharmacy-soft)",
            borderColor: "var(--pharmacy-border)",
            color: "var(--pharmacy)",
          }}
        >
          <Share2 className="h-3.5 w-3.5 shrink-0" />
          <span>WhatsApp</span>
        </a>
      </div>
    </aside>
  );
}
