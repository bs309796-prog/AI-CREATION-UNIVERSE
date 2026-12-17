import {
  contactJson,
  readContactBody,
  validProjectId,
  sha256Hex,
  constantTimeEqual,
  previewDatabaseIsolated,
  previewDatabaseIsolationError
} from "../_contact.js";

export async function onRequestPost({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return contactJson(previewDatabaseIsolationError(), 503);
  try {
    if (!env.DB) {
      return contactJson({ success: false, error: "Database unavailable." }, 503);
    }

    const body = await readContactBody(request, 8 * 1024);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return contactJson({ success: false, error: "Request body must be a JSON object." }, 400);
    }
    const projectId = String(body.projectId || "");
    const ownerKey = String(body.ownerKey || "");
    const siteName = String(body.siteName || "Website").trim().slice(0, 100) || "Website";

    if (!validProjectId(projectId)) {
      return contactJson({ success: false, error: "Invalid website project ID." }, 400);
    }
    if (!/^[A-Za-z0-9_-]{40,64}$/.test(ownerKey)) {
      return contactJson({ success: false, error: "Invalid owner key." }, 400);
    }

    // A public project ID is not proof of ownership. Bind inbox claims to
    // the Owner Key already established by the saved Website Studio project.
    const cloudOwner = await env.DB.prepare(`
      SELECT owner_key_hash FROM website_cloud_projects WHERE project_id = ? LIMIT 1
    `).bind(projectId).first();
    if (!cloudOwner?.owner_key_hash) {
      return contactJson({ success: false, error: "Save this website to Cloud before activating its owner inbox." }, 404);
    }
    const ownerKeyHash = await sha256Hex(ownerKey);
    if (!constantTimeEqual(cloudOwner.owner_key_hash, ownerKeyHash)) {
      return contactJson({ success: false, error: "Website owner authentication failed." }, 401);
    }
    try {
      await env.DB.prepare(`
        INSERT INTO website_contact_owners (project_id, site_name, owner_key_hash, created_at)
        VALUES (?, ?, ?, ?)
      `).bind(projectId, siteName, ownerKeyHash, new Date().toISOString()).run();
    } catch (error) {
      const existing = await env.DB.prepare(`
        SELECT project_id, owner_key_hash FROM website_contact_owners WHERE project_id = ? LIMIT 1
      `).bind(projectId).first();
      if (existing) {
        // Repeated activation with the same key is safe and idempotent.
        if (existing.owner_key_hash === ownerKeyHash) {
          return contactJson({ success: true, message: "Website inbox is already activated for this owner key." });
        }
        return contactJson({ success: false, error: "This website ID is already claimed with a different owner key. Restore the matching private backup; do not generate a new key." }, 409);
      }
      throw error;
    }

    return contactJson({ success: true, message: "Website inbox activated. Keep your private owner key safe." }, 201);
  } catch (error) {
    const status = error?.message === "REQUEST_TOO_LARGE" ? 413 :
      error?.message === "INVALID_JSON" ? 400 : 500;
    if (status === 500) console.error("WEBSITE_CONTACT_CLAIM_ERROR:", error?.message || "Unknown error");
    return contactJson({
      success: false,
      error: status === 413 ? "Request is too large." :
        status === 400 ? "Invalid request." : "Could not activate the website inbox."
    }, status);
  }
}
