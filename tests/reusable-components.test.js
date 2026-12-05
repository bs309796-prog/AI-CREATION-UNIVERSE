import test from "node:test";
import assert from "node:assert/strict";
import { normalizeReusableComponents } from "../src/studio/website-normalization.js";
import { safeLinkTarget } from "../src/studio/website-links.js";
import { safeImageSource } from "../src/studio/website-images.js";
import { normalizeSectionDesign } from "../src/studio/section-design.js";
import { createUniqueSectionId, createUniquePageId } from "../src/studio/reusable-component-links.js";
import { readFile } from "node:fs/promises";

const editorSource = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

let counter=0;
const options={nextId:()=> "generated-"+(++counter),slugify:value=>String(value||"").toLowerCase().replace(/[^a-z0-9]+/g,"-"),safeLinkTarget,safeImageSource,normalizeSectionDesign};

test("Reusable components preserve supported section design and safe fields",()=>{
 const result=normalizeReusableComponents([{id:"hero-main",name:"Premium Hero",section:{id:"section-original",type:"hero",title:"Welcome",buttonUrl:"javascript:alert(1)",backgroundColor:"#112233",textColor:"#ffffff",paddingY:88,cornerRadius:18,shadow:"lifted",heroOverlayOpacity:40,heroBackgroundPosition:"center top",items:["One","Two"]}}],options);
 assert.equal(result.length,1);assert.equal(result[0].id,"hero-main");assert.equal(result[0].name,"Premium Hero");
 assert.equal(result[0].section.type,"hero");assert.equal(result[0].section.buttonUrl,"");
 assert.equal(result[0].section.paddingY,88);assert.equal(result[0].section.cornerRadius,18);assert.equal(result[0].section.items.length,2);
});
test("Reusable component library drops malformed entries and caps saved components at 30",()=>{
 const malformed=normalizeReusableComponents([null,{id:"bad",name:"Missing section"},...Array.from({length:35},(_,i)=>({id:"component-"+i,name:"Component "+i,section:{type:"about",title:"About "+i}}))],options);
 assert.equal(malformed.length,30);
 assert.equal(malformed[0].name, "Component 0");
 assert.equal(malformed.every(item => item.section), true);
 const capped=normalizeReusableComponents(Array.from({length:35},(_,i)=>({id:"valid-"+i,name:"Valid "+i,section:{type:"about",title:"About "+i}})),options);
 assert.equal(capped.length,30);
 assert.equal(capped.every(item=>item.id&&item.section),true);
});

test("Website Studio refuses to evict existing reusable components at the 30-item limit",()=>{
 const start=editorSource.indexOf("const saveActiveSectionAsReusable");
 const end=editorSource.indexOf("const insertReusableComponent",start);
 assert.ok(start>=0&&end>start,"reusable save handler must exist");
 const saveHandler=editorSource.slice(start,end);
 assert.match(saveHandler,/reusableComponents\s*\|\|\s*\[\]\)\.length\s*>=\s*30/);
 assert.match(saveHandler,/Delete one before saving another/);
 assert.doesNotMatch(saveHandler,/\.slice\(-30\)/);
});

import { normalizeWebsiteDesignTokens, resolveDesignTokenColor } from "../src/studio/design-tokens.js";

test("Design tokens migrate legacy theme values and clamp numeric tokens", () => {
 const tokens = normalizeWebsiteDesignTokens({ colors: { accent: "#123456", surface: "red" }, spacing: { section: 999 }, radius: { card: -2 }, typography: { bodySize: 8 } }, { background: "#010203", surface: "#fefefe", text: "#111111", accent: "#222222", sectionSpacing: 48, bodyFontSize: 19 });
 assert.deepEqual(tokens.colors, { background: "#010203", surface: "#fefefe", text: "#111111", accent: "#123456" });
 assert.equal(tokens.spacing.section, 100);
 assert.equal(tokens.radius.card, 0);
 assert.equal(tokens.typography.bodySize, 14);
});

