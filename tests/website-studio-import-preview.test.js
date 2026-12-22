import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("standalone HTML import opens the imported custom-code page in Rendered Website preview", () => {
  const start = source.indexOf("const importExistingHTML = async");
  const end = source.indexOf("const applyImportedWebsite", start);
  assert.ok(start >= 0 && end > start, "standalone HTML import handler boundaries must exist");
  const handler = source.slice(start, end);
  assert.match(handler, /replaceWebsiteAndResetHistory\(next\);\s*setPreviewMode\("rendered"\);/);
});

test("ZIP and folder imports open the imported custom-code page in Rendered Website preview", () => {
  const start = source.indexOf("const applyImportedWebsite");
  const end = source.indexOf("const exportWebsite", start);
  assert.ok(start >= 0 && end > start, "shared ZIP/folder import handler boundaries must exist");
  const handlers = source.slice(start, end);
  assert.match(handlers, /replaceWebsiteAndResetHistory\(next\);\s*setPreviewMode\("rendered"\);/);
  assert.match(handlers, /applyImportedWebsite\(imported, "Website ZIP"\)/);
  assert.match(handlers, /applyImportedWebsite\(imported, "Website folder"\)/);
});


test("failed ZIP import leaves the current project untouched", () => {
  const start = source.indexOf("const importExistingWebsiteZip = async");
  const end = source.indexOf("const importExistingWebsiteFolder", start);
  assert.ok(start >= 0 && end > start, "ZIP import handler boundaries must exist");
  const handler = source.slice(start, end);
  assert.match(handler, /const imported = await prepareWebsiteZipImport/);
  assert.match(handler, /applyImportedWebsite\(imported, "Website ZIP"\)/);
  assert.ok(handler.indexOf("applyImportedWebsite(imported, \"Website ZIP\")") < handler.indexOf("} catch (error) {"));
  const catchBlock = handler.slice(handler.indexOf("} catch (error) {"), handler.indexOf("} finally {"));
  assert.doesNotMatch(catchBlock, /setWebsite\(|applyImportedWebsite\(/);
});

test("failed folder import leaves the current project untouched", () => {
  const start = source.indexOf("const importExistingWebsiteFolder = async");
  const end = source.indexOf("const exportWebsite", start);
  assert.ok(start >= 0 && end > start, "folder import handler boundaries must exist");
  const handler = source.slice(start, end);
  assert.match(handler, /const imported = await prepareWebsiteFolderImport/);
  assert.match(handler, /applyImportedWebsite\(imported, "Website folder"\)/);
  assert.ok(handler.indexOf("applyImportedWebsite(imported, \"Website folder\")") < handler.indexOf("} catch (error) {"));
  const catchBlock = handler.slice(handler.indexOf("} catch (error) {"), handler.indexOf("} finally {"));
  assert.doesNotMatch(catchBlock, /setWebsite\(|applyImportedWebsite\(/);
});


test("all project replacement routes reset undo and redo history before switching documents", () => {
  const replacementPatterns = [
    /const applyTemplate = \(\) => \{[\s\S]*?replaceWebsiteAndResetHistory\(nextWebsite\);/,
    /const loaded = normalizeWebsite\(data\.project\);\s*replaceWebsiteAndResetHistory\(loaded\);/,
    /const generated = normalizeWebsite\([\s\S]*?replaceWebsiteAndResetHistory\(generated\);/,
    /const revised = normalizeWebsite\([\s\S]*?replaceWebsiteAndResetHistory\(revised\);/,
    /const duplicateCloudProject = async \(\) => \{[\s\S]*?replaceWebsiteAndResetHistory\(duplicate\);/,
    /const openSavedProject = \(name\) => \{[\s\S]*?replaceWebsiteAndResetHistory\(loaded\);/,
    /const restoreHistoryVersion = \(entry\) => \{[\s\S]*?replaceWebsiteAndResetHistory\(restored\);/,
    /const restoreCloudVersion = async \(version\) => \{[\s\S]*?replaceWebsiteAndResetHistory\(restored\);/
  ];
  for (const pattern of replacementPatterns) {
    assert.match(source, pattern, "project replacement route must clear prior undo/redo history");
  }
});


test("failed standalone HTML import preserves the current project and its history", () => {
  const start = source.indexOf("const importExistingHTML = async");
  const end = source.indexOf("\n  const ", start + 1);
  assert.ok(start >= 0 && end > start, "standalone HTML import handler must exist");
  const handler = source.slice(start, end);
  const parse = handler.indexOf("parseImportedExistingHTML(await file.text(), file.name)");
  const replace = handler.indexOf("replaceWebsiteAndResetHistory(next)");
  assert.ok(parse >= 0 && replace > parse, "replace the active project only after HTML parsing succeeds");
  const catchStart = handler.indexOf("} catch (error) {");
  const catchEnd = handler.indexOf("event.target.value = \"\";", catchStart);
  assert.ok(catchStart >= 0 && catchEnd > catchStart, "HTML import failure handler must exist");
  const catchBlock = handler.slice(catchStart, catchEnd);
  assert.match(catchBlock, /setMessage\(error\.message \|\| \"Could not import this HTML file\.\"\)/);
  assert.doesNotMatch(catchBlock, /replaceWebsiteAndResetHistory\(|setWebsite\(|setProjectName\(|setActivePageId\(/);
});


test("failed standalone HTML import records an error without replacing active project or history", () => {
  const start = source.indexOf("const importExistingHTML = async");
  const end = source.indexOf("const applyImportedWebsite", start);
  const handler = source.slice(start, end);
  const catchStart = handler.indexOf("} catch (error) {");
  const catchEnd = handler.indexOf('event.target.value = "";', catchStart);
  const catchBlock = handler.slice(catchStart, catchEnd);
  assert.match(catchBlock, /diagnosticsRef\.current\?\.record\("website_import", \{ area: "import", outcome: "error"/);
  assert.doesNotMatch(catchBlock, /replaceWebsiteAndResetHistory\(|setWebsite\(|setProjectName\(|setActivePageId\(/);
});

test("failed ZIP and folder imports record errors and never replace the active project", () => {
  for (const [startMarker, endMarker] of [
    ["const importExistingWebsiteZip = async", "const importExistingWebsiteFolder"],
    ["const importExistingWebsiteFolder = async", "const exportWebsite"]
  ]) {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start + 1);
    assert.ok(start >= 0 && end > start, startMarker + " handler must exist");
    const handler = source.slice(start, end);
    const catchStart = handler.indexOf("} catch (error) {");
    const catchEnd = handler.indexOf("} finally {", catchStart);
    const catchBlock = handler.slice(catchStart, catchEnd);
    assert.match(catchBlock, /diagnosticsRef\.current\?\.record\("website_import", \{ area: "import", outcome: "error"/);
    assert.doesNotMatch(catchBlock, /replaceWebsiteAndResetHistory\(|applyImportedWebsite\(|setWebsite\(/);
  }
});

test("cancelled JSON, HTML, ZIP and folder file pickers record cancellation and preserve the active project", () => {
  const helperStart = source.indexOf("const recordWebsiteImportCancelled");
  const helperEnd = source.indexOf("const importProject", helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, "shared import cancellation recorder must exist");
  const helper = source.slice(helperStart, helperEnd);
  assert.match(helper, /record\("website_import", \{ area: "import", outcome: "cancelled"/);
  assert.doesNotMatch(helper, /replaceWebsiteAndResetHistory\(|setWebsite\(|setProjectName\(/);

  for (const buttonName of ["importProjectButtonRef", "importHtmlButtonRef", "importZipButtonRef", "importFolderButtonRef"]) {
    const inputLine = source.split("\\n").find(line => line.includes("ref={" + buttonName.replace("ButtonRef", "Ref") + "}"));
    assert.ok(source.includes("recordWebsiteImportCancelled();") &&
      source.includes("onCancel={() => { recordWebsiteImportCancelled(); " + buttonName + ".current?.focus"),
      "cancel handler must record cancellation and restore focus for " + buttonName);
    assert.ok(inputLine || source.includes(buttonName), "picker control must remain present");
  }
});
