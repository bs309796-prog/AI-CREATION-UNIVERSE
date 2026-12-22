import test from "node:test";
import assert from "node:assert/strict";
import { disableImportedFormSubmission, sanitizeImportedHtmlDocument } from "../src/studio/html-import.js";

class FakeNode {
  constructor(attributes = {}) {
    this.attributes = Object.entries(attributes).map(([name, value]) => ({ name, value }));
  }
  getAttribute(name) {
    return this.attributes.find(attribute => attribute.name === name)?.value ?? null;
  }
  setAttribute(name, value) {
    const current = this.attributes.find(attribute => attribute.name === name);
    if (current) current.value = value;
    else this.attributes.push({ name, value });
  }
  removeAttribute(name) {
    this.attributes = this.attributes.filter(attribute => attribute.name !== name);
  }
}

test("imported forms retain structure but cannot use native same-document submission", () => {
  const controls = ["button", "input", "select", "textarea"].map(() => new FakeNode());
  const externallyAssociated = new FakeNode();
  const form = new FakeNode({ action: "https://collector.example/submit", method: "post", target: "_blank" });
  form.elements = [...controls, externallyAssociated];
  form.querySelectorAll = selector => {
    assert.equal(selector, "button, input, select, textarea");
    return controls;
  };
  const document = { querySelectorAll: selector => {
    assert.equal(selector, "form");
    return [form];
  }};

  assert.equal(disableImportedFormSubmission(document), 1);
  assert.equal(form.getAttribute("action"), null);
  assert.equal(form.getAttribute("method"), null);
  assert.equal(form.getAttribute("target"), null);
  assert.equal(form.getAttribute("novalidate"), "");
  assert.equal(form.getAttribute("data-acu-import-disabled"), "true");
  for (const control of [...controls, externallyAssociated]) assert.equal(control.getAttribute("disabled"), "");
});

test("imported form disabling safely handles documents without forms", () => {
  assert.equal(disableImportedFormSubmission({ querySelectorAll: () => [] }), 0);
  assert.equal(disableImportedFormSubmission(null), 0);
});


test("standalone HTML sanitizer removes executable containers and unsafe URL/action attributes", () => {
  class Element extends FakeNode {
    constructor(tagName, attributes = {}) { super(attributes); this.tagName = tagName.toUpperCase(); this.removed = false; }
    remove() { this.removed = true; }
  }
  const blocked = ["SCRIPT", "IFRAME", "FRAME", "FRAMESET", "OBJECT", "EMBED", "APPLET", "PORTAL", "BASE", "META"].map(tag => new Element(tag));
  const anchor = new Element("A", {
    href: "javascript:alert(1)", target: "_blank", onclick: "evil()", ping: "https://tracker.example/ping", "xlink:href": "javascript:alert(2)"
  });
  const safeAnchor = new Element("A", { href: "https://example.com/path", target: "_blank", rel: "external" });
  const image = new Element("IMG", { src: "data:text/html;base64,PGgxPkV2aWw8L2gxPg==", srcset: "evil.webp 2x", onerror: "evil()" });
  const form = new Element("FORM", { action: "https://collector.example/submit", method: "post" });
  const submit = new Element("BUTTON", { formaction: "javascript:alert(3)" });
  form.elements = [submit];
  form.querySelectorAll = () => [submit];
  const document = {
    body: { querySelectorAll: () => [anchor, safeAnchor, image, form, submit] },
    querySelectorAll: selector => selector.includes("script") ? blocked : selector === "form" ? [form] : []
  };
  const result = sanitizeImportedHtmlDocument(document);
  assert.equal(result.removedNodeCount, blocked.length);
  assert.equal(result.removedFormCount, 1);
  assert.ok(result.removedAttributeCount >= 7);
  assert.ok(blocked.every(node => node.removed));
  assert.equal(anchor.getAttribute("href"), null);
  assert.equal(anchor.getAttribute("onclick"), null);
  assert.equal(anchor.getAttribute("ping"), null);
  assert.equal(anchor.getAttribute("xlink:href"), null);
  assert.equal(safeAnchor.getAttribute("href"), "https://example.com/path");
  assert.match(safeAnchor.getAttribute("rel"), /noopener/);
  assert.match(safeAnchor.getAttribute("rel"), /noreferrer/);
  assert.equal(image.getAttribute("src"), null);
  assert.equal(image.getAttribute("srcset"), null);
  assert.equal(image.getAttribute("onerror"), null);
  assert.equal(form.getAttribute("action"), null);
  assert.equal(form.getAttribute("method"), null);
  assert.equal(submit.getAttribute("formaction"), null);
  assert.equal(submit.getAttribute("disabled"), "");
});

test("standalone HTML sanitizer rejects missing document input", () => {
  assert.throws(() => sanitizeImportedHtmlDocument(null), /parsed HTML document/i);
  assert.throws(() => sanitizeImportedHtmlDocument({ body: null, querySelectorAll: () => [] }), /parsed HTML document/i);
});
