export const CURRENT_WEBSITE_STORAGE_KEY = "acu-website-current-project";

function resolveStorage(storage) {
  return typeof storage === "function" ? storage() : storage;
}

function reportError(onError, error) {
  if (typeof onError !== "function") return;
  try { onError(error); } catch { /* Diagnostics must not break recovery. */ }
}

/** Remove the private credential from any device-persistent project snapshot. */
export function stripOwnerKeyFromPersistedProject(project) {
  if (!project || typeof project !== "object" || Array.isArray(project)) return project;
  const { ownerKey: _privateOwnerKey, ...safeProject } = project;
  return safeProject;
}

/** Sanitize every project snapshot in a local history without changing other metadata. */
export function stripOwnerKeysFromLocalVersionHistory(history) {
  if (!Array.isArray(history)) return [];
  return history.map(entry => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry) ||
        !entry.project || typeof entry.project !== "object" || Array.isArray(entry.project)) return entry;
    return { ...entry, project: stripOwnerKeyFromPersistedProject(entry.project) };
  });
}

export function restoreCurrentWebsite(storage, normalizeWebsite, createFallback, onError, onLegacyOwnerKey) {
  try {
    const target = resolveStorage(storage);
    const serialized = target?.getItem(CURRENT_WEBSITE_STORAGE_KEY);
    if (serialized) {
      const parsed = JSON.parse(serialized);
      if (typeof parsed?.ownerKey === "string" && parsed.ownerKey && typeof onLegacyOwnerKey === "function") {
        onLegacyOwnerKey(parsed.projectId, parsed.ownerKey);
      }
      const safeProject = stripOwnerKeyFromPersistedProject(parsed);
      if (safeProject !== parsed) {
        const safeSerialized = JSON.stringify(safeProject);
        try {
          target.setItem(CURRENT_WEBSITE_STORAGE_KEY, safeSerialized);
        } catch (writeError) {
          // Free the old credential-bearing value before retrying the smaller safe snapshot.
          target.removeItem?.(CURRENT_WEBSITE_STORAGE_KEY);
          target.setItem(CURRENT_WEBSITE_STORAGE_KEY, safeSerialized);
          reportError(onError, writeError);
        }
      }
      return normalizeWebsite(safeProject);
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
    const serialized = JSON.stringify(stripOwnerKeyFromPersistedProject(website));
    if (typeof serialized !== "string") throw new TypeError("The current website could not be serialized.");
    target.setItem(CURRENT_WEBSITE_STORAGE_KEY, serialized);
    return true;
  } catch (error) {
    reportError(onError, error);
    return false;
  }
}

export function flushCurrentWebsiteBeforeSwitch(storage, website, onError) {
  return persistCurrentWebsite(storage, website, onError);
}

export function scheduleCurrentWebsiteAutosave(schedule, cancel, save, delay = 250) {
  if (typeof schedule !== "function" || typeof cancel !== "function" || typeof save !== "function") {
    return () => false;
  }
  const timeoutId = schedule(save, delay);
  return () => {
    cancel(timeoutId);
    return true;
  };
}

export function attachCurrentWebsiteFlush(target, getWebsite, storage, onError) {
  if (!target || typeof target.addEventListener !== "function" ||
      typeof target.removeEventListener !== "function" || typeof getWebsite !== "function") {
    return () => false;
  }
  const flush = () => persistCurrentWebsite(storage, getWebsite(), onError);
  target.addEventListener("pagehide", flush);
  target.addEventListener("beforeunload", flush);
  return () => {
    target.removeEventListener("pagehide", flush);
    target.removeEventListener("beforeunload", flush);
    return flush();
  };
}


/**
 * Builds a bounded, recoverable local version history.
 * Corrupt entries and duplicate version numbers are excluded before allocating
 * the next version, so malformed tail records cannot poison future snapshots.
 */
export function appendLocalVersionSnapshot(history, project, savedAt = new Date().toISOString()) {
  const source = stripOwnerKeysFromLocalVersionHistory(Array.isArray(history) ? history : []);
  const safeProject = stripOwnerKeyFromPersistedProject(project);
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
  if (!safeProject || typeof safeProject !== "object" || Array.isArray(safeProject)) {
    throw new TypeError("A valid project snapshot is required.");
  }
  const snapshot = { version: latestVersion + 1, savedAt, project: safeProject };
  return {
    history: [...valid.slice(-4), snapshot],
    skippedCount: source.length - valid.length
  };
}

export function isValidLocalWebsiteProject(project) {
  return Boolean(
    project &&
    typeof project === "object" &&
    !Array.isArray(project) &&
    Array.isArray(project.pages) &&
    project.pages.length > 0 &&
    project.pages.every(page =>
      page &&
      typeof page === "object" &&
      !Array.isArray(page) &&
      Array.isArray(page.sections) &&
      page.sections.every(section =>
        section && typeof section === "object" && !Array.isArray(section)
      )
    )
  );
}
