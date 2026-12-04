# KOTO — MASTER AUTONOMOUS MULTI-AGENT BUILD SPECIFICATION

> **HOW TO READ THIS FILE (FOR THE COORDINATOR / LEAD AGENT)**
> This single document is the **complete, authoritative blueprint** for building **Koto** — a private, zero-infrastructure-cost, Claude-inspired modular travel itinerary web application.
> It contains:
> 1. **Antigravity Swarm, Plugin, Mode & Autonomy Protocol** (how to orchestrate yourself and your subagents)
> 2. **Global Workspace Rules** (to be written to `AGENTS.md` and `.agents/rules/koto-rules.md` in Wave 0)
> 3. **Product Vision, 4-Tier Collapsible UX & Feature Matrix**
> 4. **Zero-Cost 2026 Tech Stack & Software Design Patterns**
> 5. **Complete 10-Table Database Schema & RLS Security Model**
> 6. **Claude-Inspired Design System Report**
> 7. **Full Multi-Agent Roster & Exact Prompts (Wave 0 → Parallel Wave 1 → Wave 2)**
> 8. **Edge Cases, Documentation Deliverables & Strict 5-Gate Self-Evaluation Loop**

---

## 1. ANTIGRAVITY ORCHESTRATION, MODES & PLUGIN DIRECTIVE

You are operating inside **Google Antigravity** as the **Swarm Coordinator / Principal Orchestrator**. You have full autonomy to leverage Antigravity's native multi-agent capabilities, plugins, skills, and MCP integrations to deliver a verified, production-ready codebase in one continuous run.

### 1.1 Adaptive Orchestration Strategy
Use the highest-leverage execution mode available in your current Antigravity session:
1. **Primary Mode — Native `/swarm` (Shared Board Multi-Agent Team)**:
   - Act purely as **Coordinator**: do NOT write application code yourself.
   - Post clear public briefs to the shared board with explicit **Write Scopes (owned files/folders)**, **Forbidden Files**, and **Verification Commands**.
   - Spawn the specialized workers in **strict dependency waves** (see Section 7):
     - **Wave 0 (Sequential Gate)**: `@architect` builds the foundation, installs all dependencies, writes migrations/RLS, writes `AGENTS.md` + `.agents/rules/koto-rules.md`, and locks `src/types/*`. **Do NOT start Wave 1 until `@architect` reports `npx tsc --noEmit` = 0 errors on the board.**
     - **Wave 1 (Parallel Fan-Out)**: Spawn `@backend`, `@ui-hierarchy`, and `@timeline-map` **simultaneously**. Their Write Scopes are 100% disjoint so zero merge conflicts occur.
     - **Wave 2 (Sequential Integration & Verification)**: Once all three Wave 1 workers finish, spawn `@integrator-qa` alongside `@verifier` to wire cross-module seams, run tests, visually audit via the **Browser Subagent**, generate all production docs, and verify all 5 Quality Gates.
2. **Alternative Mode — `/run-workflow` (`pipeline` + `parallel`)**:
   - If running under `/run-workflow`, generate a deterministic orchestration pipeline: `pipeline(architect, parallel(backend, ui_hierarchy, timeline_map), integrator_qa, verifier)`.
3. **Alternative Mode — Swarm Plugins / Subagents / `/teamwork` / Single-Agent Fallback**:
   - If a Swarm Director plugin (e.g., `vibes-plug` or custom Antigravity subagent skills) is installed in the workspace or `~/.gemini/config/plugins/`, leverage its subagent delegation and domain skills (Next.js App Router, Tailwind v4, Supabase RLS, Playwright QA) while still obeying **every exact spec, file boundary, and design token in this document**.
   - If running single-agent (`/goal` or standard chat), execute Wave 0 → Wave 1 (sequentially) → Wave 2 yourself without skipping any file or verification gate.

### 1.2 Smart Tool, Model & Plugin Utilization
- **Model Routing (When Available)**: Prefer high-reasoning models (e.g., Gemini 4 Carbon / Pro) for **Coordinator**, **`@architect`**, and **`@verifier`** (architecture, SQL RLS security, adversarial diff review), and fast coding models for parallel Wave 1 file generation.
- **Browser Subagent (Mandatory in Wave 2)**: Boot the built app locally and dispatch the **Browser Subagent** at desktop (`1440×900`) and mobile (`390×844`) viewports to visually inspect typography, warm `#FAF9F5` parchment colors, collapsible hierarchy smoothness, layout overflow, and browser console errors.
- **MCP Servers (Opportunistic)**: If local MCP servers (e.g., Playwright MCP, Context7/Docs MCP, or Supabase MCP) are connected and authorized, use them to verify library syntax or validate SQL; never require live external cloud credentials for local builds or CI tests to pass.
- **Background Async Tasks**: Run slow operations (`npm install`, `npm run build`, Playwright installation/execution) asynchronously where supported so parallel workers are not blocked.
- **Zero-Shortcut Law**: Never output `// TODO`, `// implement later`, stubbed handlers, fake in-memory DBs in production routes, or skipped tests. Never weaken or delete test assertions to make a gate pass.

---

## 2. GLOBAL WORKSPACE RULES (BOOTSTRAP TO `AGENTS.md` & `.agents/rules/koto-rules.md`)

