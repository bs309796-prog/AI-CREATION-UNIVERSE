/**
 * Privacy-first Website Studio performance diagnostics.
 *
 * This module never sends data, reads project content, inspects URLs, or persists
 * diagnostics. Callers may explicitly copy a bounded aggregate report for support.
 */

export const WEBSITE_STUDIO_PERFORMANCE_BUDGETS = Object.freeze({
  editorReadyMs: 2500,
  interactionMs: 200,
  layoutShiftScore: 0.1,
  saveFeedbackMs: 1000,
  qualityCheckMs: 2000,
  initialJavaScriptGzipBytes: 250 * 1024,
  studioChunkGzipBytes: 350 * 1024
});

const EVENT_NAMES = new Set([
  "editor_ready",
  "project_save",
  "project_load",
  "quality_check",
  "website_import",
  "website_export",
  "website_publish"
]);
const AREAS = new Set(["editor", "projects", "quality", "import", "export", "publish"]);
const OUTCOMES = new Set(["success", "error", "cancelled"]);
const REASON_CODES = new Set([
  "network",
  "permission",
  "validation",
  "quota",
  "timeout",
  "unsupported",
  "unknown"
]);

const hasMetricValue = value => value !== null && value !== undefined && value !== "";
const finiteNonNegative = value => {
  if (!hasMetricValue(value)) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
};

const finiteDuration = value => {
  if (!hasMetricValue(value)) return null;
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(number, 600000)) : null;
};

function safeMetric(value, digits = 2) {
  if (!hasMetricValue(value)) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return null;
  const factor = 10 ** digits;
  return Math.round(number * factor) / factor;
}

/**
 * Bounded in-memory event buffer. Only fixed event names and enum metadata are
 * accepted; arbitrary payloads, text, URLs, IDs and credentials are discarded.
 */
export function createWebsiteStudioDiagnostics({ maxEvents = 100, clock = () => Date.now() } = {}) {
  const limit = Math.max(1, Math.min(200, Math.floor(Number(maxEvents) || 100)));
  const events = [];

  return Object.freeze({
    record(name, details = {}) {
      if (!EVENT_NAMES.has(name)) return false;
      const event = {
        name,
        at: safeMetric(clock(), 0),
        area: AREAS.has(details.area) ? details.area : "editor",
        outcome: OUTCOMES.has(details.outcome) ? details.outcome : "success",
        durationMs: finiteDuration(details.durationMs),
        reasonCode: REASON_CODES.has(details.reasonCode) ? details.reasonCode : null
      };
      events.push(event);
      if (events.length > limit) events.splice(0, events.length - limit);
      return true;
    },
    snapshot() {
      return events.map(event => ({ ...event }));
    },
    clear() {
      events.length = 0;
    }
  });
}

/**
 * Observe aggregate browser vitals only. No resource URLs, DOM text, form values,
 * project data, user-agent, IP address or storage are collected.
 */
