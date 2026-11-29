import {
  contactJson,
  readContactBody,
  validProjectId,
  authenticateContactOwner,
  getBearerToken
} from "../_contact.js";

export async function onRequestPost({ request, env }) {
  try {
    if (!env.DB) {
      return contactJson({ success: false, error: "Database unavailable." }, 503);
    }

    const body = await readContactBody(request, 4 * 1024);
    const projectId = String(body.projectId || "");
    const ownerKey = getBearerToken(request) || String(body.ownerKey || "");

    if (!validProjectId(projectId)) {
      return contactJson({ success: false, error: "Invalid website project ID." }, 400);
    }

    const owner = await authenticateContactOwner(env.DB, projectId, ownerKey);
    if (!owner) {
      return contactJson({ success: false, error: "Owner authentication failed." }, 401);
    }

    const rows = await env.DB.prepare(`
      SELECT id, sender_name, sender_email, message, is_read, created_at
      FROM website_contact_messages
      WHERE project_id = ?
      ORDER BY created_at DESC, id DESC
      LIMIT 100
    `).bind(projectId).all();

    return contactJson({
      success: true,
      siteName: owner.site_name,
      messages: (rows.results || []).map(row => ({
        id: row.id,
        name: row.sender_name,
        email: row.sender_email,
        message: row.message,
        isRead: Boolean(row.is_read),
        createdAt: row.created_at
      }))
    });
  } catch (error) {
    const status = error?.message === "REQUEST_TOO_LARGE" ? 413 :
      error?.message === "INVALID_JSON" ? 400 : 500;
    if (status === 500) console.error("WEBSITE_CONTACT_INBOX_ERROR:", error?.message || "Unknown error");
    return contactJson({
      success: false,
      error: status === 413 ? "Request is too large." :
        status === 400 ? "Invalid request." : "Could not load the contact inbox."
    }, status);
  }
}
