import type { Listing } from '../../generated/prisma/index.js';
import type { ListingAdminInfo, ListingDto, ListingType } from '@talea/shared';

/** A deadline is a day, not an instant — stored at UTC midnight. Null means open-ended. */
export function deadlineToDate(day: string): Date;
export function deadlineToDate(day: string | null): Date | null;
export function deadlineToDate(day: string | null): Date | null {
  return day ? new Date(`${day}T00:00:00.000Z`) : null;
}

/** logoType of a listing whose logo the admin removed: the daily check leaves it without one. */
export const REMOVED_LOGO = 'removed';

type ListingRow = Omit<Listing, 'logoData'> & { logoData?: Listing['logoData'] };

export function toListingDto(listing: ListingRow): ListingDto {
  return {
    id: listing.id,
    title: listing.title,
    organisation: listing.organisation,
    type: listing.type as ListingType,
    city: listing.city,
    description: listing.description,
    // Day precision: a full timestamp would shift the day for clients east or west of UTC.
    deadline: listing.deadline ? listing.deadline.toISOString().slice(0, 10) : null,
    registrationClosed: listing.registrationClosed,
    logoUrl: listing.logoType && listing.logoType !== REMOVED_LOGO ? `/api/listings/${listing.id}/logo?v=${listing.updatedAt.getTime()}` : null,
    applyUrl: listing.applyUrl ?? null,
    isActive: listing.isActive,
    createdAt: listing.createdAt.toISOString(),
    updatedAt: listing.updatedAt.toISOString(),
  };
}

/** Where a listing came from, for the admin: the source page's host, or null when added by hand. */
export function sourceLabel(sourceUrl: string | null): string | null {
  if (!sourceUrl) return null;
  try {
    return new URL(sourceUrl).host.replace(/^www\./, '');
  } catch {
    return null;
  }
}

/** The public shape plus what only the admin sees: the source and duplicate decisions. */
export function toAdminListingDto(listing: ListingRow): ListingDto {
  const admin: ListingAdminInfo = {
    source: sourceLabel(listing.sourceUrl),
    duplicateOf: listing.duplicateOf ?? null,
    notDuplicateOf: listing.notDuplicateOf ?? [],
  };
  return { ...toListingDto(listing), admin };
}

const LOGO_SIGNATURES: Record<string, (bytes: Buffer) => boolean> = {
  'image/png': (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/webp': (b) => b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP',
};

/** Decoded logo bytes, or null when they are not the image type they claim to be. */
export function decodeLogo(upload: { type: string; data: string }, maxBytes: number): Buffer | null {
  const bytes = Buffer.from(upload.data, 'base64');
  if (bytes.length === 0 || bytes.length > maxBytes) return null;
  return LOGO_SIGNATURES[upload.type]?.(bytes) ? bytes : null;
}
