import { validProjectId, sha256Hex, constantTimeEqual } from "./_contact.js";

const RELEASE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function reply(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

async function readBody(request) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > 8 * 1024) return { error: "Rollback request is too large.", status: 413 };
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 8 * 1024) {
    return { error: "Rollback request is too large.", status: 413 };
  }
  try {
    return { body: JSON.parse(raw) };
  } catch {
    return { error: "Invalid rollback request.", status: 400 };
  }
}

export async function onRequestGet({ request, env }) {
  if (env?.SHARED_HOSTING_ENABLED !== "true") {
    return reply({ success: false, error: "Shared hosting release history is disabled." }, 404);
  }
  if (!env?.DB) return reply({ success: false, error: "Shared hosting database is not configured." }, 503);

  const url = new URL(request.url);
  const projectId = String(url.searchParams.get("projectId") || "");
  const ownerKey = String(url.searchParams.get("ownerKey") || "");
  if (!validProjectId(projectId) || !/^[A-Za-z0-9_-]{40,64}$/.test(ownerKey)) {
    return reply({ success: false, error: "Valid Website ID and private Owner Key are required." }, 400);
  }

  try {
    const owner = await env.DB.prepare(`
      SELECT owner_key_hash
      FROM website_cloud_projects
      WHERE project_id = ?
      LIMIT 1
    `).bind(projectId).first();
    if (!owner) return reply({ success: false, error: "Cloud project not found." }, 404);
    const suppliedHash = await sha256Hex(ownerKey);
    if (!constantTimeEqual(owner.owner_key_hash, suppliedHash)) {
      return reply({ success: false, error: "Owner authentication failed." }, 401);
    }

    const current = await env.DB.prepare(`
      SELECT current_release_id
      FROM website_site_settings
      WHERE project_id = ?
      LIMIT 1
    `).bind(projectId).first();
    const rows = await env.DB.prepare(`
      SELECT release_id, status, created_at
      FROM website_site_releases
      WHERE project_id = ? AND status IN ('published', 'archived')
      ORDER BY created_at DESC
      LIMIT 20
    `).bind(projectId).all();
    return reply({
      success: true,
      currentReleaseId: current?.current_release_id || "",
      releases: (rows.results || []).map(row => ({
        releaseId: row.release_id,
        status: row.status,
        createdAt: row.created_at
      }))
    });
  } catch {
    return reply({ success: false, error: "Shared website release history is unavailable. Check the D1 migration." }, 503);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    if (env?.SHARED_HOSTING_ENABLED !== "true") {
      return reply({ success: false, error: "Shared hosting rollback is disabled." }, 404);
    }
    if (!env?.DB) {
      return reply({ success: false, error: "Shared hosting database is not configured." }, 503);
    }

    const parsed = await readBody(request);
    if (parsed.error) return reply({ success: false, error: parsed.error }, parsed.status);
    const body = parsed.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return reply({ success: false, error: "Request must be a JSON object." }, 400);
    }

    const projectId = String(body.projectId || "");
    const ownerKey = String(body.ownerKey || "");
    const releaseId = String(body.releaseId || "");
    if (!validProjectId(projectId) || !/^[A-Za-z0-9_-]{40,64}$/.test(ownerKey) ||
        !RELEASE_ID_PATTERN.test(releaseId)) {
      return reply({ success: false, error: "Valid Website ID, Owner Key, and release ID are required." }, 400);
    }

    const owner = await env.DB.prepare(`
      SELECT owner_key_hash
      FROM website_cloud_projects
      WHERE project_id = ?
      LIMIT 1
    `).bind(projectId).first();
    if (!owner) return reply({ success: false, error: "Cloud project not found." }, 404);
    const suppliedHash = await sha256Hex(ownerKey);
    if (!constantTimeEqual(owner.owner_key_hash, suppliedHash)) {
      return reply({ success: false, error: "Owner authentication failed." }, 401);
    }

    const release = await env.DB.prepare(`
      SELECT status
      FROM website_site_releases
      WHERE project_id = ? AND release_id = ?
      LIMIT 1
    `).bind(projectId, releaseId).first();
    if (!release) return reply({ success: false, error: "That website release was not found." }, 404);
    if (release.status !== "archived" && release.status !== "published") {
      return reply({ success: false, error: "Only a completed published or archived release can be restored." }, 409);
    }

    const domain = await env.DB.prepare(`
      SELECT hostname
      FROM website_site_domains
      WHERE project_id = ?
        AND domain_type = 'platform'
        AND verification_status = 'verified'
        AND tls_status = 'active'
        AND is_primary = 1
      LIMIT 1
    `).bind(projectId).first();
    if (!domain?.hostname) {
      return reply({ success: false, error: "No active platform hostname is available for this website." }, 409);
    }

    const current = await env.DB.prepare(`
      SELECT current_release_id
      FROM website_site_settings
      WHERE project_id = ?
      LIMIT 1
    `).bind(projectId).first();
    if (!current) return reply({ success: false, error: "Published website settings were not found." }, 404);
    if (current.current_release_id === releaseId) {
      return reply({
        success: true,
        releaseId,
        url: `https://${domain.hostname}`,
        unchanged: true,
        message: "That release is already active."
      });
    }

    const now = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare(`
        UPDATE website_site_releases
        SET status = 'archived'
        WHERE project_id = ? AND status = 'published'
      `).bind(projectId),
      env.DB.prepare(`
        UPDATE website_site_releases
        SET status = 'published'
        WHERE project_id = ? AND release_id = ? AND status = 'archived'
      `).bind(projectId, releaseId),
      env.DB.prepare(`
        UPDATE website_site_settings
        SET current_release_id = ?, site_status = 'published', updated_at = ?
        WHERE project_id = ?
          AND EXISTS (
            SELECT 1 FROM website_site_releases
            WHERE project_id = ? AND release_id = ? AND status = 'published'
          )
      `).bind(releaseId, now, projectId, projectId, releaseId)
    ]);

    return reply({
      success: true,
      releaseId,
      url: `https://${domain.hostname}`,
      restoredAt: now,
      message: "The selected immutable website release is now active."
    });
  } catch (error) {
    console.error("SHARED_WEBSITE_ROLLBACK_ERROR:", error?.message || "Unknown error");
    return reply({ success: false, error: "Shared website rollback failed. Check the D1 migration and try again." }, 502);
  }
}
