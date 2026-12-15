import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  ATABAH_COOP,
  ATABAH_GDP,
  FTN_ITEMS,
  atabahFile,
  ftnCities,
  ftnDetail,
  ftnListPage,
} from './fixtures/feeds.js';
import type { AtabahFixture, FtnFixture } from './fixtures/feeds.js';

/** 3atabah.com data files and ftn.sa's API, with fetch stubbed. */

const ATABAH_COOP_PAGE = 'https://3atabah.com/coop';
const ATABAH_GDP_PAGE = 'https://3atabah.com/gdp';
const FTN_PAGE = 'https://ftn.sa/opportunities';

process.env.LISTING_SOURCES = `${ATABAH_COOP_PAGE},${ATABAH_GDP_PAGE},${FTN_PAGE}`;
process.env.AI_PROVIDER = 'mock';

let coopEntries: readonly AtabahFixture[] = ATABAH_COOP;
let ftnItems: readonly FtnFixture[] = FTN_ITEMS;
const ftnDetailFetches: number[] = [];

const realFetch = globalThis.fetch;
const fetchStub = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url);
  if (url.host === '3atabah.com') {
    if (url.pathname === '/robots.txt') return new Response('# content signals only\n', { status: 200 });
    if (url.pathname === '/data/coop.js') return new Response(atabahFile('coop', coopEntries), { status: 200 });
    if (url.pathname === '/data/gdp.js') return new Response(atabahFile('gdp', ATABAH_GDP), { status: 200 });
    return new Response('not found', { status: 404 });
  }
  if (url.host === 'logos.example') {
    return new Response(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), { status: 200, headers: { 'content-type': 'image/png' } });
  }
  if (url.host === 'api.ftn.sa') {
    if (url.pathname === '/api/Lookups/cities') return new Response(ftnCities(), { status: 200 });
    if (url.pathname === '/api/Opportunities/GetNewestOpportunities') {
      return new Response(ftnListPage(ftnItems, Number(url.searchParams.get('pageNumber') ?? '1')), { status: 200 });
    }
    const detail = url.pathname.match(/^\/api\/Opportunities\/GetOpportunity\/(\d+)$/);
    if (detail) {
      ftnDetailFetches.push(Number(detail[1]));
      const item = FTN_ITEMS.find((entry) => entry.id === Number(detail[1]));
      return item ? new Response(ftnDetail(item), { status: 200 }) : new Response('{}', { status: 404 });
    }
    return new Response('not found', { status: 404 });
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
    await prisma.user.create({ data: { name: 'Admin', email: 'admin@feeds.test', passwordHash: 'x', role: 'admin' } })
  ).id;
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe('feed readers', () => {
  it('reads the closing date in English, Arabic and numeric forms', async () => {
    const { closingDate, parseLooseDate } = await import('../src/services/feeds.js');
    expect(closingDate('* **إغلاق التقديم (Closing Date):** 31 December 2026')).toBe('2026-12-31');
    expect(closingDate('Opened: 10/11/2026\nCloses: 30/11/2026')).toBe('2026-11-30');
    expect(closingDate('آخر موعد للتقديم: 30 نوفمبر 2026 🗓️')).toBe('2026-11-30');
    expect(closingDate('Closes: 2026/12/31')).toBe('2026-12-31');
    expect(parseLooseDate('٥ يناير ٢\u0660٢٧')).toBe('2027-01-05');
    expect(closingDate('2026/01/01 -2026/12/31')).toBe('2026-12-31');
    expect(closingDate('October')).toBeNull();
  });

  it('reads a 3atabah data file without running it', async () => {
    const { parseAtabahFile, atabahDataUrl, atabahOrganisation } = await import('../src/services/feeds.js');
    expect(parseAtabahFile(atabahFile('coop', ATABAH_COOP))).toHaveLength(ATABAH_COOP.length);
    expect(parseAtabahFile('window.x = alert(1);')).toEqual([]);
    expect(atabahDataUrl('https://3atabah.com/gdp')).toEqual({ url: 'https://3atabah.com/data/gdp.js', type: 'gdp' });
    expect(atabahDataUrl('https://example.com/coop')).toBeNull();
    expect(atabahOrganisation('\u200fKAPSARC | مركز الملك عبدالله للدراسات والبحوث البترولية')).toBe('مركز الملك عبدالله للدراسات والبحوث البترولية');
    expect(atabahOrganisation('Mozn')).toBe('Mozn');
    expect(atabahOrganisation('General Court of Audit l الديوان العام للمحاسبة')).toBe('الديوان العام للمحاسبة');
    const { cleanLink } = await import('../src/services/feeds.js');
    expect(cleanLink('Training@Kedan.com.sa')).toBe('mailto:training@kedan.com.sa');
    expect(cleanLink('https://jobs.example/apply?fbclid=x&id=4')).toBe('https://jobs.example/apply?id=4');
    expect(cleanLink('javascript:alert(1)')).toBeNull();
  });

  it('finds the organisation in an ftn title', async () => {
    const { splitFtnTitle } = await import('../src/services/feeds.js');
    expect(splitFtnTitle('Co-op Trainee (Civil Engineering) at Parsons (Riyadh)')).toEqual({
      organisation: 'Parsons',
      title: 'Co-op Trainee (Civil Engineering)',
    });
    expect(splitFtnTitle('Content Trainee – Tamheer Program | Nice One').organisation).toBe('Nice One');
    expect(splitFtnTitle('برنامج التدريب التعاوني في شركة المياه الوطنية 2027').organisation).toBe('شركة المياه الوطنية');
    expect(splitFtnTitle('برنامج تطوير الخريجين في الأمن السيبراني من الأكاديمية المالية').organisation).toBe('الأكاديمية المالية');
    expect(splitFtnTitle('Data and AI Co-op Program 2027 – moneymoon').organisation).toBe('moneymoon');
    expect(splitFtnTitle('2027 Internships at Amazon in Saudi Arabia (Riyadh, Jeddah & Dammam)').organisation).toBe('Amazon');
    // "KSA" is a place, not an organisation.
    expect(splitFtnTitle('Savills Graduate Trainee - KSA (Tamheer Internships)').organisation).toBeNull();
  });
});

