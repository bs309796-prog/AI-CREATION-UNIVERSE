import { validProjectId, sha256Hex, constantTimeEqual, readContactBody, previewDatabaseIsolated, previewDatabaseIsolationError } from "./_contact.js";

const OWNER_KEY_RE = /^[A-Za-z0-9_-]{40,64}$/;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_REQUEST_BYTES = 7 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function reply(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

function safeFileName(value) {
  const name = String(value || "image").normalize("NFKC").replace(/[\\/\\u0000-\\u001f\\u007f]/g, "-").trim().slice(0, 120);
  return name || "image";
}

function decodeImage(data, mimeType) {
  if (typeof data !== "string" || !data || data.length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 8 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(data)) return null;
  let binary;
  try { binary = atob(data); } catch { return null; }
  if (!binary.length || binary.length > MAX_IMAGE_BYTES) return null;
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  const starts = (...values) => values.every((value, index) => bytes[index] === value);
  const valid = mimeType === "image/jpeg" ? starts(0xff, 0xd8, 0xff) :
    mimeType === "image/png" ? starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) :
    mimeType === "image/gif" ? (starts(0x47, 0x49, 0x46, 0x38, 0x37, 0x61) || starts(0x47, 0x49, 0x46, 0x38, 0x39, 0x61)) :
    mimeType === "image/webp" ? starts(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP" : false;
  return valid ? bytes : null;
}

async function authenticate(db, projectId, ownerKey) {
  if (!validProjectId(projectId) || !OWNER_KEY_RE.test(ownerKey)) return false;
  const row = await db.prepare("SELECT owner_key_hash FROM website_cloud_projects WHERE project_id = ? LIMIT 1").bind(projectId).first();
  if (!row?.owner_key_hash) return false;
  return constantTimeEqual(row.owner_key_hash, await sha256Hex(ownerKey));
}

async function readBody(request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(length) && length > MAX_REQUEST_BYTES) return null;
  return readContactBody(request, MAX_REQUEST_BYTES);
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const assetId = url.searchParams.get("assetId") || "";
  const projectId = url.searchParams.get("projectId") || "";
  if (!validProjectId(projectId) || !/^[0-9a-f-]{36}$/i.test(assetId)) return reply({ success: false, error: "Valid project and asset IDs are required." }, 400);
  if (!env?.DB || !env?.SITE_ASSETS) return reply({ success: false, error: "Website media storage is not configured. Preview R2 binding is required." }, 503);
  const row = await env.DB.prepare("SELECT object_key, content_type, byte_size, file_name FROM website_media_assets WHERE id = ? AND project_id = ? LIMIT 1").bind(assetId, projectId).first();
  if (!row) return reply({ success: false, error: "Media asset not found." }, 404);
  const object = await env.SITE_ASSETS.get(row.object_key);
  if (!object) return reply({ success: false, error: "Media object is unavailable." }, 404);
  return new Response(object.body, {
    headers: {
      "Content-Type": row.content_type,
      "Content-Length": String(row.byte_size),
      "Content-Disposition": "inline; filename=\"image\"",
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export async function onRequestPost({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return reply(previewDatabaseIsolationError(), 503);
  if (!env?.DB) return reply({ success: false, error: "Website media database is not configured." }, 503);
  let body;
  try { body = await readBody(request); } catch { body = null; }
  if (!body || typeof body !== "object" || Array.isArray(body)) return reply({ success: false, error: "Invalid or oversized media request." }, 400);
  const projectId = String(body.projectId || "");
  const ownerKey = String(body.ownerKey || "");
  if (!validProjectId(projectId) || !OWNER_KEY_RE.test(ownerKey)) return reply({ success: false, error: "Valid Website ID and private Owner Key are required." }, 400);
  if (!await authenticate(env.DB, projectId, ownerKey)) return reply({ success: false, error: "Owner authentication failed." }, 401);

  const action = String(body.action || "list");
  if (action === "list") {
    try {
      const result = await env.DB.prepare("SELECT id, file_name, content_type, byte_size, created_at FROM website_media_assets WHERE project_id = ? ORDER BY created_at DESC, id DESC LIMIT 100").bind(projectId).all();
      return reply({ success: true, assets: (result.results || []).map(row => ({
        id: row.id, fileName: row.file_name, mimeType: row.content_type, size: Number(row.byte_size),
        createdAt: row.created_at, url: `/api/website-media?projectId=${encodeURIComponent(projectId)}&assetId=${encodeURIComponent(row.id)}`
      })) });
    } catch (error) {
      if (/no such table:\\s*website_media_assets/i.test(String(error?.message || ""))) return reply({ success: false, error: "Website Media Library migration 0018 is required." }, 503);
      throw error;
    }
  }

  if (action === "upload") {
    if (!env.SITE_ASSETS) return reply({ success: false, error: "Preview R2 storage is not configured yet. Upload remains safely disabled until the isolated Preview bucket is approved and connected." }, 503);
    const mimeType = String(body.mimeType || "").toLowerCase();
    if (!ALLOWED_TYPES.has(mimeType)) return reply({ success: false, error: "Only JPEG, PNG, WebP and GIF images are supported. SVG uploads are disabled for security." }, 415);
    const bytes = decodeImage(body.data, mimeType);
    if (!bytes) return reply({ success: false, error: "Image data is invalid, unsupported or larger than 5 MB." }, 413);
    const id = crypto.randomUUID();
    const objectKey = `website-media/${projectId}/${id}`;
    const createdAt = new Date().toISOString();
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const sha256 = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
    try {
      await env.SITE_ASSETS.put(objectKey, bytes, {
        httpMetadata: { contentType: mimeType, cacheControl: "private, max-age=300" },
        customMetadata: { projectId, assetId: id, sha256 }
      });
      await env.DB.prepare("INSERT INTO website_media_assets (id, project_id, file_name, content_type, byte_size, object_key, sha256, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(id, projectId, safeFileName(body.fileName), mimeType, bytes.byteLength, objectKey, sha256, createdAt).run();
    } catch (error) {
      try { await env.SITE_ASSETS.delete(objectKey); } catch {}
      if (/no such table:\\s*website_media_assets/i.test(String(error?.message || ""))) return reply({ success: false, error: "Website Media Library migration 0018 is required." }, 503);
      return reply({ success: false, error: "Image could not be stored. No asset was added to the library." }, 503);
    }
    return reply({ success: true, asset: { id, fileName: safeFileName(body.fileName), mimeType, size: bytes.byteLength, createdAt, url: `/api/website-media?projectId=${encodeURIComponent(projectId)}&assetId=${encodeURIComponent(id)}` } }, 201);
  }

  if (action === "delete") {
    const assetId = String(body.assetId || "");
    if (!/^[0-9a-f-]{36}$/i.test(assetId)) return reply({ success: false, error: "Invalid media asset ID." }, 400);
    if (!env.SITE_ASSETS) return reply({ success: false, error: "Preview R2 storage is not configured. Asset deletion is disabled to protect stored data." }, 503);
    const row = await env.DB.prepare("SELECT object_key FROM website_media_assets WHERE id = ? AND project_id = ? LIMIT 1").bind(assetId, projectId).first();
    if (!row) return reply({ success: false, error: "Media asset not found." }, 404);
    try {
      await env.SITE_ASSETS.delete(row.object_key);
      await env.DB.prepare("DELETE FROM website_media_assets WHERE id = ? AND project_id = ?").bind(assetId, projectId).run();
    } catch {
      return reply({ success: false, error: "Asset deletion could not be confirmed. Refresh the library before retrying." }, 503);
    }
    return reply({ success: true, deleted: assetId });
  }

  return reply({ success: false, error: "Unsupported Website Media action." }, 400);
}
