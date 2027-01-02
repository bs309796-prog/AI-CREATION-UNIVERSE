# WS-MICRO-150 — Active custom hostname deletion guard

Date: 2026-12-26
Status: COMPLETE — isolated R2/D1 test doubles

- [x] Existing test `cloud delete refuses to orphan an active Cloudflare custom hostname` verifies deletion is blocked while an active custom hostname is attached.
- [x] Project and hosting records remain intact; cleanup does not proceed against R2 when the hostname guard rejects deletion.
- [x] The route fails closed rather than silently orphaning a hostname.
- [x] This is test-double coverage only; no real Cloudflare custom hostname, DNS record, R2 object, or live Preview project was changed.

CI evidence: run **51985462468 SUCCESS**, commit `ac1b1483402f40dcece5f4cdfe16a0ecf5d66125`; 985/985 tests passed, build, Chromium checks and Preview smoke passed.

**WS-MICRO-150: COMPLETE.**