# ADR 0004 — Publish clean AI extractions automatically; hold everything else

- **Status:** Accepted — supersedes ADR 0003
- **Date:** 2026-12-10
- **Requirements:** FR-9, FR-7, R2, R3

## Context

ADR 0003 made every AI extraction a draft that an admin approves. In use, most pastes
were clean and the review step was a click-through, so the admin feature saved typing
but not work. The goal now is an admin flow that is automated by default.

## Decision

The extraction route publishes the listing itself when **none** of these hold reasons apply,
and otherwise returns the draft with its reasons for a person to finish:

| Reason | Trigger |
| --- | --- |
| `flagged` | the regex detector or the model reported an instruction-like line that is really in the text |
| `missing` | any field had no evidence in the text (nothing is back-filled) |
| `invalid` | the fields fail `listingInputSchema` |
| `closed` | the deadline has already passed |
| `duplicate` | the dedupe key already exists (same check as manual entry) |
| `ai_unavailable` | the AI call failed and the offline extractor filled in |
| `manual` | the admin switched auto-publish off for this paste |

## Consequences

**Good** — a normal posting goes live in one step; the risky cases from ADR 0003 (injection,
invented values, duplicates) still stop at a person; the write path and dedupe key are shared
with manual entry.

**Bad** — a model that extracts a wrong but well-formed value (e.g. the wrong city) is no
longer caught before students see it. Mitigation: the admin sees every result and its
provider immediately, and *Manage listings* can edit or archive in one click.
