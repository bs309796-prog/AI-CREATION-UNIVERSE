import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet, onRequestPost, onRequestOptions } from "../functions/api/website-blog.js";

const PROJECT = "123e4567-e89b-42d3-a456-426614174000";
const OWNER = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk";

async function hash(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}

function fakeDb(ownerHash) {
  const posts = [];
  const categories = [];
  return {
    posts, categories,
    prepare(sql) {
      const query = sql.replace(/\s+/g, " ").trim();
      return { bind(...values) {
        return {
          async first() {
            if (query.includes("SELECT owner_key_hash")) return { owner_key_hash: ownerHash };
            if (query.includes("SELECT * FROM website_blog_posts WHERE id")) return posts.find(x => x.id === values[0] && x.project_id === values[1]) || null;
            if (query.includes("SELECT id FROM website_blog_categories")) return categories.find(x => x.id === values[0] && x.project_id === values[1]) || null;
            if (query.includes("FROM website_blog_posts p") && query.includes("slug =")) return posts.find(x => x.project_id === values[0] && x.slug === values[1] && x.status === "published") || null;
            return null;
          },
          async all() {
            if (query.includes("website_blog_posts")) {
              let rows = posts.filter(x => x.project_id === values[0] && (query.includes("status = 'published'") ? x.status === "published" : true));
              let index = 1;
              if (query.includes("p.category_id = ?")) {
                const categoryId = values[index++];
                rows = rows.filter(x => x.category_id === categoryId);
              }
              if (query.includes("instr(lower(p.title)")) {
                const term = String(values[index++] || "").toLowerCase(); index += 2;
                rows = rows.filter(x => [x.title, x.excerpt, x.tags_json].some(value => String(value || "").toLowerCase().includes(term)));
              }
              if (query.includes("p.published_at < ?")) {
                const timestamp = values[index++]; index++;
                const id = values[index++];
                rows = rows.filter(x => x.published_at < timestamp || (x.published_at === timestamp && x.id < id));
              }
              rows.sort((a, b) => String(b.published_at || "").localeCompare(String(a.published_at || "")) || String(b.id).localeCompare(String(a.id)));
              const limit = Number(values[index]);
              return { results: Number.isFinite(limit) ? rows.slice(0, limit) : rows };
            }
            if (query.includes("website_blog_categories")) return { results: categories.filter(x => x.project_id === values[0]) };
            return { results: [] };
          },
          async run() {
            if (query.startsWith("INSERT INTO website_blog_categories")) {
              const [id, project_id, name, slug, created_at, updated_at] = values;
              if (categories.some(row => row.project_id === project_id && (row.slug === slug || row.name === name))) {
                throw new Error("UNIQUE constraint failed: website_blog_categories.project_id, slug/name");
              }
              categories.push({ id, project_id, name, slug, created_at, updated_at });
              return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_blog_categories")) {
              const [name, slug, updated_at, id, project_id] = values;
              const row = categories.find(x => x.id === id && x.project_id === project_id);
              if (categories.some(item => item.id !== id && item.project_id === project_id && (item.slug === slug || item.name === name))) {
                throw new Error("UNIQUE constraint failed: website_blog_categories.project_id, slug/name");
              }
              if (row) Object.assign(row, { name, slug, updated_at });
              return { meta: { changes: row ? 1 : 0 } };
            }
            if (query.startsWith("INSERT INTO website_blog_posts")) {
              const [id, project_id, category_id, slug, title, excerpt, content_markdown, author_name, cover_image_url, tags_json, status, seo_title, seo_description, published_at, created_at, updated_at] = values;
              if (posts.some(row => row.project_id === project_id && row.slug === slug)) {
                throw new Error("UNIQUE constraint failed: website_blog_posts.project_id, slug");
              }
              posts.push({ id, project_id, category_id, slug, title, excerpt, content_markdown, author_name, cover_image_url, tags_json, status, seo_title, seo_description, published_at, created_at, updated_at });
              return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_blog_posts")) {
              const [category_id, slug, title, excerpt, content_markdown, author_name, cover_image_url, tags_json, status, seo_title, seo_description, published_at, updated_at, id, project_id] = values;
              const row = posts.find(x => x.id === id && x.project_id === project_id);
              if (posts.some(item => item.id !== id && item.project_id === project_id && item.slug === slug)) {
                throw new Error("UNIQUE constraint failed: website_blog_posts.project_id, slug");
              }
              if (row) Object.assign(row, { category_id, slug, title, excerpt, content_markdown, author_name, cover_image_url, tags_json, status, seo_title, seo_description, published_at, updated_at });
              return { meta: { changes: row ? 1 : 0 } };
            }
            if (query.startsWith("DELETE FROM website_blog_posts")) {
              const index = posts.findIndex(x => x.id === values[0] && x.project_id === values[1]);
              if (index < 0) return { meta: { changes: 0 } };
              posts.splice(index, 1); return { meta: { changes: 1 } };
            }
            if (query.startsWith("DELETE FROM website_blog_categories")) {
              const index = categories.findIndex(x => x.id === values[0] && x.project_id === values[1]);
              if (index < 0) return { meta: { changes: 0 } };
              categories.splice(index, 1); return { meta: { changes: 1 } };
            }
            return { meta: { changes: 0 } };
          }
        };
      }};
    }
  };
}

