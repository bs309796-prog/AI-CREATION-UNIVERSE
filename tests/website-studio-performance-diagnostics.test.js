import test from "node:test";
import assert from "node:assert/strict";
import {
  WEBSITE_STUDIO_PERFORMANCE_BUDGETS,
  createWebsiteStudioDiagnostics,
  getWebsiteStudioPerformanceBudgetStatus,
  buildWebsiteStudioDiagnosticReport,
  observeWebsiteStudioPerformance
} from "../src/studio/performance-diagnostics.js";

test("diagnostics accepts only allowlisted event names, areas, outcomes and reason codes", () => {
  let now = 100;
  const diagnostics = createWebsiteStudioDiagnostics({ clock: () => now++ });
  assert.equal(diagnostics.record("project_save", {
    area: "projects", outcome: "error", reasonCode: "quota", durationMs: 42
  }), true);
  assert.equal(diagnostics.record("unknown_event", { area: "private", outcome: "secret" }), false);
  assert.deepEqual(diagnostics.snapshot(), [{
    name: "project_save", at: 100, area: "projects", outcome: "error",
    durationMs: 42, reasonCode: "quota"
  }]);
});

test("diagnostics discards arbitrary payloads and bounds its in-memory event buffer", () => {
  const diagnostics = createWebsiteStudioDiagnostics({ maxEvents: 2, clock: () => 1 });
  diagnostics.record("project_save", {
    area: "projects", outcome: "success", projectName: "private-site",
    ownerKey: "secret", url: "https://private.example"
  });
  diagnostics.record("project_load", { area: "projects", outcome: "success" });
  diagnostics.record("quality_check", { area: "quality", outcome: "success" });
  const events = diagnostics.snapshot();
  assert.equal(events.length, 2);
  assert.deepEqual(events.map(event => event.name), ["project_load", "quality_check"]);
  assert.equal(JSON.stringify(events).includes("private-site"), false);
  assert.equal(JSON.stringify(events).includes("secret"), false);
});

test("diagnostics clamps invalid and extreme durations and supports clear", () => {
  const diagnostics = createWebsiteStudioDiagnostics({ clock: () => 1 });
  diagnostics.record("project_save", { durationMs: -10 });
  diagnostics.record("project_load", { durationMs: 900000 });
  diagnostics.record("quality_check", { durationMs: "not-a-number" });
  assert.deepEqual(diagnostics.snapshot().map(event => event.durationMs), [0, 600000, null]);
  diagnostics.clear();
  assert.deepEqual(diagnostics.snapshot(), []);
});

test("performance budget status distinguishes unmeasured, within-budget and over-budget metrics", () => {
  const result = getWebsiteStudioPerformanceBudgetStatus({
    editorReadyMs: WEBSITE_STUDIO_PERFORMANCE_BUDGETS.editorReadyMs,
    worstInteractionMs: WEBSITE_STUDIO_PERFORMANCE_BUDGETS.interactionMs + 1,
    cls: null
  });
  assert.deepEqual(result.map(item => item.status), ["within-budget", "over-budget", "not-measured"]);
  assert.equal(result[2].value, null);
});

test("diagnostic report contains only approved metrics and bounded event metadata", () => {
  const report = buildWebsiteStudioDiagnosticReport({
    metrics: {
      editorReadyMs: 120, lcpMs: 900, privateMetric: "must-not-appear",
      ownerKey: "private-secret"
    },
    events: [{
      name: "project_save", area: "projects", outcome: "success",
      durationMs: 55, reasonCode: null, projectName: "private-site",
      email: "person@example.com"
    }, {
      name: "not-allowed", area: "private", outcome: "secret"
    }]
  });
  assert.equal(report.transmission, "not-sent");
  assert.equal(report.metrics.editorReadyMs, 120);
  assert.equal(Object.hasOwn(report.metrics, "privateMetric"), false);
  assert.equal(report.events.length, 1);
  assert.equal(Object.hasOwn(report.events[0], "projectName"), false);
  assert.equal(JSON.stringify(report).includes("private-secret"), false);
  assert.equal(JSON.stringify(report).includes("person@example.com"), false);
  assert.ok(report.privacy.excluded.includes("Owner Keys"));
});

