import test from "node:test";
import assert from "node:assert/strict";
import { decryptPaymentSecret, encryptPaymentSecret, validateRazorpayCredentials } from "../functions/api/_store-payment-vault.js";

const KEY = { PAYMENT_ENCRYPTION_KEY: "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=" };

test("Razorpay credential validation accepts test/live key IDs and bounded secrets", () => {
  assert.equal(validateRazorpayCredentials({ keyId: "rzp_test_abcdefgh1234", keySecret: "12345678901234567890", webhookSecret: "webhook-secret-123456" }).valid, true);
  assert.equal(validateRazorpayCredentials({ keyId: "rzp_live_abcdefgh1234", keySecret: "12345678901234567890", webhookSecret: "webhook-secret-123456" }).mode, "live");
});

test("Razorpay credential validation rejects malformed IDs and short secrets", () => {
  assert.equal(validateRazorpayCredentials({ keyId: "rzp_live_bad", keySecret: "short", webhookSecret: "short" }).valid, false);
});

test("payment secrets encrypt with randomized AES-GCM IVs and decrypt only with the correct vault key", async () => {
  const first = await encryptPaymentSecret("merchant-secret-value-123456", KEY);
  const second = await encryptPaymentSecret("merchant-secret-value-123456", KEY);
  assert.notEqual(first, second);
  assert.match(first, /^v1\./);
  assert.equal(await decryptPaymentSecret(first, KEY), "merchant-secret-value-123456");
  await assert.rejects(() => decryptPaymentSecret(first, { PAYMENT_ENCRYPTION_KEY: "MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA=" }));
});

test("payment vault refuses missing or malformed platform encryption keys", async () => {
  await assert.rejects(() => encryptPaymentSecret("secret", {}));
  await assert.rejects(() => encryptPaymentSecret("secret", { PAYMENT_ENCRYPTION_KEY: "not-base64" }));
});
