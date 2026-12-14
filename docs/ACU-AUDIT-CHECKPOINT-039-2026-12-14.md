# ACU Master Technical Audit — Checkpoint 039
Date: 14 December 2026
Source branch: website-studio-step1-editor-accessibility
Reviewed source HEAD: 95fc48f117dcd23eccbe19f7da0652ac23a1eadd
Audit branch: acu-master-audit-2026-12-14

## Scope reviewed
- Full `functions/api/cloud-project.js` save/load/history/restore/rename/delete and cleanup paths.
- Full `tests/cloud-project.test.js` (47,766 characters; 900+ lines) and `tests/cloud-project-session-load.test.js`.
- Complete recursive source tree and all migration filenames on the reviewed feature branch.
- Migration definitions 0005–0017, especially shared hosting, custom domains, retention, blog, store, published origins and account identity.

## Confirmed findings
1. Cloud-project request body uses a streaming byte cap (1,500 KiB + 16 KiB), fatal UTF-8 decode, JSON validation, and rejects oversize streams even without Content-Length.
2. Save strips top-level `ownerKey` from the project JSON and atomically batches project row, inbox-owner row, version snapshot and version retention. Restore validates snapshot shape/project ID/size and atomically updates project, inbox site name and version history.
3. Important legacy-data gap: restore parses a historical `project_json` and returns `restoredProject` unchanged. It does not explicitly remove a legacy top-level `ownerKey` before returning it. Current save strips that property, but older snapshots may predate that safeguard. Existing restore tests use current sanitized snapshots and do not seed a legacy snapshot containing Owner Key. Must add a regression test and sanitize both restored response and any rewritten current snapshot before rollout.
4. `account_load` parses and returns stored `project_json` without an explicit legacy Owner Key scrub. Current save strips it, but historical data created before the fix may still contain the property. Review/repair must preserve access and must not blindly erase user credentials.
5. Project deletion explicitly removes inbox messages, inbox owner, versions and cloud project in a D1 batch after shared R2 assets are cleaned. It refuses deletion if an active custom hostname remains, and fails closed if shared-hosting R2 binding/schema cannot be verified.
6. The initial concern that shared-hosting/blog/store/origin metadata are all omitted from the delete batch is not confirmed: migrations 0005–0017 define tenant tables with foreign keys to `website_cloud_projects` using ON DELETE CASCADE (including releases/settings/domains, shared publish limits, cleanup rows through release FK, blog, store, order limits and published origins). This should still be verified against the actual deployed D1 schema/foreign-key state before treating cleanup as production-proven.
7. Cloud-project tests cover save/restore batch failures, concurrent save/restore version acknowledgement, R2 partial-delete retry, missing R2 binding, active custom-domain guard, oversized streams, malformed UTF-8, duplicate project isolation and session credential stripping. They use fake D1/R2 and do not prove real D1 FK cascades, real R2 behavior or production deployment bindings.
8. Migration inventory discrepancy: reviewed feature branch tree is complete (197 blobs) and contains migrations 0001–0017 only. Main branch tree is complete and contains only 0001–0002. Earlier audit notes referred to Preview migration history 0001–0025 and missing 0026/0027; those notes concern a different deployed database/branch context and must not be conflated with this source-branch migration directory. Reconcile actual Preview D1 migration ledger and deployed commit before any migration conclusion. No migration file 0026/0027 exists in this reviewed feature branch.
9. Migration 0008 adds four columns to the table created by 0005, so 0005 must precede 0008. Migration 0010 updates existing archived release rows and adds archive index; migration 0017 alters store settings/orders created by 0013, so ordering is material.
10. No dedicated shared-domain test file exists in this reviewed feature branch; domain lifecycle coverage remains absent as a focused test suite.

## Safety
Read-only source and test review. No tests executed in this batch. No D1 writes, migrations, R2 operations, Cloudflare/provider calls, domain/DNS changes, PR merges, deployments, configuration/secrets changes or spending. Production remains untouched; ₹0 policy maintained.

## Remaining
- Continue complete Owner Key dataflow audit across editor/local storage/autosave/ZIP/import/restore/account_load.
- Reconcile actual D1 migration ledgers against exact deployment bindings and source commit.
- Complete UI caller map, remaining route/helper/test review, PR diffs, Cloudflare configuration and manual browser/mobile acceptance.
- Full audit remains NOT COMPLETE.
