import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost as claimInbox } from "../functions/api/contact-inbox/claim.js";
import { onRequestPost as loadInbox } from "../functions/api/contact-inbox/messages.js";
import { sha256Hex } from "../functions/api/_contact.js";

const PROJECT_ID = "123e4567-e89b-42d3-a456-426614174000";
const OWNER_KEY = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk";

function request(url, body, headers = {}) {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body)
  });
}

function makeDb() {
  const owners = new Map();
  const cloudProjects = new Map();
  const messages = new Map();
  const retention = new Map();
  const db = {
    prepare(sql) {
      const query = sql.replace(/\s+/g, " ").trim();
      return {
        bind(...values) {
          return {
            async first() {
              if (query.includes("FROM website_contact_owners")) {
                return owners.get(values[0]) || null;
              }
              if (query.includes("FROM website_cloud_projects")) {
                return cloudProjects.get(values[0]) || null;
              }
              if (query.includes("FROM website_contact_retention")) {
                const days = retention.get(values[0]);
                return days ? { retention_days: days } : null;
              }
              return null;
            },
            async all() {
              if (query.includes("FROM website_contact_messages")) {
                const projectMessages = [...(messages.get(values[0]) || [])].sort((a, b) => b.id - a.id);
                const hasCursor = query.includes("AND id < ?");
                const beforeId = hasCursor ? values[1] : null;
                const limit = Number(values[hasCursor ? 2 : 1]) || 100;
                const filtered = beforeId === null ? projectMessages : projectMessages.filter(item => item.id < beforeId);
                return { results: filtered.slice(0, limit) };
              }
              return { results: [] };
            },
            async run() {
              if (query.startsWith("INSERT INTO website_contact_retention")) {
                const [projectId, retentionDays, updatedAt] = values;
                retention.set(projectId, retentionDays);
                return { success: true, meta: { changes: 1 }, updatedAt };
              }
              if (query.startsWith("DELETE FROM website_contact_messages") && query.includes("created_at <")) {
                const [projectId, retentionDays] = values;
                const cutoff = Date.now() - Number(retentionDays) * 24 * 60 * 60 * 1000;
                const existing = messages.get(projectId) || [];
                const remaining = existing.filter(message => Date.parse(message.created_at) >= cutoff);
                messages.set(projectId, remaining);
                return { success: true, meta: { changes: existing.length - remaining.length } };
              }
              if (query.startsWith("UPDATE website_contact_messages SET is_read = 1")) {
                const [messageId, projectId] = values;
                const existing = messages.get(projectId) || [];
                const item = existing.find(message => message.id === messageId);
                if (!item) return { success: true, meta: { changes: 0 } };
                item.is_read = 1;
                return { success: true, meta: { changes: 1 } };
              }
              if (query.startsWith("DELETE FROM website_contact_messages")) {
                const [messageId, projectId] = values;
                const existing = messages.get(projectId) || [];
                const remaining = existing.filter(message => message.id !== messageId);
                messages.set(projectId, remaining);
                return { success: true, meta: { changes: existing.length - remaining.length } };
              }
              if (query.startsWith("INSERT INTO website_contact_owners")) {
                const [projectId, site_name, owner_key_hash, created_at] = values;
                if (owners.has(projectId)) throw new Error("UNIQUE constraint failed");
                owners.set(projectId, { project_id: projectId, site_name, owner_key_hash, created_at });
                return { success: true };
              }
              throw new Error("Unexpected SQL: " + query);
            }
          };
        }
      };
    }
  };
  return { db, owners, cloudProjects, messages, retention };
}

test("Preview Owner Inbox claim and read routes are blocked without isolated D1", async () => {
  const claim = await claimInbox({
    request: request("https://website-studio-generation-qu.ai-creation-universe.pages.dev/api/contact-inbox/claim", {
      projectId: PROJECT_ID, ownerKey: OWNER_KEY
    }),
    env: {}
  });
  const read = await loadInbox({
    request: request("https://website-studio-generation-qu.ai-creation-universe.pages.dev/api/contact-inbox/messages", {
      projectId: PROJECT_ID
    }, { Authorization: `Bearer ${OWNER_KEY}` }),
    env: {}
  });
  assert.equal(claim.status, 503);
  assert.equal(read.status, 503);
});

test("Owner Inbox claim and message routes reject non-object JSON payloads", async () => {
  const { db } = makeDb();
  for (const payload of [null, [], "invalid", 42]) {
    const claim = await claimInbox({
      request: request("https://example.test/api/contact-inbox/claim", payload),
      env: { DB: db }
    });
    const read = await loadInbox({
      request: request("https://example.test/api/contact-inbox/messages", payload, {
        Authorization: `Bearer ${OWNER_KEY}`
      }),
      env: { DB: db }
    });
    assert.equal(claim.status, 400);
    assert.equal(read.status, 400);
  }
});

