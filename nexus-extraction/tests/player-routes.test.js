import test from "node:test";
import assert from "node:assert/strict";
import { hashPassword } from "../functions/api/player/_auth.js";
import { onRequestPost as login } from "../functions/api/player/login.js";
import { onRequestPost as signup } from "../functions/api/player/signup.js";

function request(body) {
  return new Request("https://nexus.test/api/player/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

async function playerRecord(password, status = "active") {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const passwordSalt = btoa(String.fromCharCode(...salt));
  return {
    id: 17,
    display_name: "Route Test Player",
    email: "player@example.test",
    gaming_username: "RoutePlayer",
    game_name: "Free Fire",
    mobile_number: "0000000000",
    avatar_url: null,
    bio: null,
    account_status: status,
    password_salt: passwordSalt,
    password_hash: await hashPassword(password, salt)
  };
}

function loginDatabase(player) {
  const state = { sessionInserted: false, sessionPlayerId: null };
  return {
    state,
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() {
              assert.match(sql, /SELECT \* FROM players/);
              assert.equal(values[0], "player@example.test");
              return player;
            },
            async run() {
              assert.match(sql, /INSERT INTO player_sessions/);
              state.sessionInserted = true;
              state.sessionPlayerId = values[0];
              return { meta: { changes: 1 } };
            }
          };
        }
      };
    }
  };
}

test("player login rejects missing email or password before database lookup", async () => {
  for (const body of [{ email: "" }, { password: "" }]) {
    const response = await login({ request: request(body), env: { DB: loginDatabase(null) } });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).success, false);
  }
});

test("player login rejects unknown, inactive and incorrect-password accounts without a session", async () => {
  const valid = await playerRecord("correct-password");
  for (const player of [null, { ...valid, account_status: "suspended" }, valid]) {
    const db = loginDatabase(player);
    const password = player === valid ? "wrong-password" : "correct-password";
    const response = await login({
      request: request({ email: " PLAYER@example.test ", password }),
      env: { DB: db }
    });
    assert.equal(response.status, 401);
    assert.equal(response.headers.get("Set-Cookie"), null);
    assert.equal(db.state.sessionInserted, false);
  }
});

test("player login normalizes email, issues a Nexus-only session and returns no password internals", async () => {
  const player = await playerRecord("correct-password");
  const db = loginDatabase(player);
  const response = await login({
    request: request({ email: " PLAYER@example.test ", password: "correct-password" }),
    env: { DB: db }
  });
  assert.equal(response.status, 200);
  assert.equal(db.state.sessionInserted, true);
  assert.equal(db.state.sessionPlayerId, player.id);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.player.email, player.email);
  assert.equal("password_hash" in body.player, false);
  assert.equal("password_salt" in body.player, false);
  assert.match(response.headers.get("Set-Cookie") || "", /^nexus_player_session=/);
});

test("player signup rejects missing fields, invalid email and weak passwords", async () => {
  const cases = [
    [{ displayName: "", email: "a@example.test", password: "long-password" }, 400],
    [{ displayName: "Test", email: "not-an-email", password: "long-password" }, 400],
    [{ displayName: "Test", email: "a@example.test", password: "short" }, 400]
  ];
  for (const [body, status] of cases) {
    const response = await signup({
      request: new Request("https://nexus.test/api/player/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      }),
      env: { DB: {} }
    });
    assert.equal(response.status, status);
    assert.equal((await response.json()).success, false);
  }
});

test("player signup fails closed when database binding is absent", async () => {
  const response = await signup({
    request: new Request("https://nexus.test/api/player/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: "Test", email: "a@example.test", password: "long-password" })
    }),
    env: {}
  });
  assert.equal(response.status, 500);
  assert.equal((await response.json()).success, false);
});
