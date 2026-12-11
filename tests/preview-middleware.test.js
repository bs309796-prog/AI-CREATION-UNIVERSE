import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/_middleware.js";

test("Preview middleware blocks GET and mutation API routes before any handler runs", async () => {
  for (const [method, path] of [
    ["GET", "/api/tournaments"],
    ["GET", "/api/preview-health"],
    ["GET", "/api/leaderboard"],
    ["POST", "/api/register"],
    ["PATCH", "/api/admin/matches"],
    ["DELETE", "/api/admin/tournaments"]
  ]) {
    let nextCalled = false;
    const response = await onRequest({
      request: new Request(`https://website-studio-generation-qu.ai-creation-universe.pages.dev${path}`, { method }),
      env: {},
      next: async () => {
        nextCalled = true;
        return new Response("handler reached");
      }
    });
    assert.equal(response.status, 503, `${method} ${path}`);
    assert.equal(nextCalled, false, `${method} ${path}`);
    assert.match((await response.json()).error, /isolated Preview D1/);
  }
});

test("Preview middleware allows API routes only after explicit isolated D1 opt-in", async () => {
  let nextCalled = false;
  const response = await onRequest({
    request: new Request("https://website-studio-generation-qu.ai-creation-universe.pages.dev/api/tournaments"),
    env: { PREVIEW_DB_ISOLATED: "true" },
    next: async () => {
      nextCalled = true;
      return new Response("isolated");
    }
  });
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "isolated");
  assert.equal(nextCalled, true);
});

test("Preview middleware leaves static routes and Production APIs unchanged", async () => {
  for (const url of [
    "https://website-studio-generation-qu.ai-creation-universe.pages.dev/",
    "https://ai-creation-universe.pages.dev/api/tournaments"
  ]) {
    let nextCalled = false;
    const response = await onRequest({
      request: new Request(url),
      env: {},
      next: async () => {
        nextCalled = true;
        return new Response("next");
      }
    });
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "next");
    assert.equal(nextCalled, true);
  }
});