> **`@architect` MUST copy this section into `/AGENTS.md` AND `/.agents/rules/koto-rules.md` (with `trigger: always_on` frontmatter) during Wave 0 so every subsequently spawned worker automatically loads these laws.**

### Rule 1 — $0/Month Infrastructure Forever (Zero Paid APIs)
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

### Rule 2 — Claude-Inspired Editorial Aesthetic Law
- **Surfaces**: `#FAF9F5` parchment canvas, `#F4F2EC` sidebar rail, `#FFFFFF` elevated cards, `#F7F5EF` nested collapsible subcards/vault, `#EFECE3` hover.
- **Hairlines**: `#E8E4DA` subtle, `#DDD8CC` default, `#C9C3B5` strong.
- **Ink**: `#1F1E1C` primary, `#5C5952` secondary, `#8C887E` muted. **NEVER use pure `#000000` black or neon gradients.**
- **Accent**: `#C96442` warm terracotta primary, `#B55434` hover, `#F9EAE4` soft clay tint for active badges and keyboard focus rings.
- **Typography**: `Newsreader` (serif editorial headings for Trips, Cities, Days), `Plus Jakarta Sans` (clean friendly UI body), `JetBrains Mono` (`tabular-nums` for times, transit durations, coordinates, and currency).
- **Vibe**: Calm, warm, literary, clean, subtly cute micro-details (soft pastel category pills, crisp pill badges, organic vertical structural threads, gentle spring animations).

### Rule 3 — Strict Multi-Agent File Ownership & Security Boundaries
- Never edit files outside your assigned Write Scope during Wave 1.
- Code strictly against locked types in `src/types/database.ts`, `src/types/domain.ts`, and `src/types/contracts.ts`.
- Never import `SUPABASE_SERVICE_ROLE_KEY` in any `'use client'` module.
- Every database table MUST have `ENABLE ROW LEVEL SECURITY`.
- Never store raw share tokens in plaintext (SHA-256 `token_hash` only).
- Every outbound server `fetch()` in `/api/ingest` MUST pass through `ssrfGuard`.

---

## 3. PRODUCT VISION, HIERARCHY & COMPLETE FEATURE MATRIX

**Koto** makes travel planning feel effortless by separating **inspiration capture** from **chronological scheduling**, wrapped inside a deeply collapsible hierarchy.

### 3.1 The 4-Tier Collapsible Nested Card Architecture
Large multi-city trips stay serene and organized via progressive disclosure:
1. **Tier 1 — Trip Card (Country / Journey)**: e.g., `Japan · Nov 12–24 · 3 Cities · 18 Blocks · ¥84,500`.
   - Collapsible editorial card on the workspace canvas. Expanding reveals Tier 2 City subcards.
2. **Tier 2 — Destination Subcards (Cities / Regions)**: e.g., `Tokyo (4 Days)`, `Kyoto (3 Days)`, `Osaka (2 Days)`.
   - Nested inside the Trip card with a subtle vertical thread line and `framer-motion` spring expansion.
   - Displays date range, inter-city transfer badge (e.g., *Nozomi Shinkansen · 2h 15m*), city budget rollup, and nested Day subcards.
3. **Tier 3 — Day Plan Subcards**: e.g., `Day 1 · Shibuya & Meiji Backstreets · 5 Stops · 4.2 km`.
   - Shows miniature horizontal pill previews of scheduled stops, inline quick-expand summary, and click-to-focus into the **Day Timeline Studio** with a breadcrumb trail (`Japan › Tokyo › Day 1`).
4. **Tier 4 — Day Timeline Studio + Inter-Block Transit Connectors**:
   - **Left Chronological Gutter (`72px`)**: `JetBrains Mono` (`tabular-nums`) start times (`09:00`, `11:30`, `13:00`), duration spans, vertical dotted spine, and soft amber overlap warnings if two slots collide.
   - **Center Track**: Ordered **Place Building Blocks** dragged from the **Place Vault** or reordered vertically.
   - **Between Every Two Consecutive Blocks (First-Class Transit Connector)**: Interactive pill on a vertical dashed thread connecting Block $i \to i+1$: transport mode icon (`Walk`, `Metro`, `Train`, `Tram`, `Shinkansen`, `Bus`, `Taxi`, `Drive`, `Bike`, `Ferry`, `Flight`, `Other`), duration, distance, line/route name (e.g., *JR Yamanote Line · 14m*), estimated fare, notes (*"Take Exit 3B, tap Suica"*), inline mode/details editor popover, **Re-estimate route** button, and 1-click **↗ Directions** Google Maps deep link.

### 3.2 Two-Stage Workflow: Ingest → Vault → Drag & Schedule
1. **Universal Quick Ingest (`⌘K`) → Place Building Block**:
   - Paste any **Google Maps link** (short `maps.app.goo.gl` or full URL), **Instagram Reel/Post**, **TikTok**, **YouTube**, **blog/article URL**, raw recommendation text, or search a place by name.
   - Produces one or multiple structured **Building Blocks** inside the **Place Vault** (assignable to a City or Trip-wide Inbox).
   - Each Building Block encapsulates:
     - Title, Category (`food`, `cafe`, `sightseeing`, `stay`, `shopping`, `nature`, `nightlife`, `activity`, `transit`, `other`)
     - Geo-location (`lat`, `lng`, formatted address, Google Maps URL)
     - **Multiple Source Inspiration Links** (`source_links[]` preserving original Instagram Reels, posts, articles, YouTube, Maps links with platform icons & notes)
     - Utilities: `estimated_duration_min`, `cost_amount` + `cost_currency`, `opening_hours`, `booking_status` (`none`, `to_book`, `booked`, `paid`), `booking_url`, `booking_ref`, `tags[]`, Markdown `notes`.
