export function safeImageSource(value) {
  const source = typeof value === "string" ? value.trim() : "";
  if (!source || source.length > 1_000_000 || /[\u0000-\u0020\\]/.test(source)) return "";

  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(source)) {
    return source;
  }

  if (source.length > 2048 || !/^https:\/\//i.test(source)) return "";
  try {
    const url = new URL(source);
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password) return "";
    return url.href;
  } catch {
    return "";
  }
}


export function detectRasterImageMime(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 4) return "";
  if (bytes.length >= 8 &&
      bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
      bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 12 &&
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
  if (bytes.length >= 6) {
    const signature = String.fromCharCode(...bytes.subarray(0, 6));
    if (signature === "GIF87a" || signature === "GIF89a") return "image/gif";
  }
  return "";
}

export async function validateImageUploadFile(file, {
  allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"],
  maxBytes = 5 * 1024 * 1024
} = {}) {
  if (!file || typeof file !== "object") return { valid: false, reason: "missing" };
  const declaredType = String(file.type || "").trim().toLowerCase();
  if (!Array.isArray(allowedTypes) || !allowedTypes.includes(declaredType)) {
    return { valid: false, reason: "mime" };
  }
  if (!Number.isSafeInteger(file.size) || file.size <= 0) return { valid: false, reason: "empty" };
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0 || file.size > maxBytes) {
    return { valid: false, reason: "size" };
  }
  if (typeof file.slice !== "function") return { valid: false, reason: "unreadable" };
  try {
    const headerBlob = file.slice(0, 12);
    if (!headerBlob || typeof headerBlob.arrayBuffer !== "function") {
      return { valid: false, reason: "unreadable" };
    }
    const header = new Uint8Array(await headerBlob.arrayBuffer());
    const detectedType = detectRasterImageMime(header);
    return detectedType === declaredType
      ? { valid: true, reason: "", detectedType }
      : { valid: false, reason: "signature", detectedType };
  } catch {
    return { valid: false, reason: "unreadable" };
  }
}


export function getScaledImageDimensions(naturalWidth, naturalHeight, maxDimension = 1400) {
  const width = Number(naturalWidth);
  const height = Number(naturalHeight);
  if (!Number.isFinite(width) || !Number.isFinite(height) ||
      !Number.isSafeInteger(maxDimension) || width <= 0 || height <= 0 || maxDimension <= 0) return null;
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}
