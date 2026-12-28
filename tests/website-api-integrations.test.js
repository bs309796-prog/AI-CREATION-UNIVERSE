import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { safeSupabasePublicKey } from "../src/studio/website-api-integrations.js";
import { onRequestGet as getPublicAccountConfig } from "../functions/api/account/config.js";

function base64url(value) {
  return btoa(value).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function legacyKey(role) {
  return [
    base64url(JSON.stringify({ alg: "HS256", typ: "JWT" })),
    base64url(JSON.stringify({ role, iss: "supabase" })),
    "signature"
  ].join(".");
}

test("Supabase browser integration accepts new publishable keys and legacy anon JWTs", () => {
  const publishable = "sb_publishable_" + "A".repeat(32);
  const anon = legacyKey("anon");
  assert.equal(safeSupabasePublicKey(publishable), publishable);
  assert.equal(safeSupabasePublicKey(anon), anon);
});

test("Supabase browser integration rejects secret keys and legacy service_role JWTs", () => {
  assert.equal(safeSupabasePublicKey("sb_secret_" + "S".repeat(32)), "");
  assert.equal(safeSupabasePublicKey(legacyKey("service_role")), "");
  assert.equal(safeSupabasePublicKey(legacyKey("authenticated")), "");
  assert.equal(safeSupabasePublicKey("not-a-supabase-key"), "");
});

test("Supabase public key validation rejects malformed and oversized values", () => {
  for (const value of [null, {}, "", "a.b.c", "x".repeat(1201)]) {
    assert.equal(safeSupabasePublicKey(value), "");
  }
});

test("Website Studio sanitizes stored keys and exports only validated public Supabase keys", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /import \{ safeSupabasePublicKey \} from "\.\/studio\/website-api-integrations\.js"/);
  assert.match(source, /anonKey: safeSupabasePublicKey\(input\.integrations\?\.supabase\?\.anonKey\)/);
  assert.match(source, /const supabaseAnonKey = safeSupabasePublicKey\(website\.integrations\?\.supabase\?\.anonKey\)/);
});


test("account config endpoint returns browser-public auth values and omits server-only secrets", async () => {
  const response = await getPublicAccountConfig({
    env: {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_ANON_KEY: "sb_publishable_public-test-key",
      SUPABASE_JWT_SECRET: "PRIVATE_JWT_SECRET_SENTINEL",
      SUPABASE_SERVICE_ROLE_KEY: "PRIVATE_SERVICE_ROLE_SENTINEL"
    }
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.supabaseUrl, "https://example.supabase.co");
  assert.equal(body.supabaseAnonKey, "sb_publishable_public-test-key");
  assert.equal(body.configured, true);
  assert.doesNotMatch(JSON.stringify(body), /PRIVATE_JWT_SECRET_SENTINEL|PRIVATE_SERVICE_ROLE_SENTINEL/);
  assert.deepEqual(Object.keys(body).sort(), [
    "configured", "hasSupabaseAnonKey", "hasSupabaseUrl", "success", "supabaseAnonKey", "supabaseUrl"
  ]);
});
