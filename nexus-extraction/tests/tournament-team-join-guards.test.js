import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost as joinTournament } from "../functions/api/tournament-join.js";
import { onRequestPost as joinTeam } from "../functions/api/team-join.js";

const player = {
  id: 9,
  display_name: "API Test Player",
  email: "api@example.test",
  gaming_username: "ApiPlayer",
  game_name: "Free Fire",
  mobile_number: "0000000000",
  account_status: "active"
};

function dbForPlayer() {
  const state = { queries: [] };
  return {
    state,
    prepare(sql) {
      state.queries.push(sql);
      return {
        bind() {
          return {
            async first() {
              if (/FROM player_sessions s/.test(sql)) return player;
              throw new Error("Unexpected database lookup in validation test");
            }
          };
        }
      };
    }
  };
}

function post(url, body, cookie) {
  const headers = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  return new Request(url, { method: "POST", headers, body: JSON.stringify(body) });
}

test("tournament join rejects unauthenticated requests before reading request data", async () => {
  const db = { prepare() { throw new Error("Database must not be queried without a session"); } };
  const response = await joinTournament({
    request: post("https://nexus.test/api/tournament-join", { tournamentId: 1 }),
    env: { DB: db }
  });
  assert.equal(response.status, 401);
  assert.equal((await response.json()).success, false);
});

test("tournament join rejects invalid IDs after player authentication", async () => {
  for (const tournamentId of [0, -1, 1.5, "not-a-number"]) {
    const db = dbForPlayer();
    const response = await joinTournament({
      request: post("https://nexus.test/api/tournament-join", { tournamentId }, "nexus_player_session=test-session"),
      env: { DB: db }
    });
    assert.equal(response.status, 400);
    assert.equal(db.state.queries.length, 1);
  }
});

test("team join requires player authentication before invite validation", async () => {
  const db = { prepare() { throw new Error("Database must not be queried without a session"); } };
  const response = await joinTeam({
    request: post("https://nexus.test/api/team-join", { inviteCode: "ABC" }),
    env: { DB: db }
  });
  assert.equal(response.status, 401);
  assert.equal((await response.json()).success, false);
});

test("team join rejects malformed invite codes after player authentication", async () => {
  const db = dbForPlayer();
  const response = await joinTeam({
    request: post("https://nexus.test/api/team-join", { inviteCode: "invalid-code" }, "nexus_player_session=test-session"),
    env: { DB: db }
  });
  assert.equal(response.status, 400);
  assert.equal(db.state.queries.length, 1);
});
