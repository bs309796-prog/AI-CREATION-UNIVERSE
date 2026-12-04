import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/website-store.js";
import { encryptPaymentSecret } from "../functions/api/_store-payment-vault.js";

const PROJECT = "123e4567-e89b-42d3-a456-426614174000";
const OWNER = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk";
const KEY = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";
async function hash(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
function request(amountMinor, idempotencyKey = "partial_refund_key_0001") {
  return new Request("https://preview.example/api/website-store", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId: PROJECT, ownerKey: OWNER, action: "refund_online_order_partial", id: "order-0008", amountMinor, idempotencyKey })
  });
}
async function setup({ reserved = 0, processed = 0, duplicate = null, insertFails = false, zeroBatchIndex = -1, batchThrows = false } = {}) {
  const order = { id: "order-0008", project_id: PROJECT, total_minor: 20500, currency: "INR", payment_status: "paid", status: "delivered" };
  const attempt = { id: "attempt-0001", project_id: PROJECT, order_id: order.id, gateway_payment_id: "pay_gateway123", amount_minor: 20500, currency: "INR", status: "captured", refund_status: null };
  const account = { key_id: "rzp_test_abcdefgh1234", encrypted_key_secret: await encryptPaymentSecret("s".repeat(24), { PAYMENT_ENCRYPTION_KEY: KEY }) };
  const refunds = [];
  const db = {
    order, attempt, account, refunds, zeroBatchIndex, batchThrows,
    prepare(sql) {
      const query = sql.replace(/\\s+/g, " ").trim();
      return { bind(...values) {
        return {
          async first() {
            if (query.includes("SELECT owner_key_hash,owner_user_id")) return { owner_key_hash: await hash(OWNER), owner_user_id: null };
            if (query.includes("SELECT id,project_id,total_minor,currency,payment_status,status FROM website_store_orders")) return order.id === values[0] && order.project_id === values[1] ? order : null;
            if (query.includes("SELECT id,gateway_payment_id,amount_minor,currency,status,refund_status FROM website_store_order_payments")) return attempt;
            if (query.includes("SELECT id,gateway_refund_id,amount_minor,currency,status FROM website_store_payment_refunds")) return duplicate;
            if (query.includes("SELECT status,gateway_refund_id FROM website_store_payment_refunds")) return refunds.find(row => row.id === values[0] && row.project_id === values[1]) || null;
            if (query.includes("SELECT status FROM website_store_order_payments")) return attempt.id === values[0] && attempt.project_id === values[1] ? { status: attempt.status } : null;
            if (query.includes("SELECT payment_status FROM website_store_orders")) return order.id === values[0] && order.project_id === values[1] ? { payment_status: order.payment_status } : null;
            if (query.includes("SUM(CASE WHEN status IN ('requested','pending','processed')")) return { reserved_minor: reserved, processed_minor: processed };
            if (query.includes("SELECT key_id,encrypted_key_secret FROM website_store_payment_accounts")) return account;
            return null;
          },
          async run() {
            if (query.startsWith("INSERT INTO website_store_payment_refunds")) {
              if (insertFails) throw new Error("unique constraint");
              refunds.push({ id: values[0], project_id: values[1], order_id: values[2], payment_attempt_id: values[3], gateway_payment_id: values[4], amount_minor: values[5], currency: values[6], status: "requested", idempotency_key: values[7] });
              return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_store_payment_refunds SET gateway_refund_id")) {
              const row = refunds.find(item => item.id === values[4] && item.project_id === values[5] && item.status === "requested");
              if (row) Object.assign(row, { gateway_refund_id: values[0], status: values[1], failure_description: values[2] });
              return { meta: { changes: row ? 1 : 0 } };
            }
            if (query.startsWith("UPDATE website_store_payment_refunds SET gateway_refund_id")) {
              Object.assign(refunds[0] || {}, { gateway_refund_id: values[0], status: values[1], failure_description: values[2] });
              return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_store_payment_refunds SET status='failed'")) {
              Object.assign(refunds[0] || {}, { status: "failed", failure_description: values[0] });
              return { meta: { changes: 1 } };
            }
            return { meta: { changes: 1 } };
          }
        };
      }};
    },
    async batch(statements) {
      if (batchThrows) throw new Error("D1 batch result unavailable");
      const results = [];
      for (let index = 0; index < statements.length; index += 1) {
        if (index === zeroBatchIndex) { results.push({ meta: { changes: 0 } }); continue; }
        results.push(await statements[index].run());
      }
      return results;
    }
  };
  return db;
}
function env(db, providerStatus = "processed") {
  return {
    DB: db, PAYMENT_ENCRYPTION_KEY: KEY,
    RAZORPAY_FETCH: async (url, options) => {
      assert.equal(url, "https://api.razorpay.com/v1/payments/pay_gateway123/refund");
      assert.equal(options.method, "POST");
      const body = JSON.parse(options.body);
      return Response.json({ id: "rfnd_partial123", payment_id: "pay_gateway123", amount: body.amount, currency: "INR", status: providerStatus });
    }
  };
}

