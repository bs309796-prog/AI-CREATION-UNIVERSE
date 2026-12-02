import {
  validProjectId,
  readContactBody,
  sha256Hex,
  constantTimeEqual,
  previewDatabaseIsolated,
  previewDatabaseIsolationError
} from "./_contact.js";

const API_BASE = "https://api.cloudflare.com/client/v4";

function reply(data, status = 200, extraHeaders = {}) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", ...extraHeaders }
  });
}

function getPagesProjectName(_projectName, projectId) {
  return `acu-site-${projectId.replace(/-/g, "").slice(0, 8)}`;
}

function normalizeDomain(value) {
  const domain = String(value || "").trim().toLowerCase().replace(/\.$/, "");
  if (domain.length > 253 || domain.includes("://") || domain.includes("/") || domain.includes(":")) return "";
  if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)) return "";
  if (domain === "pages.dev" || domain.endsWith(".pages.dev")) return "";
  return domain;
}

export async function onRequestPost({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return reply(previewDatabaseIsolationError(), 503);
  try {
    const accountId = String(env?.CLOUDFLARE_ACCOUNT_ID || "");
    const apiToken = String(env?.CLOUDFLARE_API_TOKEN || "");
    if (!/^[a-f0-9]{32}$/i.test(accountId) || !apiToken || !env?.DB) {
      return reply({ success: false, error: "Cloudflare Pages API credentials and D1 binding must be configured." }, 503);
    }

    const body = await readContactBody(request, 8 * 1024);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return reply({ success: false, error: "Request body must be a JSON object." }, 400);
    }
    const projectId = String(body?.projectId || "");
    const ownerKey = String(body?.ownerKey || "");
    const domain = normalizeDomain(body?.domain);
    if (!validProjectId(projectId) || !/^[A-Za-z0-9_-]{40,64}$/.test(ownerKey)) {
      return reply({ success: false, error: "Valid Website ID and private Owner Key are required." }, 400);
    }
    if (!domain) {
      return reply({ success: false, error: "Enter a valid domain name only, for example shop.example.com." }, 400);
    }

    const owner = await env.DB.prepare(
      "SELECT owner_key_hash FROM website_cloud_projects WHERE project_id = ? LIMIT 1"
    ).bind(projectId).first();
    if (!owner) return reply({ success: false, error: "Save and publish this project first." }, 404);
    const suppliedHash = await sha256Hex(ownerKey);
    if (!constantTimeEqual(owner.owner_key_hash, suppliedHash)) {
      return reply({ success: false, error: "Owner authentication failed." }, 401);
    }

    const projectName = getPagesProjectName(body.projectName, projectId);
    const endpoint = `${API_BASE}/accounts/${accountId}/pages/projects/${projectName}/domains`;
    const action = String(body.action || "add");
    if (!["add", "status", "retry", "remove"].includes(action)) {
      return reply({ success: false, error: "Unsupported custom-domain action." }, 400);
    }
    const requestUrl = action === "add"
      ? endpoint
      : `${endpoint}/${encodeURIComponent(domain)}`;
    const response = await fetch(requestUrl, {
      method: action === "add" ? "POST" : action === "retry" ? "PATCH" : action === "remove" ? "DELETE" : "GET",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        ...(action === "add" ? { "Content-Type": "application/json" } : {})
      },
      ...(action === "add" ? { body: JSON.stringify({ name: domain }) } : {})
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) {
      const detail = Array.isArray(data.errors)
        ? data.errors.map(item => item.message).filter(Boolean).join("; ")
        : "";
      const error = detail || `Cloudflare rejected the domain (HTTP ${response.status}).`;
      if (response.status === 429) {
        const retryAfter = response.headers.get("Retry-After") || "";
        const headers = /^\d{1,4}$/.test(retryAfter)
          ? { "Retry-After": retryAfter }
          : {};
        return reply({
          success: false,
          error: detail || "Cloudflare is rate limiting domain requests. Please wait before trying again."
        }, 429, headers);
      }
      if (response.status >= 500) {
        return reply({
          success: false,
          error: "Cloudflare is temporarily unavailable. Please try the domain request again shortly."
        }, 503);
      }
      return reply({ success: false, error }, response.status === 400 ? 400 : 502);
    }

    if (action === "remove") {
      return reply({
        success: true,
        domain,
        status: "removed",
        message: "Custom domain removed from this Cloudflare Pages project. The Pages website remains published."
      });
    }

    const result = data.result;
    const confirmedDomain = normalizeDomain(result?.name);
    const domainStatus = String(result?.status || "").toLowerCase();
    const allowedDomainStatuses = new Set([
      "initializing", "pending", "active", "deactivated", "blocked", "error"
    ]);
    if (!result || typeof result !== "object" || Array.isArray(result) ||
        !confirmedDomain || confirmedDomain !== domain ||
        !allowedDomainStatuses.has(domainStatus)) {
      return reply({
        success: false,
        error: "Cloudflare returned an incomplete, mismatched, or unrecognized domain record. The custom domain status was not confirmed."
      }, 502);
    }
    return reply({
      success: true,
      domain: confirmedDomain,
      status: domainStatus,
      validation: result.validation_data || null,
      verification: result.verification_data || null,
      pagesProject: projectName,
      cnameTarget: `${projectName}.pages.dev`,
      message: action === "status"
        ? "Latest custom-domain verification status loaded."
        : action === "retry"
          ? "Cloudflare has been asked to retry custom-domain validation."
          : "Custom domain added to Cloudflare Pages. Complete any DNS verification shown below; HTTPS activates after Cloudflare validates the domain."
    });
  } catch (error) {
    const status = error?.message === "REQUEST_TOO_LARGE" ? 413 :
      error?.message === "INVALID_JSON" ? 400 : 502;
    if (status === 502) console.error("WEBSITE_CUSTOM_DOMAIN_ERROR:", error?.message || "Unknown error");
    return reply({
      success: false,
      error: status === 413 ? "Request is too large." :
        status === 400 ? "Request body must be valid JSON." :
          "Could not add the custom domain. Check the domain and Cloudflare Pages permissions."
    }, status);
  }
}
