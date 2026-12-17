import test from "node:test";
import assert from "node:assert/strict";
import { createCloudProjectCopy } from "../src/studio/cloud-project-copy.js";

const SOURCE = {
  projectId: "123e4567-e89b-42d3-a456-426614174000",
  ownerKey: "old-owner-key-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  name: "Original Website",
  publishedUrl: "https://original.example",
  hostingProvider: "shared",
  customDomain: { domain: "original.example", status: "active" },
  sharedDomain: { domain: "original.acu.example", status: "verified" },
  pages: [{ id: "home", sections: [{ id: "hero", content: "Keep this website content" }] }]
};

test("cloud copy gets a fresh identity and starts unpublished without carrying domain bindings", () => {
  const copy = createCloudProjectCopy(SOURCE, {
    projectId: "223e4567-e89b-42d3-a456-426614174000",
    ownerKey: "new-owner-key-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
  });

  assert.notEqual(copy.projectId, SOURCE.projectId);
  assert.notEqual(copy.ownerKey, SOURCE.ownerKey);
  assert.equal(copy.name, "Original Website Copy");
  assert.equal(copy.publishedUrl, "");
  assert.equal(copy.hostingProvider, "pages");
  assert.equal(copy.customDomain, null);
  assert.equal(copy.sharedDomain, null);
  assert.deepEqual(copy.pages, SOURCE.pages);
  assert.equal(SOURCE.publishedUrl, "https://original.example");
  assert.equal(SOURCE.customDomain.domain, "original.example");
  assert.equal(SOURCE.ownerKey, "old-owner-key-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ");
});

test("cloud copy rejects a missing or malformed new identity", () => {
  assert.throws(() => createCloudProjectCopy(SOURCE, {}), /secure Website ID/);
  assert.throws(() => createCloudProjectCopy(SOURCE, {
    projectId: "223e4567-e89b-42d3-a456-426614174000",
    ownerKey: "short"
  }), /private Owner Key/);
  assert.throws(() => createCloudProjectCopy(null, {
    projectId: "223e4567-e89b-42d3-a456-426614174000",
    ownerKey: "new-owner-key-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
  }), /Website project/);
});
