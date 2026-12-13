function jsonError(message, status = 503) {
  return Response.json({ success: false, error: message }, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

function safeAmount(value) {
  if (value == null) return null;
  const amount = Number(value);
  return Number.isSafeInteger(amount) && amount >= 0 ? amount : null;
}

function safeCredits(value) {
  const credits = Number(value);
  return Number.isSafeInteger(credits) && credits >= 0 ? credits : 0;
}

/**
 * Return only fields intended for the public pricing page.
 * Never expose provider IDs, webhook data, customer records or raw entitlements.
 */
export async function listPublicSubscriptionPlans(db) {
  if (!db || typeof db.prepare !== "function") {
    throw new Error("BILLING_DATABASE_UNAVAILABLE");
  }

  const result = await db.prepare(`
    SELECT code, display_name, display_order,
           monthly_amount_paise, yearly_amount_paise, included_credits
    FROM subscription_plans
    WHERE is_active = 1
    ORDER BY display_order ASC, code ASC
  `).all();

  const rows = Array.isArray(result?.results) ? result.results : [];
  return rows
    .filter(row => typeof row.code === "string" && /^[a-z][a-z0-9_-]{1,31}$/.test(row.code))
    .map(row => ({
      code: row.code,
      name: String(row.display_name || row.code).slice(0, 60),
      order: safeCredits(row.display_order),
      monthlyAmountPaise: safeAmount(row.monthly_amount_paise),
      yearlyAmountPaise: safeAmount(row.yearly_amount_paise),
      includedCredits: safeCredits(row.included_credits)
    }));
}

export async function onRequestGet({ request, env }) {
  const { previewDatabaseIsolated, previewDatabaseIsolationError } = await import("../_contact.js");
  if (!previewDatabaseIsolated(request, env)) return jsonError(previewDatabaseIsolationError().error, 503);
  try {
    const plans = await listPublicSubscriptionPlans(env?.DB);
    return Response.json({ success: true, currency: "INR", plans }, {
      headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=30" }
    });
  } catch (error) {
    console.error("Public subscription catalogue unavailable:", error?.message || error);
    return jsonError("Pricing information is temporarily unavailable. Please try again later.");
  }
}
