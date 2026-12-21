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

test("website ZIP export preserves source files and separates React JSX starter source", () => {
  const exportBlock = between('const exportWebsite = async () => {', 'const uploadMediaLibraryAsset = async (event) => {');
  assert.match(exportBlock, /zip\.file\("source\/custom\.html", customCode\.html \|\| ""\)/);
  assert.match(exportBlock, /zip\.file\("source\/styles\.css", customCode\.css \|\| ""\)/);
  assert.match(exportBlock, /zip\.file\("source\/script\.js", customCode\.js \|\| ""\)/);
  assert.match(exportBlock, /zip\.file\("react-source\/src\/App\.jsx", customCode\.react\)/);
});