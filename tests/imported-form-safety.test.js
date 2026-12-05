import test from "node:test";
import assert from "node:assert/strict";
import { disableImportedFormSubmission } from "../src/studio/html-import.js";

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
