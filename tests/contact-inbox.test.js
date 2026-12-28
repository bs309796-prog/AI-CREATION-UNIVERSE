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
  const messages = new Map();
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
  return { db, owners, messages };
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
  const { db, owners } = makeDb();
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
  const { db } = makeDb();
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

test("owner inbox claim rejects an already claimed project with another key", async () => {
  const { db } = makeDb();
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
  assert.equal(response.status, 409);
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

test("duplicate project inboxes remain isolated by fresh project IDs and Owner Keys", async () => {
  const { db, owners, messages } = makeDb();
  const secondProjectId = "223e4567-e89b-42d3-a456-426614174001";
  const secondOwnerKey = "9876543210ZYXWVUTSRQPONMLKJIHGFEDCBAzyxwvutsr";
  owners.set(PROJECT_ID, {
    project_id: PROJECT_ID, site_name: "Original Website",
    owner_key_hash: await sha256Hex(OWNER_KEY)
  });
  owners.set(secondProjectId, {
    project_id: secondProjectId, site_name: "Duplicated Website",
    owner_key_hash: await sha256Hex(secondOwnerKey)
  });
  messages.set(PROJECT_ID, [{ id: 1, sender_name: "Original visitor", sender_email: "original@example.com", message: "Original inbox", is_read: 0, created_at: "2026-12-26T00:00:00.000Z" }]);
  messages.set(secondProjectId, [{ id: 2, sender_name: "Copy visitor", sender_email: "copy@example.com", message: "Copy inbox", is_read: 0, created_at: "2026-12-26T00:01:00.000Z" }]);

  const originalInbox = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", { projectId: PROJECT_ID }, { Authorization: `Bearer ${OWNER_KEY}` }),
    env: { DB: db }
  });
  const duplicateInbox = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", { projectId: secondProjectId }, { Authorization: `Bearer ${secondOwnerKey}` }),
    env: { DB: db }
  });
  assert.equal(originalInbox.status, 200);
  assert.equal(duplicateInbox.status, 200);
  assert.equal((await originalInbox.json()).messages[0].message, "Original inbox");
  assert.equal((await duplicateInbox.json()).messages[0].message, "Copy inbox");

  const wrongOriginal = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", { projectId: PROJECT_ID }, { Authorization: `Bearer ${secondOwnerKey}` }),
    env: { DB: db }
  });
  const wrongDuplicate = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", { projectId: secondProjectId }, { Authorization: `Bearer ${OWNER_KEY}` }),
    env: { DB: db }
  });
  assert.equal(wrongOriginal.status, 401);
  assert.equal(wrongDuplicate.status, 401);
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

test("Owner Inbox routes expose no cross-origin CORS and still require owner authentication", async () => {
  const { db, owners, messages } = makeDb();
  const claim = await claimInbox({
    request: request("https://example.test/api/contact-inbox/claim", { projectId: PROJECT_ID, siteName: "Demo" }, {
      Origin: "https://attacker.example"
    }),
    env: { DB: db }
  });
  assert.equal(claim.status, 400);
  assert.equal(claim.headers.get("Access-Control-Allow-Origin"), null);

  const inbox = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", { projectId: PROJECT_ID }, {
      Origin: "https://attacker.example",
      Authorization: "Bearer invalid-owner-key"
    }),
    env: { DB: db }
  });
  assert.equal(inbox.status, 401);
  assert.equal(inbox.headers.get("Access-Control-Allow-Origin"), null);
  assert.equal(owners.size, 0);
  assert.equal(messages.size, 0);
});


