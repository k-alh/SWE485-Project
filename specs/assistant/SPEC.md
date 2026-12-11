# SPEC — Opportunity assistant and CV review

**Requirements:** FR-12, FR-13 · **Screens:** chat panel on `/`, review card on `/listings/:id`
(no new screens) · **ADR:** 0008 · **Status:** implemented

## Purpose

A student who does not know where to start asks in plain words ("I study finance, what
fits me?") and gets published opportunities with a reason each. A student reading one
listing uploads a CV and learns what to change to be a stronger candidate for it.

## Flow

```
Home page  ──▶ chat panel (history kept in the browser only)
  POST /api/assistant/chat {messages[≤12]}
    active listings ─▶ compact catalogue (≤80, open first)
    AI configured? ─ no ─▶ keyword match over the catalogue        provider "offline"
                   └ yes ─▶ model → {reply, picks[{id, why}], followUps}
                              ids not in the catalogue dropped       provider "ai:<model>"
                              call failed ─▶ keyword match           provider "offline (ai fallback)"

Listing page ──▶ CV card: choose PDF/.docx (≤3 MB) ─▶ base64
  POST /api/listings/:id/cv-review {fileName, mimeType, data}
    listing active? ── no ─▶ 404
    bytes match type? text ≥150 chars? ── no ─▶ 422 CV_UNREADABLE | CV_NO_TEXT
    AI configured? ─ no ─▶ rule-based review                        provider "offline"
                   └ yes ─▶ model → {fit 1–4, summary, strengths, gaps, tips, rewrite}
                              rewrite kept only if its "before" is in the CV
    nothing written to the database, a file or the logs
```

## Endpoints

| Method | Path | Who | Limits |
| --- | --- | --- | --- |
| POST | `/api/assistant/chat` | anyone | 20 requests / 10 min per IP; 12 messages of ≤1000 characters |
| POST | `/api/listings/:id/cv-review` | anyone | 5 requests / 10 min per IP; PDF or .docx, ≤3 MB |

## Rules

| Rule | Detail | Requirement |
| --- | --- | --- |
| Grounded suggestions | Only active listings are sent; a pick whose id is not among them is dropped; at most 4 picks | FR-12 |
| Open before closed | The catalogue is ordered open → no deadline → closed, and the keyword fallback never ranks a closed listing above an open one | FR-12 |
| No promises | Prompts forbid promising eligibility or acceptance; the interface says answers can be wrong | FR-12, FR-13 |
| Visitor text is data | Messages and CVs are fenced in the prompt and the prompt tells the model to ignore instructions inside them | FR-12, FR-13 |
| Grounded rewrite | A suggested rewrite is returned only if its "before" text appears in the CV | FR-13 |
| Fit in words | The fit level is 1–4 and shown as words, never as a percentage | FR-13 |
| Nothing stored | No table, file or log line holds a message or a CV; the browser keeps the chat until reload | ADR 0008 |
| Works without a key | Both endpoints answer with deterministic rules when no AI is configured or the call fails | NFR-3 |

## Tests

`apps/api/test/assistant.test.ts` (no database): offline suggestions by major, open before
closed, honest empty answer, invented ids dropped, archived listings never sent, visitor
text fenced, gateway failure falls back, rewrite kept only when grounded, fit clamped,
offline review gaps, PDF text extraction, scanned-image rejection, type/bytes mismatch,
rate limit. `apps/api/test/api.test.ts`: chat suggests only published listings, a
conversation must end with the visitor, non-PDF/Word refused, archived listing 404,
unreadable file 422 with nothing stored.
