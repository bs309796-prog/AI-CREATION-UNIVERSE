import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet, onRequestPost } from "../functions/api/website-blog.js";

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
            if (query.includes("SELECT * FROM website_blog_posts WHERE project_id") && query.includes("slug =")) return posts.find(x => x.project_id === values[0] && x.slug === values[1] && x.status === "published") || null;
            return null;
          },
          async all() {
            if (query.includes("website_blog_posts")) return { results: posts.filter(x => x.project_id === values[0] && (query.includes("status = 'published'") ? x.status === "published" : true)) };
            if (query.includes("website_blog_categories")) return { results: categories.filter(x => x.project_id === values[0]) };
            return { results: [] };
          },
          async run() {
            if (query.startsWith("INSERT INTO website_blog_categories")) {
              const [id, project_id, name, slug, created_at, updated_at] = values;
              categories.push({ id, project_id, name, slug, created_at, updated_at });
              return { meta: { changes: 1 } };
            }
            if (query.startsWith("INSERT INTO website_blog_posts")) {
              const [id, project_id, category_id, slug, title, excerpt, content_markdown, author_name, cover_image_url, tags_json, status, seo_title, seo_description, published_at, created_at, updated_at] = values;
              posts.push({ id, project_id, category_id, slug, title, excerpt, content_markdown, author_name, cover_image_url, tags_json, status, seo_title, seo_description, published_at, created_at, updated_at });
              return { meta: { changes: 1 } };
            }
            if (query.startsWith("UPDATE website_blog_posts")) {
              const [category_id, slug, title, excerpt, content_markdown, author_name, cover_image_url, tags_json, status, seo_title, seo_description, published_at, updated_at, id, project_id] = values;
              const row = posts.find(x => x.id === id && x.project_id === project_id);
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