test("Section design resolves semantic color tokens while explicit colors take precedence", () => {
 const tokens = normalizeWebsiteDesignTokens({ colors: { surface: "#abcdef", accent: "#123456" } }, {});
 const linked = normalizeSectionDesign({ backgroundToken: "surface", textToken: "accent" }, tokens);
 assert.equal(linked.backgroundColor, "#abcdef");
 assert.equal(linked.textColor, "#123456");
 const overridden = normalizeSectionDesign({ backgroundToken: "surface", backgroundColor: "#010203" }, tokens);
 assert.equal(overridden.backgroundColor, "#010203");
 assert.equal(resolveDesignTokenColor("surface", tokens), "#abcdef");
 assert.equal(resolveDesignTokenColor("unknown", tokens, "#ffffff"), "#ffffff");
});

test("Section design rejects unknown token names and unsafe token colors", () => {
 const tokens = normalizeWebsiteDesignTokens({ colors: { surface: "url(javascript:alert(1))" } }, {});
 const result = normalizeSectionDesign({ backgroundToken: "unknown", textToken: "surface" }, tokens);
 assert.equal(result.backgroundToken || "", "");
 assert.equal(result.textToken || "", "surface");
 assert.equal(result.backgroundColor, "");
 assert.equal(result.textColor, "#f3f4f6");
});

import { createReusableComponentPackage, parseReusableComponentPackage } from "../src/studio/reusable-component-package.js";
import { createWebsiteSchema } from "../src/studio/websiteSchema.js";
import { renderWebsiteHTML } from "../src/studio/websiteRenderer.js";

test("Reusable component packages are portable and exclude project credentials", () => {
 const source = { id: "source-id", name: "Portable Hero", section: { id: "section-id", type: "hero", title: "Welcome", backgroundToken: "surface", buttonUrl: "javascript:alert(1)" } };
 const bundle = createReusableComponentPackage(source, options);
 assert.equal(bundle.format, "acu-reusable-component");
 assert.equal(bundle.version, 1);
 assert.equal(Object.hasOwn(bundle, "projectId"), false);
 assert.equal(Object.hasOwn(bundle, "ownerKey"), false);
 assert.equal(Object.hasOwn(bundle.component.section, "ownerKey"), false);
 const imported = parseReusableComponentPackage(bundle, options);
 assert.equal(imported.name, "Portable Hero");
 assert.equal(imported.section.type, "hero");
 assert.equal(imported.section.buttonUrl, "");
 assert.equal(imported.section.backgroundToken, "surface");
 assert.equal(imported.section.linkedComponentId || "", "");
 assert.notEqual(imported.id, source.id);
});

test("Reusable component package parser rejects unsupported envelopes and strips unknown section fields", () => {
 assert.throws(() => parseReusableComponentPackage({ format: "other", version: 1 }, options), /not a supported/);
 const imported = parseReusableComponentPackage({
  format: "acu-reusable-component", version: 1,
  component: { name: "Safe", section: { type: "about", title: "Safe", customCode: "<script>alert(1)</script>", onClick: "evil()" } }
 }, options);
 assert.equal(Object.hasOwn(imported.section, "customCode"), false);
 assert.equal(Object.hasOwn(imported.section, "onClick"), false);
});

import { attachReusableComponentLink, updateWebsiteLinkedComponent, removeReusableComponentAndDetach, createUniqueReusableComponentId } from "../src/studio/reusable-component-links.js";

test("Linked reusable component edits synchronize every instance and the library source", () => {
 const website = {
  pages: [
   { id: "page-a", sections: [{ id: "instance-a", title: "Old", linkedComponentId: "symbol-1" }] },
   { id: "page-b", sections: [{ id: "instance-b", title: "Old", linkedComponentId: "symbol-1" }, { id: "copy", title: "Old" }] }
  ],
  reusableComponents: [{ id: "symbol-1", name: "Shared", section: { id: "source", title: "Old" } }]
 };
 const updated = updateWebsiteLinkedComponent(website, "page-a", "instance-a", { title: "Updated" });
 assert.equal(updated.pages[0].sections[0].title, "Updated");
 assert.equal(updated.pages[1].sections[0].title, "Updated");
 assert.equal(updated.pages[1].sections[1].title, "Old");
 assert.equal(updated.reusableComponents[0].section.title, "Updated");
 assert.equal(updated.reusableComponents[0].section.id, "source");
});

