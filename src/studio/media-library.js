import { safeImageSource } from "./website-images.js";

const MEDIA_ASSET_TYPES = new Set(["image", "icon", "font", "video", "audio"]);
const MEDIA_FOLDER_LIMIT = 100;
const MEDIA_FOLDER_NAME_LIMIT = 32;
const MEDIA_FOLDER_KEY = /^media-[a-f0-9]{16}$/i;

function safeFolderName(value) {
  return String(value || "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[\\/]/g, "-")
    .trim()
    .slice(0, MEDIA_FOLDER_NAME_LIMIT);
}

function safeHttpsSource(value) {
  const source = String(value || "").trim();
  if (source.length > 2048 || !/^https:\/\//i.test(source)) return "";
  try {
    const url = new URL(source);
    return url.protocol === "https:" && url.hostname && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

function safeMediaSource(type, source) {
  if (type === "image" || type === "icon") return safeImageSource(source);
  if (type === "font") {
    return /^data:font\/(?:woff2?|ttf|otf);base64,[a-z0-9+/=]+$/i.test(source) ? source : "";
  }
  if (type === "video" || type === "audio") return safeHttpsSource(source);
  return "";
}

function estimateDataUrlBytes(value) {
  const match = String(value || "").match(/;base64,([a-z0-9+/=]+)$/i);
  if (!match) return 0;
  const base64 = match[1];
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor(base64.length * 3 / 4) - padding);
}

function stableHash(value) {
  const input = String(value || "");
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < input.length; index += 1) {
    const code = input.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ code, 0x85ebca6b);
  }
  return (first >>> 0).toString(16).padStart(8, "0") +
    (second >>> 0).toString(16).padStart(8, "0");
}

function displayName(source, fallback) {
  if (!String(source || "").startsWith("https://")) return String(fallback || "Uploaded asset").trim().slice(0, 80);
  try {
    const part = new URL(source).pathname.split("/").filter(Boolean).pop();
    return decodeURIComponent(part || "").slice(0, 80) || String(fallback || "Remote asset").slice(0, 80);
  } catch {
    return String(fallback || "Remote asset").slice(0, 80);
  }
}

export function stableMediaId(type, source) {
  return "media-" + stableHash(String(type || "asset") + "\u0000" + String(source || ""));
}

export function normalizeMediaFolders(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const folders = {};
  for (const [id, rawName] of Object.entries(value).slice(0, MEDIA_FOLDER_LIMIT)) {
    if (!MEDIA_FOLDER_KEY.test(id)) continue;
    const name = safeFolderName(rawName);
    if (name && name.toLowerCase() !== "unsorted") folders[id] = name;
  }
  return folders;
}

export function normalizeMediaAsset(asset) {
  if (!asset || typeof asset !== "object") return null;
  const id = String(asset.id || "").trim().slice(0, 100);
  const name = String(asset.name || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120);
  const type = MEDIA_ASSET_TYPES.has(asset.type) ? asset.type : "";
  const rawSource = typeof asset.source === "string" ? asset.source.trim() : "";
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id) || !name || !type || !rawSource || rawSource.length > 1_000_000) return null;
  const source = safeMediaSource(type, rawSource);
  if (!source) return null;
  const folder = safeFolderName(asset.folder || "Unsorted") || "Unsorted";
  const alt = String(asset.alt || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 180);
  return { id, name, type, source, folder, alt };
}

export function addMediaAsset(assets, asset) {
  const normalized = normalizeMediaAsset(asset);
  if (!normalized) return { assets: Array.isArray(assets) ? assets : [], added: false };
  const current = Array.isArray(assets) ? assets : [];
  if (current.length >= 100 || current.some(item => item?.id === normalized.id)) {
    return { assets: current, added: false };
  }
  return { assets: [...current, normalized], added: true };
}

export function updateMediaAsset(assets, assetId, changes) {
  const current = Array.isArray(assets) ? assets : [];
  const index = current.findIndex(item => item?.id === assetId);
  if (index < 0) return current;
  const next = normalizeMediaAsset({ ...current[index], ...changes, id: current[index].id });
  if (!next) return current;
  return current.map((item, itemIndex) => itemIndex === index ? next : item);
}

export function removeMediaAsset(assets, assetId) {
  return (Array.isArray(assets) ? assets : []).filter(item => item?.id !== assetId);
}

export function searchMediaAssets(assets, { query = "", type = "all", folder = "all" } = {}) {
  const normalized = String(query).trim().toLocaleLowerCase();
  return (Array.isArray(assets) ? assets : []).filter(asset => {
    if (!asset || !MEDIA_ASSET_TYPES.has(asset.type)) return false;
    if (type !== "all" && asset.type !== type) return false;
    if (folder !== "all" && asset.folder !== folder) return false;
    if (!normalized) return true;
    return [asset.name, asset.alt, asset.folder, asset.type]
      .some(value => String(value || "").toLocaleLowerCase().includes(normalized));
  });
}

