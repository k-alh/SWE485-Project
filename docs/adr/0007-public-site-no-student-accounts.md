# ADR 0007 — Public site: no student accounts, no tracker, no eligibility years

- **Status:** Accepted — supersedes the tracker parts of the charter and FR-4/FR-5
- **Date:** 2026-12-10
- **Requirements:** FR-2, FR-3, FR-10

## Context

Listings now come from a public CO-OP directory and are refreshed daily. The directory does
not state academic years, and asking students to register before they can see public
opportunities adds friction for no benefit. The owner asked for a public site with an admin
login only.

## Decision

- Anyone can browse; the header has no sign-in. Admins sign in from a footer link.
- Registration, student sessions, saved listings and the tracker pipeline are removed, with
  their tables (`TrackerEntry`, `StatusEvent`), `User.academicYear` and
  `Listing.eligibilityYears`.
- Sign-in accepts admin accounts only; any other account gets the generic 401.
- The seed creates only the admin; there are no invented demo listings anywhere. Each
  deploy runs the source import once so a new deployment is not empty.

## Consequences

**Good** — no account wall; fewer tables, routes and rules to maintain; nothing about
students is stored.

**Bad** — students cannot keep a list or track applications inside Talea. If that is wanted
again, a browser-only list (no account) is the lightest option.

**Deploying over an existing database** — `prisma db push` refuses to drop the tracker
tables and columns if they hold data. A database created before this change must be reset
once (or pushed with `--accept-data-loss`) before the next deploy.
