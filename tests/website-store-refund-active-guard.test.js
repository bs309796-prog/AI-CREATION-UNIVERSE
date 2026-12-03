import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("partial refund ledger permits only one unresolved refund per payment attempt", async () => {
  const sql = await readFile(new URL("../migrations/0025_website_store_refund_active_guard.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS idx_website_store_refunds_one_active_per_attempt/);
  assert.match(sql, /ON website_store_payment_refunds\(project_id,payment_attempt_id\)/);
  assert.match(sql, /WHERE status IN \('requested','pending'\)/);
});
