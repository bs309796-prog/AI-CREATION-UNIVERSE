# WS-MICRO-156 — Full-code HTML/CSS/JavaScript parse and runtime acceptance

Date: 2026-12-26
Status: COMPLETE — deterministic generated-source fixture + real Chromium runtime
Environment: branch Preview CI; Gemini provider is mocked because Step 155 Preview key gate remains blocked

## Browser acceptance added

Added `scripts/full-code-output.browser.mjs` and wired it into `.github/workflows/website-studio-validation.yml` after Chromium installation.

The test obtains a `fullCode` response from the real `/api/generate` handler with a deterministic mocked Gemini adapter, then runs the returned HTML, CSS and JavaScript in a fresh headless Chromium page.

- [x] API returns bounded `html`, `css`, `js`, and React source fields for `fullCode` mode.
- [x] Browser parses and renders the returned HTML; expected heading and button are discoverable by accessible role/name.
- [x] Browser parses and applies the returned CSS; computed text color matches the expected style.
- [x] Browser executes the returned JavaScript; clicking the generated button updates the page text and `data-executed` state.
- [x] Chromium reports no JavaScript page errors during this flow.
- [x] Test restores the global fetch mock and closes Chromium in a `finally` block.

## CI validation

GitHub Actions run: **51986353326**  
Commit: `66587751b76d17495a3a236d4bff8dc8a2c96f27`

- [x] **987/987 regression tests passed; 0 failed.**
- [x] Vite production build passed.
- [x] Existing rendered Website Studio keyboard/focus-order checks passed.
- [x] New generated HTML/CSS/JavaScript Chromium runtime acceptance passed.
- [x] Cloudflare Preview smoke test passed, including app shell, built bundle and isolated Preview D1 health.
- [x] Workflow concluded SUCCESS.

## Scope qualification

This verifies that the fullCode API response shape and a representative generated HTML/CSS/JavaScript fixture parse and execute in Chromium. It does **not** claim that live Gemini output was generated in Preview: Step 155 remains blocked because the Preview-only `GEMINI_API_KEY` is absent. No real Gemini request or provider charge occurred.

**WS-MICRO-156: COMPLETE** for the full-code response's HTML/CSS/JavaScript browser parse and runtime path. Live-provider acceptance remains separately gated by Step 155.

No Production environment, Production secrets, main branch, paid services, or unrelated projects were changed. PR #32 remains open, draft and unmerged.
