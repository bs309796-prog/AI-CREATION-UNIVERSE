import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWebsiteDesignTokens } from "../src/studio/design-tokens.js";
import { normalizeSectionDesign } from "../src/studio/section-design.js";
import {
  createReusableComponentPackage,
  parseReusableComponentPackage
} from "../src/studio/reusable-component-package.js";

const makeOptions = tokens => ({
  nextId: (() => { let id = 0; return () => "package-test-" + (++id); })(),
  slugify: value => String(value || "page").toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  normalizeSectionDesign: section => normalizeSectionDesign(section, tokens)
});

test("semantic design tokens normalize idempotently and preserve valid legacy theme values", () => {
  const legacy = {
    background: "#102030",
    surface: "#203040",
    text: "#304050",
    accent: "#405060",
    bodyFontSize: 19,
    sectionSpacing: 72
  };
  const first = normalizeWebsiteDesignTokens({}, legacy);
  const second = normalizeWebsiteDesignTokens(first, legacy);
  assert.deepEqual(second, first);
  assert.deepEqual(first.colors, {
    background: "#102030",
    surface: "#203040",
    text: "#304050",
    accent: "#405060"
  });
  assert.equal(first.typography.bodySize, 19);
  assert.equal(first.spacing.section, 72);
});

test("section design resolves semantic color tokens and clamps local overrides", () => {
  const tokens = normalizeWebsiteDesignTokens({
    colors: {
      background: "#112233",
      surface: "#223344",
      text: "#334455",
      accent: "#445566"
    }
  });
  const section = normalizeSectionDesign({
    backgroundToken: "surface",
    textToken: "accent",
    paddingY: 999,
    cornerRadius: -4,
    textAlign: "right"
  }, tokens);
  assert.equal(section.backgroundColor, "#223344");
  assert.equal(section.textColor, "#445566");
  assert.equal(section.paddingY, 160);
  assert.equal(section.cornerRadius, 0);
  assert.equal(section.textAlign, "right");
});

test("reusable component package export/import round-trip preserves token-backed section design", () => {
  const tokens = normalizeWebsiteDesignTokens({
    colors: {
      background: "#112233",
      surface: "#223344",
      text: "#334455",
      accent: "#445566"
    },
    spacing: { section: 74 },
    radius: { card: 16 },
    typography: { bodySize: 20 }
  });
  const options = makeOptions(tokens);
  const original = {
    id: "original-section",
    type: "hero",
    title: "Token-backed hero",
    subtitle: "Round-trip content",
    backgroundToken: "surface",
    textToken: "accent",
    paddingY: 88,
    cornerRadius: 18,
    textAlign: "left",
    linkedComponentId: "must-not-export-link"
  };
  const exported = createReusableComponentPackage({
    name: "Token Hero",
    section: original
  }, options);
  const imported = parseReusableComponentPackage(exported, options);

  assert.equal(exported.format, "acu-reusable-component");
  assert.equal(exported.version, 1);
  assert.equal(imported.name, "Token Hero");
  assert.equal(imported.section.title, original.title);
  assert.equal(imported.section.backgroundToken, "surface");
  assert.equal(imported.section.textToken, "accent");
  assert.equal(imported.section.backgroundColor, "#223344");
  assert.equal(imported.section.textColor, "#445566");
  assert.equal(imported.section.paddingY, 88);
  assert.equal(imported.section.cornerRadius, 18);
  assert.equal(imported.section.textAlign, "left");
  assert.equal(imported.section.linkedComponentId, "");
});

test("reusable component package parser rejects unsupported versions and section types", () => {
  const options = makeOptions(normalizeWebsiteDesignTokens());
  const valid = createReusableComponentPackage({
    name: "Safe component",
    section: { type: "hero", title: "Safe" }
  }, options);
  assert.throws(() => parseReusableComponentPackage({ ...valid, version: 2 }, options), /not a supported/);
  assert.throws(() => parseReusableComponentPackage({
    ...valid,
    component: { ...valid.component, section: { type: "unknown" } }
  }, options), /not a supported/);
});
