export const AI_PROVIDER_CONTRACT_VERSION = 1;
export const SUPPORTED_AI_PROVIDERS = Object.freeze(["gemini"]);
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const MAX_AI_OUTPUT_TOKENS = 16384;

export function resolveAIProviderConfig(env = {}) {
  const requestedProvider = typeof env.WEBSITE_AI_PROVIDER === "string"
    ? env.WEBSITE_AI_PROVIDER.trim().toLowerCase().slice(0, 32)
    : "";
  const provider = requestedProvider || "gemini";

  if (!SUPPORTED_AI_PROVIDERS.includes(provider)) {
    return {
      provider,
      supported: false,
      configured: false,
      model: null,
      apiKey: null
    };
  }

  const apiKey = typeof env.GEMINI_API_KEY === "string" ? env.GEMINI_API_KEY.trim() : "";
  const requestedModel = typeof env.GEMINI_MODEL === "string"
    ? env.GEMINI_MODEL.trim().slice(0, 100)
    : "";
  return {
    provider,
    supported: true,
    configured: Boolean(apiKey),
    model: requestedModel || DEFAULT_GEMINI_MODEL,
    apiKey: apiKey || null
  };
}

export function createAIProviderRequest({ prompt, model, maxOutputTokens, signal }) {
  if (typeof prompt !== "string" || !prompt.trim()) {
    throw new Error("AI provider request requires a non-empty prompt.");
  }
  if (typeof model !== "string" || !model.trim() || model.length > 100) {
    throw new Error("AI provider request requires a valid model identifier.");
  }
  if (!Number.isInteger(maxOutputTokens) || maxOutputTokens < 1 || maxOutputTokens > MAX_AI_OUTPUT_TOKENS) {
    throw new Error("AI provider output token limit is outside the supported range.");
  }

  return Object.freeze({
    contractVersion: AI_PROVIDER_CONTRACT_VERSION,
    prompt,
    model,
    responseFormat: "json",
    maxOutputTokens,
    signal: signal || null
  });
}
