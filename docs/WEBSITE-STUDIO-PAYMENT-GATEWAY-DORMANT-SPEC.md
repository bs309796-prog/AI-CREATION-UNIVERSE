# Website Studio Payment Gateway — Dormant Integration Specification

**Status:** DORMANT — specification only; no payment gateway is selected, connected, configured, or enabled.  
**Scope:** Website Studio storefront checkout.  
**Current supported payment method:** Cash on Delivery (COD) only.  
**Activation authority:** Explicit owner approval is required before any provider selection, account connection, credential storage, paid transaction, or production activation.

## 1. Current behavior and hard boundary

- Storefront checkout accepts only `cash_on_delivery`.
- Any other `paymentMethod` is rejected by the server with HTTP 400 and the message that online payments are not enabled.
- The browser never receives provider credentials, private keys, webhook secrets, or payment API tokens.
- Order totals, currency, tax, shipping, stock reservation and order status remain server-controlled.
- The current order state machine does not treat a browser redirect or client callback as proof of payment.
- No gateway package, provider binding, payment-intent route, webhook route, payment account, or payment secret is active.
- COD remains available and is not blocked by this dormant specification.

## 2. Provider-neutral future adapter contract

Only after written approval, introduce a server-only adapter with a narrow interface:

- `createCheckoutSession({ orderId, amountMinor, currency, idempotencyKey, returnUrls })`
- `verifyWebhook({ rawBody, headers, secret })`
- `normalizeWebhookEvent(event)`
- `requestRefund({ providerPaymentId, amountMinor, idempotencyKey })`

The adapter must not accept a client-supplied amount as authoritative. It must load the order from D1 and use the server-calculated amount/currency. Provider-specific SDKs must stay behind the adapter so COD and other modules do not depend on one vendor.

## 3. Security and data rules

- Use hosted checkout/tokenized payment pages. Never collect, transmit, log, or store raw card numbers, CVV, PINs, UPI PINs, or banking passwords.
- Store provider credentials only as server-side encrypted platform secrets after approval; never in D1 plaintext, source code, frontend bundles, localStorage, query strings, or logs.
- Verify webhook signatures against the exact raw request body before parsing or changing an order.
- Persist provider event IDs with a unique constraint and make webhook handling idempotent. Duplicate/replayed events must not double-charge, double-refund, or repeat status transitions.
- Validate order ID, project ownership, amount, currency, provider account, and expected current payment state on the server.
- Treat browser redirects and client success messages as display-only. Only verified provider webhooks or a separately authenticated server reconciliation may confirm payment.
- Keep payment status separate from fulfilment status. A delivered COD order may be marked collected only through the existing owner-authorized COD flow.
- Record minimal audit data: provider name, provider payment/event IDs, amount, currency, normalized status and timestamps. Do not store unnecessary payment personal data.

## 4. Required lifecycle before activation

1. Owner chooses a provider and confirms its fees, supported countries/currencies, settlement schedule, refund/dispute process and account ownership.
2. Owner explicitly approves any account connection, paid service, plan, transaction fee or billable resource.
3. A test-mode adapter and server-only secrets are configured in a non-production environment.
4. Webhook signature verification, replay protection, idempotency, duplicate events, failed payments, cancellation, partial/full refunds and reconciliation are tested.
5. D1 schema and API changes are reviewed for tenant isolation and atomic state transitions.
6. Test-mode end-to-end evidence is recorded and owner explicitly approves production activation.
7. Production activation is a separate, explicit approval; it is never implied by this specification.

## 5. Dormant acceptance criteria

- COD is the only enabled checkout method.
- Non-COD methods continue to return HTTP 400.
- No provider SDK, payment-intent route, webhook route, provider account or secret is active.
- No real payment, refund, provider connection, subscription or paid service is performed.
- Future integration work cannot change the current COD path without tests and explicit owner approval.

## 6. Current decision

**Do not activate a gateway.** Provider choice, account setup, credentials, fees and production payment processing remain pending explicit owner approval. This document is a design boundary only, not permission to connect or enable a payment provider.


## 7. Dormant webhook verification and replay test contract

