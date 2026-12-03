import test from "node:test";
import assert from "node:assert/strict";
import { createRazorpayOrder, createRazorpayRefund, verifyRazorpayPaymentSignature, verifyRazorpayWebhookSignature } from "../functions/api/_razorpay.js";

async function sign(secret, value) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)))].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

test("Razorpay checkout signature validates the exact order and payment pair", async () => {
  const signature = await sign("test-key-secret", "order_abc123|pay_xyz789");
  assert.equal(await verifyRazorpayPaymentSignature({ orderId: "order_abc123", paymentId: "pay_xyz789", signature, keySecret: "test-key-secret" }), true);
  assert.equal(await verifyRazorpayPaymentSignature({ orderId: "order_other|", paymentId: "pay_xyz789", signature, keySecret: "test-key-secret" }), false);
  assert.equal(await verifyRazorpayPaymentSignature({ orderId: "order_abc123", paymentId: "pay_xyz789", signature: "invalid", keySecret: "test-key-secret" }), false);
});

test("Razorpay webhook signature validates the exact raw request body", async () => {
  const body = '{"event":"payment.captured","payload":{"payment":{"entity":{"id":"pay_123"}}}}';
  const signature = await sign("webhook-secret", body);
  assert.equal(await verifyRazorpayWebhookSignature({ rawBody: body, signature, webhookSecret: "webhook-secret" }), true);
  assert.equal(await verifyRazorpayWebhookSignature({ rawBody: body + " ", signature, webhookSecret: "webhook-secret" }), false);
});

test("Razorpay order creation sends server-side Basic Auth and checks returned amount/currency", async () => {
  let request;
  const result = await createRazorpayOrder({ keyId: "rzp_test_abcdefgh1234", keySecret: "s".repeat(24), amountMinor: 12500, currency: "INR", receipt: "receipt_12345678" }, async (url, options) => {
    request = { url, options };
    return Response.json({ id: "order_abc123", amount: 12500, currency: "INR", status: "created" });
  });
  assert.equal(result.id, "order_abc123");
  assert.equal(request.url, "https://api.razorpay.com/v1/orders");
  assert.equal(request.options.headers.Authorization.startsWith("Basic "), true);
  assert.deepEqual(JSON.parse(request.options.body), { amount: 12500, currency: "INR", receipt: "receipt_12345678", notes: {} });
});

test("Razorpay order creation rejects invalid values and malformed provider responses", async () => {
  await assert.rejects(() => createRazorpayOrder({ keyId: "bad", keySecret: "s".repeat(24), amountMinor: 500, currency: "INR", receipt: "receipt_12345678" }, async () => Response.json({})));
  await assert.rejects(() => createRazorpayOrder({ keyId: "rzp_test_abcdefgh1234", keySecret: "s".repeat(24), amountMinor: 500, currency: "INR", receipt: "receipt_12345678" }, async () => Response.json({ id: "order_abc123", amount: 1, currency: "INR", status: "created" })));
});


test("Razorpay payment lookup authenticates server-side and verifies the full order snapshot", async () => {
  const { fetchRazorpayPayment } = await import("../functions/api/_razorpay.js");
  let request;
  const result = await fetchRazorpayPayment({
    keyId: "rzp_test_abcdefgh1234", keySecret: "s".repeat(24), paymentId: "pay_abc123",
    expectedOrderId: "order_abc123", expectedAmountMinor: 12500, expectedCurrency: "INR"
  }, async (url, options) => {
    request = { url, options };
    return Response.json({ id: "pay_abc123", order_id: "order_abc123", amount: 12500, currency: "INR", status: "captured", captured: true });
  });
  assert.equal(result.captured, true);
  assert.equal(request.url, "https://api.razorpay.com/v1/payments/pay_abc123");
  assert.equal(request.options.method, "GET");
  assert.equal(request.options.headers.Authorization.startsWith("Basic "), true);
});

test("Razorpay payment lookup rejects cross-order, amount, currency and malformed responses", async () => {
  const { fetchRazorpayPayment } = await import("../functions/api/_razorpay.js");
  const base = { keyId: "rzp_test_abcdefgh1234", keySecret: "s".repeat(24), paymentId: "pay_abc123", expectedOrderId: "order_abc123", expectedAmountMinor: 12500, expectedCurrency: "INR" };
  for (const change of [{ order_id: "order_other" }, { amount: 1 }, { currency: "USD" }, { id: "bad" }]) {
    await assert.rejects(() => fetchRazorpayPayment(base, async () => Response.json({ id: "pay_abc123", order_id: "order_abc123", amount: 12500, currency: "INR", status: "captured", ...change })));
  }
});


test("Razorpay full refund uses authenticated server request and validates the returned refund", async () => {
  let request;
  const result = await createRazorpayRefund({
    keyId: "rzp_test_abcdefgh1234", keySecret: "s".repeat(24),
    paymentId: "pay_abc123", amountMinor: 12500, currency: "INR",
    notes: { store_order_id: "order-12345678" }
  }, async (url, options) => {
    request = { url, options };
    return Response.json({ id: "rfnd_abc123", payment_id: "pay_abc123", amount: 12500, currency: "INR", status: "processed" });
  });
  assert.equal(result.id, "rfnd_abc123");
  assert.equal(result.status, "processed");
  assert.equal(request.url, "https://api.razorpay.com/v1/payments/pay_abc123/refund");
  assert.equal(request.options.method, "POST");
  assert.equal(request.options.headers.Authorization.startsWith("Basic "), true);
  assert.deepEqual(JSON.parse(request.options.body), { amount: 12500, notes: { store_order_id: "order-12345678" } });
});

test("Razorpay full refund rejects mismatched payment, amount, currency and malformed provider data", async () => {
  const base = { keyId: "rzp_test_abcdefgh1234", keySecret: "s".repeat(24), paymentId: "pay_abc123", amountMinor: 12500, currency: "INR" };
  for (const change of [{ payment_id: "pay_other" }, { amount: 1 }, { currency: "USD" }, { id: "bad" }]) {
    await assert.rejects(() => createRazorpayRefund(base, async () => Response.json({ id: "rfnd_abc123", payment_id: "pay_abc123", amount: 12500, currency: "INR", status: "processed", ...change })));
  }
});


test("Razorpay refund helper marks server errors and malformed successful responses as uncertain", async () => {
  const base = { keyId: "rzp_test_abcdefgh1234", keySecret: "s".repeat(24), paymentId: "pay_abc123", amountMinor: 12500, currency: "INR" };
  await assert.rejects(
    () => createRazorpayRefund(base, async () => new Response("temporary provider failure", { status: 503 })),
    error => error.uncertain === true
  );
  await assert.rejects(
    () => createRazorpayRefund(base, async () => Response.json({ id: "rfnd_abc123", payment_id: "pay_other", amount: 12500, currency: "INR", status: "processed" })),
    error => error.uncertain === true
  );
});