test("owner inbox claim creates a hashed owner record", async () => {
  const { db, owners, cloudProjects } = makeDb();
  cloudProjects.set(PROJECT_ID, { owner_key_hash: await sha256Hex(OWNER_KEY) });
  const response = await claimInbox({
    request: request("https://example.test/api/contact-inbox/claim", {
      projectId: PROJECT_ID, ownerKey: OWNER_KEY, siteName: "Demo Website"
    }),
    env: { DB: db }
  });
  const data = await response.json();
  assert.equal(response.status, 201);
  assert.equal(data.success, true);
  assert.equal(owners.get(PROJECT_ID).site_name, "Demo Website");
  assert.equal(owners.get(PROJECT_ID).owner_key_hash, await sha256Hex(OWNER_KEY));
  assert.notEqual(owners.get(PROJECT_ID).owner_key_hash, OWNER_KEY);
});

test("owner inbox claim is idempotent for the same private key", async () => {
  const { db, cloudProjects } = makeDb();
  cloudProjects.set(PROJECT_ID, { owner_key_hash: await sha256Hex(OWNER_KEY) });
  const body = { projectId: PROJECT_ID, ownerKey: OWNER_KEY, siteName: "Demo Website" };
  await claimInbox({ request: request("https://example.test/api/contact-inbox/claim", body), env: { DB: db } });
  const response = await claimInbox({
    request: request("https://example.test/api/contact-inbox/claim", body),
    env: { DB: db }
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
});

test("owner inbox claim rejects a key that differs from the saved cloud owner", async () => {
  const { db, cloudProjects } = makeDb();
  cloudProjects.set(PROJECT_ID, { owner_key_hash: await sha256Hex(OWNER_KEY) });
  await claimInbox({
    request: request("https://example.test/api/contact-inbox/claim", {
      projectId: PROJECT_ID, ownerKey: OWNER_KEY, siteName: "Demo Website"
    }),
    env: { DB: db }
  });
  const response = await claimInbox({
    request: request("https://example.test/api/contact-inbox/claim", {
      projectId: PROJECT_ID, ownerKey: OWNER_KEY + "different", siteName: "Other"
    }),
    env: { DB: db }
  });
  assert.equal(response.status, 401);
});


test("owner inbox claim refuses a project ID that is not backed by a saved cloud project", async () => {
  const { db, owners } = makeDb();
  const response = await claimInbox({
    request: request("https://example.test/api/contact-inbox/claim", {
      projectId: PROJECT_ID, ownerKey: OWNER_KEY
    }),
    env: { DB: db }
  });
  assert.equal(response.status, 404);
  assert.equal(owners.has(PROJECT_ID), false);
});

test("owner inbox claim rejects a key that does not match the saved cloud project", async () => {
  const { db, owners, cloudProjects } = makeDb();
  cloudProjects.set(PROJECT_ID, { owner_key_hash: await sha256Hex(OWNER_KEY) });
  const response = await claimInbox({
    request: request("https://example.test/api/contact-inbox/claim", {
      projectId: PROJECT_ID, ownerKey: OWNER_KEY + "wrong"
    }),
    env: { DB: db }
  });
  assert.equal(response.status, 401);
  assert.equal(owners.has(PROJECT_ID), false);
});

test("owner inbox returns messages only to the matching owner key", async () => {
  const { db, owners, messages } = makeDb();
  owners.set(PROJECT_ID, {
    project_id: PROJECT_ID,
    site_name: "Demo Website",
    owner_key_hash: await sha256Hex(OWNER_KEY)
  });
  messages.set(PROJECT_ID, [{
    id: 7, sender_name: "Visitor", sender_email: "visitor@example.com",
    message: "Please contact me.", is_read: 0, created_at: "2026-11-30T07:00:00.000Z"
  }]);

  const response = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", { projectId: PROJECT_ID }, {
      Authorization: `Bearer ${OWNER_KEY}`
    }),
    env: { DB: db }
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.siteName, "Demo Website");
  assert.equal(data.messages.length, 1);
  assert.equal(data.messages[0].name, "Visitor");
  assert.equal(data.messages[0].email, "visitor@example.com");
});

