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
function request(body) {
  return new Request("https://preview.example/api/website-store", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
  });
}
async function setup({ zeroBatchIndex = -1, batchThrows = false } = {}) {
  const order = { id: "order-0008", project_id: PROJECT, total_minor: 20500, currency: "INR", payment_status: "paid", status: "delivered" };
  const attempt = { id: "attempt-0001", project_id: PROJECT, order_id: order.id, gateway_payment_id: "pay_gateway123", amount_minor: 20500, currency: "INR", status: "captured", refund_status: null, refund_idempotency_key: null, gateway_refund_id: null };
  const account = { key_id: "rzp_test_abcdefgh1234", encrypted_key_secret: await encryptPaymentSecret("s".repeat(24), { PAYMENT_ENCRYPTION_KEY: KEY }) };
  const db = {
    order, attempt, account, partialRefundReserved: 0, zeroBatchIndex, batchThrows,
    prepare(sql) {
      const query = sql.replace(/\\s+/g, " ").trim();
      return { bind(...values) {
        return {
          async first() {
            if (query.includes("SELECT owner_key_hash,owner_user_id")) return { owner_key_hash: await hash(OWNER), owner_user_id: null };
            if (query.includes("SELECT id,project_id,total_minor,currency,payment_status,status FROM website_store_orders")) return order.id === values[0] && order.project_id === values[1] ? order : null;
            if (query.includes("SELECT status,refund_status,gateway_refund_id,refund_amount_minor,refund_idempotency_key")) return attempt;
            if (query.includes("SELECT payment_status FROM website_store_orders")) return { payment_status: order.payment_status };
            if (query.includes("SELECT id,gateway_payment_id,amount_minor,currency,status,refund_status")) return attempt.project_id === values[0] && attempt.order_id === values[1] ? attempt : null;
            if (query.includes("SELECT COALESCE(SUM(CASE WHEN status IN ('requested','pending','processed') THEN amount_minor")) return { reserved_minor: db.partialRefundReserved };
            if (query.includes("SELECT key_id,encrypted_key_secret FROM website_store_payment_accounts")) return account;
            return null;
          },
          async run() {
            if (query.startsWith("UPDATE website_store_order_payments SET refund_status='requested'")) {
              const [key,amount,updated,id,project] = values;
              if (attempt.id !== id || attempt.project_id !== project || attempt.status !== "captured" || ![null,"failed"].includes(attempt.refund_status)) return { meta: { changes: 0 } };
              Object.assign(attempt,{refund_status:"requested",refund_idempotency_key:key,refund_amount_minor:amount,updated_at:updated});
              return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_store_order_payments SET refund_status='failed'")) {
              const [description,updated,id,project,key] = values;
              if(attempt.id===id&&attempt.project_id===project&&attempt.refund_idempotency_key===key)Object.assign(attempt,{refund_status:"failed",refund_failure_description:description,updated_at:updated});
              return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_store_order_payments SET gateway_refund_id")) {
              const [refundId,amount,status,description,paymentStatus,updated,id,project,key] = values;
              if(attempt.id===id&&attempt.project_id===project&&attempt.refund_idempotency_key===key)Object.assign(attempt,{gateway_refund_id:refundId,refund_amount_minor:amount,refund_status:status,refund_failure_description:description,status:paymentStatus==="processed"?"refunded":attempt.status,updated_at:updated});
              return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_store_orders SET payment_status='refunded'")) {
              const [updated,orderId,projectId,attemptId,attemptProjectId,refundId] = values;
              const eligible = order.id === orderId && order.project_id === projectId &&
                attempt.id === attemptId && attempt.project_id === attemptProjectId &&
                attempt.gateway_refund_id === refundId && attempt.refund_status === "processed" && attempt.status === "refunded";
              if (eligible) order.payment_status = "refunded";
              return { meta: { changes: eligible ? 1 : 0 } };
            }
            return { meta: { changes: 0 } };
          }
        };
      }};
    },
    async batch(statements) {
      if (batchThrows) throw new Error("D1 batch result unavailable");
      const results=[];
      for(let index=0;index<statements.length;index+=1){
        if(index===zeroBatchIndex){results.push({meta:{changes:0}});continue;}
        results.push(await statements[index].run());
      }
      return results;
    }
  };
  return db;
}
function env(db, refundStatus = "processed") {
  return {
    DB: db, PAYMENT_ENCRYPTION_KEY: KEY,
    RAZORPAY_FETCH: async (url, options) => {
      assert.equal(url, "https://api.razorpay.com/v1/payments/pay_gateway123/refund");
      assert.equal(options.method, "POST");
      return Response.json({ id: "rfnd_12345678", payment_id: "pay_gateway123", amount: 20500, currency: "INR", status: refundStatus });
    }
  };
}
const body = (idempotencyKey = "refund_key_00000001") => ({ projectId: PROJECT, ownerKey: OWNER, action: "refund_online_order", id: "order-0008", idempotencyKey });

