const configuredBaseUrl = process.env.PREVIEW_BASE_URL || "https://ws-micro-010-retention-regre.ai-creation-universe.pages.dev";
const parsedBaseUrl = new URL(configuredBaseUrl);
if (parsedBaseUrl.protocol !== "https:" || !parsedBaseUrl.hostname.endsWith(".ai-creation-universe.pages.dev")) {
  throw new Error("PREVIEW_BASE_URL must be an HTTPS AI Creation Universe Cloudflare Pages URL.");
}
const baseUrl = configuredBaseUrl.replace(/\/+$/, "");

const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const hasAccessServiceToken = Boolean(
  process.env.CF_ACCESS_CLIENT_ID && process.env.CF_ACCESS_CLIENT_SECRET
);
const hasPartialAccessServiceToken = Boolean(
  process.env.CF_ACCESS_CLIENT_ID || process.env.CF_ACCESS_CLIENT_SECRET
);
if (hasPartialAccessServiceToken && !hasAccessServiceToken) {
  throw new Error("Both CF_ACCESS_CLIENT_ID and CF_ACCESS_CLIENT_SECRET must be configured together.");
}
if (!hasAccessServiceToken) {
  throw new Error("Authenticated Preview smoke requires both CF_ACCESS_CLIENT_ID and CF_ACCESS_CLIENT_SECRET; refusing an unauthenticated or skipped check.");
}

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
      let diagnostic = "";
      if (page.status === 403) {
        const body = await page.text().catch(() => "");
        const responseTitle = body.match(/<title>([^<]*)<\/title>/i)?.[1]?.trim() || "";
        const responseHost = (() => { try { return new URL(page.url).host; } catch { return "unknown"; } })();
        const bodyExcerpt = body.slice(0, 350).replace(/\s+/g, " ");
        diagnostic = ` (response host: ${responseHost}; server: ${page.headers.get("server") || "unknown"}; cf-ray: ${page.headers.get("cf-ray") || "not supplied"}; title: ${responseTitle || "missing"}; body: ${bodyExcerpt || "empty"})`;
      }
      const error = new Error(`Preview homepage returned HTTP ${page.status}${diagnostic}`);
      if (![502, 503, 504].includes(page.status)) error.permanent = true;
      throw error;
    }
    const html = await page.text();
    const pageTitle = html.match(/<title>([^<]*)<\/title>/i)?.[1]?.trim() || "";
    const hasRoot = html.includes('id="root"');
    console.log(`Preview shell title: "${pageTitle || "(missing)"}"; root element present: ${hasRoot}`);
    if (/Cloudflare Access/i.test(pageTitle) || /cloudflareaccess\.com/i.test(html.slice(0, 5000))) {
      throw permanentError("Cloudflare Access rejected the configured service token. No app, bundle, or API runtime check was performed; verify the token's hostname policy and GitHub Actions secret values.");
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
    const bundleType = bundle.headers.get("content-type") || "(missing)";
    if (!/javascript|ecmascript/i.test(bundleType)) {
      const bundleHost = (() => { try { return new URL(bundle.url).host; } catch { return "unknown"; } })();
      throw permanentError(
        `Preview JavaScript bundle has unexpected content type "${bundleType}" (HTTP ${bundle.status}; host ${bundleHost}; server ${bundle.headers.get("server") || "unknown"}; cf-ray ${bundle.headers.get("cf-ray") || "not supplied"}).`
      );
    }

    const api = await fetchWithTimeout(new URL("/api/preview-health", baseUrl));
    console.log(`Preview API health returned HTTP ${api.status}`);
    if (!api.ok) {
      const error = new Error(`Preview API health returned HTTP ${api.status}`);
      if (![502, 503, 504].includes(api.status)) error.permanent = true;
      throw error;
    }
    const apiData = await api.json();
    if (apiData.success !== true || apiData.preview !== true ||
        apiData.databaseAvailable !== true || apiData.previewDatabaseIsolated !== true) {
      throw permanentError("Preview API health did not confirm the isolated Preview D1 binding.");
    }

    console.log("Preview smoke test passed: app shell, built bundle, and isolated Preview D1 health are live.");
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
