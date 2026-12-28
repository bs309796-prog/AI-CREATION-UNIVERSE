import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet, onRequestPost } from "../functions/api/cloud-project.js";

const PROJECT_ID = "123e4567-e89b-42d3-a456-426614174000";
const OWNER_KEY = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijk";
const PROJECT = {
  projectId: PROJECT_ID,
  ownerKey: OWNER_KEY,
  name: "Demo Site",
  pages: [{ id: "home", title: "Home", slug: "index", sections: [] }],
  customCode: { html: "<h1>Hi</h1>", css: "", js: "", react: "" }
};

function makeRequest(body) {
  return new Request("https://example.test/api/cloud-project", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

function makeDatabase() {
  const projects = new Map();
  const versions = new Map();
  const contactOwners = new Map();
  const inboxRows = new Map();
  const siteSettings = new Map();
  const customDomains = new Map();
  const sessions = [];

  const db = {
    withSession(consistency) {
      sessions.push(consistency);
      return this;
    },
    prepare(sql) {
      const query = sql.replace(/\s+/g, " ").trim();
      return {
        bind(...values) {
          return {
            async first() {
              if (query.includes("FROM website_cloud_projects")) {
                const row = projects.get(values[0]);
                if (!row) return null;
                if (query.startsWith("SELECT project_name")) {
                  return {
                    project_name: row.project_name,
                    project_json: row.project_json,
                    current_version: row.current_version,
                    updated_at: row.updated_at
                  };
                }
                return { ...row };
              }
              if (query.includes("FROM website_site_domains")) return customDomains.get(values[0]) || null;
              if (query.includes("FROM website_site_settings")) return siteSettings.get(values[0]) || null;
              if (query.includes("FROM website_cloud_project_versions")) {
                return (versions.get(values[0]) || []).find(item => item.version === values[1]) || null;
              }
              return null;
            },
            async all() {
              if (query.includes("FROM website_cloud_project_versions")) {
                return {
                  results: (versions.get(values[0]) || [])
                    .slice().sort((a, b) => b.version - a.version).slice(0, values[1])
                };
              }
              return { results: [] };
            },
            async run() {
              if (query.startsWith("UPDATE website_cloud_projects SET project_name = ?, project_json = ?") &&
                  query.includes("current_version = current_version + 1")) {
                const [project_name, project_json, owner_user_id, updated_at, projectId] = values;
                const row = projects.get(projectId);
                if (row) Object.assign(row, {
                  project_name, project_json, owner_user_id: owner_user_id || row.owner_user_id || null, current_version: row.current_version + 1, updated_at
                });
                return { success: true, results: query.includes("RETURNING current_version") && row ? [{ current_version: row.current_version }] : [] };
              }
              if (query.startsWith("INSERT INTO website_contact_owners") && query.includes("SELECT project_id")) {
                const [site_name, owner_key_hash, created_at, projectId] = values;
                if (projects.has(projectId)) {
                  contactOwners.set(projectId, { project_id: projectId, site_name, owner_key_hash, created_at });
                }
                return { success: true };
              }
              if (query.startsWith("INSERT INTO website_cloud_project_versions") &&
                  query.includes("SELECT project_id, current_version")) {
                const [created_at, projectId] = values;
                const row = projects.get(projectId);
                if (row) {
                  const list = versions.get(projectId) || [];
                  list.push({ version: row.current_version, project_json: row.project_json, created_at });
                  versions.set(projectId, list);
                }
                return { success: true };
              }
              if (query.startsWith("DELETE FROM website_cloud_project_versions") &&
                  query.includes("SELECT current_version - ?")) {
                const [projectId, maxVersions] = values;
                const currentVersion = projects.get(projectId)?.current_version ?? 0;
                const cutoff = currentVersion - maxVersions;
                versions.set(projectId, (versions.get(projectId) || []).filter(item => item.version > cutoff));
                return { success: true };
              }
              if (query.startsWith("UPDATE website_site_settings SET site_status")) {
                const [updated_at, projectId] = values;
                const row = siteSettings.get(projectId);
                if (row) Object.assign(row, { site_status: "suspended", updated_at });
                return { success: true };
              }
              if (query.startsWith("INSERT INTO website_contact_owners")) {
                const [projectId, site_name, owner_key_hash, created_at] = values;
                contactOwners.set(projectId, { project_id: projectId, site_name, owner_key_hash, created_at });
                return { success: true };
              }
              if (query.startsWith("INSERT INTO website_cloud_projects") && query.includes("owner_user_id")) {
                const [projectId, owner_key_hash, owner_user_id, project_name, project_json, created_at, updated_at] = values;
                projects.set(projectId, { project_id: projectId, owner_key_hash, owner_user_id, project_name, project_json, current_version: 1, created_at, updated_at });
                return { success: true, results: query.includes("RETURNING current_version") ? [{ current_version: 1 }] : [] };
              }
              if (query.startsWith("INSERT INTO website_cloud_projects")) {
                const [projectId, owner_key_hash, project_name, project_json, current_version, created_at, updated_at] = values;
                projects.set(projectId, { project_id: projectId, owner_key_hash, project_name, project_json, current_version, created_at, updated_at });
                return { success: true, results: query.includes("RETURNING current_version") ? [{ current_version }] : [] };
              }
              if (query.startsWith("UPDATE website_contact_owners SET site_name")) {
                const [site_name, projectId] = values;
                const row = contactOwners.get(projectId);
                if (row) row.site_name = site_name;
                return { success: true };
              }
              if (query.startsWith("UPDATE website_cloud_projects SET project_name = ?, project_json")) {
                const [project_name, project_json, current_version, updated_at, projectId] = values;
                const row = projects.get(projectId);
                Object.assign(row, { project_name, project_json, current_version, updated_at });
                return { success: true };
              }
              if (query.startsWith("UPDATE website_cloud_projects SET project_json = ?, current_version = current_version + 1")) {
                const [project_json, updated_at, projectId] = values;
                const row = projects.get(projectId);
                if (row) Object.assign(row, { project_json, current_version: row.current_version + 1, updated_at });
                return { success: true, results: query.includes("RETURNING current_version") && row ? [{ current_version: row.current_version }] : [] };
              }
              if (query.startsWith("UPDATE website_cloud_projects SET project_json")) {
                const [project_json, current_version, updated_at, projectId] = values;
                const row = projects.get(projectId);
                Object.assign(row, { project_json, current_version, updated_at });
                return { success: true };
              }
              if (query.startsWith("UPDATE website_cloud_projects SET project_name")) {
                const [project_name, updated_at, projectId] = values;
                const row = projects.get(projectId);
                Object.assign(row, { project_name, updated_at });
                return { success: true };
              }
              if (query.startsWith("INSERT INTO website_cloud_project_versions")) {
                const [projectId, version, project_json, created_at] = values;
                const list = versions.get(projectId) || [];
                list.push({ version, project_json, created_at });
                versions.set(projectId, list);
                return { success: true };
              }
              if (query.startsWith("DELETE FROM website_contact_messages")) { inboxRows.delete(values[0]); return { success: true }; }
              if (query.startsWith("DELETE FROM website_contact_owners")) { contactOwners.delete(values[0]); return { success: true }; }
              if (query.startsWith("DELETE FROM website_cloud_project_versions") && query.includes("version <=")) {
                const [projectId, maxVersion] = values;
                versions.set(projectId, (versions.get(projectId) || []).filter(item => item.version > maxVersion));
                return { success: true };
              }
              if (query.startsWith("DELETE FROM website_cloud_project_versions")) {
                versions.delete(values[0]);
                return { success: true };
              }
              if (query.startsWith("DELETE FROM website_cloud_projects")) {
                projects.delete(values[0]);
                return { success: true };
              }
              throw new Error("Unexpected SQL in test database: " + query);
            }
          };
        }
      };
    },
    failBatchAt: -1,
    batchQueue: Promise.resolve(),
    async batch(statements) {
      const execute = async () => {
        const snapshots = [projects, versions, contactOwners, inboxRows, siteSettings].map(map =>
          new Map([...map].map(([key, value]) => [key, structuredClone(value)]))
        );
        try {
          const results = [];
          for (let index = 0; index < statements.length; index++) {
            if (index === this.failBatchAt) throw new Error("Injected D1 batch statement failure");
            results.push(await statements[index].run());
          }
          return results;
        } catch (error) {
          [projects, versions, contactOwners, inboxRows, siteSettings].forEach((target, index) => {
            target.clear();
            for (const [key, value] of snapshots[index]) target.set(key, value);
          });
          throw error;
        }
      };
      const pending = this.batchQueue.then(execute);
      this.batchQueue = pending.catch(() => {});
      return pending;
    }
  };
  return { db, projects, versions, contactOwners, inboxRows, siteSettings, customDomains, sessions };
}

test("cloud project writes are blocked on Preview until D1 isolation is enabled", async () => {
  const request = new Request("https://website-studio-generation-qu.ai-creation-universe.pages.dev/api/cloud-project", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT })
  });
  const response = await onRequestPost({ request, env: {} });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.equal(data.success, false);
  assert.match(data.error, /isolated Preview D1/);
});