function postRequest(body) {
  return new Request("https://preview.example/api/website-blog", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
  });
}

test("public Blog API requires a valid project id", async () => {
  const response = await onRequestGet({ request: new Request("https://site.test/api/website-blog"), env: { DB: {} } });
  assert.equal(response.status, 400);
});

test("Blog CMS rejects an incorrect Owner Key", async () => {
  const db = fakeDb(await hash("another-owner-key-that-is-long-enough-123456789"));
  const response = await onRequestPost({ request: postRequest({ projectId: PROJECT, ownerKey: OWNER, action: "list" }), env: { DB: db } });
  assert.equal(response.status, 401);
});

test("Blog CMS creates tenant-owned categories and posts, then publishes articles", async () => {
  const db = fakeDb(await hash(OWNER));
  const categoryResponse = await onRequestPost({ request: postRequest({ projectId: PROJECT, ownerKey: OWNER, action: "create_category", name: "Guides" }), env: { DB: db } });
  assert.equal(categoryResponse.status, 201);
  const category = (await categoryResponse.json()).category;
  const createResponse = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "create_post",
    title: "First Guide", excerpt: "A short intro", contentMarkdown: "# Hello",
    categoryId: category.id, tags: ["Beginner", "Web"], status: "draft"
  }), env: { DB: db } });
  assert.equal(createResponse.status, 201);
  const created = (await createResponse.json()).post;
  assert.equal(created.status, "draft");
  const publishResponse = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "update_post", id: created.id, status: "published"
  }), env: { DB: db } });
  assert.equal(publishResponse.status, 200);
  assert.ok((await publishResponse.json()).post.publishedAt);
  const publicResponse = await onRequestGet({ request: new Request("https://site.test/api/website-blog?projectId=" + PROJECT), env: { DB: db } });
  const data = await publicResponse.json();
  assert.equal(publicResponse.status, 200);
  assert.equal(data.posts.length, 1);
  assert.equal(data.posts[0].title, "First Guide");
});

test("Blog CMS does not expose drafts through the public API", async () => {
  const db = fakeDb(await hash(OWNER));
  const createResponse = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "create_post", title: "Private Draft", contentMarkdown: "not public"
  }), env: { DB: db } });
  assert.equal(createResponse.status, 201);
  const response = await onRequestGet({ request: new Request("https://site.test/api/website-blog?projectId=" + PROJECT), env: { DB: db } });
  assert.equal((await response.json()).posts.length, 0);
});


