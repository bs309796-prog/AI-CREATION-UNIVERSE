import test from "node:test";
import assert from "node:assert/strict";
import { handlePublishedSiteRequest } from "../workers/published-sites/index.js";

const PROJECT_ID = "123e4567-e89b-42d3-a456-426614174000";
const RELEASE_ID = "release-2026-11-30-a1";

function makeEnv({ domain = { project_id: PROJECT_ID, current_release_id: RELEASE_ID, site_status: "published" }, release = { status: "published" }, object = { body: "<h1>Live site</h1>", httpMetadata: { contentType: "text/html; charset=utf-8" }, httpEtag: '"abc123"' }, releaseObjects = null, releaseStatuses = null } = {}) {
  const calls = [];
  const state = { currentReleaseId: domain?.current_release_id || null };
  const DB = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() {
              calls.push({ type: "first", sql, values });
              if (sql.includes("website_site_domains")) return domain ? { ...domain, current_release_id: state.currentReleaseId } : null;
              if (sql.includes("website_site_releases")) return releaseStatuses?.get(values[1]) || release;
              if (sql.includes("website_cloud_projects")) {
                return { project_json: JSON.stringify({ publishedUrl: "https://shop.example.com" }) };
              }
              if (sql.includes("website_contact_owners")) return { project_id: PROJECT_ID };
              if (sql.includes("website_contact_rate_limits")) return { request_count: 1 };
              return null;
            },
            async all() {
              calls.push({ type: "all", sql, values });
              if (sql.includes("website_site_domains")) return { results: [{ hostname: "shop.example.com" }] };
              return { results: [] };
            },
            async run() {
              calls.push({ type: "run", sql, values });
              return { success: true };
            }
          };
        }
      };
    }
  };
  const R2Calls = [];
  const SITE_ASSETS = {
    async get(key) {
      R2Calls.push(key);
      return releaseObjects?.get(key) || object;
    }
  };
  return { env: { DB, SITE_ASSETS, SHARED_HOSTING_ENABLED: "true" }, calls, R2Calls, state };
}

test("serves the current published release from private R2 storage", async () => {
  const { env, R2Calls } = makeEnv();
  const response = await handlePublishedSiteRequest(
    new Request("https://shop.example.com/"),
    env
  );
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "<h1>Live site</h1>");
  assert.equal(response.headers.get("Content-Type"), "text/html; charset=utf-8");
  assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(response.headers.get("Cache-Control"), "public, max-age=0, s-maxage=60");
  assert.deepEqual(R2Calls, [`sites/${PROJECT_ID}/releases/${RELEASE_ID}/index.html`]);
});

test("the same public URL serves the new release after publish and the prior release after rollback", async () => {
  const firstReleaseId = "release-test-v1";
  const secondReleaseId = "release-test-v2";
  const hostname = `site-${PROJECT_ID}.sites.example.test`;
  const firstKey = `sites/${PROJECT_ID}/releases/${firstReleaseId}/index.html`;
  const secondKey = `sites/${PROJECT_ID}/releases/${secondReleaseId}/index.html`;
  const releaseObjects = new Map([
    [firstKey, { body: "<h1>First release</h1>", httpMetadata: { contentType: "text/html; charset=utf-8" }, httpEtag: '"first-release"' }],
    [secondKey, { body: "<h1>Second release</h1>", httpMetadata: { contentType: "text/html; charset=utf-8" }, httpEtag: '"second-release"' }]
  ]);
  const releaseStatuses = new Map([
    [firstReleaseId, { status: "published" }],
    [secondReleaseId, { status: "published" }]
  ]);
  const { env, state, R2Calls } = makeEnv({
    domain: { project_id: PROJECT_ID, current_release_id: firstReleaseId, site_status: "published" },
    releaseObjects,
    releaseStatuses
  });
  const stableRequest = () => new Request(`https://${hostname}/`);

  const firstResponse = await handlePublishedSiteRequest(stableRequest(), env);
  assert.equal(firstResponse.status, 200);
  assert.equal(await firstResponse.text(), "<h1>First release</h1>");
  assert.equal(firstResponse.headers.get("Cache-Control"), "public, max-age=0, s-maxage=60");

  // Publishing changes only the D1 current-release pointer, not the public URL.
  state.currentReleaseId = secondReleaseId;
  const secondResponse = await handlePublishedSiteRequest(stableRequest(), env);
  assert.equal(secondResponse.status, 200);
  assert.equal(await secondResponse.text(), "<h1>Second release</h1>");
  assert.equal(secondResponse.headers.get("Cache-Control"), "public, max-age=0, s-maxage=60");

  // Rollback points the same hostname back to the prior immutable release.
  state.currentReleaseId = firstReleaseId;
  const rollbackResponse = await handlePublishedSiteRequest(stableRequest(), env);
  assert.equal(rollbackResponse.status, 200);
  assert.equal(await rollbackResponse.text(), "<h1>First release</h1>");
  assert.equal(rollbackResponse.headers.get("Cache-Control"), "public, max-age=0, s-maxage=60");
  assert.deepEqual(R2Calls, [firstKey, secondKey, firstKey]);
});

