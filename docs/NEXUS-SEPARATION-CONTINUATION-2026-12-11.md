# Nexus separation continuation checkpoint — 11 December 2026

This is a read-only status reconciliation for the separate Nexus Esports workstream. It does not authorize production cutover or any Cloudflare configuration change.

## Verified GitHub state

- ACU PR #17, **Separate Nexus Esports from AI Creation Universe**, was merged on 11 December 2026 at 05:30 UTC.
- PR #17 records the independent private repository as `https://github.com/bs309796-prog/nexus-esports`, with a standalone React/Vite frontend, Pages Functions APIs, D1 migration, CI, and branch `nexus-preview`.
- PR #17 records that the ACU Website Studio retains a managed-project reference and that Nexus runtime routes/components were removed from the ACU feature branch before the merge.
- PR #17's data-preservation check compared 11 core tables and found all source row IDs present in Nexus D1; it explicitly did not claim a full column-by-column checksum.
- The GitHub connection available in this session returns 404 for the private `bs309796-prog/nexus-esports` repository, so its source files and branch cannot currently be inspected or changed through this connection. Do not infer that the repository is missing; the PR records it as private.

## Read-only Cloudflare state observed

- Pages project: `nexus-esports`
- Pages subdomain: `nexus-esports-bs7.pages.dev`
- Production branch: `main`
- Latest deployment: `4ff82504-c43b-4e95-b68d-1b1ac7c580e3`, environment `production`, stage `success`, created 11 Dec 2026 05:37:50 UTC.
- Deployment source: branch `main`, commit `d6277845d13e0096fccd343a121864c541158ad8`, message `docs: correct standalone Nexus production handover`.
- Independent D1: `nexus-esports-db`, UUID `4f49f12c-27b9-4ba5-9798-5b2c74046894`.
- Independent KV namespace: `nexus-profile-media`, ID `bebf2c53e635407fa946add0aae60fa1`.
- Latest successful Preview alias recorded by PR #17: `https://nexus-preview.nexus-esports-bs7.pages.dev`.

## Important deployment-setting discrepancy

The merged PR body says Nexus production deployments were disabled and no production cutover had occurred. Current Cloudflare read-back instead reports `production_deployments_enabled: true`, with the project production branch set to `main` and a successful `production` deployment on that branch.

This is a real configuration/status discrepancy. No setting has been changed in this checkpoint. Do not disable, enable, roll back, delete, or repoint a deployment without explicit owner authorization. Before any production cutover, reconcile the deployment's public exposure and the owner's intended production status.

## Remaining Nexus separation work

1. Restore authorized read access to the private standalone repository in the connected GitHub integration.
2. Reconcile the standalone repository's current branch/commit and Cloudflare source settings against the merged PR record.
3. Complete a stronger source-to-target data reconciliation for all 11 core tables, including columns, relationships, indexes and constraints; preserve all Preview QA additions and keep the ACU source database untouched.
4. Confirm the managed-project reference in the ACU Website Studio still points to the intended standalone Preview.
5. Defer player/admin end-to-end acceptance and production cutover until the owner explicitly authorizes those steps.

No source, D1 rows, KV values, Pages settings, secrets, DNS, deployments, or Production resources were modified by this status read-back.


## 2026-12-13 — Nexus source-boundary verification

- Live GitHub metadata confirms ACU PR #17 is CLOSED / MERGED, merge commit `c32960650dac9eae2e090fe61e84fbf76b81aa57`. The PR body still contains stale pre-merge Draft/unmerged language; the live PR state is authoritative.
- Recursive tree inspection of ACU `main` at the PR #17 merge commit found Nexus documentation, `src/managed-projects/nexus-esports.json`, and `tests/nexus-separation.test.js`; no Nexus player/admin UI components or tournament/player/admin runtime API paths remain. The Website Studio feature branch contains the Nexus continuation note and separation regression test only. This confirms the source separation boundary; do not duplicate old runtime files back into ACU.
- The independent private source repository remains recorded as `bs309796-prog/nexus-esports`. The connected GitHub integration returns 404 for this private repository, so its current source tree cannot be inspected or written in this session. This is an authorization/connector visibility limitation, not evidence the repository is absent. Keep all Nexus application code in that independent repository. Next Nexus task is to restore authorized repository access, inspect its files/branch/commit, and compare against the merged extraction record.
- Earlier Cloudflare read-back in the handover documented a discrepancy between PR claims (production deployments disabled) and Cloudflare read-back (production deployments enabled with a successful production deployment). This setting was not re-read or changed on 13 December; keep production cutover/configuration changes blocked until the owner-approved intent is reconciled.
- No Nexus source, D1, KV, Pages settings, secrets, DNS, deployment, or production resource was modified in this checkpoint.


## 2026-12-13 — Nexus Library files organized into a separate folder

- Searched the user's personal Library for Nexus Esports/Tournament source and assets. Found two HTML files (`nexus-esports-website (1).html` and `nexus-esports-website (1)(1).html`) and three Nexus banner/arena PNG assets. Read both HTML files and verified their contents are byte-for-byte identical (7,126 characters each); retained both to preserve the original and a clearly named backup.
- Created Library folder `/Nexus Esports Tournament` and moved all five Nexus-specific files into it. Renamed the HTML files to `Nexus-Esports-Tournament-Website.html` and `Nexus-Esports-Tournament-Website-Backup.html`. Three PNG assets remain separately named inside the same folder. The original file contents were not edited or deleted.
- The HTML file is an earlier standalone landing-page draft with a registration form that POSTs to `/api/register`; it is not the full standalone React/Vite Nexus application or its Pages Functions/D1 implementation. Keep this distinction in future handovers.
- The separate private GitHub source repository `bs309796-prog/nexus-esports` remains inaccessible to the current GitHub connection (404). No application source was uploaded to ACU or copied into Website Studio; the actual Nexus runtime stays in its independent repository. Restore authorized repository access before making source changes there.
- No Nexus deployment, D1/KV, DNS, secrets, or Production settings were changed.
