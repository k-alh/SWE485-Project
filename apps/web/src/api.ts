import type {
  AssistantMessage,
  AssistantReplyDto,
  CvReviewDto,
  CvReviewRequest,
  ExtractionOutcomeDto,
  SourceRunSummaryDto,
  SourcesStatusDto,
  ListingDto,
  ListingInput,
  PublicUser,
  ListingPatch,
} from '@talea/shared';
import { translateMessage } from './lib/ar.js';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      credentials: 'include',
      ...init,
      headers: {
        ...(init.body ? { 'content-type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'تعذّر الاتصال بالخادم. تحقّق من اتصالك وحاول مرة أخرى.', null);
  }

  if (response.status === 204) return undefined as T;

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const body = payload as { error?: { code?: string; message?: string; details?: unknown } } | null;
    const code = body?.error?.code ?? 'UNKNOWN';
    throw new ApiError(
      response.status,
      code,
      translateMessage(body?.error?.message ?? 'Request failed.', code),
      body?.error?.details,
    );
  }

  return payload as T;
}

export interface ListingFilters {
  q?: string;
  type?: 'coop' | 'gdp';
  city?: string;
  deadlineStatus?: 'open' | 'closing_soon' | 'closed';
  includeArchived?: boolean;
  sort?: 'deadline' | 'recent' | 'title';
}

function toQuery(filters: ListingFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === '' || value === false) continue;
    params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

export const api = {
  session: () => request<{ user: PublicUser | null }>('/auth/session'),

  login: (email: string, password: string) =>
    request<{ user: PublicUser }>('/auth/session', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () => request<void>('/auth/session', { method: 'DELETE' }),

  listings: (filters: ListingFilters = {}) =>
    request<{ items: ListingDto[]; total: number }>(`/listings${toQuery(filters)}`),

  listing: (id: string) => request<{ listing: ListingDto }>(`/listings/${id}`),

  adminCreateListing: (listing: ListingInput, draftId?: string) =>
    request<{ listing: ListingDto }>('/admin/listings', {
      method: 'POST',
      body: JSON.stringify({ ...listing, ...(draftId ? { draftId } : {}) }),
    }),

  adminUpdateListing: (id: string, patch: ListingPatch) =>
    request<{ listing: ListingDto }>(`/admin/listings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  adminSources: () => request<SourcesStatusDto>('/admin/sources'),

  adminRunSources: () =>
    request<{ ran: boolean; reason: string | null; results: SourceRunSummaryDto[] }>('/admin/sources/run', {
      method: 'POST',
    }),

  assistantChat: (messages: AssistantMessage[]) =>
    request<AssistantReplyDto>('/assistant/chat', {
      method: 'POST',
      body: JSON.stringify({ messages }),
    }),

  cvReview: (listingId: string, file: CvReviewRequest, signal?: AbortSignal) =>
    request<{ review: CvReviewDto }>(`/listings/${listingId}/cv-review`, {
      method: 'POST',
      body: JSON.stringify(file),
      signal,
    }),

  adminExtract: (rawText: string, autoPublish = true) =>
    request<ExtractionOutcomeDto>('/admin/extractions', {
      method: 'POST',
      body: JSON.stringify({ rawText, autoPublish }),
    }),
};
