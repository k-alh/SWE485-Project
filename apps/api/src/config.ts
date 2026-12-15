import { config as loadEnv } from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
// apps/api/src -> apps/api
const apiRoot = path.resolve(here, '..');

loadEnv({ path: path.join(apiRoot, '.env'), quiet: true });

function intFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isProduction = nodeEnv === 'production';
const sessionSecret = process.env.SESSION_SECRET ?? '';

if (isProduction && sessionSecret.length < 32) {
  throw new Error('SESSION_SECRET must be set to at least 32 characters in production.');
}

/**
 * AI provider settings. Any OpenAI-compatible chat-completions endpoint works
 * (OpenAI itself, DeepSeek, the DevAI gateway, a local server). The key only ever
 * comes from the environment.
 *
 *   AI_PROVIDER   "openai-compatible" or "mock". Defaults to openai-compatible
 *                 when a key is present, otherwise the offline mock.
 *   AI_API_KEY    the key (OPENAI_API_KEY is still read for older setups)
 *   AI_BASE_URL   e.g. https://ai-gateway.seai-x.com/inference/v1
 *   AI_MODEL      e.g. DeepSeek-V4.1-Flash
 */
function resolveAiConfig() {
  const apiKey = (process.env.AI_API_KEY ?? process.env.OPENAI_API_KEY ?? '').trim();
  const requested = (process.env.AI_PROVIDER ?? '').trim().toLowerCase();
  const provider =
    requested === 'mock'
      ? 'mock'
      : requested === 'openai' || requested === 'openai-compatible' || (!requested && apiKey)
        ? 'openai-compatible'
        : 'mock';
  return {
    provider: provider as 'mock' | 'openai-compatible',
    apiKey,
    baseUrl: (process.env.AI_BASE_URL ?? 'https://ai-gateway.seai-x.com/inference/v1').replace(/\/+$/, ''),
    model: process.env.AI_MODEL ?? process.env.OPENAI_MODEL ?? 'DeepSeek-V4.1-Flash',
    timeoutMs: intFromEnv('AI_TIMEOUT_MS', 30000),
  };
}

/** Checked daily unless LISTING_SOURCES says otherwise. */
export const DEFAULT_SOURCES = [
  'https://siham.sa/coop',
  'https://3atabah.com/coop',
  'https://3atabah.com/gdp',
  'https://ftn.sa/opportunities',
];

/**
 * Sources Talea no longer reads. Their listings are deleted at the start of every daily
 * check, and they are skipped even if LISTING_SOURCES still names them.
 */
export const RETIRED_SOURCE_HOSTS = ['t.me', 'careers-ksa.com'];

export const config = {
  nodeEnv,
  isProduction,
  port: intFromEnv('PORT', 3000),
  databaseUrl: process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:5432/talea',
  session: {
    cookieName: 'talea_session',
    // Dev fallback keeps a fresh clone runnable; production requires a real secret.
    secret: sessionSecret || 'dev-only-insecure-secret-do-not-ship',
    ttlDays: 7,
  },
  ai: resolveAiConfig(),
  sources: {
    /**
     * Pages checked once a day for new listings (LISTING_SOURCES, comma or newline
     * separated). Unset means the default below; an empty string turns the check off.
     */
    urls: (process.env.LISTING_SOURCES ?? DEFAULT_SOURCES.join(','))
      .split(/[\s,]+/)
      .map((url) => url.trim())
      .filter((url) => /^https?:\/\//i.test(url))
      .slice(0, 10),
    cronSecret: process.env.CRON_SECRET ?? '',
    userAgent: 'TaleaBot/1.0 (student project; daily check; +https://github.com/k-alh/SWE485-Project)',
    /** Must match the schedule in vercel.json. */
    scheduleLabel: 'daily at 06:00 (Asia/Riyadh)',
  },
  seed: {
    adminEmail: process.env.SEED_ADMIN_EMAIL ?? 'admin@talea.test',
    adminPassword: process.env.SEED_ADMIN_PASSWORD ?? 'admin12345',
  },
} as const;
