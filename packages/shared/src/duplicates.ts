/**
 * Likely duplicates: the same opportunity reaching Talea from two sources (or added by hand
 * and imported later). Two checks only:
 *
 * - the apply links match (tracking parameters, "www" and a trailing slash ignored), or
 * - the organisation names resemble each other (spelling variants folded, generic words
 *   such as "شركة" or "Company" ignored, a name in brackets counted as another name for it,
 *   or both apply links on the organisation's own careers site).
 *
 * A co-op and a graduate programme are never paired. These are suggestions for the admin,
 * who keeps one or marks the pair as different; nothing is merged automatically.
 */

export type DuplicateReason = 'same_link' | 'same_organisation';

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
  /** The earlier listing of the two in the list given, so a pair always reads the same way round. */
  a: string;
  b: string;
  reasons: DuplicateReason[];
}

// The kind of organisation. Two names of different kinds (a company and an authority, a
// ministry and an academy) are never the same organisation, whatever else they share.
const ORG_KINDS: Record<string, string> = {
  شركه: 'company', مجموعه: 'company', قابضه: 'company', company: 'company', group: 'company',
  holding: 'company', holdings: 'company', corporation: 'company', corp: 'company',
  هيئه: 'authority', authority: 'authority', وزاره: 'ministry', ministry: 'ministry',
  مركز: 'centre', center: 'centre', centre: 'centre', بنك: 'bank', مصرف: 'bank', bank: 'bank',
  جامعه: 'university', university: 'university', مستشفي: 'hospital', hospital: 'hospital',
  اكاديميه: 'academy', academy: 'academy', جمعيه: 'association', association: 'association',
  غرفه: 'chamber', chamber: 'chamber', ديوان: 'court', court: 'court', مؤسسه: 'institution',
};

// Words that say nothing about which organisation it is.
const ORG_STOPWORDS = new Set([
  'عامه', 'عام', 'سعوديه', 'سعودي', 'عربيه', 'المملكه', 'مملكه', 'وطنيه', 'وطني', 'محدوده', 'لل', 'و',
  'co', 'ltd', 'limited', 'inc', 'llc', 'the', 'of', 'and', 'for', 'saudi', 'arabia', 'arabian', 'ksa',
  'general', 'national',
]);

// Sector words many organisations share: alone they never make two names the same one.
const SECTOR_WORDS = new Set([
  'ماليه', 'مالي', 'مياه', 'طاقه', 'تقنيه', 'تقنيات', 'صحيه', 'صحي', 'تعليم', 'تعليميه', 'استثمار',
  'اتصالات', 'خدمات', 'رقميه', 'اعمال', 'تطوير', 'ابتكار', 'بيانات', 'نقل', 'سياحه', 'زراعه', 'صناعه',
  'ثقافه', 'رياضه', 'تجاره', 'عقار', 'عقاريه', 'هندسه', 'هندسيه', 'مقاولات', 'حلول', 'انظمه', 'دوليه',
  'عالميه', 'ملك', 'بيئه', 'كهرباء', 'نفط', 'غاز', 'طبيه', 'طبي', 'اعلام', 'تسويق', 'امن', 'سيبراني',
  'finance', 'financial', 'capital', 'investment', 'investments', 'energy', 'health', 'healthcare',
  'technology', 'technologies', 'tech', 'solutions', 'services', 'digital', 'international', 'global',
  'water', 'power', 'electric', 'electricity', 'medical', 'engineering', 'consulting', 'trading',
]);

// Hosts many organisations share, so a matching host says nothing about the organisation.
const SHARED_HOSTS = [
  'forms.gle', 'docs.google.com', 'forms.office.com', 'forms.cloud.microsoft', 'linkedin.com', 'lnkd.in',
  'bit.ly', 't.me', 'twitter.com', 'x.com', 'instagram.com', 'siham.sa', 'careers-ksa.com', '3atabah.com',
  'ftn.sa', 'tinyurl.com', 'jobs.sa', 'taqat.sa', 'jadarat.sa', 'typeform.com', 'notion.site',
  'workable.com', 'myworkdayjobs.com', 'sapsf.com', 'hr.cloud.sap', 'oraclecloud.com', 'talentera.com',
  'recruitee.com', 'breezy.hr', 'icims.com', 'paperform.co', 'jisr.net',
];

/** Arabic and Latin letters folded so spelling variants compare equal. */
export function foldText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/ـ/g, '')
    .replace(/[آأإٱ]/g, 'ا')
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

