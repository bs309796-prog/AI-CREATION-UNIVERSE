import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

function between(startText, endText) {
  const start = source.indexOf(startText);
  assert.notEqual(start, -1, "Missing source marker: " + startText);
  const end = source.indexOf(endText, start + startText.length);
  assert.notEqual(end, -1, "Missing source marker: " + endText);
  return source.slice(start, end);
}

test("HTML, CSS, JavaScript and JSX editor fields update only their own saved code value", () => {
  const editor = between('id="ws-code-editor-help"', '          </div>}');
  for (const [id, key] of [
    ["ws-custom-html", "html"],
    ["ws-custom-css", "css"],
    ["ws-custom-js", "js"],
    ["ws-custom-react", "react"]
  ]) {
    assert.match(editor, new RegExp('id="' + id + '"'));
    assert.match(editor, new RegExp(key + ': e.target.value'));
    assert.match(editor, /\.\.\.\(website\.customCode \|\| \{\}\)/);
  }
});

test("website normalization bounds custom HTML, CSS, JS and React source independently", () => {
  const normalizer = between("function normalizeWebsite(input", "\nconst escapeHTML");
  assert.match(normalizer, /html: typeof input\.customCode\?\.html === "string" \? input\.customCode\.html\.slice\(0, 100000\) : ""/);
  assert.match(normalizer, /css: typeof input\.customCode\?\.css === "string" \? input\.customCode\.css\.slice\(0, 100000\) : ""/);
  assert.match(normalizer, /js: typeof input\.customCode\?\.js === "string" \? input\.customCode\.js\.slice\(0, 50000\) : ""/);
  assert.match(normalizer, /react: typeof input\.customCode\?\.react === "string" \? input\.customCode\.react\.slice\(0, 100000\) : ""/);
});

test("preview HTML sanitizer removes executable/embed content and disables submitted forms", () => {
  const sanitizer = between("function sanitizePreviewCustomHTML", "\nfunction buildPublicCatalogBootstrap");
  for (const unsafeElement of ["script, iframe, object, embed", "form", "disabled", "data-acu-preview-form"]) {
    assert.ok(sanitizer.includes(unsafeElement), "Preview sanitizer must handle " + unsafeElement);
  }
  assert.match(sanitizer, /name\.startsWith\("on"\)/);
  assert.match(sanitizer, /javascript:\|data:text\\\/html\|vbscript:\|file:/);
  assert.match(sanitizer, /srcdoc/);
});

test("generated preview includes custom HTML and CSS but withholds custom JavaScript", () => {
  const builder = between("function makePageHTML(", "\nfunction parseImportedExistingHTML");
  assert.match(builder, /isPreviewDocument \? sanitizePreviewCustomHTML\(rawCustomHTML\) : rawCustomHTML/);
  assert.match(builder, /\$\{customCSS\}/);
  assert.match(builder, /\$\{customHTML\}/);
  assert.match(builder, /const customJS = !isPreviewDocument && typeof customCode\.js === "string" \? customCode\.js : ""/);
  assert.ok(builder.includes("<script>${customJS}</script>"));
});


test("rendered preview CSP blocks external scripts and network/form/frame execution", () => {
  const builder = between("function makePageHTML(", "\nfunction parseImportedExistingHTML");
  assert.match(builder, /script-src 'unsafe-inline';/);
  assert.doesNotMatch(builder, /script-src[^;]*https:/);
  assert.match(builder, /connect-src 'none'/);
  assert.match(builder, /form-action 'none'/);
  assert.match(builder, /frame-src 'none'/);
  assert.match(builder, /object-src 'none'/);
  assert.match(builder, /base-uri 'none'/);
});

test("rendered preview iframe remains an opaque-origin sandbox without privilege escalation", () => {
  const frame = between('<iframe\n            ref={previewFrameRef}', '\n          />');
  assert.match(frame, /sandbox="allow-scripts"/);
  assert.doesNotMatch(frame, /allow-same-origin|allow-forms|allow-popups|allow-top-navigation/);
  assert.match(frame, /referrerPolicy="no-referrer"/);

  const navigation = between("// Keep Rendered Website preview navigation inside the editor.", "// Inbox messages and retention controls");
  assert.match(navigation, /event\.source !== previewFrameRef\.current\?\.contentWindow/);
  assert.match(navigation, /website\.pages\.find\(page => page\.id === event\.data\.pageId\)/);
});

test("preview sanitizer removes base and refresh redirects and blocks unsafe link schemes", () => {
  const sanitizer = between("function sanitizePreviewCustomHTML", "\nfunction buildPublicCatalogBootstrap");
  assert.ok(sanitizer.includes("base, meta[http-equiv]"));
  assert.ok(sanitizer.includes('(name === "href" && /^(?:javascript:|data:|vbscript:|file:|blob:)/i.test(value))'));
  assert.ok(sanitizer.includes("data-acu-preview-form"));
  assert.ok(sanitizer.includes('name.startsWith("on")'));
  assert.ok(sanitizer.includes(".replace(/<meta\\b"));
});

test("code generation UI discloses unsupported capabilities and actual preview behavior", () => {
  assert.match(source, /id="ws-code-generation-limits"/);
  assert.ok(source.includes("<strong>Code generation limits:</strong>"));
  assert.match(source, /AI returns starter source, not a guaranteed production-ready app/);
  assert.match(source, /does not automatically create or configure a backend, database, payment gateway, email or WhatsApp service/);
  assert.match(source, /blocks custom JavaScript, external scripts, form submissions and live API\/auth calls/);
  assert.match(source, /React JSX is exported separately as a Vite starter project/);
  assert.match(source, /Custom JavaScript is included in the published\/exported website but is not executed in preview/);
  assert.match(source, /Rendered preview safety-filters custom HTML and disables form submissions, custom JavaScript, external scripts and live API\/auth integrations/);
  assert.doesNotMatch(source, /Custom HTML, CSS and JavaScript are included in the live HTML preview and exported website/);
});

test("shared release history UI keeps the current release distinct and confirms rollback", () => {
  const actions = between("const sharedReleaseAction = async", "const publishWebsite = async");
  assert.match(actions, /fetch\("\/api\/rollback-shared-website"/);
  assert.match(actions, /method: "POST"/);
  assert.match(actions, /setCurrentSharedReleaseId\(data\.currentReleaseId \|\| ""\)/);
  assert.match(actions, /window\.confirm\("Restore this website release\?/);
  assert.match(actions, /sharedReleaseAction\("rollback", releaseId\)/);
  assert.match(actions, /await loadSharedReleases\(\)/);

  const panel = between("{showSharedReleases &&", "{showQualityReport &&");
  assert.match(panel, /"Active release" : "Previous release"/);
  assert.match(panel, /"Currently Live" : "Restore"/);
  assert.match(panel, /disabled=\{cloudLoading \|\| release\.releaseId === currentSharedReleaseId\}/);
});

test("website ZIP export preserves source files and separates React JSX starter source", () => {
  const exportBlock = between('const exportWebsite = async () => {', 'const uploadMediaLibraryAsset = async (event) => {');
  assert.match(exportBlock, /zip\.file\("source\/custom\.html", customCode\.html \|\| ""\)/);
  assert.match(exportBlock, /zip\.file\("source\/styles\.css", customCode\.css \|\| ""\)/);
  assert.match(exportBlock, /zip\.file\("source\/script\.js", customCode\.js \|\| ""\)/);
  assert.match(exportBlock, /zip\.file\("react-source\/src\/App\.jsx", customCode\.react\)/);
});