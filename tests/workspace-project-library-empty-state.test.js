import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("My Projects shows a loading state before declaring the library empty", async () => {
  const source = await readFile(new URL("../src/main.jsx", import.meta.url), "utf8");
  const start = source.indexOf("function ProjectsPage");
  const end = source.indexOf("\nfunction EarningsPage", start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const page = source.slice(start, end);

  assert.match(page, /const \[loading,setLoading\]=React\.useState\(true\)/);
  assert.match(page, /loading\?<div className="library-empty" role="status" aria-live="polite">/);
  assert.ok(page.indexOf("loading?<div") < page.indexOf("loadError?<div"));
  assert.ok(page.indexOf("loadError?<div") < page.indexOf("shown.length?"));
});

test("My Projects distinguishes load failure, filtered-empty and first-use empty states", async () => {
  const source = await readFile(new URL("../src/main.jsx", import.meta.url), "utf8");
  const start = source.indexOf("function ProjectsPage");
  const end = source.indexOf("\nfunction EarningsPage", start);
  const page = source.slice(start, end);

  assert.match(page, /role="alert"/);
  assert.match(page, /Could not load your projects/);
  assert.match(page, /onClick=\{load\}>Try again/);
  assert.match(page, /No \{filter\.toLowerCase\(\)\} projects match/);
  assert.match(page, /No saved projects yet/);
  assert.match(page, /Create your first website/);
  assert.match(page, /onClick=\{\(\)=>onNavigate\?\.\("Website Studio"\)\}/);
});

test("DashboardHome gives first-time creators a direct Website Studio starting route", async () => {
  const source = await readFile(new URL("../src/DashboardHome.jsx", import.meta.url), "utf8");
  assert.match(source, /Start Creating Free/);
  assert.match(source, /onNavigate\("Website Studio"\)/);
  assert.match(source, /onNavigate\("Website Studio"\).*Explore studios/s);
});
