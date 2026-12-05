import test from "node:test";
import assert from "node:assert/strict";
import {
  buildOwnerPreviewPolicy,
  buildPreviewServiceAuthPolicy,
  hasOwnerPreviewAllowPolicy,
  hasPreviewServiceAuthPolicy,
  hasPreviewBypassPolicy,
  hasUnapprovedPreviewServiceAuthPolicy
} from "../scripts/preview-access-policy.mjs";

test("owner Preview policy is a normalized email allow-list", () => {
  assert.deepEqual(buildOwnerPreviewPolicy(" Owner@Example.com "), {
    name: "Allow Website Studio owner Preview access",
    decision: "allow",
    include: [{ email: { email: "owner@example.com" } }],
    exclude: [],
    require: []
  });
  assert.throws(() => buildOwnerPreviewPolicy("not-an-email"), /valid owner email/);
});

test("CI Preview policy uses a specific non-identity service token", () => {
  assert.deepEqual(buildPreviewServiceAuthPolicy("service-token-id"), {
    name: "Allow Website Studio CI Preview service token",
    decision: "non_identity",
    include: [{ service_token: { token_id: "service-token-id" } }],
    exclude: [],
    require: []
  });
  assert.throws(() => buildPreviewServiceAuthPolicy(""), /service-token ID/);
});

test("policy read-back verifies the exact owner email and CI token", () => {
  const policies = [buildOwnerPreviewPolicy("owner@example.com"), buildPreviewServiceAuthPolicy("ci-token-id")];
  assert.equal(hasOwnerPreviewAllowPolicy(policies, "OWNER@example.com"), true);
  assert.equal(hasPreviewServiceAuthPolicy(policies, "ci-token-id"), true);
  assert.equal(hasPreviewServiceAuthPolicy(policies, "different-token-id"), false);
  assert.equal(hasPreviewBypassPolicy(policies), false);
});

test("owner email policy alone does not falsely verify CI Service Auth", () => {
  const policies = [buildOwnerPreviewPolicy("owner@example.com")];
  assert.equal(hasOwnerPreviewAllowPolicy(policies, "owner@example.com"), true);
  assert.equal(hasPreviewServiceAuthPolicy(policies, "ci-token-id"), false);
});

test("a bypass policy is detected and must block Preview provisioning", () => {
  assert.equal(hasPreviewBypassPolicy([{ decision: "bypass" }]), true);
  assert.equal(hasPreviewBypassPolicy([{ decision: "allow" }]), false);
});

test("broad or unrelated Service Auth policies fail closed", () => {
  assert.equal(hasUnapprovedPreviewServiceAuthPolicy([
    buildPreviewServiceAuthPolicy("ci-token-id")
  ], "ci-token-id"), false);
  assert.equal(hasUnapprovedPreviewServiceAuthPolicy([
    buildPreviewServiceAuthPolicy("other-token-id")
  ], "ci-token-id"), true);
  assert.equal(hasUnapprovedPreviewServiceAuthPolicy([
    { decision: "non_identity", include: [{ any_valid_service_token: {} }] }
  ], "ci-token-id"), true);
});
