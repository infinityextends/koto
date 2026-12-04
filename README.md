# Koto — Editorial Trip & Itinerary Studio

Koto is a calm, editorial, **$0/month** travel itinerary planner built with Next.js 16, React 19, Supabase Free Tier, MapLibre GL, and OpenStreetMap/OSRM. It turns scattered links (Google Maps, Instagram, TikTok, blogs, plain text) into a 4-tier collapsible itinerary with drag-and-drop scheduling, automatic transit estimation, and capability-token sharing.

## Highlights

- **4-Tier Collapsible Hierarchy**: `Trip → Destination → Day → PlaceBlock` with optimistic updates and Command-pattern `Undo`/`Redo` (`Cmd/Ctrl+Z`).
- **Two-Stage Workflow**: Ingest links/notes into the **Place Vault** (`Cmd/Ctrl+K`), then drag & drop places onto any Day Timeline.
- **Zero-Key Maps & Transit**: Interactive **MapLibre GL** map using OpenFreeMap Positron vector tiles, **Photon/Nominatim** geocoding, and **OSRM** routing cached in Postgres with Haversine fallback.
- **Privacy & Security First**: Row-Level Security (RLS) on all 10 Postgres tables, SHA-256 hashed share tokens, SSRF-guarded URL ingestion, and `noindex, nofollow` on private/shared routes.
- **Claude-Inspired Editorial Aesthetic**: Warm `#FAF9F5` parchment canvas, `#C96442` terracotta accents, `Newsreader` + `Plus Jakarta Sans` + `JetBrains Mono` typography.

## $0/Month Stack

| Layer | Technology | Cost |
|---|---|---|
| Framework & Hosting | Next.js 16 (App Router, React 19, TypeScript `strict: true`) on Vercel Hobby | $0/mo |
| Database, Auth & RLS | Supabase Free Tier (PostgreSQL + Email/Magic Link/Google OAuth + RLS) | $0/mo |
| Maps & Tiles | `maplibre-gl` + OpenFreeMap Positron (`https://tiles.openfreemap.org/styles/positron`) | $0/mo |
| Geocoding | Photon (`photon.komoot.io`) + Nominatim fallback | $0/mo |
| Routing & Transit | OSRM (`router.project-osrm.org`) + Postgres `transit_route_cache` + Haversine fallback | $0/mo |
| URL Ingestion | `cheerio` + `@mozilla/readability` + `linkedom` (+ optional `GEMINI_API_KEY`) | $0/mo |
| Styling & Motion | Tailwind CSS v4, `lucide-react`, `framer-motion`, `@dnd-kit/*`, `fractional-indexing` | $0/mo |
| Testing | Vitest, Testing Library, Playwright | $0/mo |

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment**:
   Copy `.env.example` to `.env.local` and fill in your Supabase project credentials:
   ```bash
   cp .env.example .env.local
   ```
   Required:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_APP_URL` (e.g. `http://localhost:3000`)
   Optional:
   - `GEMINI_API_KEY` (enhances unstructured text extraction; 100% functional without it)
3. **Run database migrations**:
   Apply `supabase/migrations/0001_initial_schema.sql` and `supabase/migrations/0002_rls_and_share_rpcs.sql` in your Supabase SQL Editor (or via Supabase CLI).
4. **Start the development server**:
   ```bash
   npm run dev
   ```

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production bundle |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint across the codebase |
| `npm run typecheck` | Run TypeScript compiler (`tsc --noEmit`) |
| `npm run test` | Run Vitest unit tests |
| `npm run test:e2e` | Run Playwright end-to-end smoke tests |

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [Security & Privacy](docs/SECURITY_AND_PRIVACY.md)
- [Deployment ($0 Setup)](docs/DEPLOYMENT.md)
- [Master Build Spec](docs/MASTER_BUILD_SPEC.md)
