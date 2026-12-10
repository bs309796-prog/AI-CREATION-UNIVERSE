# Nexus Esports — extraction workspace

This folder is a non-production extraction workspace on the protected `separate-nexus-from-acu` branch. It contains an exact source snapshot of the Nexus-specific Player Account, Admin Dashboard, Match Manager, Results Manager and their Pages Functions APIs, plus an independent app shell.

The target Cloudflare D1 database `nexus-esports-db` is newly provisioned and empty. The ACU production `main` branch and `acu-main-db` remain untouched.

**Not deployed and not ready for cutover.** The live D1 schema/data still needs a verified non-disruptive backup and import. The player media API also requires its original `PROFILE_MEDIA` R2 binding to be identified and configured for the standalone app. `ADMIN_PASSWORD` must be set as a separate Nexus secret; never reuse the ACU secret blindly. Validate all endpoint paths, session cookies, security headers, assets and flows before production.

Build from this directory with `npm install` and `npm run build`. Cloudflare Pages can later use this directory as its root directory once the independent repository/project configuration is finalized.
