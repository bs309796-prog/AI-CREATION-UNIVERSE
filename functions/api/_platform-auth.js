const jwksCache = new Map();

function authError(message, status = 401) {
  return Object.assign(new Error(message), { status });
}
function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}
function decodeJsonPart(value) {
  try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(decodeBase64Url(value))); }
  catch { throw authError("Invalid platform session token."); }
}
function encodePart(value) {
  return new TextEncoder().encode(value);
}
async function loadJwks(supabaseUrl) {
  const cached = jwksCache.get(supabaseUrl);
  if (cached && Date.now() - cached.cachedAt < 5 * 60 * 1000) return cached.keys;
  const response = await fetch(supabaseUrl.replace(/\/$/, "") + "/auth/v1/.well-known/jwks.json", {
    headers: { Accept: "application/json" },
    cf: { cacheTtl: 300, cacheEverything: true }
  });
  if (!response.ok) throw authError("Platform identity provider is unavailable.", 503);
  const data = await response.json();
  if (!Array.isArray(data.keys) || !data.keys.length) throw authError("Platform identity keys are unavailable.", 503);
  jwksCache.set(supabaseUrl, { keys: data.keys, cachedAt: Date.now() });
  return data.keys;
}

export async function verifySupabaseAccessToken(token, env) {
  if (typeof token !== "string" || token.length < 80 || token.length > 16384) {
    throw authError("Invalid platform session token.");
  }
  const parts = token.split(".");
  if (parts.length !== 3) throw authError("Invalid platform session token.");
  const header = decodeJsonPart(parts[0]);
  const claims = decodeJsonPart(parts[1]);
  const signature = decodeBase64Url(parts[2]);
  const supabaseUrl = String(env?.SUPABASE_URL || "").replace(/\/$/, "");
  if (!supabaseUrl) throw authError("Platform account authentication is not configured yet.", 503);

  const signed = encodePart(parts[0] + "." + parts[1]);
  let key;
  let algorithm;
  if (header.alg === "HS256" && env.SUPABASE_JWT_SECRET) {
    key = await crypto.subtle.importKey("raw", encodePart(env.SUPABASE_JWT_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    algorithm = { name: "HMAC" };
  } else if (header.alg === "ES256" || header.alg === "RS256") {
    const jwks = await loadJwks(supabaseUrl);
    const jwk = jwks.find(item => item.kid === header.kid && (!item.alg || item.alg === header.alg));
    if (!jwk) throw authError("Platform signing key was not found.", 401);
    if (header.alg === "ES256" && jwk.kty === "EC" && jwk.crv === "P-256") {
      key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
      algorithm = { name: "ECDSA", hash: "SHA-256" };
    } else if (header.alg === "RS256" && jwk.kty === "RSA") {
      key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
      algorithm = { name: "RSASSA-PKCS1-v1_5" };
    } else {
      throw authError("Unsupported platform signing key.", 401);
    }
  } else {
    throw authError("Unsupported platform session algorithm.", 401);
  }

  const valid = await crypto.subtle.verify(algorithm, key, signature, signed);
  if (!valid) throw authError("Platform session signature is invalid.", 401);
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  const expectedIssuer = supabaseUrl + "/auth/v1";
  const now = Math.floor(Date.now() / 1000);
  if (claims.iss !== expectedIssuer || !audience.includes("authenticated") ||
      claims.role !== "authenticated" || !Number.isFinite(claims.exp) || claims.exp <= now ||
      (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now)) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(claims.sub || ""))) {
    throw authError("Platform session claims are invalid or expired.", 401);
  }
  // Supabase access JWTs remain cryptographically valid until expiry after
  // sign-out. For immediate revocation, validate session_id against auth.sessions
  // through a narrowly scoped RPC that returns only a boolean.
  const anonKey = String(env?.SUPABASE_ANON_KEY || "");
  if (!anonKey) throw authError("Platform account authentication is not configured yet.", 503);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(claims.session_id || ""))) {
    throw authError("Platform session identifier is missing or invalid.", 401);
  }
  const sessionResponse = await fetch(supabaseUrl + "/rest/v1/rpc/acu_is_current_auth_session", {
    method: "POST",
    headers: { apikey: anonKey, Authorization: "Bearer " + token, "Content-Type": "application/json", Accept: "application/json" },
    body: "{}",
    cf: { cacheTtl: 0, cacheEverything: false }
  });
  if (!sessionResponse.ok) throw authError("The current platform session could not be verified.", sessionResponse.status === 401 || sessionResponse.status === 403 ? 401 : 503);
  const sessionActive = await sessionResponse.json();
  if (sessionActive !== true) throw authError("This platform session has been signed out or revoked.", 401);
  // JWT claims can predate an email-confirmation event. Fetch the current user
  // record so the account UI does not keep showing a stale verification state.
  const userResponse = await fetch(supabaseUrl + "/auth/v1/user", {
    headers: { apikey: anonKey, Authorization: "Bearer " + token, Accept: "application/json" },
    cf: { cacheTtl: 0, cacheEverything: false }
  });
  if (!userResponse.ok) throw authError("The current platform user could not be verified.", userResponse.status === 401 ? 401 : 503);
  const currentUser = await userResponse.json();
  if (!currentUser || currentUser.id !== claims.sub) throw authError("Platform user identity does not match the session.", 401);
  return {
    id: claims.sub,
    email: typeof currentUser.email === "string" ? currentUser.email.slice(0, 254).toLowerCase() : (typeof claims.email === "string" ? claims.email.slice(0, 254).toLowerCase() : ""),
    emailVerified: Boolean(currentUser.email_confirmed_at || currentUser.confirmed_at),
    role: claims.role,
    userMetadata: currentUser.user_metadata && typeof currentUser.user_metadata === "object" ? currentUser.user_metadata : (claims.user_metadata && typeof claims.user_metadata === "object" ? claims.user_metadata : {})
  };
}

export async function getPlatformUser(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  if (!authorization) return null;
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) throw authError("A valid Bearer platform session is required.", 401);
  return verifySupabaseAccessToken(match[1], env);
}

export function publicPlatformAuthConfig(env) {
  const url = String(env?.SUPABASE_URL || "").replace(/\/$/, "");
  const anonKey = String(env?.SUPABASE_ANON_KEY || "");
  return {
    configured: Boolean(url && anonKey),
    hasSupabaseUrl: Boolean(url),
    hasSupabaseAnonKey: Boolean(anonKey),
    supabaseUrl: url && anonKey ? url : "",
    supabaseAnonKey: url && anonKey ? anonKey : ""
  };
}
