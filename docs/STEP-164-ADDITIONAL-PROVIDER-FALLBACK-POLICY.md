# WS-MICRO-164 — Additional provider and fallback policy specification

Date: 2026-12-26
Status: SPECIFICATION COMPLETE — no additional provider enabled
Budget constraint: ₹0; no paid API usage or automatic paid fallback

## Current state

- Gemini is the only implemented and allow-listed provider under contract v1.
- Live Gemini Preview acceptance remains blocked until the user privately configures a Preview-only key (Step 155).
- No additional provider key, adapter, account, subscription or paid usage was added.

## Future adapter eligibility

Any additional provider is only a candidate until it has its own separately reviewed adapter and explicit authorization. It must:

1. Implement contract v1: prompt, model, JSON response format, bounded output tokens, AbortSignal and normalized structured JSON response.
2. Use a provider-specific server-side secret; never reuse the Gemini key or pass secrets into the provider-neutral request object.
3. Support cancellation, bounded timeout, safe error mapping, API-key redaction and the same website/fullCode schema validation.
4. Have its current free-tier eligibility, quotas, retention/data handling, regional availability and rate limits checked before enabling it.
5. Be enabled in isolated Preview first and pass adapter, schema, quota, cancellation, error and browser acceptance tests.
6. Remain disabled unless the user explicitly chooses/configures it. No provider is presumed free merely because it has a free signup tier.

## Fallback policy

- **No automatic provider failover.** A provider outage, timeout, rate limit, missing key, unsupported model or malformed output must not silently send the prompt/site data to another vendor.
- **No automatic paid fallback.** Paid providers, paid endpoints, overage billing and pay-as-you-go fallback are prohibited under the current ₹0 budget.
- If the selected provider is missing/unconfigured, return HTTP 503 with a safe configuration message before quota reservation or provider execution.
- If the selected provider is unsupported, return HTTP 503. Do not silently fall back to Gemini or any other provider.
- Client cancellation remains HTTP 499; provider timeout remains HTTP 504; malformed/unusable output remains HTTP 502.
- Provider rate-limit responses should be reported transparently. Bounded same-provider retry/backoff is a separate implementation task (Step 168); retries must not switch providers or exceed the configured quota/cost ceiling.
- A future manual fallback is allowed only when the user explicitly selects a separately allow-listed provider, its Preview-only secret is configured, and its free-tier limits are confirmed. It must be visible before sending website content.
- Provider selection is server-controlled through Preview configuration, not a caller-supplied arbitrary URL/model/key. No client may submit a custom provider endpoint.

## Data and privacy rules

- Do not send a prompt or website content to a secondary provider as a hidden fallback.
- Do not store provider API keys in D1, localStorage, sessionStorage, prompt history, logs, source code, or client responses.
- Do not persist full prompts/site content for cost telemetry; Step 169 should record aggregate provider/model/token/cost metadata with secret and content redaction.
- Production provider settings stay unchanged until a separately approved Production rollout.

## Implementation boundaries

- Step 164 is a policy/specification step only.
- Step 168 will implement bounded retry/backoff and provider health reporting under this policy.
- Step 169 will implement cost/usage telemetry under privacy rules.
- Adding a second provider requires a separate implementation and explicit free-tier approval; this document does not authorize one.

**WS-MICRO-164: SPECIFICATION COMPLETE.** No additional provider, API key, paid plan, or provider fallback was enabled.
