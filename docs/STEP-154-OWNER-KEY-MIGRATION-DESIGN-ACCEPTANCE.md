# WS-MICRO-154 — Owner Key migration design acceptance

Date: 2026-12-26
Status: DESIGN COMPLETE — staged migration implementation remains open

## Design deliverable

The existing `docs/WS-SEC-001-OWNER-CREDENTIAL-MIGRATION-DESIGN.md` is the approved technical design reference for moving Owner Keys from browser persistence into a module-scoped, session-only vault while preserving recovery.

The design specifies:

- [x] No Owner Key in localStorage, sessionStorage, IndexedDB, cookies, URLs, public ZIPs, diagnostics, or logs.
- [x] Project IDs, project content, page/section IDs, history, cloud records, and published metadata remain unchanged during migration.
- [x] Missing credentials never trigger automatic Project ID or Owner Key regeneration.
- [x] Owner Keys are scoped to their original Project ID in a module-scoped memory vault and cleared at sign-out/session boundary.
- [x] Explicit private JSON backup remains the recovery artifact and may contain the original Project ID + Owner Key; public ZIP remains credential-free.
- [x] New-tab/reload behavior is explicit: memory vault starts empty; owner-only actions require the original key to be re-entered or verified account-backed authorization.
- [x] Migration inventory covers current autosave, cloud shortcut index, local saved-project map, and every local version-history key.
- [x] Migration protocol defines parse/validate, cross-record credential conflict detection, staged sanitized replacements, read-back verification, commit/rollback, recovery marker, and crash/reload handling.
- [x] Exit gates cover pure helpers, session controller, persistence integration, staged migration/recovery, protected Preview, and Android/mobile runtime acceptance.

## Current implementation boundary

The Website Studio Preview branch has implemented the memory-only vault, sanitization on current autosave/local Save/Duplicate/Rename/Delete/version history, private backup rehydration, sign-out clearing, and a normal-path legacy key migration. The 985/985 CI run validates these normal paths.

**Not claimed complete:** the current legacy migration is not yet the full staged, crash-safe, cross-record transactional protocol. Gate D remains open for staging/read-back/rollback, conflicting credential detection, malformed-record preservation, quota/write-failure recovery, and crash/reload boundary tests. Gate E remains open for protected Preview and Android/mobile runtime acceptance. Keep the full WS-SEC-001 implementation task open until those gates pass.

## Safety

This is a design step, not a claim that every browser's legacy records have been migrated. No Production/main changes, Production D1 writes, paid resources, domains, or customer data were touched.

**WS-MICRO-154: DESIGN COMPLETE.** Full migration implementation remains separately gated by WS-SEC-001.
