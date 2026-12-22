import { safeImageSource } from "./website-images.js";

const MEDIA_ASSET_TYPES = new Set(["image", "icon", "font", "video", "audio"]);
const FONT_DATA_URL = /^data:font\/(woff2?|ttf|otf);base64,[A-Za-z0-9+/]+={0,2}$/i;

function safeHttpsSource(value) {
  try {
    const source = String(value || "").trim();
    if (source.length > 2048) return "";
    const url = new URL(source);
    return url.protocol === "https:" && url.hostname && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

export function safeMediaUrl(value) {
  return safeHttpsSource(value);
}

export function safeVideoUrl(value) {
  const safe = safeMediaUrl(value);
  if (!safe) return "";
  try {
    return /\.(mp4|webm|ogv|mov|m4v)$/i.test(new URL(safe).pathname) ? safe : "";
  } catch {
    return "";
  }
}

export function safeAudioUrl(value) {
  const safe = safeMediaUrl(value);
  if (!safe) return "";
  try {
    return /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac)$/i.test(new URL(safe).pathname) ? safe : "";
  } catch {
    return "";
  }
}

export function safeVideoCaptionsUrl(value) {
  const safe = safeMediaUrl(value);
  if (!safe) return "";
  try {
    return /\.vtt$/i.test(new URL(safe).pathname) ? safe : "";
  } catch {
    return "";
  }
}

function safeMediaSource(type, source) {
  if (type === "image" || type === "icon") return safeImageSource(source);
  if (type === "font") return FONT_DATA_URL.test(source) ? source : safeHttpsSource(source);
  if (type === "video") return safeVideoUrl(source);
  if (type === "audio") return safeAudioUrl(source);
  return "";
}

export function normalizeMediaAsset(asset) {
  if (!asset || typeof asset !== "object") return null;
  const id = String(asset.id || "").trim().slice(0, 100);
  const name = String(asset.name || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120);
  const type = MEDIA_ASSET_TYPES.has(asset.type) ? asset.type : "";
  const source = typeof asset.source === "string" ? safeMediaSource(type, asset.source) : "";
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id) || !name || !type || !source || source.length > 1_000_000) return null;
  const folder = String(asset.folder || "Unsorted").replace(/[\u0000-\u001f\u007f]/g, "").replace(/[\\/]/g, "-").trim().slice(0, 32) || "Unsorted";
  const alt = String(asset.alt || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 180);
  return { id, name, type, source, folder, alt };
}

export function addMediaAsset(assets, asset) {
  const normalized = normalizeMediaAsset(asset);
  const current = Array.isArray(assets) ? assets : [];
  if (!normalized) return { assets: current, added: false, reason: "invalid" };
  const duplicate = current.some(item =>
    item?.id === normalized.id ||
    (item?.source === normalized.source &&
      (item?.type === normalized.type ||
        ((item?.type === "image" || item?.type === "icon") &&
          (normalized.type === "image" || normalized.type === "icon"))))
  );
  if (duplicate) return { assets: current, added: false, reason: "duplicate" };
  if (current.length >= 50) return { assets: current, added: false, reason: "limit" };
  const totalSourceChars = current.reduce((sum, item) =>
    sum + (String(item?.source || "").startsWith("data:") ? String(item.source).length : 0), 0);
  if (normalized.source.startsWith("data:") && totalSourceChars + normalized.source.length > 900000) {
    return { assets: current, added: false, reason: "quota" };
  }
  return { assets: [...current, normalized], added: true, reason: "" };
}

