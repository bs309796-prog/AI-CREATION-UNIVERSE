import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

test("React source export includes the App component and a complete Vite React entry point", () => {
  assert.ok(source.includes('zip.file("react-source/src/App.jsx", customCode.react)'));
  assert.ok(source.includes('zip.file("react-source/README.md"'));
  for (const instruction of ["Node.js 20 or newer", "npm install", "npm run dev", "npm run build", "npm run preview", "dist/"]) assert.ok(source.includes(instruction), "Missing React setup instruction: " + instruction);
  assert.ok(source.includes('import App from "./App.jsx";'));
  assert.ok(source.includes('createRoot(document.getElementById("root")).render(<React.StrictMode><App /></React.StrictMode>);'));
  assert.ok(source.includes('import react from "@vitejs/plugin-react";'));
  assert.ok(source.includes('export default defineConfig({ plugins: [react()] });'));
  assert.ok(source.includes('scripts: { dev: "vite", build: "vite build", preview: "vite preview" }'));
  for (const dependency of ['"@vitejs/plugin-react": "^4.3.4"', 'vite: "^6.0.5"', 'react: "^19.0.0"', '"react-dom": "^19.0.0"']) {
    assert.ok(source.includes(dependency), "React starter is missing " + dependency);
  }
});

test("representative exported React starter builds with Vite and renders its App entry", async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), "acu-react-starter-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, "src"), { recursive: true });
  await writeFile(path.join(root, "package.json"), JSON.stringify({
    name: "acu-react-starter-ci",
    version: "1.0.0",
    private: true,
    type: "module",
    scripts: { dev: "vite", build: "vite build", preview: "vite preview" },
    dependencies: { "@vitejs/plugin-react": "^4.3.4", vite: "^6.0.5", react: "^19.0.0", "react-dom": "^19.0.0" }
  }, null, 2));
  await writeFile(path.join(root, "index.html"), '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>React Website</title></head><body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body></html>');
  await writeFile(path.join(root, "src", "App.jsx"), 'export default function App(){return <main><h1>React starter build check</h1></main>}');
  await writeFile(path.join(root, "src", "main.jsx"), 'import React from "react";\nimport { createRoot } from "react-dom/client";\nimport App from "./App.jsx";\nimport "./style.css";\ncreateRoot(document.getElementById("root")).render(<React.StrictMode><App /></React.StrictMode>);\n');
  await writeFile(path.join(root, "src", "style.css"), "body{font-family:Arial,sans-serif}\n");
  await writeFile(path.join(root, "vite.config.js"), 'import { defineConfig } from "vite";\nimport react from "@vitejs/plugin-react";\nexport default defineConfig({ plugins: [react()] });\n');
  const install = spawnSync("npm", ["install", "--no-audit", "--no-fund"], { cwd: root, encoding: "utf8", timeout: 240000 });
  assert.equal(install.status, 0, install.stderr || install.stdout || "npm install failed");
  const result = spawnSync("npm", ["run", "build"], { cwd: root, encoding: "utf8", timeout: 120000 });
  assert.equal(result.status, 0, result.stderr || result.stdout || "Vite build failed");
  const html = await readFile(path.join(root, "dist", "index.html"), "utf8");
  assert.match(html, /assets\/index-[^"]+\.js/);
  const jsFile = (await readdir(path.join(root, "dist", "assets"))).find(name => name.endsWith(".js"));
  assert.ok(jsFile, "Vite did not emit a JavaScript bundle");
  const bundle = await readFile(path.join(root, "dist", "assets", jsFile), "utf8");
  assert.match(bundle, /React starter build check/);
});
