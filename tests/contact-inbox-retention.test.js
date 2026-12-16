import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost as loadInbox } from "../functions/api/contact-inbox/messages.js";
import { sha256Hex } from "../functions/api/_contact.js";

const PROJECT_ID = "123e4567-e89b-42d3-a456-426614174000";
const OWNER_KEY = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk";

function makeRequest(body) {
  return new Request("https://example.test/api/contact-inbox/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OWNER_KEY}`
    },
    body: JSON.stringify(body)
  });
}

async function makeDb({ cleanupChanges = 3, retentionDays = null } = {}) {
  const owner = {
    project_id: PROJECT_ID,
    site_name: "Retention Test Site",
    owner_key_hash: await sha256Hex(OWNER_KEY)
  };
  const state = { retentionDays, cleanupChanges, statements: [] };
  const db = {
    prepare(sql) {
      const normalized = sql.replace(/\\s+/g, " ").trim();
      return {
        bind(...values) {
          return {
            async first() {
              state.statements.push({ kind: "first", sql: normalized, values });
              if (normalized.includes("FROM website_contact_owners")) return owner;
              if (normalized.includes("FROM website_contact_retention")) {
                return state.retentionDays == null ? null : { retention_days: state.retentionDays };
              }
              return null;
            },
            async run() {
              state.statements.push({ kind: "run", sql: normalized, values });
              if (normalized.startsWith("INSERT INTO website_contact_retention")) {
                state.retentionDays = values[1];
                return { success: true, meta: { changes: 1 } };
              }
              if (normalized.startsWith("DELETE FROM website_contact_messages")) {
                return { success: true, meta: { changes: state.cleanupChanges } };
              }
              throw new Error("Unexpected SQL: " + normalized);
            },
            async all() {
              state.statements.push({ kind: "all", sql: normalized, values });
              return { results: [] };
            }
          };
        }
      };
    }
  };
  return { db, state };
}

test("owner can set each supported contact-message retention period", async () => {
  for (const days of [30, 90, 180, 365]) {
    const { db, state } = await makeDb();
    const response = await loadInbox({
      request: makeRequest({ projectId: PROJECT_ID, action: "setRetention", retentionDays: days }),
      env: { DB: db }
    });
    const data = await response.json();

    assert.equal(response.status, 200);
    assert.equal(data.success, true);
    assert.equal(data.retentionDays, days);
    assert.equal(data.expiredDeleted, 3);
    assert.equal(state.retentionDays, days);
    assert.ok(state.statements.some(item => item.sql.includes("ON CONFLICT(project_id) DO UPDATE")));
    const cleanup = state.statements.find(item => item.sql.startsWith("DELETE FROM website_contact_messages"));
    assert.ok(cleanup, "retention update must run expiry cleanup");
    assert.match(cleanup.sql, /WHERE project_id = \\?/);
    assert.deepEqual(cleanup.values, [PROJECT_ID, days], "cleanup must be scoped to this website and its selected retention period");
    assert.ok(state.statements.some(item => item.sql.includes("created_at < strftime")));
  }
});

test("owner cannot set an unsupported or malformed retention period", async () => {
  for (const retentionDays of [0, 7, 29, 31, 89, 91, 180.5, -30, "forever", null]) {
    const { db, state } = await makeDb();
    const response = await loadInbox({
      request: makeRequest({ projectId: PROJECT_ID, action: "setRetention", retentionDays }),
      env: { DB: db }
    });
    const data = await response.json();

    assert.equal(response.status, 400, String(retentionDays));
    assert.equal(data.success, false);
    assert.equal(state.retentionDays, null);
    assert.equal(state.statements.some(item => item.sql.startsWith("INSERT INTO website_contact_retention")), false);
    assert.equal(state.statements.some(item => item.sql.startsWith("DELETE FROM website_contact_messages")), false);
  }
});

test("inbox cleanup uses the saved retention period and reports deleted expired messages", async () => {
  const { db, state } = await makeDb({ cleanupChanges: 2, retentionDays: 180 });
  const response = await loadInbox({
    request: makeRequest({ projectId: PROJECT_ID }),
    env: { DB: db }
  });
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.retentionDays, 180);
  assert.equal(data.expiredDeleted, 2);
  const cleanup = state.statements.find(item => item.sql.startsWith("DELETE FROM website_contact_messages"));
  assert.ok(cleanup);
  assert.deepEqual(cleanup.values, [PROJECT_ID, 180]);
});

test("inbox cleanup defaults to 90 days when no retention preference exists", async () => {
  const { db, state } = await makeDb({ cleanupChanges: 0 });
  const response = await loadInbox({
    request: makeRequest({ projectId: PROJECT_ID }),
    env: { DB: db }
  });
  const data = await response.json();

  assert.equal(response.status, 200);
  assert.equal(data.retentionDays, 90);
  assert.equal(data.expiredDeleted, 0);
  const cleanup = state.statements.find(item => item.sql.startsWith("DELETE FROM website_contact_messages"));
  assert.ok(cleanup);
  assert.deepEqual(cleanup.values, [PROJECT_ID, 90]);
});

test("retention changes require a valid authenticated owner", async () => {
  const { db, state } = await makeDb();
  const response = await loadInbox({
    request: new Request("https://example.test/api/contact-inbox/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${OWNER_KEY}wrong` },
      body: JSON.stringify({ projectId: PROJECT_ID, action: "setRetention", retentionDays: 30 })
    }),
    env: { DB: db }
  });
  const data = await response.json();

  assert.equal(response.status, 401);
  assert.equal(data.success, false);
  assert.equal(state.statements.some(item => item.sql.startsWith("INSERT INTO website_contact_retention")), false);
});
