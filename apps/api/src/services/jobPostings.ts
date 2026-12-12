import { parse } from 'node-html-parser';

/**
 * Reader for job boards whose listing page links to one page per job, and whose job
 * pages carry schema.org JobPosting data (as careers-ksa.com does). The structured
 * data is read as-is — title, organisation, logo, city, description — so nothing is
 * guessed. The board's `validThrough` is an automatic listing expiry, not an
 * application deadline, so it is kept only to close the listing later.
 */

const JOB_PATH = /\/(?:jobs?|opportunit(?:y|ies)|vacanc(?:y|ies)|careers?)\/[^/?#]+\/?$/i;

export interface JobPostingEntry {
  title: string;
  organisation: string;
  logoUrl: string | null;
  city: string;
  description: string;
  /** The employer's own application page, never the board. */
  applyUrl: string | null;
  /** Board's automatic expiry (ISO), if stated. */
  expiresAt: string | null;
  employmentType: string;
}

function clean(text: string | undefined | null): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function htmlToPlain(html: string): string {
  return clean(
    html
      .replace(/<\/(p|li|div|h\d)>|<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (entity, code: string) => {
        if (code.startsWith('#x')) return String.fromCodePoint(parseInt(code.slice(2), 16));
        if (code.startsWith('#')) return String.fromCodePoint(parseInt(code.slice(1), 10));
        return ENTITIES[code.toLowerCase()] ?? entity;
      }),
  );
}

function absolute(href: string | undefined | null, base: string): string | null {
  if (!href) return null;
  try {
    return new URL(href, base).toString();
  } catch {
    return null;
  }
}

/** Same-site links to individual job pages, in page order, de-duplicated. */
export function jobLinksOnPage(html: string, pageUrl: string): string[] {
  const origin = new URL(pageUrl).origin;
  const seen = new Set<string>();
  const links: string[] = [];
  for (const anchor of parse(html).querySelectorAll('a')) {
    const url = absolute(anchor.getAttribute('href'), pageUrl);
    if (!url) continue;
    const parsed = new URL(url);
    if (parsed.origin !== origin || !JOB_PATH.test(parsed.pathname)) continue;
    const key = parsed.origin + parsed.pathname;
    if (seen.has(key)) continue;
    seen.add(key);
    links.push(key);
  }
  return links;
}

function findJobPosting(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findJobPosting(item);
      if (found) return found;
    }
    return null;
  }
  const record = node as Record<string, unknown>;
  const type = record['@type'];
  if (type === 'JobPosting' || (Array.isArray(type) && type.includes('JobPosting'))) return record;
  return findJobPosting(record['@graph']);
}

/** The employer's application link on the page: an off-site "apply" button. */
function applicationLink(html: string, pageUrl: string): string | null {
  const host = new URL(pageUrl).host;
  for (const anchor of parse(html).querySelectorAll('a')) {
    // Tatweel (ـ) is used for styling in Arabic buttons: "قــدّم".
    const text = clean(anchor.text).replace(/ـ/g, '');
    if (!/قدّم|قدم|تقديم|apply/i.test(text)) continue;
    const url = absolute(anchor.getAttribute('href'), pageUrl);
    if (!url || !/^https?:/i.test(url)) continue;
    if (new URL(url).host === host) continue;
    if (/(^|\.)t\.me$|apple\.com|play\.google\.com/i.test(new URL(url).host)) continue;
    return url;
  }
  return null;
}

/** JobPosting data from a job page, or null when the page has none. */
export function parseJobPosting(html: string, pageUrl: string): JobPostingEntry | null {
  let job: Record<string, unknown> | null = null;
  for (const script of parse(html).querySelectorAll('script')) {
    if (script.getAttribute('type') !== 'application/ld+json') continue;
    try {
      job = findJobPosting(JSON.parse(script.textContent));
    } catch {
      job = null;
    }
    if (job) break;
  }
  if (!job) return null;

  const organisation = (job.hiringOrganization ?? {}) as Record<string, unknown>;
  const locations = Array.isArray(job.jobLocation) ? job.jobLocation : [job.jobLocation];
  const firstLocation = (locations[0] ?? {}) as Record<string, unknown>;
  const address = (firstLocation.address ?? {}) as Record<string, unknown>;
  const validThrough = typeof job.validThrough === 'string' ? job.validThrough : null;

  return {
    title: clean(String(job.title ?? '')),
    organisation: clean(String(organisation.name ?? '')),
    logoUrl: absolute(typeof organisation.logo === 'string' ? organisation.logo : null, pageUrl),
    city: clean(String(address.addressLocality ?? '')),
    description: htmlToPlain(String(job.description ?? '')).replace(/\.\.\.$/, '…').slice(0, 1200),
    applyUrl: applicationLink(html, pageUrl),
    expiresAt: validThrough && !Number.isNaN(Date.parse(validThrough)) ? new Date(validThrough).toISOString() : null,
    employmentType: String(job.employmentType ?? ''),
  };
}

/** CO-OP or graduate programme, from the listing page's address. */
export function typeFromSourceUrl(pageUrl: string): 'coop' | 'gdp' | null {
  const path = decodeURIComponent(new URL(pageUrl).pathname).toLowerCase();
  if (/co-?op|تعاوني|intern/.test(path)) return 'coop';
  if (/fresh|grad|gdp|خريج/.test(path)) return 'gdp';
  return null;
}
