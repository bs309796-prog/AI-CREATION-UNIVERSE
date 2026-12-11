import {
  validProjectId,
  sha256Hex,
  constantTimeEqual,
  previewDatabaseIsolated,
  previewDatabaseIsolationError
} from "./_contact.js";

const API_BASE = "https://api.cloudflare.com/client/v4";
const MAX_BODY_BYTES = 20 * 1024 * 1024;
const MAX_FILES = 100;

function reply(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

async function readBoundedText(request, maxBytes) {
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > maxBytes) throw new Error("REQUEST_TOO_LARGE");
  if (!request.body) return "";

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error("REQUEST_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("INVALID_UTF8");
  }
}

function bytesToBase64(bytes) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function contentTypeFor(path, supplied) {
  if (typeof supplied === "string" && /^[\w.+-]+\/[\w.+-]+(?:;\s*charset=[\w-]+)?$/i.test(supplied)) return supplied;
  const ext = path.split(".").pop().toLowerCase();
  return ({
    html: "text/html; charset=utf-8",
    css: "text/css; charset=utf-8",
    js: "text/javascript; charset=utf-8",
    json: "application/json; charset=utf-8",
    svg: "image/svg+xml",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    gif: "image/gif",
    ico: "image/x-icon",
    txt: "text/plain; charset=utf-8"
  })[ext] || "application/octet-stream";
}

async function cloudflareJson(url, init, label) {
  const response = await fetch(url, init);
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) {
    const message = Array.isArray(data.errors)
      ? data.errors.map(item => item.message).filter(Boolean).join("; ")
      : "";
    throw new Error(message || `${label} failed with HTTP ${response.status}.`);
  }
  return data.result;
}

function pagesProjectName(_projectName, projectId) {
  return `acu-site-${projectId.replace(/-/g, "").slice(0, 8)}`;
}

export async function onRequestGet({ env }) {
  const configured = Boolean(env?.CLOUDFLARE_API_TOKEN && env?.CLOUDFLARE_ACCOUNT_ID && env?.DB);
  return reply({
    success: configured,
    status: configured ? "Ready for publish" : "Configuration required",
    message: configured
      ? "Cloudflare Pages publishing credentials and D1 binding are configured."
      : "Set CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID and the D1 DB binding."
  }, configured ? 200 : 503);
}

