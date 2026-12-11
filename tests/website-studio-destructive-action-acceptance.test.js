import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sourcePromise = readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

function block(source, start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  assert.ok(from >= 0, `missing handler: ${start}`);
  assert.ok(to > from, `missing handler boundary after: ${start}`);
  return source.slice(from, to);
}

test("high-impact Website Studio deletion actions require explicit confirmation", async () => {
  const source = await sourcePromise;
  const cases = [
    ["const deletePage =", "const saveActiveSectionAsReusable"],
    ["const removeSection =", "const duplicateSection"],
    ["const deleteCloudProject =", "const duplicateCloudProject"],
    ["const deleteSavedProject =", "const loadVersionHistory"],
    ["const deleteSelectedMediaAsset =", "const blogCMSRequest"],
    ["const deleteBlogCategory =", "const storeRequest"],
    ["const deleteBlogPost =", "const updatePage"],
    ["const deleteStoreCategory =", "const saveStoreProduct"],
    ["const archiveStoreProduct =", "const downloadStoreOrdersCsv"]
  ];
  for (const [start, end] of cases) {
    const handler = block(source, start, end);
    assert.match(handler, /window\.confirm\(/, `${start} must ask for confirmation`);
    assert.match(handler, /\) return;/, `${start} must stop when the action is cancelled`);
  }
});

test("cloud project deletion explains what happens to published sites and local backups", async () => {
  const source = await sourcePromise;
  const handler = block(source, "const deleteCloudProject =", "const duplicateCloudProject");
  assert.match(handler, /saved versions/);
  assert.match(handler, /Owner Inbox messages/);
  assert.match(handler, /Local copies and private backups will remain/);
  assert.match(handler, /shared-hosted public website/);
  assert.match(handler, /contact inbox will be removed/);
  assert.ok(handler.indexOf("window.confirm(") < handler.indexOf('cloudProjectAction("delete")'));
});

test("media and category deletion explain linked content impact", async () => {
  const source = await sourcePromise;
  const media = block(source, "const deleteSelectedMediaAsset =", "const blogCMSRequest");
  const blog = block(source, "const deleteBlogCategory =", "const storeRequest");
  const store = block(source, "const deleteStoreCategory =", "const saveStoreProduct");
  assert.match(media, /all managed page references/);
  assert.match(blog, /Articles will remain published but become uncategorized/);
  assert.match(store, /Products in it will remain in the store but become uncategorized/);
});

test("store product removal is a reversible archive, not destructive order-history deletion", async () => {
  const source = await sourcePromise;
  const handler = block(source, "const archiveStoreProduct =", "const downloadStoreOrdersCsv");
  assert.match(handler, /Archive this product/);
  assert.match(handler, /remain in existing order records/);
  assert.match(handler, /storeRequest\("archive_product"/);
});

test("template replacement requires confirmation before replacing current project content", async () => {
  const source = await sourcePromise;
  const handler = block(source, "const applyTemplate =", "const activePage =");
  assert.match(handler, /Apply this template/);
  assert.ok(handler.indexOf("window.confirm(") < handler.indexOf("replaceWebsiteAndResetHistory("));
});

test("Owner Inbox permanent message deletion requires confirmation before its API request", async () => {
  const source = await sourcePromise;
  const handler = block(source, "const deleteOwnerInboxMessage =", "const exportOwnerInboxCSV");
  assert.match(handler, /Delete this contact message permanently/);
  assert.ok(handler.indexOf("window.confirm(") < handler.indexOf('fetch("/api/contact-inbox/messages"'));
});

test("custom domain removal and primary-domain promotion require explicit confirmation", async () => {
  const source = await sourcePromise;
  const shared = block(source, "const manageSharedDomain =", "const addCustomDomain =");
  const pages = block(source, "const refreshCustomDomain =", "const saveCloudProject =");
  assert.match(shared, /action === "remove" && !window.confirm/);
  assert.match(shared, /action === "primary" && !window.confirm/);
  assert.ok(shared.indexOf("window.confirm(") < shared.indexOf('fetch("/api/shared-domain"'));
  assert.match(pages, /action === "remove" && !window.confirm/);
  assert.ok(pages.indexOf("window.confirm(") < pages.indexOf('fetch("/api/custom-domain"'));
});

test("manual Cash on Delivery payment marking requires confirmation", async () => {
  const source = await sourcePromise;
  const handler = block(source, "const markStoreOrderPaid =", "const editBlogPost =");
  assert.match(handler, /payment has actually been collected/);
  assert.ok(handler.indexOf("window.confirm(") < handler.indexOf('storeRequest("mark_order_paid"'));
});

test("page deletion confirmation explains irreversible section loss and backup recovery", async () => {
  const source = await sourcePromise;
  const handler = block(source, "const deletePage =", "const saveActiveSectionAsReusable");
  assert.match(handler, /all of its sections/);
  assert.match(handler, /cannot be undone/);
  assert.match(handler, /Save a project backup first/);
});


test("deleting a page restores keyboard focus to the Pages Manager heading", async () => {
  const source = await sourcePromise;
  const handler = block(source, "const deletePage =", "const saveActiveSectionAsReusable");
  assert.ok(handler.indexOf('pendingManagerFocusRef.current = "ws-pages-manager-heading"') < handler.indexOf("updateWebsite({ pages })"));
  assert.match(source, /<h3 id="ws-pages-manager-heading" tabIndex=\{-1\}>Pages Manager<\/h3>/);
  assert.match(source, /document\.getElementById\(targetId\)\?\.focus\(\)/);
});

test("deleting a section restores keyboard focus to the Section Manager heading", async () => {
  const source = await sourcePromise;
  const handler = block(source, "const removeSection =", "const duplicateSection");
  assert.ok(handler.indexOf('pendingManagerFocusRef.current = "ws-section-manager-heading"') < handler.indexOf("updatePage(activePage.id"));
  assert.match(source, /<h3 id="ws-section-manager-heading" tabIndex=\{-1\}>Section Manager<\/h3>/);
  assert.match(source, /useEffect\(\(\) => \{\s*const targetId = pendingManagerFocusRef\.current;/);
});
