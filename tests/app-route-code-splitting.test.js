import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("secondary workspace routes are split into lazy-loaded chunks", async () => {
  const source = await readFile(new URL("../src/main.jsx", import.meta.url), "utf8");
  for (const moduleName of ["DashboardHome", "WorkspacePages", "AdminDashboard", "PlayerAuth", "PlatformAccount", "PremiumPlans"]) {
    assert.ok(source.includes(`const ${moduleName} = React.lazy(() => import("./${moduleName}"));`), moduleName + " should be lazy-loaded");
  }
  assert.ok(source.includes('<React.Suspense fallback={<div role="status"'), "route rendering should expose an accessible loading fallback");
  assert.ok(source.includes("{renderPage()}</React.Suspense>"), "all routes should render inside the app-level Suspense boundary");
});

test("production build separates React and Supabase vendor dependencies", async () => {
  const config = await readFile(new URL("../vite.config.js", import.meta.url), "utf8");
  assert.match(config, /manualChunks\(id\)/);
  assert.match(config, /return "react-vendor"/);
  assert.match(config, /return "supabase-vendor"/);
});

test("Supabase client is deferred until the project library is opened", async () => {
  const source = await readFile(new URL("../src/main.jsx", import.meta.url), "utf8");
  assert.ok(!source.includes('import { getPlatformSession } from "./platform-auth-client.js"'), "Supabase session client must not be a static app-entry import");
  assert.ok(source.includes('const { getPlatformSession } = await import("./platform-auth-client.js")'), "project library should load the session client on demand");
});