2. **Drag & Compose → Timeline + Synced Live Map**:
   - Drag any block from the **Place Vault** directly into any index on the Day Timeline (with terracotta insertion indicator + floating `DragOverlay`).
   - Automatically snaps start time, reconciles adjacent **Transit Connectors** (preserving custom notes on unchanged pairs), asynchronously estimates route distance/duration via cached OSRM, and plots numbered terracotta pins (`1, 2, 3...`) + dashed polylines on the synced MapLibre map.
   - Supports **Auto-cascade times** (ripple-schedules the day from start time + durations + transit times), **Move to another Day**, **Return to Vault** (unschedule without deleting), and 30-step **Undo/Redo** (`⌘Z` / `⇧⌘Z`).

### 3.3 Privacy, Auth, Sharing & Extras
- **Private by Default**: Protected routes, strict Postgres RLS on all 10 tables, `robots.txt` + `noindex, nofollow` meta tags on `/trip/*` and `/share/*`.
- **Auth**: Warm minimal Sign In / Sign Up (Email + Password, Magic Link, Google OAuth ready).
- **Capability-Link Sharing**: Owners generate private share links scoped strictly to **`Can View`** or **`Can Edit`**, with optional expiry (`Never`, `7 days`, `30 days`), one-click copy, instant **Revoke**, and Collaborators role management.
- **One-Click Demo Japan Trip**: Empty dashboard includes an **"Explore with Demo Japan Trip"** button seeding a rich Tokyo → Kyoto → Osaka itinerary with real coordinates, realistic transit connectors (JR Yamanote, Ginza Line, Nozomi Shinkansen, Keihan Line), and sample blocks.
- **Export & Portability**: Export any Trip or Day to clean **Markdown**, **JSON**, or **Print-Friendly View** (`@media print`).

---

## 4. SOFTWARE ARCHITECTURE & MANDATORY DESIGN PATTERNS

Clean Modular Monolith inside Next.js 16 App Router (`domain/`, `ingestion/`, `repositories/`, `security/`, `stores/`, `components/`).

1. **Strategy Pattern + Optional AI Decorator (`src/lib/ingestion/`)**:
   - `IngestionStrategy` interface with concrete priority chain:
     1. `GoogleMapsUrlStrategy`: Expands short redirects, parses `@lat,lng`, `!3d/!4d`, `q=`, and title.
     2. `SocialMediaStrategy`: Handles Instagram (`/reel/`, `/p/`), TikTok, YouTube via oEmbed/OpenGraph. When Instagram rate-limits/blocks automated fetchers, returns `200 OK` with `{ status: 'partial', needsManualCaption: true, preservedUrl, platform: 'instagram', hint }` so the UI smoothly prompts an inline caption paste or Photon location picker while keeping the Reel link attached.
     3. `WebArticleStrategy`: Protected by `ssrfGuard`, parses with `linkedom` + `@mozilla/readability` + `cheerio`.
     4. `RawTextStrategy`: Parses multi-line recommendations or pasted notes.
   - `AiPlaceExtractorDecorator`: Optional; if `GEMINI_API_KEY` is configured, calls Gemini Flash (`@google/genai`) with Zod-enforced JSON output to extract **multiple** places from one Reel caption or blog article into checkable drafts.
2. **Repository Pattern (`src/lib/repositories/`)**: All Supabase database reads/writes live inside typed repositories (`tripRepository`, `destinationRepository`, `dayRepository`, `blockRepository`, `timelineRepository`, `shareRepository`). UI components never issue raw DB queries.
3. **Command Pattern (`src/stores/historyStore.ts`)**: Bounded 30-step Undo/Redo command stack (`⌘Z` / `⇧⌘Z`) wrapping optimistic timeline mutations.
4. **Pure Graph/Chain Integrity Engine (`src/lib/domain/timelineEngine.ts`)**:
   - Fractional indexing (`fractional-indexing`) for $O(1)$ reordering without bulk re-indexing.
   - `reconcileTransitSegments(orderedItems, existingSegments)` preserving custom/manual connectors for unchanged `(from_item_id, to_item_id)` adjacencies, creating connectors only for new pairs, and deleting orphaned edges.
   - `cascadeScheduleTimes` and `detectTimeOverlaps`.
5. **Capability-Token Security Pattern (`src/lib/security/shareAccess.ts`)**: 24-byte CSPRNG `base64url` token; only SHA-256 `token_hash` persisted in Postgres; validated via `SECURITY DEFINER` RPCs (`get_shared_trip_snapshot`, `claim_share_link`).

---

## 5. DATABASE SCHEMA & RLS SECURITY MODEL

Write two idempotent SQL migrations in `supabase/migrations/`:

