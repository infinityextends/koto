# Koto Architecture

Koto is designed as a **$0/month** full-stack editorial travel planner using Next.js 16 (App Router), React 19, Supabase Free Tier (PostgreSQL + Auth + RLS), and zero-key OpenStreetMap/OSRM geospatial services.

## System Overview

```mermaid
flowchart LR
  UI["Next.js App Router + React 19\n(Editorial Workspace, Timeline, MapLibre)"]
  API["Next.js Route Handlers\n(/api/trips, /api/ingest, /api/transit, /api/share, /api/photos, /api/cloud)"]
  DB["Supabase PostgreSQL + RLS\n(15 Tables + Share RPCs + Transit Cache)"]
  GEO["Photon / Nominatim\n(Zero-Key Geocoding)"]
  OSRM["OSRM Public Router\n(Foot / Driving Routes)"]
  GDRIVE["User's Google Drive\n(drive.file Photo Vault)"]
  GEMINI["Optional Gemini API\n(Unstructured Text Fallback)"]

  UI <-->|HTTPS + Cookies| API
  API <-->|Supabase SSR + RLS| DB
  API -->|4s AbortController| GEO
  API -->|4s AbortController| OSRM
  API <-->|AES-256-GCM OAuth| GDRIVE
  API -.->|Only if GEMINI_API_KEY set| GEMINI
```

## 1. 4-Tier Collapsible Hierarchy

Koto models every trip in four nested tiers:

1. **Trip** (`trips`): Top-level container with date range, currency, cover metadata, and owner/collaborator access.
2. **Destination** (`destinations`): Cities or regions within a trip, ordered via `sort_key` (`fractional-indexing`).
3. **Day** (`days`): Calendar days inside a destination (`day_number`, `date`, `title`, `notes`).
4. **PlaceBlock & TimelineItem** (`place_blocks`, `timeline_items`):
   - `place_blocks` live in the **Place Vault** (unscheduled ideas or reusable places).
   - `timeline_items` schedule a `place_block` onto a specific `day` with `start_time`, `duration_min`, and `sort_key`.

## 2. Two-Stage Workflow: Ingest -> Vault -> Timeline

```mermaid
sequenceDiagram
  participant User
  participant QuickIngest as QuickIngestBar (Cmd/Ctrl+K)
  participant IngestAPI as /api/ingest + ssrfGuard
  participant Vault as Place Vault (place_blocks)
  participant Timeline as Day Timeline (timeline_items)

  User->>QuickIngest: Paste URL or text
  QuickIngest->>IngestAPI: POST /api/ingest
  IngestAPI->>IngestAPI: Strategy selection + SSRF guard
  IngestAPI-->>QuickIngest: Extracted draft PlaceBlock(s)
  User->>Vault: Save to Vault
  User->>Timeline: Drag & Drop onto Day
  Timeline->>Timeline: Compute fractional sort_key + reconcile transit
```

## 3. Strategy Pattern Ingestion (`src/lib/ingestion/`)

`/api/ingest` uses a Strategy Pattern pipeline:

- **Google Maps Strategy**: Parses coordinates, place names, and `q=`/`@lat,lng` from Google Maps URLs.
- **Instagram / TikTok Strategy**: Handles social URLs gracefully without crashing on 403/429 bot walls; returns a `200 OK` partial draft preserving the original URL and an inline caption/location helper.
- **Web Article / Blog Strategy**: Fetches HTML via `ssrfGuard`, extracts readable content with `@mozilla/readability` + `linkedom` + `cheerio`, and pulls structured place candidates.
- **Unstructured Text Strategy**: Heuristic parser for multi-line notes, optionally enhanced by `@google/genai` only when `process.env.GEMINI_API_KEY` is configured.

## 4. Fractional Indexing & Transit Reconciliation

- **Ordering**: `timeline_items.sort_key` and `destinations.sort_key` use `fractional-indexing` (`generateKeyBetween`), allowing O(1) drag-and-drop reordering without renumbering all rows.
- **Transit Reconciliation**: When items on a day are reordered or inserted, `reconcileTransitSegments` preserves existing `transit_segments` (including manual line names, costs, and notes) for unchanged `(from_item_id, to_item_id)` pairs and creates/estimates new adjacent pairs.

## 5. Command-Pattern Undo/Redo

`src/stores/undoStore.ts` maintains a bounded command stack (`Cmd/Ctrl+Z` and `Cmd/Ctrl+Shift+Z`) for timeline mutations (add, remove, reorder, timing updates), paired with optimistic UI updates and API synchronization.

## 6. OSRM Postgres Cache (`transit_route_cache`)

To respect public OSRM rate limits and stay $0/month:
1. Coordinates are rounded to 5 decimal places and keyed by `(mode, origin, destination)` in `transit_route_cache`.
2. Cache hits return immediately from Postgres with simplified GeoJSON geometry.
3. Cache misses call OSRM with a **4-second `AbortController` timeout**.
4. On timeout or network failure, Koto falls back to Haversine distance × `1.3` (`is_estimated_fallback: true`) and always provides a 1-click Google Maps directions deep link.

## 7. Trip Members & Splitwise Settlement Engine (`src/lib/domain/splitEngine.ts`)

- **Integer Minor-Unit Accounting**: All amounts are stored as `bigint` minor units (`amount_minor`, `share_amount_minor`) using a deterministic currency minor-factor table (`1` for zero-decimal currencies like `JPY`/`KRW`/`VND`; `100` for `INR`/`USD`/`EUR`/`GBP`/etc.) to eliminate floating-point rounding drift.
- **Split Modes**: Supports `equal`, `exact`, `percentage`, and `shares` with largest-remainder distribution so `sum(shares) === amount_minor` is always preserved.
- **Debt Simplification**: `simplifyDebts` runs a greedy two-pointer minimum cash-flow algorithm across net member balances (supporting both `per_currency` and `base_currency` modes with `is_settlement` transfer entries).

## 8. Personal Google Drive Auto-Folder Photo Vault (`src/lib/cloud/`)

- **Zero-Cost Storage**: Photo binaries are never stored in Supabase Storage. Users connect their personal Google Drive via pure REST OAuth (`drive.file` + `userinfo.email`).
- **Auto-Folder Chain**: `driveFolderService.ts` idempotently creates and caches `Koto Trips / {Trip Title} / {City Name | _Trip General} / {Place Block Title}` using `appProperties` and verifies cached folder IDs are not trashed.
- **Direct Resumable Upload & Media Proxy**: Browsers upload directly to Google Drive via resumable `PUT` (with a `<= 4 MB` direct multipart fallback), then record lightweight metadata in `trip_photos`. Authorized viewers (including `/share/[token]` links) stream thumbnails and full-res images through `/api/photos/[photoId]/media` without making Drive files public.
