/**
 * Likely duplicates: the same opportunity imported from two sources (or added by hand
 * and imported later) under slightly different titles or links. These are suggestions
 * for the admin, who keeps one or marks the pair as different; nothing is merged
 * automatically.
 */

export type DuplicateReason = 'same_link' | 'similar_title' | 'same_deadline';

export interface DuplicateCandidateInput {
  id: string;
  title: string;
  organisation: string;
  type: string;
  deadline: string | null;
  applyUrl: string | null;
  isActive: boolean;
  /** Set once the admin archived this listing as a copy of another. */
  duplicateOf?: string | null;
  /** Listings the admin said are not the same opportunity as this one. */
  notDuplicateOf?: readonly string[];
}

export interface DuplicatePair {
  /** The older listing of the two, so a pair always reads the same way round. */
  a: string;
  b: string;
  reasons: DuplicateReason[];
}

const ORG_STOPWORDS = new Set([
  'شركه', 'مؤسسه', 'مجموعه', 'company', 'co', 'ltd', 'inc', 'llc', 'group', 'the', 'of', 'and',
]);

// Words every co-op or graduate-program title shares: they say nothing about which one it is.
const TITLE_STOPWORDS = new Set([
  'برنامج', 'برامج', 'تدريب', 'التدريب', 'تعاوني', 'تعاونيه', 'تطوير', 'خريجين', 'خريجي', 'حديثي',
  'تخرج', 'طلاب', 'طالبات', 'طلبه', 'جامعات', 'جامعيين', 'فرصه', 'فرص', 'في', 'من', 'الى', 'على',
  'program', 'programme', 'coop', 'co', 'op', 'cooperative', 'internship', 'intern', 'training',
  'graduate', 'graduates', 'development', 'gdp', 'students', 'student', 'for', 'the', 'and', 'of',
  'in', 'at', 'to',
]);

// Hosts many organisations share, so a matching host says nothing about the organisation.
const SHARED_HOSTS = [
  'forms.gle', 'docs.google.com', 'forms.office.com', 'linkedin.com', 'lnkd.in', 'bit.ly',
  't.me', 'twitter.com', 'x.com', 'instagram.com', 'siham.sa', 'careers-ksa.com', 'tinyurl.com',
  'jobs.sa', 'taqat.sa', 'jadarat.sa',
];

/** Arabic and Latin letters folded so spelling variants compare equal. */
export function foldText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/ـ/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function stem(token: string): string {
  // Arabic definite article and the common "for the" / "and the" prefixes.
  for (const prefix of ['وال', 'بال', 'كال', 'فال', 'لل', 'ال']) {
    if (token.startsWith(prefix) && token.length - prefix.length >= 3) return token.slice(prefix.length);
  }
  return token;
}

function tokens(value: string, stopwords: Set<string>): Set<string> {
  const out = new Set<string>();
  for (const raw of foldText(value).split(' ')) {
    if (!raw || /^\d+$/.test(raw)) continue; // years and numbers
    const token = stem(raw);
    if (stopwords.has(raw) || stopwords.has(token)) continue;
    out.add(token);
  }
  return out;
}

function overlap(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1; // both titles are generic ("Co-op program 2026")
  if (a.size === 0 || b.size === 0) return 0.7; // one generic, one specific: worth a look
  let shared = 0;
  for (const token of a) if (b.has(token)) shared += 1;
  return shared / Math.min(a.size, b.size);
}

/** A link without scheme, www, tracking parameters, fragment or trailing slash. */
export function comparableLink(url: string): string | null {
  try {
    const parsed = new URL(url);
    for (const key of [...parsed.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid|ref$|source$)/i.test(key)) parsed.searchParams.delete(key);
    }
    const query = parsed.searchParams.toString();
    return `${parsed.host.replace(/^www\./, '').toLowerCase()}${parsed.pathname.replace(/\/+$/, '')}${query ? `?${query}` : ''}`;
  } catch {
    return null;
  }
}

function ownHost(url: string | null): string | null {
  if (!url) return null;
  try {
    const host = new URL(url).host.replace(/^www\./, '').toLowerCase();
    return SHARED_HOSTS.some((shared) => host === shared || host.endsWith(`.${shared}`)) ? null : host;
  } catch {
    return null;
  }
}

function sameOrganisation(a: DuplicateCandidateInput, b: DuplicateCandidateInput): boolean {
  const left = tokens(a.organisation, ORG_STOPWORDS);
  const right = tokens(b.organisation, ORG_STOPWORDS);
  if (left.size > 0 && right.size > 0) {
    let shared = 0;
    for (const token of left) if (right.has(token)) shared += 1;
    // "أرامكو" and "أرامكو السعودية" are the same organisation.
    if (shared === Math.min(left.size, right.size)) return true;
  }
  // Different spellings (Arabic and English) but the same careers site.
  const hostA = ownHost(a.applyUrl);
  return hostA !== null && hostA === ownHost(b.applyUrl);
}

/**
 * Pairs of published listings that look like the same opportunity. Archived listings,
 * listings already resolved as copies, and pairs the admin marked as different are left out.
 */
export function findDuplicatePairs(
  listings: readonly DuplicateCandidateInput[],
  options: { titleThreshold?: number } = {},
): DuplicatePair[] {
  const threshold = options.titleThreshold ?? 0.6;
  const live = listings.filter((listing) => listing.isActive && !listing.duplicateOf);
  const titleTokens = new Map(
    live.map((listing) => {
      // The organisation's own name inside a title ("Aramco co-op program") is not a difference.
      const orgWords = tokens(listing.organisation, ORG_STOPWORDS);
      const words = tokens(listing.title, TITLE_STOPWORDS);
      for (const word of orgWords) words.delete(word);
      return [listing.id, words] as const;
    }),
  );

  const pairs: DuplicatePair[] = [];
  for (let i = 0; i < live.length; i += 1) {
    for (let j = i + 1; j < live.length; j += 1) {
      const a = live[i]!;
      const b = live[j]!;
      if (a.notDuplicateOf?.includes(b.id) || b.notDuplicateOf?.includes(a.id)) continue;

      const sameType = a.type === b.type;
      const titleScore = overlap(titleTokens.get(a.id)!, titleTokens.get(b.id)!);
      const linkA = a.applyUrl ? comparableLink(a.applyUrl) : null;
      const sameLink = linkA !== null && b.applyUrl !== null && linkA === comparableLink(b.applyUrl);
      const org = sameOrganisation(a, b);

      // One careers page often hosts both a co-op and a graduate programme, so a co-op and
      // a graduate listing are never the same opportunity, whatever else they share.
      if (!sameType) continue;
      const reasons: DuplicateReason[] = [];
      if (sameLink) reasons.push('same_link');
      if (org && titleScore >= threshold) reasons.push('similar_title');
      if (org && a.deadline !== null && a.deadline === b.deadline) reasons.push('same_deadline');
      if (reasons.length === 0) continue;

      pairs.push({ a: a.id, b: b.id, reasons });
    }
  }
  return pairs;
}
