import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/index.js';
import { config } from './config.js';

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
