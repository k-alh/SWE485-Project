import { spawnSync } from 'node:child_process';

/**
 * Runs on every Vercel build of the api service:
 *  1. applies the Prisma schema to the production database, and
 *  2. seeds demo data only when the database has no listings yet.
 *
 * Schema changes use the direct (unpooled) connection when the Neon integration
 * provides one; the running app keeps using the pooled DATABASE_URL.
 */
const databaseUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error(
    'DATABASE_URL is not set. Connect a Postgres database (e.g. Neon from the Vercel Marketplace) ' +
      'to this project, then redeploy.',
  );
  process.exit(1);
}

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const env = { ...process.env, DATABASE_URL: databaseUrl };

const push = spawnSync(npx, ['prisma', 'db', 'push', '--skip-generate'], {
  env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
if (push.status !== 0) process.exit(push.status ?? 1);

const seed = spawnSync(npx, ['tsx', 'src/seed.ts'], {
  env: { ...env, SEED_IF_EMPTY: '1' },
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
process.exit(seed.status ?? 1);
