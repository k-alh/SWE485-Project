import { createHash } from 'node:crypto';
import { UNSPECIFIED_CITY, knownCity } from './extractor.js';

/**
 * Readers for two opportunity sites whose listings are not in their HTML:
 *
 * - 3atabah.com publishes its lists as static data files (`/data/coop.js`, `/data/gdp.js`),
 *   one JSON array each, with an Open/Closed status per entry.
 * - ftn.sa loads its listings from its API at api.ftn.sa: a paged list, then one call per
 *   opportunity for the description, deadline and apply link. Only the co-op (category 2)
 *   and graduate-programme (category 1) categories are read.
 *
 * Both are turned into the same shape, which the daily check saves like any other source.
 */

export interface FeedListing {
  sourceKey: string;
  sourceUrl: string;
  title: string;
  organisation: string;
  type: 'coop' | 'gdp';
  city: string;
  description: string;
  /** YYYY-MM-DD, or null when the source states none. */
  deadline: string | null;
  applyUrl: string | null;
  logoUrl: string | null;
  /** False when the source marks it closed or its deadline has passed. */
  open: boolean;
}

// ---------------------------------------------------------------- shared helpers

const ARABIC_MONTHS: Record<string, number> = {
  يناير: 1, فبراير: 2, مارس: 3, أبريل: 4, ابريل: 4, مايو: 5, يونيو: 6, يوليو: 7, أغسطس: 8, اغسطس: 8,
  سبتمبر: 9, أكتوبر: 10, اكتوبر: 10, نوفمبر: 11, ديسمبر: 12,
};
const ENGLISH_MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

function isoDay(year: number, month: number, day: number): string | null {
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1) return null;
  return date.toISOString().slice(0, 10);
}

