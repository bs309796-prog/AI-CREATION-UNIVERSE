# ACU Master Technical Audit — Checkpoint 011
Date: 2026-12-14
Audit branch: acu-master-audit-2026-12-14
Scope: Detailed source review of six remaining Website Studio helper modules on `website-studio-step1-editor-accessibility`.
Mode: Read-only source inspection. No code edits, tests executed, D1 writes, Cloudflare setting changes, PR merge, or deployment.

## Files reviewed
1. `src/studio/website-autosave.js`
2. `src/studio/website-history.js`
3. `src/studio/website-urls.js`
4. `src/studio/website-links.js`
5. `src/studio/zip-download.js`
6. `src/studio/zip-import.js`

## Findings

### Autosave and local snapshots
- Current project autosave serializes the entire website object to localStorage under `acu-website-current-project`; storage failure is caught and reported through optional callback.
- Restore parses stored JSON and passes it to a normalizer; parse/restore errors fall back.
- pagehide flush is attached/detached safely, but no durability guarantee beyond browser storage is established.
- Local version snapshots retain up to five valid versions (four previous + new), deduplicate version numbers, skip malformed entries, and guard safe-integer overflow.
- Snapshot project object is stored by reference; immutability/deep-clone guarantees are not provided by this helper.
- Important security follow-up remains: whole-project persistence can include sensitive owner/session fields unless callsites sanitize before persistence. Existing audit found sanitization helpers without active callsites; integration must be traced before claiming fixed.

### Undo/redo history
- Undo and redo stacks are bounded to 50 entries and clear redo on a new change.
- Null/undefined snapshots are filtered; other values are retained.
- Keyboard shortcuts support Ctrl/Cmd+Z, Ctrl/Cmd+Y and Shift+Z; shortcuts are suppressed for editable controls.
- Snapshot deep-copy/immutability and memory impact for large project objects are not guaranteed by these helpers.

### URL and link validation
- Published URL helper accepts only HTTPS URLs, rejects credentials, truncates input, and returns origin only.
- Contact-submit URL routes first-party Pages preview/localhost origins to same-origin endpoint and otherwise falls back to the production API.
- Safe link helper allows validated HTTPS, mailto, tel, fragment, and constrained relative paths; invalid targets fall back.
- Integration and custom-domain edge cases still require callsite tests; helper review alone does not prove every UI route uses the helper.

### ZIP download
- Blob download uses a temporary attached anchor and delays object-URL revocation by 60 seconds to support mobile handoff.
- Cleanup/revocation is scheduled in finally; no runtime/browser execution test was performed in this checkpoint.
- Compatibility when document/body/createObjectURL/scheduler APIs are unavailable remains dependent on caller/browser support.

### ZIP and folder import
- Declared limits: 10 MB compressed archive, 100 entries, 5 MB per file, 10 MB aggregate decompressed, 900,000 embedded asset data-URL chars, 100 KB HTML and CSS.
- Accepts HTML/HTM, CSS, raster images, web fonts and media-rights manifest; requires exactly one HTML entry page.
- Rejects unsafe/traversal paths, encoded separators, symlinks, duplicate case-insensitive paths, unsupported extensions, invalid/missing sizes, and over-limit entries.
- Decompression checks actual output size, CRC32, and per-file/aggregate limits; stream path is preferred where available.
- Removes scripts, frames, objects, embeds, base/meta refresh/import links, event handlers, form actions and unsafe/unresolved references; disables imported form submission.
- CSS imports are depth-limited and rewritten; remote CSS imports are removed; external HTTPS CSS assets may remain linked with warnings.
- Imports one HTML page only; other pages/navigation are intentionally not imported. Scripts/forms are not preserved as functional website features.
- Parser/regex edge cases, malicious archive corpus, JSZip-version compatibility, mobile memory/performance and actual-browser behavior were not executed/tested here.
- Folder import validates manifest before reads and routes through the ZIP preparation pipeline; exact nested media-rights-manifest behavior needs regression coverage.

## Audit status
- These six modules are now source-reviewed, but not all helper modules/callsites/tests across the repository have been fully traced.
- No claim of full-system completion or 100% audit is made.
- Next: trace every callsite for these helpers; inspect matching unit tests and run the repository's full CI/test/build suite in an isolated environment; then continue line-level review of all remaining API routes, Workers, scripts, workflows, config, docs and project history. Reconcile against the authoritative 25 Nov 2026 roadmap before a final done/not-done ledger.
- Safety gate remains: do not perform Preview writes until the effective DB binding is proven to be the dedicated Preview D1 and routes fail closed. No production mutation, merge, deployment, paid service or spend.

