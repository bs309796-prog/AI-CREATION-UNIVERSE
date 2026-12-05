import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/website-store-webhook.js";
import { encryptPaymentSecret } from "../functions/api/_store-payment-vault.js";

const PROJECT = "123e4567-e89b-42d3-a456-426614174000";
const KEY = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";
const WEBHOOK_SECRET = "webhook-secret-123456";
async function sign(secret, value) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)))].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
function database() {
  const attempt = { id: "attempt-1", project_id: PROJECT, order_id: "local-order-123", gateway_order_id: "order_gateway123", gateway_payment_id: null, amount_minor: 20500, currency: "INR", status: "created", refund_status: null, gateway_refund_id: null, total_minor: 20500, order_currency: "INR", payment_status: "unpaid", order_status: "placed" };
  const order = { id: attempt.order_id, project_id: PROJECT, payment_status: "unpaid" };
  const events = [];
  const refunds = [];
  const legacyRefundOwners = [];
  const db = {
    attempt, order, events, refunds, legacyRefundOwners,
    prepare(sql) {
      const query = sql.replace(/\\s+/g, " ").trim();
      return { bind(...values) {
        return {
          async first() {
            if (query.includes("LEFT JOIN website_store_payment_refunds r")) {
              const [refundId, refundRowId, paymentId] = values;
              if (attempt.gateway_payment_id !== paymentId) return null;
              const refund = refunds.find(row => row.payment_attempt_id === attempt.id && (row.gateway_refund_id === refundId || row.id === refundRowId)) || null;
              return { ...attempt, refund_record_id: refund?.id || null, refund_payment_attempt_id: refund?.payment_attempt_id || null, ledger_refund_amount_minor: refund?.amount_minor ?? null, ledger_refund_currency: refund?.currency || null, ledger_refund_status: refund?.status || null, ledger_gateway_refund_id: refund?.gateway_refund_id || null };
            }
            if (query.includes("FROM website_store_order_payments p JOIN website_store_orders")) {
              return query.includes("gateway_order_id=?")
                ? (attempt.gateway_order_id === values[0] ? attempt : null)
                : (attempt.gateway_payment_id === values[0] ? attempt : null);
            }
            if (query.includes("SELECT id FROM website_store_payment_refunds WHERE project_id=? AND gateway_refund_id=?")) {
              return refunds.find(row => row.project_id === values[0] && row.gateway_refund_id === values[1]) || null;
            }
            if (query.includes("FROM website_store_order_payments WHERE project_id=? AND gateway_refund_id=?")) {
              const owner = legacyRefundOwners.find(row => row.project_id === values[0] && row.gateway_refund_id === values[1]);
              return owner ? { ...owner, gateway_payment_id: owner.gateway_payment_id || null } : null;
            }
            if (query.includes("SELECT status,gateway_refund_id FROM website_store_payment_refunds")) {
              return refunds.find(row => row.id === values[0] && row.project_id === values[1]) || null;
            }
            if (query.includes("SELECT payment_status FROM website_store_orders")) {
              return { payment_status: order.payment_status };
            }
            if (query.includes("SELECT COALESCE(SUM(amount_minor),0) AS processed_minor FROM website_store_payment_refunds")) {
              return { processed_minor: refunds.filter(row => row.project_id === values[0] && row.payment_attempt_id === values[1] && row.status === "processed").reduce((sum, row) => sum + row.amount_minor, 0) };
            }
            if (query.includes("SELECT encrypted_webhook_secret")) return { encrypted_webhook_secret: db.encryptedSecret };
            if (query.includes("SELECT processing_status,payload_sha256")) {
              return events.find(e => e.project_id === values[0] && e.provider_event_id === values[1]) || null;
            }
            return null;
          },
          async run() {
            if (db.zeroPartialRefundWrite && query.startsWith("UPDATE website_store_payment_refunds SET gateway_refund_id=?,status='processed'")) {
              db.zeroPartialRefundWrite = false;
              return { meta: { changes: 0 } };
            }
            if (query.startsWith("INSERT OR IGNORE INTO website_store_payment_webhook_events")) {
              const [id, eventId, projectId, orderId, eventType, digest, receivedAt] = values;
              if (events.some(e => e.project_id === projectId && e.provider_event_id === eventId)) return { meta: { changes: 0 } };
              events.push({ id, provider: "razorpay", provider_event_id: eventId, project_id: projectId, order_id: orderId, event_type: eventType, processing_status: "received", payload_sha256: digest, received_at: receivedAt });
              return { meta: { changes: 1 } };
            }
            if (/^UPDATE (?!website_store_payment_webhook_events)/.test(query) && query.includes("processing_claim_token")) {
              const [projectId, eventId, token] = values.slice(-3);
              const owner = events.find(e => e.project_id === projectId && e.provider_event_id === eventId);
              if (!owner || owner.processing_claim_token !== token || !["received", "failed"].includes(owner.processing_status)) return { meta: { changes: 0 } };
            }
            if (query.startsWith("UPDATE website_store_order_payments SET gateway_payment_id=?,status='captured'")) {
              const [paymentId] = values; attempt.gateway_payment_id = paymentId; attempt.status = "captured"; return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_store_orders SET payment_status='paid'")) {
              order.payment_status = "paid"; attempt.payment_status = "paid"; return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_store_payment_refunds SET gateway_refund_id=?,status='processed'")) {
              const [refundId, updatedAt, refundRowId, projectId] = values;
              const row = refunds.find(x => x.id === refundRowId && x.project_id === projectId);
              if (row) Object.assign(row, { gateway_refund_id: refundId, status: "processed", updated_at: updatedAt });
              return { meta: { changes: row ? 1 : 0 } };
            }
            if (query.startsWith("UPDATE website_store_order_payments SET status='refunded',updated_at=?")) {
              attempt.status = "refunded";
              return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_store_payment_refunds SET gateway_refund_id=?,status='failed'")) {
              const [refundId, description, updatedAt, refundRowId, projectId] = values;
              const row = refunds.find(x => x.id === refundRowId && x.project_id === projectId);
              if (row) Object.assign(row, { gateway_refund_id: refundId, status: "failed", failure_description: description, updated_at: updatedAt });
              return { meta: { changes: row ? 1 : 0 } };
            }
            if (query.startsWith("UPDATE website_store_payment_refunds SET gateway_refund_id=?,status='failed'")) {
              const [refundId, description, updatedAt, refundRowId, projectId] = values;
              const row = refunds.find(x => x.id === refundRowId && x.project_id === projectId);
              if (row) Object.assign(row, { gateway_refund_id: refundId, status: "failed", failure_description: description, updated_at: updatedAt });
              return { meta: { changes: row ? 1 : 0 } };
            }
            if (query.startsWith("UPDATE website_store_payment_webhook_events SET processing_started_at=?")) {
              const [startedAt, token, projectId, eventId, staleBefore] = values;
              const row = events.find(e => e.project_id === projectId && e.provider_event_id === eventId);
              if (!row || !["received", "failed"].includes(row.processing_status) ||
                  (row.processing_started_at && row.processing_started_at > staleBefore)) return { meta: { changes: 0 } };
              row.processing_started_at = startedAt;
              row.processing_claim_token = token;
              if (db.afterClaim) await db.afterClaim(row);
              return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_store_payment_webhook_events SET processing_status")) {
              const [status, processedAt, projectId, eventId, claimAt, token] = values;
              const row = events.find(e => e.project_id === projectId && e.provider_event_id === eventId);
              if (!row || row.processing_started_at !== claimAt || row.processing_claim_token !== token) return { meta: { changes: 0 } };
              Object.assign(row, { processing_status: status, processed_at: processedAt, processing_started_at: null, processing_claim_token: null });
              return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_store_order_payments SET gateway_payment_id=?,status='failed'")) {
              const [paymentId, code, description] = values; Object.assign(attempt, { gateway_payment_id: paymentId, status: "failed", failure_code: code, failure_description: description }); return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_store_order_payments SET gateway_payment_id=?,status='authorized'")) {
              const [paymentId] = values; Object.assign(attempt, { gateway_payment_id: paymentId, status: "authorized" }); return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_store_order_payments SET status='refunded'")) {
              const [refundId, amount] = values; Object.assign(attempt, { status: "refunded", refund_status: "processed", gateway_refund_id: refundId, refund_amount_minor: amount }); return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_store_orders SET payment_status='refunded'")) {
              const guarded = query.includes("AND EXISTS (SELECT 1 FROM website_store_order_payments p");
              if (db.invalidateLegacyAttemptBeforeOrderReconcile && guarded) {
                db.invalidateLegacyAttemptBeforeOrderReconcile = false;
                attempt.status = "captured";
              }
              const legacyRefundMatch = attempt.gateway_refund_id === values[6] && attempt.refund_status === "processed";
              const partialRefundMatch = refunds.some(row => row.project_id === attempt.project_id && row.payment_attempt_id === attempt.id && row.gateway_refund_id === values[6] && row.status === "processed") && refunds.filter(row => row.project_id === attempt.project_id && row.payment_attempt_id === attempt.id && row.status === "processed").reduce((sum, row) => sum + row.amount_minor, 0) >= attempt.amount_minor;
              const eligible = !guarded || (attempt.project_id === values[3] && attempt.order_id === values[4] && attempt.gateway_payment_id === values[5] && attempt.status === "refunded" && (legacyRefundMatch || partialRefundMatch));
              if (eligible) order.payment_status = "refunded";
              return { meta: { changes: eligible ? 1 : 0 } };
            }
            if (query.startsWith("UPDATE website_store_order_payments SET refund_status='failed'")) {
              const [description] = values; Object.assign(attempt, { refund_status: "failed", refund_failure_description: description }); return { meta: { changes: 1 } };
            }
            return { meta: { changes: 0 } };
          }
        };
      }};
    },
    async batch(statements) {
      if (db.forcePaymentConflict) {
        db.forcePaymentConflict = false;
        return statements.map(() => ({ meta: { changes: 0 } }));
      }
      const results = [];
      for (let index = 0; index < statements.length; index += 1) {
        if (db.zeroNextBatchIndex === index) {
          db.zeroNextBatchIndex = null;
          results.push({ meta: { changes: 0 } });
        } else {
          results.push(await statements[index].run());
        }
      }
      return results;
    }
  };
  return db;
}
async function invoke(db, body, eventId = "evt_12345678", secret = WEBHOOK_SECRET) {
  const raw = JSON.stringify(body), signature = await sign(secret, raw);
  const request = new Request("https://ai-creation-universe.pages.dev/api/website-store-webhook", {
    method: "POST", headers: { "Content-Type": "application/json", "x-razorpay-event-id": eventId, "x-razorpay-signature": signature }, body: raw
  });
  return onRequestPost({ request, env: { DB: db, PAYMENT_ENCRYPTION_KEY: KEY } });
}
async function configuredDb() {
  const db = database();
  db.encryptedSecret = await encryptPaymentSecret(WEBHOOK_SECRET, { PAYMENT_ENCRYPTION_KEY: KEY });
  return db;
}

