import { validProjectId, sha256Hex, constantTimeEqual, readContactBody, previewDatabaseIsolated, previewDatabaseIsolationError } from "./_contact.js";
import { consumeSharedPublishQuota } from "./_shared-publish-quota.js";

const MAX_BODY_BYTES = 20 * 1024 * 1024;
const MAX_FILES = 100;

function reply(data, status = 200, extraHeaders = {}) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...extraHeaders }
  });
}

function getContentType(path) {
  const ext = path.split(".").pop().toLowerCase();
  return ({
    html: "text/html; charset=utf-8",
    css: "text/css; charset=utf-8",
    js: "text/javascript; charset=utf-8",
    json: "application/json; charset=utf-8",
    xml: "application/xml; charset=utf-8",
    txt: "text/plain; charset=utf-8",
    svg: "image/svg+xml",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    gif: "image/gif",
    ico: "image/x-icon",
    woff: "font/woff",
    woff2: "font/woff2",
    pdf: "application/pdf"
  })[ext] || "application/octet-stream";
}

function validatePath(value) {
  const path = String(value || "");
  if (!/^[A-Za-z0-9._/-]{1,200}$/.test(path) || path.startsWith("/") ||
      path.split("/").some(part => !part || part === "." || part === "..")) {
    return "";
  }
  if (path === "api" || path.startsWith("api/")) return "";
  return path;
}

async function readBody(request) {
  try {
    return { body: await readContactBody(request, MAX_BODY_BYTES) };
  } catch (error) {
    return error?.message === "REQUEST_TOO_LARGE"
      ? { error: "Website upload exceeds the 20 MB publishing limit.", status: 413 }
      : { error: "Invalid shared publish request.", status: 400 };
  }
}

