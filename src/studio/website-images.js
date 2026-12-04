function isCanonicalBase64(value) {
  if (typeof value !== "string" || !value) return false;
  const match = /^(?:[a-z0-9+/]{4})*(?:([a-z0-9+/]{2})==|([a-z0-9+/]{3})=)?$/i.exec(value);
  if (!match) return false;

  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  if (match[1] && alphabet.indexOf(match[1][1]) % 16 !== 0) return false;
  if (match[2] && alphabet.indexOf(match[2][2]) % 4 !== 0) return false;
  return true;
}

export function safeImageSource(value) {
  const source = typeof value === "string" ? value.trim() : "";
  if (!source || source.length > 1_000_000 || /[\\u0000-\\u0020\\\\]/.test(source)) return "";

  const dataImage = /^data:image\\/(png|jpeg|jpg|webp|gif);base64,(.*)$/i.exec(source);
  if (dataImage) return isCanonicalBase64(dataImage[2]) ? source : "";

  if (source.length > 2048 || !/^https:\\/\\//i.test(source)) return "";
  try {
    const url = new URL(source);
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password) return "";
    return url.href;
  } catch {
    return "";
  }
}
