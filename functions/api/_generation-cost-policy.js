const MODE_TOKEN_BUDGETS = Object.freeze({
  legacy: 2048,
  qualityReview: 4096,
  fullWebsite: 8192,
  reviseWebsite: 8192,
  fullCode: 8192
});
const HARD_MAX_OUTPUT_TOKENS = 16384;

export function resolveGenerationBudget(mode, configuredMaximum) {
  const key = Object.prototype.hasOwnProperty.call(MODE_TOKEN_BUDGETS, mode) ? mode : "legacy";
  const baseline = MODE_TOKEN_BUDGETS[key];
  const configured = Number(configuredMaximum);
  const ceiling = Number.isSafeInteger(configured) && configured > 0
    ? Math.min(configured, HARD_MAX_OUTPUT_TOKENS)
    : HARD_MAX_OUTPUT_TOKENS;
  return Math.max(256, Math.min(baseline, ceiling));
}

export function sanitizeProviderUsage(metadata) {
  const readCount = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
  return {
    promptTokens: readCount(metadata?.promptTokenCount),
    outputTokens: readCount(metadata?.candidatesTokenCount),
    totalTokens: readCount(metadata?.totalTokenCount)
  };
}

export function buildGenerationCostTelemetry({ provider, model, mode, usage, success }) {
  return {
    event: "website_ai_generation",
    provider: String(provider || "unknown").slice(0, 32),
    model: String(model || "unknown").slice(0, 100),
    mode: String(mode || "legacy").slice(0, 32),
    promptTokens: usage?.promptTokens ?? null,
    outputTokens: usage?.outputTokens ?? null,
    totalTokens: usage?.totalTokens ?? null,
    success: success === true
  };
}
