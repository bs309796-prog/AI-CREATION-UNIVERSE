import test from "node:test";
import assert from "node:assert/strict";
import { listPublicSubscriptionPlans, onRequestGet } from "../functions/api/billing/plans.js";

function makeDb(rows) {
  let statement = "";
  return {
    get statement() { return statement; },
    prepare(sql) {
      statement = sql;
      return { async all() { return { results: rows }; } };
    }
  };
}

test("public plan catalogue returns only active-plan fields in display order", async () => {
  const db = makeDb([
    { code: "pro", display_name: "Pro", display_order: 4, monthly_amount_paise: 99900, yearly_amount_paise: 999000, included_credits: 1200, is_active: 1, provider_secret: "never expose" },
    { code: "free", display_name: "Free", display_order: 1, monthly_amount_paise: 0, yearly_amount_paise: 0, included_credits: 0, is_active: 1 }
  ]);
  const plans = await listPublicSubscriptionPlans(db);
  assert.match(db.statement, /WHERE is_active = 1/);
  assert.match(db.statement, /ORDER BY display_order ASC/);
  assert.deepEqual(plans[0], {
    code: "pro", name: "Pro", order: 4,
    monthlyAmountPaise: 99900, yearlyAmountPaise: 999000, includedCredits: 1200
  });
  assert.equal("provider_secret" in plans[0], false);
  assert.equal(plans.length, 2);
});

test("public plan catalogue safely normalizes invalid amounts and identifiers", async () => {
  const db = makeDb([
    { code: "valid-plan", display_name: "Valid", display_order: -1, monthly_amount_paise: -50, yearly_amount_paise: "not-a-number", included_credits: -8 },
    { code: "BAD CODE", display_name: "Invalid", display_order: 2, monthly_amount_paise: 500, yearly_amount_paise: 5000, included_credits: 50 }
  ]);
  assert.deepEqual(await listPublicSubscriptionPlans(db), [{
    code: "valid-plan", name: "Valid", order: 0,
    monthlyAmountPaise: null, yearlyAmountPaise: null, includedCredits: 0
  }]);
});

test("public pricing endpoint returns no-store error when D1 is unavailable", async () => {
  const response = await onRequestGet({ request: new Request("https://ai-creation-universe.pages.dev/api/health"), env: {} });
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal((await response.json()).success, false);
});

test("public pricing endpoint returns a short-cache INR catalogue", async () => {
  const response = await onRequestGet({ request: new Request("https://ai-creation-universe.pages.dev/api/health"), env: { DB: makeDb([
    { code: "free", display_name: "Free", display_order: 1, monthly_amount_paise: 0, yearly_amount_paise: 0, included_credits: 0 }
  ]) } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "public, max-age=30, stale-while-revalidate=30");
  assert.deepEqual(await response.json(), {
    success: true, currency: "INR",
    plans: [{ code: "free", name: "Free", order: 1, monthlyAmountPaise: 0, yearlyAmountPaise: 0, includedCredits: 0 }]
  });
});

test("Public pricing catalogue blocks Preview reads from shared D1", async () => {
  const request = new Request("https://website-studio-step1-editor.ai-creation-universe.pages.dev/api/billing/plans");
  const response = await onRequestGet({ request, env: { DB: makeDb([]) } });
  assert.equal(response.status, 503);
});