test("public Blog API supports bounded search and cursor pagination", async () => {
  const db = fakeDb(await hash(OWNER));
  for (const title of ["Guide Alpha", "Guide Beta", "News Gamma"]) {
    const response = await onRequestPost({ request: postRequest({
      projectId: PROJECT, ownerKey: OWNER, action: "create_post",
      title, excerpt: "Useful article", contentMarkdown: "Body",
      tags: title === "Guide Alpha" ? ["Beginner", "Launch"] : ["Updates"],
      status: "published"
    }), env: { DB: db } });
    assert.equal(response.status, 201);
  }
  const firstResponse = await onRequestGet({ request: new Request("https://site.test/api/website-blog?projectId=" + PROJECT + "&q=guide&limit=1"), env: { DB: db } });
  const first = await firstResponse.json();
  assert.equal(firstResponse.status, 200);
  assert.equal(first.posts.length, 1);
  assert.equal(first.hasMore, true);
  assert.ok(first.nextCursor);
  assert.match(first.posts[0].title, /Guide/i);

  const nextResponse = await onRequestGet({ request: new Request("https://site.test/api/website-blog?projectId=" + PROJECT + "&q=guide&limit=1&cursor=" + encodeURIComponent(first.nextCursor)), env: { DB: db } });
  const next = await nextResponse.json();
  assert.equal(nextResponse.status, 200);
  assert.equal(next.posts.length, 1);
  assert.notEqual(next.posts[0].id, first.posts[0].id);
  assert.equal(next.hasMore, false);

  const tagSearch = await onRequestGet({ request: new Request("https://site.test/api/website-blog?projectId=" + PROJECT + "&q=beginner"), env: { DB: db } });
  assert.deepEqual((await tagSearch.json()).posts.map(post => post.title), ["Guide Alpha"]);
  const excerptSearch = await onRequestGet({ request: new Request("https://site.test/api/website-blog?projectId=" + PROJECT + "&q=useful"), env: { DB: db } });
  assert.equal((await excerptSearch.json()).posts.length, 3);

  const emptyResponse = await onRequestGet({ request: new Request("https://site.test/api/website-blog?projectId=" + PROJECT + "&q=missing"), env: { DB: db } });
  assert.equal((await emptyResponse.json()).posts.length, 0);
});

test("public Blog API rejects malformed pagination cursors", async () => {
  const db = fakeDb(await hash(OWNER));
  const response = await onRequestGet({ request: new Request("https://site.test/api/website-blog?projectId=" + PROJECT + "&cursor=invalid"), env: { DB: db } });
  assert.equal(response.status, 400);
});


test("Blog CMS category rename and deletion remain tenant-scoped", async () => {
  const db = fakeDb(await hash(OWNER));
  const created = await onRequestPost({ request: postRequest({ projectId: PROJECT, ownerKey: OWNER, action: "create_category", name: "News" }), env: { DB: db } });
  const category = (await created.json()).category;
  const renamed = await onRequestPost({ request: postRequest({ projectId: PROJECT, ownerKey: OWNER, action: "update_category", id: category.id, name: "Announcements" }), env: { DB: db } });
  assert.equal(renamed.status, 200);
  assert.equal((await renamed.json()).category.name, "Announcements");
  const foreign = await onRequestPost({ request: postRequest({ projectId: "223e4567-e89b-42d3-a456-426614174000", ownerKey: OWNER, action: "delete_category", id: category.id }), env: { DB: db } });
  assert.equal(foreign.status, 404);
  const deleted = await onRequestPost({ request: postRequest({ projectId: PROJECT, ownerKey: OWNER, action: "delete_category", id: category.id }), env: { DB: db } });
  assert.equal(deleted.status, 200);
  assert.equal(db.categories.length, 0);
});


test("public Blog API returns categories and filters archive pages by tenant-owned category", async () => {
  const db = fakeDb(await hash(OWNER));
  const guideCategoryResponse = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "create_category", name: "Guides"
  }), env: { DB: db } });
  const newsCategoryResponse = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "create_category", name: "News"
  }), env: { DB: db } });
  const guides = (await guideCategoryResponse.json()).category;
  const news = (await newsCategoryResponse.json()).category;
  for (const [title, categoryId] of [["Guide One", guides.id], ["News One", news.id], ["Guide Two", guides.id]]) {
    const response = await onRequestPost({ request: postRequest({
      projectId: PROJECT, ownerKey: OWNER, action: "create_post",
      title, categoryId, contentMarkdown: "Body", status: "published"
    }), env: { DB: db } });
    assert.equal(response.status, 201);
  }
  const response = await onRequestGet({ request: new Request(
    "https://site.test/api/website-blog?projectId=" + PROJECT + "&categoryId=" + encodeURIComponent(guides.id)
  ), env: { DB: db } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(data.posts.map(post => post.title).sort(), ["Guide One", "Guide Two"]);
  assert.deepEqual(data.categories.map(category => category.name), ["Guides", "News"]);
  const invalid = await onRequestGet({ request: new Request(
    "https://site.test/api/website-blog?projectId=" + PROJECT + "&categoryId=bad"
  ), env: { DB: db } });
  assert.equal(invalid.status, 400);
});

