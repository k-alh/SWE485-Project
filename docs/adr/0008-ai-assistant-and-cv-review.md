# ADR 0008 — An opportunity assistant and a one-time CV review

- **Status:** Accepted — narrows two non-goals in RULES.md §2
- **Date:** 2026-12-12
- **Requirements:** FR-12, FR-13

## Context

Students arrive not knowing which organisations suit their major, and the catalogue only
answers that if they already know what to search for. Students who find a listing also ask
how to make their CV fit it. RULES.md listed "a recommendation or ranking algorithm" and
"CV or document uploads" as non-goals. The owner asked for both features after reviewing
designs, accepting the scope change.

## Decision

- **Assistant (FR-12).** A chat panel on the home page. Each request sends the visitor's
  last messages and the published catalogue (active listings only) to the configured
  OpenAI-compatible model. The model may only suggest listings from that catalogue, by id;
  any id it invents is dropped. It replies in Arabic, never promises eligibility or
  acceptance, and treats the visitor's text as data. The conversation lives in the browser
  only and is gone on reload.
- **CV review (FR-13).** On a listing page a visitor uploads a PDF or Word file (3 MB at
  most). The API reads its text in memory, sends it with that listing's published fields
  to the model, and returns a fit level (1–4, shown in words), strengths, gaps, up to four
  tips and an optional rewrite of one line. A rewrite is kept only if its "before" text is
  really in the CV. The file and its text are never written to the database, a file or the
  logs.
- **Offline path.** With no AI key, or when the AI call fails, both features fall back to
  deterministic keyword rules so tests and CI never need a key or a network call, and the
  reply says which provider produced it.
- **Abuse limits.** Both endpoints are public, so each is rate-limited per IP address and
  bounded in input size.

## Consequences

**Good** — students get from a major to concrete, open opportunities in one question, and
get advice tied to the posting they are reading; no account is needed and nothing about
them is kept.

**Bad** — every chat message and review is a paid model call; the in-memory rate limit is
per server instance, so it slows abuse rather than stopping it. Model advice can be wrong,
which the interface says next to every answer. The CV text does pass through the AI
gateway, so the gateway's own retention policy applies to it.