test("Linked component edits remove the undefined link key from the reusable library source", () => {
 const website = {
  pages: [{ id: "page", sections: [{ id: "instance", title: "Before", linkedComponentId: "symbol" }] }],
  reusableComponents: [{ id: "symbol", name: "Shared", section: { id: "source", title: "Before", linkedComponentId: "symbol" } }]
 };
 const updated = updateWebsiteLinkedComponent(website, "page", "instance", { title: "After" });
 assert.equal(updated.reusableComponents[0].section.title, "After");
 assert.equal(Object.hasOwn(updated.reusableComponents[0].section, "linkedComponentId"), false);
 assert.equal(updated.pages[0].sections[0].linkedComponentId, "symbol");
 assert.equal(website.reusableComponents[0].section.title, "Before");
});

test("Deleting a reusable symbol detaches linked instances but preserves their content", () => {
 const website = { pages: [{ id: "page", sections: [{ id: "instance", title: "Keep me", linkedComponentId: "symbol-1" }] }], reusableComponents: [{ id: "symbol-1", name: "Shared", section: { id: "source" } }] };
 const updated = removeReusableComponentAndDetach(website, "symbol-1");
 assert.equal(updated.reusableComponents.length, 0);
 assert.equal(updated.pages[0].sections[0].title, "Keep me");
 assert.equal(updated.pages[0].sections[0].linkedComponentId, "");
});

test("Linked component attachment rejects malformed component IDs", () => {
 assert.throws(() => attachReusableComponentLink({ id: "section" }, "../bad"), /valid section/);
});

test("Portable packages never transfer project-local linked symbol references", () => {
 const bundle = createReusableComponentPackage({
  id: "component",
  name: "Linked Source",
  section: { id: "section", type: "about", title: "Portable", linkedComponentId: "source-project-symbol" }
 }, options);
 assert.equal(bundle.component.section.linkedComponentId || "", "");
 const imported = parseReusableComponentPackage({
  ...bundle,
  component: { ...bundle.component, section: { ...bundle.component.section, linkedComponentId: "other-project-symbol" } }
 }, options);
 assert.equal(imported.section.linkedComponentId || "", "");
});

import { detachReusableComponentInstance } from "../src/studio/reusable-component-links.js";

test("Unlinking one reusable component instance leaves other instances and library source linked", () => {
 const website = {
  pages: [
   { id: "page-a", sections: [{ id: "instance-a", title: "Independent now", linkedComponentId: "symbol-1" }] },
   { id: "page-b", sections: [{ id: "instance-b", title: "Still linked", linkedComponentId: "symbol-1" }] }
  ],
  reusableComponents: [{ id: "symbol-1", name: "Shared", section: { id: "source", title: "Library source" } }]
 };
 const updated = detachReusableComponentInstance(website, "page-a", "instance-a");
 assert.equal(updated.pages[0].sections[0].linkedComponentId, "");
 assert.equal(updated.pages[1].sections[0].linkedComponentId, "symbol-1");
 assert.equal(updated.reusableComponents[0].section.title, "Library source");
 assert.equal(website.pages[0].sections[0].linkedComponentId, "symbol-1");
});

test("Unlinking a missing or already independent section is a safe no-op", () => {
 const website = { pages: [{ id: "page", sections: [{ id: "section", title: "Copy" }] }] };
 assert.equal(detachReusableComponentInstance(website, "page", "section"), website);
 assert.equal(detachReusableComponentInstance(website, "missing", "section"), website);
});


test("Linked component edits preserve instance and symbol identity while propagating design tokens", () => {
 const website = {
  pages: [
   { id: "page-a", sections: [{ id: "instance-a", title: "Old", linkedComponentId: "symbol-1" }] },
   { id: "page-b", sections: [{ id: "instance-b", title: "Old", linkedComponentId: "symbol-1" }] }
  ],
  reusableComponents: [{ id: "symbol-1", name: "Shared", section: { id: "source", title: "Old" } }]
 };
 const updated = updateWebsiteLinkedComponent(website, "page-a", "instance-a", {
  backgroundToken: "surface",
  textToken: "accent",
  backgroundColor: "#123456",
  id: "attacker-changed-id",
  linkedComponentId: "different-symbol"
 });
 for (const page of updated.pages) {
  const instance = page.sections[0];
  assert.equal(instance.backgroundToken, "surface");
  assert.equal(instance.textToken, "accent");
  assert.equal(instance.backgroundColor, "#123456");
  assert.equal(instance.linkedComponentId, "symbol-1");
  assert.ok(["instance-a", "instance-b"].includes(instance.id));
 }
 assert.equal(updated.reusableComponents[0].id, "symbol-1");
 assert.equal(updated.reusableComponents[0].section.id, "source");
 assert.equal(updated.reusableComponents[0].section.backgroundToken, "surface");
 assert.equal(updated.reusableComponents[0].section.textToken, "accent");
 assert.equal(website.pages[0].sections[0].backgroundToken, undefined);
});


