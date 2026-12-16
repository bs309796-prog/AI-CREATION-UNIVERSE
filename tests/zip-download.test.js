import test from "node:test";
import assert from "node:assert/strict";
import { triggerBlobDownload } from "../src/studio/zip-download.js";

function makeEnvironment({ clickError = null } = {}) {
  const events = [];
  let scheduled;
  const anchor = {
    style: {},
    href: "",
    download: "",
    click() {
      events.push("click");
      assert.equal(events.includes("append"), true, "anchor must be attached before click");
      if (clickError) throw clickError;
    },
    remove() { events.push("remove"); }
  };
  const documentRef = {
    body: { appendChild(node) { assert.equal(node, anchor); events.push("append"); } },
    createElement(tag) { assert.equal(tag, "a"); return anchor; }
  };
  const urlApi = {
    createObjectURL(blob) { events.push(["create", blob]); return "blob:test-zip"; },
    revokeObjectURL(url) { events.push(["revoke", url]); }
  };
  const schedule = (callback, delay) => { scheduled = { callback, delay }; events.push("schedule"); };
  return { events, anchor, documentRef, urlApi, schedule, getScheduled: () => scheduled };
}

test("ZIP download attaches the anchor and delays object URL cleanup", () => {
  const env = makeEnvironment();
  const blob = { type: "application/zip" };
  const result = triggerBlobDownload(blob, "my-site-website.zip", {
    documentRef: env.documentRef,
    urlApi: env.urlApi,
    schedule: env.schedule,
    revokeDelayMs: 60000
  });

  assert.equal(result, "blob:test-zip");
  assert.equal(env.anchor.href, "blob:test-zip");
  assert.equal(env.anchor.download, "my-site-website.zip");
  assert.equal(env.anchor.style.display, "none");
  assert.deepEqual(env.events.slice(1, 4), ["append", "click", "remove"]);
  assert.equal(env.getScheduled().delay, 60000);
  assert.deepEqual(env.events.at(-1), "schedule");
  env.getScheduled().callback();
  assert.deepEqual(env.events.at(-1), ["revoke", "blob:test-zip"]);
});

test("ZIP download still schedules object URL cleanup if the browser click throws", () => {
  const env = makeEnvironment({ clickError: new Error("download blocked") });
  assert.throws(() => triggerBlobDownload({}, "site.zip", {
    documentRef: env.documentRef,
    urlApi: env.urlApi,
    schedule: env.schedule,
    revokeDelayMs: 60000
  }), /download blocked/);
  assert.equal(env.events.includes("remove"), true);
  assert.equal(env.getScheduled().delay, 60000);
});


test("ZIP download revokes its object URL if anchor creation fails", () => {
  const env = makeEnvironment();
  const documentRef = { createElement() { throw new Error("DOM unavailable"); }, body: env.documentRef.body };
  assert.throws(() => triggerBlobDownload({}, "site.zip", {
    documentRef, urlApi: env.urlApi, schedule: env.schedule, revokeDelayMs: 60000
  }), /DOM unavailable/);
  assert.equal(env.getScheduled().delay, 60000);
  env.getScheduled().callback();
  assert.deepEqual(env.events.at(-1), ["revoke", "blob:test-zip"]);
});

test("ZIP download revokes its object URL if attaching the anchor fails", () => {
  const env = makeEnvironment();
  const documentRef = {
    createElement: env.documentRef.createElement,
    body: { appendChild() { throw new Error("DOM insertion failed"); } }
  };
  assert.throws(() => triggerBlobDownload({}, "site.zip", {
    documentRef, urlApi: env.urlApi, schedule: env.schedule, revokeDelayMs: 60000
  }), /DOM insertion failed/);
  assert.equal(env.getScheduled().delay, 60000);
  env.getScheduled().callback();
  assert.deepEqual(env.events.at(-1), ["revoke", "blob:test-zip"]);
});

test("ZIP download immediately revokes its object URL if cleanup scheduling fails", () => {
  const env = makeEnvironment();
  assert.throws(() => triggerBlobDownload({}, "site.zip", {
    documentRef: env.documentRef,
    urlApi: env.urlApi,
    schedule: () => { throw new Error("timer unavailable"); }
  }), /timer unavailable/);
  assert.deepEqual(env.events.at(-1), ["revoke", "blob:test-zip"]);
});
