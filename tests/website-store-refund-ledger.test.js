import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("partial refund ledger stores tenant-scoped, idempotent refund records", async () => {
  const sql = await readFile(new URL("../migrations/0024_website_store_partial_refund_ledger.sql", import.meta.url), "utf8");
  assert.match(sql, /CREATE TABLE IF NOT EXISTS website_store_payment_refunds/);
  assert.match(sql, /project_id TEXT NOT NULL REFERENCES website_cloud_projects/);
  assert.match(sql, /order_id TEXT NOT NULL REFERENCES website_store_orders/);
  assert.match(sql, /payment_attempt_id TEXT NOT NULL REFERENCES website_store_order_payments/);
  assert.match(sql, /amount_minor INTEGER NOT NULL CHECK\(amount_minor >= 100\)/);
  assert.match(sql, /status TEXT NOT NULL DEFAULT 'requested' CHECK\(status IN \('requested','pending','processed','failed'\)\)/);
  assert.match(sql, /UNIQUE\(project_id,idempotency_key\)/);
  assert.match(sql, /idx_website_store_refunds_gateway_id/);
  assert.match(sql, /idx_website_store_refunds_order_created/);
  assert.match(sql, /idx_website_store_refunds_attempt_status/);
});
