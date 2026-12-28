import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { onRequestGet, onRequestPost } from "../functions/api/publish-shared-website.js";
import { sha256Hex } from "../functions/api/_contact.js";

const PROJECT_ID = "123e4567-e89b-42d3-a456-426614174000";
const OWNER_KEY = "A".repeat(48);

async function makeEnv({ putError = false, enabled = true, baseDomain = "sites.example.test", quotaBlocked = false, quotaUnavailable = false, quotaSchemaMissing = false, contactSchemaMissing = false, activationRace = false, activationReadError = false, domainOwnedByOther = false, domainRace = false, existingReleaseId = null, ownerProjectId = PROJECT_ID } = {}) {
  const calls = [];
  const state = { activeReleaseId: existingReleaseId };
  const ownerKeyHash = await sha256Hex(OWNER_KEY);
  const DB = {
    withSession(consistency) {
      calls.push({ type: "session", consistency });
      return this;
    },
    prepare(sql) {
      const statement = {
        sql,
        values: [],
        bind(...values) {
          return { ...statement, values };
        },
        async first() {
          calls.push({ type: "first", sql, values: this.values });
          if (sql.includes("website_cloud_projects")) return this.values[0] === ownerProjectId ? { owner_key_hash: ownerKeyHash } : null;
          if (sql.includes("SELECT project_id") && sql.includes("website_site_domains") && sql.includes("WHERE hostname = ?")) {
            return domainOwnedByOther ? { project_id: "another-project" } : null;
          }
          if (sql.includes("SELECT current_release_id") && sql.includes("website_site_settings")) {
            if (activationReadError) throw new Error("activation verification unavailable");
            return state.activeReleaseId ? { current_release_id: state.activeReleaseId } : null;
          }
          if (sql.includes("INSERT INTO website_shared_publish_limits")) {
            if (quotaUnavailable) throw new Error("quota table unavailable");
            return quotaBlocked ? null : { request_count: 1 };
          }
          if (sql.includes("SELECT project_id FROM website_contact_rate_limits") && contactSchemaMissing) {
            throw new Error("no such table: website_contact_rate_limits");
          }
          if (sql.includes("SELECT project_id FROM website_shared_publish_limits")) {
            if (quotaSchemaMissing) throw new Error("no such table: website_shared_publish_limits");
            return { ready: 1 };
          }
          if (sql.includes("SELECT request_count FROM website_shared_publish_limits")) {
            if (quotaUnavailable) throw new Error("quota table unavailable");
            return { request_count: 5 };
          }
          if (
            sql.includes("SELECT project_id FROM website_cloud_project_versions LIMIT 1") ||
            sql.includes("SELECT project_id FROM website_contact_owners LIMIT 1") ||
            sql.includes("SELECT id FROM website_contact_messages LIMIT 1") ||
            sql.includes("SELECT project_id FROM website_contact_rate_limits LIMIT 1") ||
            sql.includes("SELECT project_id FROM website_site_releases LIMIT 1") ||
            sql.includes("SELECT project_id FROM website_site_settings LIMIT 1") ||
            sql.includes("SELECT hostname FROM website_site_domains LIMIT 1") ||
            sql.includes("SELECT project_id FROM website_shared_publish_limits LIMIT 1")
          ) return { ready: 1 };
          return null;
        },
        async run() {
          calls.push({ type: "run", sql, values: this.values });
          return { success: true };
        }
      };
      return statement;
    },
    async batch(statements) {
      calls.push({ type: "batch", statements });
      if (domainRace) throw new Error("NOT NULL constraint failed: website_site_domains.project_id");
      if (!activationRace) state.activeReleaseId = statements[2].values[1];
      return [];
    }
  };
  const objects = existingReleaseId ? [
    { key: `sites/${PROJECT_ID}/releases/${existingReleaseId}/index.html`, value: new TextEncoder().encode("<h1>Previous release</h1>"), options: { httpMetadata: { contentType: "text/html; charset=utf-8" } } },
    { key: `sites/${PROJECT_ID}/releases/${existingReleaseId}/assets/site.css`, value: new TextEncoder().encode("body{color:#111}"), options: { httpMetadata: { contentType: "text/css; charset=utf-8" } } }
  ] : [];
  const deletedKeys = [];
  const SITE_ASSETS = {
    async put(key, value, options) {
      if (putError) throw new Error("R2 write failed");
      objects.push({ key, value, options });
    },
    async delete(key) {
      deletedKeys.push(key);
    }
  };
  return { env: { DB, SITE_ASSETS, SHARED_HOSTING_ENABLED: enabled ? "true" : "false", SHARED_HOSTING_DOMAIN: baseDomain }, calls, objects, deletedKeys, state };
}

