import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createWebsiteProjectId, createWebsiteOwnerKey } from "../src/studio/website-project-identity.js";

test("duplicate Website IDs come from the browser cryptographic UUID generator", () => {
  const generated = [
    "123e4567-e89b-42d3-a456-426614174001",
    "123e4567-e89b-42d3-a456-426614174002"
  ];
  let calls = 0;
  const cryptoApi = { randomUUID() { return generated[calls++]; } };
  const first = createWebsiteProjectId(cryptoApi);
  const second = createWebsiteProjectId(cryptoApi);
  assert.equal(first, generated[0]);
  assert.equal(second, generated[1]);
  assert.notEqual(first, second);
  assert.equal(calls, 2);
});

test("duplicate Owner Keys use 256 bits of fresh cryptographic randomness and URL-safe encoding", () => {
  let call = 0;
  const cryptoApi = {
    getRandomValues(bytes) {
      bytes.fill(++call);
      return bytes;
    }
  };
  const first = createWebsiteOwnerKey(cryptoApi);
  const second = createWebsiteOwnerKey(cryptoApi);
  assert.match(first, /^[A-Za-z0-9_-]{43}$/);
  assert.match(second, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first, second);
  assert.equal(call, 2);
});

test("identity helpers fail closed when secure browser crypto APIs are unavailable", () => {
  assert.throws(() => createWebsiteProjectId({}), /Secure ID generation is unavailable/);
  assert.throws(() => createWebsiteOwnerKey({}), /Secure key generation is unavailable/);
});

test("cloud and local duplicate actions assign fresh identities and clear publication bindings", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const cloudStart = source.indexOf("const duplicateCloudProject = async () =>");
  const cloudEnd = source.indexOf("const downloadPrivateBackup =", cloudStart);
  assert.ok(cloudStart >= 0 && cloudEnd > cloudStart);
  const cloudHandler = source.slice(cloudStart, cloudEnd);
  assert.match(cloudHandler, /projectId:\s*makeProjectId\(\)/);
  assert.match(cloudHandler, /ownerKey:\s*makeOwnerKey\(\)/);
  assert.match(cloudHandler, /publishedUrl:\s*""/);
  assert.match(cloudHandler, /customDomain:\s*null/);
  assert.match(cloudHandler, /sharedDomain:\s*null/);
  assert.match(cloudHandler, /cloudProjectAction\("save"/);
  assert.match(cloudHandler, /replaceWebsiteAndResetHistory\(duplicate\)/);

  const localStart = source.indexOf("const duplicateSavedProject =");
  const localEnd = source.indexOf("const deleteSavedProject =", localStart);
  assert.ok(localStart >= 0 && localEnd > localStart);
  const localHandler = source.slice(localStart, localEnd);
  assert.match(localHandler, /projectId:\s*makeProjectId\(\)/);
  assert.match(localHandler, /ownerKey:\s*makeOwnerKey\(\)/);
  assert.match(localHandler, /publishedUrl:\s*""/);
  assert.match(localHandler, /customDomain:\s*null/);
  assert.match(localHandler, /sharedDomain:\s*null/);
});
