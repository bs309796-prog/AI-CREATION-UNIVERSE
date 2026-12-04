const MEDIA_ASSET_TYPES = new Set(["image", "icon", "font", "video", "audio"]);

export function normalizeMediaAsset(asset) {
  if (!asset || typeof asset !== "object") return null;
  const id = String(asset.id || "").trim().slice(0, 100);
  const name = String(asset.name || "").trim().slice(0, 120);
  const type = MEDIA_ASSET_TYPES.has(asset.type) ? asset.type : "";
  const source = typeof asset.source === "string" ? asset.source : "";
  if (!id || !name || !type || !source || source.length > 1_000_000) return null;
  const folder = String(asset.folder || "Unsorted").trim().slice(0, 80) || "Unsorted";
  const alt = String(asset.alt || "").trim().slice(0, 180);
  return { id, name, type, source, folder, alt };
}

export function addMediaAsset(assets, asset) {
  const normalized = normalizeMediaAsset(asset);
  if (!normalized) return { assets: Array.isArray(assets) ? assets : [], added: false };
  const current = Array.isArray(assets) ? assets : [];
  if (current.some(item => item?.id === normalized.id)) {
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
  return [...new Set((Array.isArray(assets) ? assets : [])
    .filter(asset => asset && MEDIA_ASSET_TYPES.has(asset.type))
    .map(asset => String(asset.folder || "Unsorted").trim() || "Unsorted"))]
    .sort((a, b) => a.localeCompare(b));
}
