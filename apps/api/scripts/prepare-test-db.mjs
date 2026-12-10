import { spawnSync } from 'node:child_process';

// Tests run against a throwaway PostgreSQL database. Locally that is the
// docker/postgres default below; CI sets TEST_DATABASE_URL to its service container.
const testUrl =
  process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:5432/talea_test';

if (process.env.SKIP_TEST_DB_PUSH === '1') process.exit(0);

const command = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const result = spawnSync(
  command,
  ['prisma', 'db', 'push', '--skip-generate', '--force-reset'],
  {
    env: { ...process.env, DATABASE_URL: testUrl },
    stdio: 'inherit',
    shell: process.platform === 'win32',
  },
);

process.exit(result.status ?? 1);