### `0001_initial_schema.sql` (10 Tables + `pgcrypto` + Indexes)
1. **`profiles`**: `id uuid PK references auth.users(id) on delete cascade`, `email`, `full_name`, `avatar_url`, `default_currency default 'USD'`, `created_at` + auto-insert trigger on `auth.users`.
2. **`trips`**: `id uuid PK`, `owner_id uuid not null references auth.users(id) on delete cascade`, `title not null`, `subtitle`, `country_code`, `cover_emoji default '✦'`, `cover_color default '#EFECE6'`, `start_date date`, `end_date date`, `default_currency default 'JPY'`, `is_archived default false`, `created_at`, `updated_at`.
3. **`destinations`**: `id uuid PK`, `trip_id uuid not null references trips(id) on delete cascade`, `name not null`, `region`, `notes`, `start_date`, `end_date`, `center_lat double precision`, `center_lng double precision`, `arrival_transit_summary text`, `sort_key text not null`, `created_at`.
4. **`itinerary_days`**: `id uuid PK`, `trip_id uuid not null references trips(id) on delete cascade`, `destination_id uuid not null references destinations(id) on delete cascade`, `day_number int not null`, `date date`, `title not null`, `summary_notes`, `sort_key text not null`, `created_at`.
5. **`place_blocks`**: `id uuid PK`, `trip_id uuid not null references trips(id) on delete cascade`, `destination_id uuid references destinations(id) on delete set null`, `title not null`, `category check ('food','cafe','sightseeing','stay','shopping','nature','nightlife','activity','transit','other')`, `address`, `lat`, `lng`, `google_maps_url`, `cover_image_url`, `estimated_duration_min int default 60`, `cost_amount numeric(10,2)`, `cost_currency default 'USD'`, `opening_hours`, `booking_status default 'none' check ('none','to_book','booked','paid')`, `booking_url`, `booking_ref`, `source_links jsonb default '[]'::jsonb`, `tags text[] default '{}'`, `notes`, `created_by`, `created_at`, `updated_at`.
6. **`timeline_items`**: `id uuid PK`, `trip_id uuid not null references trips(id) on delete cascade`, `day_id uuid not null references itinerary_days(id) on delete cascade`, `block_id uuid not null references place_blocks(id) on delete cascade`, `sort_key text not null`, `start_time time`, `duration_min int default 60`, `slot_notes`, `is_completed default false`, `created_at`.
7. **`transit_segments`**: `id uuid PK`, `trip_id uuid not null references trips(id) on delete cascade`, `day_id uuid not null references itinerary_days(id) on delete cascade`, `from_item_id uuid not null references timeline_items(id) on delete cascade`, `to_item_id uuid not null references timeline_items(id) on delete cascade`, `mode default 'walk' check ('walk','metro','train','tram','shinkansen','bus','taxi','drive','bike','ferry','flight','other')`, `duration_min int`, `distance_m int`, `line_name`, `cost_amount numeric(10,2)`, `cost_currency`, `notes`, `route_geojson jsonb`, `is_manual_override default false`, `unique (from_item_id, to_item_id)`.
8. **`transit_route_cache`**: `cache_key text PK`, `distance_m int not null`, `duration_min int not null`, `route_geojson jsonb`, `cached_at timestamptz default now()`.
9. **`trip_collaborators`**: `trip_id uuid references trips(id) on delete cascade`, `user_id uuid references auth.users(id) on delete cascade`, `role check ('viewer','editor')`, `added_at`, `PK (trip_id, user_id)`.
10. **`share_links`**: `id uuid PK`, `trip_id uuid not null references trips(id) on delete cascade`, `token_hash text not null unique`, `permission check ('view','edit')`, `label`, `expires_at timestamptz`, `revoked_at timestamptz`, `created_by uuid not null references auth.users(id)`, `created_at`.

### `0002_rls_and_share_rpcs.sql`
- `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` on **all 10 tables**.
- Helper SQL functions: `public.can_read_trip(p_trip_id uuid)` and `public.can_write_trip(p_trip_id uuid)`.
- Full SELECT/INSERT/UPDATE/DELETE policies scoped strictly to owner/collaborator permissions.
- `SECURITY DEFINER` RPCs (`SET search_path = public`):
  - `get_shared_trip_snapshot(p_raw_token text)`: hashes `p_raw_token` with `encode(digest(p_raw_token, 'sha256'), 'hex')`, checks `revoked_at IS NULL` and expiry, returns full nested JSON trip snapshot + `permission` (or `NULL`).
  - `claim_share_link(p_raw_token text)`: upserts `auth.uid()` into `trip_collaborators` without downgrading an existing owner/editor, returns `trip_id`.

---

## 6. CLAUDE-INSPIRED DESIGN TOKENS (`src/app/globals.css`)