export async function onRequestGet({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return reply(previewDatabaseIsolationError(), 503);
  const enabled = env?.SHARED_HOSTING_ENABLED === "true";
  const baseDomain = String(env?.SHARED_HOSTING_DOMAIN || "").trim().toLowerCase().replace(/^\.+|\.+$/g, "");
  const validDomain = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(baseDomain);
  let schemaReady = false;
  if (enabled && env?.DB && env?.SITE_ASSETS && validDomain) {
    try {
      await env.DB.prepare("SELECT project_id FROM website_cloud_projects LIMIT 1").first();
      await env.DB.prepare("SELECT project_id FROM website_cloud_project_versions LIMIT 1").first();
      await env.DB.prepare("SELECT project_id FROM website_contact_owners LIMIT 1").first();
      await env.DB.prepare("SELECT id FROM website_contact_messages LIMIT 1").first();
      await env.DB.prepare("SELECT project_id FROM website_contact_rate_limits LIMIT 1").first();
      await env.DB.prepare("SELECT project_id FROM website_site_releases LIMIT 1").first();
      await env.DB.prepare("SELECT project_id FROM website_site_settings LIMIT 1").first();
      await env.DB.prepare("SELECT hostname FROM website_site_domains LIMIT 1").first();
      await env.DB.prepare("SELECT project_id FROM website_shared_publish_limits LIMIT 1").first();
      await env.DB.prepare("SELECT project_id FROM website_site_release_cleanup LIMIT 1").first();
      await env.DB.prepare("SELECT archived_at FROM website_site_releases LIMIT 1").first();
      schemaReady = true;
    } catch {
      schemaReady = false;
    }
  }
  const ready = enabled && Boolean(env?.DB && env?.SITE_ASSETS && validDomain && schemaReady);
  const status = !enabled ? "disabled" : ready ? "ready" : "configuration_required";
  return reply({
    success: ready,
    enabled,
    ready,
    status,
    baseDomain: validDomain ? baseDomain : "",
    message: !enabled
      ? "Shared hosting is disabled; the existing Pages publisher remains active."
      : ready
        ? "Shared hosting feature flag, D1, R2, and platform domain configuration are present."
        : "Shared hosting is enabled but requires DB, SITE_ASSETS, and a valid SHARED_HOSTING_DOMAIN binding."
  }, enabled && !ready ? 503 : 200);
}

export async function onRequestPost({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return reply(previewDatabaseIsolationError(), 503);
  let activationBatchCommitted = false;
  try {
    if (env?.SHARED_HOSTING_ENABLED !== "true") {
      return reply({ success: false, error: "Shared website publishing is disabled." }, 404);
    }
    const baseDomain = String(env?.SHARED_HOSTING_DOMAIN || "").trim().toLowerCase().replace(/^\.+|\.+$/g, "");
    if (!env?.DB || !env?.SITE_ASSETS ||
        !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(baseDomain)) {
      return reply({ success: false, error: "Shared website publishing is not fully configured." }, 503);
    }

    const parsed = await readBody(request);
    if (parsed.error) return reply({ success: false, error: parsed.error }, parsed.status);
    const body = parsed.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return reply({ success: false, error: "Request must be a JSON object." }, 400);
    }

    const projectId = String(body.projectId || "");
    const ownerKey = String(body.ownerKey || "");
    if (!validProjectId(projectId) || !/^[A-Za-z0-9_-]{40,64}$/.test(ownerKey)) {
      return reply({ success: false, error: "Valid Website ID and private Owner Key are required." }, 400);
    }

    const owner = await env.DB.prepare(`
      SELECT owner_key_hash
      FROM website_cloud_projects
      WHERE project_id = ?
      LIMIT 1
    `).bind(projectId).first();
    if (!owner) return reply({ success: false, error: "Save this project to Cloud before publishing." }, 404);
    const suppliedHash = await sha256Hex(ownerKey);
    if (!constantTimeEqual(owner.owner_key_hash, suppliedHash)) {
      return reply({ success: false, error: "Owner authentication failed." }, 401);
    }

    if (!Array.isArray(body.files) || body.files.length < 1 || body.files.length > MAX_FILES) {
      return reply({ success: false, error: "Publish requires between 1 and 100 website files." }, 400);
    }

    const platformSlug = `site-${projectId.toLowerCase()}`;
    const hostname = `${platformSlug}.${baseDomain}`;
    const existingDomain = await env.DB.prepare(`
      SELECT project_id
      FROM website_site_domains
      WHERE hostname = ?
      LIMIT 1
    `).bind(hostname).first();
    if (existingDomain && existingDomain.project_id !== projectId) {
      return reply({ success: false, error: "The generated platform hostname is already assigned." }, 409);
    }

    const releaseId = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const seen = new Set();
    const files = [];
    let totalBytes = 0;

    for (const file of body.files) {
      const path = validatePath(file?.path);
      if (!path || seen.has(path) || typeof file?.content !== "string") {
        return reply({ success: false, error: "A website file path is invalid, duplicated, or reserved." }, 400);
      }
      seen.add(path);
      const bytes = new TextEncoder().encode(file.content);
      totalBytes += bytes.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        return reply({ success: false, error: "Website upload exceeds the 20 MB publishing limit." }, 413);
      }
      files.push({
        path,
        bytes,
        size: bytes.byteLength,
        contentType: getContentType(path),
        sha256: await sha256Hex(file.content)
      });
    }

    if (!seen.has("index.html")) {
      return reply({ success: false, error: "The website release must include index.html." }, 400);
    }

    // Count authenticated publish attempts per project, not per caller IP, so rotating
    // client addresses cannot bypass the limit. Missing quota storage fails closed.
    const quota = await consumeSharedPublishQuota({
      db: env.DB,
      projectId
    });
    if (quota.unavailable) {
      return reply({ success: false, error: "Publishing protection is temporarily unavailable. Please try again later." }, 503);
    }
    if (!quota.allowed) {
      return reply({
        success: false,
        error: "This website has reached its publishing limit. Please try again after the hourly reset.",
        limit: quota.limit,
        remaining: quota.remaining,
        resetAt: quota.resetAt,
        retryAfterSeconds: quota.retryAfterSeconds
      }, 429, { "Retry-After": String(quota.retryAfterSeconds) });
    }

    const manifest = files.map(file => ({
      path: file.path,
      size: file.size,
      contentType: file.contentType,
      sha256: file.sha256
    }));
    await env.DB.prepare(`
      INSERT INTO website_site_releases
        (project_id, release_id, status, manifest_json, created_at)
      VALUES (?, ?, 'uploading', ?, ?)
    `).bind(projectId, releaseId, JSON.stringify(manifest), createdAt).run();

    const uploadedKeys = [];
    try {
      for (const file of files) {
        const key = `sites/${projectId}/releases/${releaseId}/${file.path}`;
        await env.SITE_ASSETS.put(key, file.bytes, {
          httpMetadata: { contentType: file.contentType },
          customMetadata: { sha256: file.sha256, releaseId }
        });
        uploadedKeys.push(key);
      }

      const statements = [
        env.DB.prepare(`
          UPDATE website_site_releases
          SET status = 'archived', archived_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
          WHERE project_id = ? AND status = 'published'
        `).bind(projectId),
        env.DB.prepare(`
          UPDATE website_site_releases
          SET status = 'published'
          WHERE project_id = ? AND release_id = ? AND status = 'uploading'
        `).bind(projectId, releaseId),
        env.DB.prepare(`
          INSERT INTO website_site_settings
            (project_id, current_release_id, site_status, platform_slug, updated_at)
          VALUES (?, ?, 'published', ?, ?)
          ON CONFLICT(project_id) DO UPDATE SET
            current_release_id = excluded.current_release_id,
            site_status = 'published',
            platform_slug = excluded.platform_slug,
            updated_at = excluded.updated_at
        `).bind(projectId, releaseId, platformSlug, new Date().toISOString()),
        env.DB.prepare(`
          INSERT INTO website_site_domains
            (hostname, project_id, domain_type, verification_status, tls_status, is_primary, created_at, verified_at)
          VALUES (?, ?, 'platform', 'verified', 'active', 1, ?, ?)
          ON CONFLICT(hostname) DO UPDATE SET
            project_id = CASE
              WHEN website_site_domains.project_id = excluded.project_id
                THEN website_site_domains.project_id
              ELSE NULL
            END,
            is_primary = 1
        `).bind(hostname, projectId, createdAt, createdAt)
      ];
      await env.DB.batch(statements);
      activationBatchCommitted = true;

      // A simultaneous publish/rollback may activate a different release after
      // this batch. Confirm our release is still the active pointer before
      // reporting this publish as successful.
      // Read from the D1 primary so read-after-write verification cannot be answered by a lagging replica.
    const verificationDb = typeof env.DB.withSession === "function"
      ? env.DB.withSession("first-primary")
      : env.DB;
    const activated = await verificationDb.prepare(`
      SELECT current_release_id
      FROM website_site_settings
      WHERE project_id = ?
      LIMIT 1
    `).bind(projectId).first();
      if (activated?.current_release_id !== releaseId) {
        // Keep this immutable release and its R2 objects for now. A concurrent
        // rollback may already have read this release's manifest and be checking
        // its objects; deleting them here could race with that rollback's commit.
        // Retention cleanup can remove inactive releases in a separate safe job.
        return reply({
          success: false,
          error: "Another publish or rollback changed the active website. Refresh release history and try again."
        }, 409);
      }
    } catch (error) {
      // Once the D1 activation batch commits, never delete the release objects:
      // the settings pointer may already reference them even if verification
      // subsequently fails or another operation wins the race.
      if (!activationBatchCommitted) {
        await Promise.all(uploadedKeys.map(async key => {
          try { await env.SITE_ASSETS.delete(key); } catch {}
        }));
        try {
          await env.DB.prepare(`
            UPDATE website_site_releases
            SET status = 'failed'
            WHERE project_id = ? AND release_id = ?
          `).bind(projectId, releaseId).run();
        } catch {}
      }
      throw error;
    }

    return reply({
      success: true,
      releaseId,
      url: `https://${hostname}`,
      hostname,
      fileCount: files.length,
      totalBytes,
      publishedAt: new Date().toISOString(),
      message: "A new immutable website release was uploaded and activated."
    }, 201);
  } catch (error) {
    console.error("SHARED_WEBSITE_PUBLISH_ERROR:", error?.message || "Unknown error");
    if (/website_site_domains\.project_id/i.test(String(error?.message || ""))) {
      return reply({
        success: false,
        error: "The generated platform hostname is already assigned to another website."
      }, 409);
    }
    if (activationBatchCommitted) {
      return reply({
        success: false,
        error: "The publish activation was committed, but its final status could not be confirmed. Refresh release history before retrying."
      }, 503);
    }
    return reply({
      success: false,
      error: error?.message || "Shared website publishing failed."
    }, 502);
  }
}
