import test from "node:test";
import assert from "node:assert/strict";
import { previewDatabaseIsolated, previewDatabaseIsolationError } from "../functions/api/_contact.js";

test("canonical Production Pages hostname retains the Production D1 route", () => {
  const request = new Request("https://ai-creation-universe.pages.dev/api/health");
  assert.equal(previewDatabaseIsolated(request, {}), true);
});

test("branch Preview hostname is denied without explicit isolated-D1 opt-in", () => {
  const request = new Request("https://website-studio-step1-editor.ai-creation-universe.pages.dev/api/health");
  assert.equal(previewDatabaseIsolated(request, {}), false);
  assert.equal(previewDatabaseIsolated(request, { PREVIEW_DB_ISOLATED: "false" }), false);
});

test("branch Preview hostname is allowed only with explicit isolated-D1 opt-in", () => {
  const request = new Request("https://website-studio-step1-editor.ai-creation-universe.pages.dev/api/health");
  assert.equal(previewDatabaseIsolated(request, { PREVIEW_DB_ISOLATED: "true" }), true);
});

test("hash Preview hostname is denied by default and requires isolated-D1 opt-in", () => {
  const request = new Request("https://abc123.ai-creation-universe.pages.dev/api/health");
  assert.equal(previewDatabaseIsolated(request, {}), false);
  assert.equal(previewDatabaseIsolated(request, { PREVIEW_DB_ISOLATED: "true" }), true);
});

test("localhost and loopback are denied unless isolated-D1 opt-in is explicit", () => {
  for (const hostname of ["localhost", "127.0.0.1", "[::1]"]) {
    const request = new Request(`http://${hostname}/api/health`);
    assert.equal(previewDatabaseIsolated(request, {}), false, hostname);
    assert.equal(previewDatabaseIsolated(request, { PREVIEW_DB_ISOLATED: "true" }), true, hostname);
  }
});

test("malformed request URL fails closed", () => {
  const request = { url: "not a valid URL" };
  assert.equal(previewDatabaseIsolated(request, {}), false);
});

test("Preview D1 isolation error is explicit and safe for clients", () => {
  assert.deepEqual(previewDatabaseIsolationError(), {
    success: false,
    error: "Preview writes are disabled until an isolated Preview D1 database is configured."
  });
});


test("only genuine Pages Preview hostname suffixes receive the Preview isolation override", () => {
  for (const hostname of [
    "branch.ai-creation-universe.pages.dev.attacker.example",
    "ai-creation-universe.pages.dev.attacker.example",
    "evil-ai-creation-universe.pages.dev.attacker.example"
  ]) {
    const request = new Request(`https://${hostname}/api/health`);
    assert.equal(previewDatabaseIsolated(request, { PREVIEW_DB_ISOLATED: "true" }), false, hostname);
  }
});

test("all legitimate branch and hash Pages Preview hostname forms require explicit isolation", () => {
  for (const hostname of [
    "ws-micro-140-account-session.ai-creation-universe.pages.dev",
    "d611244f.ai-creation-universe.pages.dev",
    "pr-32.ai-creation-universe.pages.dev"
  ]) {
    const request = new Request(`https://${hostname}/api/health`);
    assert.equal(previewDatabaseIsolated(request, {}), false, hostname);
    assert.equal(previewDatabaseIsolated(request, { PREVIEW_DB_ISOLATED: "true" }), true, hostname);
  }
});
