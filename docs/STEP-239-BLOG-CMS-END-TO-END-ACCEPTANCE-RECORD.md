# WS-MICRO-239 — Blog CMS end-to-end acceptance using isolated data

**Date:** 2027-01-02  
**Repository:** `bs309796-prog/AI-CREATION-UNIVERSE`  
**Feature branch:** `ws-micro-140-account-session-recovery`  
**Status:** PARTIAL — broad API lifecycle and UI/helper regression coverage exists, but no current isolated deployed D1 end-to-end run or full browser-driven CMS-to-public-article workflow was evidenced.  
**Production:** untouched. PR #32 remains Draft and Unmerged.

## Evidence inspected

- `functions/api/website-blog.js`
  - Owner-authenticated Blog CMS actions include listing posts, creating/updating/deleting posts, and creating/listing/updating/deleting categories.
  - Public GET only returns published articles, supports category/search/cursor pagination, and resolves a published article by slug.
  - API rejects requests when Preview is not explicitly configured with an isolated database binding.
- `tests/website-blog.test.js`
  - Uses an in-memory fake D1-style database and exercises Owner Key rejection, category/post creation, publish, public draft suppression, bounded search and cursor pagination, malformed cursors, tenant-scoped category changes, category archive filtering, Preview shared-DB isolation guard, full article lifecycle (create/edit/publish/archive/republish/delete), tag normalization, slug collision handling, cover-image validation and SEO metadata.
  - This is substantial API regression coverage, but the fake database is not a live isolated D1 binding.
- `src/studio/blog-post-validation.js` and `tests/website-blog-post-validation.test.js`
  - Cover title/slug/status/HTTPS cover image validation, metadata normalization, tag deduplication and tag-count limits.
- `src/studio/blog-admin.js` and `tests/website-blog-admin-filter.test.js`
  - Cover search across title, excerpt, author, slug and tags, status filtering and malformed input handling.
- `tests/website-blog-rendering.test.js`
  - Covers safe Markdown DOM rendering, hostile input handling, HTTPS-only images, safe external links, public article/category navigation and metadata, plus CMS preview behavior.
- `src/WebsiteStudio.jsx`
  - Integrates Blog CMS state, post editing/deletion and API calls; public rendering and article/category route behavior are present.
- `docs/STEP-235-MOBILE-BLOG-STORE-ACCEPTANCE-RECORD.md`
  - Previously documented that dedicated mobile Blog/Store browser workflows and real-device evidence were not available.

## Acceptance matrix

| Area | Evidence | Result |
|---|---|---|
| Owner authentication and tenant isolation | Fake-DB API tests | Logic covered; not live D1 |
| Category create/list/rename/delete | Fake-DB API lifecycle tests | Logic covered |
| Article create/edit/publish/archive/republish/delete | Fake-DB API lifecycle test | Logic covered |
| Draft suppression from public API | API test | Covered |
| Public article detail, category filtering, search and pagination | API and rendering tests | Covered in test fixtures |
| Slug collision, tags, cover image and SEO validation | API/helper tests | Covered |
| Hostile Markdown and unsafe links/images | Renderer tests | Covered |
| Full browser CMS save → public article verification | No complete browser run evidenced | Not verified |
| Live isolated Preview D1 lifecycle | No isolated deployed test run evidenced | Not verified |
| Android/mobile Blog CMS workflow | No dedicated real-device workflow evidence | Not verified |

## Required follow-up to close this step

1. Configure an explicitly isolated, disposable test database binding on a safe test target; do not use shared or Production D1.
2. Run a browser-driven workflow with synthetic data: create category, create draft, edit content and metadata, save, publish, verify public listing/detail/category archive, archive and republish, then delete.
3. Verify a second synthetic project cannot read or mutate the first project's categories or posts.
4. Capture test output and exact CI run/commit. If no isolated target is authorized or available, retain this step as PARTIAL rather than using live customer or production data.
5. Add dedicated mobile viewport/Android coverage separately; do not equate unit tests or responsive canvas checks with real-device acceptance.

## Safety boundary

No Production or Preview deployment, live D1 mutation, customer data access, migration, secret access, main-branch update, PR merge, paid resource, unrelated repository or Nexus eSports change was performed. This record is based on repository source and existing test definitions only.

**Next sequential task:** WS-MICRO-240 — Run Store/COD end-to-end acceptance using isolated data.
