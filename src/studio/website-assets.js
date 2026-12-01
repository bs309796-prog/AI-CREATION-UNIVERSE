const MAX_ASSET_PATH_LENGTH = 180;
const ALLOWED_ASSET_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);

export function normalizeWebsiteAssetPath(value) {
  if (typeof value !== "string") return "";
  const raw = value.trim().replace(/\\/g, "/");
  if (!raw || raw.length > MAX_ASSET_PATH_LENGTH || raw.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(raw) || /[?#\u0000-\u001f]/.test(raw)) return "";
  const segments = raw.split("/");
  while (segments[0] === ".") segments.shift();
  if (!segments.length || segments.some(segment => !segment || segment === "." || segment === "..")) return "";
  const extension = segments[segments.length - 1].split(".").pop().toLowerCase();
  if (!ALLOWED_ASSET_EXTENSIONS.has(extension)) return "";
  if (segments.some(segment => !/^[a-zA-Z0-9 _.-]+$/.test(segment))) return "";
  return segments.join("/");
}

export function normalizeWebsiteAssets(value) {
  if (!Array.isArray(value)) return [];
  const byPath = new Map();
  for (const item of value.slice(0, 50)) {
    const path = normalizeWebsiteAssetPath(item?.path);
    const dataUrl = typeof item?.dataUrl === "string" ? item.dataUrl : "";
    if (!path || dataUrl.length > 420000 ||
        !/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(dataUrl)) continue;
    byPath.set(path, { path, dataUrl });
  }
  const assets = Array.from(byPath.values());
  let totalBytes = 0;
  return assets.filter(asset => {
    totalBytes += asset.dataUrl.length;
    return totalBytes <= 900000;
  });
}
