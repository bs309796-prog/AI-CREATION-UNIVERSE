import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizeWebsiteDesignTokens } from "../src/studio/design-tokens.js";

const editor = readFileSync(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

function between(startText, endText) {
  const start = editor.indexOf(startText);
  assert.notEqual(start, -1, `Missing source marker: ${startText}`);
  const end = editor.indexOf(endText, start + startText.length);
  assert.notEqual(end, -1, `Missing source marker: ${endText}`);
  return editor.slice(start, end);
}

test("global theme color controls update semantic design tokens with validated color input", () => {
  const panel = between('🎨 Theme Settings', '<label htmlFor="ws-theme-font">');
  for (const key of ["background", "surface", "text", "accent"]) {
    assert.match(panel, new RegExp(key));
    assert.match(panel, /type="color"/);
    assert.match(panel, /designTokens/);
  }
});

test("body and heading font controls update separate theme properties", () => {
  const panel = between('<label htmlFor="ws-theme-font">', '<label htmlFor="ws-theme-body-font-size">');
  assert.match(panel, /id="ws-theme-font"/);
  assert.match(panel, /theme:\s*\{\s*\.\.\.website\.theme,\s*font:/);
  assert.match(panel, /id="ws-theme-heading-font"/);
  assert.match(panel, /headingFont:/);
});

test("body font size slider and exact input share bounded semantic typography token", () => {
  const panel = between('<label htmlFor="ws-theme-body-font-size">', '<label htmlFor="ws-theme-section-spacing">');
  assert.match(panel, /min="14" max="22"/);
  assert.match(panel, /id="ws-theme-body-font-size-exact"/);
  assert.match(panel, /bodySize:/);
});

test("section spacing slider and exact input share bounded spacing token", () => {
  const panel = between('<label htmlFor="ws-theme-section-spacing">', '<label htmlFor="ws-custom-font-upload">');
  assert.match(panel, /min="32" max="100"/);
  assert.match(panel, /id="ws-theme-section-spacing-exact"/);
  assert.match(panel, /spacing:/);
});

test("custom font upload is limited and removing a font resets an active font safely", () => {
  const panel = between('<label htmlFor="ws-custom-font-upload">', '<hr />\n            <h4>Header Settings</h4>');
  assert.match(panel, /accept="\.woff2,\.woff,\.ttf,\.otf/);
  assert.match(panel, /Upload up to 4 custom fonts/);
  assert.match(panel, /120 KB/);
  assert.match(panel, /360 KB/);
  assert.match(panel, /updateWebsite\(\{ customFonts: remaining/);
  assert.match(panel, /website\.customFonts\.filter/);
  assert.match(panel, /"Arial, sans-serif"/);
});

test("theme token normalization preserves valid legacy colors and bounds typography and spacing", () => {
  const tokens = normalizeWebsiteDesignTokens({}, {
    background: "#112233", surface: "#223344", text: "#334455", accent: "#445566",
    bodyFontSize: 99, sectionSpacing: 1
  });
  assert.deepEqual(tokens.colors, {
    background: "#112233", surface: "#223344", text: "#334455", accent: "#445566"
  });
  assert.equal(tokens.typography.bodySize, 22);
  assert.equal(tokens.spacing.section, 32);
});

test("theme token normalization rejects invalid colors and clamps explicit token values", () => {
  const tokens = normalizeWebsiteDesignTokens({
    colors: { background: "red", surface: "#123456", text: "#abcdef", accent: "#000000" },
    spacing: { section: 500 }, typography: { bodySize: -5 }
  });
  assert.equal(tokens.colors.background, "#ffffff");
  assert.equal(tokens.colors.surface, "#123456");
  assert.equal(tokens.spacing.section, 100);
  assert.equal(tokens.typography.bodySize, 14);
});

test("generated page markup applies shared background, surface, text, accent and typography", () => {
  const build = between('function makePageHTML(', '\nfunction ');
  assert.match(build, /theme\.background/);
  assert.match(build, /theme\.surface/);
  assert.match(build, /theme\.text/);
  assert.match(build, /theme\.accent/);
  assert.match(build, /theme\.bodyFontSize/);
  assert.match(build, /theme\.headingFont/);
});

test("interactive preview applies global theme styles to rendered website", () => {
  const preview = between('const previewPage = (page) => {', '\n  const inputStyle =');
  assert.match(preview, /website\.theme/);
  assert.match(preview, /background/);
  assert.match(preview, /fontFamily/);
});
