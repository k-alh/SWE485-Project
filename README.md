# Talea — طليعة

A public board of CO-OP (cooperative training) opportunities for Saudi university
students, in Arabic and right-to-left. Anyone can browse it without an account: each
organisation shows its logo, city, deadline (or *open*), a short introduction and a button
to its official application page. Listings are refreshed every day from public sources,
and the one admin account can add, edit or archive listings, or paste a posting for the AI
to extract and publish.

Talea does not submit applications and does not send email.

## Scope

| In | Out |
| --- | --- |
| 5 screens: catalogue, listing, admin sign-in, add listing, manage listings | Student accounts, saved lists, application tracking |
| 12 API endpoints, 1 role (admin) | CV or file uploads |
| 4 database tables (users, sessions, listings, extraction drafts) | Email or push notifications |
| Daily import from public sources, deadline status computed at read time | In-app applying |
| AI extraction for pasted postings | Provider lock-in — offline mock is the default |

## Stack

TypeScript throughout.

- **Web** — React 18 + Vite, React Router
- **API** — Fastify 5, Zod validation, bcrypt + httpOnly session cookies
- **Data** — PostgreSQL via Prisma (engine-free client + `pg` adapter); Neon on Vercel
- **Tests** — Vitest (shared domain + API), Playwright (browser)
- **CI** — GitHub Actions: typecheck, tests, build, gitleaks

## Quick start

```bash
docker run -d --name talea-pg -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:16
docker exec talea-pg createdb -U postgres talea
docker exec talea-pg createdb -U postgres talea_test   # used by npm test
npm install
cp .env.example apps/api/.env     # then set SESSION_SECRET (and AI_API_KEY if you have one)
npm run setup                     # prisma db push + seed
npm run dev                       # API :3000, web :5173
```