test("Blog GET and OPTIONS block Preview access to shared D1 without isolated binding opt-in", async () => {
  const url = `https://website-studio-step1-editor.ai-creation-universe.pages.dev/api/website-blog?projectId=${PROJECT}`;
  const get = await onRequestGet({ request: new Request(url), env: { DB: {} } });
  assert.equal(get.status, 503);
  const options = await onRequestOptions({ request: new Request(url, { method: "OPTIONS" }), env: { DB: {} } });
  assert.equal(options.status, 503);
});


test("Blog article lifecycle creates, edits, publishes, archives, republishes and deletes safely", async () => {
  const db = fakeDb(await hash(OWNER));
  const create = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "create_post",
    title: "Lifecycle Draft", excerpt: "First excerpt", contentMarkdown: "# Draft",
    authorName: "Author One", tags: ["first"], status: "draft"
  }), env: { DB: db } });
  assert.equal(create.status, 201);
  const draft = (await create.json()).post;
  assert.equal(draft.status, "draft");
  assert.equal(draft.publishedAt, null);

  const adminList = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "list"
  }), env: { DB: db } });
  assert.equal(adminList.status, 200);
  assert.equal((await adminList.json()).posts[0].id, draft.id);

  const edit = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "update_post", id: draft.id,
    title: "Edited Lifecycle Article", excerpt: "Updated excerpt",
    contentMarkdown: "# Updated", authorName: "Author Two", tags: ["updated"]
  }), env: { DB: db } });
  assert.equal(edit.status, 200);
  const edited = (await edit.json()).post;
  assert.equal(edited.title, "Edited Lifecycle Article");
  assert.equal(edited.content, "# Updated");
  assert.equal(edited.status, "draft");

  const publish = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "update_post", id: draft.id, status: "published"
  }), env: { DB: db } });
  assert.equal(publish.status, 200);
  const publishedAt = (await publish.json()).post.publishedAt;
  assert.ok(publishedAt);
  const publicList = await onRequestGet({
    request: new Request("https://site.test/api/website-blog?projectId=" + PROJECT),
    env: { DB: db }
  });
  assert.equal((await publicList.json()).posts.length, 1);

  const archive = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "update_post", id: draft.id, status: "archived"
  }), env: { DB: db } });
  assert.equal(archive.status, 200);
  assert.equal((await archive.json()).post.publishedAt, null);
  const hidden = await onRequestGet({
    request: new Request("https://site.test/api/website-blog?projectId=" + PROJECT),
    env: { DB: db }
  });
  assert.equal((await hidden.json()).posts.length, 0);

  const republish = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "update_post", id: draft.id, status: "published"
  }), env: { DB: db } });
  assert.equal(republish.status, 200);
  assert.ok((await republish.json()).post.publishedAt);

  const remove = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "delete_post", id: draft.id
  }), env: { DB: db } });
  assert.equal(remove.status, 200);
  const gone = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "update_post", id: draft.id, title: "Missing"
  }), env: { DB: db } });
  assert.equal(gone.status, 404);
});


test("Blog tag normalization removes case-insensitive duplicates and respects the server limit", async () => {
  const db = fakeDb(await hash(OWNER));
  const response = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "create_post", title: "Tagged Article",
    tags: [" News ", "news", "Guides", "NEWS", "Updates", "Web", "Design", "AI", "Tips", "Jobs", "Career", "Studio", "Extra"]
  }), env: { DB: db } });
  assert.equal(response.status, 201);
  assert.deepEqual((await response.json()).post.tags, [
    "News", "Guides", "Updates", "Web", "Design", "AI", "Tips", "Jobs", "Career", "Studio", "Extra"
  ]);
});

