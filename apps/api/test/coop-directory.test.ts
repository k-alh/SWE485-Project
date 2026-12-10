import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { DETAIL_PAGES, LIST_PAGE, LOGO_PNG } from './fixtures/coopDirectory.js';

/** The CO-OP directory reader, from parsing to the catalogue, with fetch stubbed. */

const SOURCE = 'https://dir.example/coop';

process.env.AI_PROVIDER = 'mock';
process.env.AI_API_KEY = '';
process.env.LISTING_SOURCES = SOURCE;
process.env.CRON_SECRET = 'directory-secret-1234567890';

const NOW = new Date('2026-12-10T09:00:00Z');

describe('directory parsing', () => {
  it('reads Arabic dates and badges', async () => {
    const { deadlineFromBadge, isClosedBadge, parseArabicDate } = await import('../src/services/coopDirectory.js');
    expect(parseArabicDate('التقديم مفتوح حتى 30 ديسمبر 2026')).toBe('2026-12-30');
    expect(parseArabicDate('حتى ٧ فبراير ٢٠٢٧')).toBe('2027-02-07');
    expect(deadlineFromBadge('آخر يوم اليوم', NOW)).toBe('2026-12-10');
    expect(deadlineFromBadge('باقي 41 يومًا', NOW)).toBe('2027-01-20');
    expect(deadlineFromBadge('باقي يومين', NOW)).toBe('2026-12-12');
    expect(deadlineFromBadge('التسجيل مفتوح', NOW)).toBeNull();
    expect(isClosedBadge('انتهى التسجيل')).toBe(true);
  });

  it('finds every organisation card and ignores other links', async () => {
    const { parseDirectoryPage } = await import('../src/services/coopDirectory.js');
    const cards = parseDirectoryPage(LIST_PAGE, SOURCE);
    expect(cards.map((card) => card.path)).toEqual([
      '/coop/pinsent-masons-coop',
      '/coop/elm-coop',
      '/coop/qiddiya-playfuture-coop',
      '/coop/kacst-coop',
    ]);
    expect(cards[1]).toMatchObject({
      organisation: 'شركة علم',
      logoUrl: 'https://dir.example/media/orgs/c-elm-sa.png',
      status: 'باقي 41 يومًا',
    });
  });

  it('takes the official application link, never a link back to the directory', async () => {
    const { parseDirectoryDetail, parseDirectoryPage } = await import('../src/services/coopDirectory.js');
    const cards = parseDirectoryPage(LIST_PAGE, SOURCE);
    const elm = parseDirectoryDetail(DETAIL_PAGES['/coop/elm-coop']!, 'https://dir.example/coop/elm-coop', cards[1]!, NOW);
    expect(elm).toMatchObject({
      organisation: 'شركة علم',
      title: 'برامج التدريب التعاوني في علم',
      city: 'الرياض',
      deadline: '2027-01-20',
      registrationClosed: false,
      applyUrl: 'https://career.elm.sa/elm/go/Coop-Trainee-and-Training-Programs/7792200/',
    });

    const qiddiya = parseDirectoryDetail(
      DETAIL_PAGES['/coop/qiddiya-playfuture-coop']!,
      'https://dir.example/coop/qiddiya-playfuture-coop',
      cards[2]!,
      NOW,
    );
    expect(qiddiya.deadline).toBeNull();
    expect(qiddiya.registrationClosed).toBe(false);
    // The fuller introduction under the header wins over the one-line card text.
    expect(qiddiya.description).toContain('برنامج تطوير الخريجين');

    const kacst = parseDirectoryDetail(DETAIL_PAGES['/coop/kacst-coop']!, 'https://dir.example/coop/kacst-coop', cards[3]!, NOW);
    expect(kacst).toMatchObject({ registrationClosed: true, deadline: null, city: 'الرياض' });
  });
});

describe('directory import', () => {
  let app: FastifyInstance;
  let prisma: typeof import('../src/db.js')['prisma'];

  beforeAll(async () => {
    const realFetch = globalThis.fetch;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url);
        if (url.host === 'dir.example') {
          if (url.pathname === '/robots.txt') return new Response('User-agent: *\nAllow: /\n', { status: 200 });
          if (url.pathname === '/coop') return new Response(LIST_PAGE, { status: 200 });
          if (url.pathname.startsWith('/media/')) {
            return new Response(LOGO_PNG, { status: 200, headers: { 'content-type': 'image/png' } });
          }
          const page = DETAIL_PAGES[url.pathname];
          return page ? new Response(page, { status: 200 }) : new Response('nope', { status: 404 });
        }
        return realFetch(input, init);
      }),
    );
    vi.resetModules();
    ({ prisma } = await import('../src/db.js'));
    const { buildApp } = await import('../src/app.js');

    await prisma.statusEvent.deleteMany();
    await prisma.trackerEntry.deleteMany();
    await prisma.aiExtractionDraft.deleteMany();
    await prisma.listing.deleteMany();
    app = await buildApp({ logger: false });
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllGlobals();
  });

  const run = () =>
    app.inject({
      method: 'GET',
      url: '/api/cron/sources',
      headers: { authorization: 'Bearer directory-secret-1234567890' },
    });

  it('imports every organisation without needing the AI', async () => {
    const response = await run();
    expect(response.statusCode).toBe(200);
    expect(response.json().results[0]).toMatchObject({ ok: true, found: 4, published: 4, updated: 0 });

    const listings = await app.inject({ method: 'GET', url: '/api/listings' });
    const items = listings.json().items as Array<Record<string, unknown>>;
    const elm = items.find((item) => item.organisation === 'شركة علم')!;
    expect(elm).toMatchObject({
      type: 'coop',
      city: 'Riyadh',
      deadline: '2027-01-20',
      registrationClosed: false,
      applyUrl: 'https://career.elm.sa/elm/go/Coop-Trainee-and-Training-Programs/7792200/',
      eligibilityYears: [],
    });
    expect(elm.logoUrl).toMatch(/^\/api\/listings\/.+\/logo\?v=\d+$/);

    // Nothing in what students see points back at the directory.
    expect(JSON.stringify(items)).not.toContain('dir.example');

    const qiddiya = items.find((item) => item.organisation === 'شركة القدية للاستثمار')!;
    expect(qiddiya).toMatchObject({ deadline: null, registrationClosed: false });

    const closed = await app.inject({ method: 'GET', url: '/api/listings?deadlineStatus=closed' });
    expect(closed.json().items.map((item: { organisation: string }) => item.organisation)).toContain(
      'مدينة الملك عبدالعزيز للعلوم والتقنية (كاكست)',
    );
  });

  it('serves the stored logo', async () => {
    const listing = await prisma.listing.findFirst({ where: { organisation: 'شركة علم' } });
    const response = await app.inject({ method: 'GET', url: `/api/listings/${listing!.id}/logo` });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('image/png');
    expect(response.rawPayload.length).toBe(LOGO_PNG.length);
  });

  it('refreshes existing entries on the next run instead of duplicating them', async () => {
    const elm = await prisma.listing.findFirst({ where: { organisation: 'شركة علم' } });
    await prisma.listing.update({ where: { id: elm!.id }, data: { isActive: false } });

    const response = await run();
    expect(response.json().results[0]).toMatchObject({ ok: true, published: 0, updated: 4 });
    expect(await prisma.listing.count()).toBe(4);
    // The admin's archive decision survives the refresh.
    expect((await prisma.listing.findUnique({ where: { id: elm!.id } }))?.isActive).toBe(false);
  });
});
