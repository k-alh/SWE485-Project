/**
 * Seed: creates the admin account only. Talea has no demo listings; every listing
 * comes from the daily source check or is added by the admin.
 */
import { hashPassword } from './auth.js';
import { config } from './config.js';
import { prisma } from './db.js';

async function ensureAdmin(input: { email: string; password: string; name: string }): Promise<void> {
  // Created once; a later deploy never resets a password the admin has changed.
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) return;
  await prisma.user.create({
    data: {
      email: input.email,
      name: input.name,
      role: 'admin',
      passwordHash: await hashPassword(input.password),
    },
  });
}

async function main(): Promise<void> {
  // A hosted deployment must not create an admin with the password printed in the README.
  if (process.env.VERCEL && !process.env.SEED_ADMIN_PASSWORD) {
    throw new Error(
      'Set SEED_ADMIN_PASSWORD (and optionally SEED_ADMIN_EMAIL) in the Vercel project settings before the first deploy.',
    );
  }

  await ensureAdmin({
    email: config.seed.adminEmail,
    password: config.seed.adminPassword,
    name: 'Talea Admin',
  });

  console.log(`Seed complete: admin ${config.seed.adminEmail} is ready.`);
  if (!process.env.VERCEL) console.log(`Admin: ${config.seed.adminEmail} / ${config.seed.adminPassword}`);
  console.log('Listings come from the daily source check (or run it now from the admin page).');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
