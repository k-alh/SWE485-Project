/**
 * Trimmed copies of the two new kinds of source: a job board whose job pages carry
 * schema.org JobPosting data, and a public Telegram channel's web preview.
 */

const jobLink = (id: string, title: string, org: string) =>
  `<a style="color:inherit" href="/jobs/${id}"><div><img src="/logos/${id}.png" alt="${org}"></div><div><div>${title}</div><span>${org}</span></div></a>`;

export const BOARD_JOBS = ['job-bupa', 'job-acme', 'job-old'] as const;
/** Listed but gone: the board answers 404. They pad the list past the closing threshold. */
export const BOARD_MISSING = Array.from({ length: 8 }, (_, index) => `job-gone-${index}`);

export function boardListPage(jobs: readonly string[] = BOARD_JOBS): string {
  return `<!DOCTYPE html><html dir="rtl"><body>
<nav><a href="/">الرئيسية</a><a href="/coop">تدريب تعاوني</a><a href="/companies/bupa">بوبا</a></nav>
<main>${jobs.map((id) => jobLink(id, `وظيفة ${id}`, 'جهة')).join('')}
${BOARD_MISSING.map((id) => jobLink(id, 'وظيفة', 'جهة')).join('')}</main></body></html>`;
}

const jobPage = (posting: Record<string, unknown>, applyHref: string) => `<!DOCTYPE html><html><head>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList' })}</script>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'JobPosting', ...posting })}</script>
</head><body><h1>${String(posting.title)}</h1>
<a href="https://t.me/careers_ksa_bot">تابعنا على تيليجرام</a>
<a href="${applyHref}" target="_blank" rel="noopener noreferrer">قــدّم على هذه الوظيفة<svg></svg></a>
<a href="/jobs">كل الوظائف</a></body></html>`;

export const BOARD_PAGES: Record<string, string> = {
  '/jobs/job-bupa': jobPage(
    {
      title: 'تدريب تعاوني - أداء الأعمال والتخطيط',
      description:
        '<p>المساهمة في وظيفة أداء الأعمال والتخطيط من خلال تقديم تقارير ورؤى تُمكّن الإدارة من اتخاذ القرارات &amp; المتابعة...</p>',
      datePosted: '2026-12-08T08:46:11.000Z',
      validThrough: '2099-01-11T08:28:51.724Z',
      hiringOrganization: { '@type': 'Organization', name: 'بوبا العربية', logo: '/logos/bupa.png' },
      jobLocation: { '@type': 'Place', address: { addressLocality: 'جدة', addressCountry: 'SA' } },
      employmentType: 'INTERN',
    },
    'https://careers.bupa.example/jobs/coop-business-performance-1100093447/',
  ),
  '/jobs/job-acme': jobPage(
    {
      title: 'Engineering Co-op Trainee',
      description: '<p>Six months of cooperative training with the operations engineering team in the Eastern Province.</p>',
      validThrough: '2099-02-01T00:00:00.000Z',
      hiringOrganization: { '@type': 'Organization', name: 'Acme Arabia' },
      jobLocation: [{ '@type': 'Place', address: { addressLocality: 'Alkhubar' } }],
    },
    'https://jobs.acme.example/apply/42?utm_source=board',
  ),
  '/jobs/job-old': jobPage(
    {
      title: 'تدريب صيفي منتهي',
      description: '<p>برنامج تدريب صيفي انتهت مدة عرضه على اللوحة منذ مدة طويلة.</p>',
      validThrough: '2020-01-01T00:00:00.000Z',
      hiringOrganization: { '@type': 'Organization', name: 'شركة قديمة' },
      jobLocation: { '@type': 'Place', address: {} },
    },
    'https://old.example/apply',
  ),
};
