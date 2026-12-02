import {
  validProjectId,
  readContactBody,
  sha256Hex,
  constantTimeEqual,
  previewDatabaseIsolated,
  previewDatabaseIsolationError
} from "./_contact.js";

const API_BASE = "https://api.cloudflare.com/client/v4";
const FAILED_TLS = new Set([
  "expired", "deleted", "validation_timed_out", "issuance_timed_out",
  "deployment_timed_out", "initializing_timed_out", "deletion_timed_out", "inactive"
]);

function reply(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

function normalizeHostname(value) {
  const hostname = String(value || "").trim().toLowerCase().replace(/\.$/, "");
  if (!hostname || hostname.length > 253 || hostname.includes("://") ||
      hostname.includes("/") || hostname.includes(":") || hostname.includes("@")) return "";
  if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(hostname)) return "";
  return hostname;
}

function mapStatuses(result) {
  const hostnameStatus = String(result?.status || "pending").toLowerCase();
  const sslStatus = String(result?.ssl?.status || "pending_validation").toLowerCase();
  return {
    verificationStatus: hostnameStatus === "active" ? "verified" :
      ["pending", "initializing", "pending_validation"].includes(hostnameStatus) ? "pending" : "failed",
    tlsStatus: sslStatus === "active" ? "active" : FAILED_TLS.has(sslStatus) ? "failed" : "pending",
    hostnameStatus,
    sslStatus
  };
}

async function cloudflareRequest(env, path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) {
    const detail = Array.isArray(data.errors)
      ? data.errors.map(item => item.message).filter(Boolean).join("; ")
      : "";
    throw new Error(detail || `Cloudflare custom-hostname API failed (HTTP ${response.status}).`);
  }
  return data.result;
}

async function readBody(request) {
  try {
    const body = await readContactBody(request, 8 * 1024);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return { error: "Request body must be a JSON object.", status: 400 };
    }
    return { body };
  } catch (error) {
    return error?.message === "REQUEST_TOO_LARGE"
      ? { error: "Custom-domain request is too large.", status: 413 }
      : { error: "Invalid custom-domain request.", status: 400 };
  }
}

function readiness(env) {
  const zoneId = String(env?.CLOUDFLARE_ZONE_ID || "");
  const token = String(env?.CLOUDFLARE_API_TOKEN || "");
  const cnameTarget = normalizeHostname(env?.SHARED_HOSTING_CNAME_TARGET);
  const enabled = env?.SHARED_HOSTING_ENABLED === "true";
  const creationEnabled = env?.SHARED_CUSTOM_DOMAINS_ENABLED === "true";
  return {
    enabled,
    creationEnabled,
    ready: enabled && /^[a-f0-9]{32}$/i.test(zoneId) && Boolean(token) && Boolean(cnameTarget) && Boolean(env?.DB),
    cnameTarget
  };
}

async function getOwnedDomain(env, projectId, hostname) {
  return env.DB.prepare(`
    SELECT hostname, provider_hostname_id, verification_status, tls_status,
           is_primary, ownership_verification_json, ssl_validation_json
    FROM website_site_domains
    WHERE hostname = ? AND project_id = ? AND domain_type = 'custom'
    LIMIT 1
  `).bind(hostname, projectId).first();
}

