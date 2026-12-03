function toHex(bytes) {
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

function equalHex(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length || !/^[a-f0-9]+$/i.test(left) || !/^[a-f0-9]+$/i.test(right)) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index++) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}

async function hmacSha256(secret, message) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
}

export async function verifyRazorpayPaymentSignature({ orderId, paymentId, signature, keySecret }) {
  if (![orderId, paymentId, signature, keySecret].every(value => typeof value === "string" && value.length > 0)) return false;
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
  return equalHex(await hmacSha256(keySecret, orderId + "|" + paymentId), signature.toLowerCase());
}

export async function verifyRazorpayWebhookSignature({ rawBody, signature, webhookSecret }) {
  if (typeof rawBody !== "string" || typeof signature !== "string" || typeof webhookSecret !== "string" || !rawBody || !webhookSecret || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  return equalHex(await hmacSha256(webhookSecret, rawBody), signature.toLowerCase());
}

export async function createRazorpayOrder({ keyId, keySecret, amountMinor, currency, receipt, notes = {} }, fetchImpl = fetch) {
  if (!/^rzp_(test|live)_[A-Za-z0-9]{8,40}$/.test(keyId || "") || typeof keySecret !== "string" || keySecret.length < 20) throw new Error("Razorpay credentials are invalid.");
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 100 || amountMinor > 1000000000) throw new Error("Payment amount is outside the supported range.");
  if (!/^[A-Z]{3}$/.test(currency || "") || !/^[A-Za-z0-9_-]{8,40}$/.test(receipt || "")) throw new Error("Payment currency or receipt is invalid.");
  const auth = btoa(keyId + ":" + keySecret);
  let response;
  try {
    response = await fetchImpl("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: "Basic " + auth, "Content-Type": "application/json" },
      body: JSON.stringify({ amount: amountMinor, currency, receipt, notes }),
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    throw new Error("Razorpay could not be reached. Please retry the payment.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || typeof data.id !== "string" || !/^order_[A-Za-z0-9]+$/.test(data.id) || data.amount !== amountMinor || data.currency !== currency || data.status !== "created") {
    throw new Error("Razorpay did not create a valid payment order.");
  }
  return { id: data.id, amount: data.amount, currency: data.currency, status: data.status };
}


export async function fetchRazorpayPayment({ keyId, keySecret, paymentId, expectedOrderId, expectedAmountMinor, expectedCurrency }, fetchImpl = fetch) {
  if (!/^rzp_(test|live)_[A-Za-z0-9]{8,40}$/.test(keyId || "") || typeof keySecret !== "string" || keySecret.length < 20) throw new Error("Razorpay credentials are invalid.");
  if (!/^pay_[A-Za-z0-9]+$/.test(paymentId || "") || !/^order_[A-Za-z0-9]+$/.test(expectedOrderId || "")) throw new Error("Razorpay payment or order ID is invalid.");
  if (!Number.isSafeInteger(expectedAmountMinor) || expectedAmountMinor < 100 || !/^[A-Z]{3}$/.test(expectedCurrency || "")) throw new Error("Expected payment amount or currency is invalid.");
  const auth = btoa(keyId + ":" + keySecret);
  let response;
  try {
    response = await fetchImpl("https://api.razorpay.com/v1/payments/" + encodeURIComponent(paymentId), {
      method: "GET",
      headers: { Authorization: "Basic " + auth },
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    throw new Error("Razorpay payment status could not be reached. Please retry verification.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || data.id !== paymentId || data.order_id !== expectedOrderId || data.amount !== expectedAmountMinor || data.currency !== expectedCurrency || !["created", "authorized", "captured", "refunded", "failed"].includes(data.status)) {
    throw new Error("Razorpay payment details do not match this order.");
  }
  return { id: data.id, orderId: data.order_id, amount: data.amount, currency: data.currency, status: data.status, captured: data.captured === true };
}


export async function createRazorpayRefund({ keyId, keySecret, paymentId, amountMinor, currency, notes = {} }, fetchImpl = fetch) {
  if (!/^rzp_(test|live)_[A-Za-z0-9]{8,40}$/.test(keyId || "") || typeof keySecret !== "string" || keySecret.length < 20) throw new Error("Razorpay credentials are invalid.");
  if (!/^pay_[A-Za-z0-9]+$/.test(paymentId || "") || !Number.isSafeInteger(amountMinor) || amountMinor < 100 || !/^[A-Z]{3}$/.test(currency || "")) throw new Error("Refund payment, amount or currency is invalid.");
  const auth = btoa(keyId + ":" + keySecret);
  let response;
  try {
    response = await fetchImpl("https://api.razorpay.com/v1/payments/" + encodeURIComponent(paymentId) + "/refund", {
      method: "POST",
      headers: { Authorization: "Basic " + auth, "Content-Type": "application/json" },
      body: JSON.stringify({ amount: amountMinor, notes }),
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    const error = new Error("Razorpay refund status is unknown. Check the merchant dashboard before retrying.");
    error.uncertain = true;
    throw error;
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error("Razorpay refund request was rejected.");
    if (response.status >= 500) error.uncertain = true;
    throw error;
  }
  if (!data || !/^rfnd_[A-Za-z0-9]+$/.test(data.id || "") || data.payment_id !== paymentId || data.amount !== amountMinor || data.currency !== currency || !["created", "pending", "processed", "failed"].includes(data.status)) {
    const error = new Error("Razorpay response did not safely identify the refund.");
    error.uncertain = true;
    throw error;
  }
  return { id: data.id, paymentId: data.payment_id, amount: data.amount, currency: data.currency, status: data.status };
}
