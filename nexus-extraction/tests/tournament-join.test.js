import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/tournament-join.js";

const player = {
  id: 9,
  display_name: "Tournament Test Player",
  email: "player@example.test",
  gaming_username: "TournamentPlayer",
  game_name: "Free Fire",
  mobile_number: "0000000000",
  account_status: "active"
};

function makeDb({ tournament = null, existing = null, changes = 1 } = {}) {
  const state = { queries: [], insertValues: null, writes: 0 };
  return {
    state,
    prepare(sql) {
      state.queries.push(sql);
      return {
        bind(...values) {
          return {
            async first() {
              if (/FROM player_sessions s/.test(sql)) return player;
              if (/FROM tournaments/.test(sql)) return tournament;
              if (/FROM tournament_players/.test(sql)) return existing;
              throw new Error("Unexpected first() query");
            },
            async run() {
              if (/INSERT INTO tournament_players/.test(sql)) {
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

function request(body, authenticated = true) {
  const headers = { "Content-Type": "application/json" };
  if (authenticated) headers.Cookie = "nexus_player_session=test-session";
  return new Request("https://nexus.test/api/tournament-join", {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });
}

const openTournament = {
  id: 12,
  title: "Open Test Cup",
  registration_status: "open",
  tournament_status: "upcoming",
  max_participants: 50
};

test("tournament join rejects missing database and unauthenticated requests", async () => {
  const missingDb = await onRequestPost({ request: request({ tournamentId: 12 }), env: {} });
  assert.equal(missingDb.status, 500);

  const db = makeDb({ tournament: openTournament });
  const unauthenticated = await onRequestPost({
    request: request({ tournamentId: 12 }, false),
    env: { DB: db }
  });
  assert.equal(unauthenticated.status, 401);
  assert.equal(db.state.queries.length, 0);
});

test("tournament join rejects invalid IDs before tournament lookup", async () => {
  for (const tournamentId of [0, -1, 1.5, "not-a-number"]) {
    const db = makeDb({ tournament: openTournament });
    const response = await onRequestPost({
      request: request({ tournamentId }),
      env: { DB: db }
    });
    assert.equal(response.status, 400);
    assert.equal(db.state.writes, 0);
    assert.equal(db.state.queries.filter(sql => /FROM tournaments/.test(sql)).length, 0);
  }
});

test("tournament join returns not found when tournament does not exist", async () => {
  const db = makeDb({ tournament: null });
  const response = await onRequestPost({
    request: request({ tournamentId: 404 }),
    env: { DB: db }
  });
  assert.equal(response.status, 404);
  assert.equal(db.state.writes, 0);
});

test("tournament join rejects closed or non-upcoming tournaments", async () => {
  for (const tournament of [
    { ...openTournament, registration_status: "closed" },
    { ...openTournament, tournament_status: "live" }
  ]) {
    const db = makeDb({ tournament });
    const response = await onRequestPost({
      request: request({ tournamentId: 12 }),
      env: { DB: db }
    });
    assert.equal(response.status, 400);
    assert.equal(db.state.writes, 0);
  }
});

test("tournament join rejects an existing player registration", async () => {
  const db = makeDb({ tournament: openTournament, existing: { id: 88 } });
  const response = await onRequestPost({
    request: request({ tournamentId: 12 }),
    env: { DB: db }
  });
  assert.equal(response.status, 409);
  assert.equal(db.state.writes, 0);
});

test("tournament join reports full or concurrently closed registration when conditional insert changes no rows", async () => {
  const db = makeDb({ tournament: openTournament, changes: 0 });
  const response = await onRequestPost({
    request: request({ tournamentId: 12 }),
    env: { DB: db }
  });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /full or closed/);
  assert.equal(db.state.writes, 1);
});

test("tournament join inserts a pending registration for an eligible player", async () => {
  const db = makeDb({ tournament: openTournament, changes: 1 });
  const response = await onRequestPost({
    request: request({ tournamentId: 12 }),
    env: { DB: db }
  });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), {
    success: true,
    message: "Tournament registration submitted.",
    tournamentId: 12,
    registrationStatus: "pending"
  });
  assert.deepEqual(db.state.insertValues, [12, player.id, 12, 12, 12]);
  assert.equal(db.state.writes, 1);
});