async function resumeAfterClaimTakeover(db, body, eventId) {
  let announceClaim;
  let releaseWorker;
  const claimed = new Promise(resolve => { announceClaim = resolve; });
  const resume = new Promise(resolve => { releaseWorker = resolve; });
  db.afterClaim = async row => { announceClaim(row); await resume; };
  const pending = invoke(db, body, eventId);
  const row = await claimed;
  row.processing_started_at = new Date(Date.now() + 1000).toISOString();
  row.processing_claim_token = "worker-b-claim-token";
  releaseWorker();
  const result = await pending;
  assert.equal(result.status, 409);
  assert.equal(row.processing_status, "received");
  assert.equal(row.processing_claim_token, "worker-b-claim-token");
  return row;
}

function capturedEvent(paymentId = "pay_gateway123", amount = 20500) {
  return { event: "payment.captured", payload: { payment: { entity: { id: paymentId, order_id: "order_gateway123", amount, currency: "INR", status: "captured" } } } };
}

test("Razorpay captured webhook verifies signature and reconciles tenant order exactly once", async () => {
  const db = await configuredDb();
  const first = await invoke(db, capturedEvent());
  assert.equal(first.status, 200);
  assert.equal((await first.json()).status, "processed");
  assert.equal(db.attempt.status, "captured");
  assert.equal(db.attempt.gateway_payment_id, "pay_gateway123");
  assert.equal(db.order.payment_status, "paid");
  assert.equal(db.events.length, 1);
  const duplicate = await invoke(db, capturedEvent());
  assert.equal(duplicate.status, 200);
  assert.equal((await duplicate.json()).duplicate, true);
  assert.equal(db.events.length, 1);
});