/** The words that name the organisation, and the kinds of organisation the name states. */
function nameParts(name: string): { words: Set<string>; kinds: Set<string> } {
  const words = new Set<string>();
  const kinds = new Set<string>();
  for (const raw of foldText(name).split(' ')) {
    if (!raw || /^\d+$/.test(raw)) continue;
    const token = stem(raw);
    const kind = ORG_KINDS[raw] ?? ORG_KINDS[token];
    if (kind) kinds.add(kind);
    else if (!ORG_STOPWORDS.has(raw) && !ORG_STOPWORDS.has(token)) words.add(token);
  }
  return { words, kinds };
}

const distinctive = (words: Set<string>) => [...words].some((word) => word.length >= 3 && !SECTOR_WORDS.has(word));

/** The names an organisation goes by: "هيئة كفاءة الإنفاق (EXPRO)" is also "EXPRO". */
function organisationNames(organisation: string): string[] {
  const inBrackets = [...organisation.matchAll(/\(([^)]+)\)/g)].map((match) => match[1]!);
  const outside = organisation.replace(/\([^)]*\)/g, ' ');
  return [outside, ...inBrackets, ...outside.split('|')].map((name) => name.trim()).filter((name) => name.length >= 2);
}

/** Share of two-letter pieces two strings have in common (Dice coefficient), 0 to 1. */
function letterSimilarity(a: string, b: string): number {
  const pairs = (value: string) => {
    const compact = value.replace(/\s+/g, '');
    const out = new Map<string, number>();
    for (let i = 0; i < compact.length - 1; i += 1) {
      const pair = compact.slice(i, i + 2);
      out.set(pair, (out.get(pair) ?? 0) + 1);
    }
    return out;
  };
  const left = pairs(a);
  const right = pairs(b);
  let total = 0;
  let shared = 0;
  for (const count of left.values()) total += count;
  for (const count of right.values()) total += count;
  for (const [pair, count] of left) shared += Math.min(count, right.get(pair) ?? 0);
  return total === 0 ? 0 : (2 * shared) / total;
}

/** True when two organisation names are the same organisation written differently. */
export function organisationsResemble(a: string, b: string): boolean {
  for (const left of organisationNames(a)) {
    for (const right of organisationNames(b)) {
      const partsA = nameParts(left);
      const partsB = nameParts(right);
      if (!distinctive(partsA.words) || !distinctive(partsB.words)) continue;
      // A company and an authority are different organisations, even with a word in common.
      if (partsA.kinds.size > 0 && partsB.kinds.size > 0 && ![...partsA.kinds].some((kind) => partsB.kinds.has(kind))) continue;
      const [small, large] = partsA.words.size <= partsB.words.size ? [partsA.words, partsB.words] : [partsB.words, partsA.words];
      // "أرامكو" and "أرامكو السعودية"; "النهدي" and "شركة النهدي الطبية".
      if (distinctive(small) && [...small].every((word) => large.has(word))) return true;
      // Small spelling differences: "الماجد للعود" and "الماجد العود".
      if (letterSimilarity([...partsA.words].join(' '), [...partsB.words].join(' ')) >= 0.85) return true;
    }
  }
  return false;
}

/** A link without scheme, www, tracking parameters, fragment or trailing slash. */
export function comparableLink(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'mailto:') return `mailto:${parsed.pathname.toLowerCase()}`;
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
    if (!host) return null;
    return SHARED_HOSTS.some((shared) => host === shared || host.endsWith(`.${shared}`)) ? null : host;
  } catch {
    return null;
  }
}

/**
 * Pairs of published listings that look like the same opportunity. Archived listings,
 * listings already resolved as copies, and pairs the admin marked as different are left out.
 */
export function findDuplicatePairs(listings: readonly DuplicateCandidateInput[]): DuplicatePair[] {
  const live = listings.filter((listing) => listing.isActive && !listing.duplicateOf);
  const links = new Map(live.map((listing) => [listing.id, listing.applyUrl ? comparableLink(listing.applyUrl) : null]));

  const pairs: DuplicatePair[] = [];
  for (let i = 0; i < live.length; i += 1) {
    for (let j = i + 1; j < live.length; j += 1) {
      const a = live[i]!;
      const b = live[j]!;
      if (a.type !== b.type) continue;
      if (a.notDuplicateOf?.includes(b.id) || b.notDuplicateOf?.includes(a.id)) continue;

      const reasons: DuplicateReason[] = [];
      const linkA = links.get(a.id);
      if (linkA && linkA === links.get(b.id)) reasons.push('same_link');
      const hostA = ownHost(a.applyUrl);
      if (organisationsResemble(a.organisation, b.organisation) || (hostA !== null && hostA === ownHost(b.applyUrl))) {
        reasons.push('same_organisation');
      }
      if (reasons.length > 0) pairs.push({ a: a.id, b: b.id, reasons });
    }
  }
  return pairs;
}
