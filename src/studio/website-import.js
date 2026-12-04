const IMAGE_TYPES = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif"
};

export function resolveArchivePath(baseFilePath, reference) {
  const raw = typeof reference === "string" ? reference.trim() : "";
  if (!raw || raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") ||
      /^(?:[a-z][a-z0-9+.-]*:|#)/i.test(raw) || /[\u0000-\u001f\u007f]/.test(raw)) return "";
  let decoded;
  try { decoded = decodeURIComponent(raw.split(/[?#]/, 1)[0]); } catch { return ""; }
  if (!decoded || decoded.startsWith("/") || decoded.includes("\\")) return "";
  const base = String(baseFilePath || "").split("/").slice(0, -1).filter(Boolean);
  for (const segment of decoded.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      if (!base.length) return "";
      base.pop();
      continue;
    }
    if (segment.includes(":") || /[\u0000-\u001f\u007f]/.test(segment)) return "";
    base.push(segment);
  }
  return base.length ? base.join("/") : "";
}

export function archiveImageMimeType(path) {
  const match = String(path || "").toLowerCase().match(/\.[a-z0-9]+$/);
  return match ? IMAGE_TYPES[match[0]] || "" : "";
}

export function archiveEntrySize(entry) {
  const size = entry?._data?.uncompressedSize;
  // Missing or malformed ZIP size metadata must fail closed. Returning Infinity
  // makes aggregate and per-entry import limits reject the archive.
  return typeof size === "number" && Number.isSafeInteger(size) && size >= 0
    ? size
    : Infinity;
}
