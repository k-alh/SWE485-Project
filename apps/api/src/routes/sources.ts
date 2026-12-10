import { timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { SourcesStatusDto } from '@talea/shared';
import { requireAdmin } from '../auth.js';
import { config } from '../config.js';
import { HttpError, unauthorized } from '../errors.js';
import { aiConfigured } from '../services/extractor.js';
import { recentSourceItems, runAllSources } from '../services/sources.js';

function secretMatches(header: string | undefined, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header ?? '');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function sourceRoutes(app: FastifyInstance): Promise<void> {
  /** Called once a day by the Vercel schedule in vercel.json. */
  app.get('/api/cron/sources', async (request) => {
    const secret = config.sources.cronSecret;
    if (!secret) {
      throw new HttpError(503, 'CRON_NOT_CONFIGURED', 'Set CRON_SECRET to enable the daily source check.');
    }
    if (!secretMatches(request.headers.authorization, secret)) throw unauthorized();

    const result = await runAllSources();
    request.log.info({ result }, 'daily source check finished');
    return result;
  });

  /** Lets an admin run the check now instead of waiting for the schedule. */
  app.post('/api/admin/sources/run', async (request) => {
    await requireAdmin(request);
    return runAllSources();
  });

  app.get('/api/admin/sources', async (request): Promise<SourcesStatusDto> => {
    await requireAdmin(request);
    return {
      sources: config.sources.urls,
      aiConfigured: aiConfigured(),
      schedule: config.sources.scheduleLabel,
      recent: await recentSourceItems(),
    };
  });
}
