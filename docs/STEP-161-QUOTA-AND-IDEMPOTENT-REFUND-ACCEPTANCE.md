# WS-MICRO-161 — Quota, rate-limit and idempotent credit/refund acceptance

Date: 2026-12-26
Status: COMPLETE — deterministic D1 quota/ledger test doubles
Environment: branch Preview CI; no live credit ledger or billing mutation

## IP-based free/network quota

- [x] Daily limit allows exactly 10 requests per UTC window.
- [x] The 11th request is blocked without incrementing the stored counter beyond 10.
- [x] 30 concurrent requests for the same Cloudflare client IP produce exactly 10 allowed reservations and 20 blocked requests; counter remains 10.
- [x] Different `CF-Connecting-IP` values receive separate hashed quota identities.
- [x] Changing client-controlled `X-Forwarded-For` does not rotate quota identity when `CF-Connecting-IP` is the same.
- [x] UTC day rollover creates a new quota window.
- [x] Missing/unavailable D1 fails closed.

## Authenticated account quota and credits

- [x] Authenticated quotas are scoped to verified user ID and honor the plan's `dailyGenerations` entitlement.
- [x] Unsubscribed/free users use the configured free daily limit.
- [x] After daily allowance is exhausted, one ledger credit is debited per permitted additional generation.
- [x] 8 concurrent requests against a daily limit of 2 and a balance of 3 yield exactly 2 daily reservations, 3 credit-backed reservations and 3 blocked requests.
- [x] Credit debits are recorded in the ledger with unique usage/idempotency keys.
- [x] Failed-generation credit refunds are idempotent sequentially and under 12 concurrent refund attempts for the same credit; exactly one refund ledger row is created.
- [x] The final credit balance is restored exactly once after the concurrent refund test.

## CI validation

GitHub Actions run: **51988944997**  
Commit: `083608025935d9baef913ab7dcbe69dabd0b22fd`

- [x] **1003/1003 regression tests passed; 0 failed.**
- [x] Vite production build passed.
- [x] Rendered Website Studio keyboard/focus checks passed.
- [x] Generated HTML/CSS/JavaScript Chromium runtime check passed.
- [x] Generation progress/cancel/retry Chromium acceptance passed.
- [x] Cloudflare Preview smoke test passed, including app shell, built bundle and isolated Preview D1 health.
- [x] Workflow concluded SUCCESS.

## Scope and safety

**WS-MICRO-161: COMPLETE** for IP/account quota reservation, concurrent limit enforcement, credit debits and idempotent refunds under deterministic test doubles. No live user credits, billing ledger, Production D1 or Production resources were changed. No paid API usage was made.

Live Gemini acceptance remains separately blocked by Step 155's missing Preview-only key. PR #32 remains open, draft and unmerged.