test("Blog category and article slugs reject duplicates within a tenant but allow another tenant", async () => {
  const db = fakeDb(await hash(OWNER));
  const category = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "create_category", name: "Guides", slug: "guides"
  }), env: { DB: db } });
  assert.equal(category.status, 201);
  const duplicateCategorySlug = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "create_category", name: "How To", slug: "guides"
  }), env: { DB: db } });
  assert.equal(duplicateCategorySlug.status, 409);
  const duplicateCategoryName = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "create_category", name: "Guides", slug: "guides-two"
  }), env: { DB: db } });
  assert.equal(duplicateCategoryName.status, 409);

  const first = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "create_post", title: "First", slug: "shared-slug"
  }), env: { DB: db } });
  assert.equal(first.status, 201);
  const duplicatePostSlug = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "create_post", title: "Second", slug: "shared-slug"
  }), env: { DB: db } });
  assert.equal(duplicatePostSlug.status, 409);

  const otherProject = "223e4567-e89b-42d3-a456-426614174000";
  const otherTenantSameSlug = await onRequestPost({ request: postRequest({
    projectId: otherProject, ownerKey: OWNER, action: "create_post", title: "Other tenant", slug: "shared-slug"
  }), env: { DB: db } });
  assert.equal(otherTenantSameSlug.status, 201);
});

test("Blog slug updates reject collisions without changing the existing article", async () => {
  const db = fakeDb(await hash(OWNER));
  const first = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "create_post", title: "Alpha Article"
  }), env: { DB: db } });
  const second = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "create_post", title: "Beta Article"
  }), env: { DB: db } });
  const firstPost = (await first.json()).post;
  const secondPost = (await second.json()).post;
  const collision = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "update_post", id: secondPost.id, slug: firstPost.slug
  }), env: { DB: db } });
  assert.equal(collision.status, 409);
  assert.equal(db.posts.find(post => post.id === secondPost.id).slug, "beta-article");
});


test("Blog API validates HTTPS cover images and preserves SEO metadata on public detail reads", async () => {
  const db = fakeDb(await hash(OWNER));
  const invalid = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "create_post",
    title: "Unsafe Cover", coverImageUrl: "java" + "script:blocked"
  }), env: { DB: db } });
  assert.equal(invalid.status, 400);

  const created = await onRequestPost({ request: postRequest({
    projectId: PROJECT, ownerKey: OWNER, action: "create_post",
    title: "SEO Article", slug: "seo-article", status: "published",
    coverImageUrl: "https://cdn.example/cover.webp",
    seoTitle: "SEO title for article", seoDescription: "A useful SEO description."
  }), env: { DB: db } });
  assert.equal(created.status, 201);
  const detail = await onRequestGet({
    request: new Request("https://site.test/api/website-blog?projectId=" + PROJECT + "&slug=seo-article"),
    env: { DB: db }
  });
  const post = (await detail.json()).post;
  assert.equal(post.coverImageUrl, "https://cdn.example/cover.webp");
  assert.equal(post.seoTitle, "SEO title for article");
  assert.equal(post.seoDescription, "A useful SEO description.");
});

test("public Blog API suppresses unsafe legacy cover image URLs from stored rows", async () => {
  const db = fakeDb(await hash(OWNER));
  db.posts.push({
    id: "legacy-post-0001", project_id: PROJECT, category_id: null,
    slug: "legacy-cover", title: "Legacy article", excerpt: "", content_markdown: "Body",
    author_name: "", cover_image_url: "java" + "script:blocked", tags_json: "[]",
    status: "published", seo_title: "", seo_description: "",
    published_at: "2026-12-22T00:00:00.000Z", created_at: "2026-12-22T00:00:00.000Z",
    updated_at: "2026-12-22T00:00:00.000Z"
  });
  const response = await onRequestGet({
    request: new Request("https://site.test/api/website-blog?projectId=" + PROJECT + "&slug=legacy-cover"),
    env: { DB: db }
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).post.coverImageUrl, "");
});
