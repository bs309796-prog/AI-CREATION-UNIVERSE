import {
  contactJson,
  contactCorsHeaders,
  contactOptionsResponse,
  readContactBody,
  validProjectId,
  sha256Hex,
  previewDatabaseIsolated,
  previewDatabaseIsolationError
} from "./_contact.js";

export async function onRequestGet() {
  return contactJson({
    success: true,
    status: "API Connected",
    message: "Website contact-submit endpoint is deployed."
  }, 200, {
    ...contactCorsHeaders(),
    "Content-Type": "application/json"
  });
}

export async function onRequestOptions() {
  return contactOptionsResponse();
}

function normalizeHttpsOrigin(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash || (url.port && url.port !== "443")) return "";
    return url.origin.toLowerCase();
  } catch {
    return "";
  }
}

function projectAllowsContactOrigin(projectJson, origin) {
  let project;
  try {
    project = typeof projectJson === "string" ? JSON.parse(projectJson) : projectJson;
  } catch {
    return false;
  }
  if (!project || typeof project !== "object" || Array.isArray(project)) return false;

  const allowed = new Set();
  const addOrigin = value => {
    const normalized = normalizeHttpsOrigin(value);
    if (normalized) allowed.add(normalized);
  };
  addOrigin(project.publishedUrl);

  const pagesDomain = project.customDomain;
  if (pagesDomain && ["active", "verified"].includes(String(pagesDomain.status || "").toLowerCase())) {
    addOrigin(String(pagesDomain.domain || "").includes("://")
      ? pagesDomain.domain
      : `https://${pagesDomain.domain || ""}`);
  }

  const sharedDomains = [
    project.sharedDomain,
    ...(Array.isArray(project.sharedDomains) ? project.sharedDomains : [])
  ];
  for (const domain of sharedDomains) {
    if (domain && domain.status === "verified" && domain.tlsStatus === "active") {
      addOrigin(String(domain.domain || "").includes("://")
        ? domain.domain
        : `https://${domain.domain || ""}`);
    }
  }

  return allowed.has(origin);
}

async function isPublishedContactOriginAllowed(db, projectId, request) {
  const origin = normalizeHttpsOrigin(request.headers.get("Origin"));
  if (!origin) return false;

  const project = await db.prepare(`
    SELECT project_json
    FROM website_cloud_projects
    WHERE project_id = ?
    LIMIT 1
  `).bind(projectId).first();
  if (!project) return false;
  const projectOriginAllowed = projectAllowsContactOrigin(project.project_json, origin);

  // Shared-hosted projects can have more than one verified custom hostname.
  // Use the authoritative domain table when its shared-hosting migration exists.
  try {
    const domains = await db.prepare(`
      SELECT hostname
      FROM website_site_domains
      WHERE project_id = ?
        AND verification_status = 'verified'
        AND tls_status = 'active'
    `).bind(projectId).all();
    const hostOrigin = `https://${new URL(origin).hostname}`;
    if ((domains.results || []).some(row => `https://${String(row.hostname || "").toLowerCase()}` === hostOrigin)) {
      return true;
    }
  } catch (error) {
    if (!/no such table:\s*(?:main\.)?website_site_domains/i.test(String(error?.message || ""))) throw error;
  }

  return projectOriginAllowed;
}

