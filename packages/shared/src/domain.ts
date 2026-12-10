/**
 * Talea domain rules — pure functions with no I/O.
 *
 * Everything here is shared by the API and the web client so that a rule can
 * never drift between the two. Nothing in this file may import from `apps/`.
 */

export const LISTING_TYPES = ['coop', 'gdp'] as const;
export type ListingType = (typeof LISTING_TYPES)[number];

/** Talea is public; the only accounts are admins who manage listings. */
export const USER_ROLES = ['admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  coop: 'CO-OP',
  gdp: 'GDP',
};

export class DomainError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
  }
}

/** Days within which a deadline counts as "closing soon". */
export const CLOSING_SOON_DAYS = 7;

export type DeadlineStatus = 'open' | 'closing_soon' | 'closed';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Midnight UTC of the given instant, so day arithmetic ignores clock time. */
function startOfDayUTC(value: Date): number {
  return Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
}

/**
 * Whole days from `now` to `deadline`. Negative means the deadline has passed.
 * A deadline of today returns 0.
 */
export function daysUntil(deadline: Date | string, now: Date = new Date()): number {
  const end = typeof deadline === 'string' ? new Date(deadline) : deadline;
  if (Number.isNaN(end.getTime())) {
    throw new DomainError('INVALID_DATE', 'Deadline is not a valid date.');
  }
  return Math.round((startOfDayUTC(end) - startOfDayUTC(now)) / MS_PER_DAY);
}

/**
 * Status computed from the deadline alone — never stored, so it cannot go stale.
 * `closed` once the deadline day has passed; `closing_soon` inside the window.
 */
export function deadlineStatus(deadline: Date | string, now: Date = new Date()): DeadlineStatus {
  const days = daysUntil(deadline, now);
  if (days < 0) return 'closed';
  if (days <= CLOSING_SOON_DAYS) return 'closing_soon';
  return 'open';
}

/**
 * Stable key used to block duplicate listings.
 *
 * Two listings collide when they share organisation, title and deadline day
 * after normalisation. Deliberately excludes city and description: the same
 * posting republished with a corrected city is still the same opportunity.
 */
export function buildDedupeKey(
  organisation: string,
  title: string,
  deadline: Date | string | null,
): string {
  if (deadline === null) return `${normalise(organisation)}|${normalise(title)}|open`;
  const date = typeof deadline === 'string' ? new Date(deadline) : deadline;
  if (Number.isNaN(date.getTime())) {
    throw new DomainError('INVALID_DATE', 'Deadline is not a valid date.');
  }
  const day = date.toISOString().slice(0, 10);
  return `${normalise(organisation)}|${normalise(title)}|${day}`;
}

/** Letters and digits of any script (Arabic included), without accents or harakat. */
function normalise(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Status of a listing as students see it. A listing can be closed by its
 * organisation without a date (registrationClosed), or open with no stated
 * deadline (deadline null), which counts as open.
 */
export function listingStatus(
  listing: { deadline: string | Date | null; registrationClosed?: boolean },
  now: Date = new Date(),
): DeadlineStatus {
  if (listing.registrationClosed) return 'closed';
  if (listing.deadline === null) return 'open';
  return deadlineStatus(listing.deadline, now);
}

/** Sort key for the catalogue: open first, then closing soon, then closed. */
export const DEADLINE_STATUS_ORDER: Record<DeadlineStatus, number> = {
  open: 0,
  closing_soon: 1,
  closed: 2,
};