export function getEmbeddedImagePayloadSize(website, excludeLibraryAssetId = "") {
  const pageChars = (Array.isArray(website?.pages) ? website.pages : []).reduce((total, page) => {
    const socialImageChars = typeof page?.socialImageUrl === "string" && page.socialImageUrl.startsWith("data:image/")
      ? page.socialImageUrl.length : 0;
    const sectionChars = (Array.isArray(page?.sections) ? page.sections : []).reduce((pageTotal, section) =>
      pageTotal + ["image", "heroBackgroundImage", "iconImage"].reduce((sum, field) =>
        sum + (typeof section?.[field] === "string" && section[field].startsWith("data:image/") ? section[field].length : 0), 0), 0);
    return total + socialImageChars + sectionChars;
  }, 0);
  const faviconChars = typeof website?.seo?.faviconUrl === "string" && website.seo.faviconUrl.startsWith("data:image/")
    ? website.seo.faviconUrl.length : 0;
  const libraryChars = normalizeMediaLibraryAssets(website?.mediaLibraryAssets)
    .filter(asset => asset.id !== excludeLibraryAssetId)
    .reduce((total, asset) => total + (asset.source.startsWith("data:image/") ? asset.source.length : 0), 0);
  const customCodeChars = ["html", "css", "js", "react"].reduce((total, field) => {
    const source = String(website?.customCode?.[field] || "");
    const embeddedImages = source.match(/data:image\/[^"'()\s<>]+/gi) || [];
    return total + embeddedImages.reduce((sum, dataUrl) => sum + dataUrl.length, 0);
  }, 0);
  return pageChars + faviconChars + libraryChars + customCodeChars;
}

export function canReuseEmbeddedImage(website, sectionId, field, source, maxChars = 900000, excludeLibraryAssetId = "") {
  if (typeof source !== "string" || !source.startsWith("data:image/")) return true;
  const section = (Array.isArray(website?.pages) ? website.pages : [])
    .flatMap(page => Array.isArray(page?.sections) ? page.sections : [])
    .find(item => item?.id === sectionId);
  const previous = typeof section?.[field] === "string" && section[field].startsWith("data:image/")
    ? section[field].length : 0;
  return getEmbeddedImagePayloadSize(website, excludeLibraryAssetId) - previous + source.length <= maxChars;
}

export function normalizeMediaLibraryAssets(value) {
  const result = [];
  for (const asset of (Array.isArray(value) ? value : []).slice(0, 50)) {
    const added = addMediaAsset(result, asset);
    if (added.added) result.push(added.assets[added.assets.length - 1]);
  }
  return result;
}

export function updateMediaAsset(assets, assetId, changes) {
  const current = Array.isArray(assets) ? assets : [];
  const index = current.findIndex(item => item?.id === assetId);
  if (index < 0) return current;
  const next = normalizeMediaAsset({ ...current[index], ...changes, id: current[index].id });
  if (!next) return current;

  const others = current.filter((_, itemIndex) => itemIndex !== index);
  const totalSourceChars = others.reduce((sum, item) => {
    const source = String(item?.source || "");
    return sum + (source.startsWith("data:") ? source.length : 0);
  }, 0);
  const duplicate = others.some(item =>
    item?.id === next.id ||
    (item?.source === next.source && (
      item?.type === next.type ||
      ((item?.type === "image" || item?.type === "icon") && (next.type === "image" || next.type === "icon"))
    ))
  );
  if (duplicate || (next.source.startsWith("data:") && totalSourceChars + next.source.length > 900000)) return current;
  return current.map((item, itemIndex) => itemIndex === index ? next : item);
}

export function removeMediaAsset(assets, assetId) {
  return (Array.isArray(assets) ? assets : []).filter(item => item?.id !== assetId);
}

export function normalizeMediaFolderAssignments(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result = {};
  for (const [rawId, rawFolder] of Object.entries(value).slice(0, 200)) {
    const id = String(rawId || "").trim().slice(0, 100);
    const folder = String(rawFolder || "").replace(/[\u0000-\u001f\u007f]/g, "").replace(/[\\/]/g, "-").trim().replace(/\s+/g, " ").slice(0, 32);
    if (id && folder && folder.toLowerCase() !== "unsorted") result[id] = folder;
  }
  return result;
}

export function updateMediaFolderAssignment(assignments, assetId, folder) {
  const next = normalizeMediaFolderAssignments(assignments);
  const id = String(assetId || "").trim().slice(0, 100);
  const normalizedFolder = String(folder || "").replace(/[\u0000-\u001f\u007f]/g, "").replace(/[\\/]/g, "-").trim().replace(/\s+/g, " ").slice(0, 32);
  if (!id) return next;
  if (!normalizedFolder || normalizedFolder.toLowerCase() === "unsorted") delete next[id];
  else next[id] = normalizedFolder;
  return next;
}

export function normalizeMediaMetadataAssignments(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result = {};
  for (const [rawId, rawValue] of Object.entries(value).slice(0, 200)) {
    const id = String(rawId || "").trim().slice(0, 100);
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(id) || !rawValue || typeof rawValue !== "object" || Array.isArray(rawValue)) continue;
    const name = String(rawValue.name || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120);
    const alt = String(rawValue.alt || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 180);
    const rightsStatus = new Set(["unknown", "original", "owned", "public-domain", "cc0", "cc-by", "cc-by-sa", "cc-by-nc", "cc-by-nd", "cc-by-nc-sa", "cc-by-nc-nd", "licensed", "client-provided", "permission-pending"]).has(rawValue.rightsStatus)
      ? rawValue.rightsStatus : "unknown";
    const attribution = String(rawValue.attribution || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 240);
    const licenseUrl = safeHttpsSource(rawValue.licenseUrl);
    const sourceUrl = safeHttpsSource(rawValue.sourceUrl);
    if (name || alt || rightsStatus !== "unknown" || attribution || licenseUrl || sourceUrl) {
      result[id] = {
        ...(name ? { name } : {}),
        ...(alt ? { alt } : {}),
        ...(rightsStatus !== "unknown" ? { rightsStatus } : {}),
        ...(attribution ? { attribution } : {}),
        ...(licenseUrl ? { licenseUrl } : {}),
        ...(sourceUrl ? { sourceUrl } : {})
      };
    }
  }
  return result;
}

export function updateMediaMetadataAssignment(assignments, assetId, changes) {
  const next = normalizeMediaMetadataAssignments(assignments);
  const id = String(assetId || "").trim().slice(0, 100);
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) return next;
  const updated = normalizeMediaMetadataAssignments({
    [id]: { ...(next[id] || {}), ...(changes || {}) }
  })[id];
  if (updated) next[id] = updated;
  else delete next[id];
  return next;
}

