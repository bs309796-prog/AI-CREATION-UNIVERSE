export function persistWebsiteSnapshot(storage, key, snapshot) {
  if (!storage || typeof storage.setItem !== "function" || typeof key !== "string" || !key) {
    return { ok: false, reason: "unavailable", error: new Error("Storage is unavailable.") };
  }
  try {
    const serialized = JSON.stringify(snapshot);
    storage.setItem(key, serialized);
    return { ok: true, reason: "", error: null };
  } catch (error) {
    return {
      ok: false,
      reason: error?.name === "QuotaExceededError" || error?.name === "NS_ERROR_DOM_QUOTA_REACHED"
        ? "quota"
        : "unavailable",
      error
    };
  }
}

export function parseWebsiteHistory(raw) {
  if (raw == null || raw === "") return { entries: [], invalidCount: 0, error: null };
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    return { entries: [], invalidCount: 0, error };
  }
  if (!Array.isArray(parsed)) {
    return { entries: [], invalidCount: 0, error: new Error("Website history must be an array.") };
  }
  const entries = [];
  let invalidCount = 0;
  for (const entry of parsed) {
    const valid = entry && typeof entry === "object" && !Array.isArray(entry) &&
      Number.isSafeInteger(entry.version) && entry.version > 0 &&
      typeof entry.savedAt === "string" && Number.isFinite(Date.parse(entry.savedAt)) &&
      entry.project && typeof entry.project === "object" && !Array.isArray(entry.project);
    if (valid) entries.push(entry);
    else invalidCount += 1;
  }
  return { entries: entries.slice(-5), invalidCount, error: null };
}
