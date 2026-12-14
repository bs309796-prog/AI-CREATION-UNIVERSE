# ACU Audit Checkpoint 002 — 2026-12-14
This supplements ACU-MASTER-TECHNICAL-AUDIT-REGISTER.md. It does not claim the full audit is complete.

## Critical scope clarification
Two snapshots must not be confused:
- Main production branch snapshot at main HEAD c32960650dac9eae2e090fe61e84fbf76b81aa57: earlier inventory was 49 files.
- Active Website Studio development branch website-studio-step1-editor-accessibility at HEAD 95fc48f117dcd23eccbe19f7da0652ac23a1eadd: recursive tree has 213 entries, 197 files, 16 directories, truncated=false. Breakdown: src 45, functions 25, tests 76, migrations 17, docs 18, scripts 6, workers 2, remaining root/config/workflow/assets.
The 49-file main inventory is not the full active development branch inventory. Use the 197-file development tree for the Website Studio audit.

## Source review performed in this checkpoint (partial)
Fetched and began inspecting full source content (not merely file names) for:
- src/WebsiteStudio.jsx (5,902 lines; 400,275 bytes)
- src/main.jsx (267 lines; 43,385 bytes)
- src/DashboardHome.jsx (109 lines; 8,293 bytes)
- src/WorkspacePages.jsx (44 lines; 8,541 bytes)
- src/style.css (1,745 lines; 119,337 bytes)
- src/studio/WebsiteBuilderV2.jsx (720 lines; 18,253 bytes)
- src/studio/website-history.js (52 lines)
- src/studio/website-links.js (41 lines)
- src/studio/websiteRenderer.js (480 lines)
- src/studio/websiteSchema.js (209 lines)
- src/PlatformAccount.jsx (46 lines; 11,692 bytes)
- src/PremiumPlans.jsx (44 lines; 6,533 bytes)
- src/platform-auth-client.js (26 lines)
- src/studio/accessibility-audit.js (147 lines)
- src/studio/owner-credential-controller.js (67 lines)
- src/studio/owner-credential-persistence.js (33 lines)
- src/studio/owner-credential-session.js (23 lines)
- src/studio/owner-credential-vault.js (40 lines)
- src/studio/owner-credential-verifier.js (33 lines)
- src/studio/cloud-project-session-load.js (41 lines)
- functions/_middleware.js (19 lines)
- functions/api/_contact.js (143 lines)
- functions/api/_generation-quota.js (153 lines)
- functions/api/_platform-auth.js (105 lines)
- functions/api/_shared-publish-quota.js (57 lines)
- functions/api/_website-public-origin.js (46 lines)
- functions/api/account/claim-project.js (18 lines)
- functions/api/account/config.js (6 lines)
- functions/api/account/me.js (25 lines)
- functions/api/account/projects.js (14 lines)
- functions/api/cloud-project.js (537 lines)
- functions/api/contact-inbox/claim.js (64 lines)
- functions/api/contact-inbox/messages.js (151 lines)
- functions/api/contact-submit.js (223 lines)
- functions/api/custom-domain.js (154 lines)
- functions/api/generate.js (833 lines)
- functions/api/media.js (292 lines)
- functions/api/preview-health.js (30 lines)
- functions/api/publish-shared-website.js (332 lines)
- functions/api/publish-website.js (332 lines)
- functions/api/rollback-shared-website.js (230 lines)
- functions/api/shared-domain.js (365 lines)
- functions/api/website-blog.js (332 lines)
- functions/api/website-store.js (110 lines)
- workers/published-sites/index.js (405 lines)
- wrangler.jsonc (35 lines)
- package.json (29 lines)
- selected migrations 0001, 0002, 0016.
This is source acquisition and initial review, not a completed line-by-line audit of every function/branch/edge case. Remaining source/test/migration/config files still need review.

## Concrete findings requiring follow-up
1. Active app entry is src/main.jsx; src/WorkspacePages.jsx explicitly labels Game Studio and App Studio as still in development. They are not evidence of finished studios.
2. Website Studio is a very large active component (5,902 lines) with many integrated systems; the separate WebsiteBuilderV2.jsx is a separate implementation and must not be assumed to be the active editor.
3. Owner credential security work has foundational helpers (session vault, verifier, resolver, persistence projection) but the live integration is incomplete. The development ledger explicitly says WS-SEC-001 remains IN PROGRESS: credential re-entry/session flow and owner-only actions need integration, persistence sanitization/migration, backup recovery and manual acceptance. Existing legacy Owner Key persistence must not be deleted until recovery/integration tests pass.
4. Latest saved granular requirement register contains 134 Website Studio requirement rows: 11 IMPLEMENTED — CI VALIDATED, 1 IMPLEMENTED — CI VERIFIED, 2 IMPLEMENTED — AUTOMATED PASS / RUNTIME PENDING, 66 IMPLEMENTED — UNVERIFIED, 19 IN PROGRESS, 33 PENDING, 2 BLOCKED. These counts are not a completion percentage and are from the saved register; reconcile every row against latest code before using as final counts.
5. One intermediate PR #13 SHA 949c35799fda5a6d616b9b83bae8be7d6ea22af3 failed run #2610: 685 tests, 684 passed, 1 failed, build/Preview steps not reached. Later exact latest development SHA 95fc48f117dcd23eccbe19f7da0652ac23a1eadd has Actions run #2624 SUCCESS. Do not confuse historical intermediate failure with latest head result; inspect exact run logs and test suite for final acceptance.
6. Historical ledger next-step pointer: inspect vault/controller/persistence helper contracts, then integrate resolver into the narrow read-only Cloud Project load path first; preserve Inbox/Save/Restore/Blog/Store writer paths until independently tested. Add integration tests and exact-head CI before expanding. The current branch contains session helper imports in WebsiteStudio.jsx, but complete security migration and all owner-only flow integration still need verification.
7. Cloudflare Preview deployment is successful, but the saved traceability docs state Access-gated browser acceptance remains BLOCKED under the strict zero-budget constraint. Do not equate deployment success with manual acceptance.

## Remaining audit scope
- Review all 76 test files and map each to requirements/source paths; run or verify full suite and investigate failures.
- Review all 17 migrations, D1 schema compatibility, production vs preview DB isolation, and data preservation. No production D1 writes.
- Review all 25 Functions/API files in full, including auth, rate/quota, CORS/origin, owner-key checks, publish, blog/store and domain paths.
- Review all 45 src files, 18 docs, 6 scripts, 2 workers, workflows, build config and static assets.
- Review all 21 branches and all open PR diffs for duplication, stale changes, merge order and dependency chain.
- Review Cloudflare project settings, binding IDs, secrets presence (never expose values), Access, routes/domains, deployment logs and runtime behavior.
- Reconcile original 25 Nov roadmap and all inception-to-current history against actual implementation; exact total ACU completion percentage remains unknown pending a denominator and evidence.

## Resume pointer
Resume at: complete line-by-line review of the active development branch, starting with src/WebsiteStudio.jsx in functional sections and the Owner Credential session integration; then API and test mappings. Keep all production resources unchanged, do not merge PRs, and retain strict ₹0.
