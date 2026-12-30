import { disableImportedFormSubmission } from "./html-import.js";
import { normalizeCssReferenceTokens } from "./css-reference-normalization.js";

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
  // Encoded path separators can disguise traversal boundaries; reject them before decoding.
  if (/%(?:2f|5c)/i.test(withoutQuery)) return "";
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
  let mediaRightsManifest = null;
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
    // Accept only the exact root-level Website Studio attribution manifest as metadata.
    const isMediaRightsManifest = path === "MEDIA-RIGHTS.txt" ||
      (options.allowNestedMediaRightsManifest === true && path.split("/").length === 2 && path.split("/")[1] === "MEDIA-RIGHTS.txt");
    if (!ALLOWED_EXTENSIONS.has(extension) && !isMediaRightsManifest) {
      throw new TypeError(`Unsupported file type in ZIP: ${extension || "unknown"}. Only HTML, CSS, raster images, web fonts and the Website Studio media-rights manifest are accepted.`);
    }
    const size = Number(entry.uncompressedSize ?? entry._data?.uncompressedSize);
    if (!Number.isSafeInteger(size) || size < 0) {
      throw new TypeError("The ZIP contains an entry with missing or invalid size metadata.");
    }
    if (size > limits.fileBytes) throw new TypeError(`ZIP file exceeds the per-file limit: ${path}`);
    if (isMediaRightsManifest && size > 100000) throw new TypeError("The media-rights manifest exceeds the 100 KB metadata limit.");
    totalBytes += size;
    if (totalBytes > limits.totalUncompressedBytes) {
      throw new TypeError("The uncompressed ZIP contents exceed the 10 MB safety limit.");
    }
    // A folder may contain a root-level or one selected-root nested manifest,
    // but never more than one. Silently choosing one would discard rights records.
    if (isMediaRightsManifest) {
      if (mediaRightsManifest) throw new TypeError("The import contains more than one media-rights manifest.");
      mediaRightsManifest = { path: "MEDIA-RIGHTS.txt", size, extension };
    } else {
      files.push({ path, size, extension });
    }
  }
  const htmlFiles = files.filter(file => file.extension === ".html" || file.extension === ".htm");
  if (htmlFiles.length !== 1 && options.allowMultipleHtmlEntries !== true) {
    throw new TypeError(htmlFiles.length
      ? "This import currently supports one entry HTML file per ZIP. Import separate pages individually."
      : "The ZIP must contain one HTML entry file.");
  }
  return {
    files,
    mediaRightsManifest,
    htmlPaths: htmlFiles.map(file => file.path),
    htmlPath: htmlFiles.find(file => file.path.toLowerCase() === "index.html")?.path || htmlFiles[0]?.path || "",
    totalUncompressedBytes: totalBytes
  };
}


const MIME_BY_EXTENSION = Object.freeze({
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf"
});


function calculateCrc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function bytesToBase64(bytes) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  if (typeof btoa !== "function") throw new Error("This browser cannot safely encode imported website assets.");
  return btoa(binary);
}

