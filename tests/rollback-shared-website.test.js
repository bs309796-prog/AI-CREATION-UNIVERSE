import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/rollback-shared-website.js";
import { sha256Hex } from "../functions/api/_contact.js";

const PROJECT_ID = "123e4567-e89b-42d3-a456-426614174000";
const OWNER_KEY = "A".repeat(48);
const RELEASE_ID = "223e4567-e89b-42d3-a456-426614174000";

async function makeEnv({ ownerHash = null, releaseStatus = "archived", currentReleaseId = "323e4567-e89b-42d3-a456-426614174000", domain = "site.example.test", missingAsset = false, batchDoesNotActivate = false } = {}) {
  const calls = [];
  const expectedHash = ownerHash || await sha256Hex(OWNER_KEY);
  const state = { activeReleaseId: currentReleaseId };
  const assetOperations = [];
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
          if (sql.includes("SELECT archived_at FROM website_site_releases")) return { archived_at: null };
          if (sql.includes("website_site_release_cleanup")) return null;
          if (sql.includes("website_cloud_projects")) return { owner_key_hash: expectedHash };
          if (sql.includes("SELECT current_release_id")) return { current_release_id: state.activeReleaseId };
          if (sql.includes("website_site_releases")) return { status: releaseStatus, manifest_json: JSON.stringify([{ path: "index.html" }, { path: "assets/site.css" }]) };
          if (sql.includes("website_site_domains")) return domain ? { hostname: domain } : null;
          if (sql.includes("website_site_settings")) return { current_release_id: currentReleaseId };
          return null;
        },
        async all() {
          calls.push({ type: "all", sql, values: this.values });
          return { results: [
            { release_id: "323e4567-e89b-42d3-a456-426614174000", status: "published", created_at: "2026-11-30T11:00:00.000Z" },
            { release_id: RELEASE_ID, status: "archived", created_at: "2026-11-30T10:00:00.000Z", archived_at: "2026-11-30T12:00:00.000Z" }
          ] };
        }
      };
      return statement;
    },
    async batch(statements) {
      calls.push({ type: "batch", statements });
      if (!batchDoesNotActivate) state.activeReleaseId = statements[2].values[0];
      return [];
    }
  };
  const SITE_ASSETS = {
    async head(key) {
      assetOperations.push({ type: "head", key });
      if (missingAsset && key.endsWith("/assets/site.css")) return null;
      return { key };
    }
  };
  return { env: { DB, SITE_ASSETS, SHARED_HOSTING_ENABLED: "true" }, calls, state, assetOperations };
}

function request(body) {
  return new Request("https://studio.example.test/api/rollback-shared-website", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

const body = (overrides = {}) => ({
  projectId: PROJECT_ID,
  ownerKey: OWNER_KEY,
  releaseId: RELEASE_ID,
  ...overrides
});

test("shared rollback mutations are blocked on Preview without isolated D1", async () => {
  const request = new Request("https://website-studio-generation-qu.ai-creation-universe.pages.dev/api/rollback-shared-website", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({})
  });
  const response = await onRequestPost({ request, env: {} });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /isolated Preview D1/);
});

test("owner atomically restores an archived release without modifying immutable R2 assets or its manifest", async () => {
  const { env, calls, state, assetOperations } = await makeEnv();
  const response = await onRequestPost({ request: request(body()), env });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.ok(calls.some(call => call.type === "session" && call.consistency === "first-primary"));
  assert.equal(data.releaseId, RELEASE_ID);
  assert.equal(data.url, "https://site.example.test");
  assert.equal(state.activeReleaseId, RELEASE_ID);
  assert.equal(assetOperations.length, 2);
  assert.ok(assetOperations.every(operation => operation.type === "head"));
  const batch = calls.find(call => call.type === "batch");
  assert.equal(batch.statements.length, 3);
  assert.ok(batch.statements[0].sql.includes("SET status = 'archived'"));
  assert.ok(batch.statements[1].sql.includes("SET status = 'published'"));
  assert.ok(batch.statements[2].sql.includes("current_release_id = ?"));
  assert.ok(batch.statements.every(statement => !statement.sql.includes("manifest_json")), "rollback must not mutate the immutable release manifest");
  assert.ok(batch.statements.every(statement => !statement.sql.includes("website_site_domains")), "rollback must keep the stable platform hostname unchanged");
});

