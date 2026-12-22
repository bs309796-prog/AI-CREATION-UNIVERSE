import { getPlatformUser } from "./_platform-auth.js";
import { verifyWebsitePublicOrigin, withWebsiteCors, websitePreflightResponse } from "./_website-public-origin.js";
import { previewDatabaseIsolated, previewDatabaseIsolationError } from "./_contact.js";

const MAX_BODY_BYTES = 96 * 1024;
const ID_RE = /^[A-Za-z0-9_-]{8,80}$/;
const PROJECT_RE = /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i;
const OWNER_KEY_RE = /^[A-Za-z0-9_-]{40,64}$/;

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
}

function text(value, max = 5000) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function slugify(value) {
  return text(value, 120).toLowerCase()
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);
}

function safeImage(value) {
  const candidate = text(value, 2048);
  if (!candidate) return "";
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" && url.hostname && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

function parseTags(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const tags = [];
  for (const item of value) {
    const tag = text(item, 40);
    const key = tag.toLocaleLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
    if (tags.length === 12) break;
  }
  return tags;
}

async function readBody(request) {
  const length = Number(request.headers.get("Content-Length") || 0);
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      total += part.value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(part.value);
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
  try {
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const value = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch { return null; }
}

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

async function authenticate(db, projectId, ownerKey, userId = null) {
  if (!PROJECT_RE.test(projectId)) return false;
  const row = await db.prepare(
    "SELECT owner_key_hash, owner_user_id FROM website_cloud_projects WHERE project_id = ? LIMIT 1"
  ).bind(projectId).first();
  if (!row) return false;
  if (userId && row.owner_user_id === userId) return true;
  if (!OWNER_KEY_RE.test(ownerKey) || !row.owner_key_hash) return false;
  return constantTimeEqual(row.owner_key_hash, await sha256(ownerKey));
}

function normalizePost(body, existing = {}) {
  const title = text(body.title ?? existing.title, 180);
  const slug = slugify(body.slug ?? existing.slug ?? title);
  const status = body.status ?? existing.status ?? "draft";
  const existingTags = (() => { try { return JSON.parse(existing.tags_json || "[]"); } catch { return []; } })();
  const tags = parseTags(body.tags ?? existing.tags ?? existingTags);
  const coverImageUrl = safeImage(body.coverImageUrl ?? existing.cover_image_url ?? "");
  const categoryId = text(body.categoryId ?? existing.category_id ?? "", 80) || null;
  if (!title) return { error: "A post title is required." };
  if (!slug) return { error: "A valid URL slug is required." };
  if (!["draft", "published", "archived"].includes(status)) return { error: "Invalid post status." };
  if (body.coverImageUrl && !coverImageUrl) return { error: "Cover image must use a valid HTTPS URL." };
  return {
    title, slug, status, tags,
    excerpt: text(body.excerpt ?? existing.excerpt, 500),
    content: text(body.contentMarkdown ?? existing.content_markdown, 50000),
    author: text(body.authorName ?? existing.author_name, 100),
    coverImageUrl,
    categoryId,
    seoTitle: text(body.seoTitle ?? existing.seo_title, 180),
    seoDescription: text(body.seoDescription ?? existing.seo_description, 320)
  };
}

function mapPost(row) {
  let tags = [];
  try { tags = JSON.parse(row.tags_json || "[]"); } catch {}
  return {
    id: row.id, projectId: row.project_id, categoryId: row.category_id,
    slug: row.slug, title: row.title, excerpt: row.excerpt,
    contentMarkdown: row.content_markdown, authorName: row.author_name,
    coverImageUrl: safeImage(row.cover_image_url), tags,
    status: row.status, seoTitle: row.seo_title,
    seoDescription: row.seo_description, categoryName: row.category_name || "", publishedAt: row.published_at,
    createdAt: row.created_at, updatedAt: row.updated_at
  };
}

export async function onRequestGet({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return json(previewDatabaseIsolationError(), 503);
  if (!env?.DB) return json({ success: false, error: "Blog storage is not configured." }, 503);
  const url = new URL(request.url);
  const projectId = url.searchParams.get("projectId") || "";
  if (!PROJECT_RE.test(projectId)) return json({ success: false, error: "A valid projectId is required." }, 400);
  const access = await verifyWebsitePublicOrigin(request, env, projectId);
  if (!access.allowed) return json({ success: false, error: "This origin is not verified for this website." }, 403);
  const send = (data, status = 200) => withWebsiteCors(json(data, status), access.origin);
  const slug = text(url.searchParams.get("slug") || "", 110);
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit") || 12)));
  const search = text(url.searchParams.get("q") || "", 100);
  const categoryId = text(url.searchParams.get("categoryId") || "", 80);
  if (categoryId && !ID_RE.test(categoryId)) return send({ success: false, error: "Invalid blog category filter." }, 400);
  const cursorRaw = text(url.searchParams.get("cursor") || "", 220);
  let cursor = null;
  if (cursorRaw) {
    const split = cursorRaw.indexOf("~");
    const publishedAt = split > 0 ? cursorRaw.slice(0, split) : "";
    const id = split > 0 ? cursorRaw.slice(split + 1) : "";
    if (!/^\d{4}-\d{2}-\d{2}T/.test(publishedAt) || !ID_RE.test(id)) {
      return send({ success: false, error: "Invalid blog pagination cursor." }, 400);
    }
    cursor = { publishedAt, id };
  }
  try {
    if (slug) {
      const row = await env.DB.prepare(
        "SELECT p.*, c.name AS category_name FROM website_blog_posts p LEFT JOIN website_blog_categories c ON c.id = p.category_id AND c.project_id = p.project_id WHERE p.project_id = ? AND p.slug = ? AND p.status = 'published' LIMIT 1"
      ).bind(projectId, slug).first();
      if (!row) return send({ success: false, error: "Published article not found." }, 404);
      return send({ success: true, post: mapPost(row) });
    }
    let sql = "SELECT p.*, c.name AS category_name FROM website_blog_posts p LEFT JOIN website_blog_categories c ON c.id = p.category_id AND c.project_id = p.project_id WHERE p.project_id = ? AND p.status = 'published'";
    const values = [projectId];
    if (categoryId) {
      sql += " AND p.category_id = ?";
      values.push(categoryId);
    }
    if (search) {
      sql += " AND (instr(lower(p.title), lower(?)) > 0 OR instr(lower(p.excerpt), lower(?)) > 0 OR instr(lower(p.tags_json), lower(?)) > 0)";
      values.push(search, search, search);
    }
    if (cursor) {
      sql += " AND (p.published_at < ? OR (p.published_at = ? AND p.id < ?))";
      values.push(cursor.publishedAt, cursor.publishedAt, cursor.id);
    }
    sql += " ORDER BY p.published_at DESC, p.id DESC LIMIT ?";
    values.push(limit + 1);
    const result = await env.DB.prepare(sql).bind(...values).all();
    const rows = result.results || [];
    const hasMore = rows.length > limit;
    const pageRows = rows.slice(0, limit);
    const last = pageRows[pageRows.length - 1];
    const nextCursor = hasMore && last?.published_at ? last.published_at + "~" + last.id : null;
    const categoryResult = await env.DB.prepare(
      "SELECT id, name, slug FROM website_blog_categories WHERE project_id = ? ORDER BY name COLLATE NOCASE ASC"
    ).bind(projectId).all();
    const categories = (categoryResult.results || []).map(category => ({
      id: category.id, name: category.name, slug: category.slug
    }));
    return send({ success: true, posts: pageRows.map(mapPost), categories, hasMore, nextCursor });
  } catch {
    return send({ success: false, error: "Blog CMS migration is not applied in this environment." }, 503);
  }
}

export async function onRequestPost({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return json(previewDatabaseIsolationError(), 503);
  if (!env?.DB) return json({ success: false, error: "Blog storage is not configured." }, 503);
  const body = await readBody(request);
  if (!body) return json({ success: false, error: "A valid JSON request under 96 KB is required." }, 400);
  const projectId = text(body.projectId, 80);
  const ownerKey = text(body.ownerKey, 80);
  const access = await verifyWebsitePublicOrigin(request, env, projectId);
  if (!access.allowed) return json({ success: false, error: "This origin is not verified for this website." }, 403);
  const send = (data, status = 200) => withWebsiteCors(json(data, status), access.origin);
  let platformUser = null;
  try { platformUser = await getPlatformUser(request, env); }
  catch (authError) { return send({ success: false, error: authError?.message || "Platform account session is invalid." }, authError?.status || 401); }
  if (!await authenticate(env.DB, projectId, ownerKey, platformUser?.id || null)) {
    return send({ success: false, error: "Website owner authentication failed." }, 401);
  }
  const action = text(body.action, 32);
  const now = new Date().toISOString();

  try {
    if (action === "list") {
      const result = await env.DB.prepare(
        "SELECT p.*, c.name AS category_name FROM website_blog_posts p LEFT JOIN website_blog_categories c ON c.id = p.category_id AND c.project_id = p.project_id WHERE p.project_id = ? ORDER BY p.updated_at DESC LIMIT 100"
      ).bind(projectId).all();
      return send({ success: true, posts: (result.results || []).map(mapPost) });
    }

    if (action === "create_category") {
      const name = text(body.name, 80);
      const slug = slugify(body.slug || name);
      if (!name || !slug) return send({ success: false, error: "Category name and valid slug are required." }, 400);
      const id = crypto.randomUUID();
      await env.DB.prepare(
        "INSERT INTO website_blog_categories (id, project_id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
      ).bind(id, projectId, name, slug, now, now).run();
      return send({ success: true, category: { id, name, slug } }, 201);
    }

    if (action === "update_category") {
      const id = text(body.id, 80);
      const name = text(body.name, 80);
      const slug = slugify(body.slug || name);
      if (!ID_RE.test(id) || !name || !slug) return send({ success: false, error: "A valid category id, name and slug are required." }, 400);
      const result = await env.DB.prepare(
        "UPDATE website_blog_categories SET name = ?, slug = ?, updated_at = ? WHERE id = ? AND project_id = ?"
      ).bind(name, slug, now, id, projectId).run();
      if (!result.meta?.changes) return send({ success: false, error: "Category not found." }, 404);
      return send({ success: true, category: { id, name, slug } });
    }

    if (action === "list_categories") {
      const result = await env.DB.prepare(
        "SELECT id, name, slug, created_at, updated_at FROM website_blog_categories WHERE project_id = ? ORDER BY name LIMIT 100"
      ).bind(projectId).all();
      return send({ success: true, categories: result.results || [] });
    }

    if (action === "create_post") {
      const post = normalizePost(body);
      if (post.error) return send({ success: false, error: post.error }, 400);
      if (post.categoryId) {
        const category = await env.DB.prepare(
          "SELECT id FROM website_blog_categories WHERE id = ? AND project_id = ?"
        ).bind(post.categoryId, projectId).first();
        if (!category) return send({ success: false, error: "The selected category does not belong to this website." }, 400);
      }
      const id = crypto.randomUUID();
      const publishedAt = post.status === "published" ? now : null;
      await env.DB.prepare(
        "INSERT INTO website_blog_posts (id, project_id, category_id, slug, title, excerpt, content_markdown, author_name, cover_image_url, tags_json, status, seo_title, seo_description, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(id, projectId, post.categoryId, post.slug, post.title, post.excerpt, post.content, post.author, post.coverImageUrl, JSON.stringify(post.tags), post.status, post.seoTitle, post.seoDescription, publishedAt, now, now).run();
      return send({ success: true, post: { id, ...post, projectId, publishedAt, createdAt: now, updatedAt: now } }, 201);
    }

    if (action === "update_post") {
      const id = text(body.id, 80);
      if (!ID_RE.test(id)) return send({ success: false, error: "A valid post id is required." }, 400);
      const existing = await env.DB.prepare(
        "SELECT * FROM website_blog_posts WHERE id = ? AND project_id = ? LIMIT 1"
      ).bind(id, projectId).first();
      if (!existing) return send({ success: false, error: "Article not found." }, 404);
      const post = normalizePost(body, existing);
      if (post.error) return send({ success: false, error: post.error }, 400);
      if (post.categoryId) {
        const category = await env.DB.prepare(
          "SELECT id FROM website_blog_categories WHERE id = ? AND project_id = ?"
        ).bind(post.categoryId, projectId).first();
        if (!category) return send({ success: false, error: "The selected category does not belong to this website." }, 400);
      }
      const publishedAt = post.status === "published" ? (existing.published_at || now) : null;
      await env.DB.prepare(
        "UPDATE website_blog_posts SET category_id = ?, slug = ?, title = ?, excerpt = ?, content_markdown = ?, author_name = ?, cover_image_url = ?, tags_json = ?, status = ?, seo_title = ?, seo_description = ?, published_at = ?, updated_at = ? WHERE id = ? AND project_id = ?"
      ).bind(post.categoryId, post.slug, post.title, post.excerpt, post.content, post.author, post.coverImageUrl, JSON.stringify(post.tags), post.status, post.seoTitle, post.seoDescription, publishedAt, now, id, projectId).run();
      return send({ success: true, post: { id, ...post, projectId, publishedAt, createdAt: existing.created_at, updatedAt: now } });
    }

    if (action === "delete_post") {
      const id = text(body.id, 80);
      if (!ID_RE.test(id)) return send({ success: false, error: "A valid post id is required." }, 400);
      const result = await env.DB.prepare(
        "DELETE FROM website_blog_posts WHERE id = ? AND project_id = ?"
      ).bind(id, projectId).run();
      if (!result.meta?.changes) return send({ success: false, error: "Article not found." }, 404);
      return send({ success: true, deleted: true });
    }

    if (action === "delete_category") {
      const id = text(body.id, 80);
      if (!ID_RE.test(id)) return send({ success: false, error: "A valid category id is required." }, 400);
      const result = await env.DB.prepare(
        "DELETE FROM website_blog_categories WHERE id = ? AND project_id = ?"
      ).bind(id, projectId).run();
      if (!result.meta?.changes) return send({ success: false, error: "Category not found." }, 404);
      return send({ success: true, deleted: true });
    }

    return send({ success: false, error: "Unsupported Blog CMS action." }, 400);
  } catch (error) {
    if (String(error?.message || "").includes("UNIQUE")) {
      return send({ success: false, error: "That article or category URL/name is already in use." }, 409);
    }
    return send({ success: false, error: "Blog CMS request could not be completed." }, 500);
  }
}

export async function onRequestOptions({ request, env }) {
  if (!previewDatabaseIsolated(request, env)) return json(previewDatabaseIsolationError(), 503);
  const projectId = new URL(request.url).searchParams.get("projectId") || "";
  return websitePreflightResponse(await verifyWebsitePublicOrigin(request, env, projectId));
}
