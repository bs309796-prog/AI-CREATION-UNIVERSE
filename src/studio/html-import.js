import { safeImageSource } from "./website-images.js";
import { safeLinkTarget } from "./website-links.js";
import { normalizeCssReferenceTokens } from "./css-reference-normalization.js";

function getAttribute(element, name) {
  return typeof element?.getAttribute === "function" ? String(element.getAttribute(name) || "").trim() : "";
}

function isSafeExternalHttpsReference(value) {
  try {
    const url = new URL(String(value || "").trim());
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isPortableCssReference(value) {
  const reference = String(value || "").trim();
  if (reference.startsWith("#") || isSafeExternalHttpsReference(reference)) return true;
  // Keep the CSS data-URL allow-list aligned with the ZIP importer. SVG and
  // arbitrary data URLs are not treated as safe, portable imported assets.
  return /^data:(?:image\/(?:png|jpeg|gif|webp)|font\/(?:woff2?|ttf|otf));base64,[a-z0-9+/=]+$/i.test(reference);
}

export function countUnbundledAssetReferences(elements) {
  return Array.from(elements || []).reduce((count, element) => {
    const tag = String(element?.tagName || "").toUpperCase();
    if (!["IMG", "VIDEO", "AUDIO", "SOURCE"].includes(tag)) return count;
    const attributes = tag === "VIDEO" ? ["src", "poster"] : ["src"];
    return count + attributes.filter(name => {
      const value = getAttribute(element, name);
      return Boolean(value) && !safeImageSource(value);
    }).length;
  }, 0);
}

export function countUnbundledNavigationReferences(elements) {
  return Array.from(elements || []).filter(element => {
    const href = getAttribute(element, "href");
    const safeHttps = /^https:\/\/[^\s"'<>]+$/i.test(href) && isSafeExternalHttpsReference(href);
    const portableContact = /^mailto:[^@\s]+@[^@\s]+\.[^@\s]+$/i.test(href) ||
      /^tel:\+?[0-9(). -]{3,30}$/i.test(href);
    const fragment = /^#[A-Za-z][A-Za-z0-9_-]{0,80}$/.test(href);
    // data: and blob: URLs are not navigation targets; credentialed HTTPS
    // URLs are rejected by the same policy as CTA links.
    return Boolean(href) && !(safeHttps || portableContact || fragment);
  }).length;
}

export function countUnbundledStylesheetReferences(elements) {
  return Array.from(elements || []).filter(element => {
    const rel = getAttribute(element, "rel").toLowerCase().split(/\s+/);
    const href = getAttribute(element, "href");
    return rel.includes("stylesheet") && Boolean(href) && !isSafeExternalHttpsReference(href);
  }).length;
}

export function countUnbundledCssReferences(stylesheets) {
  const source = normalizeCssReferenceTokens(Array.isArray(stylesheets) ? stylesheets.join("\n") : String(stylesheets || ""));
  const references = [
    ...source.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi),
    ...source.matchAll(/@import\s+(?:"([^"]+)"|'([^']+)')/gi)
  ];
  return references.filter(match => {
    const value = (match[1] ?? match[2] ?? match[3] ?? "").trim();
    return Boolean(value) && !isPortableCssReference(value);
  }).length;
}

export function countRemovedSrcsetReferences(elements) {
  return Array.from(elements || []).filter(element => Boolean(getAttribute(element, "srcset"))).length;
}


// Imported forms must remain visible for layout review but must not use the
// browser's default same-document submission behavior before being reconnected.
export function disableImportedFormSubmission(document) {
  const forms = Array.from(document?.querySelectorAll?.("form") || []);
  for (const form of forms) {
    form.removeAttribute("action");
    form.removeAttribute("method");
    form.removeAttribute("target");
    form.setAttribute("novalidate", "");
    form.setAttribute("data-acu-import-disabled", "true");
    const controls = new Set([
      ...Array.from(form.elements || []),
      ...Array.from(form.querySelectorAll("button, input, select, textarea"))
    ]);
    for (const control of controls) control.setAttribute("disabled", "");
  }
  return forms.length;
}


// Sanitize a parsed, standalone HTML document before its markup enters the editor.
// The caller collects import warnings before invoking this helper.
export function sanitizeImportedHtmlDocument(document) {
  if (!document || typeof document.querySelectorAll !== "function" || !document.body) {
    throw new TypeError("A parsed HTML document is required.");
  }
  const blockedNodes = Array.from(document.querySelectorAll(
    "script, iframe, frame, frameset, object, embed, applet, portal, base, meta[http-equiv]"
  ));
  for (const node of blockedNodes) node.remove();

  let removedAttributeCount = 0;
  for (const element of Array.from(document.body.querySelectorAll("*"))) {
    for (const attribute of Array.from(element.attributes || [])) {
      const name = String(attribute.name || "").toLowerCase();
      if (name.startsWith("on") || [
        "srcdoc", "srcset", "ping", "xlink:href", "action", "formaction", "nonce", "integrity"
      ].includes(name)) {
        element.removeAttribute(attribute.name);
        removedAttributeCount += 1;
        continue;
      }
      if (name === "href") {
        const safe = safeLinkTarget(attribute.value, "");
        if (safe) {
          if (safe !== attribute.value) element.setAttribute("href", safe);
        } else {
          element.removeAttribute(attribute.name);
          removedAttributeCount += 1;
        }
        continue;
      }
      if (name === "src" || name === "poster") {
        const safe = safeImageSource(attribute.value);
        if (safe) {
          if (safe !== attribute.value) element.setAttribute(name, safe);
        } else {
          element.removeAttribute(attribute.name);
          removedAttributeCount += 1;
        }
      }
    }
    if (element.tagName === "A" && element.getAttribute("target") === "_blank") {
      const rel = new Set(String(element.getAttribute("rel") || "").split(/\s+/).filter(Boolean));
      rel.add("noopener");
      rel.add("noreferrer");
      element.setAttribute("rel", Array.from(rel).join(" "));
    }
  }
  const removedFormCount = disableImportedFormSubmission(document);
  return { removedNodeCount: blockedNodes.length, removedAttributeCount, removedFormCount };
}