`npm run setup` creates the schema and the development admin (`admin@talea.test` /
`admin12345`, sign in from the footer link). There are no demo listings: run
`npm run import -w @talea/api`, or press **فحص الآن** on the admin page, to import from
`LISTING_SOURCES`. On Vercel the admin comes from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`
and every deploy runs the import once, so the site is never empty.

### Environment

Copy `.env.example` to `apps/api/.env`. For a local run you need `DATABASE_URL` and
`SESSION_SECRET`. The AI is used automatically when `AI_API_KEY` is set; it talks to any
OpenAI-compatible gateway (`AI_BASE_URL`, `AI_MODEL`, defaulting to the DevAI gateway and
`DeepSeek-V4.1-Flash`). Without a key the offline extractor runs, which is what CI uses.

## Deploying to Vercel

The repository deploys as **one Vercel project with two services** (`vercel.json`):
`web` (Vite, `apps/web`) serves every path, and `api` (Fastify, `apps/api`) serves `/api/*`.

1. Import the repo in Vercel, keep **Root Directory** `./` and the **Services** preset.
2. *Storage → Create → Neon (Postgres)* and connect it to the project. This sets
   `DATABASE_URL` (and `DATABASE_URL_UNPOOLED`).
3. *Settings → Environment Variables* (Production and Preview):

   | Name | Value |
   | --- | --- |
   | `SESSION_SECRET` | 64 hex chars: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
   | `SEED_ADMIN_PASSWORD` | the admin password for the first deploy |
   | `AI_API_KEY` | your gateway key |
   | `AI_BASE_URL` | `https://ai-gateway.seai-x.com/inference/v1` (optional, this is the default) |
   | `AI_MODEL` | `DeepSeek-V4.1-Flash` (optional, this is the default) |
   | `CRON_SECRET` | a random string of 16+ characters; protects the daily check |
   | `LISTING_SOURCES` | optional; leave it unset to use the five default sources below (comma separated, up to 10) |

4. Deploy. The api build applies the schema (`prisma db push`) and seeds demo data only
   when the database is empty, so redeploys never overwrite listings.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Builds the shared package, then runs API and web together |
| `npm run build` | Builds shared, API and web |
| `npm run typecheck` | Typechecks every workspace |
| `npm test` | Shared domain tests + API integration tests |
| `npm run test:e2e` | Playwright browser tests (needs `npx playwright install chromium`) |
| `npm run db:push` | Applies the Prisma schema |
| `npm run db:seed` | Creates the admin account if it is missing |
| `npm run db:reset` | Drops, recreates and reseeds the database |

## How it is put together

```
apps/web        React client, five routes
apps/api        Fastify server, routes + services
packages/shared Listing status, deadline rules, dedupe key, schemas
docs/           Charter, requirements, traceability, C4, trade-offs, cost, risk, ADRs
specs/          One SPEC.md per feature
```

The status pipeline, deadline rules and dedupe key live in `packages/shared` and are
imported by both the API and the web client, so the two cannot drift. The API is the
only place that enforces them.

## Documentation

- [`RULES.md`](RULES.md) — how this repository is worked in
- [`docs/charter.md`](docs/charter.md) — problem, users, success criteria
- [`docs/requirements.md`](docs/requirements.md) — requirement IDs and acceptance
- [`docs/traceability.md`](docs/traceability.md) — requirement → code → test
- [`docs/c4.md`](docs/c4.md) — context, container and component views
- [`docs/trade-offs.md`](docs/trade-offs.md) — what was rejected and what it cost
- [`docs/cost-model.md`](docs/cost-model.md) — running cost at each scale
- [`docs/risk-register.md`](docs/risk-register.md) — risks, owners, mitigations
- [`docs/adr/`](docs/adr/) — architecture decision records (MADR)
- [`AI_USE_DISCLOSURE.md`](AI_USE_DISCLOSURE.md) — where AI was used and how it was checked
- [`Prompts.md`](Prompts.md) — the prompts that changed the repository, with what each produced
- [`REVIEW.md`](REVIEW.md) — review log

## Known limits

- One Postgres database and a serverless API: fine for a course project; Neon's free tier sleeps when idle, so the first request after a pause is slower.
- Sessions live in the database and expire after 7 days; there is no refresh flow.
- The mock extractor is rule-based. It is deterministic and testable, not clever.
- Deadline status is computed in the client from a date string; the API filters on the
  same function, so the two agree by construction.

## Daily source check

Once a day (06:00 Riyadh, set in `vercel.json` under `schedules`) Vercel calls
`/api/cron/sources`. The default sources are siham.sa/coop, 3atabah.com/coop,
3atabah.com/gdp and ftn.sa/opportunities (override with `LISTING_SOURCES`). Different sites are checked at the same
time; pages on one site one after another. For each page the API checks `robots.txt` and
fetches the page once.

- **CO-OP directory pages** (organisation cards with a detail page each) are read field by
  field: organisation, logo (downloaded and served by Talea), city, deadline, registration
  state, the organisation's official application link and the introduction. Each entry is
  keyed by its detail page, so later runs refresh deadlines and open/closed state instead of
  adding duplicates, and an admin's archive choice is kept. No AI is needed for this.
- **3atabah.com** serves each list as a data file (`/data/coop.js`, `/data/gdp.js`, one JSON
  array). Entries marked Open are published: the Arabic name of the organisation, the city,
  the description and majors, the logo, the apply link (an email address becomes a
  `mailto:` link) and a closing date when the entry states one. Entries that close or leave
  the file are marked closed. No AI is needed.
- **ftn.sa** loads its listings from its API (`api.ftn.sa`). Only its co-op («تدريب / تدريب
  تعاوني», category 2) and graduate-programme («برامج حديثي تخرّج», category 1) entries are
  read; jobs, events and the rest are not. Each new one is read in full once (at most 80 a
  run, so a first import fills over a few days); the organisation comes from the title
  ("… at Parsons (Riyadh)", «… في المؤسسة العامة …»), or from the apply link's site.
- **Job boards** whose job pages carry schema.org `JobPosting` data are
  read from that data: title, organisation, logo, city, description and the employer's own
  apply link. `/coop` pages import as CO-OP, `/fresh-grads` as graduate programmes. Known
  jobs are not fetched again (at most 60 new job pages per source per run); a job that
  leaves the board, or whose board expiry has passed, is marked closed. The board's expiry
  is automatic, so it is not shown as a deadline. No AI is needed.
- **Retired sources** (`RETIRED_SOURCE_HOSTS` in `config.ts`: Telegram channels and
  careers-ksa.com) are never read, even if `LISTING_SOURCES` names them, and every listing
  they added is deleted at the start of each run.
- **Any other page** goes to the AI, which lists the CO-OP and graduate-programme postings;
  complete ones with an open deadline are published, the rest skipped.

Listings with no stated deadline show as *التسجيل مفتوح*; closed ones show as
*انتهى التسجيل* under the closed filter. Admins can run the check on demand with
**فحص الآن**. Other pages that need JavaScript or a login cannot be read.

## Logos and duplicates (admin)

On *Manage listings* each row shows the organisation's logo (or its initial) and where the
listing came from. *Edit* opens a logo control: an uploaded image is shrunk to 256 px in the
browser and stored as WebP or PNG (300 KB at most; SVG is refused). A removed logo stays
removed: the daily check does not fetch the source's logo again.

The same opportunity often reaches Talea from two sources under different wording. Above the
table, *فرص مكررة محتملة* lists likely pairs (same type, and the same apply link, or the same
organisation with a similar title or the same deadline; `packages/shared/src/duplicates.ts`).
The admin keeps one: the other is archived as its copy and passes on a logo, apply link or
deadline the kept one lacks. Or the admin marks the pair as different and it is not suggested
again. An archived copy can be restored from the table. See ADR 0010.
