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
    if (serialized) return normalizeWebsite(JSON.parse(serialized));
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
    const serialized = JSON.stringify(website);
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
