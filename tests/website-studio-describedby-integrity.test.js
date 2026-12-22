import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Website Studio aria-describedby references resolve to exactly one element ID", () => {
  const ids = [...source.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]);
  const describedByValues = [...source.matchAll(/aria-describedby=["']([^"']+)["']/g)]
    .map((match) => match[1]);

  assert.ok(describedByValues.length > 0, "expected described controls to expose help text");

  for (const value of describedByValues) {
    for (const id of value.trim().split(/\s+/).filter(Boolean)) {
      assert.equal(ids.filter((candidate) => candidate === id).length, 1,
        `aria-describedby target "${id}" must exist exactly once`);
    }
  }
});

test("Website Studio reorder and code-editor help targets remain present", () => {
  const ids = [...source.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]);
  for (const id of ["ws-page-reorder-help", "ws-section-reorder-help", "ws-code-editor-help"]) {
    assert.equal(ids.filter((candidate) => candidate === id).length, 1,
      `expected exactly one "${id}" help target`);
  }
});

test("Website Studio static element IDs are unique", () => {
  const ids = [...source.matchAll(/\bid=["']([^"'{}]+)["']/g)].map((match) => match[1]);
  const seen = new Set();
  const duplicates = [];
  for (const id of ids) {
    if (seen.has(id)) duplicates.push(id);
    seen.add(id);
  }
  assert.deepEqual(duplicates, [], "duplicate static IDs can break labels and focus references");
});

test("Website Studio aria-labelledby references resolve to existing unique IDs", () => {
  const ids = [...source.matchAll(/\bid=["']([^"'{}]+)["']/g)].map((match) => match[1]);
  const labelledByValues = [...source.matchAll(/aria-labelledby=["']([^"']+)["']/g)]
    .map((match) => match[1]);
  assert.ok(labelledByValues.length > 0, "expected labelled dialogs or panels to use aria-labelledby");
  for (const value of labelledByValues) {
    for (const id of value.trim().split(/\s+/).filter(Boolean)) {
      assert.equal(ids.filter((candidate) => candidate === id).length, 1,
        `aria-labelledby target "${id}" must exist exactly once`);
    }
  }
});


