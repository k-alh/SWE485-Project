import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { buildApp } from '../src/app.js';
import { prisma } from '../src/db.js';
import { hashPassword } from '../src/auth.js';

// A 1×1 PNG.
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

let app: FastifyInstance;
let cookie = '';

function cookieFrom(response: LightMyRequestResponse): string {
  const raw = response.headers['set-cookie'];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value ? String(value).split(';')[0] ?? '' : '';
}

async function createListing(overrides: Record<string, unknown> = {}): Promise<string> {
  const response = await app.inject({
    method: 'POST',
    url: '/api/admin/listings',
    headers: { cookie },
    payload: {
      title: 'Marketing internship',
      organisation: 'Nahdi Medical',
      type: 'coop',
      city: 'Jeddah',
      description: 'Cooperative training placement in the marketing team.',
      deadline: null,
      ...overrides,
    },
  });
  expect(response.statusCode).toBe(201);
  return response.json().listing.id as string;
}

function patch(id: string, payload: Record<string, unknown>) {
  return app.inject({ method: 'PATCH', url: `/api/admin/listings/${id}`, headers: { cookie }, payload });
}

async function adminItem(id: string) {
  const response = await app.inject({ method: 'GET', url: '/api/listings?includeArchived=true', headers: { cookie } });
  return response.json().items.find((item: { id: string }) => item.id === id);
}

beforeAll(async () => {
  await prisma.aiExtractionDraft.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
  await prisma.user.create({
    data: { name: 'Admin', email: 'admin@test.local', passwordHash: await hashPassword('admin12345'), role: 'admin' },
  });
  app = await buildApp();
  await app.ready();
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/session',
    payload: { email: 'admin@test.local', password: 'admin12345' },
  });
  cookie = cookieFrom(response);
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

describe('listing logos (admin)', () => {
  it('stores an uploaded logo and serves it to everyone', async () => {
    const id = await createListing({ title: 'Logo upload listing' });
    const response = await patch(id, { logo: { type: 'image/png', data: PNG } });
    expect(response.statusCode).toBe(200);
    const logoUrl = response.json().listing.logoUrl as string;
    expect(logoUrl).toMatch(new RegExp(`^/api/listings/${id}/logo`));

    const logo = await app.inject({ method: 'GET', url: logoUrl });
    expect(logo.statusCode).toBe(200);
    expect(logo.headers['content-type']).toBe('image/png');
  });

  it('refuses a logo whose bytes are not the image type it claims', async () => {
    const id = await createListing({ title: 'Fake logo listing' });
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64');
    expect((await patch(id, { logo: { type: 'image/png', data: svg } })).statusCode).toBe(400);
    expect((await patch(id, { logo: { type: 'image/svg+xml', data: svg } })).statusCode).toBe(400);
  });

  it('removes a logo for good, so the daily check does not bring the source logo back', async () => {
    const id = await createListing({ title: 'Removed logo listing' });
    await patch(id, { logo: { type: 'image/png', data: PNG } });
    const response = await patch(id, { logo: null });
    expect(response.json().listing.logoUrl).toBeNull();
    const row = await prisma.listing.findUnique({ where: { id }, select: { logoType: true, logoData: true } });
    expect(row).toEqual({ logoType: 'removed', logoData: null });
    expect((await app.inject({ method: 'GET', url: `/api/listings/${id}/logo` })).statusCode).toBe(404);
  });

  it('refuses logo changes without an admin session', async () => {
    const id = await createListing({ title: 'Guarded logo listing' });
    const response = await app.inject({
      method: 'PATCH',
      url: `/api/admin/listings/${id}`,
      payload: { logo: { type: 'image/png', data: PNG } },
    });
    expect(response.statusCode).toBe(401);
  });
});

describe('duplicate decisions (admin)', () => {
  it('shows the admin where each listing came from, and nothing of it to the public', async () => {
    const id = await createListing({ title: 'Source label listing' });
    await prisma.listing.update({ where: { id }, data: { sourceUrl: 'https://www.siham.sa/coop/42' } });
    expect((await adminItem(id)).admin).toEqual({ source: 'siham.sa', duplicateOf: null, notDuplicateOf: [] });

    const publicList = await app.inject({ method: 'GET', url: '/api/listings' });
    expect(publicList.json().items.some((item: Record<string, unknown>) => 'admin' in item)).toBe(false);
  });

  it('archives the copy and gives the kept listing what it lacked', async () => {
    const kept = await createListing({ title: 'Marketing internship (kept)' });
    const copy = await createListing({ title: 'Marketing internship (copy)', organisation: 'Al-Nahdi', deadline: '2099-03-01' });
    await prisma.listing.update({
      where: { id: copy },
      data: { applyUrl: 'https://careers.nahdi.sa/coop', logoData: Buffer.from(PNG, 'base64'), logoType: 'image/png' },
    });

    const response = await patch(copy, { mergeInto: kept });
    expect(response.statusCode).toBe(200);
    expect(response.json().listing).toMatchObject({ isActive: false, admin: { duplicateOf: kept } });

    const keptItem = await adminItem(kept);
    expect(keptItem).toMatchObject({ isActive: true, applyUrl: 'https://careers.nahdi.sa/coop', deadline: '2099-03-01' });
    expect(keptItem.logoUrl).not.toBeNull();

    const publicIds = (await app.inject({ method: 'GET', url: '/api/listings' })).json().items.map((item: { id: string }) => item.id);
    expect(publicIds).toContain(kept);
    expect(publicIds).not.toContain(copy);

    // Restored by hand: it was not a copy after all.
    const restored = await patch(copy, { isActive: true });
    expect(restored.json().listing).toMatchObject({ isActive: true, admin: { duplicateOf: null } });
  });

  it('remembers a pair marked as different, once', async () => {
    const first = await createListing({ title: 'HR internship' });
    const second = await createListing({ title: 'HR internship, Jeddah' });
    await patch(first, { notDuplicateOf: second });
    const again = await patch(first, { notDuplicateOf: second });
    expect(again.statusCode).toBe(200);
    expect(again.json().listing.admin.notDuplicateOf).toEqual([second]);
  });

  it('refuses a decision about itself, mixed with other changes, or about a missing listing', async () => {
    const id = await createListing({ title: 'Lonely listing' });
    const other = await createListing({ title: 'Another listing' });
    expect((await patch(id, { mergeInto: id })).statusCode).toBe(400);
    expect((await patch(id, { mergeInto: other, title: 'Renamed listing' })).statusCode).toBe(400);
    expect((await patch(id, { mergeInto: other, notDuplicateOf: other })).statusCode).toBe(400);
    expect((await patch(id, { mergeInto: 'missing-id' })).statusCode).toBe(404);
  });
});
