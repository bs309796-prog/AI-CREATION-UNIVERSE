const configuredPreviewUrl = process.env.PREVIEW_BASE_URL || "https://website-studio-generation-qu.ai-creation-universe.pages.dev";
const previewUrl = new URL(configuredPreviewUrl);
if (
  previewUrl.protocol !== "https:" ||
  !(
    previewUrl.hostname === "ai-creation-universe.pages.dev" ||
    previewUrl.hostname.endsWith(".ai-creation-universe.pages.dev")
  )
) {
  throw new Error("PREVIEW_BASE_URL must be an HTTPS AI Creation Universe Cloudflare Pages URL.");
}
const baseUrl = previewUrl.toString().endsWith("/") ? previewUrl.toString().slice(0, -1) : previewUrl.toString();

export function classifyPreviewHttpFailure(status, headers = {}, body = "") {
  const getHeader = name => {
    if (headers && typeof headers.get === "function") return headers.get(name) || "";
    const key = Object.keys(headers || {}).find(item => item.toLowerCase() === name.toLowerCase());
    return key ? String(headers[key] || "") : "";
  };
  const server = getHeader("server");
  const cfMitigated = getHeader("cf-mitigated");
  const cfRay = getHeader("cf-ray");
  const title = String(body).match(/<title[^>]*>([^<]*)<\\/title>/i)?.[1]?.trim() || "";
  const accessMarker = /cloudflare access|cloudflareaccess\\.com|access denied/i.test(title + " " + String(body).slice(0, 5000));
  const challenge = /challenge/i.test(cfMitigated) || /just a moment|checking your browser/i.test(title);
  let diagnosis = "The response was not identified as a Cloudflare Access denial; inspect the Pages deployment, WAF/security events, and origin response.";
  if (accessMarker) diagnosis = "The response appears to be a Cloudflare Access denial. Verify the Preview hostname is covered by the intended Service Auth policy and that the configured service token is included.";
  else if (challenge) diagnosis = "The response appears to be a Cloudflare security challenge rather than an Access login denial. Review Cloudflare security/WAF rules for the Preview hostname.";
  return {
    status,
    server: server || "not reported",
    cfMitigated: cfMitigated || "not reported",
    cfRay: cfRay || "not reported",
    responseTitle: title || "not reported",
    diagnosis
  };
}

const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const hasAccessServiceToken = Boolean(
  process.env.CF_ACCESS_CLIENT_ID && process.env.CF_ACCESS_CLIENT_SECRET
);

function permanentError(message) {
  const error = new Error(message);
  error.permanent = true;
  return error;
}

async function fetchWithTimeout(url) {
  const headers = { "Cache-Control": "no-cache" };
  if (process.env.CF_ACCESS_CLIENT_ID && process.env.CF_ACCESS_CLIENT_SECRET) {
    headers["CF-Access-Client-Id"] = process.env.CF_ACCESS_CLIENT_ID;
    headers["CF-Access-Client-Secret"] = process.env.CF_ACCESS_CLIENT_SECRET;
  }
  return fetch(url, {
    headers,
    signal: AbortSignal.timeout(8000)
  });
}

let lastError = null;
for (let attempt = 1; attempt <= 18; attempt += 1) {
  try {
    console.log(`Preview smoke attempt ${attempt}/18: fetching app shell`);
    const page = await fetchWithTimeout(baseUrl);
    if (!page.ok) {
      const body = await page.text().catch(() => "");
      if (page.status === 403) {
        const diagnostic = classifyPreviewHttpFailure(page.status, page.headers, body);
        console.error("Preview HTTP 403 diagnostic (no response body or credentials are logged):", JSON.stringify(diagnostic));
      }
      const error = new Error(`Preview homepage returned HTTP ${page.status}`);
      if (![502, 503, 504].includes(page.status)) error.permanent = true;
      throw error;
    }
    const html = await page.text();
    const pageTitle = html.match(/<title>([^<]*)<\/title>/i)?.[1]?.trim() || "";
    const hasRoot = html.includes('id="root"');
    console.log(`Preview shell title: "${pageTitle || "(missing)"}"; root element present: ${hasRoot}`);
    if (/Cloudflare Access/i.test(pageTitle) || /cloudflareaccess\.com/i.test(html.slice(0, 5000))) {
      if (hasAccessServiceToken) {
        throw permanentError(
          "Cloudflare Access rejected the configured service token. No app, bundle, or API runtime check was performed; verify the token's hostname policy and GitHub Actions secret values."
        );
      }
      console.log(
        "Preview smoke skipped: no Cloudflare Access service token is configured. No app, bundle, or API runtime check was performed; add CF_ACCESS_CLIENT_ID and CF_ACCESS_CLIENT_SECRET GitHub Actions secrets to enable this check."
      );
      process.exit(0);
    }
    if (!/AI Creation Universe/i.test(pageTitle) || !hasRoot) {
      console.log(`Preview HTML excerpt: ${html.slice(0, 600)}`);
      throw permanentError("Preview homepage did not contain the expected AI Creation Universe app shell.");
    }

    const scriptPath = html.match(/<script[^>]+src="([^"]+\.js)"/i)?.[1];
    if (!scriptPath) throw permanentError("Preview homepage did not reference a built JavaScript bundle.");
    const bundle = await fetchWithTimeout(new URL(scriptPath, baseUrl));
    if (!bundle.ok) {
      const error = new Error(`Preview JavaScript bundle returned HTTP ${bundle.status}`);
      if (![502, 503, 504].includes(bundle.status)) error.permanent = true;
      throw error;
    }
    const bundleType = bundle.headers.get("content-type") || "";
    if (!/javascript|ecmascript/i.test(bundleType)) {
      throw permanentError("Preview JavaScript bundle has an unexpected content type.");
    }

    const api = await fetchWithTimeout(new URL("/api/tournaments", baseUrl));
    console.log(`Preview API isolation returned HTTP ${api.status}`);
    if (api.status !== 503) {
      const error = new Error(`Preview API isolation expected HTTP 503, received ${api.status}`);
      error.permanent = true;
      throw error;
    }
    const apiData = await api.json();
    if (!/isolated Preview D1/i.test(String(apiData.error || ""))) {
      throw permanentError("Preview API did not return the expected D1 isolation response.");
    }

    console.log("Preview smoke test passed: app shell, built bundle, and API isolation are live.");
    process.exit(0);
  } catch (error) {
    lastError = error;
    if (error?.permanent) throw error;
    if (attempt < 18) {
      console.log(`Preview is not ready yet (attempt ${attempt}/18): ${error.message}`);
      await sleep(10000);
    }
  }
}

throw new Error(`Preview smoke test failed after 18 attempts: ${lastError?.message || "unknown error"}`);
