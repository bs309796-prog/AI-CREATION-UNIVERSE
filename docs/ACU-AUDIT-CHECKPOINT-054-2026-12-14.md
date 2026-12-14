# ACU Audit Checkpoint 054 — Migration branch divergence and SQL review 0018–0019
Date: 2026-12-14

## Branch migration inventory reconciliation
- main c32960650dac9eae2e090fe61e84fbf76b81aa57 contains only migrations 0001–0002 (49 blobs total).
- website-studio-step1-editor-accessibility HEAD 95fc48f117dcd23eccbe19f7da0652ac23a1eadd contains migrations 0001–0017 (197 blobs).
- website-studio-completion HEAD b7ac97d67f432ae4d47eed06fd119b2854947a68 contains migrations 0001–0025 (182 blobs).
- website-store-financial-ledger HEAD f66335c9eafd4f4a94b5df922010603f64a1cd72 contains migrations 0001–0027 (186 blobs).
- Live Website Studio Preview D1 ledger has 0001–0027; Shared Hosting Preview has 0001–0025. Therefore migrations 0018–0025 are absent from the Step 1 editor branch; migrations 0026–0027 are absent from website-studio-completion and Shared Hosting Preview but present in website-store-financial-ledger and Website Studio Preview D1. This is a real branch/source/runtime drift and must be reconciled before treating PRs as a release train.
- PR #13 targets website-studio-completion but its source branch has only migrations 0001–0017; it must not be merged without resolving the branch topology and validating the exact resulting tree. Existing PR #13 dirty/mergeable=false state remains a stop condition.

## Two-file SQL source review — migrations 0018 and 0019 (website-studio-completion)
1. migrations/0018_website_media_library.sql, blob f104d63036069bcf85d69bb8b6150fdda94fc414:
- Creates tenant/project-scoped website_media_assets with project FK cascading on project deletion, allowlisted image MIME types, byte_size >0 and <=5 MiB, unique object_key, sha256 and created_at; adds project/created index.
- Static review: useful DB-level size/type/tenant constraints. Application must still verify uploaded bytes match declared MIME, hash correctness, R2 key ownership, upload authorization, deletion ordering and orphan cleanup. SQL alone does not prove R2 object isolation or runtime availability.
2. migrations/0019_website_store_payment_accounts.sql, blob a0a3bb9d030fdfcae8abc63191137c630c9e3eac:
- Creates one payment account per project, provider allowlisted to razorpay, encrypted secret/webhook secret columns, credential_version fixed to 1, enabled constrained 0/1 and timestamps; project FK cascades.
- Static review: no obvious syntax/constraint defect. The table name/columns do not enforce encryption; app code must prove authenticated encryption, key rotation/version strategy, no plaintext logging/response exposure, tenant auth and enabled=false until full checkout/webhook verification. The migration comment explicitly gates gateway activation.
- No schema mutations were run.

## Original roadmap file search
- Searched current Library for exact title and date variants of ZERO TO FINAL MASTER DEVELOPMENT ROADMAP / 25-Nov-2026. No matching document was returned; results were unrelated images/docs. The original roadmap remains known from prior project context, but the actual source file/text is not available in the current repo tree or the Library search result. The 30-Nov repo master plan says it supplements, not replaces, the original.

## Audit safety and next steps
- No source/PR/branch/Production/D1/Pages/Access/secret/DNS/R2 changes; no migration applied; ₹0.
- Full audit remains INCOMPLETE. Next review batch: migrations 0020 and 0021 on website-store-financial-ledger or current applicable branch; continue documenting branch-specific SHA and differences. Then reconcile full 0001–0027 source chain, tests and live ledgers.
- Do not merge PR #13 or enable shared hosting/payment credentials until branch and runtime evidence is reconciled.