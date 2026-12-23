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


## 10. Jurisdiction-aware tax and invoice contract — design only (WS-MICRO-131)

This section defines requirements for a future tax-calculation and tax-document capability. It does not implement a tax engine, issue a tax invoice, select a tax provider, determine anyone's legal liability, or certify compliance. The current storefront's configurable flat percentage and label are a limited manual estimate only; they are not a jurisdiction-aware tax engine and must never be represented as verified GST/VAT/sales-tax compliance.

### 10.1 Jurisdiction and tax determination

- A future tax service must determine the applicable jurisdiction from validated transaction facts and effective-dated rules, not from a browser-supplied tax rate or a guessed country/state. Inputs may include seller establishment and tax registrations, ship-from location, validated bill-to/ship-to address, place-of-supply rules, customer type (consumer/business), product/service tax classification, exemption evidence, transaction date/time, currency and relevant fulfilment facts.
- The tax result must identify the rule-set/version and effective date used, jurisdiction(s), tax type, taxable basis, rate or component rates, amount in minor units, inclusive/exclusive treatment, rounding method, exemption/reverse-charge reason where applicable, and a human-readable explanation suitable for an owner audit.
- Tax classification must be explicit per product/service (for example, a verified HSN/SAC or jurisdiction-specific category where applicable). Missing, ambiguous, expired or unsupported classification must not silently fall back to zero tax or a generic rate.
- The service must support multiple tax components and jurisdictions where required, including compound/non-compound treatment, tax-inclusive and tax-exclusive prices, discounts/adjustments, shipping/handling taxability, exempt/zero-rated/out-of-scope supplies and business-customer registration validation where applicable. It must not assume one flat rate applies to every line or to shipping.
- Tax rules and seller/customer registration details must be effective-dated. A change in settings or a later rule update must not rewrite the tax decision recorded for an already placed order. Recalculation must create a separately auditable adjustment rather than overwrite the original snapshot.
- A provider-neutral future adapter may expose resolveJurisdiction(input), validateRegistration(input), calculateTax(input), verifyTaxQuote(input) and reconcileTaxDocument(input). These are design names only; no adapter, route, provider or external request is implemented here.
- The server must independently validate all inputs and recompute/verify the tax result. A browser-supplied tax amount, tax rate, jurisdiction, exemption flag, GSTIN/VAT number or invoice number is never authoritative.

### 10.2 India GST considerations (illustrative, not a legal determination)

- For an India GST-capable implementation, the requirements model must be able to represent seller legal name/address and GSTIN, recipient legal name/address and GSTIN where applicable, place of supply, supply type, HSN/SAC, taxable value, applicable CGST/SGST/IGST or other legally relevant components, component rates and amounts, invoice date/unique serial number, currency, and required statutory declarations/notes.
- Intra-State versus inter-State treatment must be determined from the legally applicable place-of-supply and registration facts; do not infer it from a text comparison of state names or assume the shipping address alone decides every transaction.
- Support B2B/B2C distinctions, valid/invalid registration states, reverse-charge and exemption cases, credit/debit notes and any applicable export/SEZ or e-invoicing/e-way-bill requirements only where relevant and supported by the applicable rules.
- GST rates, thresholds, invoice particulars, retention periods and filing obligations are changeable legal requirements. The product must use current authoritative rules and qualified review before claiming compliance; this specification does not prescribe a rate or decide whether a particular seller must register or issue a particular document.

### 10.3 Invoice and adjustment document lifecycle