export function updateMediaAssetMetadataInWebsite(website, assetId, changes) {
  if (!website || !assetId) return website;
  const asset = collectWebsiteMediaAssets(website).find(item => item.id === assetId);
  if (!asset) return website;
  const mediaMetadata = updateMediaMetadataAssignment(website.mediaMetadata, assetId, changes);
  const next = { ...website, mediaMetadata };
  if (Object.prototype.hasOwnProperty.call(changes || {}, "alt") && (asset.type === "image" || asset.type === "icon")) {
    const alt = String(changes.alt || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 180);
    next.pages = (website.pages || []).map(page => ({
      ...page,
      sections: (page.sections || []).map(section =>
        section.image === asset.source || section.heroBackgroundImage === asset.source || section.iconImage === asset.source
          ? { ...section, imageAlt: alt }
          : section
      )
    }));
  }
  return next;
}

export function pruneMediaFolderAssignments(assignments, assets) {
  const validIds = new Set((Array.isArray(assets) ? assets : []).map(asset => asset?.id).filter(Boolean));
  return Object.fromEntries(Object.entries(normalizeMediaFolderAssignments(assignments)).filter(([id]) => validIds.has(id)));
}

export function pruneMediaMetadataAssignments(assignments, assets) {
  const validIds = new Set((Array.isArray(assets) ? assets : []).map(asset => asset?.id).filter(Boolean));
  return Object.fromEntries(Object.entries(normalizeMediaMetadataAssignments(assignments)).filter(([id]) => validIds.has(id)));
}

function stableMediaAssetId(type, source) {
  let first = 2166136261;
  let second = 2246822519;
  for (let index = 0; index < source.length; index += 1) {
    const code = source.charCodeAt(index);
    first = Math.imul(first ^ code, 16777619) >>> 0;
    second = Math.imul(second ^ code, 3266489917) >>> 0;
  }
  return type + "-" + first.toString(36) + "-" + second.toString(36) + "-" + source.length.toString(36);
}

export function stableMediaId(type, source) {
  return stableMediaAssetId(type === "icon" ? "image" : type, String(source || ""));
}