```css
:root {
  /* Surfaces — Warm Alabaster & Editorial Paper */
  --bg-canvas: #FAF9F5;
  --bg-sidebar: #F4F2EC;
  --bg-surface: #FFFFFF;
  --bg-surface-subtle: #F7F5EF;
  --bg-surface-hover: #EFECE3;

  /* Borders & Hairlines */
  --border-subtle: #E8E4DA;
  --border-default: #DDD8CC;
  --border-strong: #C9C3B5;

  /* Typography Ink — Warm Charcoal, Never Pure Black */
  --ink-primary: #1F1E1C;
  --ink-secondary: #5C5952;
  --ink-muted: #8C887E;

  /* Accents — Claude Terracotta & Clay */
  --accent-primary: #C96442;
  --accent-primary-hover: #B55434;
  --accent-soft: #F9EAE4;

  /* Category Soft Pastel Editorial Pills */
  --cat-food-bg: #FDF0E6;      --cat-food-ink: #A34E24;
  --cat-cafe-bg: #F6EFE6;      --cat-cafe-ink: #7A5230;
  --cat-sight-bg: #EBF2EE;     --cat-sight-ink: #38664D;
  --cat-stay-bg: #EEF0F7;      --cat-stay-ink: #435585;
  --cat-transit-bg: #EDF3F5;   --cat-transit-ink: #3B6073;
  --cat-shop-bg: #F8EEF3;      --cat-shop-ink: #8C4468;
  --cat-nature-bg: #EBF4EC;    --cat-nature-ink: #2F663A;
  --cat-night-bg: #F1EDF7;     --cat-night-ink: #5A4580;
  --cat-activity-bg: #FDF5E6;  --cat-activity-ink: #94621D;

  /* Radii & Tactile Elevation */
  --radius-card: 16px;
  --radius-subcard: 12px;
  --radius-pill: 9999px;
  --shadow-card: 0 1px 2px rgba(31, 30, 28, 0.04), 0 4px 12px rgba(31, 30, 28, 0.03);
  --shadow-drag: 0 12px 32px rgba(31, 30, 28, 0.12), 0 2px 6px rgba(31, 30, 28, 0.06);
}
```

---

## 7. MULTI-AGENT SWARM ROSTER & WORKER BRIEFS

> **COORDINATOR INSTRUCTION**: Execute these workers strictly by wave. Post each worker's exact Write Scope, Deliverables, and Verification Command onto the Swarm Board.

### Execution Topology

