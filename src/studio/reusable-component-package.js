import { normalizeReusableComponents, WEBSITE_SECTION_TYPES } from "./website-normalization.js";

export const REUSABLE_COMPONENT_PACKAGE_FORMAT = "acu-reusable-component";
export const REUSABLE_COMPONENT_PACKAGE_VERSION = 1;

export function createReusableComponentPackage(component) {
  if (!component || typeof component !== "object" || Array.isArray(component) ||
      !component.section || typeof component.section !== "object" || Array.isArray(component.section)) {
    throw new TypeError("A valid reusable component is required for export.");
  }
  return {
    format: REUSABLE_COMPONENT_PACKAGE_FORMAT,
    version: REUSABLE_COMPONENT_PACKAGE_VERSION,
    component: {
      name: String(component.name || component.section.title || "Reusable Component").trim().slice(0, 80),
      section: JSON.parse(JSON.stringify(component.section))
    }
  };
}

export function parseReusableComponentPackage(value, options) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      value.format !== REUSABLE_COMPONENT_PACKAGE_FORMAT ||
      value.version !== REUSABLE_COMPONENT_PACKAGE_VERSION ||
      !value.component || typeof value.component !== "object" ||
      !value.component.section || typeof value.component.section !== "object" ||
      Array.isArray(value.component.section) ||
      !WEBSITE_SECTION_TYPES.includes(value.component.section.type)) {
    throw new TypeError("This file is not a supported AI Creation Universe reusable component package.");
  }
  const normalized = normalizeReusableComponents([{
    name: value.component.name,
    section: value.component.section
  }], options);
  if (normalized.length !== 1) {
    throw new TypeError("The reusable component contains unsupported or invalid section data.");
  }
  return normalized[0];
}
