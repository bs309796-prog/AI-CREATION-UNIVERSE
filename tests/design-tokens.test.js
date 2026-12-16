import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeWebsiteDesignTokens,
  resolveDesignTokenColor
} from "../src/studio/design-tokens.js";

test("design tokens use stable defaults when no values are supplied", () => {
  assert.deepEqual(normalizeWebsiteDesignTokens(), {
    version: 1,
    colors: {
      background: "#ffffff",
      surface: "#f3f4f6",
      text: "#172033",
      accent: "#6c5ce7"
    },
    spacing: { section: 65 },
    radius: { card: 12 },
    typography: { bodySize: 18 }
  });
});

test("valid semantic colors override legacy theme colors", () => {
  const result = normalizeWebsiteDesignTokens(
    { colors: { background: "#123456", accent: "#abcdef" } },
    { background: "#000000", accent: "#111111", surface: "#222222" }
  );
  assert.equal(result.colors.background, "#123456");
  assert.equal(result.colors.accent, "#abcdef");
  assert.equal(result.colors.surface, "#222222");
});

test("invalid semantic colors fall back to valid legacy colors then defaults", () => {
  const result = normalizeWebsiteDesignTokens(
    { colors: { background: "red", surface: "url(javascript:alert(1))" } },
    { background: "#010203", surface: "invalid", text: "#AABBCC" }
  );
  assert.equal(result.colors.background, "#010203");
  assert.equal(result.colors.surface, "#f3f4f6");
  assert.equal(result.colors.text, "#AABBCC");
});

test("numeric design tokens are clamped and invalid values use defaults", () => {
  const result = normalizeWebsiteDesignTokens({
    spacing: { section: 999 },
    radius: { card: -5 },
    typography: { bodySize: "not-a-number" }
  });
  assert.deepEqual(result.spacing, { section: 100 });
  assert.deepEqual(result.radius, { card: 0 });
  assert.deepEqual(result.typography, { bodySize: 18 });
  assert.equal(normalizeWebsiteDesignTokens({ spacing: { section: 1 } }).spacing.section, 32);
  assert.equal(normalizeWebsiteDesignTokens({ typography: { bodySize: 30 } }).typography.bodySize, 22);
});

test("design token color resolver accepts only known semantic keys and safe hex colors", () => {
  const tokens = { colors: { background: "#123456", accent: "red" } };
  assert.equal(resolveDesignTokenColor("background", tokens), "#123456");
  assert.equal(resolveDesignTokenColor("accent", tokens, "#ffffff"), "#ffffff");
  assert.equal(resolveDesignTokenColor("unknown", tokens, "#ffffff"), "#ffffff");
});
