import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { publicPlatformAuthConfig } from "../functions/api/_platform-auth.js";
import { accountPreviewOnly } from "../functions/api/_contact.js";

test("account data APIs are isolated to opted-in branch Preview hosts, never Production", () => {
  const isolated = { PREVIEW_DB_ISOLATED: "true" };
  assert.equal(accountPreviewOnly(new Request("https://ws-micro-140-account-session.ai-creation-universe.pages.dev/api/account/me"), isolated), true);
  assert.equal(accountPreviewOnly(new Request("https://ai-creation-universe.pages.dev/api/account/me"), isolated), false);
  assert.equal(accountPreviewOnly(new Request("https://example.com/api/account/me"), isolated), false);
  assert.equal(accountPreviewOnly(new Request("https://ws-micro-140-account-session.ai-creation-universe.pages.dev/api/account/me"), {}), false);
  assert.equal(accountPreviewOnly(new Request("http://ws-micro-140-account-session.ai-creation-universe.pages.dev/api/account/me"), isolated), false);
});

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
    /client\.auth\.signInWithOAuth\(\{provider:"google"/,
    /prompt:"select_account"/,
    /client\.auth\.signInWithPassword\(/,
    /client\.auth\.resetPasswordForEmail\(/,
    /client\.auth\.updateUser\(/,
    /client\.auth\.resend\(/,
    /client\.auth\.refreshSession\(/,
    /supabase\.auth\.onAuthStateChange\(/,
    /new URLSearchParams\(window\.location\.hash\.replace\(\/\^#\/,\s*""\)\)/,
    /callbackParams\.get\("type"\)==="recovery"/,
    /event==="PASSWORD_RECOVERY"/,
    /client\.auth\.signOut\(/
  ]) assert.match(source, pattern);
});

test("live sign-out replay helper is restricted to the Step 140 Preview and never exposes its token", async () => {
  const source = await readFile(new URL("../src/PlatformAccount.jsx", import.meta.url), "utf8");
  assert.match(source, /window\.location\.hostname==="ws-micro-140-account-session\.ai-creation-universe\.pages\.dev"/);
  assert.match(source, /const previousAccessToken=session\.access_token/);
  assert.match(source, /client\.auth\.signOut\(\)/);
  assert.match(source, /fetch\("\/api\/account\/projects",\{headers:\{Authorization:"Bearer "\+previousAccessToken\},cache:"no-store"\}\)/);
  assert.match(source, /This platform session has been signed out or revoked\./);
  assert.match(source, /Preview rejected the previous access token after sign-out \(HTTP 401\)/);
});

test("account sign-out clears the memory-only Owner Key vault", async () => {
  const source = await readFile(new URL("../src/PlatformAccount.jsx", import.meta.url), "utf8");
  assert.match(source, /import \{ clearAllOwnerCredentials \} from "\.\/studio\/owner-credential-vault\.js"/);
  assert.match(source, /else if\(!next\)\{clearAllOwnerCredentials\(\);/);
  assert.match(source, /auth\.signOut\(\);if\(error\)throw error;clearAllOwnerCredentials\(\)/);
  assert.match(source, /if\(error\)throw error;\s*clearAllOwnerCredentials\(\);\s*setSession\(null\)/);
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
    assert.match(source, /accountPreviewOnly\(/);
  }
  assert.match(projects, /WHERE owner_user_id=\?/);
  assert.match(claim, /ownerKey/);
  assert.match(claim, /const update=await env\.DB\.prepare/);
  assert.match(claim, /update\?\.meta\?\.changes/);
  assert.match(claim, /This website was linked to another account before your request completed/);
});

test("server verifies real HS256 session signatures and trusted Supabase claims", async () => {
  const { webcrypto } = await import("node:crypto");
  const { verifySupabaseAccessToken } = await import("../functions/api/_platform-auth.js");
  const secret = "isolated-test-only-jwt-secret-that-is-never-used-in-production";
  const issuer = "https://example.supabase.co/auth/v1";
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const makeToken = async (overrides = {}, signingSecret = secret) => {
    const header = { alg: "HS256", typ: "JWT" };
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      iss: issuer,
      aud: "authenticated",
      role: "authenticated",
      session_id: "223e4567-e89b-42d3-a456-426614174001",
      sub: "6f1d68c0-1234-4567-8901-123456789abc",
      email: "creator@example.test",
      email_confirmed_at: "2026-12-23T00:00:00.000Z",
      iat: now,
      exp: now + 300,
      ...overrides
    };
    const unsigned = encode(header) + "." + encode(claims);
    const key = await webcrypto.subtle.importKey(
      "raw", new TextEncoder().encode(signingSecret),
      { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
    );
    const signature = await webcrypto.subtle.sign("HMAC", key, new TextEncoder().encode(unsigned));
    return unsigned + "." + Buffer.from(signature).toString("base64url");
  };
  const env = { SUPABASE_URL: "https://example.supabase.co", SUPABASE_JWT_SECRET: secret, SUPABASE_ANON_KEY: "test-publishable-key" };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (String(url).includes("/rpc/acu_is_current_auth_session")) return Response.json(true);
    const bearer = options?.headers?.Authorization || "";
    const payload = JSON.parse(Buffer.from(bearer.replace(/^Bearer /, "").split(".")[1], "base64url").toString("utf8"));
    return Response.json({
      id: payload.sub,
      email: payload.email,
      email_confirmed_at: payload.email_confirmed_at,
      user_metadata: payload.user_metadata || {}
    });
  };
  const token = await makeToken();
  const user = await verifySupabaseAccessToken(token, env);
  assert.equal(user.id, "6f1d68c0-1234-4567-8901-123456789abc");
  assert.equal(user.email, "creator@example.test");
  assert.equal(user.emailVerified, true);
  assert.equal(user.role, "authenticated");

  const expiredToken = await makeToken({ exp: Math.floor(Date.now() / 1000) - 1 });
  const wrongAudienceToken = await makeToken({ aud: "anon" });
  const wrongIssuerToken = await makeToken({ iss: "https://attacker.invalid/auth/v1" });
  const notYetValidToken = await makeToken({ nbf: Math.floor(Date.now() / 1000) + 600 });
  const malformedSubjectToken = await makeToken({ sub: "not-a-uuid-but-long-enough-to-look-valid" });
  const unverifiedEmailToken = await makeToken({ email_verified: "false", email_confirmed_at: null });
  const staleVerifiedClaimToken = await makeToken({ email_verified: true, email_confirmed_at: null });
  await assert.rejects(() => verifySupabaseAccessToken(expiredToken, env), /claims are invalid or expired/);
  await assert.rejects(() => verifySupabaseAccessToken(wrongAudienceToken, env), /claims are invalid or expired/);
  await assert.rejects(() => verifySupabaseAccessToken(wrongIssuerToken, env), /claims are invalid or expired/);
  await assert.rejects(() => verifySupabaseAccessToken(notYetValidToken, env), /claims are invalid or expired/);
  await assert.rejects(() => verifySupabaseAccessToken(malformedSubjectToken, env), /claims are invalid or expired/);
  assert.equal((await verifySupabaseAccessToken(unverifiedEmailToken, env)).emailVerified, false);
  assert.equal((await verifySupabaseAccessToken(staleVerifiedClaimToken, env)).emailVerified, false, "live Supabase user state must override stale verified JWT claims");
  globalThis.fetch = originalFetch;
  await assert.rejects(() => verifySupabaseAccessToken(token, { ...env, SUPABASE_JWT_SECRET: "wrong-secret" }), /signature is invalid/);
  await assert.rejects(() => verifySupabaseAccessToken("not-a-jwt", env), /Invalid platform session token/);
});

test("account API rejects absent and malformed bearer authorization before account access", async () => {
  const { getPlatformUser } = await import("../functions/api/_platform-auth.js");
  const env = { SUPABASE_URL: "https://example.supabase.co", SUPABASE_ANON_KEY: "test-publishable-key" };
  assert.equal(await getPlatformUser(new Request("https://acu.test/api/account/me"), env), null);
  await assert.rejects(
    () => getPlatformUser(new Request("https://acu.test/api/account/me", { headers: { Authorization: "Basic abc" } }), env),
    /Bearer platform session is required/
  );
});
