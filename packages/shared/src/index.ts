export * from './domain.js';
export * from './schemas.js';

import type { AcademicYear, ListingType, TrackerStatus, UserRole } from './domain.js';

/** Shapes the API returns. Dates are ISO-8601 strings on the wire. */

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  academicYear: AcademicYear | null;
}

export interface ListingDto {
  id: string;
  title: string;
  organisation: string;
  type: ListingType;
  city: string;
  description: string;
  /** Day, e.g. "2026-12-01"; null when the posting states no deadline. */
  deadline: string | null;
  /** Closed by the organisation even if no date is known. */
  registrationClosed: boolean;
  /** Logo served by the API for imported organisations, or null. */
  logoUrl: string | null;
  /** The organisation's own application page, when known. */
  applyUrl: string | null;
  eligibilityYears: AcademicYear[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TrackerEventDto {
  id: string;
  fromStatus: TrackerStatus | null;
  toStatus: TrackerStatus;
  note: string | null;
  at: string;
}

export interface TrackerEntryDto {
  id: string;
  listingId: string;
  status: TrackerStatus;
  createdAt: string;
  updatedAt: string;
  listing: ListingDto;
  events: TrackerEventDto[];
}

export interface ExtractionDraftDto {
  id: string;
  rawText: string;
  provider: string;
  /** Field-by-field result the admin reviews before approving. */
  fields: {
    title: string;
    organisation: string;
    type: ListingType;
    city: string;
    description: string;
    deadline: string;
    eligibilityYears: AcademicYear[];
  };
  /** Fields the extractor could not fill from the pasted text. */
  missing: string[];
  /** Text that looked like an instruction to the model rather than listing data. */
  flaggedInstructions: string[];
  /** draft = waiting for the admin; approved = published (automatically or by hand). */
  status: 'draft' | 'approved' | 'discarded';
  createdAt: string;
}

/**
 * Why an AI extraction was held for review instead of being published:
 *  flagged      the text contained instruction-like lines
 *  missing      a required field had no evidence in the text
 *  invalid      the extracted fields failed listing validation
 *  duplicate    the same organisation, title and deadline already exist
 *  closed       the deadline has already passed
 *  ai_unavailable  the AI call failed and the offline extractor filled in
 *  manual       the admin turned auto-publish off for this paste
 */
export type ExtractionHoldReason =
  | 'flagged'
  | 'missing'
  | 'invalid'
  | 'duplicate'
  | 'closed'
  | 'ai_unavailable'
  | 'manual';

export interface ExtractionOutcomeDto {
  draft: ExtractionDraftDto;
  /** True when the listing went straight into the catalogue. */
  published: boolean;
  listing: ListingDto | null;
  holdReasons: ExtractionHoldReason[];
  /** Set for a duplicate hold: the listing that already exists. */
  existingListingId: string | null;
}

/** One listing the daily source check found, and what happened to it. */
export interface SourceItemDto {
  id: string;
  source: string;
  title: string;
  organisation: string;
  /** published, or skipped with the reasons (duplicate, missing, flagged, closed, invalid). */
  outcome: 'published' | 'skipped';
  reasons: ExtractionHoldReason[];
  listingId: string | null;
  sourceUrl: string | null;
  at: string;
}

export interface SourceRunSummaryDto {
  source: string;
  ok: boolean;
  /** Why the page could not be read, when ok is false. */
  error: string | null;
  found: number;
  published: number;
  /** Already in Talea and refreshed (deadline, status, link). */
  updated: number;
  skipped: number;
}

export interface SourcesStatusDto {
  sources: string[];
  aiConfigured: boolean;
  schedule: string;
  recent: SourceItemDto[];
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