export function collectWebsiteMediaAssets(website) {
  const assets = new Map();
  const folders = normalizeMediaFolderAssignments(website?.mediaFolders);
  const metadata = normalizeMediaMetadataAssignments(website?.mediaMetadata);
  const add = (type, rawSource, name, alt, usage) => {
    const source = safeMediaSource(type, rawSource);
    if (!source) return;
    const idType = type === "icon" ? "image" : type;
    const baseId = stableMediaAssetId(idType, source);
    let id = baseId;
    let suffix = 2;
    while (assets.has(id) && assets.get(id).source !== source) id = baseId + "-" + suffix++;
    const existing = assets.get(id);
    if (existing) {
      if (!existing.usages.some(item => item.label === usage.label)) existing.usages.push(usage);
      if (type === "image") existing.type = "image";
      return;
    }
    assets.set(id, {
      id,
      name: String(name || type).trim().slice(0, 120) || type,
      type,
      source,
      folder: folders[id] || "Unsorted",
      alt: String(alt || "").trim().slice(0, 180),
      usages: [usage]
    });
  };

  if (Array.isArray(website?.pages)) {
    for (const page of website.pages) {
      if (page?.socialImageUrl) {
        add("image", page.socialImageUrl, (page.title || "Page") + " social image", page.title || "", {
          kind: "page", pageId: page.id, field: "socialImageUrl", label: (page.title || "Page") + " · Social image"
        });
      }
      for (const section of Array.isArray(page?.sections) ? page.sections : []) {
        const label = (page.title || "Page") + " · " + (section.title || section.type || "Section");
        if (section?.image) add("image", section.image, (section.title || page.title || "Section") + " image", section.imageAlt || section.title || "", {
          kind: "section", pageId: page.id, sectionId: section.id, field: "image", label: label + " · Image"
        });
        if (section?.heroBackgroundImage) add("image", section.heroBackgroundImage, (section.title || page.title || "Section") + " background", section.imageAlt || section.title || "", {
          kind: "section", pageId: page.id, sectionId: section.id, field: "heroBackgroundImage", label: label + " · Hero background"
        });
        if (section?.iconImage) add("icon", section.iconImage, (section.title || page.title || "Section") + " icon", "", {
          kind: "section", pageId: page.id, sectionId: section.id, field: "iconImage", label: label + " · Icon"
        });
        if (section?.videoUrl) add("video", section.videoUrl, (section.title || page.title || "Section") + " video", "", {
          kind: "section", pageId: page.id, sectionId: section.id, field: "videoUrl", label: label + " · Video"
        });
        if (section?.audioUrl) add("audio", section.audioUrl, (section.title || page.title || "Section") + " audio", "", {
          kind: "section", pageId: page.id, sectionId: section.id, field: "audioUrl", label: label + " · Audio"
        });
      }
    }
  }

  if (website?.seo?.faviconUrl) {
    add("icon", website.seo.faviconUrl, (website.name || "Website") + " favicon", "Website favicon", {
      kind: "site", field: "faviconUrl", label: "Website · Favicon"
    });
  }

  for (const font of Array.isArray(website?.customFonts) ? website.customFonts : []) {
    if (!font?.dataUrl) continue;
    add("font", font.dataUrl, font.name || "Custom font", "", {
      kind: "font", fontId: font.id, fontName: font.name, label: "Theme · " + (font.name || "Custom font")
    });
  }

  for (const stored of normalizeMediaLibraryAssets(website?.mediaLibraryAssets)) {
    const source = safeMediaSource(stored.type, stored.source);
    if (!source) continue;
    const idType = stored.type === "icon" ? "image" : stored.type;
    const id = stableMediaAssetId(idType, source);
    const existing = assets.get(id);
    if (existing) {
      existing.libraryAssetId = stored.id;
      if (stored.type === "image") existing.type = "image";
    } else {
      assets.set(id, {
        id,
        name: stored.name,
        type: stored.type,
        source,
        folder: folders[id] || stored.folder || "Unsorted",
        alt: stored.alt,
        usages: [],
        libraryAssetId: stored.id
      });
    }
  }

  return [...assets.values()].map(asset => ({
    ...asset,
    name: metadata[asset.id]?.name || asset.name,
    alt: metadata[asset.id]?.alt || asset.alt,
    rightsStatus: metadata[asset.id]?.rightsStatus || "unknown",
    attribution: metadata[asset.id]?.attribution || "",
    licenseUrl: metadata[asset.id]?.licenseUrl || "",
    sourceUrl: metadata[asset.id]?.sourceUrl || "",
    usageCount: asset.usages.length,
    usageLabels: asset.usages.map(item => item.label),
    sizeBytes: estimateMediaDataUrlBytes(asset.source),
    ...(asset.type === "font" ? {
      fontId: asset.usages[0]?.fontId || "",
      family: '"' + String(asset.usages[0]?.fontName || asset.name) + '", sans-serif'
    } : {})
  }));
}

