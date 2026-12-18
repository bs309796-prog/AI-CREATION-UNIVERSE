import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("Website Studio workspace focus styling overrides inline section-selection outlines", () => {
  assert.match(
    source,
    /\.website-studio-workspace :is\(button, a\[href\], input:not\(\[type="hidden"\]\), select, textarea, summary, audio\[controls\], video\[controls\], \[contenteditable="true"\], \[role="button"\], \[role="tab"\], \[tabindex\]\):focus-visible \{ outline: 3px solid #facc15 !important; outline-offset: 3px !important; scroll-margin: 8px; \}/
  );
  assert.match(source, /outline: activePage\?\.id === page\.id && activeSectionId === section\.id \? "2px solid #2563eb" : "none"/);
});

test("Owner Key dialog receives initial keyboard focus", () => {
  assert.match(source, /const ownerKeyDialogRef = useRef\(null\)/);
  assert.match(source, /const ownerKeyInputRef = useRef\(null\)/);
  assert.match(source, /ref=\{ownerKeyDialogRef\} tabIndex=\{-1\} role="dialog" aria-modal="true"/);
  assert.match(source, /id="owner-key-reentry-input"[\s\S]{0,160}aria-describedby="owner-key-reentry-instructions"[\s\S]{0,160}ref=\{ownerKeyInputRef\}/);
  assert.match(source, /ownerKeyInputRef\.current\?\.focus\(\)/);
});

test("Owner Key dialog traps Tab and Shift+Tab within its enabled controls", () => {
  assert.match(source, /const focusableSelector = 'a\[href\].*button:not\(\[disabled\]\).*input:not\(\[disabled\]\)/);
  assert.match(source, /if \(event\.key !== "Tab"\) return/);
  assert.match(source, /event\.shiftKey && \(document\.activeElement === first \|\| focusIsOutside\)/);
  assert.match(source, /!event\.shiftKey && \(document\.activeElement === last \|\| focusIsOutside\)/);
  assert.match(source, /document\.addEventListener\("keydown", handleDialogKeyDown, true\)/);
  assert.match(source, /document\.removeEventListener\("keydown", handleDialogKeyDown, true\)/);
  assert.match(source, /document\.addEventListener\("focusin", handleDialogFocusIn, true\)/);
  assert.match(source, /document\.removeEventListener\("focusin", handleDialogFocusIn, true\)/);
  assert.match(source, /if \(dialog && !dialog\.contains\(event\.target\)\)/);
});

test("Owner Key dialog restores focus to the control that opened it", () => {
  assert.match(source, /ownerKeyReturnFocusRef\.current = previousFocus/);
  assert.match(source, /returnTarget\?\.isConnected/);
  assert.match(source, /returnTarget\.focus\(\{ preventScroll: true \}\)/);
});

test("Preview sections can be selected with Enter and Space without hijacking nested controls", () => {
  assert.match(source, /<section key=\{section\.id\} tabIndex=\{0\} aria-label=\{\x60Select \$\{section\.title \|\| section\.type\} section in Preview\x60\}/);
  assert.match(source, /onKeyDown=\{event => \{\s*if \(event\.target !== event\.currentTarget\) return;\s*if \(event\.key === "Enter" \|\| event\.key === " "\)/);
  assert.match(source, /event\.preventDefault\(\);\s*setActiveSectionId\(section\.id\);\s*setSelectedSectionIds\(\[section\.id\]\);/);
});

test("Website Studio source contains no positive tabIndex overrides", () => {
  const values = [...source.matchAll(/tabIndex\s*=\s*\{([^}]+)\}/g)].map(match => match[1].trim());
  assert.ok(values.every(value => value === "-1" || value === "0"), "positive tabIndex values disrupt natural keyboard order: " + values.join(", "));
});


test("Pages Manager exposes keyboard-operable page reorder controls beside drag-and-drop rows", () => {
  assert.match(source, /onDrop=\{e => onPageDrop\(e, index\)\}[\s\S]*?aria-label=\{\x60Move page \$\{page\.title\} up\x60\}[\s\S]*?onClick=\{\(\) => movePage\(index, -1\)\}/);
  assert.match(source, /aria-label=\{\x60Move page \$\{page\.title\} down\x60\}[\s\S]*?onClick=\{\(\) => movePage\(index, 1\)\}/);
  assert.match(source, /Drag pages to reorder them, or use the labelled Move page up\/down buttons for keyboard and touch-friendly reordering\./);
});

test("Layers and Structure exposes keyboard-operable section reorder controls and multi-select shortcut", () => {
  assert.match(source, /onDrop=\{e => onSectionDrop\(e, index\)\}[\s\S]*?aria-label=\{\x60Move \$\{section\.type\} section up\x60\}[\s\S]*?onClick=\{\(\) => moveSection\(index, -1\)\}/);
  assert.match(source, /aria-label=\{\x60Move \$\{section\.type\} section down\x60\}[\s\S]*?onClick=\{\(\) => moveSection\(index, 1\)\}/);
  assert.match(source, /Sections को drag करके क्रम बदलें, या keyboard और touch-friendly reordering के लिए labelled Move section up\/down buttons इस्तेमाल करें।/);
  assert.match(source, /aria-keyshortcuts="Control\+Space Meta\+Space"/);
});


test("Page reorder up and down controls both reference their keyboard guidance", () => {
  assert.match(source, /aria-label=\{\x60Move page \$\{page\.title\} up\x60\} aria-describedby="ws-page-reorder-help"/);
  assert.match(source, /aria-label=\{\x60Move page \$\{page\.title\} down\x60\} aria-describedby="ws-page-reorder-help"/);
});

test("Layers and Structure page and section reorder controls reference keyboard guidance", () => {
  assert.match(source, /aria-label=\{\x60Move page \$\{page\.title\} up\x60\} aria-describedby="ws-page-reorder-help"/);
  assert.match(source, /aria-label=\{\x60Move page \$\{page\.title\} down\x60\} aria-describedby="ws-page-reorder-help"/);
  assert.match(source, /aria-label=\{\x60Move \$\{section\.title \|\| section\.type\} up in layers\x60\} aria-describedby="ws-section-reorder-help"/);
  assert.match(source, /aria-label=\{\x60Move \$\{section\.title \|\| section\.type\} down in layers\x60\} aria-describedby="ws-section-reorder-help"/);
});

test("Section reorder up and down controls both reference their keyboard guidance", () => {
  assert.match(source, /aria-label=\{\x60Move \$\{section\.type\} section up\x60\} aria-describedby="ws-section-reorder-help"/);
  assert.match(source, /aria-label=\{\x60Move \$\{section\.type\} section down\x60\} aria-describedby="ws-section-reorder-help"/);
});


test("Hidden project import pickers are triggered by visible native toolbar buttons", () => {
  for (const [ref, label] of [
    ["importRef", "Import JSON"],
    ["existingHtmlImportRef", "Import Existing HTML"],
    ["existingZipImportRef", "Import Website ZIP"],
    ["existingFolderImportRef", "Import Website Folder"],
  ]) {
    assert.match(source, new RegExp('<button[^>]*onClick=\\{\\(\\) => ' + ref + '\\.current\\?\\.click\\(\\)\\}[^>]*>' + label));
    assert.match(source, new RegExp('<input ref=\\{' + ref + '\\} type="file"[^>]*hidden'));
  }
  assert.match(source, /<button[^>]*onClick=\{\(\) => mediaAssetRef\.current\?\.click\(\)\}/);
});

test("Website Studio mobile toolbar and reorder controls meet 44px touch-target minimum", async () => {
  const css = await readFile(new URL("../src/style.css", import.meta.url), "utf8");
  assert.match(css, /@media \(max-width: 700px\)[\s\S]*?\.ws-studio-toolbar button \{\s*min-height: 44px !important;\s*touch-action: manipulation;/);
  assert.match(css, /\.studio-page-row > button,[\s\S]*?\.studio-section-row > button \{\s*min-height: 44px !important;\s*touch-action: manipulation;/);
});

test("Website Studio focus-visible treatment covers mobile and editor controls", async () => {
  const css = await readFile(new URL("../src/style.css", import.meta.url), "utf8");
  assert.match(css, /\.website-studio-workspace :is\(button, input, textarea, select, a, \[tabindex\]\):focus-visible \{\s*outline: 3px solid #55d9f4 !important;/);
  assert.match(css, /outline-offset: 3px !important;/);
});


test("Visible section and font upload controls have accessible names", () => {
  assert.match(source, /<label htmlFor="ws-section-image-upload">Upload section image<\/label>[\s\S]*?<input[\s\S]*?id="ws-section-image-upload"[\s\S]*?type="file"/);
  assert.match(source, /<input ref=\{iconRef\} type="file" aria-label="Upload section icon"/);
  assert.match(source, /<label htmlFor="ws-custom-font-upload">Upload Custom Font/);
  assert.match(source, /<input id="ws-custom-font-upload" ref=\{customFontRef\} type="file" aria-label="Upload custom font"/);
});

test("Website Studio base form controls and buttons preserve minimum touch height", () => {
  assert.match(source, /const inputStyle = \{[\s\S]*?minHeight: 46/);
  assert.match(source, /const buttonStyle = \{[\s\S]*?minHeight: 44/);
});


test("All hidden media and upload pickers have visible native-button triggers", () => {
  for (const [ref, label] of [
    ["mediaAssetRef", "Upload to Media Library"],
    ["imageRef", "Upload image to selected section"],
    ["iconRef", "Upload icon to selected section"],
    ["customFontRef", "Upload custom font"],
  ]) {
    assert.match(
      source,
      new RegExp('<button[^>]*onClick=\\{\\(\\) => ' + ref + '\\.current\\?\\.click\\(\\)\\}[^>]*>' + label.replace(/[.*+?^$\{\}()|[\]\\\\]/g, "\\\\$&")),
      ref + " must have a visible button trigger"
    );
  }
  for (const ref of ["mediaAssetRef", "imageRef", "iconRef", "customFontRef"]) {
    assert.match(source, new RegExp('ref=\\{' + ref + '\\}[\\s\\S]{0,240}type="file"'), ref + " must point to a file input");
  }
});

test("Reusable component import picker is a labelled native file input", () => {
  assert.match(source, /<label htmlFor="ws-import-reusable-component"[^>]*>Import component package/);
  assert.match(source, /<input id="ws-import-reusable-component" type="file" accept="\.json,application\/json"/);
});

test("Layers and Structure page and section reorder controls reference keyboard guidance", () => {
  const layers = source.slice(source.indexOf('<section className="studio-layers-tree"'), source.indexOf('<hr />', source.indexOf('<section className="studio-layers-tree"')));
  assert.match(layers, /aria-label=\{\x60Move page \$\{page\.title\} up\x60\} aria-describedby="ws-page-reorder-help"/);
  assert.match(layers, /aria-label=\{\x60Move page \$\{page\.title\} down\x60\} aria-describedby="ws-page-reorder-help"/);
  assert.match(layers, /aria-label=\{\x60Move \$\{section\.title \|\| section\.type\} up in layers\x60\} aria-describedby="ws-section-reorder-help"/);
  assert.match(layers, /aria-label=\{\x60Move \$\{section\.title \|\| section\.type\} down in layers\x60\} aria-describedby="ws-section-reorder-help"/);
});


test("Preview mode and device-size controls expose their selected state to assistive technology", () => {
  assert.match(source, /aria-pressed=\{previewMode === "visual"\}/);
  assert.match(source, /aria-pressed=\{previewMode === "rendered"\}/);
  assert.match(source, /<div role="group" aria-label="Preview device size"/);
  assert.match(source, /aria-pressed=\{device === size\}/);
});


test("Website Studio preserves logical DOM focus order for preview, editor toolbar, dialogs and layers", () => {
  const previewNav = source.indexOf('<nav', source.indexOf('Preview'));
  const previewCanvas = source.indexOf('<main id="studio-preview-main">');
  const editorToolbar = source.indexOf('<div className="ws-studio-toolbar"');
  const ownerDialog = source.indexOf('role="dialog" aria-modal="true" aria-labelledby="owner-key-reentry-title"');
  const pagesManager = source.indexOf('id="ws-pages-manager-heading"');
  const layersTree = source.indexOf('<section className="studio-layers-tree"');
  const livePreview = source.indexOf('<div className="studio-preview-panel"');
  const renderedCanvas = source.indexOf('<iframe', livePreview);

  assert.ok(previewNav >= 0 && previewCanvas > previewNav, "Preview navigation must precede its canvas in DOM order");
  assert.ok(editorToolbar > previewCanvas, "editor toolbar must follow the separate Preview-mode markup");
  assert.ok(ownerDialog > editorToolbar, "editor dialogs must follow the toolbar in DOM order");
  assert.ok(pagesManager > ownerDialog, "page manager must follow the dialog region in editor DOM order");
  assert.ok(layersTree > pagesManager, "layers tree must follow the page manager in editor DOM order");
  assert.ok(livePreview > layersTree, "live canvas preview must follow the page and layers managers in editor DOM order");
  assert.ok(renderedCanvas > livePreview, "rendered website iframe must be nested in the live preview region");
  assert.match(source, /<iframe[\s\S]*?title="Rendered website preview"/);
  assert.match(source, /role="dialog" aria-modal="true" aria-labelledby="owner-key-reentry-title"/);
  assert.match(source, /if \(event\.key !== "Tab"\) return/);
});
