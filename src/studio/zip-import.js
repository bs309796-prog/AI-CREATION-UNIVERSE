export const WEBSITE_ZIP_IMPORT_LIMITS = Object.freeze({
  archiveBytes: 10 * 1024 * 1024,
  entries: 100,
  fileBytes: 5 * 1024 * 1024,
  totalUncompressedBytes: 10 * 1024 * 1024,
  embeddedAssetDataUrlChars: 900000,
  htmlBytes: 100000,
  cssBytes: 100000
});

const ALLOWED_EXTENSIONS = new Set([
  ".html", ".htm", ".css",
  ".png", ".jpg", ".jpeg", ".gif", ".webp",
  ".woff", ".woff2", ".ttf", ".otf"
]);

function extensionOf(path) {
  const name = path.split("/").pop() || "";
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot).toLowerCase() : "";
}

function isMacMetadata(path) {
  return path.split("/").some(part => part === "__MACOSX" || part === ".DS_Store" || part === "Thumbs.db");
}

export function normalizeWebsiteZipPath(value) {
  if (typeof value !== "string" || !value || value.length > 512 ||
      value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value) ||
      value.startsWith("/") || /^[a-z]:/i.test(value) || value.startsWith("//")) {
    throw new TypeError("The ZIP contains an unsafe or invalid file path.");
  }
  const raw = value.replace(/\/$/, "");
  const segments = raw.split("/");
  if (!raw || segments.some(segment => {
    let decoded = segment;
    try { decoded = decodeURIComponent(segment); } catch { return true; }
    return !segment || decoded === "." || decoded === ".." ||
      decoded.includes("/") || decoded.includes("\\") ||
      /[\u0000-\u001f\u007f]/.test(decoded);
  })) {
    throw new TypeError("The ZIP contains a path traversal or invalid file name.");
  }
  return segments.join("/");
}

export function resolveWebsiteZipReference(fromPath, reference) {
  const raw = String(reference || "").trim();
  if (!raw || /^(?:https?:|data:|blob:|mailto:|tel:|#|\/\/)/i.test(raw)) return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith("/")) return "";
  const withoutQuery = raw.split(/[?#]/, 1)[0];
  let decoded;
  try { decoded = decodeURIComponent(withoutQuery); } catch { return ""; }
  if (decoded.includes("\\") || /[\u0000-\u001f\u007f]/.test(decoded)) return "";
  const base = String(fromPath || "").split("/").slice(0, -1);
  for (const segment of decoded.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      if (!base.length) return "";
      base.pop();
    } else {
      base.push(segment);
    }
  }
  return base.join("/");
}

export function validateWebsiteZipEntries(entries, options = {}) {
  const limits = { ...WEBSITE_ZIP_IMPORT_LIMITS, ...options };
  if (!Array.isArray(entries)) throw new TypeError("The ZIP archive file list is invalid.");
  const files = [];
  const seen = new Set();
  let totalBytes = 0;
  let entryCount = 0;
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") throw new TypeError("The ZIP contains an invalid entry.");
    const rawName = String(entry.unsafeOriginalName || entry.name || "");
    const path = normalizeWebsiteZipPath(rawName);
    if (isMacMetadata(path)) continue;
    entryCount += 1;
    if (entryCount > limits.entries) throw new TypeError("The ZIP contains more than 100 entries.");
    if (entry.dir || String(entry.name || "").endsWith("/")) continue;
    const permissions = typeof entry.unixPermissions === "number"
      ? entry.unixPermissions
      : typeof entry.unixPermissions === "string" && /^[0-7]{1,8}$/.test(entry.unixPermissions)
        ? Number.parseInt(entry.unixPermissions, 8)
        : 0;
    if ((permissions & 0o170000) === 0o120000) {
      throw new TypeError("The ZIP contains a symbolic link, which cannot be imported.");
    }
    const key = path.toLocaleLowerCase("en-US");
    if (seen.has(key)) throw new TypeError("The ZIP contains duplicate file names that differ only by letter case.");
    seen.add(key);
    const extension = extensionOf(path);
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      throw new TypeError(`Unsupported file type in ZIP: ${extension || "unknown"}. Only HTML, CSS, raster images and web fonts are accepted.`);
    }
    const size = Number(entry.uncompressedSize ?? entry._data?.uncompressedSize);
    if (!Number.isSafeInteger(size) || size < 0) {
      throw new TypeError("The ZIP contains an entry with missing or invalid size metadata.");
    }
    if (size > limits.fileBytes) throw new TypeError(`ZIP file exceeds the per-file limit: ${path}`);
    totalBytes += size;
    if (totalBytes > limits.totalUncompressedBytes) {
      throw new TypeError("The uncompressed ZIP contents exceed the 10 MB safety limit.");
    }
    files.push({ path, size, extension });
  }
  const htmlFiles = files.filter(file => file.extension === ".html" || file.extension === ".htm");
  if (htmlFiles.length !== 1) {
    throw new TypeError(htmlFiles.length
      ? "This import currently supports one entry HTML file per ZIP. Import separate pages individually."
      : "The ZIP must contain one HTML entry file.");
  }
  return {
    files,
    htmlPath: htmlFiles[0].path,
    totalUncompressedBytes: totalBytes
  };
}
