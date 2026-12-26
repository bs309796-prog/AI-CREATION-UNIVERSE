# WS-MICRO-151 — Missing custom-domain schema fail-closed acceptance

Date: 2026-12-26
Status: COMPLETE — isolated schema-failure test double

- [x] Existing test `cloud delete fails closed when custom-domain schema is unavailable and feature is enabled` simulates a missing custom-domain schema.
- [x] The delete path returns an error and preserves the project rather than assuming no hostname exists.
- [x] R2 cleanup does not begin when the domain safety check cannot be completed.
- [x] Test uses a D1/R2 test double only; no live schema, migration, custom hostname, or R2 resource was changed.

CI evidence: run **51985462468 SUCCESS**, commit `ac1b1483402f40dcece5f4cdfe16a0ecf5d66125`; 985/985 tests passed, build, Chromium checks and Preview smoke passed.

**WS-MICRO-151: COMPLETE.**