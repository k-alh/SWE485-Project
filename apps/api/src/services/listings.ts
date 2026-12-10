import type { Listing } from '../../generated/prisma/index.js';
import type { ListingDto, ListingType } from '@talea/shared';

/** A deadline is a day, not an instant — stored at UTC midnight. Null means open-ended. */
export function deadlineToDate(day: string): Date;
export function deadlineToDate(day: string | null): Date | null;
export function deadlineToDate(day: string | null): Date | null {
  return day ? new Date(`${day}T00:00:00.000Z`) : null;
}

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
    logoUrl: listing.logoType ? `/api/listings/${listing.id}/logo?v=${listing.updatedAt.getTime()}` : null,
    applyUrl: listing.applyUrl ?? null,
    isActive: listing.isActive,
    createdAt: listing.createdAt.toISOString(),
    updatedAt: listing.updatedAt.toISOString(),
  };
}
