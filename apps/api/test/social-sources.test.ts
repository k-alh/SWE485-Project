import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { BOARD_JOBS, BOARD_PAGES, boardListPage } from './fixtures/socialSources.js';

/** Job boards with JobPosting data, and retired sources, with fetch stubbed. */

const BOARD = 'https://board.example/coop';
// Retired: never fetched, and their listings are removed.
const CHANNEL = 'https://t.me/TestCoop';
const RETIRED_BOARD = 'https://careers-ksa.com/coop';

process.env.AI_PROVIDER = 'openai-compatible';
process.env.AI_API_KEY = 'test-key';
process.env.AI_BASE_URL = 'https://gateway.example/v1';
process.env.LISTING_SOURCES = `${BOARD},${CHANNEL},${RETIRED_BOARD}`;
process.env.CRON_SECRET = 'social-secret-1234567890abcdef';

let boardJobs: readonly string[] = BOARD_JOBS;
const aiRequests: string[][] = [];
const detailFetches: string[] = [];
const retiredFetches: string[] = [];

const realFetch = globalThis.fetch;
const fetchStub = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url);
  if (url.host === 'board.example') {
    if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /api/\n', { status: 200 });
    if (url.pathname === '/coop') return new Response(boardListPage(boardJobs), { status: 200 });
    if (url.pathname.startsWith('/logos/')) {
      return new Response(new Uint8Array([137, 80, 78, 71]), { status: 200, headers: { 'content-type': 'image/png' } });
    }
    detailFetches.push(url.pathname);
    const page = BOARD_PAGES[url.pathname];
    return page ? new Response(page, { status: 200 }) : new Response('not found', { status: 404 });
  }
  if (url.host === 't.me' || url.host.endsWith('careers-ksa.com')) {
    retiredFetches.push(url.toString());
    return new Response('not found', { status: 404 });
  }
  if (url.host === 'gateway.example') {
    aiRequests.push([String(init?.body ?? '')]);
    return new Response('{}', { status: 500 });
  }
  return realFetch(input, init);
});

let prisma: typeof import('../src/db.js')['prisma'];
let runSource: typeof import('../src/services/sources.js')['runSource'];
let adminId = '';