function contactReply(request, data, status, headers) {
  const acceptsHtml = (request.headers.get("Accept") || "").includes("text/html");
  if (!acceptsHtml) return contactJson(data, status, headers);
  const heading = data.success ? "Message sent successfully" : "Message could not be sent";
  const detail = String(data.message || data.error || "Please try again later.")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${heading}</title><body style="font-family:Arial,sans-serif;max-width:620px;margin:12vh auto;padding:24px;line-height:1.6"><h1>${heading}</h1><p>${detail}</p><p>You can close this page and return to the website.</p></body></html>`, {
    status, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" }
  });
}

export async function onRequestPost({ request, env }) {
  const headers = contactCorsHeaders();
  if (!previewDatabaseIsolated(request, env)) return contactReply(request, previewDatabaseIsolationError(), 503, headers);

  try {
    if (!env.DB) {
      return contactReply(request, { success: false, error: "Contact service is temporarily unavailable." }, 503, headers);
    }

    const body = await readContactBody(request);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return contactReply(request, { success: false, error: "Contact form submission must be an object." }, 400, headers);
    }
    const projectId = String(body.projectId || "");
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const message = String(body.message || "").trim();
    const honeypot = String(body.website || "").trim();

    // Quietly accept automated honeypot submissions without storing them.
    if (honeypot) return contactReply(request, { success: true, message: "Message submitted." }, 200, headers);

    if (!validProjectId(projectId)) {
      return contactReply(request, { success: false, error: "This contact form is not configured correctly." }, 400, headers);
    }
    if (!name || !email || !message) {
      return contactReply(request, { success: false, error: "Name, email and message are required." }, 400, headers);
    }
    if (name.length > 100 || email.length > 254 || message.length > 5000) {
      return contactReply(request, { success: false, error: "Please shorten the submitted details." }, 400, headers);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return contactReply(request, { success: false, error: "Please enter a valid email address." }, 400, headers);
    }

    const owner = await env.DB.prepare(`
      SELECT project_id FROM website_contact_owners WHERE project_id = ? LIMIT 1
    `).bind(projectId).first();
    if (!owner) {
      return contactReply(request, { success: false, error: "This website's contact inbox has not been activated by its owner." }, 409, headers);
    }

    // A public Website ID is not proof of tenant identity. Accept messages only
    // when the browser Origin belongs to a currently published domain for this project.
    if (!await isPublishedContactOriginAllowed(env.DB, projectId, request)) {
      return contactReply(request, { success: false, error: "This contact form can only be submitted from its published website." }, 403, headers);
    }

    // Use only Cloudflare's edge-provided client IP. Never trust caller-controlled
    // X-Forwarded-For values for abuse controls.
    const ip = String(request.headers.get("CF-Connecting-IP") || "").trim();
    if (!ip) {
      return contactReply(request, { success: false, error: "Contact service is temporarily unavailable." }, 503, headers);
    }
    const rateLimitSalt = env.CONTACT_RATE_LIMIT_SALT || env.CLOUDFLARE_ACCOUNT_ID || "acu-contact-rate-limit";
    const ipHash = await sha256Hex(rateLimitSalt + ":" + projectId + ":" + ip);
    const now = new Date();
    const windowStart = new Date(Date.UTC(
      now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), now.getUTCHours()
    )).toISOString();

    // One atomic UPSERT prevents parallel requests from bypassing the per-hour cap.
    let rate;
    try {
      rate = await env.DB.prepare(`
        INSERT INTO website_contact_rate_limits
          (project_id, ip_hash, window_start, request_count, updated_at)
        VALUES (?, ?, ?, 1, ?)
        ON CONFLICT(project_id, ip_hash, window_start)
        DO UPDATE SET
          request_count = website_contact_rate_limits.request_count + 1,
          updated_at = excluded.updated_at
        RETURNING request_count
      `).bind(projectId, ipHash, windowStart, now.toISOString()).first();
    } catch (error) {
      console.error("WEBSITE_CONTACT_RATE_LIMIT_ERROR:", error?.message || "Unknown error");
      return contactReply(request, { success: false, error: "Contact service is temporarily unavailable." }, 503, headers);
    }

    if (!rate || !Number.isFinite(Number(rate.request_count))) {
      return contactReply(request, { success: false, error: "Contact service is temporarily unavailable." }, 503, headers);
    }
    if (Number(rate.request_count) > 5) {
      return contactReply(request, { success: false, error: "Too many messages. Please try again later." }, 429, headers);
    }

    await env.DB.prepare(`
      INSERT INTO website_contact_messages
        (project_id, sender_name, sender_email, message, ip_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(projectId, name, email, message, ipHash, new Date().toISOString()).run();

    return contactReply(request, { success: true, message: "Your message has been sent to the website owner." }, 201, headers);
  } catch (error) {
    const status = error?.message === "REQUEST_TOO_LARGE" ? 413 :
      error?.message === "INVALID_JSON" ? 400 : 500;
    if (status === 500) console.error("WEBSITE_CONTACT_SUBMIT_ERROR:", error?.message || "Unknown error");
    return contactReply(request, {
      success: false,
      error: status === 413 ? "Request is too large." :
        status === 400 ? "Invalid request." : "Could not submit your message. Please try again."
    }, status, headers);
  }
}
