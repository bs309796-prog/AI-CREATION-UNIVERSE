import test from "node:test";
import assert from "node:assert/strict";
import { auditCustomHtmlAccessibility } from "../src/studio/accessibility-audit.js";

test("accepts named links and buttons", () => {
  assert.deepEqual(
    auditCustomHtmlAccessibility('<a href="/about">About</a><button aria-label="Close"></button>'),
    []
  );
});

test("reports links and buttons without accessible names", () => {
  const findings = auditCustomHtmlAccessibility('<a href="/next"><img src="next.png"></a><button><span></span></button>');
  assert.deepEqual(findings.map(item => item.code), ["unnamed-links", "unnamed-buttons"]);
  assert.equal(findings[0].count, 1);
  assert.equal(findings[1].count, 1);
});

test("recognizes explicit and wrapping labels and ignores hidden inputs", () => {
  const html = '<label for="email">Email</label><input id="email"><label>Name <input></label><input type="hidden" name="token">';
  assert.deepEqual(auditCustomHtmlAccessibility(html), []);
});

test("reports unlabeled controls and untitled iframes", () => {
  const findings = auditCustomHtmlAccessibility('<input type="email"><select></select><iframe src="/embed"></iframe>');
  assert.deepEqual(findings.map(item => item.code), ["unlabeled-controls", "untitled-frames"]);
  assert.equal(findings[0].count, 2);
  assert.equal(findings[1].count, 1);
});

test("accepts aria-labelled controls and titled frames", () => {
  assert.deepEqual(
    auditCustomHtmlAccessibility('<textarea aria-label="Message"></textarea><iframe title="Map"></iframe>'),
    []
  );
});
