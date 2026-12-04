# Koto Security & Privacy

Koto is built with strict defense-in-depth across database access, capability-based sharing, outbound URL ingestion, and search-engine privacy.

## 1. Row-Level Security (RLS) Matrix

Every table in `supabase/migrations/0001_initial_schema.sql` has `ENABLE ROW LEVEL SECURITY` enforced in `supabase/migrations/0002_rls_and_share_rpcs.sql`:

| Table | RLS Enabled | Read Policy | Write Policy |
|---|---|---|---|
| `profiles` | Yes | Authenticated user (`id = auth.uid()`) | Owner (`id = auth.uid()`) |
| `trips` | Yes | `can_read_trip(id)` (owner or collaborator) | `can_write_trip(id)` (owner or `editor`) |
| `destinations` | Yes | `can_read_trip(trip_id)` | `can_write_trip(trip_id)` |
| `days` | Yes | `can_read_trip(trip_id)` | `can_write_trip(trip_id)` |
| `place_blocks` | Yes | `can_read_trip(trip_id)` | `can_write_trip(trip_id)` |
| `timeline_items` | Yes | `can_read_trip(trip_id)` | `can_write_trip(trip_id)` |
| `transit_segments` | Yes | `can_read_trip(trip_id)` | `can_write_trip(trip_id)` |
| `trip_collaborators` | Yes | `can_read_trip(trip_id)` | `is_trip_owner(trip_id)` |
| `share_links` | Yes | `is_trip_owner(trip_id)` | `is_trip_owner(trip_id)` |
| `transit_route_cache` | Yes | Authenticated users | Authenticated users |

## 2. Client / Server Boundary

- `SUPABASE_SERVICE_ROLE_KEY` is **never** imported or referenced in any `'use client'` module.
- All standard user operations use `@supabase/ssr` with the anon key and user session cookies so Postgres RLS enforces authorization on every query.

## 3. SHA-256 Capability Share Tokens

- Raw share tokens are generated cryptographically and returned **once** at creation time.
- Only the **SHA-256 `token_hash`** is stored in `share_links` (never plaintext tokens).
- Public read-only access (`/share/[token]`) and edit-link claiming (`/api/share/claim`) execute via `SECURITY DEFINER` Postgres RPCs (`get_shared_trip_snapshot` and `claim_share_link`) that hash the incoming token with `pgcrypto` `digest(..., 'sha256')` and verify expiration and revocation.

## 4. SSRF Defense (`src/lib/ingestion/ssrfGuard.ts`)

Every outbound server `fetch()` in `/api/ingest` passes through `ssrfGuard`:

- **Protocol Allowlist**: Only `http:` and `https:` URLs are permitted.
- **DNS Resolution Check**: Hostnames are resolved prior to fetching; loopback (`127.0.0.0/8`, `::1`), private RFC1918 (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), link-local / cloud metadata (`169.254.0.0/16`, `fe80::/10`), and carrier-grade NAT (`100.64.0.0/10`) IPs are blocked.
- **Redirect & Size Limits**: Redirect targets are re-validated and response bodies are capped at **2 MB** with strict timeouts.

## 5. Search Engine Privacy (`noindex` & `robots.txt`)

- `src/app/robots.ts` disallows crawling of `/trip/`, `/share/`, `/dashboard/`, and `/api/`.
- `/share/[token]` exports `robots: { index: false, follow: false }` metadata (`<meta name="robots" content="noindex, nofollow" />`) so shared itinerary links are never indexed.