test("cloud save creates a private project and first version", async () => {
  const { db, projects, versions, contactOwners, sessions } = makeDatabase();
  const response = await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, projectName: "Demo Project", project: PROJECT }),
    env: { DB: db }
  });
  const data = await response.json();
  assert.equal(response.status, 201);
  assert.equal(data.version, 1);
  assert.equal(projects.get(PROJECT_ID).project_name, "Demo Project");
  assert.equal(JSON.parse(projects.get(PROJECT_ID).project_json).ownerKey, undefined);
  assert.equal(versions.get(PROJECT_ID).length, 1);
  assert.equal(contactOwners.get(PROJECT_ID).site_name, "Demo Site");
  assert.ok(contactOwners.get(PROJECT_ID).owner_key_hash);
  assert.ok(sessions.includes("first-primary"));
});

test("concurrent cloud saves return the version committed by their own atomic batch", async () => {
  const { db, projects, versions } = makeDatabase();
  const initial = await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  assert.equal(initial.status, 201);
  const first = { ...PROJECT, name: "Concurrent save A" };
  const second = { ...PROJECT, name: "Concurrent save B" };
  const responses = await Promise.all([
    onRequestPost({
      request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, projectName: first.name, project: first }),
      env: { DB: db }
    }),
    onRequestPost({
      request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, projectName: second.name, project: second }),
      env: { DB: db }
    })
  ]);
  const payloads = await Promise.all(responses.map(response => response.json()));
  assert.deepEqual(payloads.map(item => item.version).sort((a, b) => a - b), [2, 3]);
  assert.equal(projects.get(PROJECT_ID).current_version, 3);
  assert.deepEqual(versions.get(PROJECT_ID).map(item => item.version).sort((a, b) => a - b), [1, 2, 3]);
});

test("cloud saves advance versions atomically and retain only the newest 20 snapshots", async () => {
  const { db, projects, versions } = makeDatabase();
  for (let index = 1; index <= 22; index++) {
    const project = { ...PROJECT, name: `Version ${index}` };
    const response = await onRequestPost({
      request: makeRequest({
        action: "save",
        projectId: PROJECT_ID,
        ownerKey: OWNER_KEY,
        projectName: project.name,
        project
      }),
      env: { DB: db }
    });
    assert.ok(response.status === 200 || response.status === 201);
  }
  assert.equal(projects.get(PROJECT_ID).current_version, 22);
  const savedVersions = versions.get(PROJECT_ID).map(item => item.version);
  assert.equal(savedVersions.length, 20);
  assert.equal(Math.min(...savedVersions), 3);
  assert.equal(Math.max(...savedVersions), 22);
});

