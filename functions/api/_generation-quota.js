const DAILY_GENERATION_LIMIT = 10;

function utcDay(date) {
  return date.toISOString().slice(0, 10);
}

async function hashIdentifier(value, salt) {
  const input = new TextEncoder().encode(`${salt}:${value}`);
  const digest = await crypto.subtle.digest("SHA-256", input);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function consumeGenerationQuota({ db, request, salt, now = new Date(), limit = DAILY_GENERATION_LIMIT, userId = null }) {
  if (!db || typeof db.prepare !== "function") {
    return { allowed: false, unavailable: true };
  }

  if (userId) {
    try {
      const subscription = await db.prepare(`
        SELECT p.entitlements_json
        FROM user_subscriptions s
        INNER JOIN subscription_plans p ON p.code = s.plan_code
        WHERE s.user_id = ? AND s.status IN ('active', 'trialing')
        ORDER BY s.created_at DESC
        LIMIT 1
      `).bind(userId).first();
      let accountLimit = limit;
      if (subscription?.entitlements_json) {
        try {
          const entitlements = JSON.parse(subscription.entitlements_json);
          const configured = Number(entitlements.dailyGenerations);
          if (Number.isSafeInteger(configured) && configured >= 0) accountLimit = configured;
          if (entitlements.unlimitedGenerations === true) accountLimit = 1000000;
        } catch {}
      }
      const day = utcDay(now);
      const updatedAt = now.toISOString();
      const consumed = await db.prepare(`
        INSERT INTO acu_user_generation_limits (user_id, window_start, request_count, updated_at)
        VALUES (?, ?, 1, ?)
        ON CONFLICT(user_id, window_start) DO UPDATE SET
          request_count = acu_user_generation_limits.request_count + 1,
          updated_at = excluded.updated_at
        WHERE acu_user_generation_limits.request_count < ?
        RETURNING request_count
      `).bind(userId, day, updatedAt, accountLimit).first();
      let requestCount = consumed?.request_count;
      const allowed = consumed != null;
      if (requestCount == null) {
        const existing = await db.prepare(
          "SELECT request_count FROM acu_user_generation_limits WHERE user_id = ? AND window_start = ?"
        ).bind(userId, day).first();
        requestCount = Number(existing?.request_count ?? accountLimit);
      }
      if (!allowed && Number(accountLimit) < 1000000) {
        const requestId = crypto.randomUUID();
        const debit = await db.prepare(`
          INSERT INTO credit_ledger
            (id,user_id,delta_credits,reason,source_type,source_id,idempotency_key,created_at)
          SELECT ?, ?, -1, 'AI generation beyond daily plan allowance', 'usage', ?, ?, ?
          WHERE COALESCE((SELECT SUM(delta_credits) FROM credit_ledger WHERE user_id = ?),0) >= 1
          RETURNING id
        `).bind(crypto.randomUUID(), userId, requestId, "generation:" + requestId, updatedAt, userId).first();
        const balance = await db.prepare(
          "SELECT COALESCE(SUM(delta_credits),0) AS balance FROM credit_ledger WHERE user_id = ?"
        ).bind(userId).first();
        if (debit) {
          const nextReset = new Date(day + "T00:00:00.000Z");
          nextReset.setUTCDate(nextReset.getUTCDate() + 1);
          return {
            allowed: true, scope: "account", limit: accountLimit,
            remaining: 0, creditUsed: true, creditId: debit.id,
            creditsRemaining: Math.max(0, Number(balance?.balance || 0)),
            resetAt: nextReset.toISOString(),
            retryAfterSeconds: Math.max(1, Math.ceil((nextReset.getTime() - now.getTime()) / 1000))
          };
        }
        var creditsRemaining = Math.max(0, Number(balance?.balance || 0));
      }
      const nextReset = new Date(day + "T00:00:00.000Z");
      nextReset.setUTCDate(nextReset.getUTCDate() + 1);
      return {
        allowed, scope: "account", limit: accountLimit,
        remaining: Math.max(0, accountLimit - Number(requestCount)),
        ...(typeof creditsRemaining === "number" ? { creditsRemaining } : {}),
        resetAt: nextReset.toISOString(),
        retryAfterSeconds: Math.max(1, Math.ceil((nextReset.getTime() - now.getTime()) / 1000))
      };
    } catch {
      return { allowed: false, unavailable: true, scope: "account" };
    }
  }

  // Cloudflare overwrites this header at the edge. Never fall back to a client-controlled
  // X-Forwarded-For value, which would let callers rotate identities to evade the limit.
  const clientIp = String(request.headers.get("CF-Connecting-IP") || "").trim();
  if (!clientIp) return { allowed: false, unavailable: true, scope: "network" };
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
  const allowed = consumed != null;
  if (requestCount == null) {
    const existing = await db.prepare(
      "SELECT request_count FROM website_generation_limits WHERE ip_hash = ? AND window_start = ?"
    ).bind(ipHash, day).first();
    requestCount = Number(existing?.request_count ?? limit);
  }

  const nextReset = new Date(`${day}T00:00:00.000Z`);
  nextReset.setUTCDate(nextReset.getUTCDate() + 1);
  const retryAfterSeconds = Math.max(1, Math.ceil((nextReset.getTime() - now.getTime()) / 1000));

  return {
    allowed,
    limit,
    remaining: Math.max(0, limit - Number(requestCount)),
    resetAt: nextReset.toISOString(),
    retryAfterSeconds
  };
}


export async function refundGenerationCredit({ db, userId, creditId, now = new Date() }) {
  if (!db || typeof db.prepare !== "function" || !userId || !creditId) return false;
  const id = crypto.randomUUID();
  const result = await db.prepare(`
    INSERT INTO credit_ledger
      (id,user_id,delta_credits,reason,source_type,source_id,idempotency_key,created_at)
    SELECT ?, ?, 1, 'Refund for failed AI generation', 'refund', ?, ?, ?
    WHERE EXISTS (
      SELECT 1 FROM credit_ledger
      WHERE id = ? AND user_id = ? AND source_type = 'usage' AND delta_credits = -1
    )
    ON CONFLICT(idempotency_key) DO NOTHING
    RETURNING id
  `).bind(id, userId, creditId, "generation-refund:" + creditId, now.toISOString(), creditId, userId).first();
  return Boolean(result?.id);
}
