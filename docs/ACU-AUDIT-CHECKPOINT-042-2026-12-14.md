# ACU Master Technical Audit — Checkpoint 042
Date: 14 December 2026
Source branch: website-studio-step1-editor-accessibility
Reviewed source HEAD: 95fc48f117dcd23eccbe19f7da0652ac23a1eadd

## Scope
ZIP import/export helpers and tests, HTML import safety helpers, Preview middleware, Pages publish API and tests, Website Studio quality-audit/public-output checks.

## Confirmed positive controls
1. ZIP import validates paths, duplicate case-insensitive names, symlinks, supported file types, compressed/uncompressed limits and entry count before content processing. It streams decompressed bytes where JSZip supports internalStream, checks actual sizes and CRC32, strips scripts/iframes/objects/embeds/base/meta refresh/import links, removes inline event handlers and dangerous form actions, disables imported form controls, sanitizes links/images/CSS references, and caps embedded assets and resulting HTML/CSS.
2. ZIP importer deliberately supports one HTML entry page only; warns that other pages/navigation are not imported. External HTTPS images/CSS references may remain in some CSS/image cases and may load during preview/publish.
3. Download helper attaches a hidden anchor before click and delays object URL revocation by 60 seconds; tests cover normal and thrown-click cleanup. It does not guarantee Android browser/download-manager behavior.
4. HTML import helpers reject unsafe/non-portable references and disable imported forms pending trusted reconnection.
5. Preview middleware blocks all /api requests on Preview unless explicit PREVIEW_DB_ISOLATED=true, before handler execution; tests cover GET/mutation and static/Production pass-through.
6. Pages publish API streams and caps request at 20MB, validates UTF-8/JSON, project UUID and Owner Key hash, file count 1–100, safe relative paths, requires index.html, uploads hashed assets and checks deployment terminal status. Tests cover Preview block, body limits, project limit, missing credentials, invalid payload and skipped/unrecognized deployment status.

## Confirmed risks / gaps
1. Pages publish file loop does not reject duplicate file paths. Manifest object overwrites earlier path hash while files/assets arrays can retain both; conflicting duplicates should be rejected before upload.
2. Pages project list limit check requests per_page=100 and checks returned array length; account-wide pagination semantics and exact project-limit behavior not verified.
3. A successful Pages deployment can be reported while published-origin D1 registry write fails; handler logs warning and returns success. Public cross-origin APIs then remain blocked until registry repair. UI needs a visible partial-success/repair state; no automated reconciliation evidence.
4. Deployment statuses idle/active return success:true although isLive=false. The message says wait, but UI consumers must not mark it as live/published until success is confirmed.
5. Publishing API's contentTypeFor accepts a caller-supplied syntactically valid MIME type for any path. Review whether this allows active content served with unsafe MIME; consider extension-based allowlist / nosniff headers.
6. ZIP importer uses DOMParser and sanitization before storing imported HTML, but this review did not execute a real browser DOM or verify preview iframe sandbox/CSP. Existing tests use fake DOMs and static assertions; manual browser/mobile XSS and layout acceptance remain pending.
7. Public website security headers were not found at `public/_headers` or `wrangler.toml` in the reviewed tree; inspect complete tree for actual deployment headers and verify live response headers before concluding absence.
8. Quality audit scans selected credential patterns in public content/custom code, but regex checks are heuristic and cannot guarantee secret detection. It checks the current Owner Key against public content; imported or other secrets can evade heuristic detection.
9. No real Cloudflare Pages upload/deployment or live DNS/TLS checks were performed.

## Safety
Read-only source and test review. No tests executed, no Pages upload/deployment, no Cloudflare API calls, no D1 writes, no config/secret changes, no PR changes or spending. Production untouched; ₹0.

## Remaining
- Inspect renderer preview iframe sandbox, CSP and actual deployed security headers.
- Inspect all remaining API routes/helpers/tests and UI action wiring.
- Review PR diffs and branch topology; reconcile deployed Preview/Production D1 bindings/migration ledgers.
- Complete manual mobile/browser acceptance and authoritative roadmap reconciliation.
- Full audit remains NOT COMPLETE.
