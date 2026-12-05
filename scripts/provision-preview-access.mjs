import fs from "node:fs";
import { buildOwnerPreviewPolicy, buildPreviewServiceAuthPolicy, hasOwnerPreviewAllowPolicy, hasPreviewServiceAuthPolicy, hasPreviewBypassPolicy, hasUnapprovedPreviewServiceAuthPolicy } from "./preview-access-policy.mjs";

const API = "https://api.cloudflare.com/client/v4";
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const OWNER_EMAIL = String(process.env.PREVIEW_ACCESS_EMAIL || "").trim().toLowerCase();
const SERVICE_TOKEN_ID = String(process.env.CF_ACCESS_CLIENT_ID || "").trim();
const PROJECT_NAME = "ai-creation-universe";
const PREVIEW_DOMAIN = "*.ai-creation-universe.pages.dev";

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
  if (!SERVICE_TOKEN_ID) {
    throw new Error("Set CF_ACCESS_CLIENT_ID to the GitHub Actions Preview Service Token ID as a protected secret.");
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
  if (hasPreviewBypassPolicy(policies)) {
    throw new Error("A Bypass policy exists on the Pages Preview Access application. Remove/review it manually; refusing to enable Preview writes.");
  }
  if (hasUnapprovedPreviewServiceAuthPolicy(policies, SERVICE_TOKEN_ID)) {
    throw new Error("An additional or broad Service Auth policy exists on the Pages Preview Access application. Review it manually before provisioning.");
  }

  const ownerPolicyBody = buildOwnerPreviewPolicy(OWNER_EMAIL);
  const allowPolicies = policies.filter(item => item.decision === "allow");
  if (allowPolicies.length) {
    for (const policy of allowPolicies) {
      await cloudflare("/accounts/" + ACCOUNT_ID + "/access/apps/" + app.id + "/policies/" + policy.id, {
        method: "PUT",
        body: ownerPolicyBody
      });
    }
  } else {
    await cloudflare("/accounts/" + ACCOUNT_ID + "/access/apps/" + app.id + "/policies", {
      method: "POST",
      body: ownerPolicyBody
    });
  }

  // CI uses Access Service Token headers. Keep this non_identity policy
  // separate from the interactive owner-email allow policy.
  const servicePolicyBody = buildPreviewServiceAuthPolicy(SERVICE_TOKEN_ID);
  const namedServicePolicy = policies.find(item => item.name === servicePolicyBody.name);
  if (namedServicePolicy) {
    await cloudflare("/accounts/" + ACCOUNT_ID + "/access/apps/" + app.id + "/policies/" + namedServicePolicy.id, {
      method: "PUT",
      body: servicePolicyBody
    });
  } else if (!hasPreviewServiceAuthPolicy(policies, SERVICE_TOKEN_ID)) {
    await cloudflare("/accounts/" + ACCOUNT_ID + "/access/apps/" + app.id + "/policies", {
      method: "POST",
      body: servicePolicyBody
    });
  }

  const verifiedResult = await cloudflare("/accounts/" + ACCOUNT_ID + "/access/apps/" + app.id + "/policies?per_page=100");
  const verifiedPolicies = Array.isArray(verifiedResult) ? verifiedResult : (verifiedResult.policies || []);
  if (!hasOwnerPreviewAllowPolicy(verifiedPolicies, OWNER_EMAIL)) {
    throw new Error("Cloudflare Access did not return the owner email allow policy after configuration.");
  }
  if (!hasPreviewServiceAuthPolicy(verifiedPolicies, SERVICE_TOKEN_ID)) {
    throw new Error("Cloudflare Access did not return the GitHub Actions Service Auth policy after configuration.");
  }
  if (hasPreviewBypassPolicy(verifiedPolicies)) {
    throw new Error("A Bypass policy remains on the Pages Preview Access application.");
  }
  if (hasUnapprovedPreviewServiceAuthPolicy(verifiedPolicies, SERVICE_TOKEN_ID)) {
    throw new Error("An additional or broad Service Auth policy remains on the Pages Preview Access application.");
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

main().catch(error => {
  console.error("Preview Access provisioning failed:", error?.message || error);
  process.exitCode = 1;
});