test("owner can mark a contact message as read", async () => {
  const { db, owners, messages } = makeDb();
  owners.set(PROJECT_ID, {
    project_id: PROJECT_ID,
    site_name: "Demo Website",
    owner_key_hash: await sha256Hex(OWNER_KEY)
  });
  messages.set(PROJECT_ID, [{
    id: 17, sender_name: "Visitor", sender_email: "visitor@example.com",
    message: "Hello", is_read: 0, created_at: "2026-12-01T00:00:00.000Z"
  }]);
  const response = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", {
      projectId: PROJECT_ID, action: "markRead", messageId: 17
    }, { Authorization: `Bearer ${OWNER_KEY}` }),
    env: { DB: db }
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(data.readMessageId, 17);
  assert.equal(messages.get(PROJECT_ID)[0].is_read, 1);
});

test("owner inbox rejects an incorrect private key", async () => {
  const { db, owners } = makeDb();
  owners.set(PROJECT_ID, {
    project_id: PROJECT_ID,
    site_name: "Demo Website",
    owner_key_hash: await sha256Hex(OWNER_KEY)
  });
  const response = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", { projectId: PROJECT_ID }, {
      Authorization: `Bearer ${OWNER_KEY}wrong`
    }),
    env: { DB: db }
  });
  assert.equal(response.status, 401);
});


test("owner can delete one contact message from their own inbox", async () => {
  const { db, owners, messages } = makeDb();
  owners.set(PROJECT_ID, {
    project_id: PROJECT_ID,
    site_name: "Demo Website",
    owner_key_hash: await sha256Hex(OWNER_KEY)
  });
  messages.set(PROJECT_ID, [
    { id: 7, sender_name: "Visitor", sender_email: "visitor@example.com", message: "Remove me", is_read: 0, created_at: "2026-11-30T07:00:00.000Z" },
    { id: 8, sender_name: "Another", sender_email: "another@example.com", message: "Keep me", is_read: 0, created_at: "2026-11-30T07:01:00.000Z" }
  ]);
  const response = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", { projectId: PROJECT_ID, action: "delete", messageId: 7 }, { Authorization: `Bearer ${OWNER_KEY}` }),
    env: { DB: db }
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.deletedMessageId, 7);
  assert.deepEqual(messages.get(PROJECT_ID).map(item => item.id), [8]);
});

test("owner inbox deletion rejects an incorrect private key", async () => {
  const { db, owners } = makeDb();
  owners.set(PROJECT_ID, {
    project_id: PROJECT_ID,
    site_name: "Demo Website",
    owner_key_hash: await sha256Hex(OWNER_KEY)
  });
  const response = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", { projectId: PROJECT_ID, action: "delete", messageId: 7 }, { Authorization: `Bearer ${OWNER_KEY}wrong` }),
    env: { DB: db }
  });
  assert.equal(response.status, 401);
});


test("owner inbox returns a bounded newest-first first page and cursor for older messages", async () => {
  const { db, owners, messages } = makeDb();
  owners.set(PROJECT_ID, {
    project_id: PROJECT_ID,
    site_name: "Paged Site",
    owner_key_hash: await sha256Hex(OWNER_KEY)
  });
  messages.set(PROJECT_ID, Array.from({ length: 5 }, (_, index) => ({
    id: index + 1,
    sender_name: "Visitor " + (index + 1),
    sender_email: "visitor" + (index + 1) + "@example.com",
    message: "Message " + (index + 1),
    is_read: 0,
    created_at: "2026-12-01T00:00:00.000Z"
  })));

  const first = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", { projectId: PROJECT_ID, limit: 2 }, {
      Authorization: `Bearer ${OWNER_KEY}`
    }),
    env: { DB: db }
  });
  const firstData = await first.json();
  assert.equal(first.status, 200);
  assert.deepEqual(firstData.messages.map(item => item.id), [5, 4]);
  assert.equal(firstData.hasMore, true);
  assert.equal(firstData.nextBeforeId, 4);

  const second = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", {
      projectId: PROJECT_ID, limit: 2, beforeId: firstData.nextBeforeId
    }, { Authorization: `Bearer ${OWNER_KEY}` }),
    env: { DB: db }
  });
  const secondData = await second.json();
  assert.equal(second.status, 200);
  assert.deepEqual(secondData.messages.map(item => item.id), [3, 2]);
  assert.equal(secondData.hasMore, true);
  assert.equal(secondData.nextBeforeId, 2);

  const third = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", {
      projectId: PROJECT_ID, limit: 2, beforeId: secondData.nextBeforeId
    }, { Authorization: `Bearer ${OWNER_KEY}` }),
    env: { DB: db }
  });
  const thirdData = await third.json();
  assert.equal(third.status, 200);
  assert.deepEqual(thirdData.messages.map(item => item.id), [1]);
  assert.equal(thirdData.hasMore, false);
  assert.equal(thirdData.nextBeforeId, null);
});

