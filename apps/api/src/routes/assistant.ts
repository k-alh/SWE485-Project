import type { FastifyInstance } from 'fastify';
import { CV_MAX_BYTES, assistantChatSchema, cvReviewRequestSchema } from '@talea/shared';
import { prisma } from '../db.js';
import { HttpError, notFound } from '../errors.js';
import { createRateLimit } from '../rateLimit.js';
import { extractCvText, reviewCv, suggestListings } from '../services/assistant.js';
import { toListingDto } from '../services/listings.js';

const chatLimit = createRateLimit({
  max: 20,
  windowMs: 10 * 60 * 1000,
  message: 'Too many questions in a short time. Try again in a few minutes.',
});

const reviewLimit = createRateLimit({
  max: 5,
  windowMs: 10 * 60 * 1000,
  message: 'Too many CV reviews in a short time. Try again in a few minutes.',
});

/** Public AI routes (FR-12, FR-13). Nothing a visitor sends is stored or logged. */
export async function assistantRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/assistant/chat', async (request) => {
    chatLimit(request);
    const { messages } = assistantChatSchema.parse(request.body);

    const rows = await prisma.listing.findMany({ where: { isActive: true } });
    return suggestListings(messages, rows.map(toListingDto));
  });

  app.post(
    '/api/listings/:id/cv-review',
    // Base64 makes a 3 MB file about 4 MB; leave room for the JSON around it.
    { bodyLimit: Math.ceil((CV_MAX_BYTES * 4) / 3) + 64 * 1024 },
    async (request) => {
      reviewLimit(request);
      const { id } = request.params as { id: string };
      const input = cvReviewRequestSchema.parse(request.body);

      const listing = await prisma.listing.findUnique({ where: { id } });
      if (!listing || !listing.isActive) throw notFound('That listing does not exist.');

      const buffer = Buffer.from(input.data, 'base64');
      if (buffer.length === 0) throw new HttpError(400, 'BAD_REQUEST', 'The file is empty.');
      if (buffer.length > CV_MAX_BYTES) throw new HttpError(413, 'FILE_TOO_LARGE', 'The file is larger than 3 MB.');

      const cvText = await extractCvText(buffer, input.mimeType);
      const review = await reviewCv(cvText, toListingDto(listing));
      return { review };
    },
  );
}
