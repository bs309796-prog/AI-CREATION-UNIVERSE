import { rememberSessionOwnerKey, getSessionOwnerKey, stripOwnerKeysForPersistence, restoreSessionOwnerKey } from "./session-owner-key-vault.js";

export const CURRENT_WEBSITE_STORAGE_KEY = "acu-website-current-project";

function resolveStorage(storage) {
  return typeof storage === "function" ? storage() : storage;
}

function reportError(onError, error) {
  if (typeof onError !== "function") return;
  try { onError(error); } catch { /* Diagnostics must not break recovery. */ }
}

export function restoreCurrentWebsite(storage, normalizeWebsite, createFallback, onError) {
  try {
    const serialized = resolveStorage(storage)?.getItem(CURRENT_WEBSITE_STORAGE_KEY);
    if (serialized) {
      const storedProject = JSON.parse(serialized);
      // One-time compatibility bridge: recover a legacy key into memory before
      // normalizing. The next autosave writes a credential-free snapshot.
      if (storedProject && typeof storedProject === "object") {
        rememberSessionOwnerKey(storedProject.projectId, storedProject.ownerKey);
      }
      return restoreSessionOwnerKey(normalizeWebsite(storedProject));
    }
  } catch (error) {
    reportError(onError, error);
  }
  return createFallback();
}

export function persistCurrentWebsite(storage, website, onError) {
  try {
    const target = resolveStorage(storage);
    if (!target || typeof target.setItem !== "function") {
      throw new Error("Local storage is unavailable.");
    }
    if (website && typeof website === "object") {
      rememberSessionOwnerKey(website.projectId, website.ownerKey || getSessionOwnerKey(website.projectId));
    }
    const serialized = JSON.stringify(stripOwnerKeysForPersistence(website));
    if (typeof serialized !== "string") throw new TypeError("The current website could not be serialized.");
    target.setItem(CURRENT_WEBSITE_STORAGE_KEY, serialized);
    return true;
  } catch (error) {
    reportError(onError, error);
    return false;
  }
}

export function attachCurrentWebsiteFlush(target, getWebsite, storage, onError) {
  if (!target || typeof target.addEventListener !== "function" ||
      typeof target.removeEventListener !== "function" || typeof getWebsite !== "function") {
    return () => false;
  }
  const flush = () => persistCurrentWebsite(storage, getWebsite(), onError);
  target.addEventListener("pagehide", flush);
  return () => {
    target.removeEventListener("pagehide", flush);
    return flush();
  };
}


/**
 * Builds a bounded, recoverable local version history.
 * Corrupt entries and duplicate version numbers are excluded before allocating
 * the next version, so malformed tail records cannot poison future snapshots.
 */
export function appendLocalVersionSnapshot(history, project, savedAt = new Date().toISOString()) {
  const source = Array.isArray(history) ? history : [];
  const byVersion = new Map();
  for (const entry of source) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry) ||
        !Number.isSafeInteger(entry.version) || entry.version < 1 ||
        !entry.project || typeof entry.project !== "object" || Array.isArray(entry.project)) continue;
    byVersion.set(entry.version, entry);
  }
  const valid = [...byVersion.values()].sort((left, right) => left.version - right.version);
  const latestVersion = valid.reduce((maximum, entry) => Math.max(maximum, entry.version), 0);
  if (latestVersion >= Number.MAX_SAFE_INTEGER) {
    throw new RangeError("Local version history has reached its safe version limit.");
  }
  if (!project || typeof project !== "object" || Array.isArray(project)) {
    throw new TypeError("A valid project snapshot is required.");
  }
  rememberSessionOwnerKey(project.projectId, project.ownerKey || getSessionOwnerKey(project.projectId));
  const sanitizedHistory = valid.map(entry => ({ ...entry, project: stripOwnerKeysForPersistence(entry.project) }));
  const snapshot = { version: latestVersion + 1, savedAt, project: stripOwnerKeysForPersistence(project) };
  return {
    history: [...sanitizedHistory.slice(-4), snapshot],
    skippedCount: source.length - valid.length
  };
}
