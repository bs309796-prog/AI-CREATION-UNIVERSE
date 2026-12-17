# Website Studio STEP 010 — Operational Checkpoint (2026-12-17)

## Current state

- STEP 010: **IN PROGRESS — NOT COMPLETE**.
- Working branch: `ws-micro-010-retention-regression-tests`.
- Verified branch head before this checkpoint: `4e54da0585b397f9cb34d73366983c74a80da54a`.
- Exact-head GitHub Actions Run #2802: `50008528853`, completed **SUCCESS** on the exact branch head.
- Automated regression suite: **772 passed, 0 failed**.
- Dependency audit and Vite production build passed.
- Authenticated Preview smoke passed, including app shell, built bundle, and isolated Preview D1 API health (HTTP 200).
- The measured Website Studio gzip chunk was within the configured performance budget. This is a build artifact measurement, not Android real-device performance acceptance.

## Owner Key / Cloud Save blocker

- The current browser project identity previously shown in the user-provided screenshot was `2389da92-a03e-4040-a2d8-10a588526247`.
- Read-only inspection of the dedicated Preview D1 and shared-hosting Preview database found no Cloud Project row for that ID; Preview project/version tables were empty at the time of inspection.
- The Cloud Project server stores a hash of the Owner Key, not the original secret. The hash cannot be reversed to recover the original key.
- The first-save contract requires the original Owner Key to create the Cloud Project. Existing-project actions require the original key or a valid linked platform-account authorization.
- Therefore the present missing-key state must not be bypassed by weakening authorization or inserting an unverified owner record.
- No Owner Key, hash, private project JSON, or other secret is recorded in this document.

## Safe boundaries

- No Production merge/deployment or Production D1 mutation.
- No Cloudflare account, Access policy, secret, DNS, or Pages configuration change.
- No paid resource or API spend; budget remains ₹0.
- Nexus remains separate and untouched.

## Remaining acceptance gates

1. Establish a safe owner-authorized path to preserve/recover the current browser project content and create or reconnect its Cloud Project identity without bypassing Owner Key authorization.
2. Complete real Cloud Save/Load, version restore, and account-linked recovery acceptance.
3. Complete Blog CMS, Store Manager, Owner Inbox, Publishing, import/export, backup and restore end-to-end acceptance.
4. Complete Android browser interaction, account-switch/sign-out, accessibility and real-device performance acceptance.
5. Complete Preview-only backup/restore drill and record recovery objectives.
6. Verify repository governance and operational ownership, then perform final owner acceptance.

## Next technical action

Continue read-only diagnosis of the current Preview deployment, branch/workflow wiring, and supported recovery paths. Keep the migration helper dormant until a secure recovery design is accepted. Do not change Production or bypass owner authentication.

---
This checkpoint records verified automated evidence and known blockers only. It does not declare STEP 010 complete.
