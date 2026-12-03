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

\ntest("rejects a read-back policy that also includes an extra identity selector", async () => {\n  const { isVerifiedOwnerOnlyAccessPolicy } = await import("../scripts/provision-preview-access.mjs");\n  assert.equal(isVerifiedOwnerOnlyAccessPolicy({\n    name: TARGET, decision: "allow",\n    include: [{ email: { email: OWNER } }, { everyone: {} }], exclude: [], require: []\n  }, OWNER), false);\n});\n\ntest("rejects read-back policies with exclusions or requirements", async () => {\n  const { isVerifiedOwnerOnlyAccessPolicy } = await import("../scripts/provision-preview-access.mjs");\n  assert.equal(isVerifiedOwnerOnlyAccessPolicy({\n    name: TARGET, decision: "allow", include: [{ email: { email: OWNER } }],\n    exclude: [{ email: { email: "other@example.com" } }], require: []\n  }, OWNER), false);\n  assert.equal(isVerifiedOwnerOnlyAccessPolicy({\n    name: TARGET, decision: "allow", include: [{ email: { email: OWNER } }],\n    exclude: [], require: [{ email: { email: OWNER } }]\n  }, OWNER), false);\n});\n\ntest("accepts only the exact single-owner policy on read-back", async () => {\n  const { isVerifiedOwnerOnlyAccessPolicy } = await import("../scripts/provision-preview-access.mjs");\n  assert.equal(isVerifiedOwnerOnlyAccessPolicy({\n    name: TARGET, decision: "allow", include: [{ email: { email: OWNER } }],\n    exclude: [], require: []\n  }, OWNER), true);\n});\n