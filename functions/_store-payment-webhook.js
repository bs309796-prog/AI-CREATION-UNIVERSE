const SIGNATURE_PATTERN = /^t=(\d+),v1=([a-f0-9]{64})$/i;

function toHex(bytes) {
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(left, right) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}

export async function verifyPaymentWebhookSignature({
  rawBody,
  signatureHeader,
  secret,
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = 300,
  cryptoProvider = globalThis.crypto
} = {}) {
  if (typeof rawBody !== "string" || !rawBody || typeof signatureHeader !== "string" ||
      typeof secret !== "string" || secret.length < 32 || !cryptoProvider?.subtle ||
      !Number.isSafeInteger(nowSeconds) || !Number.isSafeInteger(toleranceSeconds) ||
      toleranceSeconds < 1 || toleranceSeconds > 900) return false;
  const match = SIGNATURE_PATTERN.exec(signatureHeader.trim());
  if (!match) return false;
  const timestamp = Number(match[1]);
  if (!Number.isSafeInteger(timestamp) || Math.abs(nowSeconds - timestamp) > toleranceSeconds) return false;
  try {
    const key = await cryptoProvider.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const signed = await cryptoProvider.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(timestamp + "." + rawBody)
    );
    return constantTimeEqual(toHex(signed), match[2].toLowerCase());
  } catch {
    return false;
  }
}

export async function preparePaymentWebhookEventInsert(db, {
  projectId,
  provider,
  eventId,
  eventType,
  rawBody,
  receivedAt = new Date().toISOString(),
  cryptoProvider = globalThis.crypto
} = {}) {
  if (!db?.prepare || !cryptoProvider?.subtle || !cryptoProvider?.randomUUID ||
      typeof projectId !== "string" || !/^[A-Za-z0-9_-]{8,80}$/.test(projectId) ||
      typeof provider !== "string" || !/^[a-z0-9_-]{1,60}$/.test(provider) ||
      typeof eventId !== "string" || !eventId.trim() || eventId.length > 200 || /[\u0000-\u001f\u007f]/.test(eventId) ||
      typeof eventType !== "string" || !/^[a-z0-9_.-]{1,120}$/i.test(eventType) ||
      typeof rawBody !== "string" || !rawBody || rawBody.length > 1000000 ||
      typeof receivedAt !== "string" || !Number.isFinite(Date.parse(receivedAt))) {
    throw new TypeError("Invalid payment webhook event fixture.");
  }
  const digest = await cryptoProvider.subtle.digest("SHA-256", new TextEncoder().encode(rawBody));
  return db.prepare(
    "INSERT INTO website_store_payment_webhook_events (id,project_id,provider,event_id,event_type,payload_sha256,received_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(provider,event_id) DO NOTHING"
  ).bind(cryptoProvider.randomUUID(), projectId, provider, eventId, eventType, toHex(digest), receivedAt);
}