export async function prepareWebsiteZipImport(file, {
  JSZip,
  DOMParserCtor,
  safeLinkTarget = value => value,
  safeImageSource = value => value
} = {}) {
  if (!file || !Number.isFinite(file.size) || file.size <= 0) {
    throw new TypeError("Choose a non-empty website ZIP file.");
  }
  if (file.size > WEBSITE_ZIP_IMPORT_LIMITS.archiveBytes) {
    throw new TypeError("The compressed ZIP archive must be 10 MB or smaller.");
  }
  if (!JSZip || typeof JSZip.loadAsync !== "function") {
    throw new TypeError("ZIP import is unavailable because the archive reader could not be loaded.");
  }
  if (typeof DOMParserCtor !== "function") {
    throw new TypeError("This browser does not support secure website ZIP import.");
  }

  let archive;
  try {
    archive = await JSZip.loadAsync(file, { checkCRC32: false, createFolders: false });
  } catch {
    throw new TypeError("The ZIP file is invalid, encrypted, corrupted, or uses an unsupported compression method.");
  }
  const entries = Object.entries(archive.files || {});
  const validated = validateWebsiteZipEntries(entries.map(([name, entry]) => ({
    name,
    unsafeOriginalName: entry.unsafeOriginalName,
    dir: entry.dir,
    unixPermissions: entry.unixPermissions,
    uncompressedSize: entry._data?.uncompressedSize
  })), { allowMultipleHtmlEntries: true });
  const validatedEntries = [...validated.files, ...(validated.mediaRightsManifest ? [validated.mediaRightsManifest] : [])];
  const entryMap = new Map(validatedEntries.map(item => [item.path, archive.files[item.path]]));
  const decoder = new TextDecoder("utf-8", { fatal: false });
  const verifiedBytes = new Map();
  let actualTotalBytes = 0;
  const readEntryBounded = async (entry, expectedSize, path) => {
    // JSZip's async() buffers the complete decompressed entry before returning.
    // Prefer its worker stream so forged size metadata cannot bypass live limits.
    if (typeof entry.internalStream !== "function") {
      const bytes = await entry.async("uint8array");
      if (!(bytes instanceof Uint8Array) || bytes.byteLength !== expectedSize ||
          bytes.byteLength > WEBSITE_ZIP_IMPORT_LIMITS.fileBytes ||
          actualTotalBytes + bytes.byteLength > WEBSITE_ZIP_IMPORT_LIMITS.totalUncompressedBytes) {
        throw new TypeError("A ZIP file exceeded its actual decompressed size limit. Import was stopped.");
      }
      actualTotalBytes += bytes.byteLength;
      return bytes;
    }
    const stream = entry.internalStream("uint8array");
    return new Promise((resolve, reject) => {
      const chunks = [];
      let fileBytes = 0;
      let settled = false;
      const fail = message => {
        if (settled) return;
        settled = true;
        try { stream.pause(); } catch {}
        reject(new TypeError(message));
      };
      stream.on("data", chunk => {
        if (settled) return;
        if (!(chunk instanceof Uint8Array)) {
          fail("A ZIP entry produced invalid decompressed data. Import was stopped.");
          return;
        }
        fileBytes += chunk.byteLength;
        if (fileBytes > expectedSize || fileBytes > WEBSITE_ZIP_IMPORT_LIMITS.fileBytes ||
            actualTotalBytes + fileBytes > WEBSITE_ZIP_IMPORT_LIMITS.totalUncompressedBytes) {
          fail(`ZIP file exceeded its actual decompressed size limit: ${path}`);
          return;
        }
        chunks.push(chunk);
      });
      stream.on("error", () => fail("A ZIP entry could not be safely decompressed. Import was stopped."));
      stream.on("end", () => {
        if (settled) return;
        if (fileBytes !== expectedSize) {
          fail("A ZIP file did not match its declared size. Import was stopped.");
          return;
        }
        const bytes = new Uint8Array(fileBytes);
        let offset = 0;
        for (const chunk of chunks) {
          bytes.set(chunk, offset);
          offset += chunk.byteLength;
        }
        actualTotalBytes += fileBytes;
        settled = true;
        resolve(bytes);
      });
      stream.resume();
    });
  };
  const readBytes = async path => {
    if (verifiedBytes.has(path)) return verifiedBytes.get(path);
    const entry = entryMap.get(path);
    if (!entry || entry.dir || (typeof entry.async !== "function" && typeof entry.internalStream !== "function")) return null;
    const expectedSize = validatedEntries.find(item => item.path === path)?.size;
    const bytes = await readEntryBounded(entry, expectedSize, path);
    const expectedCrc = entry._data?.crc32;
    if (!Number.isInteger(expectedCrc) || calculateCrc32(bytes) !== (expectedCrc >>> 0)) {
      throw new TypeError("A ZIP file failed its integrity check. The archive may be corrupted; import was stopped.");
    }
    verifiedBytes.set(path, bytes);
    return bytes;
  };
  // Validate metadata and limits before decompressing. Stream each entry and
  // enforce per-file and aggregate limits against actual output, not ZIP claims.
  for (const item of validatedEntries) await readBytes(item.path);
  const readText = async path => {
    const bytes = await readBytes(path);
    return bytes ? decoder.decode(bytes).replace(/^\uFEFF/, "") : "";
  };

  const warnings = new Set();
  const assetCache = new Map();
  let embeddedAssetDataUrlChars = 0;
  const assetDataUrl = async path => {
    if (assetCache.has(path)) return assetCache.get(path);
    const mime = MIME_BY_EXTENSION[extensionOf(path)];
    if (!mime) return "";
    const bytes = await readBytes(path);
    if (!bytes) return "";
    const dataUrl = `data:${mime};base64,${bytesToBase64(bytes)}`;
    embeddedAssetDataUrlChars += dataUrl.length;
    if (embeddedAssetDataUrlChars > WEBSITE_ZIP_IMPORT_LIMITS.embeddedAssetDataUrlChars) {
      throw new TypeError("Imported images and fonts exceed the 900 KB project asset limit. Optimize the assets and try again.");
    }
    assetCache.set(path, dataUrl);
    return dataUrl;
  };

  const rewriteCss = async (source, cssPath, depth = 0) => {
    if (depth > 5) throw new TypeError("CSS imports are nested too deeply. Simplify the stylesheet and try again.");
    let css = normalizeCssReferenceTokens(String(source || ""));
    const importPattern = /@import\s+(?:url\(\s*)?(?:"([^"]+)"|'([^']+)'|([^)\s;]+))\s*\)?\s*([^;]*);/gi;
    const importMatches = Array.from(css.matchAll(importPattern));
    for (const match of importMatches) {
      const reference = (match[1] ?? match[2] ?? match[3] ?? "").trim();
      const media = String(match[4] || "").trim();
      let replacement = "";
      if (/^https:\/\//i.test(reference)) {
        warnings.add("Remote CSS @import references were removed. Add reviewed CSS files to the ZIP instead.");
      } else {
        const resolved = resolveWebsiteZipReference(cssPath, reference);
        if (resolved && extensionOf(resolved) === ".css" && entryMap.has(resolved)) {
          const imported = await readText(resolved);
          const rewritten = await rewriteCss(imported, resolved, depth + 1);
          replacement = media ? `@media ${media}{\n${rewritten}\n}` : rewritten;
        } else {
          warnings.add("A missing or unsupported local CSS import was removed.");
        }
      }
      css = css.replace(match[0], replacement);
    }

    const urlPattern = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi;
    const matches = Array.from(css.matchAll(urlPattern));
    for (const match of matches) {
      const reference = (match[1] ?? match[2] ?? match[3] ?? "").trim();
      let replacement = "";
      if (/^https:\/\//i.test(reference)) {
        try {
          const url = new URL(reference);
          if (url.protocol === "https:" && url.hostname && !url.username && !url.password) {
            replacement = url.href;
            warnings.add("External HTTPS CSS assets remain linked and may load when the imported page is previewed or published.");
          }
        } catch { replacement = ""; }
      } else if (/^data:(?:image\/(?:png|jpeg|gif|webp)|font\/(?:woff2?|ttf|otf));base64,[a-z0-9+/=]+$/i.test(reference) || reference.startsWith("#")) {
        replacement = reference;
      } else {
        const resolved = resolveWebsiteZipReference(cssPath, reference);
        if (resolved && entryMap.has(resolved)) replacement = await assetDataUrl(resolved);
        if (!replacement) warnings.add("A missing, unsafe or unsupported CSS asset reference was removed.");
      }
      css = css.replace(match[0], replacement ? `url("${replacement}")` : "none");
    }
    return css;
  };

  const htmlPath = validated.htmlPath;
  const mediaRightsManifest = validated.mediaRightsManifest
    ? await readText(validated.mediaRightsManifest.path)
    : "";
  const htmlSource = await readText(htmlPath);
  if (!htmlSource) throw new TypeError("The ZIP entry HTML file is empty.");
  let offlinePages = null;
  const manifestMatch = htmlSource.match(/<script\\b[^>]*id=["']acu-offline-pages["'][^>]*>([\\s\\S]*?)<\\/script>/i);
  if (manifestMatch) {
    try {
      const parsed = JSON.parse(manifestMatch[1]);
      if (!Array.isArray(parsed) || parsed.length < 1 || parsed.length > 8) throw new Error("invalid page count");
      const used = new Set();
      offlinePages = parsed.map((page, index) => {
        const slug = String(page?.slug || "");
        const title = String(page?.title || "");
        const content = String(page?.content || "");
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || used.has(slug) ||
            !title.trim() || title.length > 150 || !content.trim() ||
            content.length > WEBSITE_ZIP_IMPORT_LIMITS.htmlBytes) throw new Error("invalid page record");
        used.add(slug);
        return { slug, title: title.trim(), content };
      });
      const htmlNames = validated.htmlPaths.map(path => path.toLowerCase()).sort();
      const expectedNames = offlinePages.map(page => (page.slug === "index" ? "index.html" : page.slug + ".html")).sort();
      if (htmlNames.length !== expectedNames.length || htmlNames.some((path, i) => path !== expectedNames[i])) {
        throw new Error("page files do not match manifest");
      }
    } catch {
      throw new TypeError("The ACU multi-page ZIP manifest is invalid or does not match its HTML files.");
    }
  } else if (validated.htmlPaths.length > 1) {
    throw new TypeError("Multiple HTML files are accepted only when a valid AI Creation Universe multi-page manifest is included.");
  }
  const document = new DOMParserCtor().parseFromString(htmlSource, "text/html");
  document.querySelectorAll("script, iframe, object, embed, base, meta[http-equiv], link[rel~=\"import\"]").forEach(node => node.remove());

  const cssParts = [];
  for (const styleNode of Array.from(document.querySelectorAll("style"))) {
    cssParts.push(await rewriteCss(styleNode.textContent || "", htmlPath));
    styleNode.remove();
  }
  for (const link of Array.from(document.querySelectorAll('link[rel~="stylesheet"]'))) {
    const href = link.getAttribute("href") || "";
    const resolved = resolveWebsiteZipReference(htmlPath, href);
    if (resolved && extensionOf(resolved) === ".css" && entryMap.has(resolved)) {
      cssParts.push(await rewriteCss(await readText(resolved), resolved));
    } else if (/^https:\/\//i.test(href)) {
      warnings.add("External HTTPS stylesheets were removed. Add reviewed CSS files to the ZIP to keep the import self-contained.");
    } else {
      warnings.add("A missing or unsafe stylesheet reference was removed.");
    }
    link.remove();
  }

  for (const element of Array.from(document.body.querySelectorAll("*"))) {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      const value = attribute.value || "";
      if (name.startsWith("on") || name === "srcset" || name === "srcdoc" ||
          name === "action" || name === "formaction" || name === "xlink:href" || name === "ping") {
        element.removeAttribute(attribute.name);
        if (name === "action" || name === "formaction") warnings.add("Form submission actions were removed for safety. Reconnect forms to a trusted endpoint after import.");
        continue;
      }
      if (name === "style") {
        element.setAttribute("style", await rewriteCss(value, htmlPath));
        continue;
      }
      if (name === "src" || name === "poster") {
        let safe = "";
        if (/^https:\/\//i.test(value) || /^data:image\//i.test(value)) {
          safe = safeImageSource(value);
          if (safe && /^https:\/\//i.test(safe)) warnings.add("External HTTPS images remain linked and may load when the imported page is previewed or published.");
        } else {
          const resolved = resolveWebsiteZipReference(htmlPath, value);
          if (resolved && entryMap.has(resolved)) safe = await assetDataUrl(resolved);
        }
        if (safe) element.setAttribute(name, safe);
        else {
          element.removeAttribute(name);
          warnings.add("A missing, unsafe or unsupported image/media reference was removed.");
        }
        continue;
      }
      if (name === "href") {
        if (element.tagName === "A") {
          const safe = safeLinkTarget(value, "");
          if (safe && (/^https:\/\//i.test(safe) || /^(?:mailto:|tel:|#)/i.test(safe))) {
            element.setAttribute("href", safe);
            if (safe.startsWith("https://")) {
              element.setAttribute("rel", "noopener noreferrer");
              if (!element.getAttribute("target")) element.setAttribute("target", "_blank");
            }
          } else {
            element.removeAttribute("href");
            if (value && !value.startsWith("#")) warnings.add("Local page navigation links were removed. This ZIP import currently imports one entry HTML page.");
          }
        } else {
          element.removeAttribute("href");
        }
      }
    }
  }

  if (disableImportedFormSubmission(document)) {
    warnings.add("Imported form controls are disabled. Reconnect forms to a trusted endpoint before publishing.");
  }

  const bodyHTML = document.body.innerHTML.trim();
  const css = cssParts.filter(Boolean).join("\n\n").trim();
  if (!bodyHTML) throw new TypeError("The ZIP entry HTML file has no safe page content to import.");
  if (bodyHTML.length > WEBSITE_ZIP_IMPORT_LIMITS.htmlBytes || css.length > WEBSITE_ZIP_IMPORT_LIMITS.cssBytes) {
    throw new TypeError("Imported HTML or combined CSS exceeds the 100 KB editor limit. Reduce the source and try again.");
  }
  const fallbackName = htmlPath.split("/").pop().replace(/\.(html?|xhtml)$/i, "");
  const name = String(document.title || fallbackName || "Imported Website").trim().slice(0, 100);
  const description = String(document.querySelector('meta[name="description"]')?.getAttribute("content") || "").trim().slice(0, 300);
  const language = ["en", "hi", "en-IN", "hi-IN"].includes(document.documentElement.lang) ? document.documentElement.lang : "en";
  warnings.add("Scripts, embedded frames and original form actions were removed for safety. Review the imported page before publishing.");
  const importedPages = offlinePages ? offlinePages.map(page => {
    const pageDocument = new DOMParserCtor().parseFromString("<!doctype html><html><body>" + page.content + "</body></html>", "text/html");
    pageDocument.querySelectorAll("script, iframe, object, embed, base, form, meta, link").forEach(node => node.remove());
    for (const element of Array.from(pageDocument.body.querySelectorAll("*"))) {
      for (const attribute of Array.from(element.attributes)) {
        const attr = attribute.name.toLowerCase();
        const value = attribute.value || "";
        if (attr.startsWith("on") || ["srcdoc", "srcset", "action", "formaction", "xlink:href", "ping"].includes(attr)) {
          element.removeAttribute(attribute.name);
        } else if (attr === "href") {
          const safe = safeLinkTarget(value, "");
          if (safe && (/^https:\\/\\//i.test(safe) || /^(?:mailto:|tel:|#)/i.test(safe))) {
            element.setAttribute("href", safe);
            if (safe.startsWith("https://")) element.setAttribute("rel", "noopener noreferrer");
          } else element.removeAttribute("href");
        } else if (attr === "src" || attr === "poster") {
          const safe = /^data:image\\/(?:png|jpeg|gif|webp);base64,/i.test(value) || /^https:\\/\\//i.test(value)
            ? safeImageSource(value) : "";
          if (safe) element.setAttribute(attr, safe);
          else element.removeAttribute(attr);
        }
      }
    }
    if (disableImportedFormSubmission(pageDocument)) warnings.add("Imported form controls are disabled. Reconnect forms to a trusted endpoint before publishing.");
    const content = pageDocument.body.innerHTML.trim();
    if (!content || content.length > WEBSITE_ZIP_IMPORT_LIMITS.htmlBytes) {
      throw new TypeError("An imported page is empty or exceeds the 100 KB page content limit.");
    }
    return { title: page.title, slug: page.slug, html: content, css };
  }) : null;
  if (importedPages) warnings.add("ACU multi-page structure was restored. Scripts, embedded frames and original form actions were removed for safety.");
  else warnings.add("This ZIP import creates one custom-code page. Other HTML pages and their local navigation are not imported in this version.");
  return {
    name,
    description,
    language,
    html: bodyHTML,
    css,
    pages: importedPages,
    warnings: Array.from(warnings),
    htmlPath,
    importedAssetCount: assetCache.size,
    embeddedAssetDataUrlChars,
    mediaAssets: [...assetCache.entries()].map(([assetPath, source]) => ({
      name: assetPath.split("/").pop().slice(0, 120),
      type: MIME_BY_EXTENSION[extensionOf(assetPath)]?.startsWith("font/") ? "font" : "image",
      source
    })),
    mediaRightsManifest
  };
}


export async function prepareWebsiteFolderImport(files, options = {}) {
  const selected = Array.from(files || []);
  if (!selected.length) throw new TypeError("Choose a website folder that contains an HTML file.");

  // Validate the complete manifest before reading any user-selected file bytes.
  // This rejects unsupported files, duplicate paths, oversized folders and
  // multiple HTML entry pages without doing unnecessary I/O first.
  const fileByPath = new Map();
  const manifest = selected.map(file => {
    const rawPath = String(file.webkitRelativePath || file.name || "");
    const path = normalizeWebsiteZipPath(rawPath);
    fileByPath.set(path, file);
    return {
      name: path,
      unsafeOriginalName: rawPath,
      dir: false,
      uncompressedSize: Number(file.size)
    };
  });
  const validated = validateWebsiteZipEntries(manifest, { allowNestedMediaRightsManifest: true });
  const archiveFiles = Object.create(null);

  const selectedEntries = [...validated.files, ...(validated.mediaRightsManifest ? [validated.mediaRightsManifest] : [])];
  for (const item of selectedEntries) {
    const sourcePath = validated.mediaRightsManifest === item && item.path === "MEDIA-RIGHTS.txt"
      ? manifest.find(entry => entry.name.split("/").length === 2 && entry.name.split("/")[1] === "MEDIA-RIGHTS.txt")?.name
      : item.path;
    const file = fileByPath.get(sourcePath || item.path);
    if (!file || typeof file.arrayBuffer !== "function") {
      throw new TypeError("This browser cannot read one of the selected folder files.");
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.byteLength !== item.size) {
      throw new TypeError("A selected folder file changed while it was being imported.");
    }
    archiveFiles[item.path] = {
      name: item.path,
      unsafeOriginalName: item.path,
      dir: false,
      _data: { uncompressedSize: item.size, crc32: calculateCrc32(bytes) },
      async: async type => {
        if (type !== "uint8array") {
          throw new TypeError("This browser cannot read one of the selected folder files.");
        }
        return bytes;
      }
    };
  }

  return prepareWebsiteZipImport({ size: validated.totalUncompressedBytes }, {
    ...options,
    JSZip: { loadAsync: async () => ({ files: archiveFiles }) }
  });
}
