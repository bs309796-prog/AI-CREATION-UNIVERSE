import fs from "node:fs";
import { pathToFileURL } from "node:url";

const API = "https://api.cloudflare.com/client/v4";
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const PRODUCTION_DOMAIN = "ai-creation-universe.pages.dev";
const PREVIEW_DOMAIN = "*.ai-creation-universe.pages.dev";
const KNOWN_ACCESS_APP_ID = "2bbd8d13-14e6-4143-85dd-e88007747a50";

export function summarizeServiceAuthPolicies(policies) {
  const rows = (Array.isArray(policies) ? policies : []).map(policy => {
    const include = Array.isArray(policy?.include) ? policy.include : [];
    const hasServiceToken = include.some(rule => Boolean(rule?.service_token || rule?.service_token_tag));
    return {
      name: typeof policy?.name === "string" ? policy.name : "Unnamed policy",
      decision: typeof policy?.decision === "string" ? policy.decision : "unknown",
      hasServiceToken
    };
  });
  const serviceAuthPolicies = rows.filter(row => row.decision === "non_identity");
  const serviceTokenPolicies = serviceAuthPolicies.filter(row => row.hasServiceToken);
  return {
    totalPolicies: rows.length,
    serviceAuthPolicyCount: serviceAuthPolicies.length,
    serviceTokenPolicyCount: serviceTokenPolicies.length,
    serviceTokenPolicyNames: serviceTokenPolicies.map(row => row.name)
  };
}

export function findUniquePreviewAccessApp(apps, productionDomain = PRODUCTION_DOMAIN) {
  const matches = (Array.isArray(apps) ? apps : []).filter(item => item?.domain === productionDomain);
  if (matches.length === 0) {
    throw new Error("The project's Cloudflare Access application was not found by its primary hostname. No Access policy or Pages setting was changed.");
  }
  if (matches.length > 1) {
    throw new Error("Multiple Cloudflare Access applications match the project's primary hostname; refusing an ambiguous verification.");
  }
  if (typeof matches[0]?.id !== "string" || !matches[0].id.trim()) {
    throw new Error("The matching Cloudflare Access application has no valid ID.");
  }
  return matches[0];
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
    if (!pageRecords) throw new Error("Cloudflare list response did not contain the expected " + resultKey + " array.");
    records.push(...pageRecords);
    const reportedPages = payload?.result_info?.total_pages;
    if (reportedPages === undefined || reportedPages === null) {
      throw new Error("Cloudflare list response omitted pagination metadata; refusing to assume the first page is complete.");
    }
    totalPages = Number(reportedPages);
    if (totalPages === 0 && page === 1 && pageRecords.length === 0 && records.length === 0) return [];
    if (!Number.isInteger(totalPages) || totalPages < 1 || totalPages > 100) {
      throw new Error("Cloudflare list response returned an invalid or excessive page count.");
    }
    if (expectedTotalPages === null) expectedTotalPages = totalPages;
    else if (totalPages !== expectedTotalPages) {
      throw new Error("Cloudflare list pagination metadata changed between pages; refusing to return a partial list.");
    }
    if (pageRecords.length === 0 && page > 1) {
      throw new Error("Cloudflare list pagination ended before all reported pages were retrieved.");
    }
    page += 1;
  } while (page <= totalPages);
  return records;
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
  const apps = await cloudflareList("/accounts/" + ACCOUNT_ID + "/access/apps?per_page=100", "apps");
  let app = null;
  let apiLookupNote = "";
  try {
    app = findUniquePreviewAccessApp(apps);
  } catch (error) {
    if (!String(error?.message || "").includes("was not found")) throw error;
    apiLookupNote = "The Access Apps API did not return an app with the exact project root hostname. Pages Preview protection was previously confirmed in the Cloudflare dashboard, but this API listing cannot independently verify that managed Preview configuration.";
  }
  let policySummary = null;
  let policyLookupNote = "";
  try {
    const policies = await cloudflareList("/accounts/" + ACCOUNT_ID + "/access/apps/" + KNOWN_ACCESS_APP_ID + "/policies?per_page=100", "policies");
    policySummary = summarizeServiceAuthPolicies(policies);
  } catch (error) {
    policyLookupNote = "Application policy details could not be read through the current API token (" + String(error?.message || "unknown error").slice(0, 180) + "). No configuration was changed.";
  }
  const summary = [
    "## Website Studio Preview Access application check",
    "",
    app ? "- Cloudflare Access application: found (" + app.id + ")" : "- Cloudflare Access application: not independently discoverable through this API listing",
    "- Primary hostname expected: " + PRODUCTION_DOMAIN,
    "- Expected Pages Preview destination: " + PREVIEW_DOMAIN,
    "- " + (apiLookupNote || "The Access Apps API does not expose the Pages Settings > Preview tab's destination/policy configuration in a way this workflow can independently verify."),
    "- Required manual gate: confirm the Preview tab still shows the expected wildcard destination and intended members policy in Cloudflare Pages settings",
    ...(policySummary ? [
      "- Read-only policy inventory: " + policySummary.totalPolicies + " policies; " + policySummary.serviceAuthPolicyCount + " Service Auth policies; " + policySummary.serviceTokenPolicyCount + " explicitly include a service token or service-token tag",
      ...(policySummary.serviceTokenPolicyNames.length ? ["- Service-token policy names: " + policySummary.serviceTokenPolicyNames.join(", ")] : ["- No Service Auth policy explicitly including a service token/tag was found on the known Access application"]),
    ] : ["- " + (policyLookupNote || "Application policy inventory was unavailable")]),
    "- Verification mode: read-only; no Access policies, hostnames, Pages settings, environment variables, or databases were changed",
    "- Production configuration: untouched",
    "- Result: manual verification required; this job does not claim Preview policy verification"
  ].join("\n");
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
  console.log(summary);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error("Preview Access application check failed:", error?.message || error);
    process.exitCode = 1;
  });
}
