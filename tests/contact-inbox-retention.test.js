import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/contact-inbox/messages.js";
import { sha256Hex } from "../functions/api/_contact.js";

const PROJECT_A = "123e4567-e89b-42d3-a456-426614174000";
const PROJECT_B = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OWNER_KEY = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk";

function makeRequest(body, key = OWNER_KEY) {
  return new Request("https://example.test/api/contact-inbox/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify(body)
  });
}

async function makeDb() {
  const hash = await sha256Hex(OWNER_KEY);
  const owners = new Map([
    [PROJECT_A, { project_id: PROJECT_A, site_name: "Tenant A", owner_key_hash: hash }],
    [PROJECT_B, { project_id: PROJECT_B, site_name: "Tenant B", owner_key_hash: hash }]
  ]);
  const retention = new Map();
  const messages = new Map();
  const calls = [];
  const db = {
    prepare(sql) {
      const query = sql.replace(/\\s+/g, " ").trim();
      return {
        bind(...values) {
          return {
            async first() {
              calls.push({ type: "first", query, values });
              if (query.includes("FROM website_contact_owners")) return owners.get(values[0]) || null;
              if (query.includes("FROM website_contact_retention")) {
                const days = retention.get(values[0]);
                return days ? { retention_days: days } : null;
              }
              return null;
            },
            async all() {
              calls.push({ type: "all", query, values });
              if (!query.includes("FROM website_contact_messages")) return { results: [] };
              const rows = messages.get(values[0]) || [];
              const hasCursor = query.includes("AND id < ?");
              const beforeId = hasCursor ? values[1] : null;
              const limit = Number(values[hasCursor ? 2 : 1]) || 100;
              const filtered = beforeId == null ? rows : rows.filter(item => item.id < beforeId);
              return { results: filtered.slice(0, limit) };
            },
            async run() {
              calls.push({ type: "run", query, values });
              if (query.startsWith("INSERT INTO website_contact_retention")) {
                retention.set(values[0], Number(values[1]));
                return { success: true, meta: { changes: 1 } };
              }
              if (query.startsWith("DELETE FROM website_contact_messages")) {
                const [projectId, days] = values;
                const cutoff = Date.now() - Number(days) * 24 * 60 * 60 * 1000;
                const current = messages.get(projectId) || [];
                const remaining = current.filter(item => Date.parse(item.created_at) >= cutoff);
                messages.set(projectId, remaining);
                return { success: true, meta: { changes: current.length - remaining.length } };
              }
              throw new Error("Unexpected SQL in retention test: " + query);
            }
          };
        }
      };
    }
  };
  return { db, retention, messages, calls };
}

test("Owner Inbox retention accepts only 30, 90, 180 or 365 days", async () => {
  const { db, retention, calls } = await makeDb();
  for (const retentionDays of [0, 7, 29, 31, 60, 366, "90 days"]) {
    const response = await onRequestPost({
      request: makeRequest({ projectId: PROJECT_A, action: "setRetention", retentionDays }),
      env: { DB: db }
    });
    assert.equal(response.status, 400);
  }
  assert.equal(retention.has(PROJECT_A), false);
  assert.equal(calls.some(call => call.type === "run"), false);
});

test("Owner Inbox retention update deletes expired messages only for the selected tenant", async () => {
  const { db, retention, messages } = await makeDb();
  const old = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString();
  const fresh = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
  messages.set(PROJECT_A, [
    { id: 1, created_at: old, message: "expired A" },
    { id: 2, created_at: fresh, message: "fresh A" }
  ]);
  messages.set(PROJECT_B, [{ id: 3, created_at: old, message: "expired B" }]);

  const response = await onRequestPost({
    request: makeRequest({ projectId: PROJECT_A, action: "setRetention", retentionDays: 30 }),
    env: { DB: db }
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.retentionDays, 30);
  assert.equal(data.expiredDeleted, 1);
  assert.equal(retention.get(PROJECT_A), 30);
  assert.deepEqual(messages.get(PROJECT_A).map(item => item.id), [2]);
  assert.deepEqual(messages.get(PROJECT_B).map(item => item.id), [3]);
});

test("Owner Inbox defaults to 90-day retention and applies expiry only to the authenticated tenant", async () => {
  const { db, retention, messages } = await makeDb();
  const old = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString();
  const fresh = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString();
  messages.set(PROJECT_A, [
    { id: 10, created_at: old, sender_name: "Old", sender_email: "old@example.test", message: "old A", is_read: 0 },
    { id: 11, created_at: fresh, sender_name: "Fresh", sender_email: "fresh@example.test", message: "fresh A", is_read: 0 }
  ]);
  messages.set(PROJECT_B, [{ id: 12, created_at: old, message: "old B" }]);

  const response = await onRequestPost({
    request: makeRequest({ projectId: PROJECT_A }),
    env: { DB: db }
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.retentionDays, 90);
  assert.equal(data.expiredDeleted, 1);
  assert.deepEqual(messages.get(PROJECT_A).map(item => item.id), [11]);
  assert.deepEqual(messages.get(PROJECT_B).map(item => item.id), [12]);
  assert.equal(retention.has(PROJECT_A), false);
});