test("Website Studio page deletion schedules focus back to Pages Manager heading", () => {
  assert.match(source, /pendingManagerFocusRef\.current\s*=\s*["']ws-pages-manager-heading["']/);
  assert.match(source, /const deletePage\s*=\s*\(pageId\)\s*=>\s*\{[\s\S]*?pendingManagerFocusRef\.current\s*=\s*["']ws-pages-manager-heading["'][\s\S]*?updateWebsite\(\{\s*pages\s*\}\)/);
  assert.match(source, /id=["']ws-pages-manager-heading["']\s+tabIndex=\{-1\}/);
});

test("Website Studio section deletion schedules focus back to Section Manager heading", () => {
  assert.match(source, /const removeSection\s*=\s*\(sectionId\)\s*=>\s*\{[\s\S]*?pendingManagerFocusRef\.current\s*=\s*["']ws-section-manager-heading["'][\s\S]*?updatePage\(/);
  assert.match(source, /id=["']ws-section-manager-heading["']\s+tabIndex=\{-1\}/);
});

test("Owner Key dialog retains labelled modal focus containment and restoration", () => {
  assert.match(source, /role=["']dialog["'][^>]*aria-modal=["']true["'][^>]*aria-labelledby=["']owner-key-reentry-title["']/);
  assert.match(source, /const focusableSelector\s*=\s*["'][^"']*button:not\(\[disabled\]\)[^"']*input:not\(\[disabled\]\)[^"']*/);
  assert.match(source, /event\.shiftKey[\s\S]*?last\.focus\(\)[\s\S]*?first\.focus\(\)/);
  assert.match(source, /returnTarget\?\.isConnected[\s\S]*?returnTarget\.focus\(\{\s*preventScroll:\s*true\s*\}\)/);
});


test("Website Studio explicit label htmlFor targets resolve to exactly one static ID", () => {
  const ids = [...source.matchAll(/\bid=["']([^"'{}]+)["']/g)].map((match) => match[1]);
  const labelTargets = [...source.matchAll(/<label\b[^>]*\bhtmlFor=["']([^"']+)["']/g)]
    .map((match) => match[1]);
  assert.ok(labelTargets.length > 0, "expected explicit form labels");
  for (const target of labelTargets) {
    assert.equal(ids.filter((id) => id === target).length, 1,
      `label htmlFor target "${target}" must exist exactly once`);
  }
});

test("Website Studio aria-controls references resolve to exactly one static ID", () => {
  const ids = [...source.matchAll(/\bid=["']([^"'{}]+)["']/g)].map((match) => match[1]);
  const controls = [...source.matchAll(/aria-controls=["']([^"']+)["']/g)]
    .map((match) => match[1]);
  for (const value of controls) {
    for (const target of value.trim().split(/\s+/).filter(Boolean)) {
      assert.equal(ids.filter((id) => id === target).length, 1,
        `aria-controls target "${target}" must exist exactly once`);
    }
  }
});


test("Website Studio Blog CMS and Store Manager labels are explicitly associated with their controls", () => {
  const requiredPairs = [
    ["ws-store-name", "Store name"],
    ["ws-store-currency", "Store currency"],
    ["ws-store-shipping-fee", "Shipping fee"],
    ["ws-store-tax-label", "Tax label"],
    ["ws-store-tax-rate", "Tax rate (%)"],
    ["ws-blog-category-name", "Edit Blog category"],
    ["ws-blog-title", "Article title"],
    ["ws-blog-slug", "URL slug"],
    ["ws-blog-author", "Author"],
    ["ws-blog-category", "Category"],
    ["ws-blog-status", "Status"],
    ["ws-blog-excerpt", "Short excerpt"],
    ["ws-blog-cover-url", "Article cover image"],
    ["ws-blog-tags", "Tags (comma separated)"],
    ["ws-blog-content", "Article content (Markdown)"],
    ["ws-blog-image-url", "Image HTTPS URL"],
    ["ws-blog-image-alt", "Image alt text"],
    ["ws-blog-seo-title", "SEO title"],
    ["ws-blog-seo-description", "SEO description"],
    ["ws-store-category-name", "Edit product category"],
    ["ws-store-product-name", "Product name"],
    ["ws-store-product-slug", "URL slug"],
    ["ws-store-product-sku", "SKU (optional)"],
    ["ws-store-product-currency", "Product currency"],
    ["ws-store-product-price", "Price"],
    ["ws-store-product-compare-price", "Compare-at price"],
    ["ws-store-product-inventory", "Inventory quantity"],
    ["ws-store-product-category", "Category"],
    ["ws-store-product-image", "Product image"],
    ["ws-store-product-description", "Product description"]
  ];
  for (const [id] of requiredPairs) {
    assert.ok(source.includes('htmlFor="' + id + '"'),
      `expected a label associated with "${id}"`);
    assert.ok(source.includes('id="' + id + '"'),
      `expected a form control with ID "${id}"`);
  }});


test("each Store Manager order status selector has an order-specific accessible name", () => {
  assert.match(source, /aria-label=\{\`Update status for order \$\{order\.orderNumber\}\`\}/);
});


test("Website Studio literal static IDs are unique", () => {
  const ids = [...source.matchAll(/\bid=["']([^"'{}]+)["']/g)].map((match) => match[1]);
  assert.ok(ids.length > 0, "expected static IDs for editor controls and landmarks");
  assert.equal(new Set(ids).size, ids.length, "static HTML IDs must be unique");
});

test("Website Studio ARIA ID references resolve to exactly one static target", () => {
  const ids = [...source.matchAll(/\bid=["']([^"'{}]+)["']/g)].map((match) => match[1]);
  const attributes = ["aria-labelledby", "aria-describedby", "aria-controls", "aria-details", "aria-errormessage", "aria-activedescendant"];
  for (const attribute of attributes) {
    const refs = [...source.matchAll(new RegExp(`${attribute}=["']([^"']+)["']`, "g"))]
      .map((match) => match[1]);
    for (const value of refs) {
      for (const target of value.trim().split(/\s+/).filter(Boolean)) {
        assert.equal(ids.filter((id) => id === target).length, 1,
          `${attribute} target "${target}" must resolve exactly once`);
      }
    }
  }
});


test("selectable Preview sections support keyboard activation without hijacking nested controls", () => {
  assert.match(source, /<section[^>]*tabIndex=\{0\}[^>]*aria-label=\{\`Select \$\{section\.title \|\| section\.type\} section in Preview\`\}/);
  assert.match(source, /onKeyDown=\{event => \{[\s\S]*?event\.target !== event\.currentTarget[\s\S]*?event\.key === "Enter" \|\| event\.key === " "[\s\S]*?setActiveSectionId\(section\.id\)/);
});


test("hidden import and media file pickers restore focus to their invoking buttons on selection and cancel", () => {
  const pickerPairs = [
    ["importRef", "importProjectButtonRef", "importProject"],
    ["existingHtmlImportRef", "importHtmlButtonRef", "importExistingHTML"],
    ["existingZipImportRef", "importZipButtonRef", "importExistingWebsiteZip"],
    ["existingFolderImportRef", "importFolderButtonRef", "importExistingWebsiteFolder"],
    ["mediaAssetRef", "uploadMediaButtonRef", "uploadMediaLibraryAsset"]
  ];
  for (const [inputRef, buttonRef, handler] of pickerPairs) {
    const inputStart = source.indexOf(`ref={${inputRef}}`);
    assert.notEqual(inputStart, -1, `missing hidden picker ${inputRef}`);
    const inputTagStart = source.lastIndexOf("<input", inputStart);
    const inputTagEnd = source.indexOf("/>", inputStart);
    assert.notEqual(inputTagEnd, -1, `picker ${inputRef} tag must be complete`);
    const inputTag = source.slice(inputTagStart, inputTagEnd + 2);
    assert.match(inputTag, new RegExp(`onChange={[\\s\\S]*?${handler}\\(event\\)[\\s\\S]*?${buttonRef}\\.current\\?\\.focus\\(\\{ preventScroll: true \\}\\);?\\s*\\}`));
    assert.match(inputTag, new RegExp(`onCancel={[\\s\\S]*?${buttonRef}\\.current\\?\\.focus\\(\\{ preventScroll: true \\}\\);?\\s*\\}`));
  }
});


test("Owner Key dialog traps document-level Tab navigation and redirects outside focus", () => {
  assert.match(source, /document\.addEventListener\("keydown", handleDialogKeyDown, true\)/);
  assert.match(source, /document\.removeEventListener\("keydown", handleDialogKeyDown, true\)/);
  assert.match(source, /document\.addEventListener\("focusin", handleDialogFocusIn, true\)/);
  assert.match(source, /document\.removeEventListener\("focusin", handleDialogFocusIn, true\)/);
  assert.match(source, /if \(dialog && !dialog\.contains\(event\.target\)\)\s*\{\s*ownerKeyInputRef\.current\?\.focus\(\);/);
});
