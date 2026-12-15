# SPEC — Daily source check

**Requirements:** FR-11 · **Screens:** `/admin` (المصادر التلقائية) · **ADR:** 0005, 0011

## Purpose

Keep Talea current without anyone pasting text: configured public opportunity pages are
read once a day and new CO-OP and graduate-programme postings are published automatically.

## Flow

```
Vercel schedule (daily 06:00 Asia/Riyadh)
  └─ GET /api/cron/sources  (Authorization: Bearer CRON_SECRET)
       first: delete every listing of a retired source (t.me, careers-ksa.com; ADR 0011)
              and every imported listing that mentions Tamheer / تمهير (again after the run)
       for each LISTING_SOURCES page that is not retired (sites in parallel, pages of one site in turn):
         3atabah.com/coop|gdp? → /data/<list>.js → JSON array → Open entries published,
                           closed or missing ones marked closed (ADR 0011)
         ftn.sa?          → api.ftn.sa list (all pages) → categories 1 and 2 only
                           → known: refresh deadline; new (≤ 80): GetOpportunity/{id} → publish
                           → gone from the list → closed (ADR 0011)
         robots.txt allows?  ── no ──▶ skip source, report reason
         fetch page once (TaleaBot UA, 20 s, 3 MB cap)
         CO-OP directory (≥ 3 organisation cards)?
           yes → per card: detail page (0.4 s apart) → organisation, logo bytes, city,
                 deadline | null, registrationClosed, official apply URL, introduction
                 → upsert by sourceKey (refresh; keep the admin's archive choice)
           no, but ≥ 3 job links and the first job page has JobPosting data (ADR 0009)?
             yes → known jobs skipped; new ones (≤ 60, 0.4 s apart) → JobPosting fields,
                   employer apply link, logo → create; jobs gone from the board → closed
           no  → text with link addresses → AI → [{title, organisation, type, city, deadline, years, summary, url}]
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
| What students see | Organisation, logo (served by Talea), city, deadline or *التسجيل مفتوح*, the official apply link and the introduction; never a link to the directory |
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

### Directory import (ADR 0006)

- Four fixture pages in `test/fixtures/coopDirectory.ts` cover a dated deadline, "today",
  an open-ended entry and a closed one; `test/coop-directory.test.ts` checks parsing, the
  import, the logo route, that nothing exposed to students contains the directory's host,
  and that a second run updates rather than duplicates.

### Job boards and retired sources (ADR 0009, 0011)

`apps/api/test/social-sources.test.ts` with `test/fixtures/socialSources.ts`:

- JobPosting pages import without the AI: Arabic and English city spellings map to the
  canonical city, HTML is stripped from descriptions, and a past board expiry imports as closed.
- A second run fetches no known job page again; a job that left the board is closed.
- A retired source (a Telegram channel, careers-ksa.com) is never fetched, even when
  configured; its listings are deleted, and a copy archived in favour of one is published again.

### 3atabah.com and ftn.sa (ADR 0011)

`apps/api/test/feeds.test.ts` with `test/fixtures/feeds.ts`:

- Closing dates are read in English, Arabic and numeric forms; a data file is read as JSON
  without running it; the organisation is found in an ftn title.
- 3atabah: only Open entries not past their closing date are published, with the Arabic
  name, logo and a clean apply link; a later run closes entries that left the file.
- ftn: only co-op and graduate-programme entries are read, each in full once; known ones are
  not read again, and ones that left the list are closed.
- Neither adds an entry that mentions Tamheer; imported Tamheer listings are deleted and one
  the admin added by hand is kept.
