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

test("integration UI explains public Supabase keys, RLS and server-only REST credentials", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.ok(source.includes("This key is public by design and will be included in exported website code."));
  assert.ok(source.includes("Enable Supabase Row Level Security (RLS) and write strict policies for every exposed table."));
  assert.ok(source.includes("Never enter a service_role key or database password here."));
  assert.ok(source.includes("Configure private API credentials on your own server/Worker; do not put secret keys in Website Studio or custom JavaScript."));
  assert.ok(source.includes("safeSupabasePublicKey(input.integrations?.supabase?.anonKey)"));
  assert.ok(source.includes("safeSupabasePublicKey(website.integrations?.supabase?.anonKey)"));
});

test("public account configuration exposes only Supabase URL and browser-safe anon key", async () => {
  const response = await getPublicAccountConfig({
    env: {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_ANON_KEY: "sb_publishable_" + "A".repeat(32),
      SUPABASE_JWT_SECRET: "DO_NOT_EXPOSE_JWT_SECRET",
      SUPABASE_SERVICE_ROLE_KEY: "DO_NOT_EXPOSE_SERVICE_ROLE"
    }
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(Object.keys(body).sort(), [
    "configured", "hasSupabaseAnonKey", "hasSupabaseUrl", "success", "supabaseAnonKey", "supabaseUrl"
  ]);
  assert.doesNotMatch(JSON.stringify(body), /DO_NOT_EXPOSE_JWT_SECRET|DO_NOT_EXPOSE_SERVICE_ROLE/);
});