- A future provider adapter must verify the provider's exact raw request body before JSON parsing. The isolated reference helper currently tests a normalized HMAC-SHA256 envelope `t=<unix-seconds>,v1=<hex>`; the signature input is `<timestamp>.<rawBody>`, compared in constant time, with a default five-minute timestamp tolerance.
- Provider-specific signature headers must be mapped into this normalized contract only inside a future server-side adapter. Do not assume that this generic test envelope is the wire format of any selected provider.
- The dormant replay ledger migration stores project ID, provider, event ID/type, SHA-256 payload digest and timestamps only. It does not store raw webhook bodies or card/payment credentials. A unique `(provider,event_id)` constraint prevents duplicate event insertion.
- A future handler must verify signature and timestamp first, then use the event ID as an idempotency key. On a duplicate ID, it must compare the stored payload digest and treat a different digest as a security anomaly; it must never repeat a payment/order transition.
- A future handler must coordinate event recording and the corresponding order/payment state transition atomically. It must not mark an event processed before the payment state change is durably committed. Failed/unknown events must remain auditable and retry-safe.
- Current code contains only dormant verification/statement-building helpers and tests. They are not imported by the storefront API; no webhook route, provider, secret, payment intent or real charge exists. The migration is not applied to Production.


## 8. Future refund, cancellation and dispute state machine — design only

This section is a provider-neutral design contract for a future, owner-approved gateway. It does not add a route, database column, provider adapter, refund operation or payment capability. The current storefront remains COD-only, and the existing COD order/payment states remain unchanged.

### 8.1 Separate state dimensions

- **Fulfilment/order status** remains the existing lifecycle: `placed → confirmed → processing → shipped → delivered`, with cancellation allowed only before delivery. `delivered` and `cancelled` are terminal fulfilment states; a refund does not rewrite shipment history.
- **Payment status** for a future online-payment adapter is a separate dimension: `pending → authorized → captured` (normalized to the existing paid outcome only after verified server-side confirmation); pre-capture terminal outcomes are `failed` or `cancelled`. Do not infer payment success from a browser redirect.
- **Refund status** is separate: `none → requested → processing → partially_refunded → refunded`, with `failed` as a retryable/terminal provider outcome that requires reconciliation before another attempt. A refund request is not a completed refund.
- **Dispute status** is separate: `none → open → under_review → won|lost → closed`. A dispute does not automatically change fulfilment status or claim that funds were returned.

### 8.2 Allowed transitions and invariants

- An unpaid/pending order may be cancelled before delivery; a future provider cancellation must be confirmed by the provider/server adapter before payment status becomes cancelled.
- An authorized but uncaptured payment may be voided/cancelled; a captured payment cannot be labelled cancelled as a substitute for a refund.
- Refunds can be requested only against a captured/paid payment. The cumulative successful refund amount must be greater than zero and never exceed the captured amount; currency and order/project ownership must match the server-side order record.
- Partial refund keeps the payment captured/paid and records a separate refunded amount/status. Full refund is terminal for the payment/refund lifecycle. A second refund request must use a new idempotency key and must not exceed the remaining refundable balance.
- Cancellation after capture requires a separately tracked refund request; order cancellation alone never implies a refund. A failed or pending refund must remain visible for reconciliation and must not be reported as completed.
- Dispute events are idempotent and ordered by provider event/version timestamps. Opening or losing a dispute does not itself mark an order refunded; winning a dispute does not imply a refund. Contradictory or out-of-order events are held for reconciliation.
- COD remains distinct: delivered COD can be marked collected only by the existing owner-authorized flow. COD cancellation before delivery releases reserved stock exactly once. Do not create a gateway refund for a COD order that never captured an online payment.

### 8.3 Authorization, audit and no-money-movement boundary

- Every future transition must be server-authorized, project-scoped, conditional on the expected current state and idempotent. Provider events must pass signature/replay checks and amount/currency/order ownership validation before any state update.
- Store only minimal audit facts: normalized state, amount/currency, provider reference, event/idempotency key, actor/source and timestamps. Do not store card numbers, CVV, PINs or banking credentials.
- This specification defines no payment/refund/dispute API, no schema migration, no provider connection and no live/test-mode money movement. Implementing any adapter, invoking a refund, connecting an account, or activating paid/billable infrastructure requires separate explicit owner approval.


## 9. Future shipping and carrier integration contract — design only (WS-MICRO-130)

This section defines a provider-neutral boundary for a future shipping integration. It does not select a carrier, create an account, call a carrier API, buy a label, book a pickup, or change the current COD/storefront order flow. Manual owner-managed fulfilment remains the only active shipping workflow until a separate owner-approved implementation is completed.

### 9.1 Provider-neutral adapter boundary

