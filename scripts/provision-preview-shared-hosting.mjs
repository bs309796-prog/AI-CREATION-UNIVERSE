import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const API = "https://api.cloudflare.com/client/v4";
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const DATABASE_NAME = "acu-shared-hosting-preview-db";
const BUCKET_NAME = "acu-shared-hosting-preview-assets";
const WORKER_NAME = "acu-published-sites-preview";

function requireConfig() {
  if (!ACCOUNT_ID || !API_TOKEN) {
    throw new Error("Preview shared hosting requires CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN secrets.");
  }
}

async function cloudflare(pathname, options = {}) {
  const response = await fetch(API + pathname, {
    method: options.method || "GET",
    headers: { Authorization: "Bearer " + API_TOKEN, "Content-Type": "application/json" },
    ...(options.body ? { body: JSON.stringify(options.body) } : {})
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success !== true) {
    const detail = (payload.errors || []).map(item => item.message).filter(Boolean).join("; ");
    throw new Error("Cloudflare API " + (options.method || "GET") + " " + pathname + " failed (HTTP " + response.status + ")" + (detail ? ": " + detail : ""));
  }
  return payload.result;
}

function runWrangler(args, cwd) {
  const result = spawnSync("npx", ["--yes", "wrangler@4", ...args], {
    cwd, encoding: "utf8", env: process.env
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error("Wrangler command failed: " + args.join(" "));
}

async function main() {
  requireConfig();
  const root = process.cwd();
  const workerDir = path.join(root, "workers", "published-sites");
  const productionConfig = JSON.parse(fs.readFileSync(path.join(root, "wrangler.jsonc"), "utf8"));
  const productionDb = (productionConfig.d1_databases || []).find(item => item.binding === "DB");
  if (!productionDb?.database_id) throw new Error("Cannot verify Production D1 identity; refusing Preview provisioning.");

  const databases = await cloudflare("/accounts/" + ACCOUNT_ID + "/d1/database?per_page=100");
  let database = databases.find(item => item.name === DATABASE_NAME);
  if (!database) {
    database = await cloudflare("/accounts/" + ACCOUNT_ID + "/d1/database", {
      method: "POST",
      body: { name: DATABASE_NAME, primary_location_hint: "apac", read_replication: { mode: "disabled" } }
    });
  }
  if (!database?.uuid || database.uuid === productionDb.database_id) {
    throw new Error("Shared-hosting Preview D1 is missing or matches Production. Refusing deployment.");
  }
  console.log("Verified isolated Shared Hosting Preview D1: " + DATABASE_NAME + " (" + database.uuid + ")");

  // Apply the isolated Worker Preview schema before checking R2 activation.
  // This lets the no-cost D1 preparation complete even when the owner has not
  // enabled R2 billing yet. No Worker is deployed and no public route is added.
  const d1OnlyConfig = path.join(workerDir, ".wrangler-preview-d1.generated.jsonc");
  fs.writeFileSync(d1OnlyConfig, JSON.stringify({
    $schema: "https://raw.githubusercontent.com/cloudflare/workers-sdk/main/packages/wrangler/config-schema.json",
    name: WORKER_NAME + "-d1-migrations",
    main: "index.js",
    compatibility_date: "2026-12-02",
    workers_dev: false,
    d1_databases: [{
      binding: "DB",
      database_name: DATABASE_NAME,
      database_id: database.uuid,
      migrations_dir: "../../migrations"
    }]
  }, null, 2));
  try {
    runWrangler(["d1", "migrations", "apply", DATABASE_NAME, "--remote", "--config", d1OnlyConfig], workerDir);
  } finally {
    fs.rmSync(d1OnlyConfig, { force: true });
  }
  console.log("Verified and applied isolated Shared Hosting Preview D1 migrations. R2/Worker deployment remains a separate gated step.");

  if (process.env.D1_ONLY === "true") {
    const summary = [
      "## Shared Hosting Preview D1-only preparation",
      "",
      "- Dedicated Preview D1: " + DATABASE_NAME + " (" + database.uuid + ")",
      "- Shared-hosting migrations: applied/verified",
      "- R2 inventory or activation: not requested",
      "- Worker deployment, public routes, DNS, and Production resources: not changed"
    ].join("\n");
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
    console.log(summary);
    return;
  }

  const bucketResponse = await cloudflare("/accounts/" + ACCOUNT_ID + "/r2/buckets?per_page=100");
  const buckets = bucketResponse.buckets || bucketResponse;
  let bucket = Array.isArray(buckets) ? buckets.find(item => item.name === BUCKET_NAME) : null;
  if (!bucket) {
    await cloudflare("/accounts/" + ACCOUNT_ID + "/r2/buckets", {
      method: "POST",
      body: { name: BUCKET_NAME, locationHint: "APAC" }
    });
    const refreshed = await cloudflare("/accounts/" + ACCOUNT_ID + "/r2/buckets?per_page=100");
    const refreshedBuckets = refreshed.buckets || refreshed;
    bucket = Array.isArray(refreshedBuckets) ? refreshedBuckets.find(item => item.name === BUCKET_NAME) : null;
  }
  if (!bucket?.name) throw new Error("Cloudflare did not confirm the private Preview R2 bucket.");

  const generatedConfig = path.join(workerDir, ".wrangler-preview.generated.jsonc");
  fs.writeFileSync(generatedConfig, JSON.stringify({
    $schema: "https://raw.githubusercontent.com/cloudflare/workers-sdk/main/packages/wrangler/config-schema.json",
    name: WORKER_NAME,
    main: "index.js",
    compatibility_date: "2026-12-02",
    workers_dev: false,
    d1_databases: [{
      binding: "DB",
      database_name: DATABASE_NAME,
      database_id: database.uuid,
      migrations_dir: "../../migrations"
    }],
    r2_buckets: [{ binding: "SITE_ASSETS", bucket_name: BUCKET_NAME }],
    triggers: { crons: ["17 3 * * *"] },
    vars: {
      SHARED_HOSTING_ENABLED: "false",
      SHARED_HOSTING_DOMAIN: "preview.invalid"
    }
  }, null, 2));

  try {
    runWrangler(["d1", "migrations", "apply", DATABASE_NAME, "--remote", "--config", generatedConfig], workerDir);
    runWrangler(["deploy", "--config", generatedConfig], workerDir);
  } finally {
    fs.rmSync(generatedConfig, { force: true });
  }

  const summary = [
    "## Isolated Shared Hosting Preview provisioning",
    "",
    "- Preview D1: " + DATABASE_NAME + " (" + database.uuid + ")",
    "- Preview R2: " + BUCKET_NAME + " (private; no public bucket URL configured)",
    "- Worker: " + WORKER_NAME,
    "- Worker D1/R2 bindings: generated from the verified Preview resource identifiers",
    "- Shared hosting feature flag: false",
    "- workers.dev and customer routes: disabled/not configured",
    "- Production D1, R2, routes, DNS, and customer hostnames: not changed"
  ].join("\n");
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
  console.log(summary);
}

main().catch(error => {
  console.error("Preview shared-hosting provisioning failed:", error?.message || error);
  process.exitCode = 1;
});
