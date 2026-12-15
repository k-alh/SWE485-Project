# ADR 0011 — Read 3atabah.com and ftn.sa; retire Telegram and careers-ksa.com

- **Status:** Accepted — amends ADRs 0005 and 0009, narrows a non-goal in RULES.md §2
- **Date:** 2026-12-16
- **Requirements:** FR-11

## Context

The owner wanted more co-op and graduate listings from sites students already use, and fewer
from sources whose links were posts rather than employers. 3atabah.com and ftn.sa render their
lists with JavaScript, so the page-reading paths (directory, JobPosting, AI) see nothing:

- 3atabah.com loads two static data files, `/data/coop.js` and `/data/gdp.js`, each one JSON
  array with the company (English and Arabic), city, majors, notes, logo, apply link and an
  Open/Closed status. Its robots.txt sets no rules.
- ftn.sa loads everything from `api.ftn.sa`: a paged list (`GetNewestOpportunities`, 18 a page)
  with ids, titles, categories, city ids and deadlines, and one record per opportunity
  (`GetOpportunity/{id}`) with the description, requirements and external apply link. No
  sign-in is needed. Its categories include jobs, events, hackathons and courses.

## Decision

- 3atabah: read the data file as JSON (never run it) and publish the entries marked Open.
  The organisation is the Arabic half of the company name; co-op titles read
  «التدريب التعاوني في …». A closing date is read from the text when stated. Entries that
  close or leave the file are marked closed.
- ftn: read only categories 1 (graduate programmes) and 2 (co-op). Known ones are refreshed
  from the list alone; each new one is read in full once, at most 80 a run, 0.25 s apart.
  The organisation is taken from the title, or from the apply link's site. Entries already
  past their deadline in the list are not read.
- Retire Telegram channels and careers-ksa.com (`RETIRED_SOURCE_HOSTS`): never read, even if
  configured, and their listings deleted at the start of every run. A listing archived as a
  copy of a deleted one is published again. The Telegram reader is removed.
- Tamheer (تمهير) programmes are not listed (owner's decision, 2026-12-16): no source adds a
  listing whose title, organisation or description mentions Tamheer, and imported ones that
  do are deleted at the start and end of every run. A listing the admin adds by hand stays.
- RULES.md §2 no longer forbids a public, unauthenticated feed or API of a configured source;
  logging in to a source is still out. This is the owner's decision: the listings are public
  facts about opportunities.

## Consequences

- Both readers depend on formats the sites can change without notice. A file or list that
  comes back empty or broken is reported as the source's error, and nothing is closed on a
  nearly empty response.
- Many 3atabah apply links are LinkedIn posts or email addresses rather than employer pages;
  the owner accepted this.
- The same programme now often arrives from two or three sources; the admin's duplicate
  panel (ADR 0010) resolves those pairs.
