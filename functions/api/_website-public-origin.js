export async function verifyWebsitePublicOrigin(request, env, projectId) {
  const origin = request.headers.get("Origin") || "";
  if (!origin) return { allowed: true, origin: "" };
  let parsed;
  try { parsed = new URL(origin); } catch { return { allowed: false, origin: "" }; }
  if (!["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password || parsed.origin !== origin) {
    return { allowed: false, origin: "" };
  }
  try {
    if (parsed.origin === new URL(request.url).origin) return { allowed: true, origin: parsed.origin };
  } catch { return { allowed: false, origin: "" }; }
  // Cross-origin website access is HTTPS-only and must use the standard HTTPS port.
  // Same-origin HTTP remains available for local development and same-origin tooling.
  if (parsed.protocol !== "https:" || (parsed.port && parsed.port !== "443")) {
    return { allowed: false, origin: "" };
  }
  if (!env?.DB || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(String(projectId || ""))) {
    return { allowed: false, origin: "" };
  }
  const hostname = parsed.hostname.toLowerCase();
  try {
    const pages = await env.DB.prepare(
      "SELECT hostname FROM website_published_origins WHERE project_id = ? AND hostname = ? AND is_active = 1 AND verified_at IS NOT NULL LIMIT 1"
    ).bind(projectId, hostname).first();
    if (pages) return { allowed: true, origin: parsed.origin };
  } catch {}
  try {
    const shared = await env.DB.prepare(
      "SELECT d.hostname FROM website_site_domains d INNER JOIN website_site_settings s ON s.project_id = d.project_id WHERE d.project_id = ? AND d.hostname = ? AND d.verification_status = 'verified' AND d.tls_status = 'active' AND s.site_status = 'published' LIMIT 1"
    ).bind(projectId, hostname).first();
    if (shared) return { allowed: true, origin: parsed.origin };
  } catch {}
  return { allowed: false, origin: "" };
}

export function withWebsiteCors(response, origin) {
  if (!origin) return response;
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type");
  headers.set("Access-Control-Max-Age", "600");
  headers.append("Vary", "Origin");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export function websitePreflightResponse(access) {
  if (!access?.allowed) return Response.json({ success: false, error: "This website origin is not verified for this project." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  return withWebsiteCors(new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } }), access.origin);
}
