import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet, onRequestPost } from "../functions/api/website-media.js";

const PROJECT = "123e4567-e89b-42d3-a456-426614174000";
const OWNER = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk";

async function hash(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

function fakeDb(ownerHash) {
  const assets = [];
  return {
    assets,
    prepare(sql) {
      const query = sql.replace(/\\s+/g, " ").trim();
      return { bind(...values) {
        return {
          async first() {
            if (query.includes("SELECT owner_key_hash FROM website_cloud_projects")) return { owner_key_hash: ownerHash };
            if (query.startsWith("SELECT object_key, content_type, byte_size, file_name FROM website_media_assets")) {
              return assets.find(row => row.id === values[0] && row.project_id === values[1]) || null;
            }
            if (query.startsWith("SELECT object_key FROM website_media_assets")) {
              return assets.find(row => row.id === values[0] && row.project_id === values[1]) || null;
            }
            if (query.startsWith("SELECT id, file_name")) {
              return assets.filter(row => row.project_id === values[0]).sort((a, b) => b.created_at.localeCompare(a.created_at))[0] || null;
            }
            return null;
          },
          async all() {
            if (query.startsWith("SELECT id, file_name")) {
              return { results: assets.filter(row => row.project_id === values[0]).sort((a, b) => b.created_at.localeCompare(a.created_at)) };
            }
            return { results: [] };
          },
          async run() {
            if (query.startsWith("INSERT INTO website_media_assets")) {
              const [id, project_id, file_name, content_type, byte_size, object_key, sha256, created_at] = values;
              assets.push({ id, project_id, file_name, content_type, byte_size, object_key, sha256, created_at });
              return { meta: { changes: 1 } };
            }
            if (query.startsWith("DELETE FROM website_media_assets")) {
              const index = assets.findIndex(row => row.id === values[0] && row.project_id === values[1]);
              if (index >= 0) assets.splice(index, 1);
              return { meta: { changes: index >= 0 ? 1 : 0 } };
            }
            return { meta: { changes: 0 } };
          }
        };
      }};
    }
  };
}

function fakeBucket() {
  const objects = new Map();
  return {
    objects,
    async put(key, value, options) { objects.set(key, { bytes: new Uint8Array(value), options }); },
    async get(key) {
      const value = objects.get(key);
      return value ? { body: new Blob([value.bytes]).stream() } : null;
    },
    async delete(key) { objects.delete(key); }
  };
}

function request(body) {
  return new Request("https://preview.example.com/api/website-media", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
  });
}

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p8sAAAAASUVORK5CYII=";

test("Website Media Library requires the project private Owner Key", async () => {
  const DB = fakeDb(await hash("different-owner-key-that-is-not-the-right-one"));
  const response = await onRequestPost({ request: request({ projectId: PROJECT, ownerKey: OWNER, action: "list" }), env: { DB, SITE_ASSETS: fakeBucket(), PREVIEW_DB_ISOLATED: "true" } });
  assert.equal(response.status, 401);
});

test("Website Media Library uploads validated images into the tenant R2 prefix and lists metadata", async () => {
  const DB = fakeDb(await hash(OWNER));
  const SITE_ASSETS = fakeBucket();
  const uploaded = await onRequestPost({ request: request({ projectId: PROJECT, ownerKey: OWNER, action: "upload", fileName: "../hero.png", mimeType: "image/png", data: PNG }), env: { DB, SITE_ASSETS, PREVIEW_DB_ISOLATED: "true" } });
  const result = await uploaded.json();
  assert.equal(uploaded.status, 201);
  assert.equal(result.success, true);
  assert.equal(result.asset.fileName, "..-hero.png");
  assert.equal(SITE_ASSETS.objects.size, 1);
  assert.ok([...SITE_ASSETS.objects.keys()][0].startsWith("website-media/" + PROJECT + "/"));
  const listed = await onRequestPost({ request: request({ projectId: PROJECT, ownerKey: OWNER, action: "list" }), env: { DB, SITE_ASSETS, PREVIEW_DB_ISOLATED: "true" } });
  const listData = await listed.json();
  assert.equal(listed.status, 200);
  assert.equal(listData.assets.length, 1);
  assert.equal(listData.assets[0].id, result.asset.id);
});