test("cloud load restores project data without exposing the private Owner Key", async () => {
  const { db } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  const response = await onRequestPost({
    request: makeRequest({ action: "load", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db }
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.project.name, "Demo Site");
  assert.equal(data.project.ownerKey, undefined);
});

test("cloud version history and restore create a new version", async () => {
  const { db, contactOwners } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  const secondProject = { ...PROJECT, name: "Updated Demo" };
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: secondProject }),
    env: { DB: db }
  });
  const historyResponse = await onRequestPost({
    request: makeRequest({ action: "history", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db }
  });
  const history = await historyResponse.json();
  assert.deepEqual(history.versions.map(item => item.version), [2, 1]);

  const restoreResponse = await onRequestPost({
    request: makeRequest({ action: "restore", projectId: PROJECT_ID, ownerKey: OWNER_KEY, version: 1 }),
    env: { DB: db }
  });
  const restored = await restoreResponse.json();
  assert.equal(restoreResponse.status, 200);
  assert.equal(restored.version, 3);
  assert.equal(restored.project.name, "Demo Site");
  assert.equal(contactOwners.get(PROJECT_ID).site_name, "Demo Site");
});

test("concurrent cloud restores return the version committed by their own atomic batch", async () => {
  const { db, projects, versions } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: { ...PROJECT, name: "Later version" } }),
    env: { DB: db }
  });
  const responses = await Promise.all([
    onRequestPost({ request: makeRequest({ action: "restore", projectId: PROJECT_ID, ownerKey: OWNER_KEY, version: 1 }), env: { DB: db } }),
    onRequestPost({ request: makeRequest({ action: "restore", projectId: PROJECT_ID, ownerKey: OWNER_KEY, version: 1 }), env: { DB: db } })
  ]);
  const payloads = await Promise.all(responses.map(response => response.json()));
  assert.deepEqual(payloads.map(item => item.version).sort((a, b) => a - b), [3, 4]);
  assert.equal(projects.get(PROJECT_ID).current_version, 4);
  assert.deepEqual(versions.get(PROJECT_ID).map(item => item.version).sort((a, b) => a - b), [1, 2, 3, 4]);
});

test("Owner Key verification accepts only the exact project key and does not mutate cloud state", async () => {
  const { db, projects, versions } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  const beforeProject = structuredClone(projects.get(PROJECT_ID));
  const beforeVersions = structuredClone(versions.get(PROJECT_ID));

  const validResponse = await onRequestPost({
    request: makeRequest({ action: "verify_owner_key", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db }
  });
  assert.equal(validResponse.status, 200);
  assert.deepEqual(await validResponse.json(), { success: true, verified: true, projectId: PROJECT_ID });

  const invalidResponse = await onRequestPost({
    request: makeRequest({ action: "verify_owner_key", projectId: PROJECT_ID, ownerKey: OWNER_KEY + "wrong" }),
    env: { DB: db }
  });
  assert.equal(invalidResponse.status, 401);
  assert.deepEqual(await invalidResponse.json(), {
    success: false,
    error: "Website Owner Key could not be verified for this project."
  });

  const missingResponse = await onRequestPost({
    request: makeRequest({ action: "verify_owner_key", projectId: PROJECT_ID, ownerKey: "" }),
    env: { DB: db }
  });
  assert.equal(missingResponse.status, 400);

  const unknownProjectResponse = await onRequestPost({
    request: makeRequest({ action: "verify_owner_key", projectId: "223e4567-e89b-42d3-a456-426614174000", ownerKey: OWNER_KEY }),
    env: { DB: db }
  });
  assert.equal(unknownProjectResponse.status, 401);
  assert.deepEqual(projects.get(PROJECT_ID), beforeProject);
  assert.deepEqual(versions.get(PROJECT_ID), beforeVersions);
});

test("cloud project rejects an incorrect private Owner Key", async () => {
  const { db } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  const response = await onRequestPost({
    request: makeRequest({ action: "load", projectId: PROJECT_ID, ownerKey: OWNER_KEY + "wrong" }),
    env: { DB: db }
  });
  assert.equal(response.status, 401);
});

test("cloud project refuses data with a mismatched Website ID", async () => {
  const { db } = makeDatabase();
  const response = await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: { ...PROJECT, projectId: "223e4567-e89b-42d3-a456-426614174000" } }),
    env: { DB: db }
  });
  assert.equal(response.status, 400);
});

test("cloud project reports missing D1 binding", async () => {
  const response = await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: {}
  });
  assert.equal(response.status, 503);
});