test("does not mark stable public asset paths immutable across website releases", async () => {
  const { env } = makeEnv({
    object: {
      body: "console.log('new release')",
      httpMetadata: { contentType: "text/javascript; charset=utf-8" },
      httpEtag: '"asset-v2"'
    }
  });
  const response = await handlePublishedSiteRequest(
    new Request("https://shop.example.com/assets/app.js"),
    env
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "public, max-age=300, s-maxage=300");
  assert.doesNotMatch(response.headers.get("Cache-Control"), /immutable/);
});


test("maps nested trailing-slash routes to their index.html object", async () => {
  const { env, R2Calls } = makeEnv();
  const response = await handlePublishedSiteRequest(
    new Request("https://shop.example.com/about/"),
    env
  );
  assert.equal(response.status, 200);
  assert.ok(R2Calls[0].endsWith("/about/index.html"));
});

test("does not serve an unverified or unknown hostname", async () => {
  const { env, R2Calls } = makeEnv({ domain: null });
  const response = await handlePublishedSiteRequest(
    new Request("https://unverified.example.com/"),
    env
  );
  assert.equal(response.status, 404);
  assert.equal(R2Calls.length, 0);
});

test("rejects encoded path separators before accessing R2", async () => {
  const { env, R2Calls } = makeEnv();
  const response = await handlePublishedSiteRequest(
    new Request("https://shop.example.com/assets%2Fprivate.txt"),
    env
  );
  assert.equal(response.status, 400);
  assert.equal(R2Calls.length, 0);
});

test("returns 503 when shared hosting bindings are missing", async () => {
  const response = await handlePublishedSiteRequest(
    new Request("https://shop.example.com/"),
    { SHARED_HOSTING_ENABLED: "true" }
  );
  assert.equal(response.status, 503);
});

test("does not serve any tenant site while the shared-hosting feature flag is disabled", async () => {
  const { env, R2Calls, calls } = makeEnv();
  env.SHARED_HOSTING_ENABLED = "false";
  const response = await handlePublishedSiteRequest(
    new Request("https://shop.example.com/"),
    env
  );
  assert.equal(response.status, 404);
  assert.equal(R2Calls.length, 0);
  assert.equal(calls.length, 0);
});

test("routes contact submissions using the verified hostname project, not visitor projectId", async () => {
  const { env, calls } = makeEnv();
  const request = new Request("https://shop.example.com/api/contact-submit", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Origin": "https://shop.example.com",
      "CF-Connecting-IP": "203.0.113.20"
    },
    body: JSON.stringify({
      projectId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      name: "Visitor",
      email: "visitor@example.com",
      message: "Please contact me."
    })
  });
  const response = await handlePublishedSiteRequest(request, env);
  assert.equal(response.status, 201);
  const insert = calls.find(call => call.sql.includes("INSERT INTO website_contact_messages"));
  assert.ok(insert);
  assert.equal(insert.values[0], PROJECT_ID);
});

test("supports contact form CORS preflight only for verified hostnames", async () => {
  const { env } = makeEnv();
  const response = await handlePublishedSiteRequest(
    new Request("https://shop.example.com/api/contact-submit", { method: "OPTIONS" }),
    env
  );
  assert.equal(response.status, 204);
  assert.match(response.headers.get("Access-Control-Allow-Methods"), /POST/);
});


test("rejects oversized shared-site contact bodies from the declared content length", async () => {
  const { env, calls } = makeEnv();
  const request = new Request("https://shop.example.com/api/contact-submit", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Content-Length": String(16 * 1024 + 1) },
    body: "{}"
  });
  const response = await handlePublishedSiteRequest(request, env);
  assert.equal(response.status, 413);
  assert.equal(calls.some(call => call.sql.includes("INSERT INTO website_contact_messages")), false);
});

