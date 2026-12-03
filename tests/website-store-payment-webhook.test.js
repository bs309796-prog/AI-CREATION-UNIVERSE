import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/website-store-payment-webhook.js";
import { encryptPaymentSecret } from "../functions/api/_store-payment-vault.js";

const PROJECT = "123e4567-e89b-42d3-a456-426614174000";
const SECRET = "webhook-test-secret-value-123456";
const ENCRYPTION_KEY = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";

async function sign(raw) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  return [...bytes].map(x => x.toString(16).padStart(2, "0")).join("");
}

function createMock(attempt, account) {
  const events = [];
  const order = { id: attempt.order_id, project_id: PROJECT, payment_status: "unpaid", status: "placed" };
  const db = {
    events, attempt, order,
    prepare(sql) {
      const query = sql.replace(/\s+/g, " ").trim();
      return {
        bind(...values) {
          return {
            async first() {
              if (query.includes("SELECT project_id,order_id,gateway_order_id,amount_minor,currency,status,gateway_payment_id")) return attempt;
              if (query.includes("SELECT encrypted_webhook_secret")) return account;
              if (query.includes("SELECT provider_event_id FROM website_store_payment_webhook_events")) return events.find(x => x.provider_event_id === values[0]) || null;
              return null;
            },
            async run() {
              if (query.startsWith("INSERT INTO website_store_payment_webhook_events")) {
                if (events.some(x => x.provider_event_id === values[1])) throw new Error("UNIQUE constraint failed");
                events.push({ id: values[0], provider_event_id: values[1], project_id: values[2], order_id: values[3], event_type: values[4], processing_status: values[5] });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("UPDATE website_store_order_payments SET gateway_payment_id=")) {
                if (!["created", "authorized", "failed"].includes(attempt.status) || (attempt.gateway_payment_id && attempt.gateway_payment_id !== values[0])) return { meta: { changes: 0 } };
                Object.assign(attempt, { gateway_payment_id: values[0], status: "captured" });
                return { meta: { changes: 1 } };
              }
              if (query.startsWith("UPDATE website_store_orders SET payment_status='paid'")) {
                if (order.payment_status !== "unpaid" || order.status === "cancelled") return { meta: { changes: 0 } };
                order.payment_status = "paid";
                return { meta: { changes: 1 } };
              }
              return { meta: { changes: 0 } };
            }
          };
        }
      };
    },
    async batch(statements) {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      return results;
    }
  };
  return db;
}

function makeRequest(raw, signature, eventId = "evt_1234567890") {
  return new Request("https://store.example/api/website-store-payment-webhook", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-razorpay-signature": signature, "x-razorpay-event-id": eventId },
    body: raw
  });
}

async function setup() {
  const encrypted = await encryptPaymentSecret(SECRET, { PAYMENT_ENCRYPTION_KEY: ENCRYPTION_KEY });
  const attempt = { project_id: PROJECT, order_id: "order-local-0001", gateway_order_id: "order_gateway123", amount_minor: 20500, currency: "INR", status: "created", gateway_payment_id: null };
  return { db: createMock(attempt, { encrypted_webhook_secret: encrypted }), env: { PAYMENT_ENCRYPTION_KEY: ENCRYPTION_KEY } };
}

const raw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_gateway123", order_id: "order_gateway123", amount: 20500, currency: "INR", status: "captured", captured: true } } } });

test("Razorpay webhook verifies signature and reconciles captured payment once", async () => {
  const { db, env } = await setup();
  const response = await onRequestPost({ request: makeRequest(raw, await sign(raw)), env: { ...env, DB: db } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.processed, true);
  assert.equal(db.attempt.status, "captured");
  assert.equal(db.attempt.gateway_payment_id, "pay_gateway123");
  assert.equal(db.order.payment_status, "paid");
  assert.equal(db.events.length, 1);
});

test("Razorpay webhook rejects invalid signature without writing an event", async () => {
  const { db, env } = await setup();
  const response = await onRequestPost({ request: makeRequest(raw, "a".repeat(64)), env: { ...env, DB: db } });
  assert.equal(response.status, 401);
  assert.equal(db.events.length, 0);
  assert.equal(db.order.payment_status, "unpaid");
});

test("Razorpay webhook duplicate event delivery is acknowledged idempotently", async () => {
  const { db, env } = await setup();
  const signature = await sign(raw);
  const first = await onRequestPost({ request: makeRequest(raw, signature), env: { ...env, DB: db } });
  const second = await onRequestPost({ request: makeRequest(raw, signature), env: { ...env, DB: db } });
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.equal((await second.json()).duplicate, true);
  assert.equal(db.events.length, 1);
});