export function listMediaFolders(assets) {
  return [...new Set([
    "Unsorted",
    ...(Array.isArray(assets) ? assets : [])
      .filter(asset => asset && MEDIA_ASSET_TYPES.has(asset.type))
      .map(asset => safeFolderName(asset.folder) || "Unsorted")
  ])].sort((a, b) => a === "Unsorted" ? -1 : b === "Unsorted" ? 1 : a.localeCompare(b));
}

export function collectWebsiteMediaAssets(website) {
  const folders = normalizeMediaFolders(website?.mediaFolders);
  const assets = new Map();
  const add = (type, rawSource, fallbackName, alt, usage) => {
    const source = safeMediaSource(type, String(rawSource || "").trim());
    if (!source) return;
    const id = stableMediaId(type, source);
    const existing = assets.get(id);
    if (existing) {
      existing.usageCount += 1;
      if (existing.usageLabels.length < 8 && usage) existing.usageLabels.push(usage);
      return;
    }
    assets.set(id, {
      id,
      name: displayName(source, fallbackName),
      type,
      source,
      folder: folders[id] || "Unsorted",
      alt: String(alt || "").slice(0, 180),
      sizeBytes: estimateDataUrlBytes(source),
      usageCount: 1,
      usageLabels: usage ? [usage] : []
    });
  };

  for (const page of Array.isArray(website?.pages) ? website.pages : []) {
    const pageName = String(page?.title || "Page").slice(0, 80);
    add("image", page?.socialImageUrl, pageName + " social image", pageName + " social preview", pageName + " / Social preview");
    for (const section of Array.isArray(page?.sections) ? page.sections : []) {
      const sectionName = String(section?.title || section?.type || "Section").slice(0, 80);
      add("image", section?.image, section?.imageAlt || sectionName, section?.imageAlt || sectionName, pageName + " / " + sectionName + " / Image");
      add("image", section?.heroBackgroundImage, sectionName + " background", section?.imageAlt || sectionName, pageName + " / " + sectionName + " / Hero background");
      add("icon", section?.iconImage, sectionName + " icon", section?.imageAlt || sectionName, pageName + " / " + sectionName + " / Icon");
    }
  }
  add("icon", website?.seo?.faviconUrl, "Website favicon", "Website favicon", "Website / Favicon");

  for (const font of Array.isArray(website?.customFonts) ? website.customFonts : []) {
    if (!font || typeof font.dataUrl !== "string") continue;
    const id = stableMediaId("font", String(font.id || "") + "\u0000" + font.dataUrl);
    const family = '"' + String(font.name || "Custom Font") + '", sans-serif';
    const usageLabels = [];
    if (website?.theme?.font === family) usageLabels.push("Website / Body typography");
    if (website?.theme?.headingFont === family) usageLabels.push("Website / Heading typography");
    const normalized = normalizeMediaAsset({
      id, name: font.name || "Custom Font", type: "font", source: font.dataUrl, folder: folders[id] || "Unsorted", alt: "Custom font"
    });
    if (normalized) assets.set(id, {
      ...normalized, fontId: String(font.id || ""), family,
      sizeBytes: estimateDataUrlBytes(font.dataUrl),
      usageCount: usageLabels.length, usageLabels
    });
  }
  return Array.from(assets.values()).sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
}

export function removeMediaAssetFromWebsite(website, asset) {
  if (!website || !asset) return website;
  const mediaFolders = { ...normalizeMediaFolders(website.mediaFolders) };
  delete mediaFolders[asset.id];
  if (asset.type === "font") {
    const fallback = "Arial, sans-serif";
    return {
      ...website,
      mediaFolders,
      customFonts: (website.customFonts || []).filter(font => font.id !== asset.fontId),
      theme: {
        ...website.theme,
        font: website.theme?.font === asset.family ? fallback : website.theme?.font,
        headingFont: website.theme?.headingFont === asset.family ? fallback : website.theme?.headingFont
      }
    };
  }
  const imageFields = asset.type === "icon" ? ["iconImage"] : ["image", "heroBackgroundImage"];
  const pages = (website.pages || []).map(page => ({
    ...page,
    socialImageUrl: asset.type === "image" && page.socialImageUrl === asset.source ? "" : page.socialImageUrl,
    sections: (page.sections || []).map(section => {
      const next = { ...section };
      for (const field of imageFields) if (next[field] === asset.source) next[field] = "";
      return next;
    })
  }));
  return {
    ...website,
    mediaFolders,
    pages,
    seo: {
      ...website.seo,
      faviconUrl: asset.type === "icon" && website.seo?.faviconUrl === asset.source ? "" : website.seo?.faviconUrl
    }
  };
}
