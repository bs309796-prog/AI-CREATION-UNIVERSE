# WS-MICRO-163 — Provider-neutral AI generation contract acceptance

Date: 2026-12-26
Status: COMPLETE — contract v1 implemented; Gemini is the only enabled adapter
Environment: branch PR CI; no live provider call and no additional provider/API usage

## Contract v1

Added `functions/api/_ai-provider-contract.js` as the shared configuration/request boundary.

- [x] Provider configuration is resolved centrally from server-side environment variables.
- [x] Default provider is `gemini`; the explicit supported-provider allow-list currently contains only `gemini`.
- [x] Missing Gemini credentials are reported as HTTP 503 without inventing credentials or falling back to another provider.
- [x] Unsupported provider IDs fail closed with HTTP 503; the Gemini key is never inherited by an unsupported provider.
- [x] Provider request contract is versioned (`contractVersion: 1`) and carries only prompt, model, JSON response format, bounded output-token budget and AbortSignal.
- [x] API keys remain outside the provider-neutral request object and are passed only to the provider-specific adapter.
- [x] Token budget is validated in the range 1–16,384.
- [x] The adapter contract returns normalized parsed JSON to the common website/fullCode schema pipeline; provider HTTP envelopes do not escape to the caller.
- [x] Provider-specific adapter receives cancellation signal; shared timeout, cancellation and HTTP error mapping remain common.
- [x] Provider HTTP error messages redact the configured API key before returning user-facing error text.

## Current adapter and explicit non-goals

- Gemini is the only implemented provider adapter.
- No OpenAI, Anthropic, third-party or paid provider was added.
- No automatic provider fallback, key sharing, cross-provider credential reuse, or Production provider configuration was added.
- Future providers must implement the same request/response/error contract and be explicitly allow-listed before use.

## Automated acceptance

- [x] Unit tests cover default provider resolution, missing-key state, unsupported provider rejection, contract version, JSON format, model/token budget, signal propagation, frozen request object and API-key exclusion.
- [x] API tests verify unsupported provider selection returns HTTP 503 before provider execution and provider error text cannot leak the configured API key.
- [x] Existing Gemini tests verify JSON response mode, model, output-token limit, timeout, cancellation, malformed JSON and output normalization.

## CI validation

GitHub Actions PR run: **51990208104**  
Commit: `393cb3381b5834f13577360d3626bccc11c406b6`

- [x] **1012/1012 regression tests passed; 0 failed.**
- [x] Vite production build passed.
- [x] Rendered Website Studio keyboard/focus checks passed.
- [x] Generated HTML/CSS/JavaScript Chromium runtime check passed.
- [x] Generation progress/cancel/retry Chromium acceptance passed.
- [ ] Cloudflare Preview smoke is not run for this pull_request event; the last successful push smoke is recorded in the preceding Step 162 acceptance. No Production deployment was made.

## Completion and safety

**WS-MICRO-163: COMPLETE** for the provider-neutral contract and the currently supported Gemini adapter. This step does not claim a live provider request; Step 155 remains blocked by the missing Preview-only `GEMINI_API_KEY`.

No new paid service, provider key, billing, Production configuration, or unrelated project was added or changed. PR #32 remains open, draft and unmerged.
