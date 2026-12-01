import test from "node:test";
import assert from "node:assert/strict";
import { previewDatabaseIsolated } from "../functions/api/_contact.js";

test("production Pages hostname may use its configured D1 binding", () => {
  const request = new Request("https://ai-creation-universe.pages.dev/api/cloud-project");
  assert.equal(previewDatabaseIsolated(request, {}), true);
});

test("hash and branch Preview hostnames require explicit isolated D1 opt-in", () => {
  for (const hostname of [
    "9bc3c8bb.ai-creation-universe.pages.dev",
    "website-studio-generation-qu.ai-creation-universe.pages.dev"
  ]) {
    const request = new Request(`https://${hostname}/api/cloud-project`);
    assert.equal(previewDatabaseIsolated(request, {}), false);
    assert.equal(previewDatabaseIsolated(request, { PREVIEW_DB_ISOLATED: "true" }), true);
    assert.equal(previewDatabaseIsolated(request, { PREVIEW_DB_ISOLATED: "false" }), false);
  }
});

test("non-Preview custom domains and local development are not blocked by the Pages guard", () => {
  assert.equal(previewDatabaseIsolated(new Request("https://studio.example.com/api"), {}), true);
  assert.equal(previewDatabaseIsolated(new Request("http://localhost:5173/api"), {}), true);
});
