# ACU Audit Checkpoint 098 — 2026-12-14

## WS-MICRO-010 — Owner Inbox, custom domains, diagnostics and readiness mapping (IN PROGRESS)

### Implementation snapshot
- Feature branch: `website-studio-step1-editor-accessibility`
- Exact feature HEAD: `00e1fbe0031d865414809fef484b769375b9d915`
- Previously verified exact-head CI: Run #2631 / ID `49321200520`, SUCCESS. This is not a fresh test run or manual acceptance.

### Assertion-level mapping added
- Custom domain attach/verify/retry/remove API tests: exact test cases inspected; live DNS and SSL lifecycle remain unproven.
- Owner Inbox claim/read/mark-read/delete/pagination and contact-submit validation/rate-limit/origin tests: exact test cases inspected; full real-browser journey and notifications remain unproven.
- Shared-host Worker routing tests: private R2 release serving, verified host routing, path/body bounds and disabled-feature behavior inspected; real provider runtime remains unproven and shared hosting remains blocked under strict ₹0.
- Performance diagnostics/budget tests: allowlisted, bounded, non-persisted diagnostics and advisory bundle budgets inspected; no external analytics/consent, security incident, dependency scan or operational readiness proof.
- Preview Access/middleware/smoke tests: owner allowlist, CI token, fail-closed API gate and authenticated isolated-D1 smoke expectations inspected.
- Link/URL/renderer security tests: safe CTA destinations, HTTPS URL validation, escaped user text, traversal and unsafe image rejection inspected; not a full sandbox or penetration test.
- Matrix update commit: `75b941ca794819becb81db6bf4fe10dc2cb02b5e`; blob SHA: `d6c760af0bec61042d06bc7618ca6a881beaa42f`.

### Exact inventory and limits
- Active feature branch `tests/` directory listing returned 76 test files. Named assertions were read from selected test contents.
- Two guessed flat route paths (`functions/api/contact.js`, `functions/api/owner-inbox.js`) returned 404; no route absence is inferred. Exact route-source discovery remains open.
- No original task statuses changed; no task marked DONE. XREF-level evidence, runtime, device and owner acceptance remain separate.
- No live domain/DNS/SSL mutation, R2 activation, payment activation, provider secret use, Production change, paid resource or manual deployment.

### Safety
- Only audit documentation changed. Production/main, Production D1, app source/tests, Cloudflare settings, secrets and DNS remain untouched.
- Audit docs may trigger automatic Access-protected Pages Preview with isolated D1; no manual deployment was used. Strict ₹0.

### Step pointer
- WS-MICRO-010: IN PROGRESS.
- Last completed: WS-MICRO-009.
- Authoritative next pointer: WS-MICRO-010.