export async function onRequestPost({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return reply(previewDatabaseIsolationError(), 503);
  try {
    const accountId = String(env?.CLOUDFLARE_ACCOUNT_ID || "");
    const apiToken = String(env?.CLOUDFLARE_API_TOKEN || "");
    if (!/^[a-f0-9]{32}$/i.test(accountId) || !apiToken) {
      return reply({ success: false, error: "Cloudflare publishing is not configured. Add the Pages Write API token and account ID as encrypted Preview/Production secrets." }, 503);
    }
    if (!env.DB) {
      return reply({ success: false, error: "D1 project storage is not configured. Apply the Website Studio cloud-project migration first." }, 503);
    }

    let raw;
    try {
      raw = await readBoundedText(request, MAX_BODY_BYTES);
    } catch (error) {
      if (error?.message === "REQUEST_TOO_LARGE") {
        return reply({ success: false, error: "Website upload exceeds the 20 MB publishing limit." }, 413);
      }
      if (error?.message === "INVALID_UTF8") {
        return reply({ success: false, error: "Publish request must contain valid UTF-8 text." }, 400);
      }
      throw error;
    }

    let body;
    try { body = JSON.parse(raw); }
    catch { return reply({ success: false, error: "Invalid publish request." }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return reply({ success: false, error: "Publish request must be a JSON object." }, 400);
    }

    const projectId = String(body.projectId || "");
    const ownerKey = String(body.ownerKey || "");
    if (!validProjectId(projectId) || !/^[A-Za-z0-9_-]{40,64}$/.test(ownerKey)) {
      return reply({ success: false, error: "Valid Website ID and private Owner Key are required." }, 400);
    }

    const owner = await env.DB.prepare(`
      SELECT owner_key_hash FROM website_cloud_projects WHERE project_id = ? LIMIT 1
    `).bind(projectId).first();
    if (!owner) return reply({ success: false, error: "Save this project to Cloud first, then publish it." }, 404);
    const suppliedHash = await sha256Hex(ownerKey);
    if (!constantTimeEqual(owner.owner_key_hash, suppliedHash)) {
      return reply({ success: false, error: "Owner authentication failed." }, 401);
    }

    if (!Array.isArray(body.files) || body.files.length < 1 || body.files.length > MAX_FILES) {
      return reply({ success: false, error: "Publish requires between 1 and 100 website files." }, 400);
    }

    const files = [];
    const manifest = {};
    const assets = [];
    let totalBytes = 0;

    for (const file of body.files) {
      const path = String(file?.path || "");
      const content = file?.content;
      if (!/^[A-Za-z0-9._/-]{1,200}$/.test(path) ||
          path.startsWith("/") || path.split("/").some(part => !part || part === "." || part === "..") ||
          typeof content !== "string") {
        return reply({ success: false, error: "A website file path or content is invalid." }, 400);
      }

      const bytes = new TextEncoder().encode(content);
      totalBytes += bytes.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        return reply({ success: false, error: "Website upload exceeds the 20 MB publishing limit." }, 413);
      }

      const hash = (await sha256Hex(content)).slice(0, 32);
      const contentType = contentTypeFor(path, file.contentType);
      // Cloudflare Pages Direct Upload manifests use relative asset paths.
      manifest[path] = hash;
      files.push({ path, hash, size: bytes.byteLength });
      assets.push({
        base64: true,
        key: hash,
        metadata: { contentType },
        value: bytesToBase64(bytes)
      });
    }

    if (!Object.prototype.hasOwnProperty.call(manifest, "index.html")) {
      return reply({ success: false, error: "The website export must include index.html." }, 400);
    }

    const projectName = pagesProjectName(body.projectName, projectId);
    const authHeaders = { Authorization: `Bearer ${apiToken}` };
    const projectUrl = `${API_BASE}/accounts/${accountId}/pages/projects/${projectName}`;

    const existingResponse = await fetch(projectUrl, { headers: authHeaders });
    if (existingResponse.status === 404) {
      const projects = await cloudflareJson(`${API_BASE}/accounts/${accountId}/pages/projects?per_page=100`, {
        method: "GET",
        headers: authHeaders
      }, "List Pages projects");
      if (Array.isArray(projects) && projects.length >= 100) {
        return reply({
          success: false,
          error: "This Cloudflare account has reached the 100 Pages project limit. More than 100 hosted sites requires a shared Workers/Workers for Platforms hosting setup."
        }, 429);
      }
      await cloudflareJson(`${API_BASE}/accounts/${accountId}/pages/projects`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ name: projectName, production_branch: "main" })
      }, "Create Pages project");
    } else {
      const existing = await existingResponse.json().catch(() => ({}));
      if (!existingResponse.ok || !existing.success) {
        throw new Error("Could not access the Cloudflare Pages project. Check the Pages Write token permission.");
      }
    }

    const tokenResult = await cloudflareJson(`${projectUrl}/upload-token`, {
      method: "GET",
      headers: authHeaders
    }, "Get Pages upload token");

    const missingHashes = await cloudflareJson(`${API_BASE}/pages/assets/check-missing`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenResult.jwt}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ hashes: files.map(file => file.hash) })
    }, "Check missing website assets");
    if (!Array.isArray(missingHashes)) {
      throw new Error("Cloudflare returned an invalid missing-assets response.");
    }
    const missingHashSet = new Set(missingHashes);
    const missingAssets = assets.filter(asset => missingHashSet.has(asset.key));
    if (missingAssets.length) {
      await cloudflareJson(`${API_BASE}/pages/assets/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenResult.jwt}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(missingAssets)
      }, "Upload website assets");
    }

    await cloudflareJson(`${API_BASE}/pages/assets/upsert-hashes`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenResult.jwt}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ hashes: files.map(file => file.hash) })
    }, "Register uploaded website assets");

    const form = new FormData();
    form.set("manifest", JSON.stringify(manifest));
    form.set("branch", "main");
    form.set("commit_dirty", "false");
    form.set("commit_message", `Publish Website Studio project ${projectId.slice(0, 8)}`);

    const deployment = await cloudflareJson(`${projectUrl}/deployments`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiToken}` },
      body: form
    }, "Create Pages deployment");

    const stableProjectUrl = `https://${projectName}.pages.dev`;
    const aliases = Array.isArray(deployment.aliases) ? deployment.aliases : [];
    const url = aliases.find(alias => {
      try {
        const parsed = new URL(alias);
        return parsed.protocol === "https:" && parsed.hostname === `${projectName}.pages.dev`;
      } catch { return false; }
    }) || stableProjectUrl;
    const deploymentStatus = String(deployment.latest_stage?.status || deployment.status || "unknown").toLowerCase();
    if (deployment.is_skipped || deploymentStatus === "skipped") {
      const skipReason = String(deployment.skip_reason || "").replace(/_/g, " ");
      throw new Error(
        `Cloudflare skipped the deployment${skipReason ? ` (${skipReason})` : ""}. Check the Pages deployment settings and try again.`
      );
    }
    if (["failure", "canceled"].includes(deploymentStatus)) {
      throw new Error(`Cloudflare accepted the upload but the deployment ended with status: ${deploymentStatus}.`);
    }
    if (!["success", "idle", "active"].includes(deploymentStatus)) {
      throw new Error(`Cloudflare returned an unrecognized deployment status: ${deploymentStatus}. The website was not confirmed live.`);
    }
    const isLive = deploymentStatus === "success";
    if (isLive) {
      try {
        const hostname = new URL(url).hostname.toLowerCase();
        const verifiedAt = new Date().toISOString();
        await env.DB.prepare(
          "INSERT INTO website_published_origins (hostname, project_id, provider, is_active, verified_at, created_at, updated_at) VALUES (?, ?, 'pages', 1, ?, ?, ?) ON CONFLICT(hostname) DO UPDATE SET project_id = excluded.project_id, provider = excluded.provider, is_active = 1, verified_at = excluded.verified_at, updated_at = excluded.updated_at"
        ).bind(hostname, projectId, verifiedAt, verifiedAt, verifiedAt).run();
      } catch (originError) {
        // Publishing remains successful if the optional origin registry migration
        // has not yet been applied in an older environment. Public cross-origin APIs
        // stay closed until the registry is available and the origin is recorded.
        console.warn("WEBSITE_PUBLISHED_ORIGIN_REGISTRY_UNAVAILABLE:", originError?.message || "Unknown error");
      }
    }
    return reply({
      success: true,
      projectName,
      url,
      aliases: deployment.aliases || [],
      deploymentId: deployment.id || null,
      deploymentStatus,
      message: isLive
        ? "Website is live. Use Publish again to update this website."
        : "Cloudflare accepted the deployment request. The website URL is ready; allow the deployment a moment to finish before sharing it."
    }, 200);
  } catch (error) {
    console.error("WEBSITE_PUBLISH_ERROR:", error?.message || "Unknown error");
    return reply({
      success: false,
      error: error?.message || "Website publishing failed. Check Cloudflare API permissions and try again."
    }, 502);
  }
}
