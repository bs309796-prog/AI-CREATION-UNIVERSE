import { onRequestPost as submitContact, onRequestOptions as contactOptions } from "../../functions/api/contact-submit.js";

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

function normalizeHostname(value) {
  const host = String(value || "").trim().toLowerCase().replace(/\.$/, "");
  if (!host || host.length > 253 || host.includes(":") || /^\d+(?:\.\d+){3}$/.test(host)) return "";
  if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)) return "";
  return host;
}

function normalizePath(pathname) {
  const rawPath = pathname || "/";
  if (rawPath.includes("\\") || /%(?:2f|5c)/i.test(rawPath)) return null;
  const trailingSlash = rawPath.endsWith("/");
  let segments;
  try {
    segments = rawPath.split("/").filter(Boolean).map(part => decodeURIComponent(part));
  } catch {
    return null;
  }
  if (segments.some(part =>
    part === "." || part === ".." || part.includes("/") || part.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(part)
  )) return null;
  if (!segments.length) return "index.html";
  const safe = segments.join("/");
  return trailingSlash ? safe + "/index.html" : safe;
}

async function readContactSubmission(request, maxBytes = 16 * 1024) {
  const declaredLength = Number(request.headers.get("Content-Length") || 0);
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    return { error: "Contact form submission is too large.", status: 413 };
  }

  const reader = request.body?.getReader();
  if (!reader) return { error: "Contact form submission is empty.", status: 400 };

  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { error: "Contact form submission is too large.", status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    return { error: "Contact form submission could not be read.", status: 400 };
  }

  let raw;
  try {
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { error: "Contact form submission must be valid UTF-8.", status: 400 };
  }

  const contentType = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
  if (contentType === "application/x-www-form-urlencoded") {
    return { body: Object.fromEntries(new URLSearchParams(raw).entries()), contentType };
  }
  if (contentType !== "application/json") {
    return { error: "Contact form must use JSON or URL-encoded form data.", status: 415 };
  }

  try {
    const body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return { error: "Contact form submission must be a JSON object.", status: 400 };
    }
    return { body, contentType };
  } catch {
    return { error: "Invalid contact form submission.", status: 400 };
  }
}

function contentTypeFor(path) {
  const ext = path.split(".").pop().toLowerCase();
  return ({
    html: "text/html; charset=utf-8",
    css: "text/css; charset=utf-8",
    js: "text/javascript; charset=utf-8",
    mjs: "text/javascript; charset=utf-8",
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
    ttf: "font/ttf",
    pdf: "application/pdf"
  })[ext] || "application/octet-stream";
}