function makeRequest(body) {
  return new Request("https://studio.example.test/api/publish-shared-website", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

function validBody(overrides = {}) {
  return {
    projectId: PROJECT_ID,
    ownerKey: OWNER_KEY,
    projectName: "Example",
    files: [
      { path: "index.html", content: "<h1>Hello</h1>" },
      { path: "assets/site.css", content: "body{margin:0}" }
    ],
    ...overrides
  };
}

test("shared publishing mutations are blocked on Preview without isolated D1", async () => {
  const request = new Request("https://website-studio-generation-qu.ai-creation-universe.pages.dev/api/publish-shared-website", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({})
  });
  const response = await onRequestPost({ request, env: {} });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /isolated Preview D1/);
});

test("GET reports shared publishing unavailable until both bindings exist", async () => {
  const response = await onRequestGet({ request: new Request("https://ai-creation-universe.pages.dev/api/health"), env: {} });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.enabled, false);
  assert.equal(data.ready, false);
});

test("POST rejects a platform hostname already owned by another project before uploading", async () => {
  const { env, objects } = await makeEnv({ domainOwnedByOther: true });
  const response = await onRequestPost({ request: makeRequest(validBody()), env });
  const data = await response.json();
  assert.equal(response.status, 409);
  assert.match(data.error, /already assigned/);
  assert.equal(objects.length, 0);
});

test("POST atomically aborts activation if another project claims the platform hostname during publish", async () => {
  const { env, objects, deletedKeys, calls } = await makeEnv({ domainRace: true });
  const response = await onRequestPost({ request: makeRequest(validBody()), env });
  const data = await response.json();
  assert.equal(response.status, 409);
  assert.match(data.error, /already assigned/);
  assert.equal(objects.length, 2);
  assert.equal(deletedKeys.length, 2);
  assert.ok(calls.some(call => call.type === "batch"));
});

test("POST stores immutable R2 objects and atomically activates the new release", async () => {
  const { env, calls, objects } = await makeEnv();
  const response = await onRequestPost({ request: makeRequest(validBody()), env });
  const data = await response.json();
  assert.equal(response.status, 201);
  assert.equal(data.success, true);
  assert.ok(calls.some(call => call.type === "session" && call.consistency === "first-primary"));
  assert.equal(data.fileCount, 2);
  assert.equal(data.url, `https://site-${PROJECT_ID}.sites.example.test`);
  assert.equal(objects.length, 2);
  assert.ok(objects.every(item => item.key.includes(`sites/${PROJECT_ID}/releases/${data.releaseId}/`)));
  const batch = calls.find(call => call.type === "batch");
  assert.ok(batch);
  assert.equal(batch.statements.length, 4);
  assert.ok(batch.statements[2].sql.includes("website_site_settings"));
  assert.ok(batch.statements[3].sql.includes("website_site_domains"));
});

test("publishing a new release archives the prior release and never overwrites its immutable R2 objects", async () => {
  const previousReleaseId = "223e4567-e89b-42d3-a456-426614174000";
  const { env, calls, objects, state } = await makeEnv({ existingReleaseId: previousReleaseId });
  const previousObjects = objects.map(item => ({ ...item }));
  const response = await onRequestPost({ request: makeRequest(validBody()), env });
  const data = await response.json();

  assert.equal(response.status, 201);
  assert.equal(data.success, true);
  assert.notEqual(data.releaseId, previousReleaseId);
  assert.equal(state.activeReleaseId, data.releaseId);
  assert.deepEqual(objects.slice(0, previousObjects.length), previousObjects);
  const newObjects = objects.slice(previousObjects.length);
  assert.equal(newObjects.length, 2);
  assert.ok(newObjects.every(item => item.key.includes(`/releases/${data.releaseId}/`)));
  assert.ok(newObjects.every(item => !item.key.includes(`/releases/${previousReleaseId}/`)));

  const batch = calls.find(call => call.type === "batch");
  assert.ok(batch);
  assert.match(batch.statements[0].sql, /SET status = 'archived'/);
  assert.match(batch.statements[1].sql, /SET status = 'published'/);
  assert.equal(batch.statements[1].values[1], data.releaseId);
});

