# ACU Audit Checkpoint 050 — Current open PR topology and exact-head CI reconciliation
Date: 2026-12-14
Scope: Read-only GitHub REST verification of all currently open repository PRs and check-runs for PR head SHAs.

## Open PR inventory (live API read)
| PR | Head branch / SHA | Base | Draft | Mergeability | Commits | Files | Exact-head checks |
|---|---|---|---|---|---:|---:|---|
| #6 Owner Inbox | `website-studio-inbox-management` / `fafc32a11698c69b35f61f969528b6fd616776d5` | main | yes | not re-fetched in this batch | — | — | earlier checkpoint records successful CI |
| #7 ZIP download hardening | `website-studio-zip-download-hardening` / `23bc51a4b5dd4df03535e597a13641fd542010fd` | main | yes | not re-fetched in this batch | — | — | earlier checkpoint records successful CI |
| #13 Accessibility follow-up | `website-studio-step1-editor-accessibility` / `95fc48f117dcd23eccbe19f7da0652ac23a1eadd` | website-studio-completion | yes | **dirty / mergeable=false** | 1,633 | 138 | Cloudflare Pages success; test-and-build success |
| #14 Store payment webhook race doc | `website-store-payment-race-validation` / `67e1036b32ee57726cba7b59aab6499c7e4d2060` | website-studio-completion | yes | clean / mergeable=true | 1 | 1 | Cloudflare Pages success; test-and-build success |
| #15 Store financial ledger | `website-store-financial-ledger` / `f66335c9eafd4f4a94b5df922010603f64a1cd72` | website-studio-completion | yes | clean / mergeable=true | 230 | 21 | Cloudflare Pages success; test-and-build success |
| #16 Refund write-ack hardening | `website-store-refund-write-ack-hardening` / `b6868db2968a9e5b3255b6e79405aca1540cbe81` | website-store-financial-ledger | yes | clean / mergeable=true | 226 | 33 | Cloudflare Pages success only; no test-and-build check found on exact head |

## Key conclusions
1. All six open PRs remain draft and unmerged at this read. They are separate/staked branches, not one release-ready train.
2. PR #13 has green exact-head CI (Cloudflare Pages and test-and-build) but GitHub reports mergeability `dirty` and `mergeable=false`. Green CI alone does not resolve its branch conflict state.
3. PR #14 and #15 have both Cloudflare Pages and test-and-build green on their exact heads.
4. PR #16 has Cloudflare Pages green, but exact-head check-runs list only one check and does not include test-and-build. Do not infer full CI pass from the Cloudflare check.
5. PR #16 is based on PR #15's head; PR #15 and #16 are stacked, so reviewing/merging them independently without ancestry reconciliation is unsafe.
6. PR #13 is large (1,633 commits, 138 changed files) and dirty against its base. Its base SHA was `ea64302a4664d9fa7622058ba9af2b5696a6c72e` at inspection.

## Limits / safety
- PRs were not merged, rebased, edited or deployed.
- No CI jobs were rerun.
- No Production/Cloudflare/D1/secret/DNS changes; ₹0.
- Full audit remains INCOMPLETE: API-test traceability, PR diffs/review threads/ancestry, deployed Cloudflare bindings/migrations, security headers, original 25-Nov roadmap and manual mobile acceptance remain.
