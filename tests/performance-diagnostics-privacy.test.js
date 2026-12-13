import test from "node:test";
import assert from "node:assert/strict";
import {
  createWebsiteStudioDiagnostics,
  buildWebsiteStudioDiagnosticReport
} from "../src/studio/performance-diagnostics.js";

const secrets = [
  "OWNERKEY_abcdefghijklmnopqrstuvwxyz0123456789",
  "Bearer eyJhbGciOiJIUzI1NiJ9.private.signature",
  "private-project-name@example.com",
  "https://private.example.test/path?token=super-secret"
];

test("diagnostic recorder discards arbitrary credential and personal fields", () => {
  const diagnostics = createWebsiteStudioDiagnostics({ clock: () => 1234 });
  diagnostics.record("project_save", {
    area: "projects",
    outcome: "success",
    durationMs: 42,
    reasonCode: "validation",
    ownerKey: secrets[0],
    token: secrets[1],
    email: secrets[2],
    url: secrets[3],
    projectName: "Confidential project",
    projectId: "private-project-id",
    prompt: "confidential prompt"
  });

  const snapshot = diagnostics.snapshot();
  assert.deepEqual(snapshot, [{
    name: "project_save",
    at: 1234,
    area: "projects",
    outcome: "success",
    durationMs: 42,
    reasonCode: "validation"
  }]);
  const serialized = JSON.stringify(snapshot);
  for (const secret of secrets) assert.equal(serialized.includes(secret), false);
  assert.equal(serialized.includes("Confidential project"), false);
  assert.equal(serialized.includes("private-project-id"), false);
  assert.equal(serialized.includes("confidential prompt"), false);
});

test("diagnostic report allowlists event fields and excludes hostile extra properties", () => {
  const report = buildWebsiteStudioDiagnosticReport({
    metrics: {
      editorReadyMs: 250,
      worstInteractionMs: 80,
      cls: 0.02,
      ownerKey: secrets[0],
      token: secrets[1],
      projectName: "Confidential project",
      url: secrets[3]
    },
    events: [{
      name: "website_publish",
      area: "publish",
      outcome: "success",
      durationMs: 100,
      reasonCode: "network",
      ownerKey: secrets[0],
      token: secrets[1],
      email: secrets[2],
      url: secrets[3],
      prompt: "confidential prompt"
    }]
  });

  const serialized = JSON.stringify(report);
  for (const secret of secrets) assert.equal(serialized.includes(secret), false);
  for (const forbidden of ["Confidential project", "private-project-id", "confidential prompt", "ownerKey", "token", "email"]) {
    assert.equal(serialized.includes(forbidden), false);
  }
  assert.deepEqual(report.events, [{
    name: "website_publish",
    area: "publish",
    outcome: "success",
    durationMs: 100,
    reasonCode: "network"
  }]);
  assert.equal(report.metrics.editorReadyMs, 250);
});

test("diagnostics reject unknown event names and keep only bounded allowlisted metadata", () => {
  const diagnostics = createWebsiteStudioDiagnostics({ maxEvents: 2, clock: () => 99 });
  assert.equal(diagnostics.record("custom_event", { ownerKey: secrets[0] }), false);
  diagnostics.record("editor_ready", { area: "not-an-area", outcome: "not-an-outcome", durationMs: -1 });
  diagnostics.record("project_load", { area: "projects", outcome: "error", reasonCode: "not-allowed" });
  diagnostics.record("quality_check", { area: "quality", outcome: "success" });
  const snapshot = diagnostics.snapshot();
  assert.equal(snapshot.length, 2);
  assert.deepEqual(snapshot.map(event => event.name), ["project_load", "quality_check"]);
  assert.equal(JSON.stringify(snapshot).includes(secrets[0]), false);
});
