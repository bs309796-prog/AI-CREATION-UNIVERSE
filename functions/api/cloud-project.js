import { getPlatformUser } from "./_platform-auth.js";
import {
  validProjectId,
  sha256Hex,
  constantTimeEqual,
  previewDatabaseIsolated,
  previewDatabaseIsolationError
} from "./_contact.js";

const MAX_PROJECT_BYTES = 1500 * 1024;
const MAX_VERSIONS = 20;


async function removeSharedSiteAssets(env, projectId) {
  if (!env?.SITE_ASSETS) {
    if (env?.SHARED_HOSTING_ENABLED === "true") {
      throw Object.assign(new Error("Shared hosting storage is unavailable. The project was not deleted."), { status: 503 });
    }
    // Even with the feature flag off, an older shared-hosted site may still have
    // tenant metadata and R2 objects. Never delete its D1 owner record blindly.
    try {
      const existing = await env.DB.prepare(`
        SELECT site_status
        FROM website_site_settings
        WHERE project_id = ?
        LIMIT 1
      `).bind(projectId).first();
      if (existing) {
        throw Object.assign(new Error("This project still has shared-hosting records, but its R2 binding is missing. The project was not deleted."), { status: 503 });
      }
      return;
    } catch (error) {
      if (error?.status === 503) throw error;
      if (/no such table:\s*website_site_settings/i.test(String(error?.message || ""))) return;
      throw Object.assign(new Error("Shared-hosting status could not be verified. The project was not deleted; retry after checking D1."), { status: 503 });
    }
  }

  try {
    // If an R2 binding is present, require the shared-hosting schema before
    // deleting anything. A missing migration must never silently orphan assets.
    const settings = await env.DB.prepare(`
      SELECT site_status
      FROM website_site_settings
      WHERE project_id = ?
      LIMIT 1
    `).bind(projectId).first();

    if (settings?.site_status === "published") {
      await env.DB.prepare(`
        UPDATE website_site_settings
        SET site_status = 'suspended', updated_at = ?
        WHERE project_id = ?
      `).bind(new Date().toISOString(), projectId).run();
    }

    const prefix = `sites/${projectId}/`;
    let cursor;
    const seenCursors = new Set();
    do {
      const page = await env.SITE_ASSETS.list({
        prefix,
        limit: 1000,
        ...(cursor ? { cursor } : {})
      });
      if (!page || typeof page !== "object" || !Array.isArray(page.objects) || typeof page.truncated !== "boolean") {
        throw new Error("R2 returned an invalid object listing page.");
      }
      if (page.truncated && (typeof page.cursor !== "string" || !page.cursor.trim())) {
        throw new Error("R2 returned a truncated object page without a continuation cursor.");
      }
      if (page.truncated && seenCursors.has(page.cursor)) {
        throw new Error("R2 returned a repeated continuation cursor.");
      }
      if (page.truncated) seenCursors.add(page.cursor);
      const keys = page.objects.map(object => {
        if (!object || typeof object.key !== "string" || !object.key.startsWith(prefix)) {
          throw new Error("R2 returned an invalid or out-of-prefix object key.");
        }
        return object.key;
      });
      if (keys.length) await env.SITE_ASSETS.delete(keys);
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
  } catch {
    throw Object.assign(new Error("Shared-hosting cleanup could not be completed. The project was not deleted; retry after checking the D1 migration and R2 binding."), { status: 503 });
  }
}
function reply(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

async function readBody(request) {
  const maxBytes = MAX_PROJECT_BYTES + 16 * 1024;
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > maxBytes) {
    throw Object.assign(new Error("REQUEST_TOO_LARGE"), { status: 413 });
  }
  if (!request.body) {
    throw Object.assign(new Error("INVALID_JSON"), { status: 400 });
  }

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw Object.assign(new Error("REQUEST_TOO_LARGE"), { status: 413 });
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let raw;
  try {
    raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw Object.assign(new Error("INVALID_JSON"), { status: 400 });
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw Object.assign(new Error("INVALID_JSON"), { status: 400 });
  }
}

function cleanName(value, fallback = "My Website Project") {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, 80)
    : fallback;
}

