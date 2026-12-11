import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/team-join.js";

const player = { id: 9, display_name: "Team Join Player", account_status: "active" };
const inviteCode = "ABCDEF1234567890AB";
const openTeam = {
  id: 31,
  tournament_id: 12,
  team_name: "Test Squad",
  tournament_title: "Open Test Cup",
  game_mode: "squad",
  registration_status: "open",
  tournament_status: "upcoming"
};

function makeDb({
  team = openTeam,
  registration = { id: 7 },
  existingMembership = null,
  changes = 1,
  memberCount = 2
} = {}) {
  const state = { queries: [], writes: 0, insertValues: null };
  return {
    state,
    prepare(sql) {
      state.queries.push(sql);
      return {
        bind(...values) {
          return {
            async first() {
              if (/FROM player_sessions s/.test(sql)) return player;
              if (/FROM teams t\s+JOIN tournaments tr/.test(sql)) return team;
              if (/FROM tournament_players/.test(sql)) return registration;
              if (/FROM team_members tm\s+JOIN teams t/.test(sql)) return existingMembership;
              if (/SELECT COUNT\(\*\) AS total/.test(sql)) return { total: memberCount };
              throw new Error("Unexpected first() query");
            },
            async run() {
              if (/INSERT INTO team_members/.test(sql)) {
                state.writes += 1;
                state.insertValues = values;
                return { meta: { changes } };
              }
              throw new Error("Unexpected run() query");
            }
          };
        }
      };
    }
  };
}

function request(code = inviteCode, authenticated = true) {
  const headers = { "Content-Type": "application/json" };
  if (authenticated) headers.Cookie = "nexus_player_session=test-session";
  return new Request("https://nexus.test/api/team-join", {
    method: "POST",
    headers,
    body: JSON.stringify({ inviteCode: code })
  });
}

test("team join rejects missing database and unauthenticated requests", async () => {
  const missingDb = await onRequestPost({ request: request(), env: {} });
  assert.equal(missingDb.status, 500);

  const db = makeDb();
  const response = await onRequestPost({
    request: request(inviteCode, false),
    env: { DB: db }
  });
  assert.equal(response.status, 401);
  assert.equal(db.state.queries.length, 0);
});

test("team join rejects malformed invite codes before team lookup", async () => {
  for (const code of ["", "invalid", "ABCDEF1234567890A!", "ABCDEF1234567890ABC"]) {
    const db = makeDb();
    const response = await onRequestPost({ request: request(code), env: { DB: db } });
    assert.equal(response.status, 400);
    assert.equal(db.state.writes, 0);
    assert.equal(db.state.queries.some(sql => /FROM teams t/.test(sql)), false);
  }
});

test("team join returns not found for an unknown invite code", async () => {
  const db = makeDb({ team: null });
  const response = await onRequestPost({ request: request(), env: { DB: db } });
  assert.equal(response.status, 404);
  assert.equal(db.state.writes, 0);
});

test("team join rejects unsupported mode and closed tournaments", async () => {
  for (const team of [
    { ...openTeam, game_mode: "solo" },
    { ...openTeam, registration_status: "closed" },
    { ...openTeam, tournament_status: "live" }
  ]) {
    const db = makeDb({ team });
    const response = await onRequestPost({ request: request(), env: { DB: db } });
    assert.equal(response.status, 400);
    assert.equal(db.state.writes, 0);
  }
});

test("team join requires a non-rejected tournament registration", async () => {
  const db = makeDb({ registration: null });
  const response = await onRequestPost({ request: request(), env: { DB: db } });
  assert.equal(response.status, 400);
  assert.equal(db.state.writes, 0);
});

test("team join rejects a player already assigned to a team in the tournament", async () => {
  const db = makeDb({ existingMembership: { id: 22 } });
  const response = await onRequestPost({ request: request(), env: { DB: db } });
  assert.equal(response.status, 409);
  assert.equal(db.state.writes, 0);
});

test("team join rejects full teams or concurrent membership conflicts", async () => {
  const db = makeDb({ changes: 0 });
  const response = await onRequestPost({ request: request(), env: { DB: db } });
  assert.equal(response.status, 409);
  assert.match((await response.json()).error, /full|already belong/);
  assert.equal(db.state.writes, 1);
});

test("team join atomically inserts an eligible member and returns the database member count", async () => {
  const db = makeDb({ changes: 1, memberCount: 2 });
  const response = await onRequestPost({ request: request(), env: { DB: db } });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    success: true,
    message: "You joined the team successfully.",
    team: {
      id: 31,
      tournamentId: 12,
      tournamentTitle: "Open Test Cup",
      teamName: "Test Squad",
      memberCount: 2,
      maximumMembers: 4
    }
  });
  assert.deepEqual(db.state.insertValues, [31, player.id, 31, 31, player.id, 31, player.id, 31, 31]);
  assert.equal(db.state.writes, 1);
  assert.match(db.state.queries.find(sql => /INSERT INTO team_members/.test(sql)), /ON CONFLICT\(team_id, player_id\) DO NOTHING/);
});