test("a test project's public platform URL remains stable across multiple published releases", async () => {
  const { env, objects, state, calls } = await makeEnv();
  const firstResponse = await onRequestPost({ request: makeRequest(validBody()), env });
  const first = await firstResponse.json();
  assert.equal(firstResponse.status, 201);
  assert.equal(first.success, true);

  const secondResponse = await onRequestPost({
    request: makeRequest(validBody({
      files: [
        { path: "index.html", content: "<h1>Updated test release</h1>" },
        { path: "assets/site.css", content: "body{margin:1rem}" }
      ]
    })),
    env
  });
  const second = await secondResponse.json();
  const stableUrl = `https://site-${PROJECT_ID}.sites.example.test`;

  assert.equal(secondResponse.status, 201);
  assert.equal(second.success, true);
  assert.equal(first.url, stableUrl);
  assert.equal(second.url, stableUrl);
  assert.equal(first.hostname, second.hostname);
  assert.notEqual(first.releaseId, second.releaseId);
  assert.equal(state.activeReleaseId, second.releaseId);
  assert.equal(objects.length, 4);
  assert.ok(objects.slice(0, 2).every(item => item.key.includes(`/releases/${first.releaseId}/`)));
  assert.ok(objects.slice(2).every(item => item.key.includes(`/releases/${second.releaseId}/`)));
  assert.equal(calls.filter(call => call.type === "batch").length, 2);
});

test("POST preserves release objects and returns a conflict when another update wins activation", async () => {
  const { env, calls, objects, deletedKeys } = await makeEnv({ activationRace: true });
  const response = await onRequestPost({ request: makeRequest(validBody()), env });
  const data = await response.json();
  assert.equal(response.status, 409);
  assert.equal(data.success, false);
  assert.match(data.error, /Another publish or rollback changed the active website/);
  assert.equal(objects.length, 2);
  assert.equal(deletedKeys.length, 0);
  assert.equal(calls.some(call => call.type === "run" && call.sql.includes("SET status = 'failed'")), false);
});

test("POST never deletes committed release assets when final activation verification fails", async () => {
  const { env, calls, objects, deletedKeys } = await makeEnv({ activationReadError: true });
  const response = await onRequestPost({ request: makeRequest(validBody()), env });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.equal(data.success, false);
  assert.match(data.error, /activation was committed/);
  assert.equal(objects.length, 2);
  assert.equal(deletedKeys.length, 0);
  assert.equal(calls.some(call => call.type === "run" && call.sql.includes("SET status = 'failed'")), false);
});

test("POST rejects an incorrect Owner Key before writing any objects", async () => {
  const { env, objects } = await makeEnv();
  const response = await onRequestPost({
    request: makeRequest(validBody({ ownerKey: "B".repeat(48) })),
    env
  });
  assert.equal(response.status, 401);
  assert.equal(objects.length, 0);
});

test("POST cannot publish another tenant project with a different tenant's Owner Key", async () => {
  const otherProjectId = "123e4567-e89b-42d3-a456-426614174099";
  const { env, objects, calls } = await makeEnv({ ownerProjectId: PROJECT_ID });
  const response = await onRequestPost({
    request: makeRequest(validBody({ projectId: otherProjectId })),
    env
  });
  assert.equal(response.status, 404);
  assert.equal(objects.length, 0);
  assert.equal(calls.some(call => call.type === "batch"), false);
  const ownerLookup = calls.find(call => call.type === "first" && call.sql.includes("FROM website_cloud_projects"));
  assert.deepEqual(ownerLookup.values, [otherProjectId]);
});

test("POST rejects traversal and reserved API paths", async () => {
  const { env, objects } = await makeEnv();
  const traversal = await onRequestPost({
    request: makeRequest(validBody({
      files: [
        { path: "index.html", content: "ok" },
        { path: "../secret.txt", content: "no" }
      ]
    })),
    env
  });
  const reserved = await onRequestPost({
    request: makeRequest(validBody({
      files: [
        { path: "index.html", content: "ok" },
        { path: "api/contact-submit", content: "shadow" }
      ]
    })),
    env
  });
  assert.equal(traversal.status, 400);
  assert.equal(reserved.status, 400);
  assert.equal(objects.length, 0);
});

test("POST requires index.html in every release", async () => {
  const { env, objects } = await makeEnv();
  const response = await onRequestPost({
    request: makeRequest(validBody({
      files: [{ path: "about.html", content: "about" }]
    })),
    env
  });
  assert.equal(response.status, 400);
  assert.equal(objects.length, 0);
});

test("POST marks an incomplete release failed when an R2 upload fails", async () => {
  const { env, calls, objects } = await makeEnv({ putError: true });
  const response = await onRequestPost({ request: makeRequest(validBody()), env });
  assert.equal(response.status, 502);
  assert.equal(objects.length, 0);
  assert.ok(calls.some(call => call.type === "run" && call.sql.includes("SET status = 'failed'")));
});

test("GET reports ready only when the feature flag and all shared-hosting bindings exist", async () => {
  const { env, calls } = await makeEnv();
  const response = await onRequestGet({ request: new Request("https://ai-creation-universe.pages.dev/api/publish-shared-website"), env });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.enabled, true);
  assert.equal(data.ready, true);
  assert.equal(data.baseDomain, "sites.example.test");
  assert.equal(calls.filter(call => call.type === "first").length, 11);
});