describe('3atabah.com import', () => {
  it('publishes the open entries only, with the Arabic name, closing date and logo', async () => {
    const summary = await runSource(ATABAH_COOP_PAGE, adminId);
    // Alinma and Doolab are open; the closed ones and the one past its closing date are not added.
    expect(summary).toMatchObject({ ok: true, error: null, found: 2, published: 2 });

    const alinma = await prisma.listing.findFirst({ where: { organisation: 'بنك الإنماء' } });
    expect(alinma).toMatchObject({
      title: 'التدريب التعاوني في بنك الإنماء',
      type: 'coop',
      city: 'Saudi Arabia',
      registrationClosed: false,
      applyUrl: 'https://career.alinma.example/jobs/details/6988',
      logoType: 'image/png',
      sourceUrl: ATABAH_COOP_PAGE,
    });
    expect(alinma!.deadline!.toISOString().slice(0, 10)).toBe('2099-12-31');
    expect(alinma!.description).toContain('برنامج التدريب التعاوني');
    expect(alinma!.description).not.toContain('**');
    expect(alinma!.description).not.toContain('رابط الإعلان');
    expect(alinma!.description).toContain('التخصصات: علوم الحاسب، المالية.');

    // No notes: a short description is written from what is known.
    const doolab = await prisma.listing.findFirst({ where: { organisation: 'دولاب' } });
    expect(doolab).toMatchObject({ city: 'Riyadh' });
    expect(doolab!.description.length).toBeGreaterThanOrEqual(20);

    expect(await prisma.listing.findFirst({ where: { organisation: { in: ['شركة سابقة', 'شركة متأخرة'] } } })).toBeNull();
    // Mentions Tamheer: never added.
    expect(await prisma.listing.findFirst({ where: { organisation: 'ميسر' } })).toBeNull();
  });

  it('reads graduate programmes from the gdp file', async () => {
    const summary = await runSource(ATABAH_GDP_PAGE, adminId);
    expect(summary).toMatchObject({ ok: true, published: 1 });
    expect(await prisma.listing.findFirst({ where: { organisation: 'Mozn' } })).toMatchObject({
      type: 'gdp',
      title: 'Himmah (Software Engineer/Data Scientist) — Mozn',
      deadline: null,
    });
  });

  it('refreshes known entries on the next run and closes the ones that left the file', async () => {
    coopEntries = ATABAH_COOP.filter((entry) => !entry.Company.startsWith('Doolab'));
    const summary = await runSource(ATABAH_COOP_PAGE, adminId);
    expect(summary).toMatchObject({ ok: true, published: 0 });
    expect(await prisma.listing.findFirst({ where: { organisation: 'دولاب' } })).toMatchObject({ registrationClosed: true });
    expect(await prisma.listing.count({ where: { sourceKey: { startsWith: '3atabah.com/coop/' } } })).toBe(2);
    coopEntries = ATABAH_COOP;
  });
});

