# WS-MICRO-212 — Server-side authorization and cross-tenant adversarial test matrix

**Date:** 2027-01-02  
**Branch:** `ws-micro-140-account-session-recovery`  
**Status:** VERIFIED by existing server-side controls and isolated regression suite

## Security boundary reviewed

- Supabase access tokens are verified server-side for signature and allowed algorithm, issuer, audience, authenticated role, expiry, not-before, UUID subject and session ID.
- The active-session RPC is checked before account authorization; the live Supabase user is fetched and must match the JWT subject.
- Account APIs fail closed unless the request is on an allowed branch Preview host and `PREVIEW_DB_ISOLATED=true`.
- Account project listing and loading derive the owner from the verified session subject, not a caller-supplied user ID.
- Project claim requires a verified email and exact private Owner Key; conditional ownership update prevents cross-account reassignment.
- Cloud project operations require the exact Owner Key or the matching linked account owner. Project IDs and owner checks are bound in prepared SQL statements.
- Inbox operations authenticate the project Owner Key and scope message reads and mutations by project ID.
- Pages and shared-site publishing verify the project Owner Key before external writes; shared publishing rejects a key belonging to another tenant.
- Shared publish quota and R2 asset namespaces are project-scoped. Rollback requires the matching project Owner Key and a valid release belonging to that project.

## Adversarial regression matrix

| Boundary | Existing automated test evidence |
|---|---|
| Missing account session | `tests/account-api.test.js`: profile, project listing and project claim require a platform session |
| Unverified account | `tests/account-api.test.js`: project claim rejects before project database access |
| Account identity spoofing | `docs/STEP-141-RLS-ACCOUNT-AUTHORIZATION-ACCEPTANCE.md`: caller-supplied `userId` cannot override the verified JWT subject |
| Cross-account project takeover | Same Step 141 acceptance: second account cannot transfer an already-linked project; HTTP 409 and no ownership update |
| Wrong Owner Key / unauthorized cloud overwrite | `tests/cloud-project.test.js`: incorrect key rejected; unauthorized overwrite rejected without mutation |
| Cross-project identity mismatch | `tests/cloud-project.test.js`: mismatched Website ID rejected |
| Independent project identities | `tests/cloud-project.test.js`: duplicate projects retain independent IDs, Owner Keys, inbox ownership and histories |
| Wrong tenant publishing | `tests/publish-shared-website.test.js`: tenant A's key cannot publish tenant B's project; no tenant B asset or D1 write |
| Pages publisher authentication | `tests/publish-website.test.js`: invalid Owner Key rejected before any Cloudflare API request |
| Inbox isolation | `tests/contact-inbox.test.js`: wrong key rejected; reads and message mutations remain project-scoped |
| Cross-origin inbox abuse | `tests/contact-inbox.test.js`: no permissive cross-origin CORS and owner authentication remains required |
| Rollback across projects | `tests/rollback-shared-website.test.js`: wrong Owner Key rejected; release history and rollback require matching project ownership |
| Preview-to-Production database boundary | Account, cloud-project, publisher and rollback tests block Preview access unless isolated D1 is explicitly enabled |

## CI evidence

- Tested feature-branch commit: `dab075aeb2f0d7207983932a314892c5f0660879`.
- GitHub Actions push run: **53275812336 — SUCCESS**.
- All workflow steps passed, including regression tests, production-assets build, rendered keyboard focus order, generated HTML/CSS/JS in Chromium, extracted ZIP navigation in desktop Chrome, generation progress/cancel/retry in Chromium, and Cloudflare Preview smoke test.
- This run verifies the current regression suite as a whole; it does not imply a live multi-customer Production penetration test.

## Limits and safety

- D1 does not support PostgreSQL RLS. The equivalent authorization boundary is implemented in server-side Pages Functions; no claim is made that D1 itself has RLS.
- Adversarial coverage is automated and isolated/mock-backed. No Production customer data or Production D1 was accessed or mutated.
- No Production deploy, merge, paid service, DNS, or unrelated project changes were made. PR #32 remains open, draft and unmerged.

**Conclusion:** The listed account, cloud project, inbox, publish and rollback authorization boundaries have regression evidence for the adversarial cases above. Remaining external/live penetration testing is outside this isolated CI acceptance.
