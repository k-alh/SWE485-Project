import type { FastifyInstance } from 'fastify';
import { Prisma } from '../../generated/prisma/index.js';
import { z } from 'zod';
import {
  LOGO_MAX_BYTES,
  buildDedupeKey,
  deadlineStatus,
  extractionRequestSchema,
  listingInputSchema,
  listingPatchSchema,
} from '@talea/shared';
import type { ExtractionHoldReason, ExtractionOutcomeDto } from '@talea/shared';
import { requireAdmin } from '../auth.js';
import { prisma } from '../db.js';
import { badRequest, conflict, notFound } from '../errors.js';
import { FALLBACK_PROVIDER, extractListing } from '../services/extractor.js';
import type { ExtractionResult } from '../services/extractor.js';
import {
  deadlineToDate,
  REMOVED_LOGO,
  decodeLogo,
  toAdminListingDto,
  toListingDto,
} from '../services/listings.js';

const createListingSchema = listingInputSchema.extend({
  /** When present, the draft that produced this listing is marked approved. */
  draftId: z.string().trim().min(1).optional(),
});

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

async function duplicateConflict(key: string) {
  const existing = await prisma.listing.findUnique({ where: { dedupeKey: key } });
  return conflict(
    'DUPLICATE_LISTING',
    'A listing with the same organisation, title and deadline already exists.',
    { existingListingId: existing?.id ?? null },
  );
}

function toDraftDto(
  draft: { id: string; rawText: string; provider: string; status: string; createdAt: Date },
  result: ExtractionResult,
): ExtractionOutcomeDto['draft'] {
  return {
    id: draft.id,
    rawText: draft.rawText,
    provider: draft.provider,
    fields: result.fields,
    missing: result.missing,
    flaggedInstructions: result.flaggedInstructions,
    status: draft.status as ExtractionOutcomeDto['draft']['status'],
    createdAt: draft.createdAt.toISOString(),
  };
}

/**
 * Decides whether an extraction can go live without a person. Anything a human
 * should look at — injected instructions, a gap, a validation failure, a past
 * deadline, an AI outage — holds it as a draft instead.
 */
function holdReasonsFor(result: ExtractionResult, autoPublish: boolean): ExtractionHoldReason[] {
  const reasons: ExtractionHoldReason[] = [];
  if (!autoPublish) reasons.push('manual');
  if (result.provider === FALLBACK_PROVIDER) reasons.push('ai_unavailable');
  if (result.flaggedInstructions.length > 0) reasons.push('flagged');
  if (result.missing.length > 0) reasons.push('missing');
  if (!listingInputSchema.safeParse(result.fields).success) reasons.push('invalid');
  if (result.fields.deadline && deadlineStatus(result.fields.deadline) === 'closed') {
    reasons.push('closed');
  }
  return reasons;
}

