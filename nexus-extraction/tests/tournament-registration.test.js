import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/register.js";

function makeRequest(body) {
  return new Request("https://nexus.test/api/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

const valid = {
  playerName: "Test Player",
  email: "PLAYER@EXAMPLE.TEST",
  gamingUsername: "TestGamer",
  gameName: "Free Fire",
  mobileNumber: "9876543210"
};

function fakeDb() {
  const state = { sql: "", values: [], calls: 0 };
  return {
    state,
    prepare(sql) {
      state.sql = sql;
      return {
        bind(...values) {
          state.values = values;
          return {
            async run() {
              state.calls += 1;
              return { meta: { last_row_id: 42 } };
            }
          };
        }
      };
    }
  };
}

test("public tournament registration rejects missing fields without writing", async () => {
  const db = fakeDb();
  const response = await onRequestPost({
    request: makeRequest({ ...valid, gamingUsername: " " }),
    env: { DB: db }
  });
  assert.equal(response.status, 400);
  assert.equal(db.state.calls, 0);
});

test("public tournament registration rejects malformed email and oversized fields", async () => {
  for (const body of [
    { ...valid, email: "not-an-email" },
    { ...valid, playerName: "x".repeat(101) },
    { ...valid, email: "x".repeat(255) },
    { ...valid, mobileNumber: "1".repeat(21) }
  ]) {
    const db = fakeDb();
    const response = await onRequestPost({ request: makeRequest(body), env: { DB: db } });
    assert.equal(response.status, 400);
    assert.equal(db.state.calls, 0);
  }
});

test("public tournament registration normalizes email and inserts only validated values", async () => {
  const db = fakeDb();
  const response = await onRequestPost({ request: makeRequest(valid), env: { DB: db } });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    success: true,
    message: "Tournament registration submitted successfully!",
    registrationId: 42
  });
  assert.match(db.state.sql, /INSERT INTO tournament_registrations/);
  assert.deepEqual(db.state.values, [
    "Test Player", "player@example.test", "TestGamer", "Free Fire", "9876543210"
  ]);
  assert.equal(db.state.calls, 1);
});

test("public tournament registration fails closed when DB binding is missing", async () => {
  const response = await onRequestPost({ request: makeRequest(valid), env: {} });
  assert.equal(response.status, 500);
  assert.equal((await response.json()).success, false);
});