test("cloud project health check verifies D1 tables", async () => {
  const { db } = makeDatabase();
  const response = await onRequestGet({ request: new Request("https://ai-creation-universe.pages.dev/api/health"), env: { DB: db } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.database, "ready");
});

test("cloud project health check reports missing D1 binding", async () => {
  const response = await onRequestGet({ request: new Request("https://ai-creation-universe.pages.dev/api/health"), env: {} });
  assert.equal(response.status, 503);
});

test("cloud delete suspends and removes all shared-hosting R2 assets before deleting the project", async () => {
  const { db, projects, siteSettings } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  siteSettings.set(PROJECT_ID, { site_status: "published" });
  const deletedKeys = [];
  const listedPrefixes = [];
  const SITE_ASSETS = {
    async list(options) {
      listedPrefixes.push(options.prefix);
      return {
        objects: [
          { key: `sites/${PROJECT_ID}/releases/release-1/index.html` },
          { key: `sites/${PROJECT_ID}/releases/release-2/index.html` }
        ],
        truncated: false
      };
    },
    async delete(keys) { deletedKeys.push(...keys); }
  };
  const response = await onRequestPost({
    request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db, SITE_ASSETS }
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(projects.has(PROJECT_ID), false);
  assert.equal(siteSettings.get(PROJECT_ID).site_status, "suspended");
  assert.deepEqual(listedPrefixes, [`sites/${PROJECT_ID}/`]);
  assert.equal(deletedKeys.length, 2);
});

test("cloud delete paginates R2 cleanup beyond the 1000-object page limit", async () => {
  const { db, projects } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  const firstPage = Array.from({ length: 1000 }, (_, index) => ({
    key: `sites/${PROJECT_ID}/releases/page-1-${index}.html`
  }));
  const secondPage = [{ key: `sites/${PROJECT_ID}/releases/page-2-final.html` }];
  const listCalls = [];
  const deletedPages = [];
  const SITE_ASSETS = {
    async list(options) {
      listCalls.push({ ...options });
      if (!options.cursor) return { objects: firstPage, truncated: true, cursor: "next-page-token" };
      assert.equal(options.cursor, "next-page-token");
      return { objects: secondPage, truncated: false };
    },
    async delete(keys) { deletedPages.push([...keys]); }
  };

  const response = await onRequestPost({
    request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db, SITE_ASSETS }
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(projects.has(PROJECT_ID), false);
  assert.equal(listCalls.length, 2);
  assert.deepEqual(listCalls.map(call => call.prefix), [`sites/${PROJECT_ID}/`, `sites/${PROJECT_ID}/`]);
  assert.equal(listCalls[0].limit, 1000);
  assert.equal(listCalls[1].cursor, "next-page-token");
  assert.equal(deletedPages.length, 2);
  assert.equal(deletedPages[0].length, 1000);
  assert.deepEqual(deletedPages[1], [secondPage[0].key]);
});

test("cloud delete fails closed when R2 repeats a continuation cursor", async () => {
  const { db, projects, siteSettings } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  siteSettings.set(PROJECT_ID, { site_status: "published" });
  let listCalls = 0;
  let deleteCalls = 0;
  const SITE_ASSETS = {
    async list() {
      listCalls++;
      return { objects: [{ key: "sites/" + PROJECT_ID + "/releases/page-" + listCalls + ".html" }], truncated: true, cursor: "same-page-token" };
    },
    async delete() { deleteCalls++; }
  };
  const response = await onRequestPost({
    request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db, SITE_ASSETS }
  });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.equal(data.success, false);
  assert.equal(projects.has(PROJECT_ID), true);
  assert.equal(siteSettings.get(PROJECT_ID).site_status, "suspended");
  assert.equal(listCalls, 2);
  // Only the first page is deleted; the repeated cursor is rejected before another delete.
  assert.equal(deleteCalls, 1);
});
test("cloud delete fails closed on malformed R2 object pages and out-of-prefix keys", async () => {
  const malformedPages = [
    {},
    { objects: [] },
    { objects: [{ key: "sites/another-project/releases/foreign.html" }], truncated: false }
  ];
  for (const malformedPage of malformedPages) {
    const { db, projects, siteSettings } = makeDatabase();
    await onRequestPost({
      request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
      env: { DB: db }
    });
    siteSettings.set(PROJECT_ID, { site_status: "published" });
    let deleteCalls = 0;
    const SITE_ASSETS = {
      async list() { return malformedPage; },
      async delete() { deleteCalls++; }
    };
    const response = await onRequestPost({
      request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
      env: { DB: db, SITE_ASSETS }
    });
    const data = await response.json();
    assert.equal(response.status, 503);
    assert.equal(data.success, false);
    assert.equal(projects.has(PROJECT_ID), true);
    assert.equal(siteSettings.get(PROJECT_ID).site_status, "suspended");
    assert.equal(deleteCalls, 0);
  }
});
test("cloud delete fails closed when an R2 truncated page has no continuation cursor", async () => {
  const { db, projects, siteSettings } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  siteSettings.set(PROJECT_ID, { site_status: "published" });
  let deleteCalled = false;
  const SITE_ASSETS = {
    async list() {
      return {
        objects: [{ key: `sites/${PROJECT_ID}/releases/page-1.html` }],
        truncated: true
      };
    },
    async delete() { deleteCalled = true; }
  };
  const response = await onRequestPost({
    request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db, SITE_ASSETS }
  });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.equal(data.success, false);
  assert.equal(projects.has(PROJECT_ID), true);
  assert.equal(siteSettings.get(PROJECT_ID).site_status, "suspended");
  assert.equal(deleteCalled, false);
});

test("cloud delete remains safely retryable when D1 metadata deletion fails after R2 cleanup", async () => {
  const { db, projects, versions, siteSettings } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  siteSettings.set(PROJECT_ID, { site_status: "published" });
  const remaining = [{ key: `sites/${PROJECT_ID}/releases/release-1/index.html` }];
  const deleted = [];
  const SITE_ASSETS = {
    async list() {
      const objects = remaining.splice(0, remaining.length);
      return { objects, truncated: false };
    },
    async delete(keys) { deleted.push(...keys); }
  };

  db.failBatchAt = 0;
  const failed = await onRequestPost({
    request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db, SITE_ASSETS }
  });
  const failedData = await failed.json();
  assert.equal(failed.status, 500);
  assert.equal(failedData.success, false);
  assert.equal(projects.has(PROJECT_ID), true);
  assert.equal(versions.has(PROJECT_ID), true);
  assert.equal(siteSettings.get(PROJECT_ID).site_status, "suspended");
  assert.deepEqual(deleted, [`sites/${PROJECT_ID}/releases/release-1/index.html`]);

  db.failBatchAt = -1;
  const retried = await onRequestPost({
    request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db, SITE_ASSETS }
  });
  const retryData = await retried.json();
  assert.equal(retried.status, 200);
  assert.equal(retryData.success, true);
  assert.equal(projects.has(PROJECT_ID), false);
  assert.equal(versions.has(PROJECT_ID), false);
});

test("cloud delete keeps the project suspended and retryable when R2 cleanup fails", async () => {
  const { db, projects, siteSettings } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  siteSettings.set(PROJECT_ID, { site_status: "published" });
  const SITE_ASSETS = {
    async list() {
      return { objects: [{ key: `sites/${PROJECT_ID}/releases/release-1/index.html` }], truncated: false };
    },
    async delete() { throw new Error("R2 unavailable"); }
  };
  const response = await onRequestPost({
    request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db, SITE_ASSETS }
  });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.equal(data.success, false);
  assert.equal(projects.has(PROJECT_ID), true);
  assert.equal(siteSettings.get(PROJECT_ID).site_status, "suspended");
});