| Wave | Worker | Mode | Strict Write Scope (Disjoint Ownership) |
| :--- | :--- | :--- | :--- |
| **Wave 0** | **`@architect`** | Sequential (Gate) | `AGENTS.md`, `.agents/rules/koto-rules.md`, `package.json`, configs, `.env.example`, `supabase/migrations/*`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/robots.ts`, `src/middleware.ts`, `src/lib/supabase/*`, `src/types/*` |
| **Wave 1** | **`@backend`** | **Parallel** | `src/lib/domain/*`, `src/lib/ingestion/*`, `src/lib/repositories/*`, `src/lib/security/*`, `src/app/api/*`, `tests/unit/*` |
| **Wave 1** | **`@ui-hierarchy`** | **Parallel** | `src/components/ui/*`, `src/components/hierarchy/*`, `src/components/sharing/*`, `src/stores/*`, `src/app/page.tsx`, `src/app/(auth)/*`, `src/app/(app)/layout.tsx`, `src/app/(app)/dashboard/*`, `src/app/share/*` |
| **Wave 1** | **`@timeline-map`** | **Parallel** | `src/components/timeline/*`, `src/components/vault/*`, `src/components/map/*`, `src/app/(app)/trip/*` |
| **Wave 2** | **`@integrator-qa`** + **`@verifier`** | Sequential (Final) | Cross-module wiring fixes, `tests/e2e/*`, `docs/*`, `.github/workflows/supabase-keepalive.yml`, final `README.md` |

---

### WAVE 0 BRIEF — `@architect` (Foundation, Schema, Rules & Locked Contracts)
**Role**: Principal Architect & Foundation Engineer.
**Owned Files**: `AGENTS.md`, `.agents/rules/koto-rules.md`, `package.json`, `next.config.*`, `tsconfig.json`, `eslint.config.*`, `vitest.config.ts`, `playwright.config.ts`, `.env.example`, `supabase/migrations/*`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/robots.ts`, `src/middleware.ts`, `src/lib/supabase/*`, `src/types/*`.
**Tasks**:
1. Create `/AGENTS.md` and `/.agents/rules/koto-rules.md` (with `trigger: always_on` YAML frontmatter) containing Section 2's Workspace Rules so all Wave 1 & Wave 2 workers automatically inherit them.
2. Scaffold Next.js 16 (App Router, `src/`, TypeScript `strict: true`, Tailwind CSS v4) and install ALL dependencies upfront so Wave 1 never touches `package.json`:
   `next`, `react`, `react-dom`, `@supabase/supabase-js`, `@supabase/ssr`, `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`, `fractional-indexing`, `framer-motion`, `lucide-react`, `@tanstack/react-query`, `zustand`, `zod`, `maplibre-gl`, `clsx`, `tailwind-merge`, `cheerio`, `@mozilla/readability`, `linkedom`, `@google/genai`, plus devDependencies: `vitest`, `@vitejs/plugin-react`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `@playwright/test`, `tsx`.
3. Create `.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`, optional `GEMINI_API_KEY`).
4. Author `supabase/migrations/0001_initial_schema.sql` and `0002_rls_and_share_rpcs.sql` per Section 5 (all 10 tables, RLS on all 10 tables, `can_read_trip`/`can_write_trip`, `get_shared_trip_snapshot`/`claim_share_link`).
5. Author `src/app/globals.css` (Section 6 tokens + warm scrollbars + `@media print`), `src/app/layout.tsx` (`Newsreader`, `Plus_Jakarta_Sans`, `JetBrains_Mono`, React Query provider), `src/app/robots.ts` (disallow `/trip/`, `/share/`, `/dashboard/`, `/api/`), `src/lib/supabase/{client,server,middleware}.ts`, and `src/middleware.ts` (redirect unauthenticated `/dashboard` & `/trip/*` to `/login`; allow `/login` & `/share/*`).
6. Lock cross-agent TypeScript contracts in:
   - `src/types/database.ts` (exact DB rows for all 10 tables)
   - `src/types/domain.ts` (`TripWithTree`, `DestinationWithDays`, `DayWithTimeline`, `PlaceBlock`, `SourceLink`, `TimelineItemWithBlock`, `TransitSegment`, `BudgetSummary`, `IngestedPlaceDraft`, `ShareLinkSummary`, enums)
   - `src/types/contracts.ts` (Zod schemas for all API routes + shared component prop interfaces: `ShareTripModalProps`, `TripHierarchyProps`, `DayTimelineStudioProps`, `ItineraryMapProps`, `PlaceVaultDrawerProps`, `UiButtonProps`, etc.).
**Done Condition**: Run `npx tsc --noEmit` → 0 errors. Post completion summary on board to unblock Wave 1.

---

### WAVE 1 BRIEF A — `@backend` (Domain Engines, Ingestion Pipeline, Repositories & APIs)
**Role**: Staff Backend & Domain Systems Engineer.
**Owned Files**: `src/lib/domain/*`, `src/lib/ingestion/*`, `src/lib/repositories/*`, `src/lib/security/*`, `src/app/api/*`, `tests/unit/*`.
**Forbidden**: Do NOT edit `package.json`, `src/types/*`, `src/components/*`, or `src/app/(app)/*`.
**Tasks**:
1. **Pure Domain Engines (`src/lib/domain/`)**:
   - `timelineEngine.ts`: fractional index helpers, `reconcileTransitSegments` (preserving custom/manual overrides on unchanged adjacencies), `cascadeScheduleTimes`, `detectTimeOverlaps`.
   - `budgetEngine.ts`: multi-currency rollup (`Day → City → Trip`) summing block costs + transit fares.
   - `geoUtils.ts`: Haversine distance, `1.3x` urban factor, fallback speed estimation per transport mode, cache key rounding (4 decimals), Google Maps live transit directions URL builder.
   - `exportEngine.ts`: clean Markdown + JSON serializer for Trips and Days.
   - `demoJapanTrip.ts`: rich seed payload for **"Japan Autumn — Tokyo, Kyoto & Osaka"** with real coordinates, Instagram/article source links, and realistic transit connectors (JR Yamanote, Ginza Line, Nozomi Shinkansen, Keihan Line, walking paths).
2. **Ingestion Pipeline (`src/lib/ingestion/`)**:
   - `ssrfGuard.ts`: blocks non-HTTP(S), localhost, RFC1918 private ranges, IPv6 loopback/ULA, `169.254.169.254`, enforces 5s timeout & 2 MB max body.
   - `strategies/{googleMapsStrategy,socialMediaStrategy,webArticleStrategy,rawTextStrategy}.ts` (Instagram bot-blocking ALWAYS returns `200 OK` partial draft preserving URL + `needsManualCaption: true`).
   - `aiEnricher.ts`: optional Gemini Flash (`@google/genai`) multi-place extractor active ONLY when `GEMINI_API_KEY` is set; clean deterministic fallback otherwise.
   - `orchestrator.ts`: priority strategy chain + optional AI enricher + Photon geocoding.
3. **Repositories & Share Security**: `src/lib/repositories/{trip,destination,day,block,timeline,share}Repository.ts` + `src/lib/security/shareAccess.ts` (CSPRNG 24-byte `base64url`, SHA-256 hash, RPC callers).
4. **API Routes (`src/app/api/`)**:
   - `POST /api/ingest`
   - `GET /api/geocode` (Photon + Nominatim fallback, 4s timeout)
   - `POST /api/transit/estimate` (`transit_route_cache` lookup → OSRM → cache simplified GeoJSON → Haversine fallback)
   - `GET / POST / DELETE /api/share` (owner-only capability links; returns raw token once on creation)
   - `POST /api/trips/seed-demo` (creates the Japan Demo Trip for the authenticated user)
   - CRUD route handlers or Server Actions for Trips, Destinations, Days, Blocks, Timeline Items, and Transit Segments.
5. **Unit Tests (`tests/unit/`)**: `timelineEngine.test.ts`, `ingestion.test.ts`, `budgetEngine.test.ts`.
**Done Condition**: `npx vitest run` → 100% pass; `npx tsc --noEmit` → 0 errors in owned files.

---

### WAVE 1 BRIEF B — `@ui-hierarchy` (Claude UI Kit, Auth, Stores, Collapsible Hierarchy & Sharing)
**Role**: Staff Design Engineer.
**Owned Files**: `src/components/ui/*`, `src/components/hierarchy/*`, `src/components/sharing/*`, `src/stores/*`, `src/app/page.tsx`, `src/app/(auth)/*`, `src/app/(app)/layout.tsx`, `src/app/(app)/dashboard/*`, `src/app/share/*`.
**Forbidden**: Do NOT edit `src/lib/*`, `src/app/api/*`, `src/components/timeline/*`, `src/components/vault/*`, `src/components/map/*`, or `src/app/(app)/trip/*`.
**Tasks**:
1. **Editorial UI Kit (`src/components/ui/`)**: `Button`, `Card`, `Badge` (all pastel category variants), `Dialog`, `Popover`, `Input`, `Textarea`, `Select`, `Toast`, `EmptyState`, `Skeleton`. Warm focus rings (`#C96442`/`#F9EAE4`), `1.5px` Lucide icons, zero pure `#000000`.
2. **Zustand Stores (`src/stores/`)**:
   - `workspaceStore.ts`: expanded Trip/City/Day IDs, active focused `dayId`, right drawer tab (`'vault' | 'map'`), `hoveredBlockId`/`selectedBlockId` for Timeline ↔ Map sync, mobile sheet state.
   - `historyStore.ts`: bounded 30-step Command Pattern Undo/Redo (`⌘Z` / `⇧⌘Z`).
3. **Pages**:
   - `src/app/page.tsx`: Authenticated redirect to `/dashboard` or serene editorial landing page with Sign In CTA.
   - `src/app/(auth)/login/page.tsx`: Warm centered card with Email+Password Sign In/Up, Magic Link, and Google OAuth.
   - `src/app/(app)/layout.tsx`: Warm `#F4F2EC` sidebar rail, account menu, private badge.
   - `src/app/(app)/dashboard/page.tsx`: Trip cards grid + "+ New Trip" dialog + prominent **"Explore with Demo Japan Trip"** one-click seed button.
4. **Collapsible 4-Tier Hierarchy (`src/components/hierarchy/`)**:
   - `TripCard.tsx` (Tier 1: e.g., Japan) → `CitySubcard.tsx` (Tier 2: e.g., Tokyo/Kyoto/Osaka with vertical thread line, inter-city transit pill, `framer-motion` spring accordion) → `DaySubcard.tsx` (Tier 3: miniature stop pills, inline preview toggle, click to open Day Timeline Studio) + `BreadcrumbNav.tsx` (`Japan › Tokyo › Day 1`).
5. **Privacy & Sharing (`src/components/sharing/` & `src/app/share/[token]/page.tsx`)**:
   - `ShareTripModal.tsx`: `Private — Only you can access` badge, Create Link (`Can View` / `Can Edit` + Expiry), Copy URL, Revoke, Collaborators list.
   - `SharedTripBanner.tsx` & `src/app/share/[token]/page.tsx`: `noindex, nofollow` metadata, calls `get_shared_trip_snapshot`, clean revoked/404 screen, claim-to-edit flow for `edit` links, read-only collapsible hierarchy + timeline inspection.
**Done Condition**: Clean TypeScript check across owned files; zero `#000000` colors; full keyboard accessibility.

---

### WAVE 1 BRIEF C — `@timeline-map` (Day Timeline Studio, DnD, Transit Connectors, Vault & Map)
**Role**: Interactive Systems Engineer.
**Owned Files**: `src/components/timeline/*`, `src/components/vault/*`, `src/components/map/*`, `src/app/(app)/trip/*`.
**Forbidden**: Do NOT edit `src/lib/*`, `src/app/api/*`, `src/components/ui/*`, `src/components/hierarchy/*`, or `src/stores/*`.
**Tasks**:
1. **Place Vault & Quick Ingest (`src/components/vault/`)**:
   - `QuickIngestBar.tsx` (`⌘K`): detects URL vs search text; calls `POST /api/ingest` (supports multi-place draft checklist + graceful Instagram partial caption/location inline helper) or debounced `GET /api/geocode`.
   - `PlaceVaultDrawer.tsx`: filter by City/Inbox, Category, Tag, Search, Unscheduled-only; cards are `@dnd-kit` draggable straight onto the Day Timeline.
   - `BlockEditorModal.tsx` & `SourceLinksList.tsx`: edit all utilities (location/Photon autocomplete, duration, cost, opening hours, booking status/ref/URL, notes, tags, multiple Instagram/Article/Maps links).
2. **Sequential Day Timeline & Transit Connectors (`src/components/timeline/`)**:
   - `DayTimeline.tsx`: `@dnd-kit/core` + `@dnd-kit/sortable` + custom elevated `DragOverlay` + terracotta drop insertion bar; supports Vault → Timeline drop at any index AND vertical reordering; top bar with inline title edit, **"Auto-cascade times"**, Undo/Redo (`⌘Z`/`⇧⌘Z`), and budget/stop summary.
   - `TimeGutter.tsx`: `72px` `JetBrains Mono` (`tabular-nums`) chronological column with dotted spine and soft amber overlap indicators.
   - `TimelineBlockCard.tsx`: tactile `#FFFFFF` card with drag handle, category pastel badge, inline start-time & duration edit, Map pin button, Source Links popover, Booking status pill, Cost, expandable details tray, Return-to-Vault / Move-to-Day menu, hover sync with Map.
   - `TransitConnector.tsx`: rendered between every consecutive Block $i \to i+1$; dashed vertical thread + centered tactile pill (`🚆 JR Yamanote · 14m · 3.2 km · ¥170`) + `↗ Directions` deep link; click opens inline popover to switch transport mode (all 12 modes), edit line/duration/fare/notes, or click **Re-estimate route**.
3. **Synced Free Interactive Map (`src/components/map/`)**:
   - `ItineraryMap.tsx` + `DynamicItineraryMap.tsx` (`next/dynamic(..., { ssr: false })` with warm `#F7F5EF` skeleton).
   - MapLibre GL JS + OpenFreeMap Positron (`https://tiles.openfreemap.org/styles/positron`) with subtle warm CSS tint (`sepia(8%) saturate(92%)`).
   - Numbered terracotta pins (`1, 2, 3...`), dashed route polylines, muted Vault pins, bidirectional hover/click sync with timeline cards, "Fit to Day" button.
4. **Trip Workspace Page (`src/app/(app)/trip/[tripId]/page.tsx` & `TripWorkspaceClient.tsx`)**:
   - 3-pane adaptive layout: Left collapsible Country→City→Day tree rail, Center stage switching smoothly between Collapsible Hierarchy Overview and focused Day Timeline Studio, Right contextual panel (Vault | Live Map tabs, or split view ≥ 1440px, or bottom sheet < 1024px).
   - Wired with optimistic TanStack Query mutations, `historyStore` Undo/Redo, and automatic transit connector reconciliation.
**Done Condition**: MapLibre strictly SSR-safe; `@dnd-kit` supports pointer + touch + keyboard; clean TypeScript types.

---

### WAVE 2 BRIEF — `@integrator-qa` & `@verifier` (Integration, Browser QA, Docs & 5-Gate Audit)
**Role**: Staff Integrator, QA Automation Engineer, Technical Writer, and Adversarial Verifier.
**Tasks**:
1. **Cross-Module Integration**: Resolve any import mismatches, Server/Client component boundary issues, or state wiring gaps across Waves 0 & 1.
2. **Documentation & Zero-Cost Ops**:
   - Archive this original build spec to `docs/MASTER_BUILD_SPEC.md`.
   - Write a crisp, user-facing production **`README.md`** (overview, architecture summary, $0 stack table, quick start, scripts).
   - Write **`docs/ARCHITECTURE.md`** (Mermaid diagrams, 4-tier model, Strategy Pattern ingestion, Fractional Indexing + Transit Reconciliation, Command Undo/Redo, OSRM Postgres cache).
   - Write **`docs/DESIGN_SYSTEM.md`** (Claude-inspired tokens, typography, motion, accessibility).
   - Write **`docs/SECURITY_AND_PRIVACY.md`** (RLS matrix for all 10 tables, SHA-256 capability token crypto, SSRF defense, `noindex` protection).
   - Write **`docs/DEPLOYMENT.md`** (5-minute $0 setup on Supabase Free Tier + Vercel Hobby + OAuth + optional `GEMINI_API_KEY` + Keepalive setup).
   - Write **`.github/workflows/supabase-keepalive.yml`** (scheduled every 5 days so Supabase Free Tier never auto-pauses).
3. **E2E Smoke Suite (`tests/e2e/smoke.spec.ts`)**: Verify auth redirect on `/dashboard` & `/trip/*`, clean `/login` warm render with zero console errors, `/share/invalid-token-123` safe invalid state + `noindex` meta tag, and `/robots.txt` disallow rules.
4. **Execute All 5 Quality Gates (Fix & Re-Run Until 100% Green)**:
   - **Gate 1 — Build & Static Integrity**: `npx tsc --noEmit` (0 errors), `npm run lint` (0 errors), `npm run build` (clean production build, zero SSR errors).
   - **Gate 2 — Automated Tests**: `npx vitest run` (100% pass) + Playwright E2E smoke test passing against local production server.
   - **Gate 3 — Browser Subagent Visual & UX Audit**: Launch local server and inspect desktop (`1440×900`) and mobile (`390×844`) screenshots via Antigravity's **Browser Subagent** — verify `#FAF9F5` parchment canvas, zero `#000000` pure black, `Newsreader` + `JetBrains Mono` font rendering, `#C96442` terracotta accents, zero horizontal overflow, zero console errors. Fix any visual defects and re-capture.
   - **Gate 4 — Security & Privacy Audit (`@verifier`)**: Verify `ENABLE ROW LEVEL SECURITY` on all 10 tables; grep `'use client'` for zero `SUPABASE_SERVICE_ROLE_KEY`; verify SHA-256 `token_hash` only in `share_links`; verify `ssrfGuard` guards every `fetch()` in `/api/ingest`.
   - **Gate 5 — Final Walkthrough Artifact**: Present a clear engineering summary containing Gate 1–4 command outputs, Browser Subagent verification notes/screenshots, and the 5-minute `$0` Supabase + Vercel launch checklist.

---

## 8. MANDATORY EDGE CASES TO HANDLE PROACTIVELY

1. **Instagram / TikTok Blocking**: Never crash with 403/429 on `/api/ingest`; return graceful `200 OK` partial draft preserving the original Reel/Post URL + inline location/caption helper.
2. **SSRF Defense**: Resolve hostnames before server-side `fetch()` and block private IPv4/IPv6 ranges, localhost, metadata IPs (`169.254.169.254`), and responses > 2 MB.
3. **OSRM / Photon Timeouts**: 4-second `AbortController` timeout with seamless Haversine × `1.3` fallback (`is_estimated_fallback: true`).
4. **Transit Preservation on Reorder**: Inserting/moving unrelated blocks MUST preserve existing manual transit notes/lines for unchanged `(from_item_id, to_item_id)` pairs.
5. **Free-Tier Storage Longevity**: Store simplified GeoJSON (5-decimal precision) in `transit_route_cache` and external preview URLs instead of uploading raw images to Supabase Storage by default.
6. **MapLibre SSR Safety**: Always load MapLibre behind `next/dynamic(..., { ssr: false })` with a warm parchment skeleton fallback.