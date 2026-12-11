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
| `trip_members` | Yes | `can_read_trip(trip_id)` | `can_write_trip(trip_id)` |
| `trip_expenses` | Yes | `can_read_trip(trip_id)` | `can_write_trip(trip_id)` |
| `expense_splits` | Yes | `can_read_trip(trip_id)` | `can_write_trip(trip_id)` |
| `trip_photos` | Yes | `can_read_trip(trip_id)` | `can_write_trip(trip_id)` |
| `user_cloud_connections` | Yes | Owner only (`auth.uid() = user_id`) | Owner only (`auth.uid() = user_id`) |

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

## 6. Google Drive OAuth, AES-256-GCM Token Encryption & Media Proxy

- **AES-256-GCM Token Encryption (`src/lib/security/tokenCrypto.ts`)**: Google OAuth `access_token` and `refresh_token` are encrypted server-side using Node's `crypto` (`aes-256-gcm` with a random 12-byte IV and 16-byte authentication tag, encoded as `iv.tag.ciphertext`) keyed by `process.env.CLOUD_TOKEN_ENCRYPTION_KEY` (64 hex chars / 32 bytes). `tokenCrypto.ts` imports `server-only` and `GOOGLE_CLIENT_SECRET` is strictly server-side.
- **Zero Token Exposure**: `user_cloud_connections` is locked to `auth.uid() = user_id` only, is never included in `get_shared_trip_snapshot`, and `/api/cloud/google/status` returns only a safe `CloudConnectionSummary` DTO (email, quota, status, root folder URL — never encrypted or plaintext tokens).
- **Least-Privilege `drive.file` Scope**: Koto requests only `https://www.googleapis.com/auth/drive.file` and `https://www.googleapis.com/auth/userinfo.email`, meaning Koto can only access folders and files it created—never the user's personal Drive files. OAuth `state` is HMAC-SHA256 signed and bound to `userId` + `returnTo` to prevent CSRF.
- **Media Proxy Authorization (`/api/photos/[photoId]/media`)**: Rather than making Google Drive files public, Koto streams image bytes server-side using the photo owner's decrypted token only after verifying either `can_read_trip` for the authenticated user or a valid, unrevoked, unexpired `shareToken` via `get_shared_trip_snapshot`.
