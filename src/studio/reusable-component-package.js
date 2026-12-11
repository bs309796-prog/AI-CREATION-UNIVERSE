import { normalizeReusableComponents, WEBSITE_SECTION_TYPES } from "./website-normalization.js";

export const REUSABLE_COMPONENT_PACKAGE_FORMAT = "acu-reusable-component";
export const REUSABLE_COMPONENT_PACKAGE_VERSION = 1;

export function createReusableComponentPackage(component, options) {
  if (!component || typeof component !== "object" || Array.isArray(component) ||
      !component.section || typeof component.section !== "object" || Array.isArray(component.section)) {
    throw new TypeError("A valid reusable component is required for export.");
  }
  const normalized = normalizeReusableComponents([{ name: component.name, section: { ...component.section, linkedComponentId: "" } }], options);
  if (normalized.length !== 1) throw new TypeError("The reusable component contains unsupported or invalid section data.");
  return {
    format: REUSABLE_COMPONENT_PACKAGE_FORMAT,
    version: REUSABLE_COMPONENT_PACKAGE_VERSION,
    component: {
      name: normalized[0].name,
      section: normalized[0].section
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
    section: { ...value.component.section, linkedComponentId: "" }
  }], options);
  if (normalized.length !== 1) {
    throw new TypeError("The reusable component contains unsupported or invalid section data.");
  }
  return normalized[0];
}
