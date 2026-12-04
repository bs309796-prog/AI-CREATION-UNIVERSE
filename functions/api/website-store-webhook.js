import { decryptPaymentSecret } from "./_store-payment-vault.js";
import { verifyRazorpayWebhookSignature } from "./_razorpay.js";
import { previewDatabaseIsolated, previewDatabaseIsolationError } from "./_contact.js";

function response(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}

async function readRawBody(request, maxBytes = 128 * 1024) {
  const declared = Number(request.headers.get("Content-Length") || 0);
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!request.body) return null;
  const reader = request.body.getReader(), chunks = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > maxBytes) { await reader.cancel().catch(() => {}); return null; }
      chunks.push(part.value);
    }
  } catch { return null; }
  finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { return null; }
}

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}


function claimScopedDatabase(db, projectId, eventId, claimToken) {
  const fence = " AND EXISTS (SELECT 1 FROM website_store_payment_webhook_events e WHERE e.provider='razorpay' AND e.project_id=? AND e.provider_event_id=? AND e.processing_status IN ('received','failed') AND e.processing_claim_token=?)";
  return {
    prepare(sql) {
      if (!/^UPDATE\s/i.test(sql.trim())) return db.prepare(sql);
      return {
        bind(...values) {
          return db.prepare(sql + fence).bind(...values, projectId, eventId, claimToken);
        }
      };
    },
    async batch(statements) { return db.batch(statements); }
  };
}
function eventPayment(event, payload) {
  if (["payment.authorized", "payment.captured", "payment.failed"].includes(event)) {
    return { kind: "payment", entity: payload?.payment?.entity || null };
  }
  if (["refund.processed", "refund.failed"].includes(event)) return { kind: "refund", entity: payload?.refund?.entity || null };
  return { kind: "unknown", entity: null };
}

