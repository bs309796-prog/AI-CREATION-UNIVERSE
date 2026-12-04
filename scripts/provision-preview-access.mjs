import fs from "node:fs";
import { pathToFileURL } from "node:url";

const API = "https://api.cloudflare.com/client/v4";
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const OWNER_EMAIL = String(process.env.PREVIEW_ACCESS_EMAIL || "").trim().toLowerCase();
const PROJECT_NAME = "ai-creation-universe";
const PREVIEW_DOMAIN = "*.ai-creation-universe.pages.dev";

export function isVerifiedOwnerOnlyAccessPolicy(policy, ownerEmail) {
  const expectedEmail = String(ownerEmail || "").trim().toLowerCase();
  const include = Array.isArray(policy?.include) ? policy.include : [];
  const exclude = Array.isArray(policy?.exclude) ? policy.exclude : [];
  const require = Array.isArray(policy?.require) ? policy.require : [];
  const selector = include[0];
  const emailSelector = selector?.email;
  const includedEmail = emailSelector?.email;
  const hasExactSelectorShape =
    selector && typeof selector === "object" && !Array.isArray(selector) &&
    Object.keys(selector).length === 1 && Object.hasOwn(selector, "email") &&
    emailSelector && typeof emailSelector === "object" && !Array.isArray(emailSelector) &&
    Object.keys(emailSelector).length === 1 && Object.hasOwn(emailSelector, "email");
  return typeof expectedEmail === "string" && expectedEmail.length > 0 &&
    hasExactSelectorShape &&
    typeof includedEmail === "string" &&
    policy?.name === "Allow Website Studio owner Preview access" &&
    policy?.decision === "allow" &&
    include.length === 1 &&
    includedEmail.trim().toLowerCase() === expectedEmail &&
    exclude.length === 0 &&
    require.length === 0;
}

export async function collectCloudflarePages(fetchPage, resultKey) {
  const records = [];
  let page = 1;
  let totalPages = 1;
  let expectedTotalPages = null;
  do {
    const payload = await fetchPage(page);
    const pageRecords = Array.isArray(payload?.result)
      ? payload.result
      : payload?.result && Array.isArray(payload.result[resultKey])
        ? payload.result[resultKey]
        : null;
    if (!pageRecords) {
      throw new Error("Cloudflare list response did not contain the expected " + resultKey + " array.");
    }
    records.push(...pageRecords);
    const reportedPages = payload?.result_info?.total_pages;
    if (reportedPages === undefined || reportedPages === null) {
      throw new Error("Cloudflare list response omitted pagination metadata; refusing to assume the first page is complete.");
    }
    totalPages = Number(reportedPages);
    if (totalPages === 0 && page === 1 && pageRecords.length === 0 && records.length === 0) {
      return [];
    }
    if (!Number.isInteger(totalPages) || totalPages < 1 || totalPages > 100) {
      throw new Error("Cloudflare list response returned an invalid or excessive page count.");
    }
    if (expectedTotalPages === null) {
      expectedTotalPages = totalPages;
    } else if (totalPages !== expectedTotalPages) {
      throw new Error("Cloudflare list pagination metadata changed between pages; refusing to return a partial list.");
    }
    if (pageRecords.length === 0 && page > 1) {
      throw new Error("Cloudflare list pagination ended before all reported pages were retrieved.");
    }
    page += 1;
  } while (page <= totalPages);
  return records;
}

export function findUniquePreviewAccessApp(apps, domain = PREVIEW_DOMAIN) {
  const matches = (Array.isArray(apps) ? apps : []).filter(item => item?.domain === domain);
  if (matches.length === 0) {
    throw new Error("Cloudflare Pages Preview Access application was not found for the expected hostname.");
  }
  if (matches.length > 1) {
    throw new Error("Multiple Cloudflare Access applications match the Pages Preview hostname; refusing to configure an ambiguous application.");
  }
  if (typeof matches[0]?.id !== "string" || !matches[0].id.trim()) {
    throw new Error("The matching Cloudflare Pages Preview Access application has no valid ID; refusing to configure an incomplete application.");
  }
  return matches[0];
}

