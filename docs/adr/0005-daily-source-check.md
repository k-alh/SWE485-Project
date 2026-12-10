# ADR 0005 — Daily AI check of configured public sources, published without review

- **Status:** Accepted
- **Date:** 2026-12-10
- **Requirements:** FR-11 (new), FR-7, FR-9

## Context

Pasting each posting by hand does not keep the catalogue current. The admin wants Talea to
check two Saudi opportunity sites daily and publish what is new with no human step.
`RULES.md` previously listed scraping as a non-goal.

## Decision

- A Vercel schedule calls `/api/cron/sources` once a day. Each source is one public page.
- The AI lists only CO-OP and graduate-programme postings; each passes the same checks as
  ADR 0004 (flagged, missing, invalid, closed, duplicate). Clean postings publish at once.
- Only facts are stored, the summary is written by the model, and every listing links back.
- `robots.txt` is honoured, the bot identifies itself, and pages that need a login or
  JavaScript are not worked around.

## Consequences

**Good** — the catalogue updates daily without effort; attribution sends students to the source.

**Bad / accepted** — postings without a stated deadline are skipped; a site redesign can make
the AI find nothing until the page changes back (reported on the admin page); sources whose
listings need JavaScript or a login (ftn.sa today) cannot be used without the site's
cooperation. Republishing another platform's listings depends on that platform's terms;
facts-only storage and linking back keep the footprint small, and asking the source for
permission or a feed remains the better long-term arrangement.