test("rollback rejects an incorrect Owner Key", async () => {
  const { env, calls } = await makeEnv();
  const response = await onRequestPost({ request: request(body({ ownerKey: "B".repeat(48) })), env });
  assert.equal(response.status, 401);
  assert.equal(calls.some(call => call.type === "batch"), false);
});

test("rollback rejects failed or incomplete releases", async () => {
  const { env, calls } = await makeEnv({ releaseStatus: "failed" });
  const response = await onRequestPost({ request: request(body()), env });
  assert.equal(response.status, 409);
  assert.equal(calls.some(call => call.type === "batch"), false);
});

test("rollback requires an active verified platform hostname", async () => {
  const { env, calls } = await makeEnv({ domain: null });
  const response = await onRequestPost({ request: request(body()), env });
  assert.equal(response.status, 409);
  assert.equal(calls.some(call => call.type === "batch"), false);
});

test("rollback safely revalidates a release that was already active at preflight", async () => {
  const { env, calls } = await makeEnv({ releaseStatus: "published", currentReleaseId: RELEASE_ID });
  const response = await onRequestPost({ request: request(body()), env });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.releaseId, RELEASE_ID);
  assert.equal(calls.some(call => call.type === "batch"), true);
});

test("rollback does not report success when a concurrent change leaves another release active", async () => {
  const { env, calls } = await makeEnv({ batchDoesNotActivate: true });
  const response = await onRequestPost({ request: request(body()), env });
  const data = await response.json();
  assert.equal(response.status, 409);
  assert.equal(data.success, false);
  assert.match(data.error, /Another publish or rollback changed the active website/);
  assert.equal(calls.some(call => call.type === "batch"), true);
});

test("rollback is unavailable while shared hosting is disabled", async () => {
  const { env, calls } = await makeEnv();
  env.SHARED_HOSTING_ENABLED = "false";
  const response = await onRequestPost({ request: request(body()), env });
  assert.equal(response.status, 404);
  assert.equal(calls.some(call => call.type === "batch"), false);
});

test("owner can list published and archived shared releases without exposing the Owner Key in a URL", async () => {
  const { env } = await makeEnv();
  const response = await onRequestPost({ request: request(body({ action: "list" })), env });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.currentReleaseId, "323e4567-e89b-42d3-a456-426614174000");
  assert.equal(data.releases.length, 2);
  assert.equal(data.releases[0].releaseId, data.currentReleaseId);
  assert.equal(data.releases[0].status, "published");
  assert.equal(data.releases[1].releaseId, RELEASE_ID);
  assert.equal(data.releases[1].status, "archived");
  assert.equal(data.releases[1].archivedAt, "2026-11-30T12:00:00.000Z");
});

test("release history rejects a wrong Owner Key", async () => {
  const { env } = await makeEnv();
  const response = await onRequestPost({
    request: request(body({ action: "list", ownerKey: "B".repeat(48) })),
    env
  });
  assert.equal(response.status, 401);
});


test("rollback rejects oversized streamed requests without Content-Length", async () => {
  const { env, calls } = await makeEnv();
  const chunk = new Uint8Array(5 * 1024);
  const request = new Request("https://studio.example.test/api/rollback-shared-website", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(chunk);
        controller.enqueue(chunk);
      }
    }),
    duplex: "half"
  });
  const response = await onRequestPost({ request, env });
  const data = await response.json();
  assert.equal(response.status, 413);
  assert.equal(data.success, false);
  assert.equal(calls.length, 0);
});


test("rollback refuses to activate a release when any R2 asset is missing", async () => {
  const { env, calls } = await makeEnv({ missingAsset: true });
  const response = await onRequestPost({ request: request(body()), env });
  const data = await response.json();
  assert.equal(response.status, 409);
  assert.match(data.error, /missing one or more stored files/);
  assert.equal(calls.some(call => call.type === "batch"), false);
});

test("rollback fails closed when private R2 storage is not configured", async () => {
  const { env, calls } = await makeEnv();
  delete env.SITE_ASSETS;
  const response = await onRequestPost({ request: request(body()), env });
  assert.equal(response.status, 503);
  assert.equal(calls.some(call => call.type === "batch"), false);
});