test("captured webhook cannot mark an order paid when its payment-attempt compare-and-set loses a race", async () => {
  const db = await configuredDb();
  db.forcePaymentConflict = true;
  const response = await invoke(db, capturedEvent(), "evt_capture_race_123");
  assert.equal(response.status, 409);
  assert.equal(db.attempt.status, "created");
  assert.equal(db.order.payment_status, "unpaid");
  assert.equal(db.events[0].processing_status, "failed");
});

test("Razorpay webhook refuses a concurrent delivery while a valid event lease is active", async () => {
  const db = await configuredDb();
  const body = capturedEvent();
  const raw = JSON.stringify(body);
  const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)))].map(byte => byte.toString(16).padStart(2, "0")).join("");
  db.events.push({ provider_event_id: "evt_active_lease_123", project_id: PROJECT, processing_status: "received", payload_sha256: digest, processing_started_at: new Date().toISOString() });
  const response = await invoke(db, body, "evt_active_lease_123");
  assert.equal(response.status, 409);
  assert.equal(db.attempt.status, "created");
  assert.equal(db.order.payment_status, "unpaid");
  assert.equal(db.events[0].processing_status, "received");
});

test("Razorpay webhook recovers an event whose processing lease expired", async () => {
  const db = await configuredDb();
  const body = capturedEvent();
  const raw = JSON.stringify(body);
  const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)))].map(byte => byte.toString(16).padStart(2, "0")).join("");
  db.events.push({ provider_event_id: "evt_stale_lease_123", project_id: PROJECT, processing_status: "received", payload_sha256: digest, processing_started_at: "2000-01-01T00:00:00.000Z" });
  const response = await invoke(db, body, "evt_stale_lease_123");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, "processed");
  assert.equal(db.attempt.status, "captured");
  assert.equal(db.order.payment_status, "paid");
  assert.equal(db.events[0].processing_status, "processed");
  assert.equal(db.events[0].processing_started_at, null);
});

