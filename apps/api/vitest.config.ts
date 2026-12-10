import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:5432/talea_test',
      SESSION_SECRET: 'test-secret-that-is-long-enough-1234',
      AI_PROVIDER: 'mock',
      AI_API_KEY: '',
    },
  },
});
