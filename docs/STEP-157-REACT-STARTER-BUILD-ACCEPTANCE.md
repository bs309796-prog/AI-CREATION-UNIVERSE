# WS-MICRO-157 — Supported React starter build acceptance

Date: 2026-12-26
Status: COMPLETE — deterministic generated React fixture bundled successfully
Environment: branch Preview CI; Gemini adapter mocked because Step 155 live-provider gate remains blocked

## React starter build

Added a regression in `tests/generate.test.js` that obtains React source from the real `/api/generate` `fullCode` handler with a deterministic mocked Gemini response.

The fixture is a supported React starter component that imports React and `useState`, renders a heading and a counter button, and uses JSX.

- [x] FullCode handler returns the React starter source unchanged in `customCode.react`.
- [x] Esbuild bundles the generated JSX with `bundle: true`, browser platform, ESM format, ES2022 target, and automatic JSX runtime.
- [x] React and `react/jsx-runtime` are resolved into the browser bundle rather than left as external imports.
- [x] Bundle contains the expected starter heading and counter text.
- [x] Bundle contains no uncompiled JSX markup.
- [x] Build completes with zero esbuild errors and produces one output bundle.

## CI validation

GitHub Actions run: **51986895037**  
Commit: `623a774f9c833cb0f52a27327f76c0acb2027272`

- [x] **988/988 regression tests passed; 0 failed.**
- [x] Vite production build passed.
- [x] Rendered Website Studio keyboard/focus checks passed.
- [x] Generated HTML/CSS/JavaScript Chromium runtime acceptance passed.
- [x] Cloudflare Preview smoke test passed, including app shell, built bundle and isolated Preview D1 health.
- [x] Workflow concluded SUCCESS.

## Scope qualification

This proves that the supported React starter fixture returned through the fullCode handler can be bundled with the installed React runtime. It does **not** claim that live Gemini generated the fixture in Preview; Step 155 remains blocked because the Preview-only `GEMINI_API_KEY` is absent.

**WS-MICRO-157: COMPLETE** for React starter bundling. Live-provider acceptance remains separately gated by Step 155.

No Production environment, Production secrets, main branch, paid services, or unrelated projects were changed. PR #32 remains open, draft and unmerged.
