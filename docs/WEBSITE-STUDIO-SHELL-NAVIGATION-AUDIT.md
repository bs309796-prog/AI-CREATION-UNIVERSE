# Website Studio — App Shell Route and Navigation Audit

**Micro-step:** WS-MICRO-021  
**Audit date:** 17 December 2026  
**Inspected branch:** `ws-micro-016-defect-origin-crosswalk`  
**Inspected source:** `src/main.jsx` blob `e3b9383f9bc6fd3e96144e9dd21628561f283bce`; `src/WorkspacePages.jsx` blob `3b45075f457bf78ab8e6f06645779959ed5dde7d`; `tests/app-entry-code-splitting.test.js` blob `8c5e0f59865bd58f1f6007741f95a993077bd241`.

## Current navigation map

The sidebar contains 18 menu entries across WORKSPACE, CREATE, MANAGE and ACCOUNT. The selected page is held in React state (`active`); `renderPage()` chooses the page component.

| Menu entry | Current route/render target | Observed behavior / boundary |
|---|---|---|
| Overview | `DashboardHome` | Main creator landing page. |
| Website Studio | Lazy `WebsiteStudio` | Has a polite loading fallback and Back-to-Overview callback. |
| Game Studio | `GameStudio` | Direct eager component route; its own content indicates development remains in progress. |
| App Studio | `AppStudio` | Direct eager component route; generation action currently prepares a brief, not a connected app-generation workflow. |
| AI Studio | `AIStudio` | Direct eager component route. |
| AI Video Studio / AI Image Studio / AI Voice Studio | `MediaStudio` with selected kind | Shared media-studio route. |
| My Projects | `ProjectsPage` | Direct component route. |
| Earnings Dashboard | `EarningsPage` | Direct component route. |
| Premium Plans | `PremiumPlans` | Direct component route. |
| Templates / Marketplace / Analytics | `WorkspacePages` with selected page | Shared landing-page renderer; its own configuration describes some modules as still in development. |
| AI Assistant | `AssistantPage` | Direct component route. |
| My Account | Lazy `PlatformAccount` | Has a polite loading fallback. |
| Settings | `SettingsPage` | Direct component route. |
| Help & Support | `HelpPage` | Reached by the final fallback branch. |

## Entry points and navigation behavior

- Sidebar buttons set `active` to their menu name and close the mobile navigation.
- The top breadcrumb reflects the current `active` label.
- Dashboard studio cards and quick links navigate through the same state setter.
- A custom `acu-open-studio` window event also changes the active page using `event.detail`.
- Website Studio is the first item in the CREATE group, ahead of Game Studio and App Studio.
- The existing code-splitting test only checks that account UI/auth code is lazy-loaded; it does not validate the complete navigation map or user journey.

## Confirmed gaps / risks

1. **No URL-backed router found in the inspected app shell.** No `pushState`, `replaceState`, `popstate` or `hashchange` handling was found. The active page is React state, so direct links, browser Back/Forward restoration and route persistence across refresh are not established by this implementation.
2. **Active Overview CTA is Website-Studio-first; stale duplicate helper remains.** `main.jsx` renders the imported `DashboardHome` component for Overview. `src/DashboardHome.jsx` routes its primary “Start Creating Free” CTA and “Explore studios” link to Website Studio. A separate legacy `HeroDashboard` function remains defined but is not used by `renderPage()`; its old “Start Creating” CTA still points to AI Studio. Treat that as stale duplicate code, not the active user journey. Remove or consolidate it only after call-site review.
3. **Custom navigation event is not allowlisted.** `acu-open-studio` uses `event.detail` directly as the active label. Invalid event values fall through to `HelpPage` while the breadcrumb can show a label with no matching sidebar item. Validate against known menu destinations before relying on external event producers.
4. **Duplicate unreachable page configuration exists.** `WorkspacePages.jsx` contains `My Projects` and `AI Assistant` configurations, but `main.jsx` routes those names to `ProjectsPage` and `AssistantPage` before the `WorkspacePages` branch. The duplicate configurations are not the active route.
5. **No end-to-end navigation test was found in the inspected test file.** Existing `tests/app-entry-code-splitting.test.js` tests lazy account loading only. No browser-run, mobile drawer, Back/Forward, deep-link, invalid-event or complete sidebar-route acceptance evidence was identified here.

## Required follow-up before final acceptance

- Decide whether Overview “Start Creating” should open Website Studio first or remain a general AI Studio entry; make the choice consistent with the Website-Studio-first roadmap.
- Add an allowlisted navigation helper and regression tests for every menu item and custom-event destination.
- Decide whether URL-backed routes/deep links are required; if yes, implement and test refresh and browser Back/Forward behavior without breaking existing studio entry events.
- Remove or consolidate unreachable duplicate `WorkspacePages` configurations only after checking all call sites.
- Perform final authenticated Preview browser and Android mobile-drawer acceptance on the frozen integrated candidate; capture exact SHA, browser/OS, screenshots and defects.

## Completion boundary

This micro-step is a source/navigation audit and traceable gap list, not a claim that all navigation defects are fixed. No application source, tests, Preview, Production, D1, secrets, Cloudflare settings, DNS, paid resources or Nexus resources were changed. Existing feature-task statuses remain unchanged.
