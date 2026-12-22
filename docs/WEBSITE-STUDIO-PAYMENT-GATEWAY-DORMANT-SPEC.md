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
