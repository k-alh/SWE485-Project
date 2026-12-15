# Talea — طليعة

A public board of CO-OP (cooperative training) and graduate-development opportunities for
Saudi university students, in Arabic and right to left. Anyone can browse it without an
account: each listing shows the organisation's logo, city, deadline (or *open*), a short
introduction and a button to the official application page. Listings are refreshed every day
from public sources, and the one admin account can add, edit or archive listings, resolve
duplicates, manage logos, or paste a posting for the AI to extract and publish.

Live: https://swe485-project.vercel.app · Contact: talea.coop.gdp@gmail.com

Talea does not submit applications, does not store CVs and does not send email.

## Features

- **Catalogue** — search by organisation, title or city (Arabic or English city names);
  filter by type (CO-OP or graduate programme) and status (open, closing soon, closed);
  open listings first, the soonest deadline first.
- **Listing page** — details, deadline status and the official apply button (or an email
  link when the organisation takes applications by email).
- **Opportunity assistant** — a chat panel on the home page: a student describes their
  major, year or city and gets up to four published listings that fit, each with a reason.
  It suggests nothing outside the catalogue (ADR 0008).
- **CV review** — on a listing page a student uploads a PDF or Word CV (3 MB at most) and
  gets a fit level, strengths, gaps and tips for that listing. The file is read once in
  memory and never stored (ADR 0008).
- **About page**, a features hub and an animated dot wordmark; light (cream) and dark
  themes; works on phones.
- **Admin** — add a listing or paste a posting for the AI; edit, archive or restore any
  listing; upload or remove logos; resolve duplicates across sources; run the daily check on
  demand.

## Scope

| In | Out |
| --- | --- |
| 6 screens: catalogue, listing, about, admin sign-in, add listing, manage listings | Student accounts, saved lists, application tracking |
| 14 API endpoints, 1 role (admin) | Storing CVs or documents |
| 4 database tables (users, sessions, listings, extraction drafts) | Email or push notifications |
| Daily import from public sources, deadline status computed at read time | In-app applying |
| AI extraction, an opportunity assistant and a one-time CV review | Tamheer (تمهير) programmes |

The ceilings are kept in [`RULES.md`](RULES.md).

## Stack

TypeScript throughout.

