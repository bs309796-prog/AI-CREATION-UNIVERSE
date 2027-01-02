# WS-MICRO-185 — Shared-hosting architecture acceptance

**Date:** 2026-12-29  
**Status:** VERIFIED COMPLETE — architecture/control review only

## Architecture reviewed
Updated `docs/WEBSITE-STUDIO-HOSTING-ARCHITECTURE.md` to reconcile the target design with the current implementation and explicit operational prerequisites.

- One shared published-sites Worker, private R2 asset storage and tenant-scoped D1 routing/release metadata.
- Project-scoped immutable release keys; active release pointer switches atomically; rollback switches the pointer without overwriting immutable release objects.
- Verified hostname + active TLS + published release required for delivery.
- Trusted hostname mapping determines the tenant for contact submissions.
- Project-scoped publish quota is fail-closed; project deletion and retention cleanup preserve retry safety.
- Existing Pages publisher remains the default while shared hosting is disabled; incomplete shared-hosting configuration does not silently fall back.
- Diagnostic logs and health responses avoid private content and secret disclosure.

## Operational boundaries
- Preview Worker config remains a placeholder template; no real Preview D1/R2 resource, binding, Worker route, wildcard DNS/TLS or hosting migration is inferred as provisioned.
- Mock-backed regression and Chromium checks do not establish live shared Worker, R2, custom-domain or certificate readiness.
- Shared hosting must remain disabled until isolated Preview infrastructure is explicitly provisioned and verified.
- Production rollout, Production D1, DNS and paid resources require separate explicit owner approval.

## Evidence and limits
- Architecture/control review is documented in `docs/WEBSITE-STUDIO-HOSTING-ARCHITECTURE.md`.
- No runtime source or infrastructure was changed by this review.
- No D1 migration, bucket, Worker, route, DNS record, certificate, secret, paid resource or Production deployment was created or modified.

**Next sequential task:** WS-MICRO-186 — continue the exact next hosting requirement from the authoritative 271-step checklist.