test("Razorpay webhook rejects invalid signatures without writing an event", async () => {
  const db = await configuredDb();
  const raw = JSON.stringify(capturedEvent());
  const request = new Request("https://ai-creation-universe.pages.dev/api/website-store-webhook", {
    method: "POST", headers: { "Content-Type": "application/json", "x-razorpay-event-id": "evt_12345678", "x-razorpay-signature": "a".repeat(64) }, body: raw
  });
  const response = await onRequestPost({ request, env: { DB: db, PAYMENT_ENCRYPTION_KEY: KEY } });
  assert.equal(response.status, 401);
  assert.equal(db.events.length, 0);
  assert.equal(db.order.payment_status, "unpaid");
});

test("Razorpay webhook refuses an amount mismatch and records the signed event as failed", async () => {
  const db = await configuredDb();
  const response = await invoke(db, capturedEvent("pay_gateway123", 1));
  assert.equal(response.status, 409);
  assert.equal(db.order.payment_status, "unpaid");
  assert.equal(db.events[0].processing_status, "failed");
});


test("Razorpay refund.processed webhook marks the captured payment and order refunded", async () => {
  const db = await configuredDb();
  Object.assign(db.attempt, { gateway_payment_id: "pay_gateway123", status: "captured", refund_status: "pending" });
  Object.assign(db.order, { payment_status: "paid" });
  const event = { event: "refund.processed", payload: { refund: { entity: { id: "rfnd_gateway123", payment_id: "pay_gateway123", amount: 20500, currency: "INR", status: "processed" } } } };
  const response = await invoke(db, event, "evt_refund_12345");
  assert.equal(response.status, 200);
  assert.equal(db.attempt.status, "refunded");
  assert.equal(db.attempt.gateway_refund_id, "rfnd_gateway123");
  assert.equal(db.order.payment_status, "refunded");
  assert.equal(db.events[0].processing_status, "processed");
});


test("Razorpay refund.failed webhook keeps the payment captured and records the failure", async () => {
  const db = await configuredDb();
  Object.assign(db.attempt, { gateway_payment_id: "pay_gateway123", status: "captured", refund_status: "pending" });
  Object.assign(db.order, { payment_status: "paid" });
  const event = { event: "refund.failed", payload: { refund: { entity: { id: "rfnd_gateway123", payment_id: "pay_gateway123", status: "failed", error_description: "Bank rejected refund" } } } };
  const response = await invoke(db, event, "evt_refund_fail_123");
  assert.equal(response.status, 200);
  assert.equal(db.attempt.status, "captured");
  assert.equal(db.attempt.refund_status, "failed");
  assert.equal(db.attempt.refund_failure_description, "Bank rejected refund");
  assert.equal(db.order.payment_status, "paid");
  assert.equal(db.events[0].processing_status, "processed");
});


test("Razorpay partial refund webhook reconciles one ledger entry without marking the whole order refunded", async () => {
  const db = await configuredDb();
  Object.assign(db.attempt, { gateway_payment_id: "pay_gateway123", status: "captured" });
  Object.assign(db.order, { payment_status: "paid" });
  db.refunds.push({ id: "refund-row-1", project_id: PROJECT, order_id: db.attempt.order_id, payment_attempt_id: "attempt-1", gateway_payment_id: "pay_gateway123", gateway_refund_id: "rfnd_partial123", amount_minor: 5000, currency: "INR", status: "pending" });
  const event = { event: "refund.processed", payload: { refund: { entity: { id: "rfnd_partial123", payment_id: "pay_gateway123", amount: 5000, currency: "INR", status: "processed", notes: { refund_record_id: "refund-row-1" } } } } };
  const response = await invoke(db, event, "evt_partial_refund_123");
  assert.equal(response.status, 200);
  assert.equal(db.refunds[0].status, "processed");
  assert.equal(db.attempt.status, "captured");
  assert.equal(db.order.payment_status, "paid");
  assert.equal(db.events[0].processing_status, "processed");
});


