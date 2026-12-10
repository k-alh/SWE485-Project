import { parse } from 'node-html-parser';
import type { HTMLElement } from 'node-html-parser';

/**
 * Reader for CO-OP directory pages laid out as a grid of organisation cards
 * (`article.card` with a heading link to a detail page), such as siham.sa/coop.
 *
 * The layout is structured, so the fields are read directly rather than guessed
 * by a model: organisation, logo, city, deadline, application link and the short
 * description. Anything that is not on the page is left empty, never invented.
 */

export interface DirectoryCard {
  /** Detail page path, e.g. /coop/elm-coop — also the stable key at the source. */
  path: string;
  organisation: string;
  description: string;
  logoUrl: string | null;
  /** Badge text: "باقي 20 يومًا", "التسجيل مفتوح", "انتهى التسجيل", "آخر يوم اليوم" … */
  status: string;
}

export interface DirectoryDetail {
  title: string;
  organisation: string;
  description: string;
  logoUrl: string | null;
  city: string;
  /** "YYYY-MM-DD", or null when the page states no date. */
  deadline: string | null;
  registrationClosed: boolean;
  applyUrl: string | null;
}

const ARABIC_MONTHS: Record<string, number> = {
  يناير: 1,
  فبراير: 2,
  مارس: 3,
  أبريل: 4,
  ابريل: 4,
  مايو: 5,
  يونيو: 6,
  يوليو: 7,
  أغسطس: 8,
  اغسطس: 8,
  سبتمبر: 9,
  أكتوبر: 10,
  اكتوبر: 10,
  نوفمبر: 11,
  ديسمبر: 12,
};

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function westernDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)));
}

function clean(text: string | undefined | null): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** "التقديم مفتوح حتى 30 ديسمبر 2026" → "2026-12-30". */
export function parseArabicDate(text: string): string | null {
  const match = westernDigits(text).match(/(\d{1,2})\s+([؀-ۿ]+)\s+(\d{4})/);
  if (!match) return null;
  const month = ARABIC_MONTHS[match[2]!];
  if (!month) return null;
  const day = Number(match[1]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1) return null;
  return isoDay(date);
}

/** Badge text → deadline relative to today: "آخر يوم اليوم", "باقي 20 يومًا", "باقي يومين". */
export function deadlineFromBadge(badge: string, now: Date = new Date()): string | null {
  const text = westernDigits(badge);
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  let days: number | null = null;
  if (/اليوم/.test(text) && /آخر يوم/.test(text)) days = 0;
  else if (/باقي\s+يوم(?:\s|$)|باقي\s+يوم واحد/.test(text)) days = 1;
  else if (/باقي\s+يومين/.test(text)) days = 2;
  else {
    const match = text.match(/باقي\s+(\d+)/);
    if (match) days = Number(match[1]);
  }
  if (days === null) return null;
  today.setUTCDate(today.getUTCDate() + days);
  return isoDay(today);
}

export function isClosedBadge(text: string): boolean {
  return /انتهى التسجيل|انتهى التقديم|مغلق/.test(text);
}

function absolute(href: string | undefined, base: string): string | null {
  if (!href) return null;
  try {
    return new URL(href, base).toString();
  } catch {
    return null;
  }
}

function badgeText(root: HTMLElement): string {
  return root
    .querySelectorAll('span')
    .filter((span) => (span.getAttribute('class') ?? '').includes('rounded-full'))
    .map((span) => clean(span.text))
    .find((text) => /التسجيل|باقي|آخر يوم|انتهى|مفتوح/.test(text)) ?? '';
}

/** Cards on the directory page. Empty when the page is not a card directory. */
export function parseDirectoryPage(html: string, pageUrl: string): DirectoryCard[] {
  const root = parse(html);
  const cards: DirectoryCard[] = [];
  const seen = new Set<string>();

  for (const card of root.querySelectorAll('article')) {
    const link = card.querySelector('h3 a, h2 a');
    const href = link?.getAttribute('href');
    if (!link || !href) continue;
    const url = absolute(href, pageUrl);
    if (!url || new URL(url).origin !== new URL(pageUrl).origin) continue;
    const path = new URL(url).pathname;
    if (seen.has(path)) continue;
    seen.add(path);

    cards.push({
      path,
      organisation: clean(link.text),
      description: clean(card.querySelector('p')?.text),
      logoUrl: absolute(card.querySelector('img')?.getAttribute('src'), pageUrl),
      status: badgeText(card),
    });
  }
  return cards;
}

/** The organisation's own application page, never a link back to the directory. */
function applicationLink(main: HTMLElement, pageUrl: string): string | null {
  const host = new URL(pageUrl).host;
  const external = main
    .querySelectorAll('a')
    .map((anchor) => ({ text: clean(anchor.text), url: absolute(anchor.getAttribute('href'), pageUrl) }))
    .filter((link): link is { text: string; url: string } => {
      if (!link.url || !/^https?:/i.test(link.url)) return false;
      return new URL(link.url).host !== host;
    });
  const preferred =
    external.find((link) => /التقديم الرسمي|صفحة التقديم/.test(link.text)) ??
    external.find((link) => /تقديم|قدّم|apply/i.test(link.text)) ??
    external.find((link) => /المصدر الرسمي|التوظيف|careers?/i.test(link.text));
  return preferred?.url ?? null;
}

/** Detail page → fields. Card values fill in anything the detail page lacks. */
export function parseDirectoryDetail(
  html: string,
  pageUrl: string,
  card: DirectoryCard,
  now: Date = new Date(),
): DirectoryDetail {
  const root = parse(html);
  const main = root.querySelector('main') ?? root;
  const heading = main.querySelector('h1');

  const facts = new Map<string, string>();
  for (const term of main.querySelectorAll('dt')) {
    const value = term.nextElementSibling;
    if (value) facts.set(clean(term.text), clean(value.text));
  }

  const badge = (heading?.parentNode ? badgeText(heading.parentNode as HTMLElement) : '') || card.status;
  const timing = facts.get('المواعيد') ?? '';
  const registrationClosed = isClosedBadge(badge) || isClosedBadge(timing);
  const deadline = parseArabicDate(timing) ?? (registrationClosed ? null : deadlineFromBadge(badge, now));

  const organisationLine = clean(heading?.parentNode?.querySelector('p')?.text);
  // The paragraph right after the page header is the fuller introduction.
  const header = heading?.closest('header');
  const intro = header?.nextElementSibling?.tagName === 'P' ? clean(header.nextElementSibling.text) : '';
  const place = facts.get('المكان') ?? '';

  return {
    title: clean(heading?.text) || `التدريب التعاوني في ${card.organisation}`,
    organisation: organisationLine || card.organisation,
    description: intro.length > card.description.length ? intro : card.description || intro,
    logoUrl: absolute(main.querySelector('img')?.getAttribute('src'), pageUrl) ?? card.logoUrl,
    // "الرياض، مدمج" or "جدة، ينبع": the first place is the city.
    city: clean(place.split(/[،,]/)[0]),
    deadline,
    registrationClosed,
    applyUrl: applicationLink(main, pageUrl),
  };
}
