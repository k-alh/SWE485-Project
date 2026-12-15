# ADR 0010 — The admin resolves duplicates across sources; logos are editable

- **Status:** Accepted — extends ADRs 0005, 0006 and 0009
- **Date:** 2026-12-16
- **Requirements:** FR-14, FR-15

## Context

Each source keys its listings by its own page, so one source never adds the same listing
twice, and an apply link already in Talea blocks a new import of it. But the same programme
arrives from siham.sa and careers-ksa.com under different titles ("النهدي" and "شركة النهدي
الطبية"), often with no apply link to compare, and both are published. Most imported
listings also have no logo, and an admin could not add or remove one.

## Decision

- Likely duplicates are suggested, never merged automatically. `findDuplicatePairs` in
  `packages/shared` pairs published listings of the same type on two checks only (revised
  2026-12-16, when titles and deadlines proved too noisy across three sources): the apply
  links match (tracking parameters ignored), or the organisation names resemble each other
  (Arabic spelling variants folded, generic words ignored, a bracketed name counted as an
  alias, or the same own careers site). Names sharing only a sector word, or of different
  kinds (a company and an authority), are not paired.
- The admin decides on *Manage listings*: keep one, and the other is archived with
  `duplicateOf` set and hands over a logo, apply link or deadline the kept one lacks; or mark
  the pair as different (`notDuplicateOf`), and it is not suggested again.
- Both decisions and logo changes go through `PATCH /api/admin/listings/:id`, so the endpoint
  count stays at 14 and the table count at 4 (two columns on `Listing`).
- Logos are uploaded as PNG, JPEG or WebP of at most 300 KB, checked by their first bytes;
  the browser shrinks them to 256 px first. SVG is refused, as it can carry script. A removed
  logo is stored as the marker `removed`, which the daily check treats as "has a logo".

## Consequences

- The daily check never re-publishes an archived listing, so a resolved copy stays out of
  the catalogue, and restoring it by hand clears `duplicateOf`.
- Suggestions can miss a pair spelled in two languages with no shared link; the admin can
  still archive one by hand.
- Comparing every pair is quadratic, which is nothing at a catalogue of hundreds.
