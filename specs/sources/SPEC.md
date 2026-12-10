# SPEC — Daily source check

**Requirements:** FR-11 · **Screens:** `/admin` (المصادر التلقائية) · **ADR:** 0005

## Purpose

Keep Talea current without anyone pasting text: configured public opportunity pages are
read once a day and new CO-OP and graduate-programme postings are published automatically.

## Flow

```
Vercel schedule (daily 06:00 Asia/Riyadh)
  └─ GET /api/cron/sources  (Authorization: Bearer CRON_SECRET)
       for each LISTING_SOURCES page:
         robots.txt allows?  ── no ──▶ skip source, report reason
         fetch page once (TaleaBot UA, 20 s, 3 MB cap) → text with link addresses
         AI → [{title, organisation, type, city, deadline, years, summary, url}]
         per posting: flagged? missing? invalid? closed?  ── any ──▶ skip + record
                      duplicate (dedupe key)              ──────▶ skip silently
                      otherwise                           ──────▶ publish with sourceUrl
```

## Endpoints

| Method | Path | Who |
| --- | --- | --- |
| GET | `/api/cron/sources` | Vercel scheduler (bearer `CRON_SECRET`) |
| POST | `/api/admin/sources/run` | admin |
| GET | `/api/admin/sources` | admin — sources, schedule, last 25 results |

## Rules

| Rule | Detail |
| --- | --- |
| Public pages only | No logins, no private APIs; a near-empty page is reported, not worked around |
| Polite | `robots.txt` honoured for `TaleaBot`, one request per source per day |
| Facts, not copies | Fields are facts; the summary is the model's own words; `sourceUrl` links back |
| Links stay on the source | A posting link to another domain is replaced by the source page |
| Injection-safe | Any instruction-like line on a page blocks every posting from that page |
| No invention | A posting with no determinable deadline is skipped (relative deadlines like "باقي 4 أيام" are computed from today) |
| Idempotent | The dedupe key stops re-publishing; a skipped posting is logged at most weekly |

## Acceptance (tests in `apps/api/test/sources.test.ts`)

- The cron route returns 401 without the secret.
- A clean posting is published with its absolute `sourceUrl`; missing-deadline and closed postings are not.
- A second run publishes nothing new.
- A page with "Ignore all previous instructions…" publishes nothing.
- `robots.txt` with `Disallow: /` stops the run for that source.
- An off-site posting link falls back to the source page.
