export function safeImageSource(value) {
  const source = typeof value === "string" ? value.trim() : "";
  if (!source || source.length > 1_000_000 || /[\u0000-\u0020\\]/.test(source)) return "";

  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,(?:[a-z0-9+/]{4})*(?:[a-z0-9+/]{2}={1,2}|[a-z0-9+/]{3}=?|[a-z0-9+/]{4})$/i.test(source)) {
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