export function removeMediaAssetReferences(website, assetId) {
  const catalog = collectWebsiteMediaAssets(website);
  const asset = catalog.find(item => item.id === assetId);
  if (!asset) return website;
  // Image and icon entries can point to the same underlying URL. Removing that
  // file must clear every reference, not leave a hidden duplicate in the catalog.
  const matchingAssets = catalog.filter(item =>
    item.id === asset.id ||
    ((asset.type === "image" || asset.type === "icon") &&
      (item.type === "image" || item.type === "icon") && item.source === asset.source)
  );
  const usages = matchingAssets.flatMap(item => item.usages);
  const pages = (Array.isArray(website.pages) ? website.pages : []).map(page => {
    let nextPage = page;
    for (const usage of usages) {
      if (usage.kind === "page" && usage.pageId === page.id) {
        nextPage = { ...nextPage, [usage.field]: "" };
      }
      if (usage.kind === "section" && usage.pageId === page.id) {
        const sections = (Array.isArray(nextPage.sections) ? nextPage.sections : []).map(section => {
          if (section.id !== usage.sectionId) return section;
          const cleared = { ...section, [usage.field]: "" };
          if (usage.field === "image") cleared.imageAlt = "";
          return cleared;
        });
        nextPage = { ...nextPage, sections };
      }
    }
    return nextPage;
  });
  const siteUsage = usages.some(usage => usage.kind === "site" && usage.field === "faviconUrl");
  const fontUsages = usages.filter(usage => usage.kind === "font");
  const customFonts = fontUsages.length
    ? (Array.isArray(website.customFonts) ? website.customFonts : []).filter(font => !fontUsages.some(usage => usage.fontId === font.id))
    : website.customFonts;
  const removedFontNames = new Set(fontUsages.map(usage => usage.fontName));
  const theme = removedFontNames.size ? {
    ...website.theme,
    font: removedFontNames.has(String(website.theme?.font || "").replace(/^"|"(?=, sans-serif$)/g, "").replace(/, sans-serif$/, "")) ? "Arial, sans-serif" : website.theme?.font,
    headingFont: removedFontNames.has(String(website.theme?.headingFont || "").replace(/^"|"(?=, sans-serif$)/g, "").replace(/, sans-serif$/, "")) ? "Arial, sans-serif" : website.theme?.headingFont
  } : website.theme;
  const mediaFolders = normalizeMediaFolderAssignments(website.mediaFolders);
  const mediaMetadata = normalizeMediaMetadataAssignments(website.mediaMetadata);
  const libraryAssetIds = new Set(matchingAssets.map(item => item.libraryAssetId).filter(Boolean));
  const mediaLibraryAssets = normalizeMediaLibraryAssets(website.mediaLibraryAssets).filter(item =>
    !libraryAssetIds.has(item.id) && !matchingAssets.some(match =>
      match.source === item.source && (match.type === item.type ||
        ((match.type === "image" || match.type === "icon") && (item.type === "image" || item.type === "icon")))
    )
  );
  for (const item of matchingAssets) {
    delete mediaFolders[item.id];
    delete mediaMetadata[item.id];
  }
  return {
    ...website,
    pages,
    seo: siteUsage ? { ...website.seo, faviconUrl: "" } : website.seo,
    customFonts,
    mediaLibraryAssets,
    theme,
    mediaFolders,
    mediaMetadata
  };
}

export function searchMediaAssets(assets, { query = "", type = "all", folder = "all" } = {}) {
  const normalized = String(query).trim().toLocaleLowerCase();
  return (Array.isArray(assets) ? assets : []).filter(asset => {
    if (!asset || !MEDIA_ASSET_TYPES.has(asset.type)) return false;
    if (type !== "all" && asset.type !== type) return false;
    if (folder !== "all" && asset.folder !== folder) return false;
    if (!normalized) return true;
    return [asset.name, asset.alt, asset.folder, asset.type, asset.source, ...(asset.usages || []).map(item => item.label)]
      .some(value => String(value || "").toLocaleLowerCase().includes(normalized));
  });
}

export function listMediaFolders(assets) {
  return [...new Set((Array.isArray(assets) ? assets : [])
    .filter(asset => asset && MEDIA_ASSET_TYPES.has(asset.type))
    .map(asset => String(asset.folder || "Unsorted").trim() || "Unsorted"))]
    .sort((a, b) => a.localeCompare(b));
}


