# Pharmacie24.ma (صيدلية 24 المغرب)

Live: **[https://pharmacie24.ma](https://pharmacie24.ma)**

Bilingual (FR + AR RTL) interactive map, PWA, and programmatic directory of **Pharmacies de Garde** (`24h/24`, `Nuit`, `Jour`) across **16 Moroccan cities**, plus a full Casablanca directory (`1,703` establishments across `56` quartiers) and national **Parapharmacies** coverage.

> **Loi marocaine 17-04:** Pure neutral public-service health utility — zero medication sales, zero medical advice, strict separation between pharmacies (`Schema.org/Pharmacy`) and non-drug parapharmacies (`Schema.org/HealthAndBeautyBusiness`).

## Key Capabilities

- **16 Moroccan Cities:** Casablanca, Rabat, Salé, Marrakech, Tanger, Fès, Agadir, Meknès, Oujda, Kénitra, Tétouan, Mohammedia, El Jadida, Beni Mellal, Safi, Nador.
- **Automated Twice-Daily Sync:** `.github/workflows/refresh-garde.yml` refreshes duty pharmacies twice daily (`07:05` & `21:45` UTC) and auto-deploys verified updates to Vercel.
- **1-Tap GPS "Garde la plus proche":** Finds and highlights the nearest open duty pharmacy with instant Google Maps, Waze, direct call, and WhatsApp share links.
- **2,002 Bilingual Static SEO Pages:** Pre-rendered FR & AR RTL hubs, city pages, quartier pages, and individual establishment profiles with JSON-LD & split sitemaps.
- **Installable Offline-Resilient PWA:** Network-first caching for live duty schedules with instant home-screen install support.

## Quick Start (DX)

```bash
bun install        # or npm install
bun run dev        # Vite dev server on http://localhost:5173
```

## Scripts

| Command | Description |
| --- | --- |
| `bun run dev` | Start Vite HMR dev server (`http://localhost:5173`) |
| `bun run build` | Type-check (`tsc -b`), build Vite bundle, and generate 2,002 FR+AR SEO pages |
| `bun run typecheck` | Run strict TypeScript check without emitting files |
| `bun run test` | Run Vitest unit test suite |
| `bun run refresh-garde` | Refresh live 16-city Moroccan Pharmacies de Garde JSON |
| `python3 scripts/verify_seo_build.py` | Independent verification gate (sitemaps, JSON-LD, PWA, analytics, Loi 17-04) |