test("partial refund webhook rejects a provider refund ID already linked to a different ledger entry", async () => {
  const db = await configuredDb();
  Object.assign(db.attempt, { gateway_payment_id: "pay_gateway123", status: "captured" });
  Object.assign(db.order, { payment_status: "paid" });
  db.refunds.push(
    { id: "refund-row-target", project_id: PROJECT, order_id: db.attempt.order_id, payment_attempt_id: "attempt-1", gateway_payment_id: "pay_gateway123", gateway_refund_id: null, amount_minor: 5000, currency: "INR", status: "pending" },
    { id: "refund-row-owner", project_id: PROJECT, order_id: db.attempt.order_id, payment_attempt_id: "attempt-1", gateway_payment_id: "pay_gateway123", gateway_refund_id: "rfnd_alreadybound123", amount_minor: 3000, currency: "INR", status: "processed" }
  );
  const event = { event: "refund.processed", payload: { refund: { entity: {
    id: "rfnd_alreadybound123",
    payment_id: "pay_gateway123",
    amount: 5000,
    currency: "INR",
    status: "processed",
    notes: { refund_record_id: "refund-row-target" }
  } } } };
  const response = await invoke(db, event, "evt_refund_id_collision_123");
  const data = await response.json();
  assert.equal(response.status, 409);
  assert.equal(data.success, false);
  assert.match(data.error, /already linked to a different refund ledger entry/);
  assert.equal(db.refunds[0].status, "pending");
  assert.equal(db.refunds[0].gateway_refund_id, null);
  assert.equal(db.refunds[1].status, "processed");
  assert.equal(db.order.payment_status, "paid");
  assert.equal(db.events[0].processing_status, "failed");
});

test("Razorpay partial refund.failed webhook records failure without changing paid order state", async () => {
  const db = await configuredDb();
  Object.assign(db.attempt, { gateway_payment_id: "pay_gateway123", status: "captured" });
  Object.assign(db.order, { payment_status: "paid" });
  db.refunds.push({ id: "refund-row-fail", project_id: PROJECT, order_id: db.attempt.order_id, payment_attempt_id: "attempt-1", gateway_payment_id: "pay_gateway123", gateway_refund_id: null, amount_minor: 5000, currency: "INR", status: "pending" });
  const event = { event: "refund.failed", payload: { refund: { entity: { id: "rfnd_partialfail123", payment_id: "pay_gateway123", amount: 5000, currency: "INR", status: "failed", error_description: "Bank rejected refund", notes: { refund_record_id: "refund-row-fail" } } } } };
  const response = await invoke(db, event, "evt_partial_refund_fail_123");
  assert.equal(response.status, 200);
  assert.equal(db.refunds[0].status, "failed");
  assert.equal(db.attempt.status, "captured");
  assert.equal(db.order.payment_status, "paid");
  assert.equal(db.events[0].processing_status, "processed");
});

test("cumulative partial refunds mark the order refunded only when the captured amount is fully returned", async () => {
  const db = await configuredDb();
  Object.assign(db.attempt, { gateway_payment_id: "pay_gateway123", status: "captured" });
  Object.assign(db.order, { payment_status: "paid" });
  db.refunds.push(
    { id: "refund-row-old", project_id: PROJECT, order_id: db.attempt.order_id, payment_attempt_id: "attempt-1", gateway_payment_id: "pay_gateway123", gateway_refund_id: "rfnd_old123", amount_minor: 15500, currency: "INR", status: "processed" },
    { id: "refund-row-final", project_id: PROJECT, order_id: db.attempt.order_id, payment_attempt_id: "attempt-1", gateway_payment_id: "pay_gateway123", gateway_refund_id: "rfnd_final123", amount_minor: 5000, currency: "INR", status: "pending" }
  );
  const event = { event: "refund.processed", payload: { refund: { entity: { id: "rfnd_final123", payment_id: "pay_gateway123", amount: 5000, currency: "INR", status: "processed", notes: { refund_record_id: "refund-row-final" } } } } };
  const response = await invoke(db, event, "evt_partial_refund_final_123");
  assert.equal(response.status, 200);
  assert.equal(db.refunds[1].status, "processed");
  assert.equal(db.attempt.status, "refunded");
  assert.equal(db.order.payment_status, "refunded");
});

test("stale webhook worker cannot mutate financial records or clear a newer worker claim", async () => {
  const db = await configuredDb();
  let announceClaim;
  let releaseWorker;
  const claimed = new Promise(resolve => { announceClaim = resolve; });
  const resume = new Promise(resolve => { releaseWorker = resolve; });
  db.afterClaim = async row => { announceClaim(row); await resume; };
  const pending = invoke(db, capturedEvent(), "evt_stale_worker_123");
  const row = await claimed;
  row.processing_started_at = new Date(Date.now() + 1000).toISOString();
  row.processing_claim_token = "worker-b-claim-token";
  releaseWorker();
  const response = await pending;
  assert.equal(response.status, 409);
  assert.equal(db.attempt.status, "created");
  assert.equal(db.attempt.gateway_payment_id, null);
  assert.equal(db.order.payment_status, "unpaid");
  assert.equal(row.processing_status, "received");
  assert.equal(row.processing_claim_token, "worker-b-claim-token");
});

