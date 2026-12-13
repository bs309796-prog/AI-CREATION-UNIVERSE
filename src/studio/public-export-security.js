const TEXT_EXPORT_EXTENSIONS = new Set([
  ".html", ".htm", ".css", ".js", ".jsx", ".mjs", ".json", ".txt",
  ".xml", ".svg", ".md", ".yml", ".yaml", ".toml", ".webmanifest"
]);

const PRIVATE_CREDENTIAL_PATTERNS = [
  /\\bAIza[0-9A-Za-z_-]{20,}\\b/,
  /\\bsk-[A-Za-z0-9_-]{20,}\\b/,
  /\\bsk_(?:live|test)_[A-Za-z0-9]{20,}\\b/,
  /\\bgh[pousr]_[A-Za-z0-9]{20,}\\b/,
  /\\bgithub_pat_[A-Za-z0-9_]{20,}\\b/,
  /\\bAKIA[0-9A-Z]{16}\\b/,
  /\\bxox[baprs]-[A-Za-z0-9-]{20,}\\b/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\\b(?:DATABASE_URL|POSTGRES_URL)\\s*[:=]\\s*["']?postgres(?:ql)?:\\/\\/[^\\s"'@]+:[^\\s"'@]+@/i,
  /\\b(?:SUPABASE_)?SERVICE_ROLE_KEY\\s*[:=]\\s*["']?[^"'\\s,;]{20,}/i
];

const extensionOf = path => {
  const name = String(path || "").split("/").pop() || "";
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot).toLowerCase();
};

/**
 * Scans the actual textual files assembled for a public Website ZIP.
 * Binary media is deliberately excluded; source and metadata files are included.
 * Findings contain file paths only and never echo matched credential values.
 */
export function auditPublicExportEntries(entries, ownerKey = "") {
  const findings = [];
  const exactOwnerKey = typeof ownerKey === "string" && ownerKey.length >= 40
    ? ownerKey
    : "";
  for (const entry of Array.isArray(entries) ? entries : []) {
    const path = String(entry?.path || "").slice(0, 300);
    if (!TEXT_EXPORT_EXTENSIONS.has(extensionOf(path))) continue;
    const content = typeof entry?.content === "string" ? entry.content : "";
    if (exactOwnerKey && content.includes(exactOwnerKey)) {
      findings.push({ path, code: "owner_key_exposed" });
      continue;
    }
    if (PRIVATE_CREDENTIAL_PATTERNS.some(pattern => pattern.test(content))) {
      findings.push({ path, code: "private_credential_pattern" });
    }
  }
  return { safe: findings.length === 0, findings };
}
