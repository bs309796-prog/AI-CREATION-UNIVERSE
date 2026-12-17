const PROMPT_HISTORY_KEY = "acu-ws-ai-prompt-history-v1";
const REUSABLE_PROMPTS_KEY = "acu-ws-ai-reusable-prompts-v1";
const VERSION_PREFIX = "acu-ws-ai-generation-versions-v1:";
const MAX_PROMPT_ITEMS = 20;
const MAX_GENERATION_VERSIONS = 8;
const MAX_VERSION_BYTES = 350000;
const MAX_VERSION_LIBRARY_BYTES = 1200000;

function readJson(storage, key, fallback) {
  try {
    const value = JSON.parse(storage?.getItem(key) || "null");
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(storage, key, value) {
  try {
    storage?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readPromptHistory(storage) {
  const entries = readJson(storage, PROMPT_HISTORY_KEY, []);
  return Array.isArray(entries) ? entries.filter(item =>
    item && typeof item.prompt === "string" && item.prompt.trim() &&
    typeof item.mode === "string" && typeof item.createdAt === "string"
  ).slice(0, MAX_PROMPT_ITEMS) : [];
}

export function recordPromptHistory(storage, prompt, mode, now = new Date().toISOString()) {
  const value = String(prompt || "").trim().slice(0, 5000);
  if (!value) return readPromptHistory(storage);
  const entries = readPromptHistory(storage).filter(item => !(item.prompt === value && item.mode === mode));
  const next = [{ id: now + ":" + mode, prompt: value, mode: String(mode || "website").slice(0, 30), createdAt: now }, ...entries].slice(0, MAX_PROMPT_ITEMS);
  writeJson(storage, PROMPT_HISTORY_KEY, next);
  return next;
}

export function readReusablePrompts(storage) {
  const entries = readJson(storage, REUSABLE_PROMPTS_KEY, []);
  return Array.isArray(entries) ? entries.filter(item =>
    item && typeof item.id === "string" && typeof item.name === "string" &&
    typeof item.prompt === "string" && item.prompt.trim()
  ).slice(0, MAX_PROMPT_ITEMS) : [];
}

export function saveReusablePrompt(storage, name, prompt, now = new Date().toISOString()) {
  const cleanName = String(name || "").trim().slice(0, 60);
  const cleanPrompt = String(prompt || "").trim().slice(0, 5000);
  if (!cleanName || !cleanPrompt) return { ok: false, entries: readReusablePrompts(storage) };
  const entries = readReusablePrompts(storage).filter(item => item.name.toLowerCase() !== cleanName.toLowerCase());
  const next = [{ id: now + ":" + cleanName.toLowerCase(), name: cleanName, prompt: cleanPrompt, createdAt: now }, ...entries].slice(0, MAX_PROMPT_ITEMS);
  return { ok: writeJson(storage, REUSABLE_PROMPTS_KEY, next), entries: next };
}

export function deleteReusablePrompt(storage, id) {
  const next = readReusablePrompts(storage).filter(item => item.id !== id);
  return { ok: writeJson(storage, REUSABLE_PROMPTS_KEY, next), entries: next };
}

function versionStorageKey(projectId) {
  return VERSION_PREFIX + String(projectId || "local").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
}

export function readGenerationVersions(storage, projectId) {
  const entries = readJson(storage, versionStorageKey(projectId), []);
  return Array.isArray(entries) ? entries.filter(item =>
    item && typeof item.id === "string" && item.website &&
    Array.isArray(item.website.pages) && typeof item.createdAt === "string"
  ).slice(0, MAX_GENERATION_VERSIONS) : [];
}

export function saveGenerationVersion(storage, website, prompt, mode, now = new Date().toISOString()) {
  if (!website || typeof website !== "object" || !Array.isArray(website.pages) || !website.pages.length) {
    return { ok: false, reason: "invalid_website", entries: [] };
  }
  const { ownerKey: _privateOwnerKey, ...privateSafeWebsite } = website;
  const serialized = JSON.stringify(privateSafeWebsite);
  if (serialized.length > MAX_VERSION_BYTES) {
    return { ok: false, reason: "version_too_large", entries: readGenerationVersions(storage, website.projectId) };
  }
  const key = versionStorageKey(website.projectId);
  const current = readGenerationVersions(storage, website.projectId);
  const next = [{
    id: now + ":" + String(mode || "website"),
    createdAt: now,
    mode: String(mode || "website").slice(0, 30),
    prompt: String(prompt || "").trim().slice(0, 5000),
    website: privateSafeWebsite
  }, ...current].slice(0, MAX_GENERATION_VERSIONS);
  while (next.length && JSON.stringify(next).length > MAX_VERSION_LIBRARY_BYTES) next.pop();
  const ok = writeJson(storage, key, next);
  return { ok, reason: ok ? "" : "storage_unavailable", entries: ok ? next : current };
}