export async function handlePublishedSiteRequest(request, env) {
  if (env?.SHARED_HOSTING_ENABLED !== "true") {
    return new Response("Shared website hosting is disabled", {
      status: 404,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  }

  if (!env?.DB || !env?.SITE_ASSETS) {
    return json({ success: false, error: "Shared website hosting is not configured." }, 503);
  }

  const url = new URL(request.url);
  const hostname = normalizeHostname(url.hostname);
  if (!hostname) return json({ success: false, error: "Invalid hostname." }, 400);

  const path = normalizePath(url.pathname);
  if (!path || path.length > 1024) return json({ success: false, error: "Invalid website path." }, 400);

  if (path === "api/contact-submit" && (request.method === "POST" || request.method === "OPTIONS")) {
    const domain = await env.DB.prepare(`
      SELECT d.project_id
      FROM website_site_domains d
      INNER JOIN website_site_settings s ON s.project_id = d.project_id
      WHERE d.hostname = ?
        AND d.verification_status = 'verified'
        AND d.tls_status = 'active'
        AND s.site_status = 'published'
      LIMIT 1
    `).bind(hostname).first();
    if (!domain) return json({ success: false, error: "Website domain is not active." }, 404);

    if (request.method === "OPTIONS") return contactOptions();

    const parsed = await readContactSubmission(request);
    if (parsed.error) return json({ success: false, error: parsed.error }, parsed.status);
    const body = parsed.body;
    // The tenant identity comes from the verified hostname, never from visitor input.
    body.projectId = domain.project_id;
    const headers = new Headers(request.headers);
    headers.delete("Content-Length");
    headers.set("Content-Type", parsed.contentType);
    const trustedRequest = new Request(request.url, {
      method: "POST",
      headers,
      body: parsed.contentType === "application/x-www-form-urlencoded"
        ? new URLSearchParams(body).toString()
        : JSON.stringify(body)
    });
    return submitContact({ request: trustedRequest, env });
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "GET, HEAD", "Cache-Control": "no-store" }
    });
  }

  const domain = await env.DB.prepare(`
    SELECT d.project_id, s.current_release_id, s.site_status
    FROM website_site_domains d
    INNER JOIN website_site_settings s ON s.project_id = d.project_id
    WHERE d.hostname = ?
      AND d.verification_status = 'verified'
      AND d.tls_status = 'active'
    LIMIT 1
  `).bind(hostname).first();

  if (!domain || domain.site_status !== "published" || !domain.current_release_id) {
    return new Response("Website not found", {
      status: 404,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  }

  const release = await env.DB.prepare(`
    SELECT status
    FROM website_site_releases
    WHERE project_id = ? AND release_id = ?
    LIMIT 1
  `).bind(domain.project_id, domain.current_release_id).first();

  if (!release || release.status !== "published") {
    return new Response("Website release not found", {
      status: 404,
      headers: { "Cache-Control": "no-store" }
    });
  }

  const key = `sites/${domain.project_id}/releases/${domain.current_release_id}/${path}`;
  const object = await env.SITE_ASSETS.get(key);
  if (!object) {
    return new Response("Page not found", {
      status: 404,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
    });
  }

  const etag = object.httpEtag || object.etag;
  if (etag && request.headers.get("If-None-Match") === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag } });
  }

  const isHtml = path.endsWith(".html");
  const headers = new Headers({
    "Content-Type": object.httpMetadata?.contentType || contentTypeFor(path),
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    // Public URLs stay stable across releases, so never mark assets immutable:
    // a newly published release can replace the bytes at the same path.
    "Cache-Control": isHtml
      ? "public, max-age=0, s-maxage=60"
      : "public, max-age=300, s-maxage=300"
  });
  if (etag) headers.set("ETag", etag);
  if (object.httpMetadata?.contentDisposition) {
    headers.set("Content-Disposition", object.httpMetadata.contentDisposition);
  }

  return new Response(request.method === "HEAD" ? null : object.body, {
    status: 200,
    headers
  });
}

export default {
  async fetch(request, env) {
    try {
      return await handlePublishedSiteRequest(request, env);
    } catch (error) {
      console.error("PUBLISHED_SITE_REQUEST_ERROR:", error?.message || "Unknown error");
      return json({ success: false, error: "Published website is temporarily unavailable." }, 503);
    }
  }
};


/**
 * Daily privacy-retention cleanup for contact messages and inactive shared releases.
 * Contact messages default to 90 days. Archived releases are kept for 30 days;
 * abandoned uploads and failed releases are kept for 24 hours.
 */
