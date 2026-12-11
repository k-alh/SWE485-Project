import type { FastifyRequest } from 'fastify';
import { HttpError } from './errors.js';

/**
 * A small fixed-window limit per IP address for the public AI endpoints. It lives in
 * memory, so each server instance counts on its own: it slows abuse and runaway costs
 * rather than stopping a determined caller (ADR 0008).
 */
export function createRateLimit(options: { max: number; windowMs: number; message: string }) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return function check(request: FastifyRequest): void {
    const now = Date.now();
    if (hits.size > 5000) {
      for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
    }

    const key = request.ip || 'unknown';
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + options.windowMs });
      return;
    }

    entry.count += 1;
    if (entry.count > options.max) {
      throw new HttpError(429, 'RATE_LIMITED', options.message, {
        retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000),
      });
    }
  };
}
