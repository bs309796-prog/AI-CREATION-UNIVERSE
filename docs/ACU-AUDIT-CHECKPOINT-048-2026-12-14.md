# ACU Audit Checkpoint 048 — Website Studio action-path and credential-flow cross-check
Date: 2026-12-14
Scope: Read-only reinspection of active Website Studio frontend source on `website-studio-step1-editor-accessibility`, with targeted line-range reads. This is a partial source audit, not full acceptance.

## Evidence reviewed
- `src/WebsiteStudio.jsx` fetched at blob SHA `707c8edd2ffcd197cf1530850207e437f448b979` (400,275 characters).
- `src/studio/website-autosave.js` fetched at blob SHA `043973d8efdcce34342f34cd5e3f2f0428f2051e` (3,108 characters).
- Targeted WebsiteStudio.jsx ranges: 820–890, 2280–2345, 3160–3260, 3650–3810.
- Prior checkpoint 047 credential-persistence findings were rechecked against this current source snapshot.

## Confirmed action-path observations
1. Public storefront checkout builds customer name/email/phone and shipping address in the browser, then POSTs `/api/website-store?projectId=...` with `place_order` and `cash_on_delivery`. This confirms the public order path handles customer PII; retention/deletion policy and real-world checkout acceptance remain unresolved.
2. Store product archive UI invokes `storeRequest("archive_product", { id })`, confirming the frontend action name aligns with the backend action reviewed in earlier checkpoints. The previously recorded backend origin-aware CORS response concern remains open; frontend wiring does not resolve it.
3. Cloud project actions obtain platform auth headers, but serialize `ownerKey: getOwnerCredential(identity.projectId) || identity.ownerKey || ""`. Therefore the in-memory project object's key remains an explicit fallback if the vault has no credential.
4. Shared release actions POST directly to `/api/rollback-shared-website` and serialize `ownerKey: website.ownerKey` rather than reading the credential vault. This is an additional confirmed direct-object credential path and must be included in any session-only credential remediation.
5. Shared rollback UI then saves the restored project via the cloud-project action. The rollback path therefore crosses both the direct shared-release key path and the cloud-project fallback path.
6. Local saved-project duplicate constructs a fresh project UUID and fresh Owner Key, then stores the complete duplicate object in `acu-website-projects`. This supports the previously documented risk that local named-project persistence retains credentials.
7. Private JSON backup intentionally serializes the complete website object and warns that the file contains Owner Key; this is an intentional recovery artifact, not equivalent to silent localStorage persistence.

## Roadmap retrieval status
A scoped Files search over current conversation and Library for the exact 25-Nov-2026 authoritative roadmap did not retrieve that document. Results were unrelated ACU dashboard images and unrelated files. The original roadmap remains unlocated; the 30-Nov repository plan must not be treated as its replacement.

## Verification and limits
- No tests executed in this batch.
- No browser/mobile interaction or live API request performed.
- No Cloudflare setting, D1 data, secret, DNS, deployment, branch merge, or Production resource changed.
- No paid service or spend; ₹0.
- Audit remains INCOMPLETE. Remaining scope includes the rest of frontend action mapping, tests, PR/CI ancestry, deployed bindings/migrations, security headers/Access, authoritative roadmap recovery, and user-operated mobile acceptance.
