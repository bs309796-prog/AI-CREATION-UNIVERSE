const HOURLY_PUBLISH_LIMIT = 5;

function utcHour(date) {
  return date.toISOString().slice(0, 13);
}

export async function consumeSharedPublishQuota({
  db,
  projectId,
  now = new Date(),
  limit = HOURLY_PUBLISH_LIMIT
}) {
  if (!db || typeof db.prepare !== "function") {
    return { allowed: false, unavailable: true };
  }

  try {
    const windowStart = utcHour(now);
    const updatedAt = now.toISOString();
    const retentionStart = utcHour(new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000));
    await db.prepare(
      "DELETE FROM website_shared_publish_limits WHERE project_id = ? AND window_start < ?"
    ).bind(projectId, retentionStart).run();
    const consumed = await db.prepare(
      `INSERT INTO website_shared_publish_limits
         (project_id, window_start, request_count, updated_at)
       VALUES (?, ?, 1, ?)
       ON CONFLICT(project_id, window_start) DO UPDATE SET
         request_count = website_shared_publish_limits.request_count + 1,
         updated_at = excluded.updated_at
       WHERE website_shared_publish_limits.request_count < ?
       RETURNING request_count`
    ).bind(projectId, windowStart, updatedAt, limit).first();

    let requestCount = consumed?.request_count;
    const allowed = consumed != null;
    if (requestCount == null) {
      const existing = await db.prepare(
        "SELECT request_count FROM website_shared_publish_limits WHERE project_id = ? AND window_start = ?"
      ).bind(projectId, windowStart).first();
      requestCount = Number(existing?.request_count ?? limit);
    }

    const nextReset = new Date(`${windowStart}:00:00.000Z`);
    nextReset.setUTCHours(nextReset.getUTCHours() + 1);
    return {
      allowed,
      limit,
      remaining: Math.max(0, limit - Number(requestCount)),
      resetAt: nextReset.toISOString(),
      retryAfterSeconds: Math.max(1, Math.ceil((nextReset.getTime() - now.getTime()) / 1000))
    };
  } catch {
    return { allowed: false, unavailable: true };
  }
}