test("stale worker cannot apply payment authorization or failure after takeover", async () => {
  for (const eventName of ["payment.authorized", "payment.failed"]) {
    const db = await configuredDb();
    const body = { event: eventName, payload: { payment: { entity: { id: "pay_gateway123", order_id: "order_gateway123", amount: 20500, currency: "INR", status: eventName === "payment.authorized" ? "authorized" : "failed", error_code: "BANK_ERROR", error_description: "Declined" } } } };
    await resumeAfterClaimTakeover(db, body, eventName === "payment.authorized" ? "evt_stale_auth_123" : "evt_stale_fail_123");
    assert.equal(db.attempt.status, "created");
    assert.equal(db.attempt.gateway_payment_id, null);
    assert.equal(db.order.payment_status, "unpaid");
  }
});

test("stale worker cannot apply partial-refund processed or failed updates after takeover", async () => {
  for (const eventName of ["refund.processed", "refund.failed"]) {
    const db = await configuredDb();
    Object.assign(db.attempt, { gateway_payment_id: "pay_gateway123", status: "captured" });
    Object.assign(db.order, { payment_status: "paid" });
    db.refunds.push({ id: "refund-row-stale", project_id: PROJECT, order_id: db.attempt.order_id, payment_attempt_id: "attempt-1", gateway_payment_id: "pay_gateway123", gateway_refund_id: null, amount_minor: 5000, currency: "INR", status: "pending" });
    const body = { event: eventName, payload: { refund: { entity: { id: "rfnd_stale123", payment_id: "pay_gateway123", amount: 5000, currency: "INR", status: eventName === "refund.processed" ? "processed" : "failed", error_description: "Refund rejected", notes: { refund_record_id: "refund-row-stale" } } } } };
    await resumeAfterClaimTakeover(db, body, eventName === "refund.processed" ? "evt_stale_partproc_123" : "evt_stale_partfail_123");
    assert.equal(db.refunds[0].status, "pending");
    assert.equal(db.attempt.status, "captured");
    assert.equal(db.order.payment_status, "paid");
  }
});

test("stale worker cannot apply legacy full-refund processed or failed updates after takeover", async () => {
  for (const eventName of ["refund.processed", "refund.failed"]) {
    const db = await configuredDb();
    Object.assign(db.attempt, { gateway_payment_id: "pay_gateway123", status: "captured", refund_status: "pending" });
    Object.assign(db.order, { payment_status: "paid" });
    const body = { event: eventName, payload: { refund: { entity: { id: "rfnd_legacy123", payment_id: "pay_gateway123", amount: 20500, currency: "INR", status: eventName === "refund.processed" ? "processed" : "failed", error_description: "Refund rejected" } } } };
    await resumeAfterClaimTakeover(db, body, eventName === "refund.processed" ? "evt_stale_legacyproc_123" : "evt_stale_legacyfail_123");
    assert.equal(db.attempt.status, "captured");
    assert.equal(db.attempt.refund_status, "pending");
    assert.equal(db.order.payment_status, "paid");
  }
});


test("webhook financial zero-row writes are not acknowledged as processed", async () => {
  const paymentEvents = [
    ["payment.authorized", { payment: { entity: { id: "pay_gateway123", order_id: "order_gateway123", amount: 20500, currency: "INR", status: "authorized" } } }, "evt_zero_auth_123"],
    ["payment.failed", { payment: { entity: { id: "pay_gateway123", order_id: "order_gateway123", amount: 20500, currency: "INR", status: "failed", error_code: "BANK_ERROR" } } }, "evt_zero_fail_123"]
  ];
  for (const [event, payload, eventId] of paymentEvents) {
    const db = await configuredDb();
    db.zeroNextBatchIndex = 0;
    const result = await invoke(db, { event, payload }, eventId);
    assert.equal(result.status, 409);
    assert.equal(db.events[0].processing_status, "failed");
    assert.equal(db.attempt.status, "created");
    assert.equal(db.events[0].processing_claim_token, null);
  }
});

test("partial and legacy refund zero-row writes remain retryable and unacknowledged", async () => {
  const cases = [
    { partial: true, event: "refund.failed", status: "failed", eventId: "evt_zero_partial_fail_123" },
    { partial: false, event: "refund.failed", status: "failed", eventId: "evt_zero_legacy_fail_123" },
    { partial: false, event: "refund.processed", status: "processed", eventId: "evt_zero_legacy_proc_123" }
  ];
  for (const item of cases) {
    const db = await configuredDb();
    Object.assign(db.attempt, { gateway_payment_id: "pay_gateway123", status: "captured", refund_status: "pending" });
    Object.assign(db.order, { payment_status: "paid" });
    let payload;
    if (item.partial) {
      db.refunds.push({ id: "refund-zero-row", project_id: PROJECT, order_id: db.attempt.order_id, payment_attempt_id: "attempt-1", gateway_payment_id: "pay_gateway123", gateway_refund_id: null, amount_minor: 5000, currency: "INR", status: "pending" });
      payload = { refund: { entity: { id: "rfnd_zeropartial", payment_id: "pay_gateway123", amount: 5000, currency: "INR", status: item.status, error_description: "Refund rejected", notes: { refund_record_id: "refund-zero-row" } } } };
    } else {
      payload = { refund: { entity: { id: "rfnd_zerolegacy", payment_id: "pay_gateway123", amount: 20500, currency: "INR", status: item.status, error_description: "Refund rejected" } } };
    }
    db.zeroNextBatchIndex = 0;
    const result = await invoke(db, { event: item.event, payload }, item.eventId);
    assert.equal(result.status, 409);
    assert.equal(db.events[0].processing_status, "failed");
    if (item.partial) assert.equal(db.refunds[0].status, "pending");
    else assert.equal(db.attempt.status, "captured");
  }
});