export function observeWebsiteStudioPerformance(onMetric) {
  if (typeof onMetric !== "function" || typeof globalThis.performance === "undefined") {
    return () => {};
  }

  const observers = [];
  const latest = { firstContentfulPaintMs: null, lcpMs: null, worstInteractionMs: null, cls: 0, longTaskCount: 0, longTaskTotalMs: 0 };
  let clsSessionStart = null;
  let clsSessionLastTime = null;
  let clsSessionValue = 0;
  let clsMaxSessionValue = 0;
  const publish = (name, value) => onMetric({ name, value: safeMetric(value, 3) });

  const observe = (type, callback) => {
    if (typeof PerformanceObserver === "undefined") return;
    try {
      if (!PerformanceObserver.supportedEntryTypes?.includes(type)) return;
      const observer = new PerformanceObserver(list => callback(list.getEntries()));
      observer.observe({ type, buffered: true, durationThreshold: 40 });
      observers.push(observer);
    } catch {
      // Unsupported observer options are a non-fatal diagnostics limitation.
    }
  };

  observe("paint", entries => {
    for (const entry of entries) {
      if (entry.name === "first-contentful-paint") {
        const startTime = finiteNonNegative(entry.startTime);
        if (startTime !== null) latest.firstContentfulPaintMs = startTime;
      }
    }
    if (latest.firstContentfulPaintMs !== null) publish("firstContentfulPaintMs", latest.firstContentfulPaintMs);
  });

  observe("largest-contentful-paint", entries => {
    for (const entry of entries) {
      const startTime = finiteNonNegative(entry.startTime);
      if (startTime !== null) latest.lcpMs = startTime;
    }
    publish("lcpMs", latest.lcpMs);
  });

  observe("layout-shift", entries => {
    const shifts = entries
      .filter(entry => !entry.hadRecentInput)
      .map(entry => ({
        startTime: finiteNonNegative(entry.startTime),
        value: finiteNonNegative(entry.value)
      }))
      .filter(entry => entry.startTime !== null && entry.value !== null)
      .sort((a, b) => a.startTime - b.startTime);

    for (const shift of shifts) {
      const startsNewSession = clsSessionStart === null ||
        shift.startTime - clsSessionLastTime > 1000 ||
        shift.startTime - clsSessionStart > 5000;
      if (startsNewSession) {
        clsSessionStart = shift.startTime;
        clsSessionValue = 0;
      }
      clsSessionValue += shift.value;
      clsSessionLastTime = shift.startTime;
      clsMaxSessionValue = Math.max(clsMaxSessionValue, clsSessionValue);
    }
    latest.cls = clsMaxSessionValue;
    publish("cls", latest.cls);
  });

  observe("event", entries => {
    for (const entry of entries) {
      if (!entry.interactionId) continue;
      const duration = finiteNonNegative(entry.duration);
      if (duration !== null) latest.worstInteractionMs = Math.max(latest.worstInteractionMs ?? 0, duration);
    }
    if (latest.worstInteractionMs !== null) publish("worstInteractionMs", latest.worstInteractionMs);
  });

  observe("longtask", entries => {
    const durations = entries.map(entry => finiteNonNegative(entry.duration)).filter(value => value !== null);
    latest.longTaskCount += durations.length;
    latest.longTaskTotalMs += durations.reduce((sum, duration) => sum + duration, 0);
    publish("longTaskCount", latest.longTaskCount);
    publish("longTaskTotalMs", latest.longTaskTotalMs);
  });

  let navigation = null;
  try {
    navigation = globalThis.performance.getEntriesByType?.("navigation")?.[0] ?? null;
  } catch {
    // Navigation Timing can be unavailable or blocked in embedded browser contexts.
  }
  if (navigation) {
    const responseStart = finiteNonNegative(navigation.responseStart);
    const navigationStart = finiteNonNegative(navigation.startTime);
    if (responseStart !== null && responseStart > 0 && navigationStart !== null && responseStart >= navigationStart) {
      publish("timeToFirstByteMs", responseStart - navigationStart);
    }
    const domContentLoaded = finiteNonNegative(navigation.domContentLoadedEventEnd);
    const loadEvent = finiteNonNegative(navigation.loadEventEnd);
    if (domContentLoaded !== null) publish("domContentLoadedMs", domContentLoaded);
    if (loadEvent !== null) publish("loadEventMs", loadEvent);
  }

  return () => observers.forEach(observer => {
    try { observer.disconnect(); } catch { /* Ignore browser teardown errors. */ }
  });
}

export function getWebsiteStudioPerformanceBudgetStatus(metrics = {}) {
  const checks = [
    ["editorReadyMs", WEBSITE_STUDIO_PERFORMANCE_BUDGETS.editorReadyMs],
    ["worstInteractionMs", WEBSITE_STUDIO_PERFORMANCE_BUDGETS.interactionMs],
    ["cls", WEBSITE_STUDIO_PERFORMANCE_BUDGETS.layoutShiftScore]
  ];
  return checks.map(([name, budget]) => {
    const value = safeMetric(metrics[name], 3);
    return {
      name,
      value,
      budget,
      status: value === null ? "not-measured" : value <= budget ? "within-budget" : "over-budget"
    };
  });
}

/**
 * A user-copyable report. It contains only coarse app metrics and bounded event
 * metadata; callers must not append project or account data.
 */
export function buildWebsiteStudioDiagnosticReport({ metrics = {}, events = [] } = {}) {
  const safeMetrics = {};
  for (const name of ["timeToFirstByteMs", "firstContentfulPaintMs", "domContentLoadedMs", "loadEventMs", "lcpMs", "worstInteractionMs", "cls", "longTaskCount", "longTaskTotalMs", "editorReadyMs"]) {
    safeMetrics[name] = safeMetric(metrics[name], 3);
  }
  const safeEvents = events.slice(-100).filter(event => EVENT_NAMES.has(event?.name)).map(event => ({
    name: event.name,
    area: AREAS.has(event.area) ? event.area : "editor",
    outcome: OUTCOMES.has(event.outcome) ? event.outcome : "success",
    durationMs: finiteDuration(event.durationMs),
    reasonCode: REASON_CODES.has(event.reasonCode) ? event.reasonCode : null
  }));
  return {
    schemaVersion: 1,
    product: "AI Creation Universe Website Studio",
    capturedAt: new Date().toISOString(),
    transmission: "not-sent",
    metrics: safeMetrics,
    budgets: getWebsiteStudioPerformanceBudgetStatus(safeMetrics),
    events: safeEvents,
    privacy: {
      included: ["aggregate performance timings", "allowlisted operation names and outcomes"],
      excluded: ["website content", "prompts", "project names or IDs", "Owner Keys", "account identifiers", "email addresses", "cookies", "tokens", "IP addresses", "URLs", "form contents"]
    }
  };
}
