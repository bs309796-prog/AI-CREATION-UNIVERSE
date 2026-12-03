const KEY_ID_RE = /^rzp_(test|live)_[A-Za-z0-9]{8,40}$/;
const SECRET_RE = /^[A-Za-z0-9._~-]{20,128}$/;
const WEBHOOK_RE = /^[A-Za-z0-9._~-]{16,128}$/;

function decodeBase64(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9+/]{43}=$/.test(value)) return null;
  try {
    const binary = atob(value);
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    return bytes.length === 32 ? bytes : null;
  } catch { return null; }
}

async function encryptionKey(env) {
  const raw = decodeBase64(env?.PAYMENT_ENCRYPTION_KEY);
  if (!raw) throw new Error("PAYMENT_ENCRYPTION_KEY must be configured as a base64-encoded 32-byte secret.");
  return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

function encodeBase64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function validateRazorpayCredentials(input) {
  const keyId = typeof input?.keyId === "string" ? input.keyId.trim() : "";
  const keySecret = typeof input?.keySecret === "string" ? input.keySecret.trim() : "";
  const webhookSecret = typeof input?.webhookSecret === "string" ? input.webhookSecret.trim() : "";
  if (!KEY_ID_RE.test(keyId)) return { valid: false, error: "Enter a valid Razorpay test or live Key ID." };
  if (!SECRET_RE.test(keySecret)) return { valid: false, error: "Razorpay Key Secret must contain 20–128 supported characters." };
  if (!WEBHOOK_RE.test(webhookSecret)) return { valid: false, error: "Webhook Secret must contain 16–128 supported characters." };
  return { valid: true, keyId, keySecret, webhookSecret, mode: keyId.startsWith("rzp_test_") ? "test" : "live" };
}

export async function encryptPaymentSecret(value, env) {
  const key = await encryptionKey(env);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, new TextEncoder().encode(value));
  return "v1." + encodeBase64(iv) + "." + encodeBase64(new Uint8Array(encrypted));
}

export async function decryptPaymentSecret(value, env) {
  const parts = typeof value === "string" ? value.split(".") : [];
  if (parts.length !== 3 || parts[0] !== "v1") throw new Error("Unsupported encrypted payment credential format.");
  const key = await encryptionKey(env);
  const ivBinary = atob(parts[1]);
  const cipherBinary = atob(parts[2]);
  const iv = Uint8Array.from(ivBinary, char => char.charCodeAt(0));
  const cipher = Uint8Array.from(cipherBinary, char => char.charCodeAt(0));
  if (iv.length !== 12 || cipher.length < 17) throw new Error("Encrypted payment credential is invalid.");
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, cipher);
  return new TextDecoder("utf-8", { fatal: true }).decode(plain);
}
