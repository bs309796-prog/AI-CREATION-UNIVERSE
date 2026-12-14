# ACU Master Technical Audit — Checkpoint 047
Date: 14 December 2026
Source branch: website-studio-step1-editor-accessibility
Reviewed source HEAD: 95fc48f117dcd23eccbe19f7da0652ac23a1eadd

## Scope
Frontend-to-API wiring review in src/WebsiteStudio.jsx and owner credential modules; direct review of autosave/local project persistence, Cloud project action, Owner Inbox calls and generation call paths.

## Confirmed wiring
- Website Studio UI calls /api/generate for website generation, /api/website-blog for CMS, /api/website-store for storefront, /api/contact-inbox/claim and /messages for Owner Inbox, /api/cloud-project for cloud save/load, /api/publish-website and /api/publish-shared-website for publishing, /api/rollback-shared-website, /api/shared-domain and /api/custom-domain for domains.
- Store archive UI calls `storeRequest("archive_product")`, which matches API action name. API response path still has previously identified raw-reply/CORS inconsistency.
- Owner Inbox UI uses direct `website.ownerKey` in Authorization header/body for claim/list/retention/read/delete, not the session credential getter. Cloud project action uses vault getter first but falls back to identity.ownerKey.
- Frontend comment explicitly says local cloud project directory stores project including Owner Key. The useEffect writes entire `cloudProjects` array to `acu-website-cloud-project-index`; current-project autosave persists the whole website object; local named-project save and version snapshots persist full website object. Thus Owner Key remains in multiple localStorage records despite separate in-memory credential vault and a helper designed to strip keys. This is confirmed active-path behavior, not just a helper-level risk.
- Local project duplicate generates a fresh project ID and fresh Owner Key and stores the entire duplicate project in localStorage. Version restore normalizes saved snapshot and can restore key. Private JSON backup intentionally contains Owner Key with UI warning.
- Owner Key re-entry verification says it stores only in browser session, but normal current website autosave effect is still active and will serialize website state after a change; verify this flow specifically before claiming session-only persistence.
- The API wiring is present for the main Website Studio workflows, but no browser interaction was executed in this batch.

## Risks / acceptance gaps
1. LocalStorage credential persistence remains a high-priority security issue across cloud-project index, current autosave, named projects, version history and duplicate project. Helper stripping is not wired into these active write paths.
2. Owner Inbox UI bypasses credential vault getter and sends website.ownerKey directly; migration to session-only key handling must update all Owner Inbox operations, cloud action fallbacks, publish/domain/rollback calls and editor state.
3. Session-only Owner Key re-entry is not proven because current editor autosave effect persists full website object. Need explicit regression tests proving no Owner Key is written to any localStorage key after load/re-entry/save/autosave/history.
4. Frontend API wiring is source-level only; live API workflows and mobile behavior remain unverified.
5. Account and billing settings integration must be reconciled against active UI and deployed Supabase configuration; source endpoint existence does not prove user-facing auth readiness.

## Safety
Read-only source inspection. No tests run, no browser interactions, no D1/Cloudflare changes, no deployment, no PR changes, no spending. Production untouched; ₹0.

## Remaining
- Finish frontend action/feature-to-route traceability and remaining test files.
- Verify exact PR diffs, branch ancestry and exact-head CI.
- Verify Cloudflare Pages settings, live response headers and deployed bindings/migrations.
- Locate original 25-Nov authoritative roadmap and map every requirement.
- Manual mobile acceptance.
- Full audit NOT COMPLETE.