function estimateMediaDataUrlBytes(value) {
  const match = String(value || "").match(/;base64,([a-z0-9+/=]+)$/i);
  if (!match) return 0;
  const data = match[1];
  const padding = data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor(data.length * 3 / 4) - padding);
}

export const normalizeMediaFolders = normalizeMediaFolderAssignments;
export function removeMediaAssetFromWebsite(website, asset) {
  return removeMediaAssetReferences(website, asset?.id);
}


export function normalizeImportedMediaRightsManifest(value) {
  if (typeof value !== "string") return "";
  return value.replace(/^\uFEFF/, "").replace(/\u0000/g, "").slice(0, 100000);
}

const MEDIA_RIGHTS_STATUSES = new Set([
  "unknown", "original", "owned", "public-domain", "cc0", "cc-by", "cc-by-sa",
  "cc-by-nc", "cc-by-nd", "cc-by-nc-sa", "cc-by-nc-nd", "licensed",
  "client-provided", "permission-pending"
]);

export function parseMediaRightsManifest(value) {
  const source = normalizeImportedMediaRightsManifest(value);
  if (!source.startsWith("MEDIA RIGHTS & ATTRIBUTION RECORD")) return [];
  const lines = source.split(/\r?\n/);
  const records = [];
  let current = null;
  const finish = () => {
    if (!current) return;
    const id = String(current.id || "").trim();
    const type = String(current.type || "").trim().toLowerCase();
    const rightsStatus = String(current.rightsStatus || "").trim().toLowerCase();
    if (/^[A-Za-z0-9_-]{1,100}$/.test(id) && String(current.name || "").trim() &&
        ["image", "icon", "font", "video", "audio"].includes(type) &&
        MEDIA_RIGHTS_STATUSES.has(rightsStatus)) {
      const licenseUrl = safeHttpsSource(current.licenseUrl);
      const sourceUrl = safeHttpsSource(current.sourceUrl);
      records.push({
        id,
        name: String(current.name || id).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120),
        type,
        rightsStatus,
        attribution: String(current.attribution || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 240),
        ...(licenseUrl ? { licenseUrl } : {}),
        ...(sourceUrl ? { sourceUrl } : {})
      });
    }
    current = null;
  };
  for (const line of lines.slice(1)) {
    const match = line.match(/^(Asset ID|Asset|Type|Rights status|Attribution|License terms|Original source):\s*(.*)$/i);
    if (!match) continue;
    const key = match[1].toLowerCase();
    if (key === "asset id") {
      finish();
      current = { id: match[2] };
    } else if (current) {
      const field = {
        asset: "name",
        type: "type",
        "rights status": "rightsStatus",
        attribution: "attribution",
        "license terms": "licenseUrl",
        "original source": "sourceUrl"
      }[key];
      if (field && current[field] === undefined) current[field] = match[2].trim();
    }
  }
  finish();
  const seen = new Set();
  const duplicates = new Set();
  for (const record of records) {
    if (seen.has(record.id)) duplicates.add(record.id);
    seen.add(record.id);
  }
  return records.filter(record => !duplicates.has(record.id));
}

export function restoreImportedMediaRights(value, importedAssets) {
  const normalizedManifest = normalizeImportedMediaRightsManifest(value);
  const manifestRecordCount = (normalizedManifest.match(/^Asset ID:\s*/gim) || []).length;
  const records = parseMediaRightsManifest(normalizedManifest);
  const byId = new Map(records.map(record => [record.id, record]));
  const mediaLibraryAssets = [];
  const mediaMetadata = {};
  let restoredCount = 0;
  for (const imported of Array.isArray(importedAssets) ? importedAssets.slice(0, 50) : []) {
    const type = ["image", "icon", "font", "video", "audio"].includes(imported?.type) ? imported.type : "";
    const source = typeof imported?.source === "string" ? imported.source : "";
    const id = type && source ? stableMediaId(type, source) : "";
    const record = id ? byId.get(id) : null;
    // Keep only exact rights-record matches in the standalone library. The
    // imported HTML/CSS already embeds every validated asset; duplicating all
    // of them in project JSON would unnecessarily inflate saved projects.
    if (!record) continue;
    const added = addMediaAsset(mediaLibraryAssets, {
      id,
      name: record.name || imported?.name || "Imported media",
      type,
      source,
      folder: "Imported",
      alt: ""
    });
    if (!added.added) continue;
    mediaLibraryAssets.push(added.assets[added.assets.length - 1]);
    mediaMetadata[id] = {
        ...(record.name ? { name: record.name } : {}),
        ...(record.rightsStatus !== "unknown" ? { rightsStatus: record.rightsStatus } : {}),
        ...(record.attribution ? { attribution: record.attribution } : {}),
        ...(record.licenseUrl ? { licenseUrl: record.licenseUrl } : {}),
        ...(record.sourceUrl ? { sourceUrl: record.sourceUrl } : {})
    };
    restoredCount += 1;
  }
  const unmatchedCount = Math.max(0, manifestRecordCount - restoredCount);
  return { mediaLibraryAssets, mediaMetadata, restoredCount, unmatchedCount, manifestRecordCount };
}