test("owner can issue a partial refund without prematurely marking the order fully refunded", async () => {
  const db = await setup();
  const response = await onRequestPost({ request: request(5000), env: env(db) });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.refund.amount, 5000);
  assert.equal(data.refund.status, "processed");
  assert.equal(data.paymentStatus, "paid");
  assert.equal(data.remainingRefundableMinor, 15500);
  assert.equal(db.order.payment_status, "paid");
  assert.equal(db.attempt.status, "captured");
  assert.equal(db.refunds[0].status, "processed");
});

test("partial refund rejects an amount above the remaining refundable balance", async () => {
  const db = await setup({ reserved: 18000, processed: 10000 });
  const response = await onRequestPost({ request: request(3000), env: env(db) });
  assert.equal(response.status, 409);
  assert.equal(db.refunds.length, 0);
});

test("partial refund idempotency returns the existing provider refund", async () => {
  const duplicate = { id: "refund-row-1", gateway_refund_id: "rfnd_existing123", amount_minor: 5000, currency: "INR", status: "processed" };
  const db = await setup({ duplicate });
  const response = await onRequestPost({ request: request(5000), env: env(db) });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.reused, true);
  assert.equal(data.refund.id, "rfnd_existing123");
});

test("partial refund fails closed when another active request wins the concurrency guard", async () => {
  const db = await setup({ insertFails: true });
  const response = await onRequestPost({ request: request(5000), env: env(db) });
  assert.equal(response.status, 409);
  assert.equal(db.refunds.length, 0);
});


test("partial refund does not report success when the provider refund cannot be confirmed in the ledger", async () => {
  const db = await setup({ zeroBatchIndex: 0 });
  const response = await onRequestPost({ request: request(5000), env: env(db) });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.match(data.error, /Do not retry this refund/);
  assert.equal(db.refunds[0].status, "requested");
});

test("fully processed partial refund is not acknowledged until payment and order states are reconciled", async () => {
  const db = await setup({ processed: 15500, reserved: 15500, zeroBatchIndex: 1 });
  const response = await onRequestPost({ request: request(5000, "partial_refund_key_final_02"), env: env(db) });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.match(data.error, /final payment\/order reconciliation is incomplete/);
});


test("partial refund returns a reconciliation warning when the ledger batch throws after provider acceptance", async () => {
  const db = await setup({ batchThrows: true });
  const response = await onRequestPost({ request: request(5000), env: env(db) });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.match(data.error, /Do not retry this refund/);
  assert.equal(db.refunds[0].status, "requested");
});


test("partial refund reports a provider-declared failure instead of success", async () => {
  const db = await setup();
  const response = await onRequestPost({ request: request(5000), env: env(db, "failed") });
  const data = await response.json();
  assert.equal(response.status, 502);
  assert.equal(data.success, false);
  assert.equal(data.refund.status, "failed");
  assert.equal(db.refunds[0].status, "failed");
  assert.equal(db.order.payment_status, "paid");
});


test("partial refund idempotent replay preserves provider failure", async () => {
  const duplicate = { id: "refund-row-failed", gateway_refund_id: "rfnd_failed123", amount_minor: 5000, currency: "INR", status: "failed" };
  const db = await setup({ duplicate });
  const response = await onRequestPost({ request: request(5000), env: env(db) });
  const data = await response.json();
  assert.equal(response.status, 502);
  assert.equal(data.success, false);
  assert.equal(data.reused, true);
  assert.equal(data.refund.status, "failed");
});