test("cloud delete retries safely after R2 partially deletes a batch and then throws", async () => {
  const { db, projects, siteSettings } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  siteSettings.set(PROJECT_ID, { site_status: "published" });
  const remaining = [
    { key: `sites/${PROJECT_ID}/releases/first.html` },
    { key: `sites/${PROJECT_ID}/releases/second.html` }
  ];
  let deleteCalls = 0;
  const SITE_ASSETS = {
    async list() { return { objects: [...remaining], truncated: false }; },
    async delete(keys) {
      deleteCalls++;
      for (const key of keys.slice(0, 1)) {
        const index = remaining.findIndex(object => object.key === key);
        if (index !== -1) remaining.splice(index, 1);
      }
      if (deleteCalls === 1) throw new Error("R2 request failed after a partial delete");
    }
  };

  const failed = await onRequestPost({
    request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db, SITE_ASSETS }
  });
  const failedData = await failed.json();
  assert.equal(failed.status, 503);
  assert.equal(failedData.success, false);
  assert.equal(projects.has(PROJECT_ID), true);
  assert.equal(siteSettings.get(PROJECT_ID).site_status, "suspended");
  assert.deepEqual(remaining.map(object => object.key), [`sites/${PROJECT_ID}/releases/second.html`]);

  const retried = await onRequestPost({
    request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db, SITE_ASSETS }
  });
  const retryData = await retried.json();
  assert.equal(retried.status, 200);
  assert.equal(retryData.success, true);
  assert.equal(projects.has(PROJECT_ID), false);
  assert.equal(remaining.length, 0);
  assert.equal(deleteCalls, 2);
});

test("cloud delete refuses shared-hosting cleanup when its R2 binding is missing", async () => {
  const { db, projects } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  const response = await onRequestPost({
    request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db, SHARED_HOSTING_ENABLED: "true" }
  });
  assert.equal(response.status, 503);
  assert.equal(projects.has(PROJECT_ID), true);
});

test("cloud delete refuses to orphan an active Cloudflare custom hostname", async () => {
  const { db, projects, customDomains } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  customDomains.set(PROJECT_ID, {
    hostname: "www.example.test",
    provider_hostname_id: "cf-hostname-123"
  });
  let r2CleanupCalled = false;
  const SITE_ASSETS = {
    async list() { r2CleanupCalled = true; return { objects: [], truncated: false }; },
    async delete() { r2CleanupCalled = true; }
  };

  const response = await onRequestPost({
    request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db, SITE_ASSETS }
  });
  const data = await response.json();

  assert.equal(response.status, 409);
  assert.equal(data.success, false);
  assert.match(data.error, /Remove the connected custom domain/);
  assert.equal(projects.has(PROJECT_ID), true);
  assert.equal(r2CleanupCalled, false);
});

test("cloud delete fails closed when custom-domain schema is unavailable and feature is enabled", async () => {
  const { db, projects } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  const originalPrepare = db.prepare.bind(db);
  db.prepare = (sql) => {
    if (sql.includes("FROM website_site_domains")) {
      return { bind() { return { async first() { throw new Error("no such table: website_site_domains"); } }; } };
    }
    return originalPrepare(sql);
  };
  let cleanupCalled = false;
  const SITE_ASSETS = {
    async list() { cleanupCalled = true; return { objects: [], truncated: false }; },
    async delete() { cleanupCalled = true; }
  };

  const response = await onRequestPost({
    request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db, SITE_ASSETS, SHARED_CUSTOM_DOMAINS_ENABLED: "true" }
  });
  const data = await response.json();

  assert.equal(response.status, 503);
  assert.equal(data.success, false);
  assert.match(data.error, /Apply migration 0008/);
  assert.equal(projects.has(PROJECT_ID), true);
  assert.equal(cleanupCalled, false);
});

test("cloud delete clears linked inbox records", async () => {
  const { db, projects, versions, contactOwners, inboxRows } = makeDatabase();
  await onRequestPost({ request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }), env: { DB: db } });
  inboxRows.set(PROJECT_ID, [{ id: 1 }]);
  const response = await onRequestPost({ request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }), env: { DB: db } });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(projects.has(PROJECT_ID), false);
  assert.equal(versions.has(PROJECT_ID), false);
  assert.equal(contactOwners.has(PROJECT_ID), false);
  assert.equal(inboxRows.has(PROJECT_ID), false);
});


test("cloud delete keeps a shared-hosted project when R2 binding is missing even if feature flag is off", async () => {
  const { db, projects, siteSettings } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  siteSettings.set(PROJECT_ID, { site_status: "published" });
  const response = await onRequestPost({
    request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db, SHARED_HOSTING_ENABLED: "false" }
  });
  const data = await response.json();
  assert.equal(response.status, 503);
  assert.equal(data.success, false);
  assert.equal(projects.has(PROJECT_ID), true);
  assert.equal(siteSettings.get(PROJECT_ID).site_status, "published");
});


test("cloud delete remains compatible with databases that do not have shared-hosting migrations", async () => {
  const { db, projects } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  const originalPrepare = db.prepare.bind(db);
  db.prepare = (sql) => {
    if (sql.includes("FROM website_site_settings")) {
      return { bind() { return { async first() { throw new Error("no such table: website_site_settings"); } }; } };
    }
    return originalPrepare(sql);
  };
  const response = await onRequestPost({
    request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db, SHARED_HOSTING_ENABLED: "false" }
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.success, true);
  assert.equal(projects.has(PROJECT_ID), false);
});


test("cloud project rejects oversized streamed bodies without Content-Length before buffering", async () => {
  const { db, projects } = makeDatabase();
  let cancelled = false;
  const chunk = new Uint8Array(1024 * 1024);
  const request = new Request("https://example.test/api/cloud-project", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(chunk);
        controller.enqueue(chunk);
        controller.close();
      },
      cancel() { cancelled = true; }
    }),
    duplex: "half"
  });
  const response = await onRequestPost({ request, env: { DB: db } });
  const data = await response.json();
  assert.equal(response.status, 413);
  assert.equal(data.success, false);
  assert.equal(projects.size, 0);
});

test("cloud project rejects malformed UTF-8 before processing the request", async () => {
  const { db, projects } = makeDatabase();
  const request = new Request("https://example.test/api/cloud-project", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: new Uint8Array([0xc3, 0x28])
  });
  const response = await onRequestPost({ request, env: { DB: db } });
  const data = await response.json();
  assert.equal(response.status, 400);
  assert.equal(data.success, false);
  assert.equal(projects.size, 0);
});

