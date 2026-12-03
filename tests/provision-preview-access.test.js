import test from "node:test";
import assert from "node:assert/strict";
import { planOwnerOnlyAccessPolicy } from "../scripts/provision-preview-access.mjs";

const OWNER = "owner@example.com";
const TARGET = "Allow Website Studio owner Preview access";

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
