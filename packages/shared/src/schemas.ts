import { z } from 'zod';
import { LISTING_TYPES } from './domain.js';

/**
 * Input contracts. The same schemas validate in the API and drive the web
 * forms, so a rule cannot be enforced on one side only.
 */

export const listingTypeSchema = z.enum(LISTING_TYPES);

const emailSchema = z
  .string()
  .trim()
  .min(3)
  .max(254)
  .email('Enter a valid email address.')
  .transform((value) => value.toLowerCase());

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password.'),
});

const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD.')
  .refine((value) => !Number.isNaN(new Date(`${value}T00:00:00.000Z`).getTime()), {
    message: 'That date does not exist.',
  });

export const listingInputSchema = z.object({
  title: z.string().trim().min(3, 'Title is too short.').max(160),
  organisation: z.string().trim().min(2, 'Organisation is too short.').max(160),
  type: listingTypeSchema,
  city: z.string().trim().min(2, 'City is required.').max(80),
  description: z.string().trim().min(20, 'Description needs at least 20 characters.').max(4000),
  /** Empty or null means "open, no stated deadline". */
  deadline: z
    .union([isoDay, z.literal(''), z.null()])
    .transform((value) => (value ? value : null)),
  isActive: z.boolean().optional(),
});

export const listingPatchSchema = listingInputSchema.partial();

export const listingQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  type: listingTypeSchema.optional(),
  city: z.string().trim().max(80).optional(),
  deadlineStatus: z.enum(['open', 'closing_soon', 'closed']).optional(),
  includeArchived: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((value) => value === true || value === 'true')
    .optional(),
  sort: z.enum(['deadline', 'recent', 'title']).optional(),
});

/** Admin AI ingestion — the pasted text is the only grounding source. */
export const extractionRequestSchema = z.object({
  rawText: z
    .string()
    .trim()
    .min(20, 'Paste at least 20 characters of listing text.')
    .max(8000, 'Paste at most 8000 characters.'),
  /** Publish straight to the catalogue when nothing needs a human. Defaults to true. */
  autoPublish: z.boolean().optional(),
});

export const extractionApproveSchema = z.object({
  listing: listingInputSchema,
});

/** One turn of the home-page assistant conversation. The browser keeps the history. */
export const assistantMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(1000, 'Keep each message under 1000 characters.'),
});

export const assistantChatSchema = z.object({
  messages: z
    .array(assistantMessageSchema)
    .min(1)
    .max(12)
    .refine((messages) => messages[messages.length - 1]?.role === 'user', {
      message: 'The last message must be from the visitor.',
    }),
});

/** Largest CV accepted for a review, before base64 encoding. */
export const CV_MAX_BYTES = 3 * 1024 * 1024;

export const CV_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

export const cvReviewRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(CV_MIME_TYPES, {
    errorMap: () => ({ message: 'Upload a PDF or Word (.docx) file.' }),
  }),
  /** The file itself, base64 encoded. */
  data: z
    .string()
    .min(1)
    .max(Math.ceil((CV_MAX_BYTES * 4) / 3) + 4, 'The file is larger than 3 MB.'),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type ListingInput = z.infer<typeof listingInputSchema>;
export type ListingPatch = z.infer<typeof listingPatchSchema>;
export type ListingQuery = z.infer<typeof listingQuerySchema>;
export type ExtractionRequest = z.infer<typeof extractionRequestSchema>;
export type AssistantMessage = z.infer<typeof assistantMessageSchema>;
export type AssistantChatInput = z.infer<typeof assistantChatSchema>;
export type CvReviewRequest = z.infer<typeof cvReviewRequestSchema>;
