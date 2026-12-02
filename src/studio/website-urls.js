export function safePublishedUrl(value) {
  if (typeof value !== "string") return "";
  const raw = value.trim().slice(0, 2048);
  if (!raw) return "";

  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password) return "";
    return url.origin;
  } catch {
    return "";
  }
}