test("diagnostics panel exposes latest load, import, export and publish operation outcomes", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  for (const [variable, label] of [
    ["latestProjectLoadDiagnostic", "Last Project Load / Restore"],
    ["latestImportDiagnostic", "Last Website Import"],
    ["latestExportDiagnostic", "Last Website Export"],
    ["latestPublishDiagnostic", "Last Publish / Update"]
  ]) {
    assert.match(source, new RegExp(`const ${variable} = \\[...performanceEvents\\]\\.reverse\\(\\)\\.find\\(event => event\\.name ===`));
    assert.ok(source.includes(label), `missing diagnostics label: ${label}`);
  }
});

test("diagnostic report caps copied events to the most recent 100", () => {
  const events = Array.from({ length: 125 }, (_, index) => ({
    name: "project_save", area: "projects", outcome: "success", durationMs: index
  }));
  const report = buildWebsiteStudioDiagnosticReport({ events });
  assert.equal(report.events.length, 100);
  assert.equal(report.events[0].durationMs, 25);
  assert.equal(report.events.at(-1).durationMs, 124);
});


test("cancelled operations remain a valid allowlisted outcome without extra payload", () => {
  const diagnostics = createWebsiteStudioDiagnostics({ clock: () => 7 });
  assert.equal(diagnostics.record("project_load", {
    area: "projects", outcome: "cancelled", durationMs: 12, projectName: "private"
  }), true);
  assert.deepEqual(diagnostics.snapshot(), [{
    name: "project_load", at: 7, area: "projects", outcome: "cancelled",
    durationMs: 12, reasonCode: null
  }]);
});

test("local load and file-import picker cancellations are recorded without file details", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  assert.match(source, /if \(!choice\) \{\s*diagnosticsRef\.current\?\.record\("project_load", \{ area: "projects", outcome: "cancelled"/);
  const cancellationRecorderStart = source.indexOf("const recordWebsiteImportCancelled");
  const cancellationRecorderEnd = source.indexOf("\n  };", cancellationRecorderStart);
  const cancellationRecorder = source.slice(cancellationRecorderStart, cancellationRecorderEnd);
  assert.match(cancellationRecorder, /outcome: "cancelled"/);
  for (const handler of ["importProject", "importExistingHTML", "importExistingWebsiteZip", "importExistingWebsiteFolder"]) {
    const start = source.indexOf("const " + handler + " =");
    assert.notEqual(start, -1, "missing handler " + handler);
    const end = source.indexOf("\n  };", start);
    const body = source.slice(start, end);
    assert.match(body, /recordWebsiteImportCancelled\(\)/, handler + " should record picker cancellation");
  }
});


test("local and cloud version restore cancellation and completion are instrumented", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const cloudStart = source.indexOf("const restoreCloudVersion =");
  const cloudEnd = source.indexOf("\n  };", cloudStart);
  const cloudRestore = source.slice(cloudStart, cloudEnd);
  assert.match(cloudRestore, /outcome: "cancelled"/);
  assert.match(cloudRestore, /outcome: "success"/);
  const localStart = source.indexOf("const restoreHistoryVersion =");
  const localEnd = source.indexOf("\n  };", localStart);
  const localRestore = source.slice(localStart, localEnd);
  assert.match(localRestore, /outcome: "cancelled"/);
  assert.match(localRestore, /outcome: "success"/);
});

test("JSON backup export records both successful and failed attempts", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const downloadProjectJSON =");
  const end = source.indexOf("\n  };", start);
  const handler = source.slice(start, end);
  assert.match(handler, /outcome: "success"/);
  assert.match(handler, /outcome: "error"/);
});


