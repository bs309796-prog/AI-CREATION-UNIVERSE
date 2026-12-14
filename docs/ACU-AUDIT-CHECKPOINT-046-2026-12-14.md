# ACU Master Technical Audit — Checkpoint 046
Date: 14 December 2026
Source branch: website-studio-step1-editor-accessibility
Reviewed source HEAD: 95fc48f117dcd23eccbe19f7da0652ac23a1eadd

## Scope
Shared API helpers and remaining high-risk routes: contact submission/inbox, platform auth, generation quota, media generation/status, account profile write-on-read, shared publish quota, Preview middleware. Compared source with corresponding test suites.

## Confirmed controls
- `readContactBody` streams and enforces byte cap even without Content-Length; UTF-8 decode is fatal; JSON/form parsing separated. Owner Key hashes are SHA-256 and constant-time compared.
- Contact submission tests cover origin verification, honeypot, hourly atomic limit, spoofed X-Forwarded-For ignored, missing/invalid origin, streamed body cap and Preview block. It uses CF-Connecting-IP only.
- Inbox tests cover claim idempotency, owner auth, mark-read/delete, bounded pagination and Preview isolation. Inbox GET performs retention DELETE as part of read; this is a deliberate mutating read and should be reflected in UI/API semantics and failure handling.
- Platform auth validates JWT signature, issuer, authenticated audience/role, expiry and UUID subject; supports HS256 secret and ES256/RS256 JWKS. Existing tests only exercise HS256, malformed token, expiry and public config; asymmetric JWKS paths are untested.
- Generation quota uses CF-Connecting-IP only and atomic D1 insert/upsert; shared publish quota limits by project/hour and prunes old windows.
- Preview middleware blocks API routes on branch/hash previews unless explicit isolated-D1 opt-in; static and canonical Production behavior covered.
- Account profile GET upserts profile on every read, confirming prior write-on-read concern.

## New confirmed issues / gaps
1. Media API falls back to caller-controlled `X-Forwarded-For` when `CF-Connecting-IP` absent. This permits client-chosen quota identities in environments where the trusted header is absent; remove fallback and fail closed or use trusted platform identity.
2. Media API checks Content-Length only before `request.json()`; absent/understated Content-Length can bypass the 16KB request limit. Unlike contact/generate/publish readers, media does not stream-bound actual bytes.
3. Media quota is consumed before checking Workers AI binding/Gemini key/provider readiness. Misconfigured or provider-failing requests can consume daily quota without generation.
4. Media status GET retrieves stored interaction output using opaque interaction ID only; no owner/session authentication or explicit caller ownership check. Guessability may be limited, but ID possession is sole access control and should be assessed.
5. Media code creates `acu_media_usage` table at request time; no migration ledger/schema deployment evidence yet. This is runtime schema mutation and needs migration-based provisioning.
6. Media tests cover image/voice/video happy paths, quota exhaustion and missing DB/Preview guard, but do not cover spoofed XFF, actual streamed body cap, quota refund/readiness ordering, provider failure quota behavior, or status ownership.
7. Platform auth asymmetric JWKS ES256/RS256 signature paths and JWKS cache rotation/failure are untested.
8. Account profile endpoint's GET performs INSERT/UPSERT write on read; read-only client semantics and DB write load should be reconsidered.
9. Inbox list request deletes expired rows; this is a write-on-read path, unlike a pure GET and may affect retries/replicas.

## Safety
Source/test inspection only. No tests run, no D1 writes or schema changes, no provider calls, no Cloudflare changes, no deployments, no PR changes, no spending. Production untouched; ₹0.

## Remaining
- Review frontend API action wiring, route reachability and unused handlers; inspect all remaining tests.
- Review PR diffs/ancestry and exact-head CI.
- Reconcile deployed bindings/migrations and live security headers.
- Locate original 25-Nov master roadmap and map every requirement.
- Manual mobile acceptance.
- Full audit NOT COMPLETE.
