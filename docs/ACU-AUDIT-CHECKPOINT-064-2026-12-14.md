# ACU Audit Checkpoint 064 — Shared publishing quota, publish API, Worker and Wrangler config
Date: 2026-12-14

## Two API files reviewed
1. `functions/api/_shared-publish-quota.js`, blob a3a20afdf653feb45c2961aa0ff5dc383b1f2145: five publishes/project/hour; UTC-hour key; deletes quota rows older than 7 days for that project; atomic UPSERT with guarded increment; fail-closed on D1 error. Static logic is coherent. Note quota cleanup runs only when a project publishes; old rows for inactive projects may persist until next publish (not global scheduled cleanup).
2. `functions/api/publish-shared-website.js`, blob fd23f9d466c44d1b88f258911f1788eac3f24365: feature flag + D1/R2/domain gating; Owner Key hash check; max 20MB/100 files; rejects traversal, duplicate and `api/` paths; requires index.html; stores immutable release manifest with SHA-256/content type; uploads to R2 and atomically activates D1 release/domain; preserves uploaded assets if activation committed but verification fails; fail-closed on quota/storage errors. Static review follow-ups: check MIME/content mismatch (content type derived from extension, not actual bytes); enforce HTML/CSP/sandbox policy for user-supplied JS; verify release current pointer/domain/one-primary invariants under D1 concurrent publish and rollback; quota is consumed before upload and not refunded on failed upload; R2 object cleanup depends on scheduled Worker and is not yet proven deployed.

## Published-site Worker review
- `workers/published-sites/index.js`, blob 62d88d756f8d5d398779f18e03b6f2ae922d1d41: validates host/path, blocks traversal/encoded slash/backslash/control characters, resolves active domain/project/release in D1, serves R2 object with content-type/nosniff/referrer/cache/ETag behavior, routes only published-site `/api/contact-submit` through tenant host identity, denies other non-GET/HEAD methods, and includes scheduled 90-day contact/30-day archive/24-hour failed-upload cleanup with per-release lock and stale-lock recovery.
- Worker code has a scheduled handler, but a live deployed Worker with the required D1/R2 bindings and daily cron was not established. The generated Pages Worker architecture read does not prove this custom published-sites Worker is deployed.
- Worker preview example config exists at `workers/published-sites/wrangler.preview.example.jsonc`; inspect its exact bindings/cron in the next batch.

## Critical Wrangler safety finding
- Root `wrangler.jsonc`, blob 9887b4d9e0e1091eaed3d462234e039074960f43, sets `pages_build_output_dir=./dist`, Pages name `ai-creation-universe`, and binds `DB` directly to Production database `acu-main-db` with its production database ID. Any local Wrangler D1 command that implicitly uses this root config can target Production. Do NOT run `wrangler d1 migrations apply`, local mutation tests, or any write command against this config. Require a separate explicit isolated Preview config and confirm target ID before any future migration operation.
- AI binding `AI` is also configured in root Wrangler. This config alone does not prove Pages deployment environment bindings; Cloudflare deployment-level settings must be separately checked.

## Test coverage and blockers
- `tests/publish-shared-website.test.js`, blob 3f23e4f51d7cd59bdb8bdbdbfb692ed303475129: 20 tests for Preview write block, missing bindings/schema, domain collision, publish races, immutable assets, Owner Key, traversal/reserved API paths, index.html, R2 upload failure, feature flag/domain, quota and oversized streaming upload. Mocked storage tests only; no live R2.
- R2 remains unavailable at account level; shared hosting publish path cannot be live-accepted under current ₹0 constraints.

## Safety and status
- Read-only GitHub inspection. No Wrangler command executed; no migration, D1, R2, Worker, Pages, PR, branch or Production mutation; ₹0.
- Full audit remains INCOMPLETE. Next inspect preview Worker config and rollback/custom-domain handlers and tests.