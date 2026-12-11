import test from "node:test";
import assert from "node:assert/strict";
import { csvCell } from "../src/studio/csv.js";

test("CSV cells quote commas and escape embedded quotes", () => {
  assert.equal(csvCell('hello, "world"'), '"hello, ""world"""');
});

test("CSV cells neutralize spreadsheet formula prefixes", () => {
  for (const value of ["=1+1", "+SUM(A1:A2)", "-2+3", "@SUM(A1)", "  =1+1", "\t@SUM(A1)"]) {
    assert.equal(csvCell(value), `"'${value.replace(/"/g, '""')}"`);
  }
});

test("CSV cells preserve ordinary text, newlines and empty values", () => {
  assert.equal(csvCell("two\nlines"), '"two\nlines"');
  assert.equal(csvCell(""), '""');
  assert.equal(csvCell(null), '""');
});