/** A date written as "31 December 2026", "30 نوفمبر 2026", "30/11/2026" or "2026/12/31". */
export function parseLooseDate(text: string): string | null {
  const clean = text.replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
  let match = clean.match(/(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (match) return isoDay(Number(match[1]), Number(match[2]), Number(match[3]));
  match = clean.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (match) return isoDay(Number(match[3]), Number(match[2]), Number(match[1]));
  match = clean.match(/(\d{1,2})\s+([A-Za-z]+|[\u0600-\u06ff]+)\s*,?\s+(\d{4})/);
  if (match) {
    const name = match[2]!.toLowerCase();
    const month = ENGLISH_MONTHS.findIndex((m) => m.startsWith(name.slice(0, 3))) + 1 || ARABIC_MONTHS[match[2]!] || 0;
    return isoDay(Number(match[3]), month, Number(match[1]));
  }
  return null;
}

/** The closing date a posting states ("Closing Date: …", "Closes: …", "آخر موعد …", "إغلاق التقديم …"). */
export function closingDate(text: string): string | null {
  const match = text.match(/(?:closing date|closes|deadline|إغلاق التقديم|آخر موعد(?: للتقديم)?|ينتهي التقديم)[^\n\d]{0,40}([^\n]{4,30})/i);
  if (match) return parseLooseDate(match[1]!);
  // A range such as "2026/01/01 - 2026/12/31": the second date is the closing one.
  const range = text.match(/\d{4}\/\d{1,2}\/\d{1,2}\s*[-–]\s*(\d{4}\/\d{1,2}\/\d{1,2})/);
  return range ? parseLooseDate(range[1]!) : null;
}

/** Markdown to plain text: links keep their words, emphasis and bullets are simplified. */
export function markdownToText(markdown: string): string {
  return markdown
    .replace(/\[رابط الإعلان\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|__/g, '')
    .replace(/^\s*[*-]\s+/gm, '• ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** HTML to plain text, keeping paragraphs and list items on their own lines. */
export function htmlFragmentToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/(p|div|li|h[1-6]|ul|ol)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** A link without click-tracking parameters. */
export function cleanLink(url: string | null | undefined): string | null {
  if (!url) return null;
  // Some entries give only an email address to apply to.
  const email = url.trim().replace(/^mailto:/i, '');
  if (/^[^\s@/]+@[^\s@/]+\.[a-z]{2,}$/i.test(email)) return `mailto:${email.toLowerCase()}`;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    for (const key of [...parsed.searchParams.keys()]) {
      if (/^(utm_|fbclid$|gclid$|mc_|igsh)/i.test(key)) parsed.searchParams.delete(key);
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/** A Saudi city the rest of Talea knows, or "Saudi Arabia" when the text names none. */
function cityFrom(text: string | null | undefined): string {
  return knownCity((text ?? '').trim()) ?? UNSPECIFIED_CITY;
}

function shortHash(value: string): string {
  return createHash('sha1').update(value).digest('hex').slice(0, 16);
}

function fit(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

// ---------------------------------------------------------------- 3atabah.com

export interface AtabahEntry {
  Company?: string;
  Name?: string;
  Link?: string;
  City?: string;
  Majors?: string;
  Notes?: string;
  Logo?: string;
  Status?: string;
  'Registration opens'?: string;
}

/** The data file for a 3atabah list page: /coop → /data/coop.js, /gdp → /data/gdp.js. */
export function atabahDataUrl(pageUrl: string): { url: string; type: 'coop' | 'gdp' } | null {
  const page = new URL(pageUrl);
  if (page.host.replace(/^www\./, '') !== '3atabah.com') return null;
  const name = page.pathname.replace(/\.html$/, '').replace(/\/+$/, '').split('/').pop();
  if (name !== 'coop' && name !== 'gdp') return null;
  return { url: `${page.origin}/data/${name}.js`, type: name };
}

/** The JSON array inside a data file (`window.ATABAH_DATA.coop = [...]`), read without running it. */
export function parseAtabahFile(text: string): AtabahEntry[] {
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start === -1 || end <= start) return [];
  try {
    const parsed = JSON.parse(text.slice(start, end + 1)) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is AtabahEntry => !!item && typeof item === 'object') : [];
  } catch {
    return [];
  }
}

/** "Alinma Bank | بنك الإنماء" → "بنك الإنماء": the Arabic name when one is given. */
export function atabahOrganisation(company: string): string {
  const parts = company
    .replace(/[\u200e\u200f\u202a-\u202e]/g, '')
    // Usually "English | العربية"; sometimes a letter l stands in for the bar.
    .split(/\s*\|\s*|\s+[lI]\s+(?=[\u0600-\u06ff])/)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.find((part) => /[\u0600-\u06ff]/.test(part)) ?? parts[0] ?? '';
}

/** Arabic names of the majors, where the list gives them in brackets. */
function majorsLine(majors: string | undefined): string {
  if (!majors?.trim()) return '';
  const names = majors
    .split(/\n|,|،/)
    .map((line) => line.replace(/^[\s*•-]+/, '').trim())
    .filter(Boolean)
    .map((line) => line.match(/\(([^)]*[\u0600-\u06ff][^)]*)\)/)?.[1] ?? line);
  return names.length > 0 ? `التخصصات: ${names.slice(0, 12).join('، ')}.` : '';
}

export function atabahToListing(entry: AtabahEntry, type: 'coop' | 'gdp', pageUrl: string, today: string): FeedListing | null {
  const organisation = atabahOrganisation(entry.Company ?? '');
  if (organisation.length < 2) return null;

  const name = (entry.Name ?? '').trim();
  const title =
    type === 'coop'
      ? `التدريب التعاوني في ${organisation}`
      : !name || /^gdp$/i.test(name)
        ? `برنامج تطوير الخريجين في ${organisation}`
        : `${name} — ${organisation}`;

  const notes = markdownToText(entry.Notes ?? '');
  const opens = (entry['Registration opens'] ?? '').trim();
  const majors = majorsLine(entry.Majors);
  let description = notes;
  if (description.length < 20) {
    description = [
      type === 'coop' ? `فرصة تدريب تعاوني لدى ${organisation}.` : `${title}: برنامج لتطوير حديثي التخرج.`,
      type === 'gdp' && opens && !/^n\/?a$/i.test(opens) ? `يفتح التقديم عادةً في: ${opens}.` : '',
      majors,
    ]
      .filter(Boolean)
      .join('\n');
  } else if (majors && !description.includes('التخصصات')) {
    description = `${description}\n\n${majors}`;
  }

  const deadline = closingDate(`${opens}\n${entry.Notes ?? ''}`);
  const applyUrl = cleanLink(entry.Link);
  const key = shortHash(`${entry.Company ?? ''}|${name}|${applyUrl ?? ''}`);

  return {
    sourceKey: `3atabah.com/${type}/${key}`,
    sourceUrl: pageUrl,
    title: fit(title, 160),
    organisation: fit(organisation, 160),
    type,
    city: cityFrom(entry.City?.split(/\n|,/).map((part) => part.replace(/^[\s*•-]+/, '')).find((part) => part.trim())),
    description: fit(description, 4000),
    deadline,
    applyUrl,
    logoUrl: cleanLink(entry.Logo),
    open: /^open$/i.test((entry.Status ?? '').trim()) && !(deadline && deadline < today),
  };
}

// ---------------------------------------------------------------- ftn.sa

export const FTN_API = 'https://api.ftn.sa/api/';
/** ftn's category ids: 1 is recent-graduate programmes, 2 is internship / co-op. */
export const FTN_GDP = '1';
export const FTN_COOP = '2';

export interface FtnListItem {
  id: number;
  title: string;
  categories?: Array<{ category: string }>;
  deadline?: string | null;
}

export interface FtnDetail extends FtnListItem {
  providerName?: string | null;
  city?: string | null;
  cities?: Array<{ city: string }> | null;
  description?: string | null;
  requirements?: string | null;
  externalLink?: string | null;
}

/** The co-op or graduate type of an ftn opportunity, or null for every other category. */
export function ftnType(item: FtnListItem): 'coop' | 'gdp' | null {
  const ids = (item.categories ?? []).map((entry) => String(entry.category));
  if (ids.includes(FTN_COOP)) return 'coop';
  if (ids.includes(FTN_GDP)) return 'gdp';
  return null;
}

// Words that sit where an organisation's name would but are not one.
const NOT_AN_ORGANISATION = /^(ksa|saudi arabia|the kingdom|riyadh|jeddah|dammam|remote|tamheer.*|.*program(me)?|internships?|coop|co-op|\d{4})$/i;

function tidyOrganisation(raw: string): string | null {
  const name = raw
    .replace(/\s*\([^)]*\)\s*$/g, '') // "(Riyadh)", "(ISG)"
    .replace(/\s*\([^)]*\)\s*$/g, '')
    .replace(/\s+بالتعاون مع .*$/, '')
    .replace(/\s+in\s+(saudi arabia|ksa|the kingdom)$/i, '')
    .replace(/\s+(19|20)\d{2}\s*$/, '')
    .replace(/[\s.،,]+$/, '')
    .trim();
  return name.length >= 2 && !NOT_AN_ORGANISATION.test(name) ? name : null;
}

/**
 * ftn writes the organisation into the title: "Co-op Trainee at Parsons (Riyadh)",
 * "Content Trainee – Tamheer Program | Nice One", «برنامج التدريب التعاوني في شركة المياه الوطنية».
 * Returns the organisation and the title without it, or a null organisation when none is found.
 */
export function splitFtnTitle(fullTitle: string): { organisation: string | null; title: string } {
  const title = fullTitle.replace(/\s+/g, ' ').trim();
  const cut = (index: number, length: number) => ({
    organisation: tidyOrganisation(title.slice(index + length)),
    title: title.slice(0, index).replace(/[\s–—|-]+$/, '').trim() || title,
  });

  const at = title.toLowerCase().lastIndexOf(' at ');
  if (at > 0) {
    const result = cut(at, 4);
    if (result.organisation) return result;
  }
  const bar = title.lastIndexOf(' | ');
  if (bar > 0) {
    const result = cut(bar, 3);
    if (result.organisation) return result;
  }
  // Arabic: the last "في" / "من" / "لدى" introduces the organisation.
  let arabic = -1;
  let markerLength = 0;
  for (const marker of [' في ', ' من ', ' لدى ', ' بـ']) {
    const index = title.lastIndexOf(marker);
    if (index > arabic) {
      arabic = index;
      markerLength = marker.length;
    }
  }
  if (arabic > 0) {
    const result = cut(arabic, markerLength);
    if (result.organisation) return result;
  }
  const dash = Math.max(title.lastIndexOf(' – '), title.lastIndexOf(' - '), title.lastIndexOf(' — '));
  if (dash > 0) {
    const result = cut(dash, 3);
    if (result.organisation) return result;
  }
  return { organisation: null, title };
}

/** "careers.ericsson.com" → "Ericsson": a last resort when the title names no organisation. */
export function organisationFromLink(url: string | null): string | null {
  if (!url) return null;
  try {
    const labels = new URL(url).host.replace(/^www\./, '').split('.');
    const shared = /^(linkedin|lnkd|forms|docs|google|bit|tinyurl|myworkdayjobs|workable|sapsf|cloud|hr|career\d*|careers|jobs|apply|smartrecruiters|greenhouse|lever|zohorecruit|notion|x|twitter|t)$/i;
    const name = labels.slice(0, -1).reverse().find((label) => label.length > 2 && !shared.test(label) && !/^(com|net|org|gov|edu|sa)$/.test(label));
    return name ? name.charAt(0).toUpperCase() + name.slice(1) : null;
  } catch {
    return null;
  }
}

export function ftnToListing(
  detail: FtnDetail,
  cityNames: ReadonlyMap<string, string>,
  today: string,
): FeedListing | null {
  const type = ftnType(detail);
  if (!type) return null;
  const split = splitFtnTitle(detail.title ?? '');
  const applyUrl = cleanLink(detail.externalLink);
  const organisation = detail.providerName?.trim() || split.organisation || organisationFromLink(applyUrl);
  if (!organisation) return null;

  const cityId = detail.cities?.[0]?.city ?? detail.city ?? null;
  const deadline = detail.deadline ? detail.deadline.slice(0, 10) : null;
  const body = [htmlFragmentToText(detail.description ?? ''), detail.requirements ? `المتطلبات:\n${htmlFragmentToText(detail.requirements)}` : '']
    .filter(Boolean)
    .join('\n\n');
  const description =
    body.length >= 20 ? body : `${type === 'coop' ? 'فرصة تدريب تعاوني' : 'برنامج لتطوير حديثي التخرج'} لدى ${organisation}: ${split.title}.`;

  return {
    sourceKey: `ftn.sa/${detail.id}`,
    sourceUrl: `https://ftn.sa/opportunity/${detail.id}`,
    title: fit(split.title, 160),
    organisation: fit(organisation, 160),
    type,
    city: cityFrom(cityId ? cityNames.get(String(cityId)) : null),
    description: fit(description, 4000),
    deadline,
    applyUrl: applyUrl ?? `https://ftn.sa/opportunity/${detail.id}`,
    logoUrl: null,
    open: !(deadline && deadline < today),
  };
}
