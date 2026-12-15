# ADR 0009 — Read job boards from JobPosting data and public Telegram channels

- **Status:** Accepted — extends ADRs 0005 and 0006. Update 2026-12-16: the two Telegram
  channels were removed from the default sources at the owner's request. Superseded in part
  by ADR 0011: Telegram and careers-ksa.com are retired, their listings deleted, and the
  Telegram reader removed. The JobPosting reader stays for any board that uses it.
- **Date:** 2026-12-12
- **Requirements:** FR-11

## Context

More sources were wanted: careers-ksa.com (`/coop` and `/fresh-grads`) and the Telegram
channels SALTRAI (CO-OP) and LeadersGDP (graduate programmes). careers-ksa.com renders its
pages on the server and puts schema.org `JobPosting` data on every job page; its
`validThrough` is set about 30 days after posting, so it is a listing expiry, not the
employer's deadline. Telegram serves a public web preview of public channels at
`t.me/s/<channel>` with the latest 20 posts. The posts are short, usually naming the
organisation and an apply link but rarely a city or deadline. X (Twitter) was considered
and dropped: reading it needs the paid API.

## Decision

- A page whose links lead to job pages with `JobPosting` data is imported from that data,
  without the AI. Its type comes from the page address (`coop` / `fresh-grads`). Known jobs
  are not re-fetched; at most 60 new job pages are read per source per run. Jobs that leave
  the board are closed; the board expiry only closes a job whose expiry has passed.
- A `t.me/<channel>` source is read through the public preview only. Each post that has an
  external link is sent to the AI once (the post is recorded either way). Only CO-OP and
  graduate programmes are published, only when the organisation is written in the post,
  with the post's own link as the apply link. A missing city is stored as "Saudi Arabia";
  a missing deadline means open.
- A posting whose apply link (without tracking parameters) is already in Talea is skipped,
  so the same opportunity from two sources appears once.
- Sites are checked in parallel to stay within the function's time limit.

## Consequences

- Telegram listings are thinner than directory ones; the AI writes a short summary.
- If careers-ksa.com changes its markup, the JobPosting data is the part most likely to stay.
- Groups, private chats and invite links cannot be sources.
