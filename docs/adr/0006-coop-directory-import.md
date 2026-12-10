# ADR 0006 — Import the CO-OP directory field by field; deadlines become optional

- **Status:** Accepted — extends ADR 0005
- **Date:** 2026-12-10
- **Requirements:** FR-11

## Context

The source chosen for listings is a CO-OP directory (siham.sa/coop): one card per
organisation, each with a detail page holding the city, the application window and the
organisation's official application link. Of 23 entries, 6 had a closing date, 5 were open
with no date, and 12 were closed. Talea required a deadline on every listing.

## Decision

- The directory is parsed structurally (`services/coopDirectory.ts`) instead of by the AI:
  the fields are labelled on the page, so parsing is exact, cheap and needs no key.
- `Listing.deadline` becomes nullable ("open, no deadline") and `registrationClosed` records
  an organisation-closed listing without a date. `listingStatus()` in `@talea/shared` is the
  one rule for open / closing soon / closed.
- Entries are keyed by their detail page (`sourceKey`) and refreshed daily.
- Logos are downloaded and served from `/api/listings/:id/logo`; students see the official
  application link, never the directory.
- Eligibility years are not stated by the directory, so they are stored empty and shown as
  غير محدد rather than guessed.

## Consequences

**Good** — accurate fields, daily refresh of deadlines and open/closed state, works without AI.

**Bad** — the reader depends on the directory's layout; if it changes, the run reports zero
cards and falls back to the AI path. The duplicate key now keeps Arabic letters (it used to
drop every non-Latin character, which made different Arabic listings collide).