test("duplicated project inboxes remain isolated for reads and message mutations", async () => {
  const { db, owners, messages } = makeDb();
  const originalProjectId = PROJECT_ID;
  const duplicateProjectId = "223e4567-e89b-42d3-a456-426614174000";
  const originalOwnerKey = OWNER_KEY;
  const duplicateOwnerKey = "B".repeat(43);

  owners.set(originalProjectId, {
    project_id: originalProjectId,
    site_name: "Original Website",
    owner_key_hash: await sha256Hex(originalOwnerKey)
  });
  owners.set(duplicateProjectId, {
    project_id: duplicateProjectId,
    site_name: "Duplicated Website",
    owner_key_hash: await sha256Hex(duplicateOwnerKey)
  });
  messages.set(originalProjectId, [{
    id: 7, sender_name: "Original visitor", sender_email: "original@example.test",
    message: "Original inbox message", is_read: 0, created_at: "2026-12-26T00:00:00.000Z"
  }]);
  messages.set(duplicateProjectId, [{
    id: 7, sender_name: "Duplicate visitor", sender_email: "duplicate@example.test",
    message: "Duplicate inbox message", is_read: 0, created_at: "2026-12-26T00:01:00.000Z"
  }]);

  const originalRead = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", { projectId: originalProjectId }, {
      Authorization: `Bearer ${originalOwnerKey}`
    }),
    env: { DB: db }
  });
  const duplicateRead = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", { projectId: duplicateProjectId }, {
      Authorization: `Bearer ${duplicateOwnerKey}`
    }),
    env: { DB: db }
  });
  const originalData = await originalRead.json();
  const duplicateData = await duplicateRead.json();
  assert.equal(originalRead.status, 200);
  assert.equal(duplicateRead.status, 200);
  assert.equal(originalData.siteName, "Original Website");
  assert.equal(duplicateData.siteName, "Duplicated Website");
  assert.deepEqual(originalData.messages.map(item => item.message), ["Original inbox message"]);
  assert.deepEqual(duplicateData.messages.map(item => item.message), ["Duplicate inbox message"]);

  const crossRead = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", { projectId: duplicateProjectId }, {
      Authorization: `Bearer ${originalOwnerKey}`
    }),
    env: { DB: db }
  });
  const crossMutation = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", {
      projectId: duplicateProjectId, action: "markRead", messageId: 7
    }, { Authorization: `Bearer ${originalOwnerKey}` }),
    env: { DB: db }
  });
  assert.equal(crossRead.status, 401);
  assert.equal(crossMutation.status, 401);
  assert.equal(messages.get(duplicateProjectId)[0].is_read, 0);

  const ownMutation = await loadInbox({
    request: request("https://example.test/api/contact-inbox/messages", {
      projectId: originalProjectId, action: "markRead", messageId: 7
    }, { Authorization: `Bearer ${originalOwnerKey}` }),
    env: { DB: db }
  });
  assert.equal(ownMutation.status, 200);
  assert.equal(messages.get(originalProjectId)[0].is_read, 1);
  assert.equal(messages.get(duplicateProjectId)[0].is_read, 0);
});


test("Owner Inbox read failures never log private exception details", async () => {
  const owner = {
    project_id: PROJECT_ID,
    site_name: "Private Test Inbox",
    owner_key_hash: await sha256Hex(OWNER_KEY)
  };
  const db = {
    prepare(sql) {
      const query = sql.replace(/\\s+/g, " ").trim();
      return {
        bind() {
          return {
            async first() {
              if (query.includes("FROM website_contact_owners")) return owner;
              if (query.includes("FROM website_contact_retention")) return null;
              return null;
            },
            async run() { return { success: true, meta: { changes: 0 } }; },
            async all() { throw new Error("PRIVATE_INBOX_MESSAGE_AND_CUSTOMER_EMAIL_SENTINEL"); }
          };
        }
      };
    }
  };
  const originalError = console.error;
  const logged = [];
  console.error = (...args) => logged.push(args.join(" "));
  try {
    const response = await loadInbox({
      request: request("https://example.test/api/contact-inbox/messages", { projectId: PROJECT_ID }, {
        Authorization: `Bearer ${OWNER_KEY}`
      }),
      env: { DB: db }
    });
    const data = await response.json();
    assert.equal(response.status, 500);
    assert.equal(data.error, "Could not load the contact inbox.");
    assert.deepEqual(logged, ["WEBSITE_CONTACT_INBOX_ERROR: request failed"]);
    assert.doesNotMatch(logged.join(" "), /PRIVATE_INBOX_MESSAGE_AND_CUSTOMER_EMAIL_SENTINEL/);
  } finally {
    console.error = originalError;
  }
});
