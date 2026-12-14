# ACU Audit Checkpoint 065 — Shared release rollback and Preview Worker template
Date: 2026-12-14

## Rollback API and tests
- `functions/api/rollback-shared-website.js`, blob e9ba947fbbe243aaa962fb4c5f6d32b3e4836246: Preview isolation + feature flag + D1/R2 checks; Owner Key hash auth; list/rollback actions; requires archived_at migration; blocks releases with cleanup locks; validates release ID and manifest/index.html; checks every asset with R2 HEAD; requires active verified primary platform domain; updates release statuses/settings in D1 batch and confirms active pointer on primary.
- Static follow-ups: D1 batch result counts are not individually checked (final active-pointer verification catches many but not every partial-state issue); asset verification uses HEAD existence, not content hash/size verification against manifest; list and rollback require all schema columns. Test concurrency/cleanup lock transitions with real D1, not just mocks.
- `tests/rollback-shared-website.test.js`, blob 55eb66c65625a7c76dd709185b6c8d3ea88d15b2: 13 named tests for Preview write block, Owner Key, archived restore, failed/incomplete release rejection, active domain requirement, concurrency, feature flag, release list, oversized body, missing R2 assets and absent R2 binding. Mocked D1/R2 only.

## Preview Worker deployment template
- `workers/published-sites/wrangler.preview.example.jsonc`, blob 148bb6166fa95c28a51c3e40a771d510a7122789: explicitly Preview-only template, `workers_dev=false`, placeholder D1 database name/ID and placeholder R2 bucket, cron `17 3 * * *` (daily 03:17 UTC), `SHARED_HOSTING_ENABLED=false`, placeholder domain `preview.example.invalid`.
- This is a template, not deployable configuration: placeholder resource names/IDs and disabled flag. It proves the Worker cron is designed, not that a real Worker or cron is deployed. R2 account activation is blocked; no live shared hosting Worker deployment confirmed.
- No production Worker configuration file was found alongside this template in the branch tree; deployment config and actual bindings remain outstanding.

## Safety
- Read-only source inspection. No Worker deployment, Wrangler command, D1/R2 mutation, route/domain/secret/PR/branch/Production change, ₹0.
- Full audit remains INCOMPLETE. Next inspect custom-domain API + tests and migrations 0007/0008.