const DAILY_GENERATION_LIMIT = 10;

function utcDay(date) {
  return date.toISOString().slice(0, 10);
}

async function hashIdentifier(value, salt) {
  const input = new TextEncoder().encode(`${salt}:${value}`);
  const digest = await crypto.subtle.digest("SHA-256", input);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function consumeGenerationQuota({ db, request, salt, now = new Date(), limit = DAILY_GENERATION_LIMIT }) {
  if (!db || typeof db.prepare !== "function") {
    return { allowed: false, unavailable: true };
  }

  // Cloudflare overwrites this header at the edge. Never fall back to a client-controlled
  // X-Forwarded-For value, which would let callers rotate identities to evade the limit.
  const clientIp = request.headers.get("CF-Connecting-IP") || "unknown-client";
  const ipHash = await hashIdentifier(clientIp, salt || "acu-generation-v1");
  const day = utcDay(now);
  const updatedAt = now.toISOString();

  // The UPSERT is atomic in D1. Once the daily limit is reached, the WHERE clause
  // prevents further increments and RETURNING yields no row.
  const consumed = await db.prepare(
    `INSERT INTO website_generation_limits (ip_hash, window_start, request_count, updated_at)
     VALUES (?, ?, 1, ?)
     ON CONFLICT(ip_hash, window_start) DO UPDATE SET
       request_count = website_generation_limits.request_count + 1,
       updated_at = excluded.updated_at
     WHERE website_generation_limits.request_count < ?
     RETURNING request_count`
  ).bind(ipHash, day, updatedAt, limit).first();

  let requestCount = consumed?.request_count;
  if (requestCount == null) {
    const existing = await db.prepare(
      "SELECT request_count FROM website_generation_limits WHERE ip_hash = ? AND window_start = ?"
    ).bind(ipHash, day).first();
    requestCount = Number(existing?.request_count || limit);
  }

  const nextReset = new Date(`${day}T00:00:00.000Z`);
  nextReset.setUTCDate(nextReset.getUTCDate() + 1);
  const retryAfterSeconds = Math.max(1, Math.ceil((nextReset.getTime() - now.getTime()) / 1000));
  const allowed = Number(requestCount) <= limit;

  return {
    allowed,
    limit,
    remaining: Math.max(0, limit - Number(requestCount)),
    resetAt: nextReset.toISOString(),
    retryAfterSeconds
  };
}
