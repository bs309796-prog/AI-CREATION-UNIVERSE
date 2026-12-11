import { validProjectId, sha256Hex, constantTimeEqual, readContactBody, previewDatabaseIsolated, previewDatabaseIsolationError } from "./_contact.js";

const RELEASE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function reply(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

async function readBody(request) {
  try {
    return { body: await readContactBody(request, 8 * 1024) };
  } catch (error) {
    return error?.message === "REQUEST_TOO_LARGE"
      ? { error: "Rollback request is too large.", status: 413 }
      : { error: "Invalid rollback request.", status: 400 };
  }
}

export async function onRequestPost({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return reply(previewDatabaseIsolationError(), 503);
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
    const action = String(body.action || "rollback");
    const releaseId = String(body.releaseId || "");
    if (!validProjectId(projectId) || !/^[A-Za-z0-9_-]{40,64}$/.test(ownerKey) ||
        !["list", "rollback"].includes(action)) {
      return reply({ success: false, error: "Valid Website ID, Owner Key, and rollback action are required." }, 400);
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

    // Require archive timestamp migration before listing or restoring releases.
    await env.DB.prepare("SELECT archived_at FROM website_site_releases LIMIT 1").first();

    if (action === "list") {
      const current = await env.DB.prepare(`
        SELECT current_release_id
        FROM website_site_settings
        WHERE project_id = ?
        LIMIT 1
      `).bind(projectId).first();
      const rows = await env.DB.prepare(`
        SELECT release_id, status, created_at, archived_at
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
          createdAt: row.created_at,
          archivedAt: row.archived_at || null
        }))
      });
    }

    if (!RELEASE_ID_PATTERN.test(releaseId)) {
      return reply({ success: false, error: "A valid release ID is required." }, 400);
    }

    if (!env?.SITE_ASSETS || typeof env.SITE_ASSETS.head !== "function") {
      return reply({ success: false, error: "Shared website asset storage is not configured." }, 503);
    }

    const cleanupLock = await env.DB.prepare(`
      SELECT locked_at
      FROM website_site_release_cleanup
      WHERE project_id = ? AND release_id = ?
      LIMIT 1
    `).bind(projectId, releaseId).first();
    if (cleanupLock) {
      return reply({ success: false, error: "This release is being removed by scheduled retention cleanup and can no longer be restored." }, 409);
    }

    const release = await env.DB.prepare(`
      SELECT status, manifest_json
      FROM website_site_releases
      WHERE project_id = ? AND release_id = ?
      LIMIT 1
    `).bind(projectId, releaseId).first();
    if (!release) return reply({ success: false, error: "That website release was not found." }, 404);
    if (release.status !== "archived" && release.status !== "published") {
      return reply({ success: false, error: "Only a completed published or archived release can be restored." }, 409);
    }

    let manifest;
    try {
      manifest = JSON.parse(release.manifest_json || "null");
    } catch {
      manifest = null;
    }
    if (!Array.isArray(manifest) || manifest.length < 1 || manifest.length > 100 ||
        !manifest.some(file => file?.path === "index.html") ||
        manifest.some(file =>
          !file || typeof file.path !== "string" ||
          !/^[A-Za-z0-9._/-]{1,200}$/.test(file.path) ||
          file.path.startsWith("/") ||
          file.path.split("/").some(part => !part || part === "." || part === "..")
        )) {
      return reply({ success: false, error: "The selected release manifest is invalid or incomplete." }, 409);
    }

    const assetChecks = await Promise.all(manifest.map(async file => {
      const key = `sites/${projectId}/releases/${releaseId}/${file.path}`;
      try {
        return await env.SITE_ASSETS.head(key);
      } catch {
        return null;
      }
    }));
    if (assetChecks.some(asset => !asset)) {
      return reply({ success: false, error: "This release is missing one or more stored files and cannot be restored." }, 409);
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
    const now = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare(`
        UPDATE website_site_releases
        SET status = 'archived', archived_at = ?
        WHERE project_id = ? AND status = 'published'
          AND NOT EXISTS (
            SELECT 1 FROM website_site_release_cleanup
            WHERE project_id = ? AND release_id = ?
          )
      `).bind(now, projectId, projectId, releaseId),
      env.DB.prepare(`
        UPDATE website_site_releases
        SET status = 'published', archived_at = NULL
        WHERE project_id = ? AND release_id = ? AND status IN ('archived', 'published')
          AND NOT EXISTS (
            SELECT 1 FROM website_site_release_cleanup
            WHERE project_id = ? AND release_id = ?
          )
      `).bind(projectId, releaseId, projectId, releaseId),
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

    // Confirm the requested release is still the active pointer after the atomic
    // batch. A concurrent publish/rollback may have won after the preflight reads.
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
      return reply({
        success: false,
        error: "Another publish or rollback changed the active website. Refresh release history and try again."
      }, 409);
    }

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
