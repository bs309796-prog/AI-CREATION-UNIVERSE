import test from "node:test";
import assert from "node:assert/strict";
import { consumeSharedPublishQuota } from "../functions/api/_shared-publish-quota.js";

const PROJECT_ID = "123e4567-e89b-42d3-a456-426614174000";

function makeDb() {
  const rows = new Map();
  return {
    rows,
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() {
              const [hash, window, updatedAt, limit] = values;
              const key = `${hash}:${window}`;
              const current = rows.get(key);
              if (sql.includes("INSERT INTO website_shared_publish_limits")) {
                if (!current) {
                  rows.set(key, { request_count: 1, updated_at: updatedAt });
                  return { request_count: 1 };
                }
                if (current.request_count < limit) {
                  current.request_count += 1;
                  current.updated_at = updatedAt;
                  return { request_count: current.request_count };
                }
                return null;
              }
              return current || null;
            }
          };
        }
      };
    }
  };
}

test("shared publish quota permits five publishes per project per UTC hour", async () => {
  const db = makeDb();
  const now = new Date("2026-12-01T10:15:00.000Z");
  let result;
  for (let i = 0; i < 5; i++) {
    result = await consumeSharedPublishQuota({ db, projectId: PROJECT_ID, salt: "test", now });
    assert.equal(result.allowed, true);
  }
  assert.equal(result.remaining, 0);
  assert.equal(db.rows.size, 1);
});

test("shared publish quota blocks the sixth publish without incrementing the counter", async () => {
  const db = makeDb();
  const now = new Date("2026-12-01T10:15:00.000Z");
  for (let i = 0; i < 5; i++) {
    await consumeSharedPublishQuota({ db, projectId: PROJECT_ID, salt: "test", now });
  }
  const blocked = await consumeSharedPublishQuota({ db, projectId: PROJECT_ID, salt: "test", now });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 2700);
  assert.equal([...db.rows.values()][0].request_count, 5);
});

test("shared publish quota isolates projects using hashed identifiers", async () => {
  const db = makeDb();
  const now = new Date("2026-12-01T10:15:00.000Z");
  await consumeSharedPublishQuota({ db, projectId: PROJECT_ID, salt: "test", now });
  await consumeSharedPublishQuota({ db, projectId: "123e4567-e89b-42d3-a456-426614174001", salt: "test", now });
  assert.equal(db.rows.size, 2);
  for (const key of db.rows.keys()) assert.match(key.split(":")[0], /^[a-f0-9]{64}$/);
});

test("shared publish quota resets at the next UTC hour", async () => {
  const db = makeDb();
  const first = await consumeSharedPublishQuota({ db, projectId: PROJECT_ID, salt: "test", now: new Date("2026-12-01T10:59:00.000Z") });
  const nextHour = await consumeSharedPublishQuota({ db, projectId: PROJECT_ID, salt: "test", now: new Date("2026-12-01T11:01:00.000Z") });
  assert.equal(first.allowed, true);
  assert.equal(nextHour.allowed, true);
  assert.equal(db.rows.size, 2);
});

test("shared publish quota fails closed when D1 is unavailable", async () => {
  const result = await consumeSharedPublishQuota({ db: null, projectId: PROJECT_ID, salt: "test" });
  assert.equal(result.allowed, false);
  assert.equal(result.unavailable, true);
});
