import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const API = "https://api.cloudflare.com/client/v4";
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const DATABASE_NAME = "acu-website-studio-preview-db";
const PAGES_PROJECT = "ai-creation-universe";

function requireConfig() {
  if (!ACCOUNT_ID || !API_TOKEN) {
    throw new Error("Cloudflare provisioning requires CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN GitHub Actions secrets. The token needs D1 Write and Pages Write permissions.");
  }
}

async function cloudflare(pathname, options = {}) {
  const method = options.method || "GET";
  const response = await fetch(API + pathname, {
    method,
    headers: { Authorization: "Bearer " + API_TOKEN, "Content-Type": "application/json" },
    ...(options.body ? { body: JSON.stringify(options.body) } : {})
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success !== true) {
    const detail = (payload.errors || []).map(item => item.message).filter(Boolean).join("; ");
    throw new Error("Cloudflare API " + method + " " + pathname + " failed (HTTP " + response.status + ")" + (detail ? ": " + detail : ""));
  }
  return payload.result;
}

function runWrangler(args) {
  const result = spawnSync("npx", ["--yes", "wrangler@4", ...args], { cwd: process.cwd(), encoding: "utf8", env: process.env });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error("Wrangler command failed: d1 " + args.slice(1).join(" "));
  return result.stdout || "";
}

async function main() {
  requireConfig();
  const wranglerConfig = JSON.parse(fs.readFileSync("wrangler.jsonc", "utf8"));
  const productionBinding = (wranglerConfig.d1_databases || []).find(item => item.binding === "DB");
  if (!productionBinding || !productionBinding.database_id) throw new Error("Could not verify the existing Production DB binding in wrangler.jsonc; refusing to provision Preview.");
  const productionDatabaseId = productionBinding.database_id;

  const databases = await cloudflare("/accounts/" + ACCOUNT_ID + "/d1/database?per_page=100");
  let previewDatabase = databases.find(item => item.name === DATABASE_NAME);
  if (!previewDatabase) {
    previewDatabase = await cloudflare("/accounts/" + ACCOUNT_ID + "/d1/database", {
      method: "POST",
      body: { name: DATABASE_NAME, primary_location_hint: "apac", read_replication: { mode: "disabled" } }
    });
    console.log("Created isolated Preview D1 database: " + previewDatabase.name);
  } else {
    console.log("Reusing existing Preview D1 database: " + previewDatabase.name);
  }
  if (!previewDatabase.uuid || previewDatabase.uuid === productionDatabaseId) {
    throw new Error("Preview D1 identity is missing or matches Production. Refusing to apply migrations.");
  }

  const tempConfig = path.join(process.cwd(), ".wrangler-preview-d1.generated.jsonc");
  fs.writeFileSync(tempConfig, JSON.stringify({
    $schema: "./node_modules/wrangler/config-schema.json",
    name: "acu-preview-d1-migrations",
    compatibility_date: "2026-12-02",
    d1_databases: [{ binding: "DB", database_name: DATABASE_NAME, database_id: previewDatabase.uuid, migrations_dir: "migrations" }]
  }, null, 2));
  let migrationCount = 0;
  try {
    runWrangler(["d1", "migrations", "apply", DATABASE_NAME, "--remote", "--config", tempConfig]);
    const migrationFiles = fs.readdirSync("migrations").filter(name => /^\d+_.*\.sql$/.test(name)).sort();
    const appliedResponse = await cloudflare("/accounts/" + ACCOUNT_ID + "/d1/database/" + previewDatabase.uuid + "/raw", {
      method: "POST",
      body: { sql: "SELECT name FROM d1_migrations ORDER BY name", params: [] }
    });
    const appliedResult = Array.isArray(appliedResponse) ? appliedResponse[0] : appliedResponse;
    const rawRows = appliedResult && appliedResult.results && appliedResult.results.rows;
    const appliedNames = Array.isArray(rawRows) ? rawRows.map(row => Array.isArray(row) ? String(row[0]) : String(row.name || "")) : [];
    const appliedSet = new Set(appliedNames.map(name => name.replace(/\.sql$/, "")));
    const missing = migrationFiles.filter(name => !appliedSet.has(name.replace(/\.sql$/, "")));
    if (missing.length) throw new Error("Preview D1 migration verification is incomplete: " + missing.join(", "));

    const schemaResponse = await cloudflare("/accounts/" + ACCOUNT_ID + "/d1/database/" + previewDatabase.uuid + "/raw", {
      method: "POST",
      body: {
        sql: "SELECT name,type,\\"notnull\\" AS notnull_flag FROM pragma_table_info('website_store_payment_webhook_events')",
        params: []
      }
    });
    const schemaResult = Array.isArray(schemaResponse) ? schemaResponse[0] : schemaResponse;
    const schemaRows = Array.isArray(schemaResult?.results?.rows) ? schemaResult.results.rows : [];
    const schemaColumns = schemaRows.map(row => Array.isArray(row)
      ? { name: String(row[0] || ""), type: String(row[1] || ""), notnull: Number(row[2] || 0) }
      : { name: String(row.name || ""), type: String(row.type || ""), notnull: Number(row.notnull_flag || 0) });
    const claimTokenColumn = schemaColumns.find(column => column.name === "processing_claim_token");
    const processingLeaseColumn = schemaColumns.find(column => column.name === "processing_started_at");
    if (!claimTokenColumn || claimTokenColumn.type.toUpperCase() !== "TEXT" || claimTokenColumn.notnull !== 0) {
      throw new Error("Preview D1 webhook claim-token schema verification failed: expected nullable TEXT processing_claim_token column.");
    }
    if (!processingLeaseColumn) {
      throw new Error("Preview D1 webhook processing lease column is missing.");
    }
    console.log("Verified Preview webhook schema: nullable TEXT processing_claim_token and processing_started_at are present.");
    migrationCount = migrationFiles.length;
  } finally {
    fs.rmSync(tempConfig, { force: true });
  }

  const projectPath = "/accounts/" + ACCOUNT_ID + "/pages/projects/" + PAGES_PROJECT;
  const before = await cloudflare(projectPath);
  const productionPageDb = before.deployment_configs && before.deployment_configs.production && before.deployment_configs.production.d1_databases && before.deployment_configs.production.d1_databases.DB && before.deployment_configs.production.d1_databases.DB.id;
  if (productionPageDb && productionPageDb !== productionDatabaseId) {
    throw new Error("Production Pages DB binding differs from wrangler.jsonc. Refusing to change Pages Preview until Production binding is reconciled.");
  }
  if (productionPageDb === previewDatabase.uuid) throw new Error("Production Pages DB is the proposed Preview DB. Refusing to continue.");

  await cloudflare(projectPath, {
    method: "PATCH",
    body: { deployment_configs: { preview: { d1_databases: { DB: { id: previewDatabase.uuid } } } } }
  });
  // Cloudflare Pages environment configuration can take a short time to become
  // visible through the read API after PATCH. Poll the Preview binding instead
  // of treating a transient stale read as a provisioning failure.
  let after = null;
  let previewBinding = null;
  let productionBindingAfter = null;
  for (let attempt = 1; attempt <= 8; attempt += 1) {
    after = await cloudflare(projectPath);
    previewBinding = after.deployment_configs && after.deployment_configs.preview && after.deployment_configs.preview.d1_databases && after.deployment_configs.preview.d1_databases.DB && after.deployment_configs.preview.d1_databases.DB.id;
    productionBindingAfter = after.deployment_configs && after.deployment_configs.production && after.deployment_configs.production.d1_databases && after.deployment_configs.production.d1_databases.DB && after.deployment_configs.production.d1_databases.DB.id;
    if (productionBindingAfter && productionBindingAfter !== productionDatabaseId) {
      throw new Error("Production Pages DB binding unexpectedly changed during Preview configuration.");
    }
    if (previewBinding === previewDatabase.uuid) break;
    if (attempt < 8) {
      console.log("Preview DB binding is not visible yet (check " + attempt + "/8); retrying in 2 seconds.");
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
  if (previewBinding !== previewDatabase.uuid) {
    throw new Error("Cloudflare did not confirm the isolated Preview DB binding after 8 read attempts; expected " + previewDatabase.uuid + " but received " + (previewBinding || "no DB binding") + ".");
  }

  const summary = [
    "## Website Studio Preview D1 provisioning",
    "",
    "- Dedicated Preview D1 database: provisioned and identity-checked",
    "- Database name: " + DATABASE_NAME,
    "- Database ID: " + previewDatabase.uuid,
    "- Production DB ID: " + productionDatabaseId,
    "- Applied migrations: " + migrationCount,
    "- Pages Preview binding DB: configured and read back successfully",
    "- Pages Production binding: left unchanged",
    "- PREVIEW_DB_ISOLATED: intentionally remains unset/false until Preview Access protection is configured",
    ""
  ].join("\n");
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
}

main().catch(error => {
  console.error(error.message || "Preview D1 provisioning failed.");
  process.exitCode = 1;
});