test("duplicated cloud projects keep independent IDs, Owner Keys, inbox ownership and version histories", async () => {
  const { db, projects, versions, contactOwners } = makeDatabase();
  const duplicateId = "223e4567-e89b-42d3-a456-426614174000";
  const duplicateOwnerKey = "9876543210ZYXWVUTSRQPONMLKJIHGFEDCBAzyxwvutsr";
  const originalSave = await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  assert.equal(originalSave.status, 201);
  const originalOwnerHash = projects.get(PROJECT_ID).owner_key_hash;

  const duplicateProject = {
    ...PROJECT,
    projectId: duplicateId,
    ownerKey: duplicateOwnerKey,
    name: "Demo Site Copy",
    publishedUrl: "",
    hostingProvider: "pages",
    customDomain: null,
    sharedDomain: null
  };
  const duplicateSave = await onRequestPost({
    request: makeRequest({
      action: "save",
      projectId: duplicateId,
      ownerKey: duplicateOwnerKey,
      projectName: "Demo Project Copy",
      project: duplicateProject
    }),
    env: { DB: db }
  });
  assert.equal(duplicateSave.status, 201);
  assert.equal((await duplicateSave.json()).version, 1);

  assert.equal(projects.size, 2);
  assert.equal(projects.get(PROJECT_ID).current_version, 1);
  assert.equal(projects.get(duplicateId).current_version, 1);
  assert.equal(projects.get(PROJECT_ID).owner_key_hash, originalOwnerHash);
  assert.notEqual(projects.get(duplicateId).owner_key_hash, originalOwnerHash);
  assert.notEqual(projects.get(PROJECT_ID).project_id, projects.get(duplicateId).project_id);
  assert.equal(versions.get(PROJECT_ID).length, 1);
  assert.equal(versions.get(duplicateId).length, 1);
  assert.notEqual(contactOwners.get(PROJECT_ID).owner_key_hash, contactOwners.get(duplicateId).owner_key_hash);
  assert.equal(JSON.parse(projects.get(duplicateId).project_json).ownerKey, undefined);

  const originalLoad = await onRequestPost({
    request: makeRequest({ action: "load", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db }
  });
  const duplicateLoad = await onRequestPost({
    request: makeRequest({ action: "load", projectId: duplicateId, ownerKey: duplicateOwnerKey }),
    env: { DB: db }
  });
  assert.equal(originalLoad.status, 200);
  assert.equal(duplicateLoad.status, 200);
  assert.equal((await originalLoad.json()).project.name, "Demo Site");
  assert.equal((await duplicateLoad.json()).project.name, "Demo Site Copy");
});


test("cloud save creation batch failures roll back project, inbox owner and version records at every transaction boundary", async () => {
  for (const failBatchAt of [1, 2, 3]) {
    const { db, projects, versions, contactOwners } = makeDatabase();
    db.failBatchAt = failBatchAt;
    const failed = await onRequestPost({
      request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
      env: { DB: db }
    });
    assert.equal(failed.status, 500, `create batch failure at statement ${failBatchAt}`);
    assert.equal(projects.has(PROJECT_ID), false, `project row rolled back at statement ${failBatchAt}`);
    assert.equal(contactOwners.has(PROJECT_ID), false, `inbox owner rolled back at statement ${failBatchAt}`);
    assert.equal(versions.has(PROJECT_ID), false, `version rows rolled back at statement ${failBatchAt}`);
  }
});

test("cloud save update batch failures roll back project, inbox owner and version snapshot at every transaction boundary", async () => {
  for (const failBatchAt of [1, 2, 3]) {
    const { db, projects, versions, contactOwners } = makeDatabase();
    const first = await onRequestPost({
      request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
      env: { DB: db }
    });
    assert.equal(first.status, 201);

    const beforeProject = structuredClone(projects.get(PROJECT_ID));
    const beforeVersions = structuredClone(versions.get(PROJECT_ID));
    const beforeOwner = structuredClone(contactOwners.get(PROJECT_ID));
    db.failBatchAt = failBatchAt;

    const changedProject = { ...PROJECT, name: "Partially Updated Site" };
    const failed = await onRequestPost({
      request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: changedProject }),
      env: { DB: db }
    });

    assert.equal(failed.status, 500, `update batch failure at statement ${failBatchAt}`);
    assert.deepEqual(projects.get(PROJECT_ID), beforeProject);
    assert.deepEqual(versions.get(PROJECT_ID), beforeVersions);
    assert.deepEqual(contactOwners.get(PROJECT_ID), beforeOwner);
  }
});

test("cloud restore batch failure rolls back project, inbox owner and version snapshot together", async () => {
  const { db, projects, versions, contactOwners } = makeDatabase();
  const first = await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  assert.equal(first.status, 201);
  const secondProject = { ...PROJECT, name: "Cloud version to restore" };
  const second = await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: secondProject }),
    env: { DB: db }
  });
  assert.equal(second.status, 200);

  const beforeProject = structuredClone(projects.get(PROJECT_ID));
  const beforeVersions = structuredClone(versions.get(PROJECT_ID));
  const beforeOwner = structuredClone(contactOwners.get(PROJECT_ID));

  // Fail after the project UPDATE but before the inbox-owner update.
  db.failBatchAt = 1;
  const failed = await onRequestPost({
    request: makeRequest({ action: "restore", projectId: PROJECT_ID, ownerKey: OWNER_KEY, version: 1 }),
    env: { DB: db }
  });

  assert.equal(failed.status, 500);
  assert.deepEqual(projects.get(PROJECT_ID), beforeProject);
  assert.deepEqual(versions.get(PROJECT_ID), beforeVersions);
  assert.deepEqual(contactOwners.get(PROJECT_ID), beforeOwner);
});

test("cloud restore rejects malformed or mismatched snapshots without changing the active project", async () => {
  const { db, projects, versions } = makeDatabase();
  const saved = await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  assert.equal(saved.status, 201);

  const beforeProject = structuredClone(projects.get(PROJECT_ID));
  const beforeVersions = structuredClone(versions.get(PROJECT_ID));
  versions.get(PROJECT_ID).push({
    version: 77,
    project_json: JSON.stringify({ ...PROJECT, projectId: "923e4567-e89b-42d3-a456-426614174000" }),
    created_at: new Date().toISOString()
  });

  const invalidRestore = await onRequestPost({
    request: makeRequest({ action: "restore", projectId: PROJECT_ID, ownerKey: OWNER_KEY, version: 77 }),
    env: { DB: db }
  });
  assert.equal(invalidRestore.status, 409);
  assert.deepEqual(projects.get(PROJECT_ID), beforeProject);
  assert.deepEqual(versions.get(PROJECT_ID).slice(0, beforeVersions.length), beforeVersions);
  assert.equal(projects.get(PROJECT_ID).current_version, 1);
});

