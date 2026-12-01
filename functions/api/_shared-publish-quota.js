const HOURLY_PUBLISH_LIMIT = 5;

function utcHour(date) {
  return date.toISOString().slice(0, 13);
}

async function hashProjectId(projectId, salt) {
  const input = new TextEncoder().encode(`${salt}:${projectId}`);
  const digest = await crypto.subtle.digest("SHA-256", input);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function consumeSharedPublishQuota({
  db,
  projectId,
  salt = "acu-shared-publish-v1",
  now = new Date(),
  limit = HOURLY_PUBLISH_LIMIT
}) {
  if (!db || typeof db.prepare !== "function") {
    return { allowed: false, unavailable: true };
  }

  try {
    const windowStart = utcHour(now);
    const updatedAt = now.toISOString();
    const projectHash = await hashProjectId(projectId, salt);
    const consumed = await db.prepare(
      `INSERT INTO website_shared_publish_limits
         (project_hash, window_start, request_count, updated_at)
       VALUES (?, ?, 1, ?)
       ON CONFLICT(project_hash, window_start) DO UPDATE SET
         request_count = website_shared_publish_limits.request_count + 1,
         updated_at = excluded.updated_at
       WHERE website_shared_publish_limits.request_count < ?
       RETURNING request_count`
    ).bind(projectHash, windowStart, updatedAt, limit).first();

    let requestCount = consumed?.request_count;
    const allowed = consumed != null;
    if (requestCount == null) {
      const existing = await db.prepare(
        "SELECT request_count FROM website_shared_publish_limits WHERE project_hash = ? AND window_start = ?"
      ).bind(projectHash, windowStart).first();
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
