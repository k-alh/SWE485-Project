# Traceability

Every requirement points at the code that implements it and the test that proves it.
A requirement without a test row is unfinished work, not a finished requirement.

Test names are the `it(...)` titles, so `npm test` output maps straight back here.

## Functional requirements

| Req | Implementation | Test |
| --- | --- | --- |
| FR-1 Browse catalogue | `apps/api/src/routes/listings.ts:10` (query parsing, filters), `packages/shared/src/schemas.ts` `listingQuerySchema`, `apps/web/src/pages/CataloguePage.tsx`, `apps/web/src/pages/AboutPage.tsx`, footer in `apps/web/src/components/Layout.tsx` | API: *filters by type and hides archived listings from the public*; e2e: *the footer opens the about page and a contact email*; web unit: `src/lib/hub.test.ts` (*keeps every tile and its label inside the stage*, *gives every feature a distinct colour and a link inside Talea*), `src/lib/dots.test.ts` (*pushes a dot away from a nearby pointer*, *springs a displaced dot back home and comes to rest*, *a click kicks nearby dots outward*) |
| FR-2 Listing detail | `apps/api/src/routes/listings.ts` (listing, logo), `apps/web/src/pages/ListingPage.tsx` | API: *lets anyone browse listings without signing in*, *serves the stored logo*; e2e: *anyone can browse listings and open one without an account* |
| FR-3 Admin accounts and sessions | `apps/api/src/routes/auth.ts`, `apps/api/src/auth.ts`, `apps/web/src/pages/LoginPage.tsx` | API: *has no public registration*, *refuses sign-in for any account that is not an admin*, *rejects a wrong password with the same generic message*, *returns the signed-in admin and clears on logout*; e2e: *the admin signs in from the footer link* |
| FR-6 Deadline status computed | `packages/shared/src/domain.ts:106` `deadlineStatus`, `:94` `daysUntil`; deadline serialised as a day in `apps/api/src/services/listings.ts:23` | Domain: *is open when the deadline is well ahead*, *is closing soon inside the seven day window*, *is closed the day after the deadline*, *counts whole days regardless of clock time*, *throws on an unparseable date*. API: *stores only the deadline so status is computed at read time* |
| FR-7 Publish, duplicates blocked | `apps/api/src/routes/admin.ts:56`, `packages/shared/src/domain.ts:134` `buildDedupeKey`, unique `dedupeKey` column | Domain: *ignores case, punctuation and spacing*, *ignores the time of day of the deadline*. API: *lets an admin publish a listing*, *blocks a duplicate listing with the existing id* |
| FR-8 Edit and archive | `apps/api/src/routes/admin.ts:92`; archived rows filtered unless `includeArchived` | API: *filters by type and hides archived listings from the public* |
| FR-9 AI extraction, auto-publish or hold | `apps/api/src/services/extractor.ts` (OpenAI-compatible + offline providers), `apps/api/src/routes/admin.ts` (`holdReasonsFor`), `apps/web/src/pages/AdminPage.tsx` | API: *extracts structured fields from pasted text*, *treats instruction-like text as data and flags it*, *reports fields it could not find instead of inventing them*, *publishes a clean extraction straight to the catalogue*, *holds a repeat paste as a duplicate*, *holds an extraction for review when auto-publish is turned off*, *never auto-publishes a posting whose deadline has passed*, *reads Arabic labels and Arabic city names*; provider: `test/ai-provider.test.ts` |
| FR-10 Admin routes enforced server-side | `apps/api/src/auth.ts` `requireAdmin` | API: *refuses admin writes without an admin session*, *is not available without an admin session*, *is admin-only for manual runs* |
| FR-11 Daily source check | `apps/api/src/services/sources.ts`, `apps/api/src/services/feeds.ts` (3atabah.com, ftn.sa), `apps/api/src/routes/sources.ts`, `vercel.json` (`schedules`), `apps/web/src/components/SourcesPanel.tsx` | API: `test/sources.test.ts` (cron auth, publish, skips, idempotent rerun, injection, robots.txt, off-site links, admin-only), `test/coop-directory.test.ts` (Arabic dates, cards, apply link, open-ended and closed entries, logo route, refresh), `test/social-sources.test.ts` (JobPosting boards, retired sources), `test/feeds.test.ts` (3atabah.com and ftn.sa imports) |
| FR-14 Listing logos | `apps/api/src/routes/admin.ts` (`logo` in the PATCH), `apps/api/src/services/listings.ts` (`decodeLogo`, `REMOVED_LOGO`), `apps/web/src/components/LogoEditor.tsx`, `apps/web/src/lib/logo.ts`, `apps/web/src/components/ListingLogo.tsx` | API: `test/admin-listings.test.ts` (*stores an uploaded logo and serves it to everyone*, *refuses a logo whose bytes are not the image type it claims*, *removes a logo for good, so the daily check does not bring the source logo back*, *refuses logo changes without an admin session*) |
| FR-15 Duplicates across sources | `packages/shared/src/duplicates.ts` (`findDuplicatePairs`), `apps/api/src/routes/admin.ts` (`mergeInto`, `notDuplicateOf`), `apps/web/src/components/DuplicatesPanel.tsx` | Unit: `packages/shared/src/duplicates.test.ts` (*treats spelling variants and generic words as the same organisation*, *keeps different organisations apart, however generic their names*, *pairs the same organisation from two sources, whatever the titles say*, *pairs listings that share an apply link once tracking is ignored*, *never pairs a co-op with a graduate programme*, …); API: *archives the copy and gives the kept listing what it lacked*, *remembers a pair marked as different, once*, *shows the admin where each listing came from, and nothing of it to the public* |
| FR-12 Opportunity assistant | `apps/api/src/services/assistant.ts` (`suggestListings`, `offlineSuggest`, `normaliseAssistantOutput`), `apps/api/src/routes/assistant.ts`, `apps/web/src/components/AssistantPanel.tsx` | Unit: `test/assistant.test.ts` (*suggests a finance listing for a finance student*, *ranks a closed listing after an open one*, *drops listing ids the model invented*, *sends only active listings as the catalogue*, *falls back to keyword matching when the gateway fails*); API: *suggests only published listings, without an account*, *rejects a conversation that does not end with the visitor* |
| FR-13 CV review | `apps/api/src/services/assistant.ts` (`extractCvText`, `reviewCv`, `normaliseReviewOutput`, `offlineReview`), `apps/api/src/routes/assistant.ts`, `apps/web/src/components/CvReview.tsx` | Unit: *keeps a rewrite only when its line is really in the CV*, *reads the text of a PDF in memory*, *rejects a PDF with almost no text*, *rejects a file whose bytes do not match its declared type*, *lets a caller through up to the limit, then answers 429*; API: *refuses a CV that is not a PDF or Word file*, *does not review a CV for an archived listing*, *answers 422 for a file it cannot read and stores nothing* |

