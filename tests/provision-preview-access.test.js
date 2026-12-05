import test from "node:test";
import assert from "node:assert/strict";
import { findUniquePreviewAccessApp, collectCloudflarePages, summarizeServiceAuthPolicies } from "../scripts/provision-preview-access.mjs";
import { classifyPreviewHttpFailure } from "../scripts/preview-smoke.mjs";

const PRODUCTION_DOMAIN = "ai-creation-universe.pages.dev";
const app = { id: "pages-access-app", domain: PRODUCTION_DOMAIN };

test("finds the unique Pages Access app by its primary project hostname", () => {
  assert.equal(findUniquePreviewAccessApp([app, { id: "other", domain: "other.example.com" }]), app);
});

test("does not require Preview-tab metadata that the Access Apps API does not expose", () => {
  assert.equal(findUniquePreviewAccessApp([{ ...app, destinations: undefined }]).id, app.id);
});

test("fails closed when the project Access app is missing or duplicated", () => {
  assert.throws(() => findUniquePreviewAccessApp([]), /application was not found/);
  assert.throws(() => findUniquePreviewAccessApp([app, { ...app, id: "second-app" }]), /Multiple Cloudflare Access applications/);
});

test("fails closed when the matching application has no usable ID", () => {
  assert.throws(() => findUniquePreviewAccessApp([{ domain: PRODUCTION_DOMAIN }]), /no valid ID/);
  assert.throws(() => findUniquePreviewAccessApp([{ ...app, id: " " }]), /no valid ID/);
});

test("collects every Cloudflare page before returning results", async () => {
  const requested = [];
  const records = await collectCloudflarePages(async page => {
    requested.push(page);
    return { result: [{ id: "record-" + page }], result_info: { page, total_pages: 2 } };
  }, "apps");
  assert.deepEqual(requested, [1, 2]);
  assert.deepEqual(records.map(item => item.id), ["record-1", "record-2"]);
});

test("supports Cloudflare list responses wrapped in a named result array", async () => {
  const records = await collectCloudflarePages(async page => ({
    result: { apps: [{ id: "wrapped-" + page }] }, result_info: { page, total_pages: 1 }
  }), "apps");
  assert.deepEqual(records, [{ id: "wrapped-1" }]);
});

test("accepts only an empty first page with zero reported pages", async () => {
  assert.deepEqual(await collectCloudflarePages(async () => ({ result: [], result_info: { total_pages: 0 } }), "apps"), []);
});

test("fails closed on invalid or incomplete Cloudflare pagination metadata", async () => {
  await assert.rejects(() => collectCloudflarePages(async () => ({ result: [], result_info: { total_pages: 101 } }), "apps"), /invalid or excessive page count/);
  await assert.rejects(() => collectCloudflarePages(async () => ({ result: [] }), "apps"), /omitted pagination metadata/);
  await assert.rejects(() => collectCloudflarePages(async page => ({
    result: page === 1 ? [{ id: "first" }] : [], result_info: { total_pages: 2 }
  }), "apps"), /ended before all reported pages/);
});

test("fails closed when Cloudflare changes total_pages between list responses", async () => {
  const requested = [];
  await assert.rejects(() => collectCloudflarePages(async page => {
    requested.push(page);
    return { result: [{ id: "record-" + page }], result_info: { page, total_pages: page === 1 ? 3 : 1 } };
  }, "apps"), /pagination metadata changed between pages/);
  assert.deepEqual(requested, [1, 2]);
});

test("summarizes service-token policies without exposing token identifiers", () => {
  const summary = summarizeServiceAuthPolicies([
    { name: "Members Allow", decision: "allow", include: [{ email: { email: "owner@example.com" } }] },
    { name: "CI Preview Service Token", decision: "non_identity", include: [{ service_token: { token_id: "secret-token-id" } }] },
    { name: "mTLS Automation", decision: "non_identity", include: [{ certificate: {} }] },
    { name: "Tagged Service Tokens", decision: "non_identity", include: [{ service_token_tag: { key: "env", value: "ci" } }] }
  ]);
  assert.deepEqual(summary, {
    totalPolicies: 4,
    serviceAuthPolicyCount: 3,
    serviceTokenPolicyCount: 2,
    serviceTokenPolicyNames: ["CI Preview Service Token", "Tagged Service Tokens"]
  });
  assert.equal(JSON.stringify(summary).includes("secret-token-id"), false);
});

test("reports an empty policy inventory as no Service Auth authorization", () => {
  assert.deepEqual(summarizeServiceAuthPolicies([]), {
    totalPolicies: 0,
    serviceAuthPolicyCount: 0,
    serviceTokenPolicyCount: 0,
    serviceTokenPolicyNames: []
  });
});

test("classifies an Access-branded 403 without logging the response body", () => {
  const result = classifyPreviewHttpFailure(403, {
    server: "cloudflare",
    "cf-ray": "abc123"
  }, "<html><title>Cloudflare Access</title><p>private content</p></html>");
  assert.equal(result.status, 403);
  assert.equal(result.server, "cloudflare");
  assert.equal(result.cfRay, "abc123");
  assert.match(result.diagnosis, /Cloudflare Access denial/);
  assert.equal(JSON.stringify(result).includes("private content"), false);
});

test("distinguishes Cloudflare challenge responses from Access denials", () => {
  const result = classifyPreviewHttpFailure(403, {
    "cf-mitigated": "challenge",
    "cf-ray": "ray456"
  }, "<html><title>Just a moment...</title></html>");
  assert.match(result.diagnosis, /security challenge/);
  assert.equal(result.cfMitigated, "challenge");
});

test("keeps unidentified 403 responses actionable without assuming Access is the cause", () => {
  const result = classifyPreviewHttpFailure(403, {}, "<html><title>Forbidden</title></html>");
  assert.match(result.diagnosis, /not identified as a Cloudflare Access denial/);
  assert.equal(result.server, "not reported");
});
