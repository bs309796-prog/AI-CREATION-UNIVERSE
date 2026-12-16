const OWNER_POLICY_NAME = "Allow Website Studio owner Preview access";
const SERVICE_POLICY_NAME = "Allow Website Studio CI Preview service token";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function buildOwnerPreviewPolicy(email) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!EMAIL_PATTERN.test(normalizedEmail)) throw new TypeError("A valid owner email is required for Preview Access.");
  return { name: OWNER_POLICY_NAME, decision: "allow", include: [{ email: { email: normalizedEmail } }], exclude: [], require: [] };
}

export function buildPreviewServiceAuthPolicy(tokenId) {
  const normalizedTokenId = String(tokenId || "").trim();
  if (!normalizedTokenId || normalizedTokenId.length > 256) throw new TypeError("A valid Cloudflare Access service-token ID is required.");
  return { name: SERVICE_POLICY_NAME, decision: "non_identity", include: [{ service_token: { token_id: normalizedTokenId } }], exclude: [], require: [] };
}

export function planOwnerPreviewPolicyChange(policies, email) {
  const body = buildOwnerPreviewPolicy(email);
  const existing = Array.isArray(policies) ? policies : [];
  const managed = existing.filter(policy => policy?.name === OWNER_POLICY_NAME);
  if (managed.length > 1) throw new Error("Multiple managed owner Preview policies exist; refusing an ambiguous update.");
  const unrelatedAllow = existing.filter(policy => policy?.decision === "allow" && policy?.name !== OWNER_POLICY_NAME);
  if (unrelatedAllow.length) throw new Error("Unmanaged Allow policies exist on the Preview Access app; review them manually before provisioning.");
  if (managed.length === 1) {
    const policy = managed[0];
    if (policy.decision !== "allow" || !policy.id) throw new Error("The managed owner Preview policy has an unexpected decision or missing ID.");
    return { method: "PUT", policyId: String(policy.id), body };
  }
  return { method: "POST", policyId: null, body };
}

export function hasOwnerPreviewAllowPolicy(policies, email) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  return (Array.isArray(policies) ? policies : []).some(policy =>
    policy?.name === OWNER_POLICY_NAME && policy?.decision === "allow" &&
    (policy.include || []).some(rule => String(rule?.email?.email || "").trim().toLowerCase() === normalizedEmail)
  );
}

export function hasPreviewServiceAuthPolicy(policies, tokenId) {
  const normalizedTokenId = String(tokenId || "").trim();
  return (Array.isArray(policies) ? policies : []).some(policy =>
    policy?.decision === "non_identity" && (policy.include || []).some(rule =>
      rule?.service_token?.token_id === normalizedTokenId
    )
  );
}

export function hasPreviewBypassPolicy(policies) {
  return (Array.isArray(policies) ? policies : []).some(policy => policy?.decision === "bypass");
}

export function hasUnapprovedPreviewServiceAuthPolicy(policies, tokenId) {
  const normalizedTokenId = String(tokenId || "").trim();
  return (Array.isArray(policies) ? policies : []).some(policy => {
    if (policy?.decision !== "non_identity") return false;
    const includes = Array.isArray(policy.include) ? policy.include : [];
    return includes.length === 0 || includes.some(rule => rule?.service_token?.token_id !== normalizedTokenId);
  });
}
