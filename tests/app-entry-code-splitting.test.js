import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("platform auth and account UI stay out of the initial app entry bundle", async () => {
  const source = await readFile(new URL("../src/main.jsx", import.meta.url), "utf8");

  assert.match(source, /const PlatformAccount = React\.lazy\(\(\) => import\("\.\/PlatformAccount"\)\)/);
  assert.doesNotMatch(source, /^\s*import\s+PlatformAccount\s+from\s+["']\.\/PlatformAccount["'];?\s*$/m);
  assert.doesNotMatch(source, /^\s*import\s*\{\s*getPlatformSession\s*\}\s*from\s*["']\.\/platform-auth-client\.js["'];?\s*$/m);
  assert.match(source, /const \{ getPlatformSession \} = await import\("\.\/platform-auth-client\.js"\)/);
  assert.match(source, /if\(active==="My Account"\)return <React\.Suspense[\s\S]*?<PlatformAccount\/>/);
});
