export const CONTACT_SUBMIT_URL = "https://ai-creation-universe.pages.dev/api/contact-submit";

export function getContactSubmitUrl(hostname = "") {
  const host = String(hostname || "").trim().toLowerCase();
  if (host === "ai-creation-universe.pages.dev" ||
      host.endsWith(".ai-creation-universe.pages.dev")) {
    return `https://${host}/api/contact-submit`;
  }
  return CONTACT_SUBMIT_URL;
}

export function safeLinkTarget(value, fallback = "#contact") {
  const target = String(value || "").trim().slice(0, 2048);
  if (!target) return fallback;
  if (/^https:\/\/[^\s"'<>]+$/i.test(target)) return target;
  if (/^mailto:[^@\s]+@[^@\s]+\.[^@\s]+$/i.test(target)) return target;
  if (/^tel:\+?[0-9(). -]{3,30}$/i.test(target)) return target;
  if (/^#[A-Za-z][A-Za-z0-9_-]{0,80}$/.test(target)) return target;
  if (/^\.\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*(?:\.html)?$/.test(target)) return target;
  if (/^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*(?:\.html)?$/.test(target)) return target;
  return fallback;
}
