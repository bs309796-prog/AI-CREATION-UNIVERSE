export const CONTACT_SUBMIT_URL = "https://ai-creation-universe.pages.dev/api/contact-submit";

export function getContactSubmitUrl(origin = "") {
  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();
    if (
      host === "ai-creation-universe.pages.dev" ||
      host.endsWith(".ai-creation-universe.pages.dev") ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "[::1]" ||
      host === "::1"
    ) {
      return `${url.origin}/api/contact-submit`;
    }
  } catch {
    // Non-URL or custom-domain input uses the stable Production API.
  }
  return CONTACT_SUBMIT_URL;
}

export function safeLinkTarget(value, fallback = "#contact") {
  const target = String(value || "").trim().slice(0, 2048);
  if (!target) return fallback;
  if (/^https:\/\/[^\s"\'<>\\\\]+$/i.test(target)) {
    try {
      const url = new URL(target);
      if (url.protocol === "https:" && url.hostname && !url.username && !url.password) return target;
    } catch {
      // Invalid HTTPS URLs use the safe fallback.
    }
    return fallback;
  }
  if (/^mailto:[^@\s]+@[^@\s]+\.[^@\s]+$/i.test(target)) return target;
  if (/^tel:\+?[0-9(). -]{3,30}$/i.test(target)) return target;
  if (/^#[A-Za-z][A-Za-z0-9_-]{0,80}$/.test(target)) return target;
  if (/^\.\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*(?:\.html)?$/.test(target)) return target;
  if (/^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*(?:\.html)?$/.test(target)) return target;
  return fallback;
}
