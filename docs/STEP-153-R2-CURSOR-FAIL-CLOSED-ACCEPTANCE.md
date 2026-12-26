# WS-MICRO-153 — Malformed R2 cursor fail-closed acceptance

Date: 2026-12-26
Status: COMPLETE — test doubles only

- [x] Repeated continuation cursor is rejected; cleanup does not loop indefinitely.
- [x] Malformed R2 object pages and keys outside the project prefix are rejected.
- [x] A truncated page without a continuation cursor is rejected instead of being treated as a complete listing.
- [x] Partial R2 deletion followed by an error leaves the project suspended and retryable.
- [x] R2 cleanup followed by D1 metadata failure remains safely retryable.
- [x] Existing tests cover repeated cursor, malformed page/out-of-prefix keys, missing cursor, partial batch failure, and retry paths.
- [x] All tests use R2/D1 doubles; no live R2 activation or deletion occurred.

CI evidence: run **51985462468 SUCCESS**, commit `ac1b1483402f40dcece5f4cdfe16a0ecf5d66125`; 985/985 tests passed, build, Chromium checks and Preview smoke passed.

**WS-MICRO-153: COMPLETE.**