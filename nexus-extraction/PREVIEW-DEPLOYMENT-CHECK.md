# Nexus preview deployment checkpoint

This file intentionally lives inside the Pages project's configured `nexus-extraction/**` path filter so a commit to the protected extraction branch triggers a fresh preview build.

- Target Pages project: `nexus-esports`
- Target branch: `separate-nexus-from-acu`
- Expected root directory: `/nexus-extraction`
- Expected output directory: `dist`
- Production deployments: disabled
- This checkpoint does not authorize production publishing or a database cutover.

After the deployment, verify its commit hash matches the latest branch head and confirm the Pages build and deploy stages both succeed before accepting the preview.