## Non-functional requirements

| Req | Implementation | Evidence |
| --- | --- | --- |
| NFR-1 Credential handling | `apps/api/src/auth.ts` (bcrypt cost 10, signed httpOnly cookie, 7-day session row), `toPublicUser` strips the hash | API: *registers a student and returns a session cookie*, *returns the signed-in user and clears on logout* |
| NFR-2 One source of truth | `packages/shared` imported by `apps/api` and `apps/web`; no rule re-implemented in a route or a component | `packages/shared/src/domain.test.ts` (18 tests) |
| NFR-3 Automated coverage | `packages/shared/src/domain.test.ts`, `apps/api/test/api.test.ts` | `npm test` → 37 tests across 2 files |
| NFR-4 No secrets | `.gitignore` excludes `.env`; `.env.example` placeholders only; gitleaks job in `.github/workflows/ci.yml` | CI job `secret-scan` |
| NFR-5 Accessible by default | labels on every input, `<h2>` per pipeline column, text plus colour for status, visible `:focus-visible` outline in `apps/web/src/styles.css` | Manual keyboard pass; see `REVIEW.md` |
| NFR-6 Fast enough | 250 ms search debounce in `CataloguePage.tsx`; Vite production build | `npm run build` output, 253 kB web bundle |

## Requirements without automated coverage

These are verified by hand and recorded in `REVIEW.md`. They are not silently dropped.

| Req | Why no test | How it was checked |
| --- | --- | --- |
| NFR-5 accessibility | No axe integration in this project | Keyboard pass over catalogue, detail and admin forms |
