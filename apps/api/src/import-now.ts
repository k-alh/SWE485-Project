/**
 * Runs the daily source check once, outside the schedule. Used at the end of each
 * Vercel build so a fresh deployment is never empty; failures are reported but never
 * fail the build (the schedule and the admin's "فحص الآن" button retry later).
 */
import { prisma } from './db.js';
import { runAllSources } from './services/sources.js';

try {
  const result = await runAllSources();
  if (!result.ran) console.log(`Source import skipped: ${result.reason}`);
  for (const source of result.results) {
    console.log(
      source.ok
        ? `Imported ${source.source}: found ${source.found}, added ${source.published}, updated ${source.updated}, skipped ${source.skipped}`
        : `Could not import ${source.source}: ${source.error}`,
    );
  }
} catch (error) {
  console.warn('Source import failed:', error instanceof Error ? error.message : error);
} finally {
  await prisma.$disconnect();
}
