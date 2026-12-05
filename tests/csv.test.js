import test from "node:test";
import assert from "node:assert/strict";
import { csvCell } from "../src/studio/csv.js";

test("CSV cell quotes normal text and escapes embedded quotes", () => {
  assert.equal(csvCell('A "quoted", value'), '"A ""quoted"", value"');
});

test("CSV cell neutralizes spreadsheet formula prefixes", () => {
  const tab = String.fromCharCode(9);
  for (const value of ["=1+1", "+SUM(A1:A2)", "-2+3", "@SUM(A1)", "  =HYPERLINK('https://bad.test','click')", tab + "+cmd|/C calc!A0"]) {
    assert.equal(csvCell(value).startsWith("\"'"), true, value);
  }
});

test("CSV cell preserves ordinary multiline and empty values", () => {
  assert.equal(csvCell("line 1\nline 2"), '"line 1\nline 2"');
  assert.equal(csvCell(null), '""');
});