test("Website owner can issue a full Razorpay refund and the order is marked refunded only after provider confirmation", async () => {
  const db = await setup();
  const response = await onRequestPost({ request: request(body()), env: env(db) });
  const data = await response.json();
  assert.equal(response.status, 200, JSON.stringify(data));
  assert.equal(data.refund.status, "processed");
  assert.equal(db.attempt.status, "refunded");
  assert.equal(db.attempt.gateway_refund_id, "rfnd_12345678");
  assert.equal(db.order.payment_status, "refunded");
});

test("Razorpay pending refund does not prematurely mark the order refunded", async () => {
  const db = await setup();
  const response = await onRequestPost({ request: request(body()), env: env(db, "pending") });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.refund.status, "pending");
  assert.equal(db.attempt.status, "captured");
  assert.equal(db.attempt.refund_status, "pending");
  assert.equal(db.order.payment_status, "paid");
});

test("uncertain Razorpay refund network result stays locked against automatic duplicate refund", async () => {
  const db = await setup();
  const response = await onRequestPost({ request: request(body()), env: { DB: db, PAYMENT_ENCRYPTION_KEY: KEY, RAZORPAY_FETCH: async () => { throw new Error("network unavailable"); } } });
  assert.equal(response.status, 503);
  assert.equal(db.attempt.refund_status, "requested");
  assert.equal(db.order.payment_status, "paid");
});


test("legacy full-refund endpoint refuses to over-refund after partial refund ledger activity", async () => {
  const db = await setup();
  db.partialRefundReserved = 5000;
  let providerCalled = false;
  const response = await onRequestPost({ request: request(body()), env: {
    DB: db, PAYMENT_ENCRYPTION_KEY: KEY,
    RAZORPAY_FETCH: async () => { providerCalled = true; throw new Error("must not call provider"); }
  } });
  assert.equal(response.status, 409);
  assert.equal(providerCalled, false);
  assert.equal(db.order.payment_status, "paid");
});


test("legacy full refund does not report success when its payment ledger update affects zero rows", async () => {
  const db = await setup({ zeroBatchIndex: 0 });
  const response = await onRequestPost({ request: request(body()), env: env(db) });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.match(data.error, /Do not retry/);
  assert.equal(db.attempt.refund_status, "requested");
  assert.equal(db.order.payment_status, "paid");
});

test("legacy full refund is not acknowledged until the order refund state is confirmed", async () => {
  const db = await setup({ zeroBatchIndex: 1 });
  const response = await onRequestPost({ request: request(body()), env: env(db) });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.match(data.error, /order refund state is not confirmed/);
  assert.equal(db.attempt.status, "refunded");
  assert.equal(db.order.payment_status, "paid");
});

test("legacy full refund returns reconciliation guidance when the ledger batch throws", async () => {
  const db = await setup({ batchThrows: true });
  const response = await onRequestPost({ request: request(body()), env: env(db) });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.match(data.error, /Do not retry/);
  assert.equal(db.attempt.refund_status, "requested");
});


test("legacy full refund reports provider-declared failure instead of success", async () => {
  const db = await setup();
  const response = await onRequestPost({ request: request(body()), env: env(db, "failed") });
  const data = await response.json();
  assert.equal(response.status, 502);
  assert.equal(data.success, false);
  assert.equal(data.refund.status, "failed");
  assert.equal(db.attempt.refund_status, "failed");
  assert.equal(db.order.payment_status, "paid");
});


test("legacy full refund idempotent replay preserves provider failure", async () => {
  const db = await setup();
  Object.assign(db.attempt, { gateway_refund_id: "rfnd_failed123", refund_status: "failed", refund_amount_minor: 20500, refund_idempotency_key: "refund_key_00000001" });
  const response = await onRequestPost({ request: request(body()), env: env(db) });
  const data = await response.json();
  assert.equal(response.status, 502);
  assert.equal(data.success, false);
  assert.equal(data.reused, true);
  assert.equal(data.refund.status, "failed");
  assert.equal(db.order.payment_status, "paid");
});
