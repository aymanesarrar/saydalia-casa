# Saydalia Casa (صيدلية كازا)

Interactive spatial directory & map of **Pharmacies**, **Pharmacies de Garde** (24h/24, Nuit, Jour), and **Parapharmacies** across Casablanca, Morocco — with multi-quartier filtering, proximity sorting, and 1-click Google Maps / Waze / phone actions.

## Quick Start (DX)

```bash
bun install        # or npm install
bun run dev        # starts Vite dev server on http://localhost:5173
```

## Scripts

| Command | Description |
| --- | --- |
| `bun run dev` | Start Vite HMR dev server (`http://localhost:5173`) |
| `bun run build` | Type-check (`tsc -b`) and build optimized production bundle |
| `bun run typecheck` | Run strict TypeScript check without emitting files |
| `bun run test` | Run Vitest unit test suite (`src/lib/filters.test.ts`) |
| `bun run refresh-garde` | Fast (~4s) daily update of today's live Casablanca Pharmacies de Garde |
| `bun run refresh-data` | Full multi-source rebuild (all regular pharmacies, parapharmacies, OSM & garde) |

## Automatic Daily Garde Updates

`.github/workflows/refresh-garde.yml` runs `python3 refresh_garde.py` automatically twice daily (08:05 & 22:45 `Africa/Casablanca`) and supports manual runs via **Actions → Refresh Casablanca Pharmacies de Garde → Run workflow**. Whenever Casablanca's on-duty list changes, it commits the verified JSON/CSV outputs to `main`, triggering an automatic Vercel production deploy (~20s).

## Architecture

- `collect_casablanca_pharmacies.py` & `build_dataset.py` — Deterministic multi-source Python collector, deduplicator, GPS validator, and CSV/JSON exporter.
- `public/data/casablanca_pharmacies.json` — Verified classified dataset powering the web app.
- `src/styles/theme.css` — OKLCH perceptual color system (light coastal alabaster + tuned Atlantic night mode), semantic category colors, tactile micro-interactions, and reduced-motion / reduced-transparency rules.
- `src/data/quartierZones.ts` — Casablanca's 8 geographic arrondissement zones + quartier centers for automatic map `flyToBounds`.
- `src/lib/filters.ts` — Pure accent-insensitive search, multi-quartier filtering, scoped counts, Haversine distance sorting, and CSV export.
- `src/components/` — Modular React 19 UI (`Header`, `CategoryBar`, `QuartierFilter`, `PharmacyList`, `PharmacyMap`, `PharmacyDetailSheet`, `Toast`).
