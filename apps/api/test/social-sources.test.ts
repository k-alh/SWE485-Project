import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  BOARD_JOBS,
  BOARD_PAGES,
  TELEGRAM_PAGE,
  boardListPage,
  telegramAnswer,
} from './fixtures/socialSources.js';

/** Job boards with JobPosting data and public Telegram channels, with fetch stubbed. */

const BOARD = 'https://board.example/coop';
const CHANNEL = 'https://t.me/TestCoop';

process.env.AI_PROVIDER = 'openai-compatible';
process.env.AI_API_KEY = 'test-key';
process.env.AI_BASE_URL = 'https://gateway.example/v1';
process.env.LISTING_SOURCES = `${BOARD},${CHANNEL}`;
process.env.CRON_SECRET = 'social-secret-1234567890abcdef';

let boardJobs: readonly string[] = BOARD_JOBS;
const aiRequests: string[][] = [];
const detailFetches: string[] = [];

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
  if (url.host === 't.me') {
    if (url.pathname === '/s/TestCoop') return new Response(TELEGRAM_PAGE, { status: 200 });
    if (url.pathname === '/s/somegroup') return new Response('<html><body>Join group</body></html>', { status: 200 });
    return new Response('not found', { status: 404 });
  }
  if (url.host === 'gateway.example') {
    const body = JSON.parse(String(init?.body ?? '{}')) as { messages: Array<{ role: string; content: string }> };
    const posts = JSON.parse(body.messages.find((message) => message.role === 'user')!.content) as Array<{ id: string }>;
    const ids = posts.map((post) => post.id);
    aiRequests.push(ids);
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(telegramAnswer(ids)) } }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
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

  it('reads public channel posts and only accepts public channel links', async () => {
    const { parseTelegramPage, telegramPreviewUrl } = await import('../src/services/telegram.js');
    expect(telegramPreviewUrl('https://t.me/SALTRAI')).toBe('https://t.me/s/SALTRAI');
    expect(telegramPreviewUrl('https://t.me/s/LeadersGDP')).toBe('https://t.me/s/LeadersGDP');
    expect(telegramPreviewUrl('https://t.me/+AbCdEf123')).toBeNull();
    expect(telegramPreviewUrl('https://t.me/joinchat/abc')).toBeNull();
    expect(telegramPreviewUrl('https://example.com/SALTRAI')).toBeNull();

    const posts = parseTelegramPage(TELEGRAM_PAGE);
    expect(posts).toHaveLength(6);
    expect(posts[0]).toMatchObject({
      id: 'TestCoop/1',
      url: 'https://t.me/TestCoop/1',
      links: ['https://eyglobal.yello.example/jobs/HmdiCw?job_board_id=c1riT'],
    });
    expect(posts[0]!.text).toContain('Cooperative Training | EY\n- Riyadh');
    expect(posts[1]!.links).toEqual([]);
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

describe('Telegram channel import', () => {
  it('publishes programme posts with an apply link and skips the rest', async () => {
    const summary = await runSource(CHANNEL, adminId);
    expect(summary).toMatchObject({ ok: true, error: null, found: 6, published: 1 });
    // The greeting has no link, so it never reaches the AI.
    expect(aiRequests).toEqual([['TestCoop/1', 'TestCoop/3', 'TestCoop/4', 'TestCoop/5', 'TestCoop/6']]);

    const ey = await prisma.listing.findUnique({ where: { sourceKey: 't.me/TestCoop/1' } });
    expect(ey).toMatchObject({
      organisation: 'EY',
      type: 'coop',
      city: 'Riyadh',
      deadline: null,
      applyUrl: 'https://eyglobal.yello.example/jobs/HmdiCw?job_board_id=c1riT',
    });

    const drafts = await prisma.aiExtractionDraft.findMany({ where: { provider: 'source:t.me/TestCoop' } });
    const reasonsFor = (post: number) =>
      (JSON.parse(drafts.find((draft) => draft.rawText === `https://t.me/TestCoop/${post}`)!.extractedJson) as {
        reasons: string[];
      }).reasons;
    expect(reasonsFor(4)).toContain('flagged'); // tried to instruct the AI
    expect(reasonsFor(5)).toEqual(['duplicate']); // already in from the job board
    expect(reasonsFor(6)).toContain('missing'); // organisation not as written in the post
    expect(await prisma.listing.findFirst({ where: { organisation: 'Rogue Co' } })).toBeNull();
  });

  it('never sends the same post to the AI twice', async () => {
    const summary = await runSource(CHANNEL, adminId);
    expect(summary).toMatchObject({ ok: true, published: 0 });
    expect(aiRequests).toHaveLength(1);
  });

  it('refuses a group or private chat that has no public preview', async () => {
    const group = await runSource('https://t.me/somegroup', adminId);
    expect(group).toMatchObject({ ok: false, error: 'Not a public channel (Telegram shows no posts for it)' });
    const invite = await runSource('https://t.me/+AbCdEf123', adminId);
    expect(invite.ok).toBe(false);
  });

  it('runs every source from the daily check', async () => {
    const { runAllSources } = await import('../src/services/sources.js');
    const result = await runAllSources();
    expect(result.results.map((item) => item.source)).toEqual([BOARD, CHANNEL]);
    expect(result.results.every((item) => item.ok)).toBe(true);
  });
});
