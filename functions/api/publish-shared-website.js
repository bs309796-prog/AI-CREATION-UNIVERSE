import { validProjectId, sha256Hex, constantTimeEqual } from "./_contact.js";

const MAX_BODY_BYTES = 20 * 1024 * 1024;
const MAX_FILES = 100;

function reply(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

function getContentType(path, supplied) {
  if (typeof supplied === "string" &&
      /^[\\w.+-]+\\/[\\w.+-]+(?:;\\s*charset=[\\w-]+)?$/i.test(supplied)) {
    return supplied;
  }
  const ext = path.split(".").pop().toLowerCase();
  return ({
    html: "text/html; charset=utf-8",
    css: "text/css; charset=utf-8",
    js: "text/javascript; charset=utf-8",
    json: "application/json; charset=utf-8",
    xml: "application/xml; charset=utf-8",
    txt: "text/plain; charset=utf-8",
    svg: "image/svg+xml",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    gif: "image/gif",
    ico: "image/x-icon",
    woff: "font/woff",
    woff2: "font/woff2",
    pdf: "application/pdf"
  })[ext] || "application/octet-stream";
}

function validatePath(value) {
  const path = String(value || "");
  if (!/^[A-Za-z0-9._/-]{1,200}$/.test(path) || path.startsWith("/") ||
      path.includes("\\\\") || path.split("/").some(part => !part || part === "." || part === "..")) {
    return "";
  }
  if (path === "api" || path.startsWith("api/")) return "";
  return path;
}

async function readBody(request) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_BODY_BYTES) return { error: "Website upload exceeds the 20 MB publishing limit.", status: 413 };
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return { error: "Website upload exceeds the 20 MB publishing limit.", status: 413 };
  }
  try {
    return { body: JSON.parse(raw) };
  } catch {
    return { error: "Invalid shared publish request.", status: 400 };
  }
}

export async function onRequestGet({ env }) {
  const ready = Boolean(env?.DB && env?.SITE_ASSETS);
  return reply({
    success: ready,
    status: ready ? "Shared hosting storage ready" : "Configuration required",
    message: ready
      ? "Shared R2 publishing storage and D1 binding are available."
      : "Configure the DB and SITE_ASSETS bindings in the isolated Preview environment."
  }, ready ? 200 : 503);
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env?.DB || !env?.SITE_ASSETS) {
      return reply({ success: false, error: "Shared website publishing is not configured." }, 503);
    }

    const parsed = await readBody(request);
    if (parsed.error) return reply({ success: false, error: parsed.error }, parsed.status);
    const body = parsed.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return reply({ success: false, error: "Request must be a JSON object." }, 400);
    }

    const projectId = String(body.projectId || "");
    const ownerKey = String(body.ownerKey || "");
    if (!validProjectId(projectId) || !/^[A-Za-z0-9_-]{40,64}$/.test(ownerKey)) {
      return reply({ success: false, error: "Valid Website ID and private Owner Key are required." }, 400);
    }

    const owner = await env.DB.prepare(`
      SELECT owner_key_hash
      FROM website_cloud_projects
      WHERE project_id = ?
      LIMIT 1
    `).bind(projectId).first();
    if (!owner) return reply({ success: false, error: "Save this project to Cloud before publishing." }, 404);
    const suppliedHash = await sha256Hex(ownerKey);
    if (!constantTimeEqual(owner.owner_key_hash, suppliedHash)) {
      return reply({ success: false, error: "Owner authentication failed." }, 401);
    }

    if (!Array.isArray(body.files) || body.files.length < 1 || body.files.length > MAX_FILES) {
      return reply({ success: false, error: "Publish requires between 1 and 100 website files." }, 400);
    }

    const releaseId = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const seen = new Set();
    const files = [];
    let totalBytes = 0;

    for (const file of body.files) {
      const path = validatePath(file?.path);
      if (!path || seen.has(path) || typeof file?.content !== "string") {
        return reply({ success: false, error: "A website file path is invalid, duplicated, or reserved." }, 400);
      }
      seen.add(path);
      const bytes = new TextEncoder().encode(file.content);
      totalBytes += bytes.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        return reply({ success: false, error: "Website upload exceeds the 20 MB publishing limit." }, 413);
      }
      files.push({
        path,
        bytes,
        size: bytes.byteLength,
        contentType: getContentType(path, file.contentType),
        sha256: await sha256Hex(file.content)
      });
    }

    if (!seen.has("index.html")) {
      return reply({ success: false, error: "The website release must include index.html." }, 400);
    }

    const manifest = files.map(file => ({
      path: file.path,
      size: file.size,
      contentType: file.contentType,
      sha256: file.sha256
    }));
    await env.DB.prepare(`
      INSERT INTO website_site_releases
        (project_id, release_id, status, manifest_json, created_at)
      VALUES (?, ?, 'uploading', ?, ?)
    `).bind(projectId, releaseId, JSON.stringify(manifest), createdAt).run();

    const uploadedKeys = [];
    try {
      for (const file of files) {
        const key = `sites/${projectId}/releases/${releaseId}/${file.path}`;
        await env.SITE_ASSETS.put(key, file.bytes, {
          httpMetadata: { contentType: file.contentType },
          customMetadata: { sha256: file.sha256, releaseId }
        });
        uploadedKeys.push(key);
      }

      const statements = [
        env.DB.prepare(`
          UPDATE website_site_releases
          SET status = 'archived'
          WHERE project_id = ? AND status = 'published'
        `).bind(projectId),
        env.DB.prepare(`
          UPDATE website_site_releases
          SET status = 'published'
          WHERE project_id = ? AND release_id = ? AND status = 'uploading'
        `).bind(projectId, releaseId),
        env.DB.prepare(`
          INSERT INTO website_site_settings
            (project_id, current_release_id, site_status, updated_at)
          VALUES (?, ?, 'published', ?)
          ON CONFLICT(project_id) DO UPDATE SET
            current_release_id = excluded.current_release_id,
            site_status = 'published',
            updated_at = excluded.updated_at
        `).bind(projectId, releaseId, new Date().toISOString())
      ];
      await env.DB.batch(statements);
    } catch (error) {
      try {
        await env.DB.prepare(`
          UPDATE website_site_releases
          SET status = 'failed'
          WHERE project_id = ? AND release_id = ?
        `).bind(projectId, releaseId).run();
      } catch {}
      throw error;
    }

    return reply({
      success: true,
      releaseId,
      fileCount: files.length,
      totalBytes,
      publishedAt: new Date().toISOString(),
      message: "A new immutable website release was uploaded and activated."
    }, 201);
  } catch (error) {
    console.error("SHARED_WEBSITE_PUBLISH_ERROR:", error?.message || "Unknown error");
    return reply({
      success: false,
      error: error?.message || "Shared website publishing failed."
    }, 502);
  }
}
