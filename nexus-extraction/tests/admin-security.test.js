import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL("..", import.meta.url)), "functions", "api", "admin");

test("admin login fails closed when ADMIN_PASSWORD is not configured", async () => {
  const { onRequestPost } = await import("../functions/api/admin/login.js");
  const response = await onRequestPost({
    request: new Request("https://nexus.test/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: "anything" })
    }),
    env: {}
  });
  assert.equal(response.status, 500);
  assert.equal((await response.json()).success, false);
});

test("admin login rejects an incorrect password without issuing a session cookie", async () => {
  const { onRequestPost } = await import("../functions/api/admin/login.js");
  const response = await onRequestPost({
    request: new Request("https://nexus.test/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: "wrong-password" })
    }),
    env: { ADMIN_PASSWORD: "expected-password" }
  });
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("Set-Cookie"), null);
});

test("admin verification rejects missing and malformed session cookies", async () => {
  const { onRequestGet } = await import("../functions/api/admin/verify.js");
  for (const cookie of [null, "nexus_admin_session=broken.token.extra"]) {
    const headers = cookie ? { Cookie: cookie } : {};
    const response = await onRequestGet({
      request: new Request("https://nexus.test/api/admin/verify", { headers }),
      env: { ADMIN_PASSWORD: "expected-password" }
    });
    assert.equal(response.status, 401);
    assert.equal((await response.json()).success, false);
  }
});

test("every admin API route uses the isolated admin session and password secret", () => {
  const files = readdirSync(root).filter(name => name.endsWith(".js") && !["login.js", "logout.js"].includes(name));
  assert.ok(files.length >= 4, "Expected multiple protected admin routes");
  for (const name of files) {
    const source = readFileSync(join(root, name), "utf8");
    assert.match(source, /nexus_admin_session/, name);
    assert.match(source, /ADMIN_PASSWORD/, name);
    assert.match(source, /401/, name);
  }
});

test("admin login cookie is HttpOnly, Secure, strict same-site and API-scoped", async () => {
  const { onRequestPost } = await import("../functions/api/admin/login.js");
  const response = await onRequestPost({
    request: new Request("https://nexus.test/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: "expected-password" })
    }),
    env: { ADMIN_PASSWORD: "expected-password" }
  });
  assert.equal(response.status, 200);
  const cookie = response.headers.get("Set-Cookie") || "";
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Path=\/api\/admin/);
  assert.match(cookie, /Max-Age=3600/);
});