export function hasPreservedEnvironmentVariables(before = {}, after = {}) {
  if (!before || typeof before !== "object" || Array.isArray(before) ||
      !after || typeof after !== "object" || Array.isArray(after)) return false;
  return Object.entries(before).every(([key, value]) =>
    Object.hasOwn(after, key) &&
    after[key]?.type === value?.type &&
    after[key]?.value === value?.value
  );
}

export function planOwnerOnlyAccessPolicy(policies, ownerEmail) {
  const list = Array.isArray(policies) ? policies : [];
  if (list.some(item => item.decision === "bypass")) {
    throw new Error("A Bypass policy exists on the Pages Preview Access application. Remove/review it manually; refusing to enable Preview writes.");
  }
  if (list.some(item => !["allow", "deny"].includes(item?.decision))) {
    throw new Error("An unsupported or non-identity Cloudflare Access policy exists. Refusing to enable Preview writes until every policy is reviewed manually.");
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

async function cloudflareList(pathname, resultKey) {
  return collectCloudflarePages(async page => {
    const separator = pathname.includes("?") ? "&" : "?";
    const response = await fetch(API + pathname + separator + "page=" + page, {
      headers: { Authorization: "Bearer " + API_TOKEN, "Content-Type": "application/json" }
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.success !== true) {
      const detail = (payload.errors || []).map(item => item.message).filter(Boolean).join("; ");
      throw new Error("Cloudflare Access list GET " + pathname + " failed (HTTP " + response.status + ")" + (detail ? ": " + detail : ""));
    }
    return payload;
  }, resultKey);
}

async function main() {
  if (!ACCOUNT_ID || !API_TOKEN) throw new Error("Cloudflare account credentials are required.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(OWNER_EMAIL)) {
    throw new Error("Set PREVIEW_ACCESS_EMAIL to the owner's sign-in email as a protected GitHub Actions secret.");
  }

  const apps = await cloudflareList("/accounts/" + ACCOUNT_ID + "/access/apps?per_page=100", "apps");
  let app;
  try {
    app = findUniquePreviewAccessApp(apps, PREVIEW_DOMAIN);
  } catch (error) {
    if (String(error?.message || "").includes("was not found")) {
      throw new Error(
        "Cloudflare Pages Preview Access is not enabled yet. In Workers & Pages > ai-creation-universe > Settings > General, enable 'Access policy' for Preview deployments, then rerun this job."
      );
    }
    throw error;
  }

  const policies = await cloudflareList("/accounts/" + ACCOUNT_ID + "/access/apps/" + app.id + "/policies?per_page=100", "policies");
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

  const verifiedPolicies = await cloudflareList("/accounts/" + ACCOUNT_ID + "/access/apps/" + app.id + "/policies?per_page=100", "policies");
  const verifiedAllowPolicies = verifiedPolicies.filter(item => item.decision === "allow");
  if (verifiedAllowPolicies.length !== 1 ||
      !isVerifiedOwnerOnlyAccessPolicy(verifiedAllowPolicies[0], OWNER_EMAIL)) {
    throw new Error("Cloudflare Access policy read-back is not a single owner-only Allow policy; Preview writes remain disabled.");
  }
  if (verifiedPolicies.some(item => !["allow", "deny"].includes(item?.decision))) {
    throw new Error("An unsupported or non-identity Access policy remains on the Preview application.");
  }

  // Only open Preview write access after Access and the isolated D1 binding
  // have both been read back successfully.
  const databases = await cloudflareList("/accounts/" + ACCOUNT_ID + "/d1/database?per_page=100", "databases");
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
      afterProduction.d1_databases?.DB?.id !== productionDbId ||
      !hasPreservedEnvironmentVariables(beforePreview.env_vars || {}, afterPreview.env_vars || {}) ||
      !hasPreservedEnvironmentVariables(beforeProduction.env_vars || {}, afterProduction.env_vars || {})) {
    throw new Error("Preview isolation settings or existing deployment environment preservation failed read-back verification; check the Pages deployment configuration.");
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