- A tax invoice or other tax document may be issued only after the applicable tax determination and required seller/customer data are validated. Clearly distinguish a pro-forma/order confirmation/receipt from a legally valid tax invoice; do not label a document "Tax Invoice" merely because a seller entered a percentage or tax label.
- A future invoice must carry a unique, non-reusable number scoped to the correct legal entity/registration and fiscal period where required; invoice numbering must be concurrency-safe and auditable. Failed document generation must not consume/reuse numbers ambiguously.
- Persist an immutable order-time snapshot containing line descriptions/SKUs, quantities, unit prices, discounts, taxable values, shipping/handling allocation, tax components/rates/amounts, currency, rounding, seller and recipient identity/address/registration snapshots, jurisdiction, rule-set version, invoice number/date and document status. Do not regenerate historical invoices from mutable current product or tax settings.
- Support legally appropriate credit notes, debit notes, cancellations, refunds and corrections as linked adjustment documents referencing the original invoice/order. Never delete or silently overwrite an issued invoice; preserve document history, reason, actor, timestamps and the adjusted tax amounts.
- Provide a clear lifecycle such as not_eligible, draft, validated, issued, voided_by_authorized_adjustment, credit_note_required, generation_failed and reconciliation_required. An order cancellation/refund does not itself prove a tax document was legally reversed.
- Render accessible downloadable/printable documents with correct currency precision, dates, seller/recipient details and tax breakdowns. Protect invoice access with project/order authorization; public URLs must be unguessable, revocable where feasible and must not expose another tenant's records.

### 10.4 Precision, reconciliation and failure handling

- Store monetary values as integer minor units (or an explicitly defined decimal representation where a currency's minor-unit rules require it); never use binary floating-point as the source of truth. Currency exponent/precision must be currency-aware rather than universally assuming two decimal places.
- Define line-level versus invoice-level rounding, allocation of discounts/shipping, tax-inclusive extraction and permitted rounding tolerances per jurisdiction. The same calculation inputs and rule-set version must produce deterministic results.
- Before order placement, verify that line totals + shipping + tax components + adjustments reconcile exactly to the payable total. If the provider quote, local recomputation or invoice totals differ beyond the approved tolerance, block issuance/checkout and require review; never silently change the amount after customer confirmation.
- Normalize failures including jurisdiction_unknown, registration_unverified, classification_missing, tax_rule_unavailable, tax_quote_expired, calculation_mismatch, rounding_mismatch, unsupported_currency_precision, invoice_number_conflict, document_generation_failed, credit_note_required, tax_provider_error and reconciliation_required.
- Retry only transient provider failures within a bounded budget using idempotency and reconciliation. A timeout with unknown provider outcome must not issue a duplicate invoice or tax document. Deterministic validation, authorization, unsupported-jurisdiction and classification errors require correction, not blind retry.
- Keep tax-document state separate from order fulfilment, COD collection and payment/refund state. A failed invoice must not mark an order paid, delivered, cancelled or refunded; tax reconciliation must not mutate stock.

### 10.5 Privacy, security and dormant acceptance

- Keep tax-provider credentials server-side only. Validate project ownership for settings, registrations, calculations, invoice reads, issuance and adjustments. Apply tenant isolation to invoice numbers, documents, tax profiles and audit events.
- Collect only tax/customer identity fields required for the transaction and jurisdiction. Restrict GSTIN/VAT/tax identifiers and recipient addresses to authorized workflows; redact them from routine logs, telemetry and public storefront responses. Define retention/deletion controls that preserve records only as legally required.
- The current storefront remains unchanged and COD-only. Its existing flat-rate fields are not promoted to a verified tax engine; no tax provider, jurisdiction resolver, invoice generator, tax API route, external tax request or statutory e-invoice integration is activated by this document.
- No new migration, D1 write, provider account, credentials, subscription, paid service, live/sandbox tax call, invoice issuance, tax filing or Production change is authorized. No real customer or order data is used for acceptance.
- Acceptance for this design step is limited to documented requirements, source-contract regression assertions and CI/build evidence. A later implementation step must separately prove calculation fixtures across jurisdictions/currencies, deterministic rounding, tax-profile and tenant isolation, immutable invoice snapshots, concurrent numbering, credit/debit-note links, access control, retention and failure/reconciliation behavior before any owner-approved activation.
- Any legal-compliance claim, tax-provider connection, invoice issuance or paid/billable capability requires separate explicit owner approval and current qualified tax/legal review. This document is a requirements boundary, not permission to activate tax services.