export async function adminRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/admin/listings', async (request, reply) => {
    const admin = await requireAdmin(request);
    const input = createListingSchema.parse(request.body);

    const deadline = deadlineToDate(input.deadline);
    const key = buildDedupeKey(input.organisation, input.title, deadline);

    try {
      const listing = await prisma.listing.create({
        data: {
          title: input.title,
          organisation: input.organisation,
          type: input.type,
          city: input.city,
          description: input.description,
          deadline,
          dedupeKey: key,
          isActive: input.isActive ?? true,
        },
      });

      if (input.draftId) {
        await prisma.aiExtractionDraft.updateMany({
          where: { id: input.draftId, adminId: admin.id, status: 'draft' },
          data: { status: 'approved', listingId: listing.id, reviewedAt: new Date() },
        });
      }

      return reply.code(201).send({ listing: toListingDto(listing) });
    } catch (error) {
      if (isUniqueViolation(error)) throw await duplicateConflict(key);
      throw error;
    }
  });

  app.patch('/api/admin/listings/:id', async (request) => {
    await requireAdmin(request);
    const { id } = request.params as { id: string };
    const patch = listingPatchSchema.parse(request.body);

    const existing = await prisma.listing.findUnique({ where: { id } });
    if (!existing) throw notFound('That listing does not exist.');

    const { mergeInto, notDuplicateOf, logo, ...fields } = patch;
    const decisions = [mergeInto, notDuplicateOf].filter((value) => value !== undefined).length;
    if (decisions > 0 && (decisions > 1 || logo !== undefined || Object.keys(fields).length > 0)) {
      throw badRequest('A duplicate decision is sent on its own.');
    }

    // Duplicate resolved: this listing is the copy. It is archived and points at the one
    // kept, which takes over anything it lacks. The daily check never re-publishes an
    // archived listing, so the copy stays out of the catalogue.
    if (mergeInto !== undefined) {
      if (mergeInto === id) throw badRequest('A listing cannot be a copy of itself.');
      const kept = await prisma.listing.findUnique({ where: { id: mergeInto } });
      if (!kept) throw notFound('The listing to keep does not exist.');
      // Logo bytes are left out of ordinary reads, so ask for the copy's explicitly.
      const copyLogo = await prisma.listing.findUnique({ where: { id }, select: { logoData: true } });
      const [copy] = await prisma.$transaction([
        // The copy gives up its duplicate-blocking key, which the kept listing may now need.
        prisma.listing.update({
          where: { id },
          data: { isActive: false, duplicateOf: kept.id, dedupeKey: `copy:${id}:${existing.dedupeKey}`.slice(0, 1000) },
        }),
        prisma.listing.update({
          where: { id: kept.id },
          data: {
            ...(!kept.logoType && copyLogo?.logoData && existing.logoType ? { logoData: copyLogo.logoData, logoType: existing.logoType } : {}),
            ...(!kept.applyUrl && existing.applyUrl ? { applyUrl: existing.applyUrl } : {}),
            ...(!kept.deadline && existing.deadline && !kept.registrationClosed
              ? { deadline: existing.deadline, dedupeKey: buildDedupeKey(kept.organisation, kept.title, existing.deadline) }
              : {}),
            ...(kept.duplicateOf === id ? { duplicateOf: null, isActive: true } : {}),
          },
        }),
      ]);
      return { listing: toAdminListingDto(copy) };
    }

    // Not the same opportunity: remembered on this listing so the pair is not suggested again.
    if (notDuplicateOf !== undefined) {
      if (notDuplicateOf === id) throw badRequest('A listing is always the same as itself.');
      const other = await prisma.listing.findUnique({ where: { id: notDuplicateOf }, select: { id: true } });
      if (!other) throw notFound('The other listing does not exist.');
      const listing = existing.notDuplicateOf.includes(other.id)
        ? existing
        : await prisma.listing.update({ where: { id }, data: { notDuplicateOf: { push: other.id } } });
      return { listing: toAdminListingDto(listing) };
    }

    let logoData: Prisma.ListingUpdateInput = {};
    // A removed logo keeps a marker, so the daily check does not fetch the source's logo again.
    if (logo === null) logoData = { logoData: null, logoType: REMOVED_LOGO };
    if (logo) {
      const bytes = decodeLogo(logo, LOGO_MAX_BYTES);
      if (!bytes) throw badRequest('The logo must be a PNG, JPEG or WebP image of at most 300 KB.');
      logoData = { logoData: new Uint8Array(bytes), logoType: logo.type };
    }

    const title = fields.title ?? existing.title;
    const organisation = fields.organisation ?? existing.organisation;
    const deadline = fields.deadline !== undefined ? deadlineToDate(fields.deadline) : existing.deadline;
    const key = buildDedupeKey(organisation, title, deadline);
    const isActive = fields.isActive ?? existing.isActive;

    try {
      const listing = await prisma.listing.update({
        where: { id },
        data: {
          title,
          organisation,
          deadline,
          dedupeKey: key,
          type: fields.type ?? existing.type,
          city: fields.city ?? existing.city,
          description: fields.description ?? existing.description,
          isActive,
          // Publishing an archived copy again means it was not a copy after all.
          ...(isActive && existing.duplicateOf ? { duplicateOf: null } : {}),
          ...logoData,
        },
      });
      return { listing: toAdminListingDto(listing) };
    } catch (error) {
      if (isUniqueViolation(error)) throw await duplicateConflict(key);
      throw error;
    }
  });

  app.post('/api/admin/extractions', async (request, reply) => {
    const admin = await requireAdmin(request);
    const input = extractionRequestSchema.parse(request.body);

    const result = await extractListing(input.rawText);
    if (result.error) request.log.warn({ reason: result.error }, 'AI extraction fell back to the offline extractor');

    let draft = await prisma.aiExtractionDraft.create({
      data: {
        adminId: admin.id,
        rawText: input.rawText,
        extractedJson: JSON.stringify({ ...result, error: undefined }),
        provider: result.provider,
      },
    });

    const holdReasons = holdReasonsFor(result, input.autoPublish ?? true);
    const outcome: ExtractionOutcomeDto = {
      draft: toDraftDto(draft, result),
      published: false,
      listing: null,
      holdReasons,
      existingListingId: null,
    };

    if (holdReasons.length === 0) {
      const fields = listingInputSchema.parse(result.fields);
      const deadline = deadlineToDate(fields.deadline);
      const key = buildDedupeKey(fields.organisation, fields.title, deadline);

      try {
        const listing = await prisma.listing.create({
          data: {
            title: fields.title,
            organisation: fields.organisation,
            type: fields.type,
            city: fields.city,
            description: fields.description,
            deadline,
            dedupeKey: key,
            isActive: true,
          },
        });
        draft = await prisma.aiExtractionDraft.update({
          where: { id: draft.id },
          data: { status: 'approved', listingId: listing.id, reviewedAt: new Date() },
        });
        outcome.draft = toDraftDto(draft, result);
        outcome.published = true;
        outcome.listing = toListingDto(listing);
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        const existing = await prisma.listing.findUnique({ where: { dedupeKey: key } });
        outcome.holdReasons = ['duplicate'];
        outcome.existingListingId = existing?.id ?? null;
      }
    }

    return reply.code(201).send(outcome);
  });
}
