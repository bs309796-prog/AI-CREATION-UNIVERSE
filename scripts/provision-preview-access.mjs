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
  if (process.env.GITHUB_STEP_SUMMARY) requireSummary(summary);
  console.log(summary);
}

function requireSummary(value) {
  // Use dynamic import only in Node; no secret values are written to the summary.
  import("node:fs").then(fs => fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, value + "\n"));
}

main().catch(error => {
  console.error("Preview Access provisioning failed:", error?.message || error);
  process.exitCode = 1;
});