beforeAll(async () => {
  vi.stubGlobal('fetch', fetchStub);
  vi.resetModules();
  ({ prisma } = await import('../src/db.js'));
  ({ runSource } = await import('../src/services/sources.js'));
  await prisma.aiExtractionDraft.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
  adminId = (
    await prisma.user.create({ data: { name: 'Admin', email: 'admin@social.test', passwordHash: 'x', role: 'admin' } })
  ).id;
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe('parsers', () => {
  it('reads JobPosting data and the employer apply link', async () => {
    const { jobLinksOnPage, parseJobPosting, typeFromSourceUrl } = await import('../src/services/jobPostings.js');
    expect(jobLinksOnPage(boardListPage(), BOARD).slice(0, 3)).toEqual([
      'https://board.example/jobs/job-bupa',
      'https://board.example/jobs/job-acme',
      'https://board.example/jobs/job-old',
    ]);
    expect(parseJobPosting(BOARD_PAGES['/jobs/job-bupa']!, 'https://board.example/jobs/job-bupa')).toMatchObject({
      title: 'تدريب تعاوني - أداء الأعمال والتخطيط',
      organisation: 'بوبا العربية',
      logoUrl: 'https://board.example/logos/bupa.png',
      city: 'جدة',
      applyUrl: 'https://careers.bupa.example/jobs/coop-business-performance-1100093447/',
    });
    expect(parseJobPosting('<html><body>no data</body></html>', BOARD)).toBeNull();
    expect(typeFromSourceUrl('https://careers-ksa.com/coop')).toBe('coop');
    expect(typeFromSourceUrl('https://careers-ksa.com/fresh-grads')).toBe('gdp');
  });

  it('matches the same apply link across sources, ignoring tracking', async () => {
    const { comparableUrl } = await import('../src/services/sources.js');
    expect(comparableUrl('https://jobs.acme.example/apply/42?utm_source=board')).toBe(
      comparableUrl('https://www.jobs.acme.example/apply/42/'),
    );
    expect(comparableUrl('https://a.example/jobs?id=1')).not.toBe(comparableUrl('https://a.example/jobs?id=2'));
  });
});

describe('job board import', () => {
  it('imports each job from its structured data, without the AI', async () => {
    const summary = await runSource(BOARD, adminId);
    expect(summary).toMatchObject({ ok: true, error: null, found: 11, published: 3 });
    expect(aiRequests).toHaveLength(0);

    const bupa = await prisma.listing.findFirst({ where: { organisation: 'بوبا العربية' } });
    expect(bupa).toMatchObject({
      type: 'coop',
      city: 'Jeddah',
      deadline: null,
      registrationClosed: false,
      applyUrl: 'https://careers.bupa.example/jobs/coop-business-performance-1100093447/',
      logoType: 'image/png',
    });
    expect(bupa!.description).toContain('أداء الأعمال والتخطيط');
    expect(bupa!.description).not.toContain('<p>');

    expect(await prisma.listing.findFirst({ where: { organisation: 'Acme Arabia' } })).toMatchObject({ city: 'Khobar' });
    // Past the board's own expiry: imported, but closed; no city means anywhere in Saudi Arabia.
    expect(await prisma.listing.findFirst({ where: { organisation: 'شركة قديمة' } })).toMatchObject({
      registrationClosed: true,
      city: 'Saudi Arabia',
    });
  });

  it('does not fetch known jobs again, and closes jobs that left the board', async () => {
    detailFetches.length = 0;
    boardJobs = BOARD_JOBS.filter((id) => id !== 'job-acme');
    const summary = await runSource(BOARD, adminId);
    expect(summary).toMatchObject({ ok: true, published: 0, updated: 1 });
    // Only the confirming first page and the pages that are still unknown (the 404s).
    expect(detailFetches.filter((path) => BOARD_JOBS.some((id) => path.endsWith(id)))).toEqual(['/jobs/job-bupa']);
    expect(await prisma.listing.findFirst({ where: { organisation: 'Acme Arabia' } })).toMatchObject({
      registrationClosed: true,
    });
    expect(await prisma.listing.count()).toBe(3);
    boardJobs = BOARD_JOBS;
  });
});

describe('retired sources (Telegram channels, careers-ksa.com)', () => {
  it('does not read a retired source, even when it is configured', async () => {
    expect(await runSource(CHANNEL, adminId)).toMatchObject({ ok: false, error: 'This source is retired and no longer read' });
    expect(await runSource(RETIRED_BOARD, adminId)).toMatchObject({ ok: false });
    expect(retiredFetches).toEqual([]);
  });

  it('removes their listings, and publishes again a copy that was archived in favour of one', async () => {
    const base = { type: 'coop', city: 'Riyadh', description: 'Cooperative training placement for students.', isActive: true };
    const fromChannel = await prisma.listing.create({
      data: { ...base, title: 'EY co-op', organisation: 'EY', dedupeKey: 'retired-1', sourceKey: 't.me/TestCoop/1', sourceUrl: 'https://t.me/TestCoop/1' },
    });
    await prisma.listing.create({
      data: {
        ...base,
        title: 'Bupa co-op',
        organisation: 'Bupa',
        dedupeKey: 'retired-2',
        sourceKey: 'careers-ksa.com/jobs/bupa',
        sourceUrl: 'https://careers-ksa.com/jobs/bupa',
      },
    });
    const copy = await prisma.listing.create({
      data: { ...base, title: 'EY co-op (other source)', organisation: 'EY', dedupeKey: 'retired-3', isActive: false, duplicateOf: fromChannel.id },
    });

    const { removeRetiredListings } = await import('../src/services/sources.js');
    expect(await removeRetiredListings()).toBe(2);
    expect(await prisma.listing.count({ where: { OR: [{ sourceKey: { startsWith: 't.me/' } }, { sourceKey: { startsWith: 'careers-ksa.com/' } }] } })).toBe(0);
    expect(await prisma.listing.findUnique({ where: { id: copy.id } })).toMatchObject({ isActive: true, duplicateOf: null });
  });

  it('runs every source but the retired ones from the daily check', async () => {
    const { runAllSources } = await import('../src/services/sources.js');
    const result = await runAllSources();
    expect(result.results.map((item) => item.source)).toEqual([BOARD]);
    expect(result.results.every((item) => item.ok)).toBe(true);
    expect(retiredFetches).toEqual([]);
  });
});
