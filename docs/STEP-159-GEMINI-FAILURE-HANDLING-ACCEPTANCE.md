# WS-MICRO-159 — Provider timeout, malformed output and unusable output acceptance

Date: 2026-12-26
Status: COMPLETE — deterministic provider failure-injection acceptance
Environment: branch Preview CI; no live Gemini request because Step 155 key gate remains blocked

## Provider timeout handling

- [x] Gemini fetch retains its 45-second timeout.
- [x] Timeout aborts the upstream provider fetch through AbortController.
- [x] A provider timeout is distinguished from a client cancellation: timeout returns HTTP 504 with a retryable timeout message; client cancellation remains HTTP 499.
- [x] Added a regression test that accelerates only the 45-second timer in the test harness, verifies the upstream signal aborts, and asserts HTTP 504.

## Malformed and unusable provider output

- [x] Malformed provider JSON is rejected as HTTP 502 with a clear invalid-JSON message.
- [x] Empty candidate content is rejected as HTTP 502 and preserves the provider finish reason (e.g. `MAX_TOKENS`) in the diagnostic message.
- [x] A fullWebsite response with no usable pages is rejected (existing validation).
- [x] A fullWebsite response with pages but no usable sections is rejected as HTTP 502 rather than opening an empty site.
- [x] Existing fullCode incomplete-source checks continue to reject responses missing required HTML/CSS/JavaScript/React fields.
- [x] Provider/upstream and schema validation errors are mapped to HTTP 502; provider timeout is mapped to HTTP 504; client cancellation is mapped to HTTP 499.
- [x] Existing reserved-credit refund path remains active for failed/cancelled generation. Daily attempt counters remain counted once quota reservation has succeeded.

## CI validation

GitHub Actions run: **51987971067**  
Commit: `040b5a2afc8e2c1803dc22c47c04fd93b6f19faa`

- [x] **993/993 regression tests passed; 0 failed.**
- [x] Vite production build passed.
- [x] Rendered Website Studio keyboard/focus checks passed.
- [x] Generated HTML/CSS/JavaScript Chromium runtime check passed.
- [x] Generation progress/cancel/retry Chromium acceptance passed.
- [x] Cloudflare Preview smoke test passed, including app shell, built bundle and isolated Preview D1 health.
- [x] Workflow concluded SUCCESS.

## Scope qualification and safety

**WS-MICRO-159: COMPLETE** for timeout, malformed provider JSON, empty provider response and unusable fullWebsite/fullCode output handling under deterministic test fixtures. No live Gemini provider request was made because Step 155 remains blocked by the absent Preview-only `GEMINI_API_KEY`.

No Production environment, secrets, main branch, paid services, or unrelated projects were changed. PR #32 remains open, draft and unmerged.
