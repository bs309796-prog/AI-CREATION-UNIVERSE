/**
 * Accept only Supabase browser-safe publishable/anon keys.
 * Secret keys and legacy service_role JWTs must never enter exported website code.
 */
export function safeSupabasePublicKey(value) {
  if (typeof value !== "string") return "";
  const key = value.trim();
  if (!key || key.length > 1200 || /^sb_secret_/i.test(key)) return "";
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return key;

  const parts = key.split(".");
  if (parts.length !== 3 || !parts[1]) return "";
  try {
    const normalized = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = normalized + "=".repeat((4 - normalized.length % 4) % 4);
    const claims = JSON.parse(atob(payload));
    return claims?.role === "anon" ? key : "";
  } catch {
    return "";
  }
}