export async function onRequestPost({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return response(previewDatabaseIsolationError(), 503);
  if (!env?.DB) return response({ success: false, error: "Payment database is unavailable." }, 503);
  const rawBody = await readRawBody(request);
  if (!rawBody) return response({ success: false, error: "A valid webhook body under 128 KB is required." }, 400);
  let body;
  try { body = JSON.parse(rawBody); } catch { return response({ success: false, error: "Webhook JSON is invalid." }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.event !== "string") {
    return response({ success: false, error: "Webhook event is invalid." }, 400);
  }
  const eventId = request.headers.get("x-razorpay-event-id") || "";
  const signature = request.headers.get("x-razorpay-signature") || "";
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(eventId) || !/^[a-f0-9]{64}$/i.test(signature)) {
    return response({ success: false, error: "Webhook authentication headers are invalid." }, 400);
  }
  const selected = eventPayment(body.event, body.payload);
  if (selected.kind === "unknown") return response({ success: false, error: "Unsupported webhook event." }, 400);
  const entity = selected.entity;
  const gatewayOrderId = selected.kind === "payment" ? entity?.order_id : null;
  const gatewayPaymentId = selected.kind === "refund" ? entity?.payment_id : entity?.id;
  const gatewayRefundId = selected.kind === "refund" ? entity?.id : null;
  const refundRecordId = selected.kind === "refund" ? String(entity?.notes?.refund_record_id || "") : "";
  if ((selected.kind === "payment" && !/^order_[A-Za-z0-9]+$/.test(gatewayOrderId || "")) ||
      !/^pay_[A-Za-z0-9]+$/.test(gatewayPaymentId || "") ||
      (selected.kind === "refund" && !/^rfnd_[A-Za-z0-9]+$/.test(gatewayRefundId || ""))) {
    return response({ success: false, error: "Webhook payment reference is invalid." }, 400);
  }

  try {
    const attempt = await env.DB.prepare(selected.kind === "payment"
      ? "SELECT p.project_id,p.order_id,p.gateway_order_id,p.gateway_payment_id,p.amount_minor,p.currency,p.status,p.refund_status,p.gateway_refund_id,o.total_minor,o.currency AS order_currency,o.payment_status,o.status AS order_status FROM website_store_order_payments p JOIN website_store_orders o ON o.id=p.order_id AND o.project_id=p.project_id WHERE p.gateway_order_id=? LIMIT 1"
      : "SELECT p.project_id,p.order_id,p.gateway_order_id,p.gateway_payment_id,p.amount_minor,p.currency,p.status,p.refund_status,p.gateway_refund_id,o.total_minor,o.currency AS order_currency,o.payment_status,o.status AS order_status,r.id AS refund_record_id,r.payment_attempt_id AS refund_payment_attempt_id,r.amount_minor AS ledger_refund_amount_minor,r.currency AS ledger_refund_currency,r.status AS ledger_refund_status,r.gateway_refund_id AS ledger_gateway_refund_id FROM website_store_order_payments p JOIN website_store_orders o ON o.id=p.order_id AND o.project_id=p.project_id LEFT JOIN website_store_payment_refunds r ON r.project_id=p.project_id AND r.payment_attempt_id=p.id AND (r.gateway_refund_id=? OR r.id=?) WHERE p.gateway_payment_id=? ORDER BY r.created_at DESC LIMIT 1")
      .bind(...(selected.kind === "payment" ? [gatewayOrderId] : [gatewayRefundId, refundRecordId, gatewayPaymentId])).first();
    if (!attempt || (selected.kind === "payment" && attempt.gateway_order_id !== gatewayOrderId) ||
        (selected.kind === "refund" && attempt.gateway_payment_id !== gatewayPaymentId)) {
      return response({ success: false, error: "Payment reference was not found." }, 404);
    }
    const account = await env.DB.prepare("SELECT encrypted_webhook_secret FROM website_store_payment_accounts WHERE project_id=? LIMIT 1").bind(attempt.project_id).first();
    if (!account?.encrypted_webhook_secret) return response({ success: false, error: "Webhook account is not configured." }, 503);
    const webhookSecret = await decryptPaymentSecret(account.encrypted_webhook_secret, env);
    if (!await verifyRazorpayWebhookSignature({ rawBody, signature, webhookSecret })) {
      return response({ success: false, error: "Webhook signature is invalid." }, 401);
    }

    const payloadHash = await sha256(rawBody), now = new Date().toISOString(), eventRowId = crypto.randomUUID();
    const inserted = await env.DB.prepare("INSERT OR IGNORE INTO website_store_payment_webhook_events (id,provider,provider_event_id,project_id,order_id,event_type,processing_status,payload_sha256,received_at) VALUES (?,'razorpay',?,?,?,?,'received',?,?)")
      .bind(eventRowId, eventId, attempt.project_id, attempt.order_id, body.event.slice(0, 100), payloadHash, now).run();
    if (!inserted.meta?.changes) {
      const previous = await env.DB.prepare("SELECT processing_status,payload_sha256 FROM website_store_payment_webhook_events WHERE provider='razorpay' AND project_id=? AND provider_event_id=? LIMIT 1").bind(attempt.project_id, eventId).first();
      if (!previous || previous.payload_sha256 !== payloadHash) return response({ success: false, error: "Webhook event ID was reused with different content." }, 409);
      if (["processed", "ignored"].includes(previous.processing_status)) return response({ success: true, duplicate: true, status: previous.processing_status });
    }

    // Claim this provider event atomically. A five-minute lease allows recovery
    // after an isolate crash without letting concurrent deliveries process it twice.
    const staleClaimBefore = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const claimToken = crypto.randomUUID();
    const claim = await env.DB.prepare("UPDATE website_store_payment_webhook_events SET processing_started_at=?,processing_claim_token=? WHERE provider='razorpay' AND project_id=? AND provider_event_id=? AND processing_status IN ('received','failed') AND (processing_started_at IS NULL OR processing_started_at<=?)")
      .bind(now, claimToken, attempt.project_id, eventId, staleClaimBefore).run();
    if (Number(claim.meta?.changes || 0) !== 1) {
      const current = await env.DB.prepare("SELECT processing_status,payload_sha256 FROM website_store_payment_webhook_events WHERE provider='razorpay' AND project_id=? AND provider_event_id=? LIMIT 1").bind(attempt.project_id, eventId).first();
      if (current && current.payload_sha256 !== payloadHash) return response({ success: false, error: "Webhook event ID was reused with different content." }, 409);
      if (current && ["processed", "ignored"].includes(current.processing_status)) return response({ success: true, duplicate: true, status: current.processing_status });
      return response({ success: false, error: "Webhook event is already being processed. Provider may retry shortly." }, 409);
    }

    const claimedDB = claimScopedDatabase(env.DB, attempt.project_id, eventId, claimToken);
    const markEvent = (status) => env.DB.prepare("UPDATE website_store_payment_webhook_events SET processing_status=?,processed_at=?,processing_started_at=NULL,processing_claim_token=NULL WHERE provider='razorpay' AND project_id=? AND provider_event_id=? AND processing_started_at=? AND processing_claim_token=?")
      .bind(status, now, attempt.project_id, eventId, now, claimToken);
    const completeEvent = async (status) => {
      const result = await markEvent(status).run();
      if (Number(result?.meta?.changes || 0) !== 1) throw new Error("Webhook claim is no longer owned by this worker.");
      return result;
    };
    const finish = async (status, result = {}) => {
      await completeEvent(status);
      return response({ success: true, event: body.event, status, ...result });
    };
    const runFinancialBatch = async (statements, labels, allowZero = []) => {
      const results = await claimedDB.batch(statements);
      for (let index = 0; index < statements.length; index += 1) {
        if (Number(results?.[index]?.meta?.changes || 0) === 1 || allowZero.includes(index)) continue;
        await completeEvent("failed");
        throw new Error(`Webhook financial write was not applied: ${labels[index] || "unknown update"}.`);
      }
      return results;
    };

    if (selected.kind === "payment") {
      if (entity.order_id !== attempt.gateway_order_id || entity.amount !== attempt.amount_minor ||
          entity.currency !== attempt.currency || attempt.total_minor !== attempt.amount_minor ||
          attempt.order_currency !== attempt.currency || !/^pay_[A-Za-z0-9]+$/.test(entity.id || "")) {
        return await finish("failed", { reason: "amount_currency_or_order_mismatch" }).then(() => response({ success: false, error: "Webhook payment does not match the stored order." }, 409));
      }
      if (body.event === "payment.authorized") {
        if (!["created", "authorized"].includes(attempt.status)) return finish("ignored", { reason: "payment_state_not_authorizable" });
        await runFinancialBatch([
          claimedDB.prepare("UPDATE website_store_order_payments SET gateway_payment_id=?,status='authorized',updated_at=? WHERE project_id=? AND order_id=? AND status IN ('created','authorized') AND (gateway_payment_id IS NULL OR gateway_payment_id=?)").bind(entity.id, now, attempt.project_id, attempt.order_id, entity.id)
        ], ["payment authorization"]);
        await completeEvent("processed");
        return response({ success: true, event: body.event, status: "processed" });
      }
      if (body.event === "payment.failed") {
        if (attempt.status === "captured" || attempt.status === "refunded") return finish("ignored", { reason: "payment_already_captured_or_refunded" });
        await runFinancialBatch([
          claimedDB.prepare("UPDATE website_store_order_payments SET gateway_payment_id=?,status='failed',failure_code=?,failure_description=?,updated_at=? WHERE project_id=? AND order_id=? AND status IN ('created','authorized','failed') AND (gateway_payment_id IS NULL OR gateway_payment_id=?)")
            .bind(entity.id, String(entity.error_code || "").slice(0, 80), String(entity.error_description || "").slice(0, 240), now, attempt.project_id, attempt.order_id, entity.id)
        ], ["payment failure"]);
        await completeEvent("processed");
        return response({ success: true, event: body.event, status: "processed" });
      }
      if (entity.status !== "captured") return finish("ignored", { reason: "provider_payment_not_captured" });
      if (attempt.status === "refunded" || (attempt.gateway_payment_id && attempt.gateway_payment_id !== entity.id)) return finish("failed", { reason: "payment_identity_conflict" });
      const reconciliation = await runFinancialBatch([
        claimedDB.prepare("UPDATE website_store_order_payments SET gateway_payment_id=?,status='captured',failure_code='',failure_description='',updated_at=? WHERE project_id=? AND order_id=? AND status IN ('created','authorized','failed','captured') AND (gateway_payment_id IS NULL OR gateway_payment_id=?)")
          .bind(entity.id, now, attempt.project_id, attempt.order_id, entity.id),
        claimedDB.prepare("UPDATE website_store_orders SET payment_status='paid',updated_at=? WHERE id=? AND project_id=? AND payment_status='unpaid' AND status<>'cancelled' AND EXISTS (SELECT 1 FROM website_store_order_payments p WHERE p.project_id=? AND p.order_id=? AND p.gateway_payment_id=? AND p.status='captured')")
          .bind(now, attempt.order_id, attempt.project_id, attempt.project_id, attempt.order_id, entity.id)
      ], ["payment capture", "order paid transition"], [1]);
      if (Number(reconciliation?.[1]?.meta?.changes || 0) !== 1) {
        const currentOrder = await claimedDB.prepare("SELECT payment_status,status FROM website_store_orders WHERE id=? AND project_id=? LIMIT 1")
          .bind(attempt.order_id, attempt.project_id).first();
        if (currentOrder?.payment_status !== "paid") {
          await completeEvent("failed");
          return response({ success: false, error: "Order state changed during payment confirmation. Reconciliation is required." }, 409);
        }
      }
      await completeEvent("processed");
      return response({ success: true, event: body.event, status: "processed" });
    }

    if (selected.kind === "refund" && attempt.refund_record_id) {
      const refundIdOwner = await claimedDB.prepare("SELECT id FROM website_store_payment_refunds WHERE project_id=? AND gateway_refund_id=? LIMIT 1")
        .bind(attempt.project_id, gatewayRefundId).first();
      if (refundIdOwner && refundIdOwner.id !== attempt.refund_record_id) {
        return finish("failed", { reason: "refund_identity_conflict" }).then(() => response({ success: false, error: "Razorpay refund ID is already linked to a different refund ledger entry." }, 409));
      }
      const legacyRefundIdOwner = await claimedDB.prepare("SELECT id FROM website_store_order_payments WHERE project_id=? AND gateway_refund_id=? LIMIT 1")
        .bind(attempt.project_id, gatewayRefundId).first();
      if (legacyRefundIdOwner) {
        return finish("failed", { reason: "refund_identity_conflict" }).then(() => response({ success: false, error: "Razorpay refund ID is already linked to a legacy refund entry." }, 409));
      }
      if (attempt.ledger_refund_currency !== attempt.currency ||
          entity.amount !== attempt.ledger_refund_amount_minor) {
        return finish("failed", { reason: "refund_amount_or_currency_mismatch" }).then(() => response({ success: false, error: "Webhook refund does not match the stored refund request." }, 409));
      }
      if (attempt.ledger_gateway_refund_id && attempt.ledger_gateway_refund_id !== gatewayRefundId) {
        return finish("failed", { reason: "refund_identity_conflict" }).then(() => response({ success: false, error: "Webhook refund ID does not match the stored refund request." }, 409));
      }
      if (body.event === "refund.failed") {
        if (entity.status !== "failed" || !["requested", "pending"].includes(attempt.ledger_refund_status)) {
          return finish("ignored", { reason: "partial_refund_failure_not_current" });
        }
        await runFinancialBatch([
          claimedDB.prepare("UPDATE website_store_payment_refunds SET gateway_refund_id=?,status='failed',failure_description=?,updated_at=? WHERE id=? AND project_id=? AND status IN ('requested','pending')")
            .bind(gatewayRefundId, String(entity.error_description || "Razorpay reported refund failure.").slice(0, 240), now, attempt.refund_record_id, attempt.project_id)
        ], ["partial refund failure"]);
        await completeEvent("processed");
        return response({ success: true, event: body.event, status: "processed" });
      }
      if (entity.status !== "processed") return finish("ignored", { reason: "partial_refund_not_processed" });
      const refundAlreadyProcessed = attempt.ledger_refund_status === "processed" && attempt.ledger_gateway_refund_id === gatewayRefundId;
      if (!refundAlreadyProcessed && !["requested", "pending"].includes(attempt.ledger_refund_status)) {
        return finish("ignored", { reason: "partial_refund_state_not_active" });
      }
      if (!refundAlreadyProcessed) {
        const refundUpdate = await claimedDB.prepare("UPDATE website_store_payment_refunds SET gateway_refund_id=?,status='processed',failure_description='',updated_at=? WHERE id=? AND project_id=? AND status IN ('requested','pending')")
          .bind(gatewayRefundId, now, attempt.refund_record_id, attempt.project_id).run();
        if (Number(refundUpdate?.meta?.changes || 0) !== 1) {
          const currentRefund = await claimedDB.prepare("SELECT status,gateway_refund_id FROM website_store_payment_refunds WHERE id=? AND project_id=? LIMIT 1")
            .bind(attempt.refund_record_id, attempt.project_id).first();
          if (currentRefund?.status !== "processed" || currentRefund?.gateway_refund_id !== gatewayRefundId) {
            await completeEvent("failed");
            throw new Error("Webhook financial write was not applied: partial refund processed.");
          }
        }
      }
      const totals = await claimedDB.prepare("SELECT COALESCE(SUM(amount_minor),0) AS processed_minor FROM website_store_payment_refunds WHERE project_id=? AND payment_attempt_id=? AND status='processed'")
        .bind(attempt.project_id, attempt.refund_payment_attempt_id).first();
      const fullyRefunded = Number(totals?.processed_minor || 0) >= attempt.amount_minor;
      if (fullyRefunded) {
        const finalization = await runFinancialBatch([
          claimedDB.prepare("UPDATE website_store_order_payments SET status='refunded',updated_at=? WHERE project_id=? AND order_id=? AND gateway_payment_id=? AND status='captured'").bind(now, attempt.project_id, attempt.order_id, gatewayPaymentId),
          claimedDB.prepare("UPDATE website_store_orders SET payment_status='refunded',updated_at=? WHERE id=? AND project_id=? AND payment_status='paid' AND EXISTS (SELECT 1 FROM website_store_order_payments p WHERE p.project_id=? AND p.order_id=? AND p.gateway_payment_id=? AND p.status='refunded' AND EXISTS (SELECT 1 FROM website_store_payment_refunds r WHERE r.project_id=p.project_id AND r.payment_attempt_id=p.id AND r.gateway_refund_id=? AND r.status='processed') AND (SELECT COALESCE(SUM(r2.amount_minor),0) FROM website_store_payment_refunds r2 WHERE r2.project_id=p.project_id AND r2.payment_attempt_id=p.id AND r2.status='processed') >= p.amount_minor)").bind(now, attempt.order_id, attempt.project_id, attempt.project_id, attempt.order_id, gatewayPaymentId, gatewayRefundId)
        ], ["partial refund payment finalization", "partial refund order finalization"], [0, 1]);
        if (Number(finalization?.[0]?.meta?.changes || 0) !== 1 || Number(finalization?.[1]?.meta?.changes || 0) !== 1) {
          const currentPayment = await claimedDB.prepare("SELECT status FROM website_store_order_payments WHERE project_id=? AND order_id=? AND gateway_payment_id=? LIMIT 1")
            .bind(attempt.project_id, attempt.order_id, gatewayPaymentId).first();
          const currentOrder = await claimedDB.prepare("SELECT payment_status FROM website_store_orders WHERE id=? AND project_id=? LIMIT 1")
            .bind(attempt.order_id, attempt.project_id).first();
          if (currentPayment?.status !== "refunded" || currentOrder?.payment_status !== "refunded") {
            await completeEvent("failed");
            throw new Error("Webhook financial write was not applied: partial refund finalization.");
          }
        }
      }
      await completeEvent("processed");
      return response({ success: true, event: body.event, status: "processed", fullyRefunded });
    }

    const partialRefundIdOwner = await claimedDB.prepare("SELECT id FROM website_store_payment_refunds WHERE project_id=? AND gateway_refund_id=? LIMIT 1")
      .bind(attempt.project_id, gatewayRefundId).first();
    if (partialRefundIdOwner) {
      return finish("failed", { reason: "refund_identity_conflict" }).then(() => response({ success: false, error: "Razorpay refund ID is already linked to a partial refund ledger entry." }, 409));
    }
    const legacyRefundIdOwner = await claimedDB.prepare("SELECT gateway_payment_id FROM website_store_order_payments WHERE project_id=? AND gateway_refund_id=? LIMIT 1")
      .bind(attempt.project_id, gatewayRefundId).first();
    if (legacyRefundIdOwner && legacyRefundIdOwner.gateway_payment_id !== gatewayPaymentId) {
      return finish("failed", { reason: "refund_identity_conflict" }).then(() => response({ success: false, error: "Razorpay refund ID is already linked to a different legacy payment entry." }, 409));
    }
    if (body.event === "refund.failed") {
      if (entity.status !== "failed" || !["requested", "pending"].includes(attempt.refund_status)) {
        return finish("ignored", { reason: "refund_failure_not_current" });
      }
      await runFinancialBatch([
        claimedDB.prepare("UPDATE website_store_order_payments SET refund_status='failed',refund_failure_description=?,updated_at=? WHERE project_id=? AND order_id=? AND gateway_payment_id=? AND status='captured' AND refund_status IN ('requested','pending')")
          .bind(String(entity.error_description || "Razorpay reported refund failure.").slice(0, 240), now, attempt.project_id, attempt.order_id, gatewayPaymentId)
      ], ["legacy refund failure"]);
      await completeEvent("processed");
      return response({ success: true, event: body.event, status: "processed" });
    }
    if (entity.status !== "processed" || entity.amount !== attempt.amount_minor ||
        entity.currency !== attempt.currency) {
      return finish("ignored", { reason: "refund_not_full_or_provider_not_processed" });
    }
    if (attempt.status === "refunded" && attempt.gateway_refund_id === entity.id && attempt.refund_status === "processed") {
      const currentOrder = await claimedDB.prepare("SELECT payment_status FROM website_store_orders WHERE id=? AND project_id=? LIMIT 1")
        .bind(attempt.order_id, attempt.project_id).first();
      if (currentOrder?.payment_status === "refunded") return finish("processed", { duplicate: true });
      if (currentOrder?.payment_status !== "paid") {
        await completeEvent("failed");
        return response({ success: false, error: "Refunded payment requires order reconciliation. Razorpay may retry this webhook." }, 409);
      }
      const orderUpdate = await claimedDB.prepare("UPDATE website_store_orders SET payment_status='refunded',updated_at=? WHERE id=? AND project_id=? AND payment_status='paid' AND EXISTS (SELECT 1 FROM website_store_order_payments p WHERE p.project_id=? AND p.order_id=? AND p.gateway_payment_id=? AND p.gateway_refund_id=? AND p.refund_status='processed' AND p.status='refunded')")
        .bind(now, attempt.order_id, attempt.project_id, attempt.project_id, attempt.order_id, gatewayPaymentId, gatewayRefundId).run();
      if (Number(orderUpdate?.meta?.changes || 0) !== 1) {
        const verifiedOrder = await claimedDB.prepare("SELECT payment_status FROM website_store_orders WHERE id=? AND project_id=? LIMIT 1")
          .bind(attempt.order_id, attempt.project_id).first();
        if (verifiedOrder?.payment_status !== "refunded") {
          await completeEvent("failed");
          throw new Error("Webhook financial write was not applied: legacy refund order reconciliation.");
        }
      }
      await completeEvent("processed");
      return response({ success: true, event: body.event, status: "processed", duplicate: true });
    }
    if (attempt.status !== "captured") return finish("ignored", { reason: "payment_not_captured" });
    await runFinancialBatch([
      claimedDB.prepare("UPDATE website_store_order_payments SET status='refunded',refund_status='processed',gateway_refund_id=?,refund_amount_minor=?,refund_failure_description='',updated_at=? WHERE project_id=? AND order_id=? AND status='captured' AND gateway_payment_id=?")
        .bind(entity.id, entity.amount, now, attempt.project_id, attempt.order_id, gatewayPaymentId),
      claimedDB.prepare("UPDATE website_store_orders SET payment_status='refunded',updated_at=? WHERE id=? AND project_id=? AND payment_status='paid' AND EXISTS (SELECT 1 FROM website_store_order_payments p WHERE p.project_id=? AND p.order_id=? AND p.gateway_payment_id=? AND p.gateway_refund_id=? AND p.refund_status='processed' AND p.status='refunded')")
        .bind(now, attempt.order_id, attempt.project_id, attempt.project_id, attempt.order_id, gatewayPaymentId, gatewayRefundId)
    ], ["legacy full refund payment update", "legacy full refund order update"]);
    await completeEvent("processed");
    return response({ success: true, event: body.event, status: "processed" });
  } catch (error) {
    if (String(error?.message || "").includes("claim is no longer owned")) {
      return response({ success: false, error: "Webhook claim was superseded. Provider may retry this event." }, 409);
    }
    if (String(error?.message || "").includes("financial write was not applied")) {
      return response({ success: false, error: "A financial update was not confirmed. Razorpay may retry this webhook." }, 409);
    }
    return response({ success: false, error: "Webhook could not be processed. Provider may retry this event." }, 500);
  }
}