test("partial refund processed zero-row standalone update is never acknowledged", async () => {
  const db = await configuredDb();
  Object.assign(db.attempt, { gateway_payment_id: "pay_gateway123", status: "captured" });
  Object.assign(db.order, { payment_status: "paid" });
  db.refunds.push({ id: "refund-zero-standalone", project_id: PROJECT, order_id: db.attempt.order_id, payment_attempt_id: "attempt-1", gateway_payment_id: "pay_gateway123", gateway_refund_id: null, amount_minor: 5000, currency: "INR", status: "pending" });
  db.zeroPartialRefundWrite = true;
  const event = { event: "refund.processed", payload: { refund: { entity: { id: "rfnd_zerostandalone", payment_id: "pay_gateway123", amount: 5000, currency: "INR", status: "processed", notes: { refund_record_id: "refund-zero-standalone" } } } } };
  const result = await invoke(db, event, "evt_zero_partial_standalone_123");
  assert.equal(result.status, 409);
  assert.equal(db.refunds[0].status, "pending");
  assert.equal(db.events[0].processing_status, "failed");
});

test("captured payment partial batch cannot acknowledge when the order update affects zero rows", async () => {
  const db = await configuredDb();
  db.zeroNextBatchIndex = 1;
  const result = await invoke(db, capturedEvent(), "evt_zero_capture_order_123");
  assert.equal(result.status, 409);
  assert.equal(db.attempt.status, "captured");
  assert.equal(db.order.payment_status, "unpaid");
  assert.equal(db.events[0].processing_status, "failed");
});

test("legacy full-refund retry reconciles the order after a partial batch write", async () => {
  const db = await configuredDb();
  Object.assign(db.attempt, { gateway_payment_id: "pay_gateway123", status: "captured", refund_status: "pending" });
  Object.assign(db.order, { payment_status: "paid" });
  const event = { event: "refund.processed", payload: { refund: { entity: { id: "rfnd_legacyretry123", payment_id: "pay_gateway123", amount: 20500, currency: "INR", status: "processed" } } } };
  db.zeroNextBatchIndex = 1;
  const first = await invoke(db, event, "evt_legacy_partial_batch_123");
  assert.equal(first.status, 409);
  assert.equal(db.attempt.status, "refunded");
  assert.equal(db.order.payment_status, "paid");
  assert.equal(db.events[0].processing_status, "failed");

  const retry = await invoke(db, event, "evt_legacy_partial_batch_123");
  assert.equal(retry.status, 200);
  assert.equal((await retry.json()).duplicate, true);
  assert.equal(db.attempt.status, "refunded");
  assert.equal(db.order.payment_status, "refunded");
  assert.equal(db.events[0].processing_status, "processed");
});


test("legacy full-refund retry rechecks the refunded payment attempt before reconciling the order", async () => {
  const db = await configuredDb();
  Object.assign(db.attempt, {
    gateway_payment_id: "pay_gateway123",
    gateway_refund_id: "rfnd_legacyretryguard123",
    status: "refunded",
    refund_status: "processed"
  });
  Object.assign(db.order, { payment_status: "paid" });
  db.invalidateLegacyAttemptBeforeOrderReconcile = true;
  const event = { event: "refund.processed", payload: { refund: { entity: {
    id: "rfnd_legacyretryguard123",
    payment_id: "pay_gateway123",
    amount: 20500,
    currency: "INR",
    status: "processed"
  } } } };
  const result = await invoke(db, event, "evt_legacy_retry_guard_123");
  assert.equal(result.status, 409);
  assert.equal(db.attempt.status, "captured");
  assert.equal(db.order.payment_status, "paid");
  assert.equal(db.events[0].processing_status, "failed");
});