test("Editing an independent section does not update another page with a colliding section ID", () => {
 const website = {
  pages: [
   { id: "page-a", sections: [{ id: "shared-section-id", title: "Target", linkedComponentId: "" }] },
   { id: "page-b", sections: [{ id: "shared-section-id", title: "Unrelated", linkedComponentId: "" }] }
  ],
  reusableComponents: []
 };
 const updated = updateWebsiteLinkedComponent(website, "page-a", "shared-section-id", { title: "Changed target" });
 assert.equal(updated.pages[0].sections[0].title, "Changed target");
 assert.equal(updated.pages[1].sections[0].title, "Unrelated");
 assert.equal(website.pages[0].sections[0].title, "Target");
});


test("Reusable component normalization strips project-local linked symbol references from library templates", () => {
 const normalized = normalizeReusableComponents([{
  id: "symbol-1",
  name: "Template",
  section: { id: "source-section", type: "hero", title: "Template", linkedComponentId: "foreign-symbol-9" }
 }], options);
 assert.equal(normalized.length, 1);
 assert.equal(normalized[0].section.linkedComponentId, "");
 assert.equal(normalized[0].section.title, "Template");
});


test("Editing a section with a dangling reusable symbol ID does not update orphan instances", () => {
 const website = {
  pages: [
   { id: "page-a", sections: [{ id: "instance-a", title: "Target", linkedComponentId: "deleted-symbol" }] },
   { id: "page-b", sections: [{ id: "instance-b", title: "Orphan", linkedComponentId: "deleted-symbol" }] }
  ],
  reusableComponents: []
 };
 const updated = updateWebsiteLinkedComponent(website, "page-a", "instance-a", { title: "Edited target" });
 assert.equal(updated.pages[0].sections[0].title, "Edited target");
 assert.equal(updated.pages[1].sections[0].title, "Orphan");
 assert.equal(updated.pages[1].sections[0].linkedComponentId, "deleted-symbol");
 assert.equal(website.pages[0].sections[0].title, "Target");
});

test("Duplicating a linked section creates an independent copy by default", () => {
 const start = editorSource.indexOf("const duplicateSection");
 const end = editorSource.indexOf("const movePage", start);
 assert.ok(start >= 0 && end > start, "duplicate section handler must exist");
 const handler = editorSource.slice(start, end);
 assert.match(handler, /linkedComponentId:\s*""/);
 assert.match(handler, /id:\s*createUniqueSectionId\(activePage\.sections, makeId\(\)\)/);
});


test("Reusable component normalization skips malformed records until it collects 30 valid entries", () => {
 const entries = [
  ...Array.from({ length: 45 }, (_, i) => ({ id: "invalid-" + i, name: "Invalid " + i })),
  ...Array.from({ length: 35 }, (_, i) => ({ id: "valid-after-" + i, name: "Valid " + i, section: { type: "about", title: "Valid " + i } }))
 ];
 const normalized = normalizeReusableComponents(entries, options);
 assert.equal(normalized.length, 30);
 assert.equal(normalized[0].id, "valid-after-0");
 assert.equal(normalized[29].id, "valid-after-29");
});

test("Reusable component normalization resolves duplicate IDs without retrying the ID helper forever", () => {
 const duplicateIds = normalizeReusableComponents([
  { id: "shared-id", name: "First", section: { type: "about", title: "First" } },
  { id: "shared-id", name: "Second", section: { type: "about", title: "Second" } },
  { id: "shared-id-2", name: "Third", section: { type: "about", title: "Third" } }
 ], options);
 assert.deepEqual(duplicateIds.map(item => item.id), ["shared-id", "shared-id-2", "shared-id-2-2"]);
 const repeatedIdOptions = { ...options, nextId: () => "repeat-id" };
 const generated = normalizeReusableComponents([
  { name: "Generated one", section: { type: "about", title: "One" } },
  { name: "Generated two", section: { type: "about", title: "Two" } }
 ], repeatedIdOptions);
 assert.deepEqual(generated.map(item => item.id), ["repeat-id", "repeat-id-2"]);
 assert.equal(generated.every(item => /^[A-Za-z0-9_-]{1,80}$/.test(item.id)), true);
});