export async function scheduled(_controller, env) {
  if (!env?.DB) throw new Error("D1 binding is required for scheduled retention cleanup.");

  const contactCleanup = await env.DB.prepare(`
    DELETE FROM website_contact_messages
    WHERE created_at < strftime(
      '%Y-%m-%dT%H:%M:%fZ',
      'now',
      '-' || COALESCE((
        SELECT retention_days
        FROM website_contact_retention
        WHERE project_id = website_contact_messages.project_id
      ), 90) || ' days'
    )
  `).run();

  if (!env?.SITE_ASSETS) {
    return { contactMessagesDeleted: Number(contactCleanup?.meta?.changes || 0), releasesDeleted: 0 };
  }

  const candidates = await env.DB.prepare(`
    SELECT r.project_id, r.release_id, r.status, r.manifest_json
    FROM website_site_releases r
    WHERE (
      (r.status = 'archived' AND r.archived_at IS NOT NULL AND r.archived_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-30 days'))
      OR
      (r.status IN ('failed', 'uploading') AND r.created_at < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 day'))
    )
    AND NOT EXISTS (
      SELECT 1 FROM website_site_settings s
      WHERE s.project_id = r.project_id AND s.current_release_id = r.release_id
    )
    ORDER BY CASE WHEN r.status = 'archived' THEN r.archived_at ELSE r.created_at END ASC
    LIMIT 100
  `).all();

  let releasesDeleted = 0;
  for (const release of candidates.results || []) {
    const lockedAt = new Date().toISOString();
    const staleLockBefore = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const existingLock = await env.DB.prepare(`
      SELECT locked_at FROM website_site_release_cleanup
      WHERE project_id = ? AND release_id = ?
      LIMIT 1
    `).bind(release.project_id, release.release_id).first();

    let lockAcquired = false;
    if (existingLock) {
      // A Worker may terminate after acquiring a lock. Renew stale locks so
      // interrupted R2 cleanup can resume, while rollback remains blocked.
      const renewed = await env.DB.prepare(`
        UPDATE website_site_release_cleanup
        SET locked_at = ?
        WHERE project_id = ? AND release_id = ? AND locked_at < ?
          AND EXISTS (
            SELECT 1 FROM website_site_releases r
            WHERE r.project_id = ? AND r.release_id = ? AND r.status = ?
              AND NOT EXISTS (
                SELECT 1 FROM website_site_settings s
                WHERE s.project_id = r.project_id AND s.current_release_id = r.release_id
              )
          )
      `).bind(
        lockedAt, release.project_id, release.release_id, staleLockBefore,
        release.project_id, release.release_id, release.status
      ).run();
      lockAcquired = Number(renewed?.meta?.changes || 0) === 1;
    } else {
      const lock = await env.DB.prepare(`
        INSERT OR IGNORE INTO website_site_release_cleanup (project_id, release_id, locked_at)
        SELECT ?, ?, ?
        WHERE EXISTS (
          SELECT 1 FROM website_site_releases r
          WHERE r.project_id = ? AND r.release_id = ? AND r.status = ?
            AND NOT EXISTS (
              SELECT 1 FROM website_site_settings s
              WHERE s.project_id = r.project_id AND s.current_release_id = r.release_id
            )
        )
      `).bind(
        release.project_id, release.release_id, lockedAt,
        release.project_id, release.release_id, release.status
      ).run();
      lockAcquired = Number(lock?.meta?.changes || 0) === 1;
    }
    if (!lockAcquired) continue;

    let manifestValidated = false;
    try {
      const manifest = JSON.parse(release.manifest_json);
      if (!Array.isArray(manifest) || manifest.length < 1 || manifest.length > 100 ||
          !manifest.some(file => file?.path === "index.html") ||
          manifest.some(file => typeof file?.path !== "string" ||
            !/^[A-Za-z0-9._/-]{1,200}$/.test(file.path) ||
            file.path.startsWith("/") ||
            file.path.split("/").some(part => !part || part === "." || part === ".."))) {
        throw new Error("Release manifest is invalid; cleanup was skipped.");
      }
      manifestValidated = true;

      const keys = manifest.map(file =>
        `sites/${release.project_id}/releases/${release.release_id}/${file.path}`
      );
      if (keys.length) await env.SITE_ASSETS.delete(keys);

      await env.DB.batch([
        env.DB.prepare(`
          DELETE FROM website_site_releases
          WHERE project_id = ? AND release_id = ? AND status = ?
            AND NOT EXISTS (
              SELECT 1 FROM website_site_settings
              WHERE project_id = ? AND current_release_id = ?
            )
        `).bind(
          release.project_id, release.release_id, release.status,
          release.project_id, release.release_id
        ),
        env.DB.prepare(`
          DELETE FROM website_site_release_cleanup
          WHERE project_id = ? AND release_id = ?
        `).bind(release.project_id, release.release_id)
      ]);
      releasesDeleted += 1;
    } catch (error) {
      if (!manifestValidated) {
        // No R2 object was touched, so release rollback can safely be re-enabled.
        await env.DB.prepare(`
          DELETE FROM website_site_release_cleanup
          WHERE project_id = ? AND release_id = ?
        `).bind(release.project_id, release.release_id).run();
      }
      // If R2 deletion or D1 finalization failed, keep the lock. The next daily
      // run renews it and retries idempotent object deletion before allowing rollback.
      console.error("SHARED_RELEASE_RETENTION_ERROR:", error?.message || "Unknown error");
    }
  }

  return {
    contactMessagesDeleted: Number(contactCleanup?.meta?.changes || 0),
    releasesDeleted
  };
}
