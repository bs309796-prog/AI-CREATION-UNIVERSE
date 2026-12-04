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
