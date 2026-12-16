import test from "node:test";
import assert from "node:assert/strict";
import { createOwnerAuthenticatedRequest } from "../src/studio/owner-authenticated-request.js";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_PROJECT_ID = "22222222-2222-4222-8222-222222222222";
const OWNER_KEY = "A".repeat(48);

function setup(overrides = {}) {
  const calls = [];
  const request = createOwnerAuthenticatedRequest({
    resolveCredential: async id => {
      calls.push({ resolvedProjectId: id });
      return OWNER_KEY;
    },
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      return { ok: true };
    },
    ...overrides
  });
  return { request, calls };
}

test("body mode injects the verified key and exact project identity without mutating caller data", async () => {
  const { request, calls } = setup();
  const body = { action: "list", projectId: OTHER_PROJECT_ID, ownerKey: "untrusted" };
  await request({ url: "/api/website-blog", projectId: PROJECT_ID, body });
  const call = calls[1];
  assert.equal(call.url, "/api/website-blog");
  assert.deepEqual(JSON.parse(call.options.body), {
    action: "list", projectId: PROJECT_ID, ownerKey: OWNER_KEY
  });
  assert.equal(body.projectId, OTHER_PROJECT_ID);
  assert.equal(body.ownerKey, "untrusted");
});

test("bearer mode sends the key only in Authorization and preserves other headers", async () => {
  const { request, calls } = setup();
  await request({
    url: "/api/contact-inbox/messages",
    projectId: PROJECT_ID,
    body: { limit: 20 },
    credentialMode: "bearer",
    headers: { "X-Trace-Id": "trace-1" }
  });
  const options = calls[1].options;
  assert.equal(options.headers.get("Authorization"), `Bearer ${OWNER_KEY}`);
  assert.equal(options.headers.get("X-Trace-Id"), "trace-1");
  assert.equal(Object.hasOwn(JSON.parse(options.body), "ownerKey"), false);
});

test("both mode supplies body and bearer credentials for legacy API contracts", async () => {
  const { request, calls } = setup();
  await request({ url: "/api/legacy-owner", projectId: PROJECT_ID, credentialMode: "both" });
  const options = calls[1].options;
  assert.equal(options.headers.get("Authorization"), `Bearer ${OWNER_KEY}`);
  assert.equal(JSON.parse(options.body).ownerKey, OWNER_KEY);
});

test("invalid project IDs are rejected before credential resolution or network access", async () => {
  const { request, calls } = setup();
  await assert.rejects(request({ url: "/api/website-blog", projectId: "not-a-uuid" }), /project ID/);
  assert.equal(calls.length, 0);
});

test("missing or malformed credentials fail closed before network access", async () => {
  for (const value of ["", "bad-key", null]) {
    const { request, calls } = setup({ resolveCredential: async () => value });
    await assert.rejects(request({ url: "/api/website-blog", projectId: PROJECT_ID }), /verified Website Owner Key/);
    assert.equal(calls.length, 0);
  }
});

test("rejects cross-origin paths and unsupported credential modes", async () => {
  const { request, calls } = setup();
  await assert.rejects(request({ url: "https://evil.example/api", projectId: PROJECT_ID }), /same-origin/);
  await assert.rejects(request({ url: "/api/test", projectId: PROJECT_ID, credentialMode: "query" }), /Unsupported/);
  assert.equal(calls.length, 0);
});

test("resolves credentials for the exact project on every request", async () => {
  const resolved = [];
  const { request, calls } = setup({ resolveCredential: async id => { resolved.push(id); return OWNER_KEY; } });
  await request({ url: "/api/a", projectId: PROJECT_ID });
  await request({ url: "/api/b", projectId: OTHER_PROJECT_ID });
  assert.deepEqual(resolved, [PROJECT_ID, OTHER_PROJECT_ID]);
  assert.equal(calls.length, 2);
});
