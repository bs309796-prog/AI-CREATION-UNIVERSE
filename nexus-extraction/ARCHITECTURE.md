# Nexus Esports — ACU / Website Studio Architecture Decision

Status: target architecture and acceptance contract. This document does not authorize a production cutover.

## Product hierarchy

- AI Creation Universe (ACU) is the parent creation platform.
- Website Studio is a first-party module inside ACU.
- Nexus Esports Tournaments is a website/application project created and managed through Website Studio.
- Nexus is not an independent product unrelated to ACU, and it is not a module embedded into ACU's runtime.

## Runtime and ownership boundaries

### ACU parent platform
- Keep ACU's existing Pages project, production branch, D1 database, AI binding, and Website Studio source protected.
- ACU owns the project catalog and the user-facing entry point for Website Studio.
- ACU must not read or write Nexus player/admin records directly.

### Website Studio
- Website Studio remains a reusable website creation/editing module.
- A Nexus project entry should have a stable project ID, display name, project type, lifecycle state, preview URL, production URL, and deployment/repository reference.
- The project entry must distinguish a managed application project from an ordinary static website project. The current local-only editor must not pretend it can safely edit Nexus React code, Pages Functions, D1 schema, or KV media as ordinary HTML.
- Website Studio should expose open, preview, publish/update, and status actions only where the matching capability exists and has been verified. Unsupported actions must be disabled or clearly identified.

### Nexus application
- Nexus has its own React/Vite application, Pages Functions API, D1 database, KV namespace, Player authentication, Admin authentication, and deployment.
- Nexus runtime data and credentials stay in Nexus Cloudflare resources. Player/Admin sessions remain namespaced to Nexus.
- Nexus can be opened and managed as a child project from Website Studio while its runtime and data remain isolated from ACU.

## Required project lifecycle
1. Register Nexus as a Website Studio managed-application project with a stable project ID and metadata.
2. Link the project record to the standalone Nexus source repository and Cloudflare Pages project.
3. Keep preview deployment separate from production deployment.
4. Validate public player flows, sign-up/login/logout, tournament registration, team create/join/capacity, matches/results, and all Admin operations.
5. Configure a unique Nexus-only ADMIN_PASSWORD secret and verify Admin login.
6. Reconcile registrations or Admin changes made after the database snapshot.
7. Obtain owner acceptance of the standalone Nexus preview.
8. Only then remove legacy Nexus runtime routes and imports from ACU, preserving rollback until ACU regression checks pass.

## Non-negotiable safeguards
- Never point Nexus at ACU's acu-main-db.
- Never reuse ACU's production Pages project or ACU secrets for Nexus.
- Never delete ACU legacy Nexus code or merge the separation PR before preview acceptance.
- No paid services, plan upgrades, custom domains, or purchases without explicit owner approval. Use existing free resources.
- Passing CI is not proof of browser/API end-to-end acceptance or of a current Pages preview deployment.

## Current verified status
- A separate Nexus Pages project, D1 database, and KV namespace have been provisioned.
- The extraction branch contains the standalone Nexus application and APIs.
- `acu-project.json` now provides a stable, credential-free managed-project manifest for Website Studio discovery, including the parent/module relationship, preview URL, independent Cloudflare resource IDs, and explicitly disabled production/static-editor capabilities.
- Team creation uses a transactional D1 batch for team + captain membership.
- Team join enforces eligibility, one-team-per-tournament, and capacity in a single conditional insert.
- The latest extraction CI run passed dependency installation, tests, and production build.
- A basic Nexus managed-application card and preview link have been added to the Website Studio saved-projects view on this PR branch; the project-catalog UI does not yet read the manifest dynamically or expose live deployment status.
- The latest verified Nexus Pages preview is still an older ad-hoc deployment from commit `fb596ee`; it does not include the current PR head `d824faa`. A fresh preview deployment of the latest branch is required before UI acceptance.
- The separate GitHub repository, unique Nexus Admin secret, current-preview end-to-end testing, and owner acceptance are still pending.

## Acceptance definition
Nexus is correctly separated and integrated only when it appears as a managed child project in Website Studio, can be opened and previewed from that project entry, operates on its own Cloudflare resources, and passes full Player/Admin end-to-end tests without changing ACU production data or behavior.