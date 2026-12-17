import test from "node:test";
import assert from "node:assert/strict";
import { resolveGenerationBudget, sanitizeProviderUsage, buildGenerationCostTelemetry } from "../functions/api/_generation-cost-policy.js";

test("generation output budgets are bounded per mode and global configuration can only lower the ceiling", () => {
  assert.equal(resolveGenerationBudget("fullCode"), 8192);
  assert.equal(resolveGenerationBudget("qualityReview"), 4096);
  assert.equal(resolveGenerationBudget("legacy"), 2048);
  assert.equal(resolveGenerationBudget("fullCode", "2048"), 2048);
  assert.equal(resolveGenerationBudget("fullCode", "999999"), 8192);
  assert.equal(resolveGenerationBudget("fullCode", "-1"), 8192);
  assert.equal(resolveGenerationBudget("unknown-mode"), 2048);
});

test("provider usage metadata accepts only safe nonnegative integer token counts", () => {
  assert.deepEqual(sanitizeProviderUsage({ promptTokenCount: 12, candidatesTokenCount: 34, totalTokenCount: 46, cachedContentTokenCount: 4 }), {
    promptTokens: 12, outputTokens: 34, totalTokens: 46
  });
  assert.deepEqual(sanitizeProviderUsage({ promptTokenCount: -1, candidatesTokenCount: "10", totalTokenCount: 1.5 }), {
    promptTokens: null, outputTokens: null, totalTokens: null
  });
});

test("cost telemetry contains provider, model, mode and token counts but no prompt or secret fields", () => {
  const event = buildGenerationCostTelemetry({
    provider: "gemini", model: "gemini-test", mode: "fullCode",
    usage: { promptTokens: 10, outputTokens: 20, totalTokens: 30 }, success: true
  });
  assert.deepEqual(event, {
    event: "website_ai_generation", provider: "gemini", model: "gemini-test",
    mode: "fullCode", promptTokens: 10, outputTokens: 20, totalTokens: 30, success: true
  });
  assert.equal("prompt" in event, false);
  assert.equal("apiKey" in event, false);
  assert.equal("userId" in event, false);
});
