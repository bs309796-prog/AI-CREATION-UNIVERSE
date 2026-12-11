import test from "node:test";
import assert from "node:assert/strict";
import {
  createSalt,
  hashPassword,
  hashToken,
  createSession,
  getPlayer,
  publicPlayer,
  clearSessionCookie
} from "../functions/api/player/_auth.js";

function fakeDatabase(player = null) {
  const stored = { tokenHash: null, playerId: null, expiresAt: null };
  return {
    stored,
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async run() {
              stored.playerId = values[0];
              stored.tokenHash = values[1];
              stored.expiresAt = values[2];
              return { meta: { changes: 1 } };
            },
            async first() {
              if (!stored.tokenHash || values[0] !== stored.tokenHash) return null;
              if (stored.expiresAt <= values[1]) return null;
              return player;
            }
          };
        }
      };
    }
  };
}

test("player password hashes are salted and repeatable for the same salt", async () => {
  const salt = createSalt();
  const first = await hashPassword("strong-test-password", salt);
  const second = await hashPassword("strong-test-password", salt);
  const otherSalt = createSalt();
  const third = await hashPassword("strong-test-password", otherSalt);
  assert.equal(first, second);
  assert.notEqual(first, third);
});

test("player session stores only a SHA-256 token hash and issues a secure cookie", async () => {
  const db = fakeDatabase();
  const cookieHeaders = await createSession(db, 42);
  const cookie = cookieHeaders["Set-Cookie"];
  const token = cookie.match(/nexus_player_session=([^;]+)/)?.[1];
  assert.ok(token);
  assert.equal(db.stored.playerId, 42);
  assert.equal(db.stored.tokenHash, await hashToken(token));
  assert.notEqual(db.stored.tokenHash, token);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Path=\/api/);
});

test("player session resolves the active player and rejects missing or expired sessions", async () => {
  const player = {
    id: 42,
    display_name: "Test Player",
    email: "player@example.test",
    gaming_username: "Player42",
    game_name: "Free Fire",
    mobile_number: "0000000000",
    avatar_url: null,
    bio: null,
    account_status: "active"
  };
  const db = fakeDatabase(player);
  const cookieHeaders = await createSession(db, player.id);
  const cookie = cookieHeaders["Set-Cookie"].split(";")[0];
  const request = new Request("https://nexus.test/api/player/me", {
    headers: { Cookie: cookie }
  });
  assert.deepEqual(await getPlayer(request, db), player);
  assert.equal(await getPlayer(new Request("https://nexus.test/api/player/me"), db), null);
  db.stored.expiresAt = "2000-01-01T00:00:00.000Z";
  assert.equal(await getPlayer(request, db), null);
});

test("public player serialization excludes password and account internals", () => {
  const safe = publicPlayer({
    id: 7,
    display_name: "Safe Player",
    email: "safe@example.test",
    gaming_username: "safe7",
    game_name: "Free Fire",
    mobile_number: "0000000000",
    avatar_url: null,
    bio: "hello",
    password_hash: "must-not-leak",
    password_salt: "must-not-leak",
    account_status: "active"
  });
  assert.equal(safe.displayName, "Safe Player");
  assert.equal("password_hash" in safe, false);
  assert.equal("password_salt" in safe, false);
  assert.equal("account_status" in safe, false);
});

test("player logout cookie clears the isolated Nexus session", () => {
  const cookie = clearSessionCookie()["Set-Cookie"];
  assert.match(cookie, /^nexus_player_session=/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /Max-Age=0/);
});
