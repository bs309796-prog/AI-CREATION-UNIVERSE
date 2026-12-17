# Website Studio — Quick Start Instructions / Current Controls Audit

**Micro-step:** WS-MICRO-037  
**Date:** 17 December 2026  
**Repository:** `bs309796-prog/AI-CREATION-UNIVERSE`  
**Working branch:** `ws-micro-016-defect-origin-crosswalk`  
**Scope:** Quick Start copy checked against current editor controls and source only. No application source or production configuration changed.

## Outcome

**WS-MICRO-037 audit deliverable: complete.** The five Quick Start instructions map to controls currently present in `src/WebsiteStudio.jsx`. The copy is broadly accurate; no blocking mismatch was found.

## Step-by-step cross-check

1. **Describe your website:** Quick Start points to AI Generator and asks for goal/topic, audience and style. The generator section and its full-website generation action exist. Accurate.
2. **Build your pages:** Pages Manager provides Add Page, rename, duplicate, delete, drag reorder and labelled move up/down controls. Section Manager provides section insertion, selection, and reorder controls; Layers & Structure exposes nested page/section selection and movement. Accurate.
3. **Check every screen:** Preview provides Visual Editor / Rendered Website and desktop/tablet/mobile controls. The toolbar exposes Pre-publish Quality Check. The guidance to inspect links, images, forms and accessibility and then test on real devices is appropriate. Important caveat already stated by the page: Rendered preview disables form submissions, custom JavaScript and live API/auth integrations; preview is not a substitute for published-device testing.
4. **Save a backup:** Save Local, Save to Cloud and Export Private JSON controls exist. The tool guide confirms Private JSON includes the Owner Key and must not be shared. Accurate and security-conscious.
5. **Publish when ready:** Export Website ZIP and Publish / Update Website controls exist. Shared Release History is conditionally exposed for shared hosting. The instruction to review domain/contact inbox/publishing settings before publishing is prudent. Publishing remains a separate deliberate action.

## Small clarity improvements for a future UI-copy pass

- The guide says “Save a backup” and groups local/cloud saves with Private JSON export. Consider distinguishing a working save (Save Local / Save to Cloud) from a portable sensitive backup (Export Private JSON).
- Make explicit that Cloud save enables the cloud-backed CMS/store/inbox workflows and that these panels may need refresh after the project has been saved.
- Keep the existing Private JSON Owner Key warning prominent; never recommend sending that file to support or sharing it publicly.
- Keep the existing preview limitation and real-device testing note; do not imply preview proves live form/auth/API behavior.

## Completion boundary

This is a copy-to-control source audit. Existing Quick Start text was inspected, not edited; no UI runtime, Android device or end-to-end publish test was performed. No app source, production branch, deployment, D1, Cloudflare setting/secret/DNS, paid resource or Nexus resource was changed.

**Next micro-step:** WS-MICRO-038 — verify Tool Guide discoverability and information density against the live Studio layout.