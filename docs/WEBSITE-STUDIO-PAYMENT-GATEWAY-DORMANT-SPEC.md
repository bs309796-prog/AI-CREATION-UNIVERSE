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
