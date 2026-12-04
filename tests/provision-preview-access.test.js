import test from "node:test";
import assert from "node:assert/strict";
import { findUniquePreviewAccessApp, planOwnerOnlyAccessPolicy } from "../scripts/provision-preview-access.mjs";

const OWNER = "owner@example.com";
const TARGET = "Allow Website Studio owner Preview access";
const PREVIEW_DOMAIN = "*.ai-creation-universe.pages.dev";

test("selects the sole exact-hostname Pages Preview Access application", () => {
  const app = { id: "preview-app-1", domain: PREVIEW_DOMAIN };
  assert.equal(findUniquePreviewAccessApp([app, { id: "other", domain: "other.example.com" }]), app);
});

test("fails closed when the Pages Preview Access application is missing or duplicated", () => {
  assert.throws(() => findUniquePreviewAccessApp([]), /application was not found/);
  assert.throws(() => findUniquePreviewAccessApp([
    { id: "preview-app-1", domain: PREVIEW_DOMAIN },
    { id: "preview-app-2", domain: PREVIEW_DOMAIN }
  ]), /Multiple Cloudflare Access applications/);
});

test("fails closed when the matching Pages Preview Access application has no usable ID", () => {
  assert.throws(() => findUniquePreviewAccessApp([
    { domain: PREVIEW_DOMAIN }
  ]), /has no valid ID/);
  assert.throws(() => findUniquePreviewAccessApp([
    { id: "preview-app-1", domain: PREVIEW_DOMAIN },
    { domain: PREVIEW_DOMAIN }
  ]), /Multiple Cloudflare Access applications/);
  assert.throws(() => findUniquePreviewAccessApp([
    { id: "   ", domain: PREVIEW_DOMAIN }
  ]), /has no valid ID/);
});

test("plans a new owner-only policy when no Allow policy exists", () => {
  const plan = planOwnerOnlyAccessPolicy([{ id: "deny-1", decision: "deny", name: "Deny unknown" }], OWNER);
  assert.equal(plan.existingPolicyId, null);
  assert.deepEqual(plan.policyBody, {
    name: TARGET,
    decision: "allow",
    include: [{ email: { email: OWNER } }],
    exclude: [],
    require: []
  });
});

test("updates only the existing dedicated Website Studio owner policy", () => {
  const plan = planOwnerOnlyAccessPolicy([{ id: "owner-policy-1", decision: "allow", name: TARGET }], OWNER);
  assert.equal(plan.existingPolicyId, "owner-policy-1");
  assert.equal(plan.policyBody.include[0].email.email, OWNER);
});

test("refuses to rewrite an unrelated existing Allow policy", () => {
  assert.throws(
    () => planOwnerOnlyAccessPolicy([{ id: "team-policy", decision: "allow", name: "Engineering team" }], OWNER),
    /Unrecognized Cloudflare Access Allow policies/
  );
});

test("refuses non-identity and unknown Access policy decisions before changing configuration", () => {
  for (const decision of ["non_identity", "unexpected"]) {
    assert.throws(
      () => planOwnerOnlyAccessPolicy([{ id: "policy-1", decision, name: "Unexpected policy" }], OWNER),
      /unsupported or non-identity/
    );
  }
});

test("refuses any Bypass policy before changing Access configuration", () => {
  assert.throws(
    () => planOwnerOnlyAccessPolicy([{ id: "bypass-1", decision: "bypass", name: "Emergency bypass" }], OWNER),
    /Bypass policy exists/
  );
});

test("refuses duplicate dedicated owner policies rather than guessing", () => {
  assert.throws(
    () => planOwnerOnlyAccessPolicy([
      { id: "owner-1", decision: "allow", name: TARGET },
      { id: "owner-2", decision: "allow", name: TARGET }
    ], OWNER),
    /Multiple Website Studio owner Preview Access policies/
  );
});


test("rejects a read-back policy that also includes an extra identity selector", async () => {
  const { isVerifiedOwnerOnlyAccessPolicy } = await import("../scripts/provision-preview-access.mjs");
  assert.equal(isVerifiedOwnerOnlyAccessPolicy({
    name: TARGET, decision: "allow",
    include: [{ email: { email: OWNER } }, { everyone: {} }], exclude: [], require: []
  }, OWNER), false);
});

test("rejects read-back policies with exclusions or requirements", async () => {
  const { isVerifiedOwnerOnlyAccessPolicy } = await import("../scripts/provision-preview-access.mjs");
  assert.equal(isVerifiedOwnerOnlyAccessPolicy({
    name: TARGET, decision: "allow", include: [{ email: { email: OWNER } }],
    exclude: [{ email: { email: "other@example.com" } }], require: []
  }, OWNER), false);
  assert.equal(isVerifiedOwnerOnlyAccessPolicy({
    name: TARGET, decision: "allow", include: [{ email: { email: OWNER } }],
    exclude: [], require: [{ email: { email: OWNER } }]
  }, OWNER), false);
});

test("accepts only the exact single-owner policy on read-back", async () => {
  const { isVerifiedOwnerOnlyAccessPolicy } = await import("../scripts/provision-preview-access.mjs");
  assert.equal(isVerifiedOwnerOnlyAccessPolicy({
    name: TARGET, decision: "allow", include: [{ email: { email: OWNER } }],
    exclude: [], require: []
  }, OWNER), true);
});