test("Website Media Library rejects SVG, MIME spoofing and oversized image data", async () => {
  const DB = fakeDb(await hash(OWNER));
  const SITE_ASSETS = fakeBucket();
  const svg = await onRequestPost({ request: request({ projectId: PROJECT, ownerKey: OWNER, action: "upload", mimeType: "image/svg+xml", data: "PHN2Zz48L3N2Zz4=" }), env: { DB, SITE_ASSETS, PREVIEW_DB_ISOLATED: "true" } });
  assert.equal(svg.status, 415);
  const spoof = await onRequestPost({ request: request({ projectId: PROJECT, ownerKey: OWNER, action: "upload", mimeType: "image/png", data: "aGVsbG8=" }), env: { DB, SITE_ASSETS, PREVIEW_DB_ISOLATED: "true" } });
  assert.equal(spoof.status, 413);
  assert.equal(SITE_ASSETS.objects.size, 0);
});

test("Website Media Library fails closed when Preview R2 is unavailable", async () => {
  const DB = fakeDb(await hash(OWNER));
  const response = await onRequestPost({ request: request({ projectId: PROJECT, ownerKey: OWNER, action: "upload", mimeType: "image/png", data: PNG }), env: { DB, PREVIEW_DB_ISOLATED: "true" } });
  assert.equal(response.status, 503);
});

test("Website Media Library deletes only assets owned by the authenticated project", async () => {
  const DB = fakeDb(await hash(OWNER));
  const SITE_ASSETS = fakeBucket();
  const created = await onRequestPost({ request: request({ projectId: PROJECT, ownerKey: OWNER, action: "upload", mimeType: "image/png", data: PNG }), env: { DB, SITE_ASSETS, PREVIEW_DB_ISOLATED: "true" } });
  const asset = (await created.json()).asset;
  const wrongTenant = await onRequestPost({ request: request({ projectId: "223e4567-e89b-42d3-a456-426614174000", ownerKey: OWNER, action: "delete", assetId: asset.id }), env: { DB, SITE_ASSETS, PREVIEW_DB_ISOLATED: "true" } });
  assert.equal(wrongTenant.status, 404);
  assert.equal(SITE_ASSETS.objects.size, 1);
  const deleted = await onRequestPost({ request: request({ projectId: PROJECT, ownerKey: OWNER, action: "delete", assetId: asset.id }), env: { DB, SITE_ASSETS, PREVIEW_DB_ISOLATED: "true" } });
  assert.equal(deleted.status, 200);
  assert.equal(SITE_ASSETS.objects.size, 0);
  assert.equal(DB.assets.length, 0);
});

test("Website Media Library serves an existing asset only by its project and asset ID", async () => {
  const DB = fakeDb(await hash(OWNER));
  const SITE_ASSETS = fakeBucket();
  const created = await onRequestPost({ request: request({ projectId: PROJECT, ownerKey: OWNER, action: "upload", mimeType: "image/png", data: PNG }), env: { DB, SITE_ASSETS, PREVIEW_DB_ISOLATED: "true" } });
  const asset = (await created.json()).asset;
  const response = await onRequestGet({ request: new Request("https://preview.example.com/api/website-media?projectId=" + PROJECT + "&assetId=" + asset.id), env: { DB, SITE_ASSETS } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/png");
  const wrongProject = await onRequestGet({ request: new Request("https://preview.example.com/api/website-media?projectId=223e4567-e89b-42d3-a456-426614174000&assetId=" + asset.id), env: { DB, SITE_ASSETS } });
  assert.equal(wrongProject.status, 404);
});
