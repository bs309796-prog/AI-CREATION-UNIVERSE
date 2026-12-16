import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const validation = await readFile(new URL("../.github/workflows/website-studio-validation.yml", import.meta.url), "utf8");
const build = await readFile(new URL("../.github/workflows/website-studio-build.yml", import.meta.url), "utf8");

test("both workflows keep repository permissions read-only and avoid privileged pull_request_target", () => {
  for (const workflow of [validation, build]) {
    assert.ok(workflow.includes("permissions:"));
    assert.ok(workflow.includes("contents: read"));
    assert.doesNotMatch(workflow, /pull_request_target:/);
  }
});

test("deployed Preview smoke only runs on trusted branch push or manual dispatch", () => {
  const start = validation.indexOf("      - name: Smoke test deployed Cloudflare Preview");
  assert.notEqual(start, -1);
  const step = validation.slice(start);
  assert.ok(step.includes("github.event_name == 'workflow_dispatch'"));
  assert.ok(step.includes("github.event_name == 'push'"));
  assert.ok(step.includes("ws-micro-010-retention-regression-tests"));
  assert.ok(step.includes("CF_ACCESS_CLIENT_ID"));
  assert.ok(step.includes("CF_ACCESS_CLIENT_SECRET"));
  assert.ok(!step.includes("pull_request"));
});

test("Cloudflare provisioning remains branch/event restricted and shared hosting remains disabled", () => {
  const d1 = build.slice(build.indexOf("  provision-preview-d1:"), build.indexOf("  provision-preview-shared-hosting-d1:"));
  const sharedD1 = build.slice(build.indexOf("  provision-preview-shared-hosting-d1:"), build.indexOf("  provision-preview-shared-hosting:"));
  const shared = build.slice(build.indexOf("  provision-preview-shared-hosting:"), build.indexOf("  provision-preview-access:"));
  const access = build.slice(build.indexOf("  provision-preview-access:"));
  assert.ok(d1.includes("refs/heads/website-studio-completion"));
  assert.ok(sharedD1.includes("refs/heads/website-studio-completion"));
  assert.ok(shared.includes("if: false"));
  assert.ok(access.includes("github.event_name == 'workflow_dispatch'"));
  assert.ok(access.includes("inputs.operation == 'preview-access'"));
});

test("manual validation dispatch is separate from Cloudflare provisioning", () => {
  const buildJob = build.slice(build.indexOf("  build:"), build.indexOf("  provision-preview-d1:"));
  assert.ok(buildJob.includes("inputs.operation == 'validate'"));
  assert.ok(!buildJob.includes("CLOUDFLARE_API_TOKEN"));
});