test("browser performance observer ignores non-finite entries instead of poisoning aggregate metrics", () => {
  const originalObserver = globalThis.PerformanceObserver;
  const originalPerformance = Object.getOwnPropertyDescriptor(globalThis, "performance");
  const instances = [];
  class MockPerformanceObserver {
    static supportedEntryTypes = ["paint", "largest-contentful-paint", "layout-shift", "event", "longtask"];
    constructor(callback) { this.callback = callback; instances.push(this); }
    observe(options) { this.type = options.type; }
    disconnect() { this.disconnected = true; }
  }
  Object.defineProperty(globalThis, "PerformanceObserver", { configurable: true, writable: true, value: MockPerformanceObserver });
  Object.defineProperty(globalThis, "performance", { configurable: true, value: { getEntriesByType: () => [] } });
  try {
    const metrics = {};
    const disconnect = observeWebsiteStudioPerformance(metric => { metrics[metric.name] = metric.value; });
    const emit = (type, entries) => instances.find(observer => observer.type === type).callback({ getEntries: () => entries });
    emit("paint", [{ name: "first-contentful-paint", startTime: Number.NaN }, { name: "first-contentful-paint", startTime: 120 }]);
    emit("largest-contentful-paint", [{ startTime: Number.POSITIVE_INFINITY }, { startTime: 450 }]);
    emit("layout-shift", [{ hadRecentInput: false, startTime: 90, value: Number.NaN }, { hadRecentInput: false, startTime: 100, value: 0.04 }]);
    emit("event", [{ interactionId: 1, duration: Number.NaN }, { interactionId: 2, duration: 35 }]);
    emit("longtask", [{ duration: Number.NaN }, { duration: 22 }]);
    assert.equal(metrics.firstContentfulPaintMs, 120);
    assert.equal(metrics.lcpMs, 450);
    assert.equal(metrics.cls, 0.04);
    assert.equal(metrics.worstInteractionMs, 35);
    assert.equal(metrics.longTaskCount, 1);
    assert.equal(metrics.longTaskTotalMs, 22);
    disconnect();
    assert.ok(instances.every(observer => observer.disconnected));
  } finally {
    if (originalObserver === undefined) delete globalThis.PerformanceObserver;
    else Object.defineProperty(globalThis, "PerformanceObserver", { configurable: true, writable: true, value: originalObserver });
    if (originalPerformance) Object.defineProperty(globalThis, "performance", originalPerformance);
  }
});


