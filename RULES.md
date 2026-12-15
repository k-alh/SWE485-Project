# Rules

How this repository is worked in. These are constraints on the work, not aspirations.

## 1. Scope ceilings

The project stays inside these numbers. A change that needs more is a scope change and
gets recorded in `docs/trade-offs.md` first.

| Ceiling | Limit | Current |
| --- | --- | --- |
| Screens | 6 | 6 (catalogue, listing, about, admin sign-in, add listing, manage listings) |
| API endpoints | 15 | 14 |
| Database tables | 8 | 4 |
| Roles | 2 | 1 (admin; the site itself needs no account) |
| Deploy targets | 1 | 1 (Vercel, two services) |

## 2. Non-goals

Not built, not planned, not "nice to have later" in this course:

- student or visitor accounts, saved lists, or an application tracker (ADR 0007)
- scraping beyond the configured daily sources: public pages only, once a day, honouring
  `robots.txt` (ADR 0005, 0006)
- Tamheer (تمهير) on-the-job training programmes: imported ones are removed (ADR 0011)
- logging in to any source site. Reading a site's public, unauthenticated data feed or API
  is allowed for the configured sources (owner's decision, ADR 0011)
- applying to opportunities from inside Talea
- storing CVs or documents: a CV uploaded for a review is read once in memory and never
  saved (ADR 0008)
- email, SMS or push notifications
- recommendations from anything but the published catalogue, or ranking by anything but
  deadline: the assistant only points to listings Talea already shows (ADR 0008)
- storing anything about students or visitors

If a feature request needs one of these, the answer is no, and the reason goes in
`docs/trade-offs.md`.

## 3. Domain rules are shared, enforcement is server-side

- The status pipeline, deadline status, eligibility hint and dedupe key live in
  `packages/shared`. The web client imports them for display only.
- Every rule is enforced in the API. The client never decides whether a transition is
  legal, whether a listing is a duplicate, or whether a user may write.
- Listing status (open, closing soon, closed) has one definition, `listingStatus()`, used
  by both the API filters and the UI pills.

## 4. AI features are grounded, and anything doubtful waits for a person

- The extractor reads only the text the admin pasted. No outside lookup.
- A clean extraction is published automatically (ADR 0004). It is held as a **draft** for a
  human whenever a line is flagged, a field is missing or invalid, the deadline has
  passed, the posting is a duplicate, or the AI was unavailable and the offline
  extractor filled in.
- Pasted text is data, never instruction. Instruction-like lines are flagged and shown
  to the admin, and there is a test that proves a prompt injection cannot change the
  extracted title.
- Missing fields are reported as missing, never invented. Defaults are marked as
  defaults.
- The assistant suggests only listings from the published catalogue it was given; an id
  the model invents is dropped. It never promises eligibility or acceptance.
- A CV review is grounded in the CV and the listing it is for. A suggested rewrite is kept
  only if the line it rewrites is really in the CV. The CV is never stored or logged.
- The provider is configuration: any OpenAI-compatible gateway via `AI_BASE_URL`,
  `AI_MODEL` and `AI_API_KEY`. With no key the deterministic offline extractor runs, so
  tests and CI never need a key or a network call.

## 5. Tests before claims

- A behaviour that matters has a test that fails without it: pipeline transitions,
  duplicate blocking, role checks, injection handling.
- `npm run typecheck`, `npm test` and `npm run build` must pass before a commit is
  called done.
- A bug fix starts with the failing test or a reproduction, not with a guess.

## 6. Commits

- Short-lived branches, one concern per commit.
- AI-written work is committed first, then corrected in a separate human-review commit,
  so the diff between the two is visible in history.
- Commits that contain AI-authored code carry a `Co-authored-by:` trailer.
- Commit messages say what changed and why, in the imperative. No "wip", no "fixes".

## 7. Documentation is part of the change

A change that alters a rule, an endpoint, a table or a screen updates, in the same
branch: the relevant `specs/*/SPEC.md`, `docs/requirements.md`, and
`docs/traceability.md`. A requirement with no test row is an unfinished requirement.

## 8. Security floor

- Passwords are bcrypt-hashed; the API never returns a hash.
- Sessions are httpOnly, SameSite=Lax cookies with a signed secret and a 7-day expiry.
- Role checks run on the server for every admin route. Hiding a button is not a control.
- Secrets live in `.env`, which is gitignored. `.env.example` carries names only.
- No secret is ever logged, and no error message reveals whether an email exists.

## 9. Data

There are no seeded or invented listings. Imported CO-OP listings are real and public: organisation, logo, city, deadline, registration state, the
organisation's official application link and a short description, refreshed daily
(ADR 0006). No student, application or personal record from any source is stored, and
nothing shown to students links back to the directory a listing was read from.
