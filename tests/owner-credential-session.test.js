import test from "node:test";
import assert from "node:assert/strict";
import { verifyAndCacheOwnerCredential } from "../src/studio/owner-credential-session.js";
import { getOwnerCredential, clearOwnerCredential } from "../src/studio/owner-credential-vault.js";

const PROJECT_ID = "33333333-3333-4333-8333-333333333333";
const OWNER_KEY = "B".repeat(48);

test("explicit Owner Key re-entry caches only after exact server verification", async () => {
  clearOwnerCredential(PROJECT_ID);
  const result = await verifyAndCacheOwnerCredential(PROJECT_ID, OWNER_KEY, {
    fetchImpl: async (url, options) => {
      assert.equal(url, "/api/cloud-project");
      assert.equal(options.method, "POST");
      return {
        ok: true,
        json: async () => ({ success: true, verified: true, projectId: PROJECT_ID })
      };
    }
  });
  assert.equal(result, OWNER_KEY);
  assert.equal(getOwnerCredential(PROJECT_ID), OWNER_KEY);
  clearOwnerCredential(PROJECT_ID);
});

test("rejected or unavailable verification never caches the candidate key", async () => {
  clearOwnerCredential(PROJECT_ID);
  await assert.rejects(
    verifyAndCacheOwnerCredential(PROJECT_ID, OWNER_KEY, {
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({ success: true, verified: true, projectId: "44444444-4444-4444-8444-444444444444" })
      })
    }),
    /was not verified/
  );
  assert.equal(getOwnerCredential(PROJECT_ID), "");
  await assert.rejects(
    verifyAndCacheOwnerCredential(PROJECT_ID, OWNER_KEY, {
      fetchImpl: async () => { throw new Error("network failure"); }
    }),
    /could not be completed/
  );
  assert.equal(getOwnerCredential(PROJECT_ID), "");
});

test("malformed re-entry is rejected without a verification request or cache write", async () => {
  clearOwnerCredential(PROJECT_ID);
  let calls = 0;
  await assert.rejects(
    verifyAndCacheOwnerCredential(PROJECT_ID, "not-a-valid-owner-key", {
      fetchImpl: async () => { calls++; return { ok: true, json: async () => ({}) }; }
    }),
    /valid original Website Owner Key/
  );
  assert.equal(calls, 0);
  assert.equal(getOwnerCredential(PROJECT_ID), "");
});