test("Reusable component normalization rejects an unsafe ID helper result", () => {
 const unsafeOptions = { ...options, nextId: () => "../unsafe" };
 assert.throws(() => normalizeReusableComponents([
  { name: "Generated", section: { type: "about", title: "Generated" } }
 ], unsafeOptions), /safe ID/);
});


test("Reusable component IDs stay unique when saving or importing into an existing library", () => {
 const existing = [{ id: "shared" }, { id: "shared-2" }];
 assert.equal(createUniqueReusableComponentId(existing, "shared"), "shared-3");
 assert.equal(createUniqueReusableComponentId(existing, "fresh-id"), "fresh-id");
 assert.throws(() => createUniqueReusableComponentId(existing, "../unsafe"), /safe reusable component ID/);
});

test("Reusable component save and import handlers allocate IDs against current library state", () => {
 const saveStart = editorSource.indexOf("const saveActiveSectionAsReusable");
 const saveEnd = editorSource.indexOf("const insertReusableComponent", saveStart);
 const importStart = editorSource.indexOf("const importReusableComponent");
 const importEnd = editorSource.indexOf("const deleteReusableComponent", importStart);
 assert.ok(saveStart >= 0 && saveEnd > saveStart);
 assert.ok(importStart >= 0 && importEnd > importStart);
 assert.match(editorSource.slice(saveStart, saveEnd), /createUniqueReusableComponentId\(reusableComponents, makeId\(\)\)/);
 assert.match(editorSource.slice(importStart, importEnd), /createUniqueReusableComponentId\(reusableComponents, component\.id\)/);
});


test("Duplicating a page creates independent copies of linked reusable sections", () => {
 const start = editorSource.indexOf("const duplicatePage");
 const end = editorSource.indexOf("const deletePage", start);
 assert.ok(start >= 0 && end > start, "duplicate page handler must exist");
 const handler = editorSource.slice(start, end);
 assert.ok(handler.includes('sections: page.sections.map((s, index, copied) => ({ ...s, id: createUniqueSectionId(copied.slice(0, index), makeId()), linkedComponentId: "" }))'));
 assert.match(handler, /slug: uniquePageSlug/);
 assert.ok(handler.includes("setActivePageId(copy.id)"));
});


test("New section IDs are unique within the target page even when the ID generator collides", () => {
 const existing = [{ id: "reused-id" }, { id: "reused-id-2" }];
 assert.equal(createUniqueSectionId(existing, "reused-id"), "reused-id-3");
 assert.equal(createUniqueSectionId(existing, "fresh-id"), "fresh-id");
 assert.throws(() => createUniqueSectionId(existing, "../unsafe"), /safe section ID/);
});

test("Add, duplicate and reusable insert allocate section IDs against the current page", () => {
 for (const marker of [
  "id: createUniqueSectionId(activePage.sections, makeId()), type, title:",
  "id: createUniqueSectionId(activePage.sections, makeId()),",
  "id: createUniqueSectionId(activePage.sections, makeId()), linkedComponentId: \"\""
 ]) assert.ok(editorSource.includes(marker), marker);
 assert.ok(editorSource.includes("createUniqueSectionId(copied.slice(0, index), makeId())"));
});


test("New page IDs are unique across the project when the ID generator collides", () => {
 const existing = [{ id: "page-id" }, { id: "page-id-2" }];
 assert.equal(createUniquePageId(existing, "page-id"), "page-id-3");
 assert.equal(createUniquePageId(existing, "fresh-page"), "fresh-page");
 assert.throws(() => createUniquePageId(existing, "../unsafe"), /safe page ID/);
});

test("Add Page and Duplicate Page allocate IDs against existing project pages", () => {
 assert.ok(editorSource.includes("id: createUniquePageId(website.pages, makeId()), title, slug:"));
 assert.ok(editorSource.includes("id: createUniquePageId(website.pages, makeId()),\n      title: `${page.title} Copy`,"));
});


