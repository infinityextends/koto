# Koto — Editorial Trip & Itinerary Studio

**Travel planning that feels like an editorial notebook, not a spreadsheet.**

[**Live App**](https://itienary-planner.vercel.app) · [**Architecture**](docs/ARCHITECTURE.md) · [**Design System**](docs/DESIGN_SYSTEM.md) · [**Security & Privacy**](docs/SECURITY_AND_PRIVACY.md) · [**Deploy ($0/mo)**](docs/DEPLOYMENT.md)

---

## Demo Walkthrough (Full 1080p Tour)

![Koto Full-Tour Demo Walkthrough](docs/assets/koto-demo.gif)

> **1080p Full HD Video**: [Watch or Download `docs/assets/koto-demo.mp4`](https://github.com/infinityextends/koto/raw/main/docs/assets/koto-demo.mp4)
>
> **What's inside this 47-second tour**: Landing & Sign-In → New Trip (42 currencies) → 1-Click Demo Japan Trip → Day 1 Timeline Studio + Place Vault + Live Map side-by-side → Vault-to-Timeline scheduling & `Ctrl+Z` Undo → 4-Tier Collapsible Overview → Quick Ingest (`⌘K`) → **Expenses & Splits** (Splitwise debt simplification) → **Photos & Google Drive Vault** → Private Capability Sharing.

---

## Why Koto? (Motivation)

Planning a real trip usually turns into chaos across five different apps:
- Saved **Instagram Reels** and **TikToks** buried in collections
- **Google Maps** pins with no chronological order or transit context
- Bloated **spreadsheets** with broken formulas and zero visual calm
- Paid travel apps that lock collaboration, exports, or multi-city itineraries behind **$10–$20/month** subscriptions

**Koto** was built to replace all of that with a **calm, private, $0/month studio** that separates **inspiration capture** from **chronological scheduling**—wrapped in a warm, Claude-inspired editorial interface.

---

## What Koto Can Do For You

### 1. Capture Anywhere with Universal Quick Ingest (`⌘K` / `Ctrl+K`)
- Paste **Google Maps** links (short `maps.app.goo.gl` or full URLs), **Instagram Reels/Posts**, **TikTok**, **YouTube**, **travel blog articles**, or plain text notes.
- Search any place by name via **Photon / OpenStreetMap** geocoding—zero API keys required.
- Even when social platforms rate-limit automated scrapers, Koto preserves your original Reel/Post link and lets you attach a location smoothly.

### 2. Organize Without Clutter in the 4-Tier Collapsible Tree
- Zoom effortlessly across **Trip → City / Destination → Day → Timeline Studio**.
- Add, edit, and reorder cities and days anytime, or start in seconds with the **1-click Demo Japan Trip** (`Tokyo → Kyoto → Osaka`).

### 3. Drag, Schedule & Auto-Connect Transit
- Keep unscheduled ideas tidy in your **Place Vault** (`edit`, `tag`, `budget`, `booking status`, `source links`), then drag & drop them straight onto any Day Timeline.
- **First-class Transit Connectors** automatically appear between consecutive stops—estimating walking/driving/transit time & distance via **OSRM** (cached in Postgres with Haversine fallback) and giving you **1-click Google Maps Directions**.
- **Auto-cascade times** ripple-schedules your day automatically, and **30-step Undo/Redo (`⌘Z` / `⇧⌘Z`)** lets you experiment fearlessly.

### 4. Synced Live Map & Resizable Studio Panes
- View your **Place Vault** and **MapLibre GL Live Map** (OpenFreeMap Positron vector tiles) **side-by-side** with numbered terracotta pins and dashed route polylines.
- Drag the vertical split dividers to resize any panel, or collapse rails for deep focus.

### 5. Multi-Currency Budgeting, Splitwise Settlement & Private Capability Sharing
- Track budgets across **42 world currencies** (`INR`, `USD`, `EUR`, `GBP`, `JPY`, `AED`, `SGD`, `THB`, and more) rolled up from **Stop → Day → City → Trip**.
- **Trip Members & Splitwise Ledger**: Add companions (with optional payment handles like UPI/PayPal), log expenses directly from any Timeline Block or Transit Connector, split by **Equal**, **Exact**, **Percentage**, or **Shares**, fetch optional live FX rates via **Frankfurter API**, and settle up with greedy minimum-transfer debt simplification.
- **Personal Google Drive Photo Vault**: Connect your own Google Drive via the least-privilege `drive.file` scope. Koto auto-organizes uploads into `Koto Trips / {Trip} / {City} / {Place}` at **$0/month** storage cost and streams photos to authorized viewers via a secure server proxy.
- **Private by default**: protected by Postgres Row-Level Security (RLS) on all 15 tables and `noindex, nofollow` metadata.
- Generate **Can View** or **Can Edit** capability links with optional expiry and **1-click Revoke**—raw tokens are never stored in plaintext (SHA-256 `token_hash` only).
- Export any trip to **Markdown (`.md`)**, **JSON (`.json`)**, or **Print-Friendly View**.

---

## $0/Month Infrastructure Stack

| Layer | Technology | Cost |
|---|---|---|
| Framework & Hosting | Next.js 16 (App Router, React 19, TypeScript `strict: true`) on Vercel Hobby | $0/mo |
| Database, Auth & RLS | Supabase Free Tier (PostgreSQL + Email/Magic Link/Google OAuth + RLS) | $0/mo |
| Maps & Vector Tiles | `maplibre-gl` + OpenFreeMap Positron (`tiles.openfreemap.org`) | $0/mo |
| Geocoding | Photon (`photon.komoot.io`) + Nominatim fallback | $0/mo |
| Routing & Transit | OSRM (`router.project-osrm.org`) + Postgres `transit_route_cache` + Haversine fallback | $0/mo |
| URL Ingestion | `cheerio` + `@mozilla/readability` + `linkedom` (+ optional `GEMINI_API_KEY`) | $0/mo |
| Photo Storage | User's own Google Drive (`drive.file` scope, AES-256-GCM encrypted OAuth tokens) | $0/mo |
| FX Rates | Frankfurter API (`api.frankfurter.app`) + manual rate entry | $0/mo |
| Styling & Motion | Tailwind CSS v4, `lucide-react`, `framer-motion`, `@dnd-kit/*`, `fractional-indexing` | $0/mo |
| Testing | Vitest, Testing Library, Playwright | $0/mo |

---

## Quick Start (Local)

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment**:
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Supabase Free Tier credentials:
   - `NEXT_PUBLIC_SUPABASE_URL` (e.g. `https://<project-ref>.supabase.co`)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_APP_URL` (`http://localhost:3000`)
   - *(Optional)* `GEMINI_API_KEY` — enhances unstructured multi-place text extraction; 100% functional without it.
   - *(Optional)* `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `CLOUD_TOKEN_ENCRYPTION_KEY` — enables personal Google Drive Photo Vault; see [Deployment Guide](docs/DEPLOYMENT.md).
3. **Apply database migrations**:
   Run [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql), [`supabase/migrations/0002_rls_and_share_rpcs.sql`](supabase/migrations/0002_rls_and_share_rpcs.sql), and [`supabase/migrations/0003_members_splits_and_drive.sql`](supabase/migrations/0003_members_splits_and_drive.sql) in your Supabase SQL Editor.
4. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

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

---

## Documentation

- [Architecture & Data Flow](docs/ARCHITECTURE.md)
- [Claude-Inspired Design System](docs/DESIGN_SYSTEM.md)
- [Security, RLS & Privacy Model](docs/SECURITY_AND_PRIVACY.md)
- [5-Minute $0 Deployment Guide](docs/DEPLOYMENT.md)
- [Master Build Specification](docs/MASTER_BUILD_SPEC.md)
