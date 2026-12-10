# Talea — طليعة

A student CO-OP and graduate development opportunity tracker for Saudi university
students. Talea keeps the listing board and the application pipeline in one place:
students browse opportunities, save the ones that fit their year, and move each
application through **saved → applied → interview → offer**, with **rejected** as an
exit. An admin pastes opportunity text and the AI extracts and publishes it; anything
doubtful (injected instructions, missing fields, duplicates, past deadlines) is held for
review instead. The interface is Arabic and right-to-left.

Synthetic data only. Talea does not scrape, does not submit applications, and does
not send email.

## Scope

| In | Out |
| --- | --- |
| 5 screens: catalogue, listing detail, tracker, sign in/register, admin | CV or file uploads |
| 12 API endpoints, 2 roles (student, admin) | Recommendation algorithm |
| 8 database tables (users, sessions, listings, tracker entries, status events, extraction drafts) | Email or push notifications |
| Deadline status computed at read time | Scraping or in-app applying |
| AI extraction with a reviewable draft | Provider lock-in — offline mock is the default |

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

`npm run setup` creates `apps/api/prisma/dev.db` and seeds 14 synthetic listings
plus the two demo accounts below.

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Student | `student@talea.test` | `student12345` |
| Admin | `admin@talea.test` | `admin12345` |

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
   | `LISTING_SOURCES` | `https://siham.sa/coop` (optional, this is the default; comma separated) |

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
| `npm run db:seed` | Reseeds synthetic listings and demo accounts |
| `npm run db:reset` | Drops, recreates and reseeds the database |

## How it is put together

```
apps/web        React client, five routes
apps/api        Fastify server, routes + services
packages/shared Status pipeline, deadline status, eligibility, dedupe key, schemas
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
`/api/cron/sources`. For each page in `LISTING_SOURCES` (default `https://siham.sa/coop`)
the API checks `robots.txt` and fetches the page once.

- **CO-OP directory pages** (organisation cards with a detail page each) are read field by
  field: organisation, logo (downloaded and served by Talea), city, deadline, registration
  state, the organisation's official application link and the introduction. Each entry is
  keyed by its detail page, so later runs refresh deadlines and open/closed state instead of
  adding duplicates, and an admin's archive choice is kept. No AI is needed for this.
- **Any other page** goes to the AI, which lists the CO-OP and graduate-programme postings;
  complete ones with an open deadline are published, the rest skipped.

Listings with no stated deadline show as *التسجيل مفتوح*; closed ones show as
*انتهى التسجيل* under the closed filter. Admins can run the check on demand with
**فحص الآن**. Pages that need JavaScript or a login (such as ftn.sa) cannot be read.
