# Website Studio — Tool Guide Discoverability Audit

**Date:** 17 December 2026  
**Micro-step:** WS-MICRO-038 — Verify Tool Guide is discoverable without overwhelming new users.  
**Repository:** `bs309796-prog/AI-CREATION-UNIVERSE`  
**Inspected branch:** `ws-micro-016-defect-origin-crosswalk`  
**Source:** `src/WebsiteStudio.jsx`, blob `fe59eb4e76d8b73be306e915bf2de1604562f383`, lines 4920–4960.

## Findings

1. **Discoverable placement:** The Tool Guide disclosure is directly below the Website Studio introduction and immediately after the “New here? Quick start guide” disclosure. Both appear before the main editing toolbar, so a first-time user encounters help before the dense editing controls.
2. **Clear label:** Its visible summary reads “Tool guide: what each Website Studio control does”, which communicates both the content and purpose.
3. **Progressive disclosure:** The guide uses native `<details>` / `<summary>` with no `open` attribute. It is collapsed by default, keeping the initial workspace uncluttered while remaining one tap away.
4. **Readable density:** The guide presents 12 concise control explanations in a responsive CSS grid using `repeat(auto-fit,minmax(220px,1fr))`. This allows columns to adapt to available width rather than forcing a fixed multi-column layout on narrow screens.
5. **Safety guidance:** A separate `role="note"` safety tip follows the definitions and warns against publishing Owner Keys, API secrets or customer data; it also distinguishes Preview placeholders from production integrations.
6. **Touch affordance:** The summary has a 44px minimum height and a visible pointer cursor. Native disclosure behavior avoids requiring a custom JavaScript interaction.

## Result

**WS-MICRO-038 completed at source-structure level.** The guide is positioned for discovery, clearly named, collapsed by default, responsive in layout, and contains a bounded set of concise explanations rather than a large always-visible help wall.

## Evidence boundary and remaining acceptance

- This was a source/layout audit only. No application source or UI copy was changed.
- No browser screenshot, live Preview interaction, Android device/TalkBack check, or dedicated Tool Guide regression test was executed in this micro-step. Those remain part of later runtime/device/accessibility acceptance; this checkpoint does not claim them.
- No Preview or Production deployment, main merge, D1 operation, Cloudflare setting/secret/DNS change, paid resource, or Nexus resource was touched.
- Strict ₹0 preserved.

**Next micro-step:** WS-MICRO-039 — Verify help text does not create hidden/invalid ARIA references.