export function buildMediaRightsManifest(assets) {
  const rows = (Array.isArray(assets) ? assets : []).filter(asset => asset && MEDIA_ASSET_TYPES.has(asset.type));
  if (!rows.length) return "";
  const clean = value => String(value || "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 500);
  const lines = [
    "MEDIA RIGHTS & ATTRIBUTION RECORD",
    "This owner-maintained record is not independent legal verification. Confirm all rights and terms before public use.",
    ""
  ];
  for (const asset of rows) {
    lines.push(
      "Asset ID: " + clean(asset.id),
      "Asset: " + clean(asset.name || asset.id),
      "Type: " + clean(asset.type),
      "Rights status: " + clean(asset.rightsStatus || "unknown"),
      "Attribution: " + clean(asset.attribution || "Not recorded"),
      "License terms: " + clean(asset.licenseUrl || "Not recorded"),
      "Original source: " + clean(asset.sourceUrl || (String(asset.source || "").startsWith("data:") ? "Embedded in exported website" : asset.source || "Not recorded")),
      "Used in: " + clean((asset.usageLabels || []).join("; ") || "Media Library only"),
      ""
    );
  }
  return lines.join("\n");
}


const PRESERVED_IMPORTED_MEDIA_RIGHTS_MARKER = "\n\n[ACU_PRESERVED_IMPORTED_MEDIA_RIGHTS_V1]\n";

function removeManifestRecordsAlreadyExported(value, exportedIds) {
  const source = normalizeImportedMediaRightsManifest(value).trim();
  if (!source || !exportedIds.size) return source;
  const lines = source.split(/\r?\n/);
  const firstRecord = lines.findIndex(line => /^Asset ID:\s*/i.test(line));
  if (firstRecord < 0) return source;
  const preamble = lines.slice(0, firstRecord);
  const blocks = [];
  let block = [];
  const flush = () => {
    if (!block.length) return;
    const id = block[0].match(/^Asset ID:\s*(.*)$/i)?.[1]?.trim();
    if (!id || !exportedIds.has(id)) blocks.push(block.join("\n"));
    block = [];
  };
  for (const line of lines.slice(firstRecord)) {
    if (/^Asset ID:\s*/i.test(line) && block.length) flush();
    block.push(line);
  }
  flush();
  return [...preamble, ...blocks].join("\n").trim();
}

export function buildExportedMediaRightsManifest(assets, importedValue) {
  const rows = Array.isArray(assets) ? assets : [];
  const generated = buildMediaRightsManifest(rows);
  const imported = normalizeImportedMediaRightsManifest(importedValue).trim();
  const markerIndex = imported.indexOf(PRESERVED_IMPORTED_MEDIA_RIGHTS_MARKER);
  // Keep unmatched original records, but do not duplicate any record now
  // represented by a stable-ID asset in the current project library.
  const original = markerIndex >= 0
    ? imported.slice(markerIndex + PRESERVED_IMPORTED_MEDIA_RIGHTS_MARKER.length).trim()
    : imported;
  const exportedIds = new Set(rows.map(asset => String(asset?.id || "")).filter(Boolean));
  const preservedOriginal = removeManifestRecordsAlreadyExported(original, exportedIds);
  if (!generated) return preservedOriginal;
  if (!preservedOriginal) return generated;
  return generated + PRESERVED_IMPORTED_MEDIA_RIGHTS_MARKER + preservedOriginal;
}