async function persistProviderState(env, projectId, hostname, providerId, result, isNew = false) {
  const statuses = mapStatuses(result);
  const ownership = result?.ownership_verification || null;
  const sslRecords = result?.ssl?.validation_records || result?.ssl?.validation_records || [];
  const now = new Date().toISOString();
  if (isNew) {
    await env.DB.prepare(`
      INSERT INTO website_site_domains
        (hostname, project_id, domain_type, verification_status, tls_status,
         is_primary, created_at, verified_at, provider_hostname_id,
         ownership_verification_json, ssl_validation_json, updated_at)
      VALUES (?, ?, 'custom', ?, ?, 0, ?, ?, ?, ?, ?, ?)
    `).bind(
      hostname, projectId, statuses.verificationStatus, statuses.tlsStatus,
      now, statuses.verificationStatus === "verified" ? now : null,
      providerId, ownership ? JSON.stringify(ownership) : null,
      Array.isArray(sslRecords) ? JSON.stringify(sslRecords) : null, now
    ).run();
  } else {
    await env.DB.prepare(`
      UPDATE website_site_domains
      SET verification_status = ?, tls_status = ?,
          verified_at = CASE WHEN ? = 'verified' THEN COALESCE(verified_at, ?) ELSE NULL END,
          ownership_verification_json = ?,
          ssl_validation_json = ?,
          updated_at = ?
      WHERE hostname = ? AND project_id = ? AND provider_hostname_id = ?
    `).bind(
      statuses.verificationStatus, statuses.tlsStatus, statuses.verificationStatus, now,
      ownership ? JSON.stringify(ownership) : null,
      Array.isArray(sslRecords) ? JSON.stringify(sslRecords) : null,
      now, hostname, projectId, providerId
    ).run();
  }
  return {
    domain: hostname,
    providerStatus: statuses.hostnameStatus,
    status: statuses.verificationStatus,
    tlsStatus: statuses.tlsStatus,
    isPrimary: false,
    ownershipVerification: ownership,
    sslValidationRecords: Array.isArray(sslRecords) ? sslRecords : [],
    verificationErrors: Array.isArray(result?.verification_errors) ? result.verification_errors : [],
    sslErrors: Array.isArray(result?.ssl?.validation_errors) ? result.ssl.validation_errors : []
  };
}