test("owner inbox rejects invalid pagination cursors", async () => {
  const { db, owners } = makeDb();
  owners.set(PROJECT_ID, {
    project_id: PROJECT_ID,
    site_name: "Paged Site",
    owner_key_hash: await sha256Hex(OWNER_KEY)
  });
  for (const beforeId of [0, -1, 1.5, "not-a-number"]) {
    const response = await loadInbox({
      request: request("https://example.test/api/contact-inbox/messages", {
        projectId: PROJECT_ID, beforeId
      }, { Authorization: `Bearer ${OWNER_KEY}` }),
      env: { DB: db }
    });
    assert.equal(response.status, 400);
  }
});


test("owner can set and persist each supported Owner Inbox retention period", async () => {
  const { db, owners, retention } = makeDb();
  owners.set(PROJECT_ID, {
    project_id: PROJECT_ID,
    site_name: "Retention Site",
    owner_key_hash: await sha256Hex(OWNER_KEY)
  });

  for (const retentionDays of [30, 90, 180, 365]) {
    const response = await loadInbox({
      request: request("https://example.test/api/contact-inbox/messages", {
        projectId: PROJECT_ID, action: "setRetention", retentionDays
      }, { Authorization: `Bearer ${OWNER_KEY}` }),
      env: { DB: db }
    });
    const data = await response.json();
    assert.equal(response.status, 200);
    assert.equal(data.success, true);
    assert.equal(data.retentionDays, retentionDays);
    assert.equal(retention.get(PROJECT_ID), retentionDays);
  }
});

test("Owner Inbox rejects unsupported retention periods without changing saved policy", async () => {
  const { db, owners, retention, messages } = makeDb();
  owners.set(PROJECT_ID, {
    project_id: PROJECT_ID,
    site_name: "Retention Site",
    owner_key_hash: await sha256Hex(OWNER_KEY)
  });
  retention.set(PROJECT_ID, 90);
  messages.set(PROJECT_ID, [{
    id: 1, sender_name: "Visitor", sender_email: "visitor@example.com",
    message: "Keep this message", is_read: 0, created_at: "2000-01-01T00:00:00.000Z"
  }]);

  for (const retentionDays of [0, 7, 29, 31, 89, 91, 180.5, 366, "90 days", null]) {
    const response = await loadInbox({
      request: request("https://example.test/api/contact-inbox/messages", {
        projectId: PROJECT_ID, action: "setRetention", retentionDays
      }, { Authorization: `Bearer ${OWNER_KEY}` }),
      env: { DB: db }
    });
    const data = await response.json();
    assert.equal(response.status, 400, String(retentionDays));
    assert.equal(data.success, false);
    assert.equal(retention.get(PROJECT_ID), 90);
    assert.equal(messages.get(PROJECT_ID).length, 1);
  }
});

test("retention cleanup deletes expired messages only for the authenticated website", async () => {
  const OTHER_PROJECT_ID = "223e4567-e89b-42d3-a456-426614174000";
  const OTHER_OWNER_KEY = "ABCDEFGHIJKLMN0123456789QRSTUVWXYZ_abcdefgh";
  const { db, owners, messages, retention } = makeDb();
  owners.set(PROJECT_ID, {
    project_id: PROJECT_ID, site_name: "Primary",
    owner_key_hash: await sha256Hex(OWNER_KEY)
  });
  owners.set(OTHER_PROJECT_ID, {
    project_id: OTHER_PROJECT_ID, site_name: "Other",
    owner_key_hash: await sha256Hex(OTHER_OWNER_KEY)
  });
  const recent = new Date().toISOString();
  messages.set(PROJECT_ID, [
    { id: 1, sender_name: "Old", sender_email: "old@example.com", message: "Expired", is_read: 0, created_at: "2000-01-01T00:00:00.000Z" },
    { id: 2, sender_name: "New", sender_email: "new@example.com", message: "Retain", is_read: 0, created_at: recent }
  ]);
  messages.set(OTHER_PROJECT_ID, [
    { id: 3, sender_name: "Other", sender_email: "other@example.com", message: "Other tenant", is_read: 0, created_at: "2000-01-01T00:00:00.000Z" }
  ]);

  const response = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", {
      projectId: PROJECT_ID, action: "setRetention", retentionDays: 30
    }, { Authorization: `Bearer ${OWNER_KEY}` }),
    env: { DB: db }
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.expiredDeleted, 1);
  assert.deepEqual(messages.get(PROJECT_ID).map(item => item.id), [2]);
  assert.deepEqual(messages.get(OTHER_PROJECT_ID).map(item => item.id), [3]);
  assert.equal(retention.get(PROJECT_ID), 30);
  assert.equal(retention.has(OTHER_PROJECT_ID), false);
});