test("GET reports not ready when required contact inbox or rate-limit tables are missing", async () => {
  const { env } = await makeEnv({ contactSchemaMissing: true });
  const response = await onRequestGet({ request: new Request("https://ai-creation-universe.pages.dev/api/publish-shared-website"), env });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.equal(data.ready, false);
  assert.equal(data.status, "configuration_required");
});

test("POST refuses to publish when the shared-hosting feature flag is disabled", async () => {
  const { env, objects } = await makeEnv({ enabled: false });
  const response = await onRequestPost({ request: makeRequest(validBody()), env });
  assert.equal(response.status, 404);
  assert.equal(objects.length, 0);
});

test("POST requires a valid platform domain before uploading", async () => {
  const { env, objects } = await makeEnv({ baseDomain: "not a domain" });
  const response = await onRequestPost({ request: makeRequest(validBody()), env });
  assert.equal(response.status, 503);
  assert.equal(objects.length, 0);
});

test("GET reports not ready when the shared-hosting D1 migrations are missing", async () => {
  const { env } = await makeEnv();
  env.DB = {
    prepare() {
      return { async first() { throw new Error("no such table: website_site_releases"); } };
    }
  };
  const response = await onRequestGet({ request: new Request("https://ai-creation-universe.pages.dev/api/publish-shared-website"), env });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.equal(data.enabled, true);
  assert.equal(data.ready, false);
});


test("POST enforces the hourly per-project publishing limit with Retry-After", async () => {
  const { env, objects } = await makeEnv({ quotaBlocked: true });
  const response = await onRequestPost({ request: makeRequest(validBody()), env });
  const data = await response.json();
  assert.equal(response.status, 429);
  assert.ok(Number(response.headers.get("Retry-After")) > 0);
  assert.equal(Number(response.headers.get("Retry-After")), data.retryAfterSeconds);
  assert.equal(data.success, false);
  assert.equal(data.limit, 5);
  assert.equal(objects.length, 0);
});

test("POST fails closed when the shared publishing quota table is unavailable", async () => {
  const { env, objects } = await makeEnv({ quotaUnavailable: true });
  const response = await onRequestPost({ request: makeRequest(validBody()), env });
  assert.equal(response.status, 503);
  assert.equal(objects.length, 0);
});


test("GET reports not ready when the shared publishing quota migration is missing", async () => {
  const { env } = await makeEnv({ quotaSchemaMissing: true });
  const response = await onRequestGet({ request: new Request("https://ai-creation-universe.pages.dev/api/publish-shared-website"), env });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.equal(data.enabled, true);
  assert.equal(data.ready, false);
  assert.equal(data.status, "configuration_required");
});


test("POST rejects oversized streamed shared-site uploads without Content-Length", async () => {
  const { env, objects, calls } = await makeEnv();
  const chunk = new Uint8Array(10 * 1024 * 1024);
  const request = new Request("https://studio.example.test/api/publish-shared-website", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(chunk);
        controller.enqueue(chunk);
        controller.enqueue(chunk);
        controller.close();
      }
    }),
    duplex: "half"
  });
  const response = await onRequestPost({ request, env });
  const data = await response.json();
  assert.equal(response.status, 413);
  assert.equal(data.success, false);
  assert.equal(objects.length, 0);
  assert.equal(calls.some(call => call.type === "batch"), false);
});

test("Shared publisher readiness probe blocks Preview access to shared D1", async () => {
  const request = new Request("https://website-studio-step1-editor.ai-creation-universe.pages.dev/api/publish-shared-website");
  const response = await onRequestGet({ request, env: { DB: {}, SHARED_HOSTING_ENABLED: "true", SITE_ASSETS: {} } });
  assert.equal(response.status, 503);
});


test("shared-hosting R2 remains an unprovisioned Preview-only placeholder under the strict free-tier gate", async () => {
  const rootConfig = await readFile(new URL("../wrangler.jsonc", import.meta.url), "utf8");
  const previewTemplate = await readFile(new URL("../workers/published-sites/wrangler.preview.example.jsonc", import.meta.url), "utf8");
  assert.doesNotMatch(rootConfig, /r2_buckets|SITE_ASSETS/);
  assert.match(previewTemplate, /REPLACE_WITH_PREVIEW_R2_BUCKET_NAME/);
  assert.match(previewTemplate, /"SHARED_HOSTING_ENABLED":\s*"false"/);
  assert.match(previewTemplate, /"workers_dev":\s*false/);
});