export async function onRequestGet({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return reply(previewDatabaseIsolationError(), 503);
  const state = readiness(env);
  let schemaReady = false;
  if (state.ready) {
    try {
      await env.DB.prepare("SELECT provider_hostname_id, ownership_verification_json, ssl_validation_json, updated_at FROM website_site_domains LIMIT 1").first();
      schemaReady = true;
    } catch {}
  }
  const ready = state.ready && schemaReady;
  return reply({
    success: ready,
    enabled: state.enabled,
    creationEnabled: state.creationEnabled,
    ready,
    cnameTarget: state.cnameTarget,
    message: !state.enabled
      ? "Shared hosting is disabled. Existing Pages custom domains are unaffected."
      : ready && !state.creationEnabled
        ? "Existing shared custom domains can still be checked or removed; new domain connections are disabled."
        : ready
          ? "Cloudflare for SaaS custom-hostname credentials and migration 0008 are configured."
          : state.ready
            ? "Apply shared custom-domain migration 0008 before using this feature."
            : "Configure CLOUDFLARE_ZONE_ID, CLOUDFLARE_API_TOKEN, and SHARED_HOSTING_CNAME_TARGET before enabling shared custom domains."
  }, state.enabled && !ready ? 503 : 200);
}

export async function onRequestPost({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return reply(previewDatabaseIsolationError(), 503);
  try {
    const state = readiness(env);
    if (!state.enabled) return reply({ success: false, error: "Shared hosting is disabled." }, 404);
    if (!state.ready || !env?.DB) {
      return reply({ success: false, error: "Shared custom-domain credentials, D1, or CNAME target are not configured." }, 503);
    }
    try {
      await env.DB.prepare("SELECT provider_hostname_id, ownership_verification_json, ssl_validation_json, updated_at FROM website_site_domains LIMIT 1").first();
    } catch {
      return reply({ success: false, error: "Apply shared custom-domain migration 0008 before using this feature." }, 503);
    }

    const parsed = await readBody(request);
    if (parsed.error) return reply({ success: false, error: parsed.error }, parsed.status);
    const body = parsed.body;
    const projectId = String(body.projectId || "");
    const ownerKey = String(body.ownerKey || "");
    const action = String(body.action || "add");
    const hostname = normalizeHostname(body.domain);
    if (!validProjectId(projectId) || !/^[A-Za-z0-9_-]{40,64}$/.test(ownerKey)) {
      return reply({ success: false, error: "Valid Website ID and private Owner Key are required." }, 400);
    }
    if (!["add", "status", "retry", "remove", "primary"].includes(action)) {
      return reply({ success: false, error: "Unsupported custom-domain action." }, 400);
    }
    if (["add", "primary"].includes(action) && !state.creationEnabled) {
      return reply({ success: false, error: "New shared custom-domain connections and primary-domain changes are disabled. Existing domains can still be checked or removed." }, 404);
    }
    if (!hostname) return reply({ success: false, error: "Enter a valid hostname, for example www.example.com." }, 400);

    const owner = await env.DB.prepare(`
      SELECT owner_key_hash FROM website_cloud_projects WHERE project_id = ? LIMIT 1
    `).bind(projectId).first();
    if (!owner) return reply({ success: false, error: "Save this website to Cloud before connecting a custom domain." }, 404);
    const suppliedHash = await sha256Hex(ownerKey);
    if (!constantTimeEqual(owner.owner_key_hash, suppliedHash)) {
      return reply({ success: false, error: "Owner authentication failed." }, 401);
    }

    const site = await env.DB.prepare(`
      SELECT site_status FROM website_site_settings WHERE project_id = ? LIMIT 1
    `).bind(projectId).first();
    if (!site || site.site_status !== "published") {
      return reply({ success: false, error: "Publish this website on shared hosting before adding a custom domain." }, 409);
    }

    const baseDomain = normalizeHostname(env.SHARED_HOSTING_DOMAIN);
    if (hostname === baseDomain || hostname.endsWith(`.${baseDomain}`) ||
        hostname === state.cnameTarget || hostname.endsWith(`.${state.cnameTarget}`) || hostname.endsWith(`.pages.dev`)) {
      return reply({ success: false, error: "This hostname is reserved for platform hosting and cannot be connected as a customer domain." }, 400);
    }

    const zoneId = String(env.CLOUDFLARE_ZONE_ID);
    const providerPath = `/zones/${zoneId}/custom_hostnames`;
    const existing = await getOwnedDomain(env, projectId, hostname);

    if (action === "add") {
      if (existing?.provider_hostname_id) {
        const result = await cloudflareRequest(env, `${providerPath}/${encodeURIComponent(existing.provider_hostname_id)}`);
        const saved = await persistProviderState(env, projectId, hostname, existing.provider_hostname_id, result, false);
        saved.isPrimary = Boolean(existing.is_primary);
        return reply({ success: true, ...saved, cnameTarget: state.cnameTarget, message: "Existing custom-domain verification status refreshed." });
      }
      const conflict = await env.DB.prepare(`
        SELECT project_id FROM website_site_domains WHERE hostname = ? LIMIT 1
      `).bind(hostname).first();
      if (conflict && conflict.project_id !== projectId) {
        return reply({ success: false, error: "This hostname is already connected to another website." }, 409);
      }
      const domainCount = await env.DB.prepare(`
        SELECT COUNT(*) AS total FROM website_site_domains
        WHERE project_id = ? AND domain_type = 'custom'
      `).bind(projectId).first();
      if (Number(domainCount?.total || 0) >= 5) {
        return reply({ success: false, error: "This website has reached the limit of five custom domains." }, 429);
      }
      const result = await cloudflareRequest(env, providerPath, {
        method: "POST",
        body: JSON.stringify({
          hostname,
          ssl: { method: "txt", type: "dv", settings: { min_tls_version: "1.2", http2: "on", tls_1_3: "on" } }
        })
      });
      let saved;
      try {
        saved = await persistProviderState(env, projectId, hostname, result.id, result, true);
      } catch (storageError) {
        // Compensate if Cloudflare created the hostname but D1 could not persist
        // its provider ID; otherwise a retry could create an orphaned duplicate.
        try {
          await cloudflareRequest(env, `${providerPath}/${encodeURIComponent(result.id)}`, { method: "DELETE" });
        } catch (cleanupError) {
          console.error("SHARED_DOMAIN_CREATE_COMPENSATION_FAILED:", {
            hostname,
            providerHostnameId: result.id,
            error: cleanupError?.message || "Unknown cleanup error"
          });
        }
        throw storageError;
      }
      return reply({
        success: true, ...saved, cnameTarget: state.cnameTarget,
        message: "Custom hostname registered. Add the ownership TXT and certificate validation records, then refresh status."
      }, 201);
    }

    if (!existing?.provider_hostname_id) {
      return reply({ success: false, error: "This custom domain is not registered to this website." }, 404);
    }
    const providerId = existing.provider_hostname_id;
    const itemPath = `${providerPath}/${encodeURIComponent(providerId)}`;

    if (action === "status" || action === "retry") {
      let current = await cloudflareRequest(env, itemPath);
      if (action === "retry") {
        if (!current?.ssl || typeof current.ssl !== "object") {
          return reply({ success: false, error: "Cloudflare has not returned the current certificate settings yet. Refresh status first." }, 409);
        }
        current = await cloudflareRequest(env, itemPath, {
          method: "PATCH",
          body: JSON.stringify({ ssl: current.ssl })
        });
      }
      const saved = await persistProviderState(env, projectId, hostname, providerId, current, false);
      saved.isPrimary = Boolean(existing.is_primary);
      return reply({
        success: true, ...saved, cnameTarget: state.cnameTarget,
        message: action === "retry" ? "Cloudflare domain and certificate validation was asked to retry." : "Latest custom-domain and certificate status loaded."
      });
    }

    if (action === "primary") {
      if (existing.verification_status !== "verified" || existing.tls_status !== "active") {
        return reply({ success: false, error: "A custom domain can become primary only after hostname verification and TLS are both active." }, 409);
      }
      const platform = await env.DB.prepare(`
        SELECT hostname FROM website_site_domains
        WHERE project_id = ? AND domain_type = 'platform' AND verification_status = 'verified' AND tls_status = 'active'
        LIMIT 1
      `).bind(projectId).first();
      await env.DB.batch([
        env.DB.prepare("UPDATE website_site_domains SET is_primary = 0 WHERE project_id = ?").bind(projectId),
        env.DB.prepare("UPDATE website_site_domains SET is_primary = 1 WHERE hostname = ? AND project_id = ? AND domain_type = 'custom'").bind(hostname, projectId)
      ]);
      return reply({
        success: true, domain: hostname, status: "verified", tlsStatus: "active",
        isPrimary: true, fallbackPlatformDomain: platform?.hostname || "",
        cnameTarget: state.cnameTarget, message: "Custom domain is now the primary hostname for this website."
      });
    }

    let deleted;
    try {
      deleted = await cloudflareRequest(env, itemPath, { method: "DELETE" });
    } catch (deleteError) {
      // Make removal retryable if Cloudflare already deleted the hostname but
      // the D1 cleanup in an earlier request did not finish.
      if (!/HTTP 404/.test(String(deleteError?.message || ""))) throw deleteError;
      deleted = { alreadyAbsent: true };
    }
    const platform = await env.DB.prepare(`
      SELECT hostname FROM website_site_domains
      WHERE project_id = ? AND domain_type = 'platform' AND verification_status = 'verified' AND tls_status = 'active'
      LIMIT 1
    `).bind(projectId).first();
    const statements = [
      env.DB.prepare("DELETE FROM website_site_domains WHERE hostname = ? AND project_id = ? AND domain_type = 'custom'").bind(hostname, projectId)
    ];
    if (existing.is_primary && platform?.hostname) {
      statements.push(env.DB.prepare("UPDATE website_site_domains SET is_primary = 1 WHERE hostname = ? AND project_id = ?").bind(platform.hostname, projectId));
    }
    await env.DB.batch(statements);
    return reply({
      success: true, domain: hostname, removed: true,
      platformDomain: platform?.hostname || "",
      providerResult: deleted || null,
      message: "Custom domain removed. The shared platform hostname remains available. Remove the old CNAME and Cloudflare validation TXT records from the domain's DNS provider."
    });
  } catch (error) {
    const message = String(error?.message || "");
    if (/UNIQUE constraint failed: website_site_domains\.hostname/i.test(message)) {
      return reply({ success: false, error: "This hostname was connected to another website at the same time. Refresh and try again." }, 409);
    }
    console.error("SHARED_CUSTOM_DOMAIN_ERROR:", message || "Unknown error");
    return reply({ success: false, error: message || "Custom-domain management failed." }, 502);
  }
}
