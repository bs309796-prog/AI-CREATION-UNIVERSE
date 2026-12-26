import test from "node:test";
import assert from "node:assert/strict";
import { consumeGenerationQuota } from "../functions/api/_generation-quota.js";

function makeRequest(ip) {
  return new Request("https://example.test/api/generate", {
    method: "POST",
    headers: ip ? { "CF-Connecting-IP": ip } : {}
  });
}

function makeDb() {
  const rows = new Map();
  return {
    rows,
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() {
              if (sql.includes("INSERT INTO website_generation_limits")) {
                const [hash, day, updatedAt, limit] = values;
                const key = `${hash}:${day}`;
                const current = rows.get(key);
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
              const [hash, day] = values;
              return rows.get(`${hash}:${day}`) || null;
            }
          };
        }
      };
    }
  };
}

test("daily generation quota permits the configured number of requests", async () => {
  const db = makeDb();
  const now = new Date("2026-11-30T10:00:00.000Z");
  let result;
  for (let i = 0; i < 10; i++) {
    result = await consumeGenerationQuota({ db, request: makeRequest("203.0.113.10"), salt: "test", now });
    assert.equal(result.allowed, true);
  }
  assert.equal(result.remaining, 0);
});

test("daily generation quota blocks the next request without incrementing beyond the limit", async () => {
  const db = makeDb();
  const now = new Date("2026-11-30T10:00:00.000Z");
  for (let i = 0; i < 10; i++) {
    await consumeGenerationQuota({ db, request: makeRequest("203.0.113.11"), salt: "test", now });
  }
  const blocked = await consumeGenerationQuota({ db, request: makeRequest("203.0.113.11"), salt: "test", now });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 50400);
  assert.equal([...db.rows.values()][0].request_count, 10);
});

test("daily generation quota isolates different client IP hashes", async () => {
  const db = makeDb();
  const now = new Date("2026-11-30T10:00:00.000Z");
  const first = await consumeGenerationQuota({ db, request: makeRequest("203.0.113.12"), salt: "test", now });
  const second = await consumeGenerationQuota({ db, request: makeRequest("203.0.113.13"), salt: "test", now });
  assert.equal(first.allowed, true);
  assert.equal(second.allowed, true);
  assert.equal(db.rows.size, 2);
  for (const key of db.rows.keys()) assert.match(key.split(":")[0], /^[a-f0-9]{64}$/);
});

test("daily generation quota uses the next UTC day as its reset window", async () => {
  const db = makeDb();
  const first = await consumeGenerationQuota({ db, request: makeRequest("203.0.113.14"), salt: "test", now: new Date("2026-11-30T23:59:00.000Z") });
  const nextDay = await consumeGenerationQuota({ db, request: makeRequest("203.0.113.14"), salt: "test", now: new Date("2026-12-01T00:01:00.000Z") });
  assert.equal(first.allowed, true);
  assert.equal(nextDay.allowed, true);
  assert.equal(db.rows.size, 2);
});

test("daily generation quota fails closed when D1 is unavailable", async () => {
  const result = await consumeGenerationQuota({ db: null, request: makeRequest("203.0.113.15"), salt: "test" });
  assert.equal(result.allowed, false);
  assert.equal(result.unavailable, true);
});


test("concurrent IP quota reservations never exceed the configured daily limit", async () => {
  const db = makeDb();
  const now = new Date("2026-12-26T10:00:00.000Z");
  const results = await Promise.all(Array.from({ length: 30 }, () =>
    consumeGenerationQuota({ db, request: makeRequest("203.0.113.30"), salt: "concurrency-test", now })
  ));
  assert.equal(results.filter(result => result.allowed).length, 10);
  assert.equal(results.filter(result => !result.allowed).length, 20);
  assert.equal([...db.rows.values()][0].request_count, 10);
});

test("client-controlled X-Forwarded-For cannot rotate an IP quota identity", async () => {
  const db = makeDb();
  const now = new Date("2026-12-26T10:00:00.000Z");
  const firstRequest = new Request("https://example.test/api/generate", {
    headers: { "CF-Connecting-IP": "203.0.113.31", "X-Forwarded-For": "198.51.100.1" }
  });
  const secondRequest = new Request("https://example.test/api/generate", {
    headers: { "CF-Connecting-IP": "203.0.113.31", "X-Forwarded-For": "198.51.100.99" }
  });
  await consumeGenerationQuota({ db, request: firstRequest, salt: "concurrency-test", now });
  await consumeGenerationQuota({ db, request: secondRequest, salt: "concurrency-test", now });
  assert.equal(db.rows.size, 1);
  assert.equal([...db.rows.values()][0].request_count, 2);
});
