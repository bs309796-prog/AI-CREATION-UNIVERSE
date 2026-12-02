import fs from "node:fs";

const API = "https://api.cloudflare.com/client/v4";
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const OWNER_EMAIL = String(process.env.PREVIEW_ACCESS_EMAIL || "").trim().toLowerCase();
const APP_NAME = "AI Creation Universe Website Studio Preview";
const APP_DOMAIN = "*.ai-creation-universe.pages.dev";

async function cloudflare(pathname, options = {}) {
  const response = await fetch(API + pathname, {
    method: options.method || "GET",
    headers: { Authorization: "Bearer " + API_TOKEN, "Content-Type": "application/json" },
    ...(options.body ? { body: JSON.stringify(options.body) } : {})
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success !== true) {
    const detail = (payload.errors || []).map(item => item.message).filter(Boolean).join("; ");
    const message = "Cloudflare Access API " + (options.method || "GET") + " " + pathname +
      " failed (HTTP " + response.status + ")" + (detail ? ": " + detail : "");
    if (response.status === 403) {
      throw new Error(message + ". The API token needs Access: Apps and Policies Write permission.");
    }
    throw new Error(message);
  }
  return payload.result;
}

async function main() {
  if (!ACCOUNT_ID || !API_TOKEN) throw new Error("Cloudflare account credentials are required.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(OWNER_EMAIL)) {
    throw new Error("Set PREVIEW_ACCESS_EMAIL to the owner's login email as a protected GitHub Actions secret.");
  }

  const listed = await cloudflare("/accounts/" + ACCOUNT_ID + "/access/apps?per_page=100");
  const apps = Array.isArray(listed) ? listed : (listed.apps || []);
  let app = apps.find(item => item.name === APP_NAME || item.domain === APP_DOMAIN);
  if (!app) {
    app = await cloudflare("/accounts/" + ACCOUNT_ID + "/access/apps", {
      method: "POST",
      body: {
        name: APP_NAME,
        domain: APP_DOMAIN,
        type: "self_hosted",
        session_duration: "24h",
        auto_redirect_to_identity: true
      }
    });
  }
  if (!app?.id || app.domain !== APP_DOMAIN) {
    throw new Error("An existing Access application conflicts with the expected Preview wildcard hostname. Review it manually; no policy was changed.");
  }

  const policyResult = await cloudflare("/accounts/" + ACCOUNT_ID + "/access/apps/" + app.id + "/policies?per_page=100");
  const policies = Array.isArray(policyResult) ? policyResult : (policyResult.policies || []);
  const policyName = "Allow Website Studio owner Preview access";
  const existing = policies.find(item => item.name === policyName);
  const policy = {
    name: policyName,
    decision: "allow",
    include: [{ email: { email: OWNER_EMAIL } }],
    exclude: [],
    require: []
  };
  if (existing?.id) {
    await cloudflare("/accounts/" + ACCOUNT_ID + "/access/apps/" + app.id + "/policies/" + existing.id, {
      method: "PUT", body: policy
    });
  } else {
    await cloudflare("/accounts/" + ACCOUNT_ID + "/access/apps/" + app.id + "/policies", {
      method: "POST", body: policy
    });
  }

  const verifiedResult = await cloudflare("/accounts/" + ACCOUNT_ID + "/access/apps/" + app.id + "/policies?per_page=100");
  const verifiedPolicies = Array.isArray(verifiedResult) ? verifiedResult : (verifiedResult.policies || []);
  const verified = verifiedPolicies.find(item => item.name === policyName && item.decision === "allow" &&
    (item.include || []).some(rule => rule.email?.email?.toLowerCase() === OWNER_EMAIL));
  if (!verified) throw new Error("Cloudflare Access did not return the owner-only policy after configuration.");

  // Only open Preview write access after the owner-only Access policy and the
  // isolated Pages Preview D1 binding have both been read back successfully.
  const databases = await cloudflare("/accounts/" + ACCOUNT_ID + "/d1/database?per_page=100");
  const previewDatabase = databases.find(item => item.name === "acu-website-studio-preview-db");
  if (!previewDatabase?.uuid) throw new Error("The dedicated Pages Preview D1 database could not be found.");
  const projectPath = "/accounts/" + ACCOUNT_ID + "/pages/projects/ai-creation-universe";
  const before = await cloudflare(projectPath);
  const beforePreview = before.deployment_configs?.preview || {};
  const beforeProduction = before.deployment_configs?.production || {};
  const previewDbId = beforePreview.d1_databases?.DB?.id;
  const productionDbId = beforeProduction.d1_databases?.DB?.id;
  if (previewDbId !== previewDatabase.uuid) {
    throw new Error("Pages Preview DB binding does not match the dedicated Preview D1. PREVIEW_DB_ISOLATED remains disabled.");
  }
  if (productionDbId === previewDatabase.uuid) {
    throw new Error("Production is pointing at the Preview D1. Refusing to enable Preview writes.");
  }
  const previewVars = { ...(beforePreview.env_vars || {}) };
  previewVars.PREVIEW_DB_ISOLATED = { type: "plain_text", value: "true" };
  await cloudflare(projectPath, {
    method: "PATCH",
    body: { deployment_configs: { preview: { env_vars: previewVars } } }
  });
  const after = await cloudflare(projectPath);
  const afterPreview = after.deployment_configs?.preview || {};
  const afterProduction = after.deployment_configs?.production || {};
  if (afterPreview.env_vars?.PREVIEW_DB_ISOLATED?.value !== "true" ||
      afterPreview.d1_databases?.DB?.id !== previewDatabase.uuid ||
      afterProduction.d1_databases?.DB?.id === previewDatabase.uuid) {
    throw new Error("Preview isolation settings failed read-back verification; check the Pages deployment configuration.");
  }

  fsSummary();

}

function fsSummary() {
  const summary = [
    "## Website Studio Preview Access protection",
    "",
    "- Protected hostname: " + APP_DOMAIN,
    "- Access application: " + APP_NAME,
    "- Policy: owner email allow-list verified",
    "- Production apex hostname: not included in this wildcard application",
    "- Preview database isolation flag: remains unchanged until all required bindings and protection are separately verified"
  ].join("\n");
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
  console.log(summary);
}

main().catch(error => {
  console.error("Preview Access provisioning failed:", error?.message || error);
  process.exitCode = 1;
});