test("Reusable component export-import round trip works across separate projects and renders the imported section", () => {
 const original = {
  id: "project-a-component-id",
  name: "Portable About",
  section: {
   id: "project-a-section-id",
   type: "about",
   title: "Cross-project reusable content",
   content: "This content must survive package export and import.",
   backgroundToken: "surface",
   textToken: "accent",
   paddingY: 76,
   cornerRadius: 16,
   linkedComponentId: "project-a-component-id",
   ownerKey: "must-not-export",
   projectId: "must-not-export"
  }
 };
 const exported = createReusableComponentPackage(original, options);
 const downloadedFileContents = JSON.stringify(exported);
 const importedPackage = JSON.parse(downloadedFileContents);
 const secondProjectOptions = { ...options, nextId: () => "project-b-generated-id" };
 const imported = parseReusableComponentPackage(importedPackage, secondProjectOptions);
 assert.equal(imported.name, "Portable About");
 assert.equal(imported.section.title, original.section.title);
 assert.equal(imported.section.content, original.section.content);
 assert.equal(imported.section.backgroundToken, "surface");
 assert.equal(imported.section.textToken, "accent");
 assert.equal(imported.section.paddingY, 76);
 assert.equal(imported.section.cornerRadius, 16);
 assert.equal(imported.section.linkedComponentId, "");
 assert.notEqual(imported.id, original.id);
 assert.equal(downloadedFileContents.includes("must-not-export"), false);
 assert.equal(downloadedFileContents.includes("project-a-component-id"), false);

 const secondProject = createWebsiteSchema("Second Project");
 const libraryEntry = { ...imported, id: "project-b-library-entry" };
 secondProject.reusableComponents = [libraryEntry];
 secondProject.pages[0].sections = [{
  ...libraryEntry.section,
  id: "project-b-instance",
  linkedComponentId: libraryEntry.id
 }];
 const html = renderWebsiteHTML(secondProject, secondProject.pages[0].id);
 assert.match(html, /Cross-project reusable content/);
 assert.match(html, /This content must survive package export and import\./);
 assert.doesNotMatch(html, /project-a-component-id|must-not-export/);
});

test("Reusable component package import creates a detached library template, not a stale project link", () => {
 const imported = parseReusableComponentPackage({
  format: "acu-reusable-component",
  version: 1,
  component: {
   name: "Detached template",
   section: { id: "source-section", type: "about", title: "Template", linkedComponentId: "source-project-library-id" }
  }
 }, options);
 assert.equal(imported.section.linkedComponentId, "");
 assert.equal(imported.section.id, "source-section");
});


test("Linked component operations safely handle malformed library and page records", () => {
 const noLibrary = {
  pages: [{ id: "page-a", sections: [{ id: "section-a", title: "Before", linkedComponentId: "missing-symbol" }] }],
  reusableComponents: { unexpected: true }
 };
 const edited = updateWebsiteLinkedComponent(noLibrary, "page-a", "section-a", { title: "After" });
 assert.equal(edited.pages[0].sections[0].title, "After");
 assert.deepEqual(edited.reusableComponents, { unexpected: true });

 const malformedLibrary = {
  pages: [{ id: "page-a", sections: [{ id: "section-a", title: "Before", linkedComponentId: "symbol-a" }] }],
  reusableComponents: [null, { id: "symbol-a", section: null }]
 };
 const safelyEdited = updateWebsiteLinkedComponent(malformedLibrary, "page-a", "section-a", { title: "After" });
 assert.equal(safelyEdited.pages[0].sections[0].title, "After");
 assert.equal(safelyEdited.reusableComponents[0], null);
 assert.equal(safelyEdited.reusableComponents[1].section, null);

 const removed = removeReusableComponentAndDetach({
  pages: [{ id: "page-a", sections: [{ id: "section-a", linkedComponentId: "symbol-a" }, null] }],
  reusableComponents: { unexpected: true }
 }, "symbol-a");
 assert.deepEqual(removed.reusableComponents, []);
 assert.equal(removed.pages[0].sections[0].linkedComponentId, "");
 assert.equal(removed.pages[0].sections[1], null);
});

test("Linked component updates leave malformed section collections unchanged", () => {
 const website = {
  pages: [
   { id: "page-a", sections: [{ id: "section-a", title: "Before" }] },
   { id: "page-b", sections: { invalid: true } }
  ],
  reusableComponents: []
 };
 const updated = updateWebsiteLinkedComponent(website, "page-a", "section-a", { title: "After" });
 assert.equal(updated.pages[0].sections[0].title, "After");
 assert.deepEqual(updated.pages[1].sections, { invalid: true });
 assert.deepEqual(website.pages[0].sections[0], { id: "section-a", title: "Before" });
});
