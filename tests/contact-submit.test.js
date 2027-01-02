import test from "node:test";
import assert from "node:assert/strict";
import {
  onRequestGet,
  onRequestOptions,
  onRequestPost
} from "../functions/api/contact-submit.js";

const PROJECT_ID = "123e4567-e89b-42d3-a456-426614174000";

function makeRequest(body, headers = {}) {
  return new Request("https://example.test/api/contact-submit", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://example.test", ...headers },
    body: JSON.stringify(body)
  });
}

function makeDatabase({
  owner = { project_id: PROJECT_ID },
  project = { project_json: JSON.stringify({ publishedUrl: "https://example.test" }) },
  domains = [],
  count = 0,
  rateError = false
} = {}) {
  const calls = [];
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() {
              calls.push({ type: "first", sql, values });
              if (sql.includes("INSERT INTO website_contact_rate_limits")) {
                if (rateError) throw new Error("rate limit table unavailable");
                return { request_count: count + 1 };
              }
              if (sql.includes("website_contact_owners")) return owner;
              if (sql.includes("website_cloud_projects")) return project;
              return null;
            },
            async all() {
              calls.push({ type: "all", sql, values });
              return { results: domains };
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
  return { db, calls };
}

const validBody = {
  projectId: PROJECT_ID,
  name: "Test User",
  email: "test@example.com",
  message: "Hello from the Website Studio test."
};

test("contact submissions from Preview cannot write to the Production inbox", async () => {
  const request = new Request("https://website-studio-generation-qu.ai-creation-universe.pages.dev/api/contact-submit", {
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

test("GET health check returns JSON without requiring a Request argument", async () => {
  const response = await onRequestGet();
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.status, "API Connected");
});

test("OPTIONS returns the CORS preflight response", async () => {
  const response = await onRequestOptions();
  assert.equal(response.status, 204);
  assert.match(response.headers.get("Access-Control-Allow-Methods"), /POST/);
});

test("POST returns 503 when the D1 database binding is missing", async () => {
  const response = await onRequestPost({
    request: makeRequest(validBody),
    env: {}
  });
  assert.equal(response.status, 503);
});

test("POST rejects invalid email addresses before database access", async () => {
  const { db, calls } = makeDatabase();
  const response = await onRequestPost({
    request: makeRequest({ ...validBody, email: "not-an-email" }),
    env: { DB: db }
  });
  assert.equal(response.status, 400);
  assert.equal(calls.length, 0);
});

test("POST rejects an inbox that has not been activated", async () => {
  const { db } = makeDatabase({ owner: null });
  const response = await onRequestPost({
    request: makeRequest(validBody),
    env: { DB: db }
  });
  assert.equal(response.status, 409);
});

test("POST quietly accepts honeypot submissions without database writes", async () => {
  const { db, calls } = makeDatabase();
  const response = await onRequestPost({
    request: makeRequest({ ...validBody, website: "bot-filled-field" }),
    env: { DB: db }
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(calls.length, 0);
});

test("POST rejects a contact submission from a different website origin", async () => {
  const { db, calls } = makeDatabase();
  const response = await onRequestPost({
    request: makeRequest(validBody, { Origin: "https://attacker.example" }),
    env: { DB: db }
  });
  const data = await response.json();
  assert.equal(response.status, 403);
  assert.match(data.error, /published website/i);
  assert.equal(calls.filter(call => call.sql.includes("website_contact_rate_limits")).length, 0);
});

test("POST rejects missing or opaque browser origins", async () => {
  for (const origin of ["", "null", "https://example.test:8443", "https://example.test/path", "https://example.test?x=1"]) {
    const { db, calls } = makeDatabase();
    const response = await onRequestPost({
      request: makeRequest(validBody, { Origin: origin }),
      env: { DB: db }
    });
    assert.equal(response.status, 403);
    assert.equal(calls.filter(call => call.sql.includes("website_contact_rate_limits")).length, 0);
  }
});

test("POST accepts the active custom domain stored in the cloud project", async () => {
  const { db } = makeDatabase({
    project: {
      project_json: JSON.stringify({
        publishedUrl: "https://acu-site-12345678.pages.dev",
        customDomain: { domain: "www.example.test", status: "active" }
      })
    }
  });
  const response = await onRequestPost({
    request: makeRequest(validBody, {
      Origin: "https://www.example.test",
      "CF-Connecting-IP": "203.0.113.20"
    }),
    env: { DB: db }
  });
  assert.equal(response.status, 201);
});

test("POST accepts an additional verified shared hostname from the domain registry", async () => {
  const { db } = makeDatabase({
    project: {
      project_json: JSON.stringify({
        publishedUrl: "https://site-123.example-platform.test"
      })
    },
    domains: [{ hostname: "contact.example.test" }]
  });
  const response = await onRequestPost({
    request: makeRequest(validBody, {
      Origin: "https://contact.example.test",
      "CF-Connecting-IP": "203.0.113.21"
    }),
    env: { DB: db }
  });
  assert.equal(response.status, 201);
});

test("POST stores a valid message and returns 201", async () => {
  const { db, calls } = makeDatabase();
  const response = await onRequestPost({
    request: makeRequest(validBody, { "CF-Connecting-IP": "203.0.113.10" }),
    env: { DB: db }
  });
  const data = await response.json();
  assert.equal(response.status, 201);
  assert.equal(data.success, true);
  assert.equal(calls.filter(call => call.type === "run").length, 1);
});

test("POST rate-limits an IP after five messages in the current UTC hour", async () => {
  const { db, calls } = makeDatabase({ count: 5 });
  const response = await onRequestPost({
    request: makeRequest(validBody, { "CF-Connecting-IP": "203.0.113.11" }),
    env: { DB: db }
  });
  assert.equal(response.status, 429);
  assert.equal(calls.filter(call => call.type === "run").length, 0);
  assert.match(calls.find(call => call.sql.includes("website_contact_rate_limits")).sql, /ON CONFLICT[\s\S]*RETURNING request_count/);
});

test("POST accepts the URL-encoded form used by exported websites", async () => {
  const { db, calls } = makeDatabase();
  const form = new URLSearchParams({
    ...validBody,
    website: ""
  });
  const request = new Request("https://example.test/api/contact-submit", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "Origin": "https://example.test",
      "Accept": "text/html"
    },
    body: form.toString()
  });
  const response = await onRequestPost({ request, env: { DB: db } });
  const html = await response.text();
  assert.equal(response.status, 201);
  assert.match(response.headers.get("Content-Type"), /text\/html/);
  assert.match(html, /Message sent successfully/);
  assert.equal(calls.filter(call => call.type === "run").length, 1);
});

test("HTML confirmation explains unavailable contact service", async () => {
  const request = new Request("https://example.test/api/contact-submit", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "Accept": "text/html"
    },
    body: new URLSearchParams({}).toString()
  });
  const response = await onRequestPost({ request, env: {} });
  const html = await response.text();
  assert.equal(response.status, 503);
  assert.match(html, /Message could not be sent/);
  assert.match(html, /temporarily unavailable/);
});


test("POST ignores caller-controlled X-Forwarded-For for rate-limit identity", async () => {
  const { db, calls } = makeDatabase();
  await onRequestPost({
    request: makeRequest(validBody, { "X-Forwarded-For": "198.51.100.10" }),
    env: { DB: db }
  });
  await onRequestPost({
    request: makeRequest(validBody, { "X-Forwarded-For": "203.0.113.99" }),
    env: { DB: db }
  });
  const rateCalls = calls.filter(call => call.sql.includes("website_contact_rate_limits"));
  assert.equal(rateCalls.length, 2);
  assert.equal(rateCalls[0].values[1], rateCalls[1].values[1]);
});

test("POST atomically increments the per-project hourly rate counter", async () => {
  const { db, calls } = makeDatabase();
  const response = await onRequestPost({
    request: makeRequest(validBody, { "CF-Connecting-IP": "203.0.113.12" }),
    env: { DB: db, CONTACT_RATE_LIMIT_SALT: "test-salt" }
  });
  assert.equal(response.status, 201);
  const counter = calls.find(call => call.sql.includes("website_contact_rate_limits"));
  assert.ok(counter);
  assert.match(counter.sql, /request_count = website_contact_rate_limits\.request_count \+ 1/);
  assert.match(counter.sql, /RETURNING request_count/);
});


test("POST fails closed with 503 when atomic rate-limit storage is unavailable", async () => {
  const { db, calls } = makeDatabase({ rateError: true });
  const response = await onRequestPost({
    request: makeRequest(validBody, { "CF-Connecting-IP": "203.0.113.13" }),
    env: { DB: db }
  });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.match(data.error, /temporarily unavailable/i);
  assert.equal(calls.filter(call => call.type === "run").length, 0);
});


test("POST rejects null, array, and primitive JSON bodies without database access", async () => {
  for (const value of [null, [], "not-an-object", 42]) {
    const { db, calls } = makeDatabase();
    const response = await onRequestPost({
      request: makeRequest(value),
      env: { DB: db }
    });
    const data = await response.json();
    assert.equal(response.status, 400);
    assert.match(data.error, /must be an object/i);
    assert.equal(calls.length, 0);
  }
});


test("POST enforces the contact body limit while streaming without Content-Length", async () => {
  const { db, calls } = makeDatabase();
  const chunk = new Uint8Array(8 * 1024);
  const request = new Request("https://example.test/api/contact-submit", {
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
  const response = await onRequestPost({ request, env: { DB: db } });
  assert.equal(response.status, 413);
  assert.equal(calls.length, 0);
});

test("contact health GET and OPTIONS expose only public metadata without credentialed CORS", async () => {
  const health = await onRequestGet();
  const data = await health.json();
  assert.deepEqual(Object.keys(data).sort(), ["message", "status", "success"]);
  assert.equal(health.headers.get("Access-Control-Allow-Origin"), "*");
  assert.equal(health.headers.get("Access-Control-Allow-Credentials"), null);

  const preflight = await onRequestOptions();
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), "*");
  assert.match(preflight.headers.get("Access-Control-Allow-Methods"), /POST/);
  assert.equal(preflight.headers.get("Access-Control-Allow-Credentials"), null);
});


test("contact abuse counters are isolated by tenant and edge IP", async () => {
  const { db, calls } = makeDatabase();
  const otherProjectId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const submissions = [
    { ...validBody, projectId: PROJECT_ID },
    { ...validBody, projectId: otherProjectId },
    { ...validBody, projectId: PROJECT_ID }
  ];
  const ips = ["203.0.113.31", "203.0.113.31", "203.0.113.32"];
  for (let index = 0; index < submissions.length; index += 1) {
    await onRequestPost({
      request: makeRequest(submissions[index], { "CF-Connecting-IP": ips[index] }),
      env: { DB: db, CONTACT_RATE_LIMIT_SALT: "tenant-isolation-test" }
    });
  }
  const counters = calls.filter(call => call.sql.includes("website_contact_rate_limits"));
  assert.equal(counters.length, 3);
  assert.equal(counters[0].values[0], PROJECT_ID);
  assert.equal(counters[1].values[0], otherProjectId);
  assert.equal(counters[2].values[0], PROJECT_ID);
  assert.notEqual(counters[0].values[1], counters[1].values[1]);
  assert.notEqual(counters[0].values[1], counters[2].values[1]);
});

test("contact submission without Cloudflare client IP uses a shared fail-safe bucket, not X-Forwarded-For", async () => {
  const { db, calls } = makeDatabase();
  await onRequestPost({
    request: makeRequest(validBody, { "X-Forwarded-For": "198.51.100.44" }),
    env: { DB: db }
  });
  const counter = calls.find(call => call.sql.includes("website_contact_rate_limits"));
  assert.ok(counter);
  assert.equal(counter.values[0], PROJECT_ID);
  assert.equal(typeof counter.values[1], "string");
  assert.ok(counter.values[1].length > 0);
});

test("foreign-origin preflight is non-credentialed and the matching POST is rejected before writes", async () => {
  const hostileOrigin = "https://attacker.example";
  const preflight = await onRequestOptions();
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), "*");
  assert.equal(preflight.headers.get("Access-Control-Allow-Credentials"), null);

  const { db, calls } = makeDatabase();
  const response = await onRequestPost({
    request: makeRequest(validBody, { Origin: hostileOrigin }),
    env: { DB: db }
  });
  const data = await response.json();

  assert.equal(response.status, 403);
  assert.match(data.error, /published website/i);
  assert.equal(calls.some(call => call.sql.includes("website_contact_rate_limits")), false);
  assert.equal(calls.some(call => call.sql.includes("INSERT INTO website_contact_messages")), false);
});

