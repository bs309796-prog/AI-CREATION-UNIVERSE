import {
  contactJson,
  readContactBody,
  validProjectId,
  authenticateContactOwner,
  getBearerToken,
  previewDatabaseIsolated,
  previewDatabaseIsolationError
} from "../_contact.js";

export async function onRequestPost({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return contactJson(previewDatabaseIsolationError(), 503);
  try {
    if (!env.DB) {
      return contactJson({ success: false, error: "Database unavailable." }, 503);
    }

    const body = await readContactBody(request, 4 * 1024);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return contactJson({ success: false, error: "Request body must be a JSON object." }, 400);
    }
    const projectId = String(body.projectId || "");
    const ownerKey = getBearerToken(request) || String(body.ownerKey || "");

    if (!validProjectId(projectId)) {
      return contactJson({ success: false, error: "Invalid website project ID." }, 400);
    }

    const owner = await authenticateContactOwner(env.DB, projectId, ownerKey);
    if (!owner) {
      return contactJson({ success: false, error: "Owner authentication failed." }, 401);
    }

    if (body.action === "setRetention") {
      const retentionDays = Number(body.retentionDays);
      if (![30, 90, 180, 365].includes(retentionDays)) {
        return contactJson({ success: false, error: "Choose a retention period of 30, 90, 180, or 365 days." }, 400);
      }
      await env.DB.prepare(`
        INSERT INTO website_contact_retention (project_id, retention_days, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(project_id) DO UPDATE SET
          retention_days = excluded.retention_days,
          updated_at = excluded.updated_at
      `).bind(projectId, retentionDays, new Date().toISOString()).run();
      const cleanup = await env.DB.prepare(`
        DELETE FROM website_contact_messages
        WHERE project_id = ?
          AND created_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-' || ? || ' days')
      `).bind(projectId, retentionDays).run();
      return contactJson({
        success: true,
        retentionDays,
        expiredDeleted: Number(cleanup?.meta?.changes || 0)
      });
    }

    if (body.action === "markRead") {
      const messageId = Number(body.messageId);
      if (!Number.isSafeInteger(messageId) || messageId < 1) {
        return contactJson({ success: false, error: "Invalid message ID." }, 400);
      }
      const result = await env.DB.prepare(`
        UPDATE website_contact_messages
        SET is_read = 1
        WHERE id = ? AND project_id = ?
      `).bind(messageId, projectId).run();
      if (result?.meta?.changes === 0) {
        return contactJson({ success: false, error: "Message not found." }, 404);
      }
      return contactJson({ success: true, readMessageId: messageId });
    }

    if (body.action === "delete") {
      const messageId = Number(body.messageId);
      if (!Number.isSafeInteger(messageId) || messageId < 1) {
        return contactJson({ success: false, error: "Invalid message ID." }, 400);
      }
      const result = await env.DB.prepare(`
        DELETE FROM website_contact_messages
        WHERE id = ? AND project_id = ?
      `).bind(messageId, projectId).run();
      if (result?.meta?.changes === 0) {
        return contactJson({ success: false, error: "Message not found." }, 404);
      }
      return contactJson({ success: true, deletedMessageId: messageId });
    }

    const retention = await env.DB.prepare(`
      SELECT retention_days FROM website_contact_retention WHERE project_id = ? LIMIT 1
    `).bind(projectId).first();
    const retentionDays = Number(retention?.retention_days || 90);
    const cleanup = await env.DB.prepare(`
      DELETE FROM website_contact_messages
      WHERE project_id = ?
        AND created_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-' || ? || ' days')
    `).bind(projectId, retentionDays).run();

    const requestedLimit = Number(body.limit || 100);
    const limit = Number.isSafeInteger(requestedLimit) ? Math.min(100, Math.max(1, requestedLimit)) : 100;
    const beforeId = body.beforeId == null ? null : Number(body.beforeId);
    if (beforeId !== null && (!Number.isSafeInteger(beforeId) || beforeId < 1)) {
      return contactJson({ success: false, error: "Invalid inbox page cursor." }, 400);
    }
    const rows = beforeId === null
      ? await env.DB.prepare(`
          SELECT id, sender_name, sender_email, message, is_read, created_at
          FROM website_contact_messages
          WHERE project_id = ?
          ORDER BY id DESC
          LIMIT ?
        `).bind(projectId, limit + 1).all()
      : await env.DB.prepare(`
          SELECT id, sender_name, sender_email, message, is_read, created_at
          FROM website_contact_messages
          WHERE project_id = ? AND id < ?
          ORDER BY id DESC
          LIMIT ?
        `).bind(projectId, beforeId, limit + 1).all();
    const pageRows = rows.results || [];
    const hasMore = pageRows.length > limit;
    const messages = pageRows.slice(0, limit).map(row => ({
      id: row.id,
      name: row.sender_name,
      email: row.sender_email,
      message: row.message,
      isRead: Boolean(row.is_read),
      createdAt: row.created_at
    }));

    return contactJson({
      success: true,
      siteName: owner.site_name,
      retentionDays,
      expiredDeleted: Number(cleanup?.meta?.changes || 0),
      messages,
      hasMore,
      nextBeforeId: hasMore && messages.length ? messages[messages.length - 1].id : null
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
