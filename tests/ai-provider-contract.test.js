import test from "node:test";
import assert from "node:assert/strict";
import {
  AI_PROVIDER_CONTRACT_VERSION,
  DEFAULT_GEMINI_MODEL,
  MAX_AI_OUTPUT_TOKENS,
  SUPPORTED_AI_PROVIDERS,
  createAIProviderRequest,
  resolveAIProviderConfig
} from "../functions/api/_ai-provider-contract.js";

test("provider-neutral config defaults to the single supported Gemini adapter", () => {
  const config = resolveAIProviderConfig({ GEMINI_API_KEY: "test-only-key" });
  assert.deepEqual(SUPPORTED_AI_PROVIDERS, ["gemini"]);
  assert.equal(config.provider, "gemini");
  assert.equal(config.supported, true);
  assert.equal(config.configured, true);
  assert.equal(config.model, DEFAULT_GEMINI_MODEL);
  assert.equal(config.apiKey, "test-only-key");
});

test("provider-neutral config reports a missing key without inventing credentials", () => {
  const config = resolveAIProviderConfig({});
  assert.equal(config.provider, "gemini");
  assert.equal(config.supported, true);
  assert.equal(config.configured, false);
  assert.equal(config.apiKey, null);
});

test("unsupported providers fail closed and never inherit the Gemini key", () => {
  const config = resolveAIProviderConfig({
    WEBSITE_AI_PROVIDER: "unknown-provider",
    GEMINI_API_KEY: "test-only-key"
  });
  assert.equal(config.provider, "unknown-provider");
  assert.equal(config.supported, false);
  assert.equal(config.configured, false);
  assert.equal(config.apiKey, null);
});

test("provider request contract freezes JSON prompt, model, token budget and abort signal", () => {
  const controller = new AbortController();
  const request = createAIProviderRequest({
    prompt: "Create a small site",
    model: "gemini-test",
    maxOutputTokens: 2048,
    signal: controller.signal
  });
  assert.equal(request.contractVersion, AI_PROVIDER_CONTRACT_VERSION);
  assert.equal(request.prompt, "Create a small site");
  assert.equal(request.model, "gemini-test");
  assert.equal(request.responseFormat, "json");
  assert.equal(request.maxOutputTokens, 2048);
  assert.equal(request.signal, controller.signal);
  assert.equal(Object.hasOwn(request, "apiKey"), false, "provider credentials must stay outside the provider-neutral request payload");
  assert.equal(Object.isFrozen(request), true);
});

test("provider request contract rejects invalid prompts models and token budgets", () => {
  assert.throws(() => createAIProviderRequest({
    prompt: " ", model: "gemini-test", maxOutputTokens: 10
  }), /non-empty prompt/i);
  assert.throws(() => createAIProviderRequest({
    prompt: "Create a site", model: "", maxOutputTokens: 10
  }), /valid model identifier/i);
  assert.throws(() => createAIProviderRequest({
    prompt: "Create a site", model: "gemini-test", maxOutputTokens: MAX_AI_OUTPUT_TOKENS + 1
  }), /token limit/i);
});
