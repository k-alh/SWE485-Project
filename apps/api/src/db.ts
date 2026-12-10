import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/index.js';
import { config } from './config.js';

/**
 * Prisma's query compiler is a .wasm file the generated client reads from disk at
 * runtime. Nothing imports it, so Vercel's file tracer would leave it out of the
 * function bundle. This reference makes the tracer ship it next to the client.
 */
export const QUERY_COMPILER_WASM = new URL('../generated/prisma/query_compiler_bg.wasm', import.meta.url);

/**
 * One client per process (one per warm serverless instance on Vercel). The `pg`
 * driver adapter talks to PostgreSQL directly, so there is no native Prisma engine
 * to bundle. Tests import this too, after pointing DATABASE_URL at a throwaway
 * database, so nothing in the suite touches the development data.
 */
const adapter = new PrismaPg({
  connectionString: config.databaseUrl,
  // Serverless functions should hold few connections; Neon's pooler does the rest.
  max: config.isProduction ? 3 : 10,
});

export const prisma = new PrismaClient({
  adapter,
  // Logo bytes are only read by the logo route, which selects them explicitly.
  omit: { listing: { logoData: true } },
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});
