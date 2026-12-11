import test from "node:test";
import assert from "node:assert/strict";
import { filterBlogPosts } from "../src/studio/blog-admin.js";

const posts = [
  { id: "1", title: "AI for Beginners", excerpt: "A practical guide", authorName: "Mira", slug: "ai-guide", status: "published", tags: ["AI", "Learning"] },
  { id: "2", title: "Store Launch Checklist", excerpt: "Prepare your shop", authorName: "Dev", slug: "store-checklist", status: "draft", tags: ["commerce"] },
  { id: "3", title: "Design Notes", excerpt: "Visual systems", authorName: "Mira", slug: "design-notes", status: "archived", tags: ["design"] }
];

test("Blog admin filter searches title, excerpt, author, slug and tags case-insensitively", () => {
  assert.deepEqual(filterBlogPosts(posts, "BEGINNERS").map(post => post.id), ["1"]);
  assert.deepEqual(filterBlogPosts(posts, "mira").map(post => post.id), ["1", "3"]);
  assert.deepEqual(filterBlogPosts(posts, "commerce").map(post => post.id), ["2"]);
  assert.deepEqual(filterBlogPosts(posts, "store-checklist").map(post => post.id), ["2"]);
});

test("Blog admin status filter is independent from search and supports all statuses", () => {
  assert.deepEqual(filterBlogPosts(posts, "", "draft").map(post => post.id), ["2"]);
  assert.deepEqual(filterBlogPosts(posts, "mira", "published").map(post => post.id), ["1"]);
  assert.deepEqual(filterBlogPosts(posts, "", "all").map(post => post.id), ["1", "2", "3"]);
});

test("Blog admin filter safely handles missing or malformed inputs", () => {
  assert.deepEqual(filterBlogPosts(null), []);
  assert.deepEqual(filterBlogPosts([null, "bad", { title: "Valid" }], ""), [{ title: "Valid" }]);
  assert.deepEqual(filterBlogPosts(posts, "no-match"), []);
});
