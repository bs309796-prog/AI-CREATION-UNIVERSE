# Step 225 — API Timeouts, Retries and Idempotency Review

**Date:** 2027-01-02  
**Scope:** Read-only review of API handlers, provider calls, publishing workflows, scheduled cleanup and isolated regression tests on Feature Branch `ws-micro-140-account-session-recovery`. No external API call, live customer request, Production database, deployment, or provider resource was exercised or changed.

## Evidence reviewed

- `functions/api/generate.js`, `functions/api/_generation-quota.js`, `tests/generate.test.js`, `tests/generation-quota.test.js`
- `functions/api/publish-website.js`, `tests/publish-website.test.js`
- `functions/api/publish-shared-website.js`, `functions/api/_shared-publish-quota.js`, `tests/publish-shared-website.test.js`
- `functions/api/cloud-project.js`, `tests/cloud-project.test.js`
- `functions/api/contact-submit.js`, `functions/api/contact-inbox/messages.js`, `tests/contact-submit.test.js`, `tests/contact-inbox.test.js`
- `workers/published-sites/index.js`, `tests/published-sites-worker.test.js`

## Existing controls verified in source/tests

1. **AI provider timeout and cancellation:** Gemini fetch uses an AbortController with a 45-second per-attempt timeout and propagates client cancellation. Regression tests assert upstream abort and HTTP 504/499 behavior.
2. **Bounded provider retries:** Gemini retries HTTP 500/502/503/504 at most twice, with 250 ms and 750 ms delays. Retry waits are cancellation-aware. HTTP 429 is not automatically retried and can forward the provider Retry-After value.
3. **Generation quota atomicity:** Account and anonymous daily quota counters use conditional atomic D1 UPSERT/RETURNING. Quota storage failure is fail-closed. Credit debits have idempotency keys, and failed generation credit refunds use a unique `generation-refund:<creditId>` key to avoid duplicate refunds.
4. **Cloud project writes:** Save/restore use D1 batches and return the version produced by their own transaction. Concurrent-save and concurrent-restore tests cover version correctness. Project deletion removes R2 assets before D1 metadata; tests cover retry after R2 cleanup or D1 deletion failure.
5. **Shared publishing:** Each publish creates a unique immutable release ID. D1 activation is batched; final active-release verification reads the primary. If activation committed but verification fails, release objects are deliberately preserved. Pre-activation failure attempts to remove uploaded objects and marks the release failed. Tests cover activation races, storage failures and quota responses.
6. **Scheduled release cleanup:** A cleanup lock prevents concurrent cleanup/rollback races. If R2 deletion or D1 finalization fails after manifest validation, the lock remains so a later scheduled run can retry object deletion; object deletion is designed to be repeatable.
7. **Contact submission:** Request size is bounded and rate limiting is an atomic per-project/per-edge-IP hourly counter. Rate-limit storage failure returns 503. These controls limit abuse but do not make message creation idempotent.

## Gaps and retry-safety risks

- **No overall generation deadline:** The 45-second timeout is per provider attempt. Up to three attempts plus retry delays can exceed 135 seconds overall; no single end-to-end deadline or explicit cap tied to the platform request budget was verified.
- **Ambiguous AI provider POST retries:** A timeout/network failure can occur after the provider accepted or completed a generation but before the response reaches ACU. Automatic retries of selected 5xx responses can therefore repeat provider work. No provider-supported idempotency key or request-result deduplication is evidenced. The daily quota is consumed before provider execution; ordinary quota consumption is not refunded on all failed/cancelled requests. Credit-based refunds are protected against duplicate refund entries, but the original credit debit and provider operation are not one atomic transaction.
- **Cloudflare Pages publishing:** The external Cloudflare API calls in `publish-website.js` use direct fetches without a visible AbortSignal timeout or bounded retry policy. Project creation, asset registration/upload and deployment POSTs have no ACU idempotency key or durable operation record. If the caller times out after the provider accepted a POST, a manual retry can repeat steps or create another deployment. Content-hash asset uploads are naturally more repeatable than deployment creation, but the full publish sequence is not proven idempotent.
- **Shared hosting publishing:** A fresh release UUID is generated for every request and quota is consumed per attempt. Repeating a request after an ambiguous client/network failure can upload and activate a second immutable release and consume another quota unit. The implementation preserves safety during activation races, but there is no client idempotency key or durable request-to-release mapping to return the original result.
- **Contact form:** A repeated visitor POST can create duplicate inbox messages. The per-hour rate limit does not deduplicate submissions, and no idempotency token/unique request constraint is evidenced. This is relevant when browsers or users retry after a lost response.
- **Cloud project save/restore:** Transactional versioning handles concurrency, but a repeated save or restore request is a new mutation/version, not a replay of the original result. No request idempotency key is evidenced. Delete is substantially retry-safe across the documented cleanup failure cases; repeat success after full deletion may still return not-found rather than the original success result.
- **Other endpoints:** Inbox mark-read and delete are state-setting/removal operations but a repeated delete may return 404, not a stable replay response. No common API-wide timeout, retry, idempotency middleware or operation-status endpoint was found.
- **Observability:** No shared durable operation ID linking client request, provider request, quota debit/refund, publish release and retry attempts was evidenced. Existing fixed error logs and bounded privacy-safe diagnostics do not provide a complete durable request timeline.

## Recommended hardening before public production use

1. Define an end-to-end deadline per API route, including provider calls and retry delays; enforce remaining time before starting another attempt.
2. Keep retries limited to clearly transient failures, use bounded exponential backoff with jitter, respect safe Retry-After semantics, and never automatically retry a non-idempotent POST after an ambiguous outcome unless the provider supports a matching idempotency key.
3. Add client-generated idempotency keys for generation, contact submission, cloud save/restore and both publishing routes. Persist a scoped request hash, operation state and response/result reference with a unique constraint; reject key reuse with a different payload and return the prior result for a completed replay.
4. For long-running provider/publish operations, persist a minimal operation record and expose a status/reconciliation path so clients can check an uncertain outcome before retrying.
5. Add explicit timeout/abort handling to Cloudflare API fetches and define per-step retry safety. Reconcile project creation/deployment state before repeating ambiguous provider POSTs.
6. Make quota charging/refunding policy explicit for timeout, cancellation, provider failure and duplicate replay. Ensure a replay does not consume another quota unit or credit.
7. Add regression tests for duplicate concurrent requests, same-key/different-payload conflicts, lost-response replay, timeout after upstream acceptance, partial publish recovery, and repeated contact submission. Use fake providers and isolated D1 fixtures only.
8. Introduce privacy-safe correlation IDs and durable, access-controlled operation/audit records without storing prompt text, contact content, credentials or private Owner Keys in logs.

## Acceptance

**PARTIAL — selected provider timeout/cancellation, bounded transient retries, atomic quotas, credit-refund deduplication, transactional project versioning, immutable shared releases and retryable cleanup are implemented and have isolated regression coverage. However, there is no common end-to-end timeout policy or idempotency/reconciliation layer. Ambiguous retries can duplicate provider work, deployments, releases, contact messages, or cloud versions. These gaps should be addressed before treating the APIs as production-resilient.**

This is a source and test review, not a live provider/network failure exercise. No production/preview resource, database, customer content, credential, DNS, R2 resource, paid service, main branch, or unrelated project was changed.

**Next sequential task:** WS-MICRO-226 — performance budgets review.