test("legacy full-refund webhook cannot mark the order refunded when the payment-ledger write affects zero rows", async () => {
  const db = await configuredDb();
  Object.assign(db.attempt, { gateway_payment_id: "pay_gateway123", status: "captured", refund_status: "pending" });
  Object.assign(db.order, { payment_status: "paid" });
  db.zeroNextBatchIndex = 0;
  const event = { event: "refund.processed", payload: { refund: { entity: { id: "rfnd_legacyzeropay123", payment_id: "pay_gateway123", amount: 20500, currency: "INR", status: "processed" } } } };
  const result = await invoke(db, event, "evt_legacy_zero_payment_123");
  assert.equal(result.status, 409);
  assert.equal(db.attempt.status, "captured");
  assert.equal(db.attempt.refund_status, "pending");
  assert.equal(db.order.payment_status, "paid");
  assert.equal(db.events[0].processing_status, "failed");
});


test("cumulative partial-refund webhook cannot mark the order refunded when payment finalization affects zero rows", async () => {
  const db = await configuredDb();
  Object.assign(db.attempt, { gateway_payment_id: "pay_gateway123", status: "captured" });
  Object.assign(db.order, { payment_status: "paid" });
  db.refunds.push(
    { id: "refund-old-final-zero", project_id: PROJECT, order_id: db.attempt.order_id, payment_attempt_id: "attempt-1", gateway_payment_id: "pay_gateway123", gateway_refund_id: "rfnd_oldfinal123", amount_minor: 15500, currency: "INR", status: "processed" },
    { id: "refund-current-final-zero", project_id: PROJECT, order_id: db.attempt.order_id, payment_attempt_id: "attempt-1", gateway_payment_id: "pay_gateway123", gateway_refund_id: null, amount_minor: 5000, currency: "INR", status: "pending" }
  );
  db.zeroNextBatchIndex = 0;
  const event = { event: "refund.processed", payload: { refund: { entity: { id: "rfnd_currentfinalzero123", payment_id: "pay_gateway123", amount: 5000, currency: "INR", status: "processed", notes: { refund_record_id: "refund-current-final-zero" } } } } };
  const result = await invoke(db, event, "evt_partial_final_zero_payment_123");
  assert.equal(result.status, 409);
  assert.equal(db.attempt.status, "captured");
  assert.equal(db.refunds[1].status, "processed");
  assert.equal(db.order.payment_status, "paid");
  assert.equal(db.events[0].processing_status, "failed");
});

test("partial refund webhook rejects a provider refund ID already owned by a legacy full-refund entry", async () => {
  const db = await configuredDb();
  Object.assign(db.attempt, { gateway_payment_id: "pay_gateway123", status: "captured" });
  Object.assign(db.order, { payment_status: "paid" });
  db.refunds.push({ id: "refund-row-target", project_id: PROJECT, order_id: db.attempt.order_id, payment_attempt_id: "attempt-1", gateway_payment_id: "pay_gateway123", gateway_refund_id: null, amount_minor: 5000, currency: "INR", status: "pending" });
  db.legacyRefundOwners.push({ id: "another-payment-attempt", project_id: PROJECT, gateway_refund_id: "rfnd_crosstable123" });
  const event = { event: "refund.processed", payload: { refund: { entity: { id: "rfnd_crosstable123", payment_id: "pay_gateway123", amount: 5000, currency: "INR", status: "processed", notes: { refund_record_id: "refund-row-target" } } } } };
  const response = await invoke(db, event, "evt_cross_table_refund_123");
  const data = await response.json();
  assert.equal(response.status, 409);
  assert.equal(data.success, false);
  assert.match(data.error, /legacy refund entry/);
  assert.equal(db.refunds[0].status, "pending");
  assert.equal(db.refunds[0].gateway_refund_id, null);
  assert.equal(db.attempt.status, "captured");
  assert.equal(db.order.payment_status, "paid");
  assert.equal(db.events[0].processing_status, "failed");
});

test("legacy full refund webhook rejects a provider refund ID already owned by a partial-refund ledger entry", async () => {
  const db = await configuredDb();
  Object.assign(db.attempt, { gateway_payment_id: "pay_gateway123", status: "captured" });
  Object.assign(db.order, { payment_status: "paid" });
  db.refunds.push({ id: "refund-row-other", project_id: PROJECT, payment_attempt_id: "another-attempt", gateway_refund_id: "rfnd_partialowner123", amount_minor: 5000, currency: "INR", status: "processed" });
  const event = { event: "refund.processed", payload: { refund: { entity: { id: "rfnd_partialowner123", payment_id: "pay_gateway123", amount: 20500, currency: "INR", status: "processed" } } } };
  const response = await invoke(db, event, "evt_legacy_cross_table_123");
  const data = await response.json();
  assert.equal(response.status, 409);
  assert.equal(data.success, false);
  assert.match(data.error, /partial refund ledger entry/);
  assert.equal(db.refunds[0].gateway_refund_id, "rfnd_partialowner123");
  assert.equal(db.attempt.status, "captured");
  assert.equal(db.attempt.gateway_refund_id, null);
  assert.equal(db.order.payment_status, "paid");
  assert.equal(db.events[0].processing_status, "failed");
});
