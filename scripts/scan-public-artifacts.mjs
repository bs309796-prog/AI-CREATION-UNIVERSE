import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("dist");
const textExtensions = new Set([".js", ".mjs", ".cjs", ".html", ".css", ".json", ".map", ".svg", ".txt"]);
const forbidden = [
  ["JWT-like credential", /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g],
  ["private Owner Key value", /["']?ownerKey["']?\s*:\s*["']([A-Za-z0-9_-]{40,64})["']/gi],
  ["private key PEM", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g],
  ["server-side Supabase JWT secret assignment", /SUPABASE_JWT_SECRET\s*[:=]\s*["'][^"']{20,}["']/g],
  ["Cloudflare API token assignment", /CLOUDFLARE_API_TOKEN\s*[:=]\s*["'][^"']{20,}["']/g]
];

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(full));
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

let files;
try {
  files = await walk(root);
} catch {
  throw new Error("Public artifact scan failed: the dist directory is missing. Run the production build first.");
}
if (!files.length) throw new Error("Public artifact scan failed: dist contains no files.");

const findings = [];
let scanned = 0;
for (const file of files) {
  if (!textExtensions.has(path.extname(file).toLowerCase())) continue;
  const source = await readFile(file, "utf8");
  scanned += 1;
  for (const [label, pattern] of forbidden) {
    pattern.lastIndex = 0;
    if (pattern.test(source)) findings.push({ file: path.relative(root, file), label });
  }
}

if (findings.length) {
  for (const finding of findings) {
    process.stderr.write(`Forbidden ${finding.label} detected in public artifact: ${finding.file}\n`);
  }
  throw new Error(`Public artifact scan failed with ${findings.length} finding(s).`);
}
process.stdout.write(`Public artifact scan passed: ${scanned} browser text assets inspected, including any emitted source maps. No embedded JWTs, private Owner Key values, private-key PEM blocks, or server-side API secret assignments were found.\n`);
