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
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body)
  });
}

function makeDatabase({ owner = { project_id: PROJECT_ID }, count = 0 } = {}) {
  const calls = [];
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() {
              calls.push({ type: "first", sql, values });
              if (sql.includes("COUNT(*)")) return { total: count };
              if (sql.includes("website_contact_owners")) return owner;
              return null;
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

test("POST rate-limits an IP after five messages in one hour", async () => {
  const { db, calls } = makeDatabase({ count: 5 });
  const response = await onRequestPost({
    request: makeRequest(validBody, { "CF-Connecting-IP": "203.0.113.11" }),
    env: { DB: db }
  });
  assert.equal(response.status, 429);
  assert.equal(calls.filter(call => call.type === "run").length, 0);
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
