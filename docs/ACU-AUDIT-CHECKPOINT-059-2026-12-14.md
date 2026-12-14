# ACU Audit Checkpoint 059 — Cloudflare Pages Worker architecture discovery
Date: 2026-12-14

## Read-only Pages Worker architecture discovery
- Inspected generated Pages production Worker `pages-worker--24888816-production`: deployment id 1faaf738-d87d-4548-b041-6a3d411e3a82, created 2026-12-11, one version at 100%.
- Inspected generated Pages preview Worker `pages-worker--24888816-preview`: deployment id 5ef3b2ae-b7f4-46b4-855d-79f69f6b5593, created 2026-12-14, one version at 100%.
- Both architecture reads confirm Worker settings, logs/traces configuration, deployment, routes and custom-domain inventory categories were queried. Deployed binding/resource-binding discovery is partial due read failures; schedule discovery failed; preview enumeration, D1/KV/DO names, incoming service/queue/tail discovery is partial/unproven. Do not claim full Worker wiring is verified from this diagram.
- This is generated Cloudflare Pages Worker infrastructure, not evidence of a separately deployed custom Website Studio shared-hosting Worker. R2 remains disabled at account level (Checkpoint 055).

## Safety
- Read-only architecture queries only. No Worker deploy, binding, route, schedule, D1, Access, R2, secret or Pages configuration change. ₹0.
- Full audit remains INCOMPLETE; continue from Checkpoint 059.