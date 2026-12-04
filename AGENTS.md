# Koto — Global Workspace Rules

## Rule 1 — $0/Month Infrastructure Forever (Zero Paid APIs)
- **FORBIDDEN**: Google Maps Platform JS/Places/Directions API keys, Mapbox tokens, Clerk/Auth0 paid auth, paid scraping APIs (Apify/Firecrawl/ScrapingBee), or paid Redis/queues.
- **APPROVED $0 STACK**:
  - **App & API**: Next.js 16 (App Router, React 19, TypeScript `strict: true`) hosted on **Vercel Hobby**.
  - **Database, Auth & RLS**: **Supabase Free Tier** (PostgreSQL + Auth Email/Password, Magic Link, Google OAuth + Row-Level Security).
  - **Styling & Motion**: Tailwind CSS v4, `lucide-react` (`1.5px` stroke), `framer-motion` (spring accordions/drawers), `clsx`, `tailwind-merge`.
  - **Drag & Drop + Ordering**: `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`, `fractional-indexing`.
  - **State & Validation**: `@tanstack/react-query`, `zustand`, `zod`.
  - **Free Maps & Geo (Zero Keys)**:
    - Renderer: `maplibre-gl` + OpenFreeMap vector tiles (`https://tiles.openfreemap.org/styles/positron`) — MUST be dynamically imported with `{ ssr: false }`.
    - Geocoding: Photon (`https://photon.komoot.io/api/`) with Nominatim fallback (`https://nominatim.openstreetmap.org/search`).
    - Routing: OSRM (`https://router.project-osrm.org/route/v1/{foot|driving}/...`) cached in Postgres (`transit_route_cache`) + Haversine fallback + 1-click Google Maps deep links (`https://www.google.com/maps/dir/?api=1&...`).
  - **Ingestion**: `cheerio` + `@mozilla/readability` + `linkedom` + optional `@google/genai` (activated ONLY when `process.env.GEMINI_API_KEY` is present; 100% functional without it).
  - **Testing**: `vitest`, `@testing-library/react`, `@playwright/test`.

## Rule 2 — Claude-Inspired Editorial Aesthetic Law
- **Surfaces**: `#FAF9F5` parchment canvas, `#F4F2EC` sidebar rail, `#FFFFFF` elevated cards, `#F7F5EF` nested collapsible subcards/vault, `#EFECE3` hover.
- **Hairlines**: `#E8E4DA` subtle, `#DDD8CC` default, `#C9C3B5` strong.
- **Ink**: `#1F1E1C` primary, `#5C5952` secondary, `#8C887E` muted. **NEVER use pure `#000000` black or neon gradients.**
- **Accent**: `#C96442` warm terracotta primary, `#B55434` hover, `#F9EAE4` soft clay tint for active badges and keyboard focus rings.
- **Typography**: `Newsreader` (serif editorial headings for Trips, Cities, Days), `Plus Jakarta Sans` (clean friendly UI body), `JetBrains Mono` (`tabular-nums` for times, transit durations, coordinates, and currency).
- **Vibe**: Calm, warm, literary, clean, subtly cute micro-details (soft pastel category pills, crisp pill badges, organic vertical structural threads, gentle spring animations).

## Rule 3 — Strict Multi-Agent File Ownership & Security Boundaries
- Never edit files outside your assigned Write Scope during Wave 1.
- Code strictly against locked types in `src/types/database.ts`, `src/types/domain.ts`, and `src/types/contracts.ts`.
- Never import `SUPABASE_SERVICE_ROLE_KEY` in any `'use client'` module.
- Every database table MUST have `ENABLE ROW LEVEL SECURITY`.
- Never store raw share tokens in plaintext (SHA-256 `token_hash` only).
- Every outbound server `fetch()` in `/api/ingest` MUST pass through `ssrfGuard`.
- Zero-Shortcut Law: Never output `// TODO`, `// implement later`, stubbed handlers, fake in-memory DBs in production routes, or skipped tests.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