test("opening a saved local project records success and preserves editor on invalid data", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const openSavedProject =");
  const end = source.indexOf("\n  };", start);
  const handler = source.slice(start, end);
  assert.match(handler, /const startedAt =/);
  assert.match(handler, /try \{/);
  assert.match(handler, /record\("project_load", \{ area: "projects", outcome: "success"/);
  assert.match(handler, /record\("project_load", \{ area: "projects", outcome: "error", reasonCode: "validation"/);
  assert.match(handler, /current editor content was not replaced/);
  assert.doesNotMatch(handler, /record\("project_load", \{[^}]*projectName/);
});


test("CLS uses the largest session window instead of summing shifts across the page lifetime", () => {
  const originalObserver = globalThis.PerformanceObserver;
  const originalPerformance = Object.getOwnPropertyDescriptor(globalThis, "performance");
  const instances = [];
  class MockPerformanceObserver {
    static supportedEntryTypes = ["layout-shift"];
    constructor(callback) { this.callback = callback; instances.push(this); }
    observe(options) { this.type = options.type; }
    disconnect() {}
  }
  Object.defineProperty(globalThis, "PerformanceObserver", { configurable: true, writable: true, value: MockPerformanceObserver });
  Object.defineProperty(globalThis, "performance", { configurable: true, value: { getEntriesByType: () => [] } });
  try {
    const metrics = {};
    observeWebsiteStudioPerformance(metric => { metrics[metric.name] = metric.value; });
    const observer = instances.find(item => item.type === "layout-shift");
    observer.callback({ getEntries: () => [
      { startTime: 100, value: 0.08, hadRecentInput: false },
      { startTime: 700, value: 0.07, hadRecentInput: false },
      { startTime: 1900, value: 0.06, hadRecentInput: false },
      { startTime: 2500, value: 0.03, hadRecentInput: true }
    ] });
    assert.equal(metrics.cls, 0.15);
  } finally {
    if (originalObserver === undefined) delete globalThis.PerformanceObserver;
    else Object.defineProperty(globalThis, "PerformanceObserver", { configurable: true, writable: true, value: originalObserver });
    if (originalPerformance) Object.defineProperty(globalThis, "performance", originalPerformance);
  }
});

test("CLS starts a new session after five seconds even when shifts remain close together", () => {
  const originalObserver = globalThis.PerformanceObserver;
  const originalPerformance = Object.getOwnPropertyDescriptor(globalThis, "performance");
  const instances = [];
  class MockPerformanceObserver {
    static supportedEntryTypes = ["layout-shift"];
    constructor(callback) { this.callback = callback; instances.push(this); }
    observe(options) { this.type = options.type; }
    disconnect() {}
  }
  Object.defineProperty(globalThis, "PerformanceObserver", { configurable: true, writable: true, value: MockPerformanceObserver });
  Object.defineProperty(globalThis, "performance", { configurable: true, value: { getEntriesByType: () => [] } });
  try {
    const metrics = {};
    observeWebsiteStudioPerformance(metric => { metrics[metric.name] = metric.value; });
    instances.find(item => item.type === "layout-shift").callback({ getEntries: () => [
      { startTime: 100, value: 0.01, hadRecentInput: false },
      { startTime: 1000, value: 0.01, hadRecentInput: false },
      { startTime: 1900, value: 0.01, hadRecentInput: false },
      { startTime: 2800, value: 0.01, hadRecentInput: false },
      { startTime: 3700, value: 0.01, hadRecentInput: false },
      { startTime: 4600, value: 0.01, hadRecentInput: false },
      { startTime: 5500, value: 0.02, hadRecentInput: false },
      { startTime: 5900, value: 0.03, hadRecentInput: false }
    ] });
    assert.equal(metrics.cls, 0.06);
  } finally {
    if (originalObserver === undefined) delete globalThis.PerformanceObserver;
    else Object.defineProperty(globalThis, "PerformanceObserver", { configurable: true, writable: true, value: originalObserver });
    if (originalPerformance) Object.defineProperty(globalThis, "performance", originalPerformance);
  }
});

test("navigation timing ignores non-finite and negative values", () => {
  const originalObserver = globalThis.PerformanceObserver;
  const originalPerformance = Object.getOwnPropertyDescriptor(globalThis, "performance");
  Object.defineProperty(globalThis, "PerformanceObserver", { configurable: true, writable: true, value: undefined });
  Object.defineProperty(globalThis, "performance", {
    configurable: true,
    value: {
      getEntriesByType: () => [{
        startTime: Number.NaN,
        responseStart: Number.POSITIVE_INFINITY,
        domContentLoadedEventEnd: Number.NaN,
        loadEventEnd: -1
      }]
    }
  });
  try {
    const metrics = {};
    observeWebsiteStudioPerformance(metric => { metrics[metric.name] = metric.value; });
    assert.deepEqual(metrics, {});
  } finally {
    if (originalObserver === undefined) delete globalThis.PerformanceObserver;
    else Object.defineProperty(globalThis, "PerformanceObserver", { configurable: true, writable: true, value: originalObserver });
    if (originalPerformance) Object.defineProperty(globalThis, "performance", originalPerformance);
  }
});

test("navigation timing reports only finite non-negative values", () => {
  const originalObserver = globalThis.PerformanceObserver;
  const originalPerformance = Object.getOwnPropertyDescriptor(globalThis, "performance");
  Object.defineProperty(globalThis, "PerformanceObserver", { configurable: true, writable: true, value: undefined });
  Object.defineProperty(globalThis, "performance", {
    configurable: true,
    value: {
      getEntriesByType: () => [{
        startTime: 5,
        responseStart: 45,
        domContentLoadedEventEnd: 80,
        loadEventEnd: 120
      }]
    }
  });
  try {
    const metrics = {};
    observeWebsiteStudioPerformance(metric => { metrics[metric.name] = metric.value; });
    assert.deepEqual(metrics, {
      timeToFirstByteMs: 40,
      domContentLoadedMs: 80,
      loadEventMs: 120
    });
  } finally {
    if (originalObserver === undefined) delete globalThis.PerformanceObserver;
    else Object.defineProperty(globalThis, "PerformanceObserver", { configurable: true, writable: true, value: originalObserver });
    if (originalPerformance) Object.defineProperty(globalThis, "performance", originalPerformance);
  }
});


test("HTML, ZIP and folder imports plus website ZIP export expose complete diagnostic outcomes", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const extractHandler = name => {
    const start = source.indexOf(`const ${name} =`);
    assert.notEqual(start, -1, `missing handler ${name}`);
    const end = source.indexOf(String.fromCharCode(10) + "  };", start);
    assert.notEqual(end, -1, `could not find end of handler ${name}`);
    return source.slice(start, end);
  };

  const htmlImport = extractHandler("importExistingHTML");
  assert.ok(htmlImport.includes("recordWebsiteImportCancelled()"), "HTML import should record picker cancellation");
  for (const outcome of ['outcome: "success"', 'outcome: "error"']) {
    assert.ok(htmlImport.includes(outcome), "HTML import missing " + outcome);
  }
  const cancellationRecorder = extractHandler("recordWebsiteImportCancelled");
  assert.ok(cancellationRecorder.includes('outcome: "cancelled"'));
  assert.ok(htmlImport.includes('event.target.value = ""'));

  const sharedApply = extractHandler("applyImportedWebsite");
  assert.ok(sharedApply.includes('record("website_import", { area: "import", outcome: "success"'));

  for (const [name, label] of [
    ["importExistingWebsiteZip", "Website ZIP"],
    ["importExistingWebsiteFolder", "Website folder"]
  ]) {
    const handler = extractHandler(name);
    assert.ok(handler.includes("recordWebsiteImportCancelled()"), name + " should record picker cancellation");
    assert.ok(handler.includes("applyImportedWebsite(imported, "), `${name} should use shared success instrumentation`);
    assert.ok(handler.includes('outcome: "error"'), `${name} should record failed imports`);
    assert.ok(handler.includes("finally {"));
    assert.ok(handler.includes('event.target.value = ""'));
    assert.ok(handler.includes(label));
  }

  const websiteExport = extractHandler("exportWebsite");
  assert.ok(websiteExport.includes('record("website_export", { area: "export", outcome: "success"'));
  assert.ok(websiteExport.includes('record("website_export", { area: "export", outcome: "error"'));
});

test("pre-publish quality audit records failures without replacing the current report", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");
  const start = source.indexOf("const runWebsiteAudit =");
  const end = source.indexOf(String.fromCharCode(10) + "  };", start);
  const handler = source.slice(start, end);
  assert.ok(handler.includes("try {"));
  assert.ok(handler.includes('record("quality_check", { area: "quality", outcome: "success"'));
  assert.ok(handler.includes("catch (error)"));
  assert.ok(handler.includes('record("quality_check", { area: "quality", outcome: "error", reasonCode: "unknown"'));
  assert.ok(handler.includes("Pre-publish check could not be completed"));
  assert.ok(!handler.includes("setQualityReport([])"));
});


test("navigation timing API failures do not break editor performance observation", () => {
  const originalObserver = globalThis.PerformanceObserver;
  const originalPerformance = Object.getOwnPropertyDescriptor(globalThis, "performance");
  Object.defineProperty(globalThis, "PerformanceObserver", { configurable: true, writable: true, value: undefined });
  Object.defineProperty(globalThis, "performance", {
    configurable: true,
    value: {
      getEntriesByType() { throw new Error("navigation timing unavailable"); }
    }
  });
  try {
    const metrics = [];
    const disconnect = observeWebsiteStudioPerformance(metric => metrics.push(metric));
    assert.deepEqual(metrics, []);
    assert.doesNotThrow(disconnect);
  } finally {
    if (originalObserver === undefined) delete globalThis.PerformanceObserver;
    else Object.defineProperty(globalThis, "PerformanceObserver", { configurable: true, writable: true, value: originalObserver });
    if (originalPerformance) Object.defineProperty(globalThis, "performance", originalPerformance);
  }
});


test("performance diagnostics never transmit or persist diagnostic data", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/studio/performance-diagnostics.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /\\b(?:fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource)\\b/);
  assert.doesNotMatch(source, /\\b(?:localStorage|sessionStorage|indexedDB)\\b/);
  assert.doesNotMatch(source, /document\\.cookie|navigator\\.sendBeacon/);
  assert.doesNotMatch(source, /getEntriesByType\\(\\s*["']resource["']\\s*\\)/);
});
