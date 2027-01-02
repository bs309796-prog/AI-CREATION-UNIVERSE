const encoder = new TextEncoder();

export function previewDatabaseIsolated(request, env) {
  let hostname = "";
  try { hostname = new URL(request.url).hostname.toLowerCase(); } catch { return false; }
  // The production Pages hostname is the only known shared-D1 Pages origin.
  // Hash and branch Preview hosts must opt in only after a separate Preview D1
  // binding has been provisioned and verified by the operator.
  if (hostname === "ai-creation-universe.pages.dev") return true;
  const isPagesPreview = hostname.endsWith(".ai-creation-universe.pages.dev");
  // Reject lookalike hostnames that merely contain the Pages suffix but are
  // actually controlled by another domain (for example, *.pages.dev.attacker.tld).
  if (hostname.includes("ai-creation-universe.pages.dev") && !isPagesPreview) return false;
  if (
    isPagesPreview ||
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]" ||
    hostname === "::1"
  ) {
    return env?.PREVIEW_DB_ISOLATED === "true";
  }
  return true;
}

export function accountPreviewOnly(request, env) {
  let url;
  try { url = new URL(request.url); } catch { return false; }
  const hostname = url.hostname.toLowerCase();
  const local = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]" || hostname === "::1";
  const branchPreview = hostname.endsWith(".ai-creation-universe.pages.dev") && hostname !== "ai-creation-universe.pages.dev";
  if (!local && !branchPreview) return false;
  if (!local && url.protocol !== "https:") return false;
  return env?.PREVIEW_DB_ISOLATED === "true";
}

export function previewDatabaseIsolationError() {
  return {
    success: false,
    error: "Preview writes are disabled until an isolated Preview D1 database is configured."
  };
}

export function contactJson(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers });
}

export function contactCorsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    "Cache-Control": "no-store"
  };
}

export function contactOptionsResponse() {
  return new Response(null, { status: 204, headers: contactCorsHeaders() });
}

export async function readContactBody(request, maxBytes = 16 * 1024) {
  const declaredLength = Number(request.headers.get("Content-Length") || 0);
  if (declaredLength > maxBytes) {
    throw new Error("REQUEST_TOO_LARGE");
  }

  if (!request.body) return {};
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
  let raw;
  try {
    raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("INVALID_JSON");
  }

  const contentType = request.headers.get("Content-Type") || "";
  if (contentType.includes("application/x-www-form-urlencoded")) {
    return Object.fromEntries(new URLSearchParams(raw).entries());
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("INVALID_JSON");
  }
}

export function validProjectId(value) {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function constantTimeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) {
    difference |= (left.charCodeAt(i) || 0) ^ (right.charCodeAt(i) || 0);
  }
  return difference === 0;
}

export async function authenticateContactOwner(db, projectId, ownerKey) {
  if (!validProjectId(projectId) ||
      typeof ownerKey !== "string" ||
      !/^[A-Za-z0-9_-]{40,64}$/.test(ownerKey)) {
    return null;
  }

  const owner = await db.prepare(`
    SELECT project_id, site_name, owner_key_hash
    FROM website_contact_owners
    WHERE project_id = ?
    LIMIT 1
  `).bind(projectId).first();

  if (!owner) return null;
  const suppliedHash = await sha256Hex(ownerKey);
  return constantTimeEqual(owner.owner_key_hash, suppliedHash) ? owner : null;
}

export function getBearerToken(request) {
  const value = request.headers.get("Authorization") || "";
  const match = value.match(/^Bearer ([A-Za-z0-9_-]{40,64})$/);
  return match ? match[1] : "";
}
