import { gzipSync } from "node:zlib";

const KIB = 1024;
const INITIAL_JS_GZIP_BUDGET = 250 * KIB;
const WEBSITE_STUDIO_CHUNK_GZIP_BUDGET = 350 * KIB;

function gzipBytes(code) {
  return gzipSync(Buffer.from(code || ""), { level: 9 }).byteLength;
}

function collectInitialChunks(bundle) {
  const chunks = new Map(Object.entries(bundle).filter(([, item]) => item.type === "chunk"));
  const visited = new Set();
  const visit = fileName => {
    if (visited.has(fileName)) return;
    const chunk = chunks.get(fileName);
    if (!chunk) return;
    visited.add(fileName);
    for (const imported of chunk.imports || []) visit(imported);
  };
  for (const [fileName, chunk] of chunks) {
    if (chunk.isEntry) visit(fileName);
  }
  return [...visited].map(fileName => chunks.get(fileName)).filter(Boolean);
}

function findWebsiteStudioChunks(bundle) {
  return Object.values(bundle).filter(item =>
    item.type === "chunk" &&
    Object.keys(item.modules || {}).some(id => /(?:^|\/)src\/WebsiteStudio\.jsx(?:\?|$)/.test(id))
  );
}

/**
 * Reports compressed JavaScript budgets during production builds.
 * It is advisory by design until the final integrated baseline is measured.
 * No source maps, file contents, project data or user data are emitted.
 */
export function websiteStudioPerformanceBudgetPlugin() {
  return {
    name: "acu-website-studio-performance-budgets",
    apply: "build",
    generateBundle(_options, bundle) {
      const initialChunks = collectInitialChunks(bundle);
      const studioChunks = findWebsiteStudioChunks(bundle);
      const initialBytes = initialChunks.reduce((sum, chunk) => sum + gzipBytes(chunk.code), 0);
      const studioBytes = studioChunks.reduce((sum, chunk) => sum + gzipBytes(chunk.code), 0);
      const rows = [
        ["Initial static JavaScript", initialBytes, INITIAL_JS_GZIP_BUDGET],
        ["Website Studio lazy chunk(s)", studioBytes, WEBSITE_STUDIO_CHUNK_GZIP_BUDGET]
      ];
      console.info("[ACU performance budgets] gzip sizes:");
      for (const [label, bytes, budget] of rows) {
        const status = bytes <= budget ? "WITHIN TARGET" : "OVER TARGET";
        console.info(`  ${label}: ${(bytes / KIB).toFixed(2)} KiB / ${(budget / KIB).toFixed(0)} KiB — ${status}`);
      }
      if (studioChunks.length === 0) {
        console.warn("[ACU performance budgets] WebsiteStudio.jsx was not found in a generated JavaScript chunk; lazy-chunk budget was not measured.");
      }
      if (rows.some(([, bytes, budget]) => bytes > budget)) {
        console.warn("[ACU performance budgets] One or more advisory targets are exceeded. Review lazy loading and dependency boundaries; this plugin does not fail the build.");
      }
    }
  };
}
