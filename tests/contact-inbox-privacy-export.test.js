import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Owner Inbox reads and deletes are authenticated and scoped to one project", async () => {
  const source = await readFile(new URL("../functions/api/contact-inbox/messages.js", import.meta.url), "utf8");
  assert.match(source, /authenticateContactOwner\(env\.DB, projectId, ownerKey\)/);
  assert.match(source, /WHERE project_id = \?/);
  assert.match(source, /DELETE FROM website_contact_messages\s+WHERE id = \? AND project_id = \?/);
  assert.match(source, /SELECT id, sender_name, sender_email, message, is_read, created_at/);
  assert.doesNotMatch(source, /console\.error\([^\n]*error\?\.message/);
});

test("Owner Inbox CSV exports message fields only, paginates older messages and uses formula-safe CSV cells", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const exportOwnerInboxCSV = async () =>");
  const end = source.indexOf("const copyOwnerKey =", start);
  assert.ok(start >= 0 && end > start);
  const handler = source.slice(start, end);
  assert.match(handler, /\[\["Name", "Email", "Message", "Received At"\]/);
  assert.match(handler, /row\.map\(csvCell\)/);
  assert.match(handler, /while \(hasMore && allMessages\.length < 5000\)/);
  assert.match(handler, /fetchOwnerInboxPage\(beforeId\)/);
  assert.doesNotMatch(handler, /ownerKey|Authorization|Website ID/);
});

test("Owner Inbox UI does not claim daily cleanup while the scheduled Worker is inactive", async () => {
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /Daily scheduled cleanup requires the shared-hosting Worker, which is not active/);
  assert.doesNotMatch(source, /Expired messages are removed automatically every day/);
});

test("Contact and inbox error logs use fixed messages rather than exception text", async () => {
  const inbox = await readFile(new URL("../functions/api/contact-inbox/messages.js", import.meta.url), "utf8");
  const contact = await readFile(new URL("../functions/api/contact-submit.js", import.meta.url), "utf8");
  assert.match(inbox, /WEBSITE_CONTACT_INBOX_ERROR: request failed/);
  assert.match(contact, /WEBSITE_CONTACT_RATE_LIMIT_ERROR: rate-limit storage failed/);
  assert.match(contact, /WEBSITE_CONTACT_SUBMIT_ERROR: request failed/);
  assert.doesNotMatch(inbox, /console\.error\([^\n]*error\?\.message/);
  assert.doesNotMatch(contact, /console\.error\([^\n]*error\?\.message/);
});
