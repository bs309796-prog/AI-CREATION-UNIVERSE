import test from "node:test";
import assert from "node:assert/strict";
import { verifyOwnerCredential } from "../src/studio/owner-credential-verifier.js";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const OWNER_KEY = "A".repeat(48);

function response(payload, ok = true) {
  return { ok, json: async () => payload };
}

test("verifier sends a same-origin read-only verification request and accepts the exact project response", async () => {
  let captured;
  const verified = await verifyOwnerCredential({
    projectId: PROJECT_ID,
    ownerKey: OWNER_KEY,
    fetchImpl: async (url, options) => {
      captured = { url, options };
      return response({ success: true, verified: true, projectId: PROJECT_ID });
    }
  });
  assert.equal(verified, true);
  assert.equal(captured.url, "/api/cloud-project");
  assert.equal(captured.options.method, "POST");
  assert.equal(captured.options.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(captured.options.body), {
    action: "verify_owner_key",
    projectId: PROJECT_ID,
    ownerKey: OWNER_KEY
  });
});

test("verifier rejects a response for a different project", async () => {
  assert.equal(await verifyOwnerCredential({
    projectId: PROJECT_ID,
    ownerKey: OWNER_KEY,
    fetchImpl: async () => response({
      success: true, verified: true,
      projectId: "22222222-2222-4222-8222-222222222222"
    })
  }), false);
});

test("verifier requires explicit success and verified flags", async () => {
  for (const payload of [
    { success: true, projectId: PROJECT_ID },
    { verified: true, projectId: PROJECT_ID },
    { success: false, verified: true, projectId: PROJECT_ID },
    { success: true, verified: false, projectId: PROJECT_ID },
    null
  ]) {
    assert.equal(await verifyOwnerCredential({
      projectId: PROJECT_ID, ownerKey: OWNER_KEY,
      fetchImpl: async () => response(payload)
    }), false);
  }
});

test("verifier rejects non-success HTTP responses and malformed JSON", async () => {
  assert.equal(await verifyOwnerCredential({
    projectId: PROJECT_ID, ownerKey: OWNER_KEY,
    fetchImpl: async () => response({ success: true, verified: true, projectId: PROJECT_ID }, false)
  }), false);
  assert.equal(await verifyOwnerCredential({
    projectId: PROJECT_ID, ownerKey: OWNER_KEY,
    fetchImpl: async () => ({ ok: true, json: async () => { throw new Error("private response detail"); } })
  }), false);
});

test("verifier fails closed on network errors and invalid inputs without making a request", async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; throw new Error("network detail"); };
  assert.equal(await verifyOwnerCredential({ projectId: PROJECT_ID, ownerKey: OWNER_KEY, fetchImpl }), false);
  assert.equal(await verifyOwnerCredential({ projectId: "invalid", ownerKey: OWNER_KEY, fetchImpl }), false);
  assert.equal(await verifyOwnerCredential({ projectId: PROJECT_ID, ownerKey: "bad", fetchImpl }), false);
  assert.equal(await verifyOwnerCredential({ projectId: PROJECT_ID, ownerKey: OWNER_KEY, fetchImpl: null }), false);
  assert.equal(calls, 1);
});