describe('ftn.sa import', () => {
  it('publishes its co-op and graduate programmes only, reading each one once', async () => {
    const summary = await runSource(FTN_PAGE, adminId);
    expect(summary).toMatchObject({ ok: true, error: null, found: 3, published: 2 });
    // Jobs, events, Tamheer and the one already past its deadline are never fetched in full.
    expect(ftnDetailFetches.sort()).toEqual([10570, 10574]);

    expect(await prisma.listing.findUnique({ where: { sourceKey: 'ftn.sa/10574' } })).toMatchObject({
      organisation: 'Parsons',
      title: 'Co-op Trainee (Civil Engineering & Architectural Engineering)',
      type: 'coop',
      city: 'Riyadh',
      applyUrl: 'https://parsons.wd5.example/job/R189613',
      sourceUrl: 'https://ftn.sa/opportunity/10574',
    });
    const gosi = await prisma.listing.findUnique({ where: { sourceKey: 'ftn.sa/10570' } });
    expect(gosi).toMatchObject({ organisation: 'المؤسسة العامة للتأمينات الاجتماعية', type: 'gdp' });
    expect(gosi!.deadline!.toISOString().slice(0, 10)).toBe('2099-01-14');
    expect(gosi!.description).toContain('Saudi national');
    expect(gosi!.description).not.toContain('<p>');

    // Past its deadline: not added.
    expect(await prisma.listing.findUnique({ where: { sourceKey: 'ftn.sa/10565' } })).toBeNull();
  });

  it('does not fetch known ones again, and closes those that left the list', async () => {
    ftnDetailFetches.length = 0;
    ftnItems = FTN_ITEMS.filter((item) => item.id !== 10574);
    const summary = await runSource(FTN_PAGE, adminId);
    expect(summary).toMatchObject({ ok: true, published: 0 });
    expect(ftnDetailFetches).toEqual([]);
    expect(await prisma.listing.findUnique({ where: { sourceKey: 'ftn.sa/10574' } })).toMatchObject({ registrationClosed: true });
    ftnItems = FTN_ITEMS;
  });
});

describe('excluded programmes', () => {
  it('removes imported Tamheer listings and keeps one the admin added by hand', async () => {
    const base = { type: 'coop', city: 'Riyadh', description: 'Training placement for students in Riyadh.', isActive: true };
    await prisma.listing.create({
      data: { ...base, title: 'HR Trainee – Tamheer Program', organisation: 'Chalhoub', dedupeKey: 'tamheer-1', sourceKey: 'ftn.sa/1', sourceUrl: 'https://ftn.sa/opportunity/1' },
    });
    await prisma.listing.create({
      data: { ...base, title: 'تدريب تعاوني', organisation: 'زد', description: 'تدريب تعاوني وتطوعي وبرنامج تمهير.', dedupeKey: 'tamheer-2', sourceKey: '3atabah.com/coop/x', sourceUrl: 'https://3atabah.com/coop' },
    });
    const byHand = await prisma.listing.create({ data: { ...base, title: 'Tamheer by the admin', organisation: 'Admin Co', dedupeKey: 'tamheer-3' } });

    const { removeExcludedListings, mentionsExcluded } = await import('../src/services/sources.js');
    expect(mentionsExcluded('Content Trainee – TAMHEER Program')).toBe(true);
    expect(mentionsExcluded('برنامج التدريب التعاوني')).toBe(false);
    expect(await removeExcludedListings()).toBe(2);
    expect(await prisma.listing.findUnique({ where: { id: byHand.id } })).not.toBeNull();
  });
});
