export const MAX_CUSTOM_FONT_FILE_BYTES = 120 * 1024;
export const MAX_CUSTOM_FONT_COUNT = 4;
export const MAX_CUSTOM_FONT_TOTAL_DATA_URL_CHARS = 360000;

const FONT_FORMATS = {
  woff2: { mime: "font/woff2", cssFormat: "woff2", signature: "wOF2" },
  woff: { mime: "font/woff", cssFormat: "woff", signature: "wOFF" },
  ttf: { mime: "font/ttf", cssFormat: "truetype", signatures: ["true", "\u0000\u0001\u0000\u0000"] },
  otf: { mime: "font/otf", cssFormat: "opentype", signature: "OTTO" }
};

export function getEmbeddedFontByteLength(dataUrl) {
  if (typeof dataUrl !== "string") return null;
  const match = dataUrl.match(/^data:font\/(?:woff2|woff|ttf|otf);base64,([A-Za-z0-9+/]+={0,2})$/i);
  if (!match) return null;
  const payload = match[1];
  if (payload.length % 4 === 1) return null;
  const padding = payload.endsWith("==") ? 2 : payload.endsWith("=") ? 1 : 0;
  const byteLength = Math.floor(payload.length * 3 / 4) - padding;
  return byteLength > 0 ? byteLength : null;
}

export async function validateCustomFontFile(file, { maxBytes = MAX_CUSTOM_FONT_FILE_BYTES } = {}) {
  if (!file || typeof file !== "object") return { valid: false, reason: "missing", message: "Choose a font file." };
  const extension = String(file.name || "").split(".").pop().toLowerCase();
  const format = FONT_FORMATS[extension];
  if (!format) return { valid: false, reason: "format", message: "Choose a .woff2, .woff, .ttf or .otf font file." };
  if (!Number.isSafeInteger(file.size) || file.size <= 0) {
    return { valid: false, reason: "empty", message: "Choose a non-empty font file." };
  }
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0 || file.size > maxBytes) {
    return { valid: false, reason: "size", message: "Each custom font file must be smaller than 120 KB." };
  }
  if (typeof file.slice !== "function") {
    return { valid: false, reason: "unreadable", message: "The selected font file could not be read safely." };
  }
  try {
    const headerBlob = file.slice(0, 4);
    if (!headerBlob || typeof headerBlob.arrayBuffer !== "function") {
      return { valid: false, reason: "unreadable", message: "The selected font file could not be read safely." };
    }
    const bytes = new Uint8Array(await headerBlob.arrayBuffer());
    const signature = String.fromCharCode(...bytes);
    const validSignature = format.signatures
      ? format.signatures.some(candidate => candidate === signature)
      : signature === format.signature;
    if (!validSignature) {
      return { valid: false, reason: "signature", message: "The file content does not match its font extension. Choose a valid font file." };
    }
    return { valid: true, reason: "", format };
  } catch {
    return { valid: false, reason: "unreadable", message: "The selected font file could not be read safely." };
  }
}
