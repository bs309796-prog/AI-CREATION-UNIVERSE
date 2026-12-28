import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/publish-website.js";
import { sha256Hex } from "../functions/api/_contact.js";

const PROJECT_ID = "123e4567-e89b-42d3-a456-426614174000";
const OWNER_KEY = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk";

function makeRequest(body) {
  return new Request("https://example.test/api/publish-website", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

async function makeDb({ exists = true } = {}) {
  const owner_key_hash = await sha256Hex(OWNER_KEY);
  return {
    prepare() {
      return {
        bind() {
          return {
            async first() {
              return exists ? { owner_key_hash } : null;
            }
          };
        }
      };
    }
  };
}

function cfResponse(result, status = 200, success = true) {
  return new Response(JSON.stringify({ success, result, errors: success ? [] : [{ message: "Mock Cloudflare API error" }] }), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

const validBody = {
  projectId: PROJECT_ID,
  ownerKey: OWNER_KEY,
  projectName: "Demo Site",
  files: [{
    path: "index.html",
    content: "<!doctype html><html><body><h1>Demo</h1></body></html>",
    contentType: "text/html; charset=utf-8"
  }]
};

test("Pages publishing is blocked from Preview until D1 isolation is enabled", async () => {
  const request = new Request("https://website-studio-generation-qu.ai-creation-universe.pages.dev/api/publish-website", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(validBody)
  });
  const response = await onRequestPost({ request, env: {} });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.equal(data.success, false);
  assert.match(data.error, /isolated Preview D1/);
});

test("branch Preview publish is blocked before network access when D1 isolation is not explicitly enabled", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async url => {
    calls.push(String(url));
    throw new Error("Cloudflare API must not be called for an unisolated Preview.");
  };
  try {
    const request = new Request("https://publish-test.ai-creation-universe.pages.dev/api/publish-website", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validBody)
    });
    const response = await onRequestPost({
      request,
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "fake-non-production-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 503);
    assert.equal(data.success, false);
    assert.match(data.error, /isolated Preview D1/);
    assert.equal(calls.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("isolated branch Preview rejects an invalid Owner Key before any Cloudflare API request", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async url => {
    calls.push(String(url));
    throw new Error("Cloudflare API must not be called for an unauthorized owner.");
  };
  try {
    const request = new Request("https://publish-test.ai-creation-universe.pages.dev/api/publish-website", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...validBody, ownerKey: "wrong-owner-key-that-is-not-valid-1234567890" })
    });
    const response = await onRequestPost({
      request,
      env: {
        PREVIEW_DB_ISOLATED: "true",
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "fake-non-production-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 401);
    assert.equal(data.success, false);
    assert.match(data.error, /Owner authentication failed/);
    assert.equal(calls.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Pages publish API rejects null, arrays and primitive JSON before database access", async () => {
  const env = {
    DB: await makeDb(),
    CLOUDFLARE_ACCOUNT_ID: "a".repeat(32),
    CLOUDFLARE_API_TOKEN: "mock-token"
  };
  for (const payload of [null, [], "invalid", 42]) {
    const response = await onRequestPost({ request: makeRequest(payload), env });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /JSON object/);
  }
});

test("publish API creates a Pages project, uploads assets and deploys the site", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  const testAccountId = "94fbf9113e64d6d3c5f6aa4a6d9bb511";
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    assert.ok(target.startsWith("https://api.cloudflare.com/client/v4/"), "all provider requests must use the Cloudflare API host");
    const requestPath = new URL(target).pathname.slice("/client/v4".length);
    if (requestPath.startsWith("/accounts/")) {
      assert.ok(requestPath.startsWith(`/accounts/${testAccountId}/pages/`), "account-scoped requests must stay within the fake non-production test account");
    } else {
      assert.ok(["/pages/assets/check-missing", "/pages/assets/upload", "/pages/assets/upsert-hashes"].includes(requestPath), "only the expected asset API routes are allowed");
    }
    calls.push({ url: target, method: options.method || "GET", headers: options.headers || {}, body: options.body });
    if (target.endsWith("/pages/projects/acu-site-123e4567")) {
      return cfResponse(null, 404, false);
    }
    if (target.endsWith("/pages/projects?per_page=100")) {
      return cfResponse([]);
    }
    if (target.endsWith("/pages/projects")) {
      const project = JSON.parse(options.body);
      assert.equal(project.name, "acu-site-123e4567");
      assert.equal(project.production_branch, "main");
      return cfResponse({ name: "acu-site-123e4567" });
    }
    if (String(url).endsWith("/upload-token")) {
      return cfResponse({ jwt: "mock-upload-token" });
    }
    if (String(url).endsWith("/pages/assets/check-missing")) {
      assert.equal(options.headers.Authorization, "Bearer mock-upload-token");
      const check = JSON.parse(options.body);
      assert.equal(check.hashes.length, 1);
      return cfResponse(check.hashes);
    }
    if (String(url).endsWith("/pages/assets/upload")) {
      assert.equal(options.headers.Authorization, "Bearer mock-upload-token");
      const assets = JSON.parse(options.body);
      assert.equal(assets.length, 1);
      assert.equal(assets[0].base64, true);
      assert.equal(assets[0].metadata.contentType, "text/html; charset=utf-8");
      return cfResponse({});
    }
    if (String(url).endsWith("/pages/assets/upsert-hashes")) {
      assert.equal(options.headers.Authorization, "Bearer mock-upload-token");
      const upsert = JSON.parse(options.body);
      assert.equal(upsert.hashes.length, 1);
      assert.match(upsert.hashes[0], /^[a-f0-9]{32}$/);
      return cfResponse({});
    }
    if (String(url).endsWith("/deployments")) {
      assert.equal(options.headers.Authorization, "Bearer fake-non-production-test-token");
      assert.ok(options.body instanceof FormData);
      const manifest = JSON.parse(options.body.get("manifest"));
      assert.ok(manifest["index.html"]);
      return cfResponse({
        id: "deployment-123",
        url: "https://deployment-abc.acu-site-123e4567.pages.dev",
        aliases: ["https://deployment-abc.acu-site-123e4567.pages.dev"],
        latest_stage: { status: "success" }
      });
    }
    throw new Error("Unexpected Cloudflare API request: " + url);
  };

  try {
    const response = await onRequestPost({
      request: new Request("https://publish-test.ai-creation-universe.pages.dev/api/publish-website", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validBody)
      }),
      env: {
        PREVIEW_DB_ISOLATED: "true",
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: testAccountId,
        CLOUDFLARE_API_TOKEN: "fake-non-production-test-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 200, JSON.stringify(data));
    assert.equal(data.success, true);
    assert.equal(data.url, "https://acu-site-123e4567.pages.dev");
    assert.equal(data.deploymentStatus, "success");
    assert.match(data.message, /Website is live/);
    assert.equal(calls.length, 8);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("publish API stops before project creation at the Cloudflare Pages account limit", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push(String(url));
    if (String(url).endsWith("/pages/projects/acu-site-123e4567")) {
      return cfResponse(null, 404, false);
    }
    if (String(url).includes("/pages/projects?per_page=100")) {
      return cfResponse(Array.from({ length: 100 }, (_, index) => ({ name: `site-${index}` })));
    }
    throw new Error("Unexpected Cloudflare API request: " + url);
  };

  try {
    const response = await onRequestPost({
      request: makeRequest(validBody),
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "test-pages-write-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 429);
    assert.match(data.error, /100 Pages project limit/);
    assert.equal(calls.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("publish API requires Cloudflare Pages credentials", async () => {
  const response = await onRequestPost({
    request: makeRequest(validBody),
    env: { DB: await makeDb() }
  });
  assert.equal(response.status, 503);
});

test("publish API requires an existing cloud-saved project", async () => {
  const response = await onRequestPost({
    request: makeRequest(validBody),
    env: {
      DB: await makeDb({ exists: false }),
      CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
      CLOUDFLARE_API_TOKEN: "test-pages-write-token"
    }
  });
  assert.equal(response.status, 404);
});

test("publish API refuses a website without index.html", async () => {
  const response = await onRequestPost({
    request: makeRequest({ ...validBody, files: [{ path: "about.html", content: "<h1>About</h1>" }] }),
    env: {
      DB: await makeDb(),
      CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
      CLOUDFLARE_API_TOKEN: "test-pages-write-token"
    }
  });
  assert.equal(response.status, 400);
});

test("publish API stops before project creation when the Pages account limit is reached", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push(String(url));
    if (String(url).endsWith("/pages/projects/acu-site-123e4567")) {
      return cfResponse(null, 404, false);
    }
    if (String(url).endsWith("/pages/projects?per_page=100")) {
      return cfResponse(Array.from({ length: 100 }, (_, index) => ({ name: "existing-" + index })));
    }
    throw new Error("No further Cloudflare requests should be made.");
  };

  try {
    const response = await onRequestPost({
      request: makeRequest(validBody),
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "test-pages-write-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 429);
    assert.match(data.error, /100 Pages project limit/);
    assert.equal(calls.length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("publish API does not report success when Cloudflare skips a deployment", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    if (target.endsWith("/pages/projects/acu-site-123e4567")) {
      return cfResponse({ name: "acu-site-123e4567" });
    }
    if (target.endsWith("/upload-token")) return cfResponse({ jwt: "mock-upload-token" });
    if (target.endsWith("/pages/assets/check-missing")) return cfResponse([]);
    if (target.endsWith("/pages/assets/upsert-hashes")) return cfResponse({});
    if (target.endsWith("/deployments")) {
      return cfResponse({
        id: "deployment-skipped",
        is_skipped: true,
        skip_reason: "production_deployments_disabled",
        latest_stage: { name: "deploy", status: "skipped" }
      });
    }
    throw new Error("Unexpected Cloudflare API request: " + target);
  };

  try {
    const response = await onRequestPost({
      request: makeRequest(validBody),
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "test-pages-write-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 502);
    assert.equal(data.success, false);
    assert.match(data.error, /skipped the deployment.*production deployments disabled/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("failed Pages deployment preserves the previous published origin and never deletes a release", async () => {
  const owner_key_hash = await sha256Hex(OWNER_KEY);
  const previousOrigin = {
    hostname: "previous-release.acu-site-123e4567.pages.dev",
    project_id: PROJECT_ID,
    provider: "pages",
    is_active: 1,
    verified_at: "2026-12-01T00:00:00.000Z",
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z"
  };
  const state = { origin: { ...previousOrigin }, originWrites: 0 };
  const DB = {
    prepare(sql) {
      return {
        bind() {
          return {
            first: async () => ({ owner_key_hash }),
            run: async () => {
              if (sql.includes("INSERT INTO website_published_origins")) {
                state.originWrites += 1;
                state.origin = { hostname: "new-release.acu-site-123e4567.pages.dev", project_id: PROJECT_ID, provider: "pages", is_active: 1 };
              }
              return { success: true };
            }
          };
        }
      };
    }
  };
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    const method = options.method || "GET";
    calls.push({ target, method });
    if (target.endsWith("/pages/projects/acu-site-123e4567")) return cfResponse({ name: "acu-site-123e4567" });
    if (target.endsWith("/upload-token")) return cfResponse({ jwt: "mock-upload-token" });
    if (target.endsWith("/pages/assets/check-missing")) return cfResponse([]);
    if (target.endsWith("/pages/assets/upsert-hashes")) return cfResponse({});
    if (target.endsWith("/deployments")) {
      return cfResponse({
        id: "deployment-failed",
        latest_stage: { name: "deploy", status: "failure" }
      });
    }
    throw new Error("Unexpected Cloudflare API request: " + target);
  };
  try {
    const request = new Request("https://publish-test.ai-creation-universe.pages.dev/api/publish-website", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validBody)
    });
    const response = await onRequestPost({
      request,
      env: {
        PREVIEW_DB_ISOLATED: "true",
        DB,
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "fake-non-production-test-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 502);
    assert.equal(data.success, false);
    assert.match(data.error, /deployment ended with status: failure/i);
    assert.equal(Object.hasOwn(data, "url"), false);
    assert.equal(state.originWrites, 0, "failed deployment must not replace the previous published-origin registry row");
    assert.deepEqual(state.origin, previousOrigin);
    assert.equal(calls.some(call => call.method === "DELETE"), false, "failed deployment must not delete an existing release");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("publish API fails closed for an unrecognized Cloudflare deployment status", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const target = String(url);
    if (target.endsWith("/pages/projects/acu-site-123e4567")) return cfResponse({ name: "acu-site-123e4567" });
    if (target.endsWith("/upload-token")) return cfResponse({ jwt: "mock-upload-token" });
    if (target.endsWith("/pages/assets/check-missing")) return cfResponse([]);
    if (target.endsWith("/pages/assets/upsert-hashes")) return cfResponse({});
    if (target.endsWith("/deployments")) return cfResponse({
      id: "deployment-unexpected",
      latest_stage: { name: "deploy", status: "mystery" }
    });
    throw new Error("Unexpected Cloudflare API request: " + target);
  };
  try {
    const response = await onRequestPost({
      request: makeRequest(validBody),
      env: {
        DB: await makeDb(),
        CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
        CLOUDFLARE_API_TOKEN: "test-pages-write-token"
      }
    });
    const data = await response.json();
    assert.equal(response.status, 502);
    assert.equal(data.success, false);
    assert.match(data.error, /unrecognized deployment status: mystery/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("publish API enforces the body limit while streaming without Content-Length", async () => {
  const chunk = new Uint8Array(1024 * 1024);
  const request = new Request("https://example.test/api/publish-website", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: new ReadableStream({
      start(controller) {
        for (let i = 0; i < 21; i++) controller.enqueue(chunk);
        controller.close();
      }
    }),
    duplex: "half"
  });
  const response = await onRequestPost({
    request,
    env: {
      DB: await makeDb(),
      CLOUDFLARE_ACCOUNT_ID: "94fbf9113e64d6d3c5f6aa4a6d9bb511",
      CLOUDFLARE_API_TOKEN: "test-pages-write-token"
    }
  });
  const data = await response.json();
  assert.equal(response.status, 413);
  assert.match(data.error, /20 MB publishing limit/);
});