test("cloud restore at the retention boundary creates a new latest snapshot and keeps 20 versions", async () => {
  const { db, projects, versions } = makeDatabase();
  for (let index = 1; index <= 22; index++) {
    const project = { ...PROJECT, name: `Retention version ${index}` };
    const response = await onRequestPost({
      request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project }),
      env: { DB: db }
    });
    assert.ok(response.status === 200 || response.status === 201);
  }

  const restoreResponse = await onRequestPost({
    request: makeRequest({ action: "restore", projectId: PROJECT_ID, ownerKey: OWNER_KEY, version: 3 }),
    env: { DB: db }
  });
  const restored = await restoreResponse.json();
  assert.equal(restoreResponse.status, 200);
  assert.equal(restored.version, 23);
  assert.equal(restored.project.name, "Retention version 3");
  const retained = versions.get(PROJECT_ID).map(item => item.version).sort((a, b) => a - b);
  assert.equal(retained.length, 20);
  assert.deepEqual(retained, Array.from({ length: 20 }, (_, index) => index + 4));
  assert.equal(projects.get(PROJECT_ID).current_version, 23);
});

test("cloud version history filters duplicate, unsafe and invalid-timestamp rows", async () => {
  const { db, versions } = makeDatabase();
  await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: PROJECT }),
    env: { DB: db }
  });
  const historyRows = versions.get(PROJECT_ID);
  historyRows.push(
    { version: 1, project_json: JSON.stringify(PROJECT), created_at: new Date().toISOString() },
    { version: 9, project_json: JSON.stringify(PROJECT), created_at: "not-a-date" },
    { version: Number.MAX_SAFE_INTEGER + 1, project_json: JSON.stringify(PROJECT), created_at: new Date().toISOString() },
    { version: 0, project_json: JSON.stringify(PROJECT), created_at: new Date().toISOString() }
  );

  const response = await onRequestPost({
    request: makeRequest({ action: "history", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db }
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.deepEqual(data.versions.map(item => item.version), [1]);
  assert.ok(Number.isFinite(Date.parse(data.versions[0].savedAt)));
});

test("Cloud project readiness probe blocks Preview access to shared D1", async () => {
  const request = new Request("https://website-studio-step1-editor.ai-creation-universe.pages.dev/api/cloud-project");
  const response = await onRequestGet({ request, env: { DB: {} } });
  assert.equal(response.status, 503);
});


test("cloud save/load round-trip requires the exact Owner Key and rejects an unauthorized overwrite without mutation", async () => {
  const { db, projects, versions, contactOwners } = makeDatabase();
  const initialProject = {
    ...PROJECT,
    name: "Owner-key round-trip original",
    pages: [{ id: "home", title: "Home", slug: "index", sections: [{ id: "hero", content: { title: "Original private content" } }] }]
  };

  const save = await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, projectName: initialProject.name, project: initialProject }),
    env: { DB: db }
  });
  const saved = await save.json();
  assert.equal(save.status, 201);
  assert.equal(saved.version, 1);

  const load = await onRequestPost({
    request: makeRequest({ action: "load", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db }
  });
  const loaded = await load.json();
  assert.equal(load.status, 200);
  assert.equal(loaded.success, true);
  assert.equal(loaded.project.pages[0].sections[0].content.title, "Original private content");
  assert.equal(loaded.project.ownerKey, undefined);
  assert.equal(projects.has(PROJECT_ID), true);
  assert.equal(projects.get(PROJECT_ID).project_id, PROJECT_ID);

  const beforeProject = structuredClone(projects.get(PROJECT_ID));
  const beforeVersions = structuredClone(versions.get(PROJECT_ID));
  const beforeInboxOwner = structuredClone(contactOwners.get(PROJECT_ID));
  const unauthorized = await onRequestPost({
    request: makeRequest({
      action: "save",
      projectId: PROJECT_ID,
      ownerKey: "Z".repeat(48),
      projectName: "Unauthorized overwrite",
      project: { ...initialProject, name: "Unauthorized overwrite", pages: [{ id: "home", title: "Changed", slug: "index", sections: [] }] }
    }),
    env: { DB: db }
  });
  const denied = await unauthorized.json();
  assert.equal(unauthorized.status, 401);
  assert.equal(denied.success, false);
  assert.deepEqual(projects.get(PROJECT_ID), beforeProject);
  assert.deepEqual(versions.get(PROJECT_ID), beforeVersions);
  assert.deepEqual(contactOwners.get(PROJECT_ID), beforeInboxOwner);
});


