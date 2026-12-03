# WS-PAY-019 — Captured-payment webhook concurrency guard

## Scope
Prevent a stale or racing Razorpay `payment.captured` webhook from marking a Store order as paid when the corresponding tenant-scoped payment-attempt compare-and-set did not succeed.

## Implementation
- Capture reconciliation now reads the D1 batch result and requires exactly one matching payment-attempt update.
- The order-paid update is conditional on the same project/order/payment ID already being in captured state and the order not being cancelled.
- Webhook event acknowledgement is written only after reconciliation checks pass. A concurrent conflict is recorded as failed and returned as HTTP 409 so the provider can retry; an already-paid order remains idempotent.

## Regression coverage
- Added a simulated compare-and-set race where the payment-attempt update reports zero changes.
- Acceptance: HTTP 409, payment attempt remains unchanged, order remains unpaid, and webhook event is recorded as failed.

## Validation status
- Code commit: 9fac95634be8153bcb06d8ccdfea8af254da99ae
- Regression-test commit: 42d8dd453b3b2cf7a52c162a2c36145c0a300b2f
- Automated CI/build validation: pending PR workflow.
- Production main, Production D1, and live Razorpay processing were not changed.