- A future carrier adapter must be server-side and project-scoped. Browser code must never receive carrier credentials, private API tokens, webhook secrets, or privileged provider responses.
- Normalize provider-specific behavior behind a narrow adapter contract: `quoteShipment(input)`, `createShipment(input, idempotencyKey)`, `getShipment(providerShipmentId)`, `cancelShipment(providerShipmentId, idempotencyKey)`, and `verifyTrackingEvent(rawBody, headers)`. These are design names only; no functions or routes are implemented by this specification.
- Normalize a quote to carrier/service identifier, currency, amount in minor units, estimated delivery window when supplied, quote expiry and any disclosed restrictions. Never silently convert currencies or treat an estimate as a guarantee.
- Normalize a shipment to provider, provider shipment ID, merchant order ID, tracking number/URL when available, service level, normalized status, created/updated timestamps and a provider-neutral error code. Keep provider-specific payloads out of public storefront responses.
- Provider selection, service availability, credentials, contract terms, data residency and fees require explicit owner review before implementation. No carrier is selected or enabled here.

### 9.2 Order, charge and inventory invariants

- Creating or retrying a shipment must not create a second order, decrement stock again, change the order total, or mark a COD order as paid/collected. Shipping charges must be calculated and snapshotted before order placement under a separately approved pricing rule; a carrier quote arriving later must not silently change a placed order's total.
- A shipment may be created only for an existing project-owned order in an eligible fulfilment state and only after required recipient/address fields are validated. Order ownership and expected current status must be checked server-side on every mutation.
- A successful carrier booking is not proof of pickup, delivery, COD collection, or payment. Keep fulfilment, tracking, COD collection and payment states separate. Only an owner-authorized existing payment flow may mark delivered COD as collected.
- Cancellation is not assumed successful until confirmed by the carrier. If cancellation fails or is unknown, preserve the shipment reference and show a reconciliation-required state; do not release or re-reserve stock based only on an unconfirmed carrier response.

### 9.3 Idempotency, retries and failure states

- Every create/cancel mutation must use a stable idempotency key scoped to project, order, operation and intended attempt. Repeating the same request must return the recorded outcome or reconcile the provider reference; it must never create a duplicate label, booking, pickup or cancellation.
- Retry only transient network errors, rate limits and provider 5xx responses, using bounded exponential backoff with jitter and a maximum attempt/time budget. Respect provider `Retry-After` when present. Do not automatically retry validation, authentication, authorization, unsupported-service or other deterministic 4xx failures.
- Treat timeouts after a create/cancel request as an unknown outcome, not as failure. Query/reconcile by idempotency key or provider reference before attempting another mutation.
- Normalize operational states including `not_created`, `pending`, `booked`, `pickup_pending`, `in_transit`, `out_for_delivery`, `delivered`, `delivery_failed`, `return_to_origin`, `cancel_pending`, `cancelled`, `provider_error` and `reconciliation_required`. Preserve the raw provider status only in restricted diagnostic records; unknown future statuses map to `provider_error`/review, never to delivered.
- Record safe error categories such as `invalid_address`, `service_unavailable`, `rate_limited`, `authentication_failed`, `provider_timeout`, `booking_rejected`, `cancel_rejected` and `unknown_provider_status`. Do not expose secrets, raw authorization headers or unnecessary provider payloads in user-visible errors.

### 9.4 Tracking events, privacy and webhook safety

- Future tracking webhooks must verify the exact raw request body and provider-specific signature before parsing or mutating order state. Apply timestamp/replay protection, provider-scoped event-ID uniqueness, payload-digest anomaly detection and atomic event/state persistence, reusing the security principles in the dormant payment webhook contract without assuming identical carrier signature formats.
- Events must be project/order scoped, deduplicated and processed in a safe order. Stale, duplicate, contradictory or unknown events must be retained for audit/reconciliation and must not move a terminal order backwards or mark it delivered without a verified carrier event.
- Store only the minimum shipment and tracking data needed for fulfilment. Restrict recipient name, phone and address to authorized owner/order workflows; redact them from routine logs and diagnostics. Do not store payment-card data or carrier credentials in order records.
- Public tracking, if later approved, must expose only an unguessable, narrowly scoped tracking reference and minimal status information; it must not reveal another project's orders, full recipient address, phone number, owner keys or internal provider response.

### 9.5 Dormant acceptance and activation gates

- Current storefront behavior remains unchanged: no carrier adapter, carrier API route, carrier webhook route, carrier account, credential, label purchase, pickup booking or paid shipping service is active.
- No live or sandbox carrier request is made by this specification. No shipping fee, order total, inventory, COD or payment state is changed.
- Before future activation, require an owner-approved provider and cost review, documented data/privacy terms, isolated test credentials, project-isolation and idempotency tests, signature/replay tests, failure/reconciliation tests, owner-visible cancellation behavior and explicit production approval.
- Production activation, paid labels, account connection, secret creation, external carrier communication or any billable service always requires separate explicit owner approval. This document is a design boundary, not permission to activate shipping integration.