test("cloud lifecycle rename, history, restore and delete require the matching project's Owner Key", async () => {
  const { db, projects, versions, contactOwners } = makeDatabase();
  const duplicateId = "323e4567-e89b-42d3-a456-426614174000";
  const duplicateOwnerKey = "ABCDEFGH1234567890ZYXWVUTSRQPONMLKJIHGFEDCBA";
  const firstProject = { ...PROJECT, name: "Original cloud project" };
  const firstSave = await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, projectName: firstProject.name, project: firstProject }),
    env: { DB: db }
  });
  assert.equal(firstSave.status, 201);
  const secondProject = { ...PROJECT, name: "Second cloud version" };
  const secondSave = await onRequestPost({
    request: makeRequest({ action: "save", projectId: PROJECT_ID, ownerKey: OWNER_KEY, project: secondProject }),
    env: { DB: db }
  });
  assert.equal(secondSave.status, 200);

  const duplicateProject = {
    ...PROJECT,
    projectId: duplicateId,
    ownerKey: duplicateOwnerKey,
    name: "Independent duplicate"
  };
  const duplicateSave = await onRequestPost({
    request: makeRequest({ action: "save", projectId: duplicateId, ownerKey: duplicateOwnerKey, project: duplicateProject }),
    env: { DB: db }
  });
  assert.equal(duplicateSave.status, 201);
  assert.notEqual(projects.get(PROJECT_ID).owner_key_hash, projects.get(duplicateId).owner_key_hash);
  assert.equal(versions.get(duplicateId).length, 1);
  assert.equal(contactOwners.has(duplicateId), true);

  const originalBefore = structuredClone(projects.get(PROJECT_ID));
  const originalVersionsBefore = structuredClone(versions.get(PROJECT_ID));
  const originalOwnerBefore = structuredClone(contactOwners.get(PROJECT_ID));
  const duplicateBefore = structuredClone(projects.get(duplicateId));
  const duplicateVersionsBefore = structuredClone(versions.get(duplicateId));
  const duplicateOwnerBefore = structuredClone(contactOwners.get(duplicateId));

  for (const payload of [
    { action: "history", projectId: PROJECT_ID },
    { action: "restore", projectId: PROJECT_ID, version: 1 },
    { action: "rename", projectId: PROJECT_ID, projectName: "Unauthorized rename" },
    { action: "delete", projectId: PROJECT_ID },
    { action: "rename", projectId: duplicateId, projectName: "Cross-project rename" },
    { action: "delete", projectId: duplicateId }
  ]) {
    const response = await onRequestPost({
      request: makeRequest({ ...payload, ownerKey: "Z".repeat(48) }),
      env: { DB: db }
    });
    assert.equal(response.status, 401, `${payload.action} for ${payload.projectId} must reject an incorrect Owner Key`);
    assert.equal((await response.json()).success, false);
  }

  assert.deepEqual(projects.get(PROJECT_ID), originalBefore);
  assert.deepEqual(versions.get(PROJECT_ID), originalVersionsBefore);
  assert.deepEqual(contactOwners.get(PROJECT_ID), originalOwnerBefore);
  assert.deepEqual(projects.get(duplicateId), duplicateBefore);
  assert.deepEqual(versions.get(duplicateId), duplicateVersionsBefore);
  assert.deepEqual(contactOwners.get(duplicateId), duplicateOwnerBefore);

  const renamed = await onRequestPost({
    request: makeRequest({ action: "rename", projectId: duplicateId, ownerKey: duplicateOwnerKey, projectName: "Owner renamed duplicate" }),
    env: { DB: db }
  });
  assert.equal(renamed.status, 200);
  assert.equal(projects.get(duplicateId).project_name, "Owner renamed duplicate");

  const restored = await onRequestPost({
    request: makeRequest({ action: "restore", projectId: PROJECT_ID, ownerKey: OWNER_KEY, version: 1 }),
    env: { DB: db }
  });
  assert.equal(restored.status, 200);
  assert.equal((await restored.json()).version, 3);
  assert.equal(projects.get(PROJECT_ID).current_version, 3);
});


test("isolated backup restore drill preserves project identity and Owner Key while restoring a snapshot as a new version",async()=>{
 const {db,projects,versions}=makeDatabase();
 const first={...PROJECT,name:"Restore drill original"};
 const second={...PROJECT,name:"Restore drill newer"};
 const firstSave=await onRequestPost({request:makeRequest({action:"save",projectId:PROJECT_ID,ownerKey:OWNER_KEY,project:first}),env:{DB:db}});
 const secondSave=await onRequestPost({request:makeRequest({action:"save",projectId:PROJECT_ID,ownerKey:OWNER_KEY,project:second}),env:{DB:db}});
 assert.equal(firstSave.status,201);assert.equal(secondSave.status,200);
 const originalOwnerHash=projects.get(PROJECT_ID).owner_key_hash;
 const response=await onRequestPost({request:makeRequest({action:"restore",projectId:PROJECT_ID,ownerKey:OWNER_KEY,version:1}),env:{DB:db}});
 const data=await response.json();
 assert.equal(response.status,200);assert.equal(data.version,3);assert.equal(data.restoredFrom,1);
 assert.equal(data.project.name,"Restore drill original");
 assert.equal(data.project.ownerKey,undefined);
 assert.equal(JSON.stringify(data).includes(OWNER_KEY),false);
 assert.equal(projects.get(PROJECT_ID).owner_key_hash,originalOwnerHash);
 assert.equal(projects.get(PROJECT_ID).current_version,3);
 assert.equal(JSON.parse(projects.get(PROJECT_ID).project_json).name,"Restore drill original");
 assert.deepEqual(versions.get(PROJECT_ID).map(item=>item.version),[1,2,3]);
});


test("deleting one customer's cloud project removes only that tenant's private data", async () => {
  const { db, projects, versions, contactOwners, inboxRows } = makeDatabase();
  const otherProjectId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const otherOwnerKey = "ZYXWVUTSRQPONMLKJIHGFEDCBA9876543210_abcdef";
  const otherProject = {
    ...PROJECT,
    projectId: otherProjectId,
    ownerKey: otherOwnerKey,
    name: "Other Tenant Site"
  };
  for (const project of [PROJECT, otherProject]) {
    const saved = await onRequestPost({
      request: makeRequest({
        action: "save",
        projectId: project.projectId,
        ownerKey: project.ownerKey,
        project
      }),
      env: { DB: db }
    });
    assert.equal(saved.status, 201);
  }
  inboxRows.set(PROJECT_ID, [{ id: "customer-a-private-message" }]);
  inboxRows.set(otherProjectId, [{ id: "customer-b-private-message" }]);

  const deleted = await onRequestPost({
    request: makeRequest({ action: "delete", projectId: PROJECT_ID, ownerKey: OWNER_KEY }),
    env: { DB: db }
  });
  assert.equal(deleted.status, 200);
  assert.equal(projects.has(PROJECT_ID), false);
  assert.equal(versions.has(PROJECT_ID), false);
  assert.equal(contactOwners.has(PROJECT_ID), false);
  assert.equal(inboxRows.has(PROJECT_ID), false);

  assert.equal(projects.has(otherProjectId), true);
  assert.equal(versions.has(otherProjectId), true);
  assert.equal(contactOwners.has(otherProjectId), true);
  assert.deepEqual(inboxRows.get(otherProjectId), [{ id: "customer-b-private-message" }]);
});