test("rejects streamed shared-site contact bodies above the byte limit", async () => {
  const { env, calls } = makeEnv();
  const payload = new Uint8Array(16 * 1024 + 1).fill(97);
  const request = new Request("https://shop.example.com/api/contact-submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(payload);
        controller.close();
      }
    }),
    duplex: "half"
  });
  const response = await handlePublishedSiteRequest(request, env);
  assert.equal(response.status, 413);
  assert.equal(calls.some(call => call.sql.includes("INSERT INTO website_contact_messages")), false);
});

test("rejects unsupported shared-site contact content types", async () => {
  const { env, calls } = makeEnv();
  const response = await handlePublishedSiteRequest(
    new Request("https://shop.example.com/api/contact-submit", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: "hello"
    }),
    env
  );
  assert.equal(response.status, 415);
  assert.equal(calls.some(call => call.sql.includes("INSERT INTO website_contact_messages")), false);
});

test("rejects non-object JSON shared-site contact payloads", async () => {
  const { env, calls } = makeEnv();
  const response = await handlePublishedSiteRequest(
    new Request("https://shop.example.com/api/contact-submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "[]"
    }),
    env
  );
  assert.equal(response.status, 400);
  assert.equal(calls.some(call => call.sql.includes("INSERT INTO website_contact_messages")), false);
});


test("published-site Worker error logs never include provider or request exception details", async () => {
  const originalError = console.error;
  const logged = [];
  console.error = (...args) => logged.push(args.join(" "));
  try {
    const env = {
      SHARED_HOSTING_ENABLED: "true",
      DB: { prepare() { throw new Error("PRIVATE_SQL_HOSTNAME_AND_CUSTOMER_DATA"); } },
      SITE_ASSETS: { async get() { return null; } }
    };
    const response = await (await import("../workers/published-sites/index.js")).default.fetch(
      new Request("https://shop.example.com/"),
      env
    );
    assert.equal(response.status, 503);
    assert.equal(logged.length, 1);
    assert.equal(logged[0], "PUBLISHED_SITE_REQUEST_ERROR: request failed");
    assert.doesNotMatch(logged.join(" "), /PRIVATE_SQL_HOSTNAME_AND_CUSTOMER_DATA/);
  } finally {
    console.error = originalError;
  }
});


test("contact forms from two published hostnames reach only their matching tenant Owner Inbox", async () => {
  const projectA = PROJECT_ID;
  const projectB = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const hostA = "tenant-a.sites.example.test";
  const hostB = "tenant-b.sites.example.test";
  const domains = new Map([
    [hostA, { project_id: projectA }],
    [hostB, { project_id: projectB }]
  ]);
  const projects = new Map([
    [projectA, { project_json: JSON.stringify({ publishedUrl: `https://${hostA}` }) }],
    [projectB, { project_json: JSON.stringify({ publishedUrl: `https://${hostB}` }) }]
  ]);
  const owners = new Set([projectA, projectB]);
  const inboxWrites = [];
  const DB = {
    prepare(sql) {
      const query = sql.replace(/\\s+/g, " ").trim();
      return {
        bind(...values) {
          return {
            async first() {
              if (query.includes("FROM website_site_domains")) return domains.get(values[0]) || null;
              if (query.includes("FROM website_contact_owners")) {
                return owners.has(values[0]) ? { project_id: values[0] } : null;
              }
              if (query.includes("FROM website_cloud_projects")) return projects.get(values[0]) || null;
              if (query.includes("INSERT INTO website_contact_rate_limits")) return { request_count: 1 };
              return null;
            },
            async all() { return { results: [] }; },
            async run() {
              if (query.includes("INSERT INTO website_contact_messages")) inboxWrites.push(values);
              return { success: true };
            }
          };
        }
      };
    }
  };
  const env = { DB, SITE_ASSETS: { async get() { return null; } }, SHARED_HOSTING_ENABLED: "true" };
  for (const [host, actualProject, spoofedProject, email] of [
    [hostA, projectA, projectB, "a@example.test"],
    [hostB, projectB, projectA, "b@example.test"]
  ]) {
    const request = new Request(`https://${host}/api/contact-submit`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: `https://${host}`,
        "CF-Connecting-IP": "203.0.113.44"
      },
      body: JSON.stringify({
        projectId: spoofedProject,
        name: "Visitor",
        email,
        message: `Message for ${actualProject}`
      })
    });
    const response = await handlePublishedSiteRequest(request, env);
    assert.equal(response.status, 201);
  }
  assert.equal(inboxWrites.length, 2);
  assert.equal(inboxWrites[0][0], projectA);
  assert.equal(inboxWrites[0][2], "a@example.test");
  assert.equal(inboxWrites[1][0], projectB);
  assert.equal(inboxWrites[1][2], "b@example.test");
});
