import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { publicPlatformAuthConfig } from "../functions/api/_platform-auth.js";

test("account registration and login stay unavailable until both public provider settings exist", () => {
  const missing = publicPlatformAuthConfig({ SUPABASE_URL: "https://example.supabase.co" });
  assert.equal(missing.configured, false);
  assert.equal(missing.supabaseUrl, "");
  assert.equal(missing.supabaseAnonKey, "");
  const ready = publicPlatformAuthConfig({
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_ANON_KEY: "public-anon-key"
  });
  assert.equal(ready.configured, true);
  assert.equal(ready.supabaseUrl, "https://example.supabase.co");
  assert.equal(ready.supabaseAnonKey, "public-anon-key");
});

test("browser auth client persists and refreshes sessions without embedding provider secrets", async () => {
  const source = await readFile(new URL("../src/platform-auth-client.js", import.meta.url), "utf8");
  assert.match(source, /persistSession:\s*true/);
  assert.match(source, /autoRefreshToken:\s*true/);
  assert.match(source, /detectSessionInUrl:\s*true/);
  assert.match(source, /storageKey:\s*"acu-platform-auth"/);
  assert.match(source, /fetch\("\/api\/account\/config"/);
  assert.doesNotMatch(source, /SUPABASE_JWT_SECRET/);
});

test("account UI implements registration, password login, email verification, reset and recovery callbacks", async () => {
  const source = await readFile(new URL("../src/PlatformAccount.jsx", import.meta.url), "utf8");
  for (const pattern of [
    /client\.auth\.signUp\(/,
    /client\.auth\.signInWithPassword\(/,
    /client\.auth\.resetPasswordForEmail\(/,
    /client\.auth\.updateUser\(/,
    /client\.auth\.resend\(/,
    /supabase\.auth\.onAuthStateChange\(/,
    /event==="PASSWORD_RECOVERY"/,
    /client\.auth\.signOut\(/
  ]) assert.match(source, pattern);
});

test("account endpoints use bearer sessions and disable caching for private account data", async () => {
  const [me, projects, claim] = await Promise.all([
    readFile(new URL("../functions/api/account/me.js", import.meta.url), "utf8"),
    readFile(new URL("../functions/api/account/projects.js", import.meta.url), "utf8"),
    readFile(new URL("../functions/api/account/claim-project.js", import.meta.url), "utf8")
  ]);
  for (const source of [me, projects, claim]) {
    assert.match(source, /getPlatformUser\(/);
    assert.match(source, /Cache-Control.*no-store/);
    assert.match(source, /previewDatabaseIsolated\(/);
  }
  assert.match(projects, /WHERE owner_user_id=\?/);
  assert.match(claim, /ownerKey/);
});
