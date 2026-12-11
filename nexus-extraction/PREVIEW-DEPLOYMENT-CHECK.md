# Nexus preview deployment checkpoint

This file intentionally lives inside the Pages project's configured `nexus-extraction/**` path filter so a commit to the protected extraction branch triggers a fresh preview build.

- Target Pages project: `nexus-esports`
- Target branch: `separate-nexus-from-acu`
- Expected root directory: `/nexus-extraction`
- Expected output directory: `dist`
- Production deployments: disabled
- This checkpoint does not authorize production publishing or a database cutover.

## Latest preview gate

The Website Studio managed-application card and its regression test are now included in branch head `69650464ec97ac46c645d9649d48a62e0c0bc77a`. Those ACU-root changes pass CI, but they do not match the Pages project's `nexus-extraction/**` path filter by themselves.

This documentation-only update is inside the configured path filter and is intended to request a fresh preview build. After the deployment, verify its commit hash matches the resulting latest branch head and confirm the Pages build and deploy stages both succeed before accepting the preview.

This checkpoint does not enable production deployments, configure secrets, or authorize a database cutover.