test("fails closed on malformed owner email selectors without throwing", async () => {
  const { isVerifiedOwnerOnlyAccessPolicy } = await import("../scripts/provision-preview-access.mjs");
  for (const malformedEmail of [null, 7, {}, []]) {
    assert.equal(isVerifiedOwnerOnlyAccessPolicy({
      name: TARGET, decision: "allow", include: [{ email: { email: malformedEmail } }],
      exclude: [], require: []
    }, OWNER), false);
  }
  assert.equal(isVerifiedOwnerOnlyAccessPolicy({
    name: TARGET, decision: "allow", include: [{ email: { email: OWNER } }],
    exclude: [], require: []
  }, "  "), false);
});

test("rejects extra fields in the owner email selector shape", async () => {
  const { isVerifiedOwnerOnlyAccessPolicy } = await import("../scripts/provision-preview-access.mjs");
  assert.equal(isVerifiedOwnerOnlyAccessPolicy({
    name: TARGET, decision: "allow",
    include: [{ email: { email: OWNER, domain: "example.com" } }],
    exclude: [], require: []
  }, OWNER), false);
  assert.equal(isVerifiedOwnerOnlyAccessPolicy({
    name: TARGET, decision: "allow",
    include: [{ email: { email: OWNER }, everyone: {} }],
    exclude: [], require: []
  }, OWNER), false);
});


test("requires existing deployment environment variables to survive Preview isolation update", async () => {
  const { hasPreservedEnvironmentVariables } = await import("../scripts/provision-preview-access.mjs");
  const before = {
    PUBLIC_API_URL: { type: "plain_text", value: "https://api.example.test" },
    SECRET_TOKEN: { type: "secret_text", value: "unchanged-secret" }
  };
  assert.equal(hasPreservedEnvironmentVariables(before, {
    ...before, PREVIEW_DB_ISOLATED: { type: "plain_text", value: "true" }
  }), true);
  assert.equal(hasPreservedEnvironmentVariables(before, {
    PUBLIC_API_URL: before.PUBLIC_API_URL,
    SECRET_TOKEN: { type: "secret_text", value: "changed-secret" }
  }), false);
  assert.equal(hasPreservedEnvironmentVariables(before, {
    PUBLIC_API_URL: before.PUBLIC_API_URL
  }), false);
  assert.equal(hasPreservedEnvironmentVariables(before, null), false);
});

test("collects every Cloudflare page before security policy evaluation", async () => {
  const { collectCloudflarePages } = await import("../scripts/provision-preview-access.mjs");
  const requested = [];
  const records = await collectCloudflarePages(async page => {
    requested.push(page);
    return {
      success: true,
      result: [{ id: "policy-" + page, decision: page === 2 ? "bypass" : "deny" }],
      result_info: { page, total_pages: 2 }
    };
  }, "policies");
  assert.deepEqual(requested, [1, 2]);
  assert.deepEqual(records.map(item => item.id), ["policy-1", "policy-2"]);
  assert.equal(records.some(item => item.decision === "bypass"), true);
  assert.throws(() => planOwnerOnlyAccessPolicy(records, OWNER), /Bypass policy exists/);
});

test("supports Cloudflare list responses wrapped in a named result array", async () => {
  const { collectCloudflarePages } = await import("../scripts/provision-preview-access.mjs");
  const records = await collectCloudflarePages(async page => ({
    result: { policies: [{ id: "wrapped-" + page }] },
    result_info: { page, total_pages: 1 }
  }), "policies");
  assert.deepEqual(records, [{ id: "wrapped-1" }]);
});

test("fails closed on invalid or incomplete Cloudflare pagination metadata", async () => {
  const { collectCloudflarePages } = await import("../scripts/provision-preview-access.mjs");
  const empty = await collectCloudflarePages(async () => ({
    result: [], result_info: { total_pages: 0 }
  }), "policies");
  assert.deepEqual(empty, []);
  await assert.rejects(
    () => collectCloudflarePages(async () => ({
      result: [], result_info: { total_pages: 101 }
    }), "policies"),
    /invalid or excessive page count/
  );
  await assert.rejects(
    () => collectCloudflarePages(async () => ({ result: [] }), "policies"),
    /omitted pagination metadata/
  );
  await assert.rejects(
    () => collectCloudflarePages(async page => ({
      result: page === 1 ? [{ id: "first" }] : [],
      result_info: { total_pages: 2 }
    }), "policies"),
    /ended before all reported pages/
  );
});


test("fails closed when Cloudflare changes total_pages between list responses", async () => {
  const { collectCloudflarePages } = await import("../scripts/provision-preview-access.mjs");
  const requested = [];
  await assert.rejects(
    () => collectCloudflarePages(async page => {
      requested.push(page);
      return {
        result: [{ id: "policy-" + page }],
        result_info: { page, total_pages: page === 1 ? 3 : 1 }
      };
    }, "policies"),
    /pagination metadata changed between pages/
  );
  assert.deepEqual(requested, [1, 2]);
});