- **Web** — React 18 + Vite, React Router, IBM Plex Sans Arabic (bundled)
- **API** — Fastify 5, Zod validation, bcrypt + httpOnly session cookies
- **Data** — PostgreSQL via Prisma (engine-free client + `pg` adapter); Neon on Vercel
- **AI** — any OpenAI-compatible gateway (SDAIA's DevAI gateway by default), with an offline
  fallback for every AI feature
- **Tests** — Vitest (shared domain, web, API), Playwright (browser)
- **CI** — GitHub Actions: typecheck, tests, build, gitleaks

## Quick start

```bash
docker run -d --name talea-pg -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:16
docker exec talea-pg createdb -U postgres talea
docker exec talea-pg createdb -U postgres talea_test   # used by npm test
npm install
cp .env.example apps/api/.env     # then set SESSION_SECRET (and AI_API_KEY if you have one)
npm run setup                     # prisma db push + admin account
npm run dev                       # API :3000, web :5173
```

`npm run setup` creates the schema and the development admin (`admin@talea.test` /
`admin12345`, sign in from the footer link). There are no demo listings: run
`npm run import -w @talea/api`, or press **فحص الآن** on the admin page, to import from the
sources. On Vercel the admin comes from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`, and every
deploy runs the source check once, so the site is never empty.

### Environment

Copy `.env.example` to `apps/api/.env`. For a local run you need `DATABASE_URL` and
`SESSION_SECRET`. The AI is used automatically when `AI_API_KEY` is set; it talks to any
OpenAI-compatible gateway (`AI_BASE_URL`, `AI_MODEL`, defaulting to the DevAI gateway and
`DeepSeek-V4.1-Flash`). Without a key the offline fallbacks run, which is what CI uses.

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
   | `LISTING_SOURCES` | optional; leave it unset to use the four default sources below (comma separated, up to 10) |

4. Deploy. The api build applies the schema (`prisma db push`), makes sure the admin account
   exists and runs the source check once. Listings already in the database are never
   overwritten by a deploy.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Builds the shared package, then runs API and web together |
| `npm run build` | Builds shared, API and web |
| `npm run typecheck` | Typechecks every workspace |
| `npm test` | Shared, web and API tests (API tests need the `talea_test` database) |
| `npm run test:e2e` | Playwright browser tests (needs `npx playwright install chromium`) |
| `npm run db:push` | Applies the Prisma schema |
| `npm run db:seed` | Creates the admin account if it is missing |
| `npm run db:reset` | Drops, recreates and reseeds the database |
| `npm run import -w @talea/api` | Runs the daily source check once |

## How it is put together

```
apps/web        React client, six routes
apps/api        Fastify server, routes + services (sources, feeds, extractor, assistant)
packages/shared Listing status, deadline rules, dedupe key, duplicate finder, schemas
docs/           Charter, requirements, traceability, C4, trade-offs, cost, risk, ADRs
specs/          One SPEC.md per feature
```

The status pipeline, deadline rules, dedupe key and duplicate finder live in
`packages/shared` and are imported by both the API and the web client, so the two cannot
drift. The API is the only place that enforces them.

## Daily source check

Once a day (06:00 Riyadh, set in `vercel.json` under `schedules`) Vercel calls
`/api/cron/sources`; every deploy runs it once too, and admins can run it with **فحص الآن**.
The default sources are siham.sa/coop, 3atabah.com/coop, 3atabah.com/gdp and
ftn.sa/opportunities (override with `LISTING_SOURCES`). Different sites are checked at the
same time, pages on one site one after another, honouring `robots.txt`.

- **siham.sa** (a CO-OP directory: organisation cards with a detail page each) is read field
  by field: organisation, logo (downloaded and served by Talea), city, deadline,
  registration state, the official application link and the introduction. No AI is needed.
- **3atabah.com** serves each list as a data file (`/data/coop.js`, `/data/gdp.js`, one JSON
  array), read as JSON and never run. Entries marked Open are published with the Arabic name
  of the organisation, the city, the description and majors, the logo, the apply link (an
  email address becomes an email link) and a closing date when the entry states one.
- **ftn.sa** loads its listings from its API (`api.ftn.sa`). Only its co-op («تدريب / تدريب
  تعاوني») and graduate-programme («برامج حديثي تخرّج») categories are read; jobs, events and
  the rest are not. Each new one is read in full once, at most 80 a run, so a first import
  fills over a few days. The organisation comes from the title ("… at Parsons (Riyadh)",
  «… في المؤسسة العامة …») or from the apply link's site.
- **Job boards** whose pages carry schema.org `JobPosting` data, and **any other page** (read
  by the AI), can be added through `LISTING_SOURCES`.

Every source keys its listings by their place at the source, so later runs refresh
deadlines, logos and open/closed state instead of adding duplicates; an entry that closes or
leaves its source is marked closed, and the admin's archive choice is always kept. A new
entry whose apply link is already in Talea from another source is skipped.

Two kinds of listing are removed on every run (ADR 0011):

- **Retired sources** — Telegram channels and careers-ksa.com (`RETIRED_SOURCE_HOSTS` in
  `apps/api/src/config.ts`) are never read, even if `LISTING_SOURCES` names them, and their
  listings are deleted.
- **Tamheer** — no source adds a listing whose title, organisation or description mentions
  Tamheer (تمهير), and imported ones that do are deleted. A listing the admin adds by hand is
  left alone.

Listings with no stated deadline show as *التسجيل مفتوح*; closed ones show as
*انتهى التسجيل* under the closed filter. Pages that need a login cannot be read.

## Logos and duplicates (admin)

On *إدارة الفرص* each row shows the organisation's logo (or its initial) and where the
listing came from. *تعديل* opens a logo control: an uploaded image is shrunk to 256 px in the
browser and stored as WebP or PNG (300 KB at most; SVG is refused). A removed logo stays
removed: the daily check does not fetch the source's logo again.

The same opportunity often reaches Talea from two or three sources. Above the table,
*فرص مكررة محتملة* lists likely pairs of the same type (`packages/shared/src/duplicates.ts`)
on two checks only:

- **the apply links match** (tracking parameters, `www` and a trailing slash ignored), or
- **the organisation names resemble each other**: spelling variants folded («أرامكو» and
  «ارامكو السعودية», «مصرف الإنماء» and «بنك الإنماء»), a name in brackets counted as another
  name for it, or both apply links on the organisation's own careers site. Names that share
  only a sector word («وزارة المالية» and «كفاءة المالية»), or that are different kinds of
  organisation (a company and an authority), are not paired.

The admin keeps one: the other is archived as its copy and passes on a logo, apply link or
deadline the kept one lacks. Or the admin marks the pair as different and it is not
suggested again. An archived copy can be restored from the table (ADR 0010).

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
- [`specs/`](specs/) — one SPEC.md per feature
- [`AI_USE_DISCLOSURE.md`](AI_USE_DISCLOSURE.md) — where AI was used and how it was checked
- [`Prompts.md`](Prompts.md) — the prompts that changed the repository, with what each produced
- [`REVIEW.md`](REVIEW.md) — review log

## Known limits

- One Postgres database and a serverless API: fine for a course project; Neon's free tier
  sleeps when idle, so the first request after a pause is slower.
- Sessions live in the database and expire after 7 days; there is no refresh flow.
- The 3atabah and ftn readers depend on formats those sites can change without notice; a
  broken or empty response is reported as the source's error and closes nothing.
- Many 3atabah apply links are LinkedIn posts or email addresses rather than employer pages.
- Duplicate suggestions cannot match an organisation written in two languages unless both
  apply links are on its own site; the admin can still archive one by hand.
- The offline fallbacks are rule-based: deterministic and testable, not clever.
- Deadline status is computed in the client from a date string; the API filters on the
  same function, so the two agree by construction.