function primaryDatabase(db) {
  return typeof db?.withSession === "function" ? db.withSession("first-primary") : db;
}

async function authenticate(db, projectId, ownerKey) {
  const owner = await primaryDatabase(db).prepare(`
    SELECT project_id, owner_key_hash, owner_user_id, project_name, current_version, created_at, updated_at
    FROM website_cloud_projects
    WHERE project_id = ?
    LIMIT 1
  `).bind(projectId).first();

  if (!owner) return { owner: null, exists: false };
  const suppliedHash = await sha256Hex(ownerKey);
  if (!constantTimeEqual(owner.owner_key_hash, suppliedHash)) {
    return { owner: null, exists: true };
  }
  return { owner, exists: true };
}

export async function onRequestGet({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return reply(previewDatabaseIsolationError(), 503);
  if (!env?.DB) {
    return reply({ success: false, status: "DB unavailable", error: "Cloud project D1 binding is missing." }, 503);
  }
  try {
    await env.DB.prepare("SELECT project_id FROM website_cloud_projects LIMIT 1").bind().first();
    await env.DB.prepare("SELECT project_id FROM website_cloud_project_versions LIMIT 1").bind().first();
    await env.DB.prepare("SELECT project_id FROM website_contact_owners LIMIT 1").bind().first();
    await env.DB.prepare("SELECT id FROM website_contact_messages LIMIT 1").bind().first();
    return reply({
      success: true,
      status: "API Connected",
      database: "ready",
      message: "Website Studio Cloud Projects API and D1 tables are ready."
    });
  } catch {
    return reply({
      success: false,
      status: "Migration required",
      error: "Apply migrations/0001_website_contact.sql and 0002_website_cloud_projects.sql to the acu-main-db D1 database."
    }, 503);
  }
}

export async function onRequestPost({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return reply(previewDatabaseIsolationError(), 503);
  try {
    if (!env.DB) {
      return reply({ success: false, error: "Cloud project storage is not configured. Check the D1 DB binding." }, 503);
    }

    const body = await readBody(request);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return reply({ success: false, error: "Request must be a JSON object." }, 400);
    }

    const action = String(body.action || "");
    const projectId = String(body.projectId || "");
    const ownerKey = String(body.ownerKey || "");

    if (!validProjectId(projectId)) {
      return reply({ success: false, error: "Invalid Website ID." }, 400);
    }
    const ownerKeyValid = /^[A-Za-z0-9_-]{40,64}$/.test(ownerKey);
    if (!["save", "load", "history", "restore", "rename", "delete", "account_load", "verify_owner_key"].includes(action)) {
      return reply({ success: false, error: "Unsupported cloud project action." }, 400);
    }

    // Credential verification is deliberately independent of platform-account
    // fallback. A signed-in account must never make an unrelated Owner Key appear valid.
    if (action === "verify_owner_key") {
      if (!ownerKeyValid) {
        return reply({ success: false, error: "A valid original Website Owner Key is required." }, 400);
      }
      const authenticated = await authenticate(env.DB, projectId, ownerKey);
      if (!authenticated.owner) {
        return reply({ success: false, error: "Website Owner Key could not be verified for this project." }, 401);
      }
      return reply({ success: true, verified: true, projectId });
    }

    let platformUser = null;
    try { platformUser = await getPlatformUser(request, env); }
    catch (authError) { return reply({ success: false, error: authError?.message || "Platform account session is invalid." }, authError?.status || 401); }

    if (action === "account_load") {
      if (!platformUser) return reply({ success: false, error: "Sign in to the account that owns this website." }, 401);
      const row = await primaryDatabase(env.DB).prepare(
        "SELECT project_name, project_json, current_version, updated_at FROM website_cloud_projects WHERE project_id = ? AND owner_user_id = ? LIMIT 1"
      ).bind(projectId, platformUser.id).first();
      if (!row) return reply({ success: false, error: "This website is not linked to your signed-in account." }, 404);
      let project;
      try { project = JSON.parse(row.project_json); }
      catch { return reply({ success: false, error: "Saved website project data is invalid." }, 500); }
      return reply({ success: true, action: "account_load", projectId, projectName: row.project_name, version: Number(row.current_version), updatedAt: row.updated_at, project });
    }

    let owner = null;
    let exists = false;
    if (ownerKeyValid) {
      const authenticated = await authenticate(env.DB, projectId, ownerKey);
      owner = authenticated.owner;
      exists = authenticated.exists;
    }
    if (!owner && platformUser) {
      const accountOwner = await primaryDatabase(env.DB).prepare(
        "SELECT project_id, owner_key_hash, owner_user_id, project_name, current_version, created_at, updated_at FROM website_cloud_projects WHERE project_id = ? AND owner_user_id = ? LIMIT 1"
      ).bind(projectId, platformUser.id).first();
      if (accountOwner) { owner = accountOwner; exists = true; }
    }
    if (!exists) {
      const existingProject = await primaryDatabase(env.DB).prepare(
        "SELECT project_id FROM website_cloud_projects WHERE project_id = ? LIMIT 1"
      ).bind(projectId).first();
      exists = Boolean(existingProject);
    }
    if (exists && !owner) {
      return reply({ success: false, error: "Owner authentication failed. Sign in to the linked account or provide the original private Owner Key." }, 401);
    }
    if (owner?.owner_user_id && platformUser && owner.owner_user_id !== platformUser.id) {
      return reply({ success: false, error: "This website is linked to a different platform account." }, 403);
    }
    if (action === "save" && !exists && !ownerKeyValid) {
      return reply({ success: false, error: "A private Owner Key is required when creating a new cloud project." }, 400);
    }
    if (!exists && action !== "save") {
      return reply({ success: false, error: "No cloud copy exists for this Website ID yet." }, 404);
    }

    if (action === "save") {
      const project = body.project;
      if (!project || typeof project !== "object" || Array.isArray(project) ||
          project.projectId !== projectId || !Array.isArray(project.pages)) {
        return reply({ success: false, error: "The project data is invalid or does not match this Website ID." }, 400);
      }

      const { ownerKey: ignoredOwnerKey, ...safeProject } = project;
      const projectJson = JSON.stringify(safeProject);
      if (new TextEncoder().encode(projectJson).byteLength > MAX_PROJECT_BYTES) {
        return reply({ success: false, error: "This project is too large for cloud storage. Reduce or optimize uploaded images and try again." }, 413);
      }

      const now = new Date().toISOString();
      const projectName = cleanName(body.projectName, cleanName(project.name));
      const ownerKeyHash = ownerKeyValid ? await sha256Hex(ownerKey) : owner?.owner_key_hash;
      const statements = [];

      if (exists) {
        // Increment the version inside the same atomic D1 batch as the snapshot.
        // Concurrent saves therefore cannot select and overwrite the same version.
        statements.push(env.DB.prepare(`
          UPDATE website_cloud_projects
          SET project_name = ?, project_json = ?, owner_user_id = COALESCE(owner_user_id, ?),
              current_version = current_version + 1, updated_at = ?
          WHERE project_id = ?
          RETURNING current_version
        `).bind(projectName, projectJson, (platformUser?.emailVerified ? platformUser.id : null), now, projectId));
      } else {
        statements.push(env.DB.prepare(`
          INSERT INTO website_cloud_projects
            (project_id, owner_key_hash, owner_user_id, project_name, project_json, current_version, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, 1, ?, ?)
          RETURNING current_version
        `).bind(projectId, ownerKeyHash, (platformUser?.emailVerified ? platformUser.id : null), projectName, projectJson, now, now));
      }

      // Keep inbox activation and the version snapshot in the same transaction
      // as the project write, so partial saves cannot leave mismatched records.
      statements.push(env.DB.prepare(`
        INSERT INTO website_contact_owners
          (project_id, site_name, owner_key_hash, created_at)
        SELECT project_id, ?, ?, ?
        FROM website_cloud_projects
        WHERE project_id = ?
        ON CONFLICT(project_id) DO UPDATE SET
          site_name = excluded.site_name,
          owner_key_hash = excluded.owner_key_hash
      `).bind(cleanName(project.name, projectName), ownerKeyHash, now, projectId));

      statements.push(env.DB.prepare(`
        INSERT INTO website_cloud_project_versions
          (project_id, version, project_json, created_at)
        SELECT project_id, current_version, project_json, ?
        FROM website_cloud_projects
        WHERE project_id = ?
      `).bind(now, projectId));

      statements.push(env.DB.prepare(`
        DELETE FROM website_cloud_project_versions
        WHERE project_id = ?
          AND version <= (
            SELECT current_version - ?
            FROM website_cloud_projects
            WHERE project_id = ?
          )
      `).bind(projectId, MAX_VERSIONS, projectId));

      const batchResults = await env.DB.batch(statements);
      // Read the version produced by this transaction, not a later concurrent save.
      const savedVersion = Number(batchResults?.[0]?.results?.[0]?.current_version);
      if (!Number.isSafeInteger(savedVersion) || savedVersion < 1) {
        return reply({ success: false, error: "The cloud save completed but its version could not be confirmed. Refresh cloud history before retrying." }, 503);
      }

      return reply({
        success: true,
        action,
        version: savedVersion,
        savedAt: now,
        message: "Project saved securely to cloud storage."
      }, exists ? 200 : 201);
    }

    if (action === "load") {
      const row = await primaryDatabase(env.DB).prepare(`
        SELECT project_name, project_json, current_version, updated_at
        FROM website_cloud_projects
        WHERE project_id = ?
        LIMIT 1
      `).bind(projectId).first();
      if (!row) return reply({ success: false, error: "Cloud project not found." }, 404);
      return reply({
        success: true,
        projectName: row.project_name,
        version: row.current_version,
        updatedAt: row.updated_at,
        project: JSON.parse(row.project_json)
      });
    }

    if (action === "history") {
      const rows = await primaryDatabase(env.DB).prepare(`
        SELECT version, created_at
        FROM website_cloud_project_versions
        WHERE project_id = ?
        ORDER BY version DESC
        LIMIT ?
      `).bind(projectId, MAX_VERSIONS).all();
      const seenVersions = new Set();
      const versions = [];
      for (const row of rows.results || []) {
        const version = Number(row.version);
        const timestamp = typeof row.created_at === "string" && Number.isFinite(Date.parse(row.created_at))
          ? new Date(row.created_at).toISOString()
          : null;
        if (!Number.isSafeInteger(version) || version < 1 || !timestamp || seenVersions.has(version)) continue;
        seenVersions.add(version);
        versions.push({ version, savedAt: timestamp });
        if (versions.length >= MAX_VERSIONS) break;
      }
      return reply({ success: true, versions });
    }

    if (action === "restore") {
      const version = Number(body.version);
      if (!Number.isSafeInteger(version) || version < 1) {
        return reply({ success: false, error: "A valid version number is required." }, 400);
      }
      const snapshot = await primaryDatabase(env.DB).prepare(`
        SELECT project_json FROM website_cloud_project_versions
        WHERE project_id = ? AND version = ?
        LIMIT 1
      `).bind(projectId, version).first();
      if (!snapshot) return reply({ success: false, error: "That version is no longer available." }, 404);

      let restoredProject;
      try {
        restoredProject = JSON.parse(snapshot.project_json);
      } catch {
        return reply({ success: false, error: "That saved version is damaged and cannot be restored. Your current cloud project was not changed." }, 409);
      }
      if (!restoredProject || typeof restoredProject !== "object" || Array.isArray(restoredProject) ||
          restoredProject.projectId !== projectId || !Array.isArray(restoredProject.pages) ||
          new TextEncoder().encode(JSON.stringify(restoredProject)).byteLength > MAX_PROJECT_BYTES) {
        return reply({ success: false, error: "That saved version is invalid and cannot be restored. Your current cloud project was not changed." }, 409);
      }

      const now = new Date().toISOString();
      const restoredSiteName = cleanName(restoredProject.name, "Website");
      const restoreResults = await env.DB.batch([
        env.DB.prepare(`
          UPDATE website_cloud_projects
          SET project_json = ?, current_version = current_version + 1, updated_at = ?
          WHERE project_id = ?
          RETURNING current_version
        `).bind(snapshot.project_json, now, projectId),
        env.DB.prepare(`
          UPDATE website_contact_owners SET site_name = ?
          WHERE project_id = ?
        `).bind(restoredSiteName, projectId),
        env.DB.prepare(`
          INSERT INTO website_cloud_project_versions
            (project_id, version, project_json, created_at)
          SELECT project_id, current_version, project_json, ?
          FROM website_cloud_projects
          WHERE project_id = ?
        `).bind(now, projectId),
        env.DB.prepare(`
          DELETE FROM website_cloud_project_versions
          WHERE project_id = ?
            AND version <= (
              SELECT current_version - ?
              FROM website_cloud_projects
              WHERE project_id = ?
            )
        `).bind(projectId, MAX_VERSIONS, projectId)
      ]);

      // Use the version returned by this restore's own atomic batch, not a later concurrent restore.
      const nextVersion = Number(restoreResults?.[0]?.results?.[0]?.current_version);
      if (!Number.isSafeInteger(nextVersion) || nextVersion < 1) {
        return reply({ success: false, error: "The cloud restore completed but its new version could not be confirmed. Refresh cloud history before retrying." }, 503);
      }

      return reply({
        success: true,
        version: nextVersion,
        restoredFrom: version,
        project: restoredProject,
        message: `Version ${version} restored as new cloud version ${nextVersion}.`
      });
    }

    if (action === "rename") {
      const projectName = cleanName(body.projectName, "");
      if (!projectName) return reply({ success: false, error: "Project name is required." }, 400);
      const now = new Date().toISOString();
      await env.DB.prepare(`
        UPDATE website_cloud_projects SET project_name = ?, updated_at = ?
        WHERE project_id = ?
      `).bind(projectName, now, projectId).run();
      return reply({ success: true, projectName, updatedAt: now });
    }

    if (action === "delete") {
      // Cloudflare for SaaS custom hostnames are external provider resources.
      // Never cascade-delete their D1 records while leaving the provider hostname active.
      let connectedCustomDomain = null;
      try {
        connectedCustomDomain = await env.DB.prepare(`
          SELECT hostname
          FROM website_site_domains
          WHERE project_id = ? AND domain_type = 'custom'
            AND provider_hostname_id IS NOT NULL
          LIMIT 1
        `).bind(projectId).first();
      } catch (schemaError) {
        if (env?.SHARED_CUSTOM_DOMAINS_ENABLED === "true") {
          throw Object.assign(new Error("Shared custom-domain schema is unavailable. Apply migration 0008 before deleting this project."), { status: 503 });
        }
      }
      if (connectedCustomDomain?.hostname) {
        return reply({
          success: false,
          error: `Remove the connected custom domain ${connectedCustomDomain.hostname} first. This prevents an active Cloudflare hostname from being orphaned when the project is deleted.`
        }, 409);
      }

      // Suspend public delivery and remove every R2 release object before
      // deleting D1 metadata. If cleanup fails, keep the project for a safe retry.
      await removeSharedSiteAssets(env, projectId);

      // Remove private inbox content with the cloud project to avoid orphaned
      // owner records and retained visitor messages after project deletion.
      await env.DB.batch([
        env.DB.prepare("DELETE FROM website_contact_messages WHERE project_id = ?").bind(projectId),
        env.DB.prepare("DELETE FROM website_contact_owners WHERE project_id = ?").bind(projectId),
        env.DB.prepare("DELETE FROM website_cloud_project_versions WHERE project_id = ?").bind(projectId),
        env.DB.prepare("DELETE FROM website_cloud_projects WHERE project_id = ?").bind(projectId)
      ]);
      return reply({ success: true, message: "Cloud project, saved versions, Owner Inbox messages, shared-hosting release files, and hosting records were deleted." });
    }

    return reply({ success: false, error: "Unsupported action." }, 400);
  } catch (error) {
    const status = error?.status || 500;
    if (status === 500) console.error("WEBSITE_CLOUD_PROJECT_ERROR:", error?.message || "Unknown error");
    return reply({
      success: false,
      error: status === 413 ? "Request is too large." :
        status === 400 ? "Invalid JSON request." :
        status === 503 ? (error?.message || "Shared-hosting cleanup is not ready. The cloud project was not deleted; retry after checking the Preview D1/R2 bindings.") :
        "Cloud project operation failed. Check the D1 database migration and try again."
    }, status);
  }
}
