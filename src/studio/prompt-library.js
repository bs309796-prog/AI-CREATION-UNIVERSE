export const PROMPT_LIBRARY_STORAGE_KEY = "acu.websiteStudio.promptLibrary.v1";
export const PROMPT_HISTORY_RETENTION_OPTIONS = [7, 30, 90];
export const MAX_PROMPT_HISTORY_ENTRIES = 20;
export const MAX_REUSABLE_PROMPTS = 20;
export const MAX_PROMPT_TEXT_LENGTH = 5000;

const cleanText = (value, maxLength) =>
  typeof value === "string" ? value.trim().slice(0, maxLength) : "";

export function createEmptyPromptLibrary() {
  return {
    version: 1,
    historyEnabled: false,
    retentionDays: 30,
    history: [],
    reusablePrompts: []
  };
}

export function normalizePromptLibrary(input, now = Date.now()) {
  if (!input || typeof input !== "object" || Array.isArray(input) || input.version !== 1) {
    return createEmptyPromptLibrary();
  }
  const retentionDays = PROMPT_HISTORY_RETENTION_OPTIONS.includes(Number(input.retentionDays))
    ? Number(input.retentionDays) : 30;
  const cutoff = now - retentionDays * 24 * 60 * 60 * 1000;
  const history = (Array.isArray(input.history) ? input.history : [])
    .filter(item => item && typeof item === "object" &&
      typeof item.id === "string" && typeof item.createdAt === "number" &&
      Number.isFinite(item.createdAt) && item.createdAt >= cutoff && item.createdAt <= now + 24 * 60 * 60 * 1000)
    .map(item => ({
      id: item.id.slice(0, 80),
      text: cleanText(item.text, MAX_PROMPT_TEXT_LENGTH),
      mode: ["website", "revision", "selection", "code", "quality"].includes(item.mode) ? item.mode : "website",
      createdAt: item.createdAt
    }))
    .filter(item => item.text)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, MAX_PROMPT_HISTORY_ENTRIES);
  const reusablePrompts = (Array.isArray(input.reusablePrompts) ? input.reusablePrompts : [])
    .filter(item => item && typeof item === "object" && typeof item.id === "string")
    .map(item => ({
      id: item.id.slice(0, 80),
      name: cleanText(item.name, 60),
      text: cleanText(item.text, MAX_PROMPT_TEXT_LENGTH),
      createdAt: Number.isFinite(item.createdAt) ? item.createdAt : now,
      updatedAt: Number.isFinite(item.updatedAt) ? item.updatedAt : now
    }))
    .filter(item => item.name && item.text)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_REUSABLE_PROMPTS);
  return {
    version: 1,
    historyEnabled: input.historyEnabled === true,
    retentionDays,
    history: input.historyEnabled === true ? history : [],
    reusablePrompts
  };
}

export function recordPromptHistoryEntry(input, { id, text, mode = "website", now = Date.now() } = {}) {
  const library = normalizePromptLibrary(input, now);
  const promptText = cleanText(text, MAX_PROMPT_TEXT_LENGTH);
  if (!library.historyEnabled || !promptText || typeof id !== "string" || !id) return library;
  const entry = {
    id: id.slice(0, 80),
    text: promptText,
    mode: ["website", "revision", "selection", "code", "quality"].includes(mode) ? mode : "website",
    createdAt: now
  };
  const history = [
    entry,
    ...library.history.filter(item => !(item.text === promptText && item.mode === entry.mode))
  ].slice(0, MAX_PROMPT_HISTORY_ENTRIES);
  return normalizePromptLibrary({ ...library, history }, now);
}

export function setPromptHistoryEnabled(input, enabled, now = Date.now()) {
  const library = normalizePromptLibrary(input, now);
  return { ...library, historyEnabled: enabled === true, history: enabled === true ? library.history : [] };
}

export function setPromptHistoryRetention(input, days, now = Date.now()) {
  const library = normalizePromptLibrary(input, now);
  const retentionDays = PROMPT_HISTORY_RETENTION_OPTIONS.includes(Number(days)) ? Number(days) : 30;
  return normalizePromptLibrary({ ...library, retentionDays }, now);
}

export function clearPromptHistory(input, now = Date.now()) {
  const library = normalizePromptLibrary(input, now);
  return { ...library, history: [] };
}

export function saveReusablePrompt(input, { id, name, text, now = Date.now() } = {}) {
  const library = normalizePromptLibrary(input, now);
  const cleanName = cleanText(name, 60);
  const cleanPrompt = cleanText(text, MAX_PROMPT_TEXT_LENGTH);
  if (!cleanName || !cleanPrompt || typeof id !== "string" || !id) return library;
  const existing = library.reusablePrompts.find(item => item.id === id);
  if (!existing && library.reusablePrompts.length >= MAX_REUSABLE_PROMPTS) return library;
  const item = {
    id: id.slice(0, 80),
    name: cleanName,
    text: cleanPrompt,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now
  };
  return normalizePromptLibrary({
    ...library,
    reusablePrompts: [item, ...library.reusablePrompts.filter(entry => entry.id !== item.id)]
  }, now);
}

export function removeReusablePrompt(input, id, now = Date.now()) {
  const library = normalizePromptLibrary(input, now);
  return { ...library, reusablePrompts: library.reusablePrompts.filter(item => item.id !== id) };
}
