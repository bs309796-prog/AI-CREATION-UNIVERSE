import fs from "node:fs";
import { pathToFileURL } from "node:url";

const API = "https://api.cloudflare.com/client/v4";
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const OWNER_EMAIL = String(process.env.PREVIEW_ACCESS_EMAIL || "").trim().toLowerCase();
const PROJECT_NAME = "ai-creation-universe";
const PREVIEW_DOMAIN = "*.ai-creation-universe.pages.dev";

export function isVerifiedOwnerOnlyAccessPolicy(policy, ownerEmail) {\n  const expectedEmail = String(ownerEmail || "").trim().toLowerCase();\n  const include = Array.isArray(policy?.include) ? policy.include : [];\n  const exclude = Array.isArray(policy?.exclude) ? policy.exclude : [];\n  const require = Array.isArray(policy?.require) ? policy.require : [];\n  return policy?.name === "Allow Website Studio owner Preview access" &&\n    policy?.decision === "allow" &&\n    include.length === 1 &&\n    include[0]?.email?.email?.toLowerCase() === expectedEmail &&\n    exclude.length === 0 &&\n    require.length === 0;\n}\n\nexport function planOwnerOnlyAccessPolicy(policies, ownerEmail) {
  const list = Array.isArray(policies) ? policies : [];
  if (list.some(item => item.decision === "bypass")) {
    throw new Error("A Bypass policy exists on the Pages Preview Access application. Remove/review it manually; refusing to enable Preview writes.");
  }

  const allowPolicies = list.filter(item => item.decision === "allow");
  const targetPolicies = allowPolicies.filter(item => item.name === "Allow Website Studio owner Preview access");
  const unrelatedPolicies = allowPolicies.filter(item => item.name !== "Allow Website Studio owner Preview access");

  if (unrelatedPolicies.length) {
    throw new Error("Unrecognized Cloudflare Access Allow policies exist. Refusing to modify existing policies or enable Preview writes; review them manually first.");
  }
  if (targetPolicies.length > 1) {
    throw new Error("Multiple Website Studio owner Preview Access policies exist. Refusing to guess which policy to update.");
  }

  return {
    existingPolicyId: targetPolicies[0]?.id || null,
    policyBody: {
      name: "Allow Website Studio owner Preview access",
      decision: "allow",
      include: [{ email: { email: String(ownerEmail || "").trim().toLowerCase() } }],
      exclude: [],
      require: []
    }
  };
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
    throw new Error("Set PREVIEW_ACCESS_EMAIL to the owner's sign-in email as a protected GitHub Actions secret.");
  }

  const listed = await cloudflare("/accounts/" + ACCOUNT_ID + "/access/apps?per_page=100");
  const apps = Array.isArray(listed) ? listed : (listed.apps || []);
  const app = apps.find(item => item.domain === PREVIEW_DOMAIN);
  if (!app?.id) {
    throw new Error(
      "Cloudflare Pages Preview Access is not enabled yet. In Workers & Pages > ai-creation-universe > Settings > General, enable 'Access policy' for Preview deployments, then rerun this job."
    );
  }

  const policyResult = await cloudflare("/accounts/" + ACCOUNT_ID + "/access/apps/" + app.id + "/policies?per_page=100");
  const policies = Array.isArray(policyResult) ? policyResult : (policyResult.policies || []);
  const policyPlan = planOwnerOnlyAccessPolicy(policies, OWNER_EMAIL);
  const policiesPath = "/accounts/" + ACCOUNT_ID + "/access/apps/" + app.id + "/policies";
  if (policyPlan.existingPolicyId) {
    await cloudflare(policiesPath + "/" + policyPlan.existingPolicyId, {
      method: "PUT",
      body: policyPlan.policyBody
    });
  } else {
    await cloudflare(policiesPath, {
      method: "POST",
      body: policyPlan.policyBody
    });
  }

  const verifiedResult = await cloudflare("/accounts/" + ACCOUNT_ID + "/access/apps/" + app.id + "/policies?per_page=100");
  const verifiedPolicies = Array.isArray(verifiedResult) ? verifiedResult : (verifiedResult.policies || []);
  const verifiedAllowPolicies = verifiedPolicies.filter(item => item.decision === "allow");
  if (verifiedAllowPolicies.length !== 1 ||
      verifiedAllowPolicies[0]?.name !== "Allow Website Studio owner Preview access" ||
      !(verifiedAllowPolicies[0]?.include || []).some(rule => rule.email?.email?.toLowerCase() === OWNER_EMAIL)) {
    throw new Error("Cloudflare Access policy read-back is not a single owner-only Allow policy; Preview writes remain disabled.");
  }
  if (verifiedPolicies.some(item => item.decision === "bypass")) {
    throw new Error("A Bypass policy remains on the Pages Preview Access application.");
  }

  // Only open Preview write access after Access and the isolated D1 binding
  // have both been read back successfully.
  const databases = await cloudflare("/accounts/" + ACCOUNT_ID + "/d1/database?per_page=100");
  const previewDatabase = databases.find(item => item.name === "acu-website-studio-preview-db");
  if (!previewDatabase?.uuid) throw new Error("The dedicated Pages Preview D1 database could not be found.");
  const projectPath = "/accounts/" + ACCOUNT_ID + "/pages/projects/" + PROJECT_NAME;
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

  const summary = [
    "## Website Studio Preview Access protection",
    "",
    "- Cloudflare Pages Preview Access app: found and configured",
    "- Protected hostname: " + PREVIEW_DOMAIN,
    "- Policy: owner email allow-list verified; no Bypass policy present",
    "- Production hostname and Production D1: not changed",
    "- PREVIEW_DB_ISOLATED: enabled only after the owner-only policy and dedicated Preview D1 binding were read-back verified"
  ].join("\n");
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
  console.log(summary);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error("Preview Access provisioning failed:", error?.message || error);
    process.exitCode = 1;
  });
}
