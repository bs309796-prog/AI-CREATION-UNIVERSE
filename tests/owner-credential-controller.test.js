import test from "node:test";
import assert from "node:assert/strict";
import { createOwnerCredentialResolver } from "../src/studio/owner-credential-controller.js";

const PROJECT_A = "11111111-1111-4111-8111-111111111111";
const PROJECT_B = "22222222-2222-4222-8222-222222222222";
const KEY_A = "A".repeat(48);
const KEY_B = "B".repeat(48);

function makeHarness({ initial = new Map(), verify = async () => true, requestCredential = async () => KEY_A } = {}) {
  const vault = new Map(initial);
  const calls = { verified: [], requested: [], cached: [] };
  const resolve = createOwnerCredentialResolver({
    getCached: id => vault.get(id) || "",
    setCached: (id, key) => { vault.set(id, key); calls.cached.push(id); },
    clearCached: id => vault.delete(id),
    verify: async (id, key) => { calls.verified.push({ id, key }); return verify(id, key); },
    requestCredential: async id => { calls.requested.push(id); return requestCredential(id); }
  });
  return { resolve, vault, calls };
}

test("resolver reuses a valid credential only for its matching project", async () => {
  const { resolve, calls } = makeHarness({ initial: new Map([[PROJECT_A, KEY_A]]) });
  assert.equal(await resolve(PROJECT_A), KEY_A);
  assert.deepEqual(calls.verified, []);
  assert.deepEqual(calls.requested, []);
});

test("resolver requests, verifies and then caches an original key", async () => {
  const { resolve, vault, calls } = makeHarness();
  assert.equal(await resolve(PROJECT_A), KEY_A);
  assert.equal(vault.get(PROJECT_A), KEY_A);
  assert.deepEqual(calls.requested, [PROJECT_A]);
  assert.deepEqual(calls.cached, [PROJECT_A]);
  assert.deepEqual(calls.verified, [{ id: PROJECT_A, key: KEY_A }]);
});

test("resolver verifies an explicitly re-entered key before caching it", async () => {
  const { resolve, vault, calls } = makeHarness();
  assert.equal(await resolve(PROJECT_B, { candidateKey: KEY_B }), KEY_B);
  assert.equal(vault.get(PROJECT_B), KEY_B);
  assert.deepEqual(calls.requested, []);
  assert.deepEqual(calls.cached, [PROJECT_B]);
});

test("resolver never caches an unverified or rejected key", async () => {
  const { resolve, vault, calls } = makeHarness({ verify: async () => false });
  await assert.rejects(resolve(PROJECT_A), /not verified/);
  assert.equal(vault.has(PROJECT_A), false);
  assert.deepEqual(calls.cached, []);
});

test("resolver does not cache when server verification fails", async () => {
  const { resolve, vault, calls } = makeHarness({ verify: async () => { throw new Error("private provider detail"); } });
  await assert.rejects(resolve(PROJECT_A), /could not be completed/);
  assert.equal(vault.has(PROJECT_A), false);
  assert.deepEqual(calls.cached, []);
});

test("resolver rejects missing and malformed credentials without minting replacements", async () => {
  const { resolve, vault } = makeHarness({ requestCredential: async () => "" });
  await assert.rejects(resolve(PROJECT_A), /original Website Owner Key is required/);
  await assert.rejects(resolve(PROJECT_A, { candidateKey: "bad key" }), /original Website Owner Key is required/);
  assert.equal(vault.size, 0);
});

test("resolver validates project identity and never sends a different project to verification", async () => {
  const { resolve, calls } = makeHarness();
  await assert.rejects(resolve("not-a-project-id"), /project ID/);
  await resolve(PROJECT_B, { candidateKey: KEY_B });
  assert.deepEqual(calls.verified, [{ id: PROJECT_B, key: KEY_B }]);
});

test("resolver clears a malformed cached value before requesting re-authentication", async () => {
  const { resolve, vault, calls } = makeHarness({ initial: new Map([[PROJECT_A, "invalid"]]) });
  assert.equal(await resolve(PROJECT_A), KEY_A);
  assert.equal(vault.get(PROJECT_A), KEY_A);
  assert.deepEqual(calls.requested, [PROJECT_A]);
});
