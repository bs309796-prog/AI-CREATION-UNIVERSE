import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  buildOwnerPreviewPolicy,
  buildPreviewServiceAuthPolicy,
  planOwnerPreviewPolicyChange,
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
  assert.equal(hasUnapprovedPreviewServiceAuthPolicy([
    { decision: "non_identity", include: [] }
  ], "ci-token-id"), true);
});

test("manual Access provisioner wires the owner and CI token without running on normal pushes", async () => {
  const script = await readFile(new URL("../scripts/provision-preview-access.mjs", import.meta.url), "utf8");
  const workflow = await readFile(new URL("../.github/workflows/website-studio-build.yml", import.meta.url), "utf8");
  const accessJob = workflow.slice(workflow.indexOf("  provision-preview-access:"));
  assert.match(script, /planOwnerPreviewPolicyChange\(policies, OWNER_EMAIL\)/);
  assert.match(script, /buildPreviewServiceAuthPolicy\(SERVICE_TOKEN_ID\)/);
  assert.match(script, /hasPreviewServiceAuthPolicy\(verifiedPolicies, SERVICE_TOKEN_ID\)/);
  assert.match(accessJob, /if: github\.event_name == 'workflow_dispatch' && inputs\.operation == 'preview-access'/);
  assert.match(accessJob, /CF_ACCESS_CLIENT_ID: \$\{\{ secrets\.CF_ACCESS_CLIENT_ID \}\}/);
  assert.match(accessJob, /CF_ACCESS_CLIENT_SECRET: \$\{\{ secrets\.CF_ACCESS_CLIENT_SECRET \}\}/);
});

test("manual workflow dispatch isolates Preview Access from all other provisioning jobs", async () => {
  const workflow = await readFile(new URL("../.github/workflows/website-studio-build.yml", import.meta.url), "utf8");
  const d1Job = workflow.slice(workflow.indexOf("  provision-preview-d1:"), workflow.indexOf("  provision-preview-shared-hosting-d1:"));
  const sharedHostingJob = workflow.slice(workflow.indexOf("  provision-preview-shared-hosting:"), workflow.indexOf("  provision-preview-access:"));
  const accessJob = workflow.slice(workflow.indexOf("  provision-preview-access:"));
  assert.match(workflow, /workflow_dispatch:\s+inputs:\s+operation:/);
  assert.ok(workflow.includes("          - validate\n          - preview-access"));
  assert.match(workflow, /inputs\.operation == 'validate'/);
  assert.match(d1Job, /if: github\.event_name == 'push' && github\.ref == 'refs\/heads\/website-studio-completion'/);
  assert.doesNotMatch(d1Job, /workflow_dispatch/);
  assert.match(sharedHostingJob, /if: false/);
  assert.doesNotMatch(workflow, /inputs\.operation == 'shared-hosting'/);
  assert.match(accessJob, /inputs\.operation == 'preview-access'/);
});


test("Access provisioning uses a distinct Service Token resource ID secret", async () => {
  const script = await readFile(new URL("../scripts/provision-preview-access.mjs", import.meta.url), "utf8");
  const workflow = await readFile(new URL("../.github/workflows/website-studio-build.yml", import.meta.url), "utf8");
  assert.match(script, /process\.env\.CF_ACCESS_SERVICE_TOKEN_ID/);
  assert.doesNotMatch(script, /process\.env\.CF_ACCESS_CLIENT_ID/);
  assert.match(workflow, /CF_ACCESS_SERVICE_TOKEN_ID: \$\{\{ secrets\.CF_ACCESS_SERVICE_TOKEN_ID \}\}/);
  assert.match(workflow, /CF_ACCESS_CLIENT_ID: \$\{\{ secrets\.CF_ACCESS_CLIENT_ID \}\}/);
  assert.match(workflow, /CF_ACCESS_CLIENT_SECRET: \$\{\{ secrets\.CF_ACCESS_CLIENT_SECRET \}\}/);
});


test("owner policy provisioning updates only its uniquely named managed policy", () => {
  const body = buildOwnerPreviewPolicy("owner@example.com");
  const plan = planOwnerPreviewPolicyChange([{ ...body, id: "managed-owner-policy" }], "owner@example.com");
  assert.equal(plan.method, "PUT");
  assert.equal(plan.policyId, "managed-owner-policy");
  assert.deepEqual(plan.body, body);
});

test("owner policy provisioning creates a policy when no Allow policy exists", () => {
  const plan = planOwnerPreviewPolicyChange([buildPreviewServiceAuthPolicy("ci-token-id")], "owner@example.com");
  assert.equal(plan.method, "POST");
  assert.equal(plan.policyId, null);
  assert.equal(plan.body.name, "Allow Website Studio owner Preview access");
});

test("owner policy provisioning refuses unrelated or ambiguous Allow policies", () => {
  const unrelated = { id: "existing-group-policy", name: "Existing team access", decision: "allow", include: [{ email: { email: "team@example.com" } }] };
  assert.throws(() => planOwnerPreviewPolicyChange([unrelated], "owner@example.com"), /Unmanaged Allow policies/);
  assert.throws(() => planOwnerPreviewPolicyChange([
    { ...buildOwnerPreviewPolicy("owner@example.com"), id: "one" },
    { ...buildOwnerPreviewPolicy("owner@example.com"), id: "two" }
  ], "owner@example.com"), /Multiple managed owner/);
});

test("Preview smoke refuses to pass when Access credentials are absent or Access blocks the app", async () => {
  const script = await readFile(new URL("../scripts/preview-smoke.mjs", import.meta.url), "utf8");
  assert.match(script, /if \(!hasAccessServiceToken\)/);
  assert.match(script, /Authenticated Preview smoke requires both/);
  assert.match(script, /Cloudflare Access rejected the configured service token/);
  assert.doesNotMatch(script, /Preview smoke skipped: no Cloudflare Access service token/);
});
