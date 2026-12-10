/**
 * Trimmed copies of a CO-OP directory page and its detail pages (structure as
 * served on 2026-12-10, scripts/styles/icons removed) used to test the reader.
 */

const card = (slug: string, logo: string, name: string, intro: string, badge: string, city: string) =>
  `<article><div><img src="https://dir.example/media/orgs/${logo}.png"><div><h3><a href="/coop/${slug}">${name}</a></h3><p>${intro}</p></div></div><div><span class="rounded-full">${badge}</span></div><div><span><span>${city}</span></span><span><span>بوابة التوظيف</span></span></div><div><a href="/coop/${slug}#letter">اكتب طلبي</a><span>التفاصيل ←</span></div></article>`;

export const LIST_PAGE = `<html><body><main><header><span class="rounded-full">رفيق التدريب التعاوني</span><h1>تدريبك التعاوني يبدأ من هنا</h1><p>جهات تستقبل متدربي التدريب التعاوني مع طرق التقديم الرسمية.</p></header>
<section><h2>دليل التدريب التعاوني</h2><div>
${card('pinsent-masons-coop', 'pinsent-masons', 'بنسنت ماسونز (Pinsent Masons)', 'تدريب تعاوني مدفوع في مكتب محاماة دولي بالرياض لطلاب القانون في سنتهم الأخيرة.', 'آخر يوم اليوم', 'الرياض')}
${card('elm-coop', 'c-elm-sa', 'شركة علم', 'برامج تدريب تعاوني لطلاب الجامعات تربط المعرفة الأكاديمية بالتجربة العملية.', 'باقي 41 يومًا', 'الرياض')}
${card('qiddiya-playfuture-coop', 'qiddiya', 'شركة القدية للاستثمار', 'برنامج مستقبل اللعب للتدريب التعاوني', 'التسجيل مفتوح', 'الرياض')}
${card('kacst-coop', 'kacst', 'مدينة الملك عبدالعزيز للعلوم والتقنية (كاكست)', 'تدريب عملي داخل مرافق كاكست لطلاب الجامعات والكليات.', 'انتهى التسجيل', 'الرياض')}
</div></section><section><h2>بدأت تدريبك؟</h2><a href="/coop/journal">مذكرة تدريبي</a></section></main></body></html>`;

const detail = (opts: {
  logo: string;
  org: string;
  title: string;
  badge: string;
  intro: string;
  timing?: string;
  place: string;
  apply: string;
  official: string;
}) => `<html><body><main><div><div><nav><a href="/coop">رفيق التدريب التعاوني</a><span>${opts.org}</span></nav>
<header><img src="https://dir.example/media/orgs/${opts.logo}.png"><div><p>${opts.org}</p><h1>${opts.title}</h1><div><span class="rounded-full">${opts.badge}</span></div></div></header>
<p>${opts.intro}</p>
<dl><div><span></span><div><dt>طريقة التقديم</dt><dd>بوابة التوظيف</dd></div></div>
${opts.timing ? `<div><span></span><div><dt>المواعيد</dt><dd>${opts.timing}</dd></div></div>` : ''}
<div><span></span><div><dt>المكان</dt><dd>${opts.place}</dd></div></div>
<div><span></span><div><dt>لغة التقديم</dt><dd>العربية</dd></div></div></dl></div>
<aside><section><h2>التقديم الرسمي</h2><p>التقديم من صفحة الجهة نفسها.</p><div><a href="${opts.apply}">صفحة التقديم الرسمية</a><a href="/opportunities/${opts.logo}-2027">صفحة الفرصة والنقاش</a></div></section>
<p><span>المعلومات من <a href="${opts.official}">المصدر الرسمي للجهة</a>، وآخر تحقق 11 نوفمبر 2026.</span></p></aside></div>
<div><div><a href="#letter">اكتب طلبي</a><a href="${opts.apply}">التقديم الرسمي</a></div></div></main></body></html>`;

export const DETAIL_PAGES: Record<string, string> = {
  '/coop/pinsent-masons-coop': detail({
    logo: 'pinsent-masons',
    org: 'بنسنت ماسونز (Pinsent Masons)',
    title: 'برنامج التدريب التعاوني في بنسنت ماسونز بالرياض',
    badge: 'آخر يوم اليوم',
    intro: 'تدريب تعاوني مدفوع في مكتب محاماة دولي بالرياض لطلاب القانون في سنتهم الأخيرة، مع محامين ومستشارين.',
    timing: 'التقديم مفتوح حتى 10 ديسمبر 2026',
    place: 'الرياض',
    apply: 'https://ehpy.fa.em5.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1004/jobs/preview/3742',
    official: 'https://www.pinsentmasons.com/en-gb/careers/early-talent/saudi-arabia/co-op-training-programme',
  }),
  '/coop/elm-coop': detail({
    logo: 'c-elm-sa',
    org: 'شركة علم',
    title: 'برامج التدريب التعاوني في علم',
    badge: 'باقي 41 يومًا',
    intro: 'برامج تدريب تعاوني لطلاب الجامعات تربط المعرفة الأكاديمية بالتجربة العملية.',
    timing: 'التقديم مفتوح حتى 20 يناير 2027',
    place: 'الرياض',
    apply: 'https://career.elm.sa/elm/go/Coop-Trainee-and-Training-Programs/7792200/',
    official: 'https://career.elm.sa/elm/go/Coop-Trainee-and-Training-Programs/7792200/',
  }),
  '/coop/qiddiya-playfuture-coop': detail({
    logo: 'qiddiya',
    org: 'شركة القدية للاستثمار',
    title: 'برنامج مستقبل اللعب للتدريب التعاوني',
    badge: 'التسجيل مفتوح',
    intro: 'تدريب في القدية بمسارات التقنية والأعمال المؤسسية والهندسة، مع خبراء في مشاريع القدية، وطريق للتقديم على برنامج تطوير الخريجين.',
    place: 'الرياض',
    apply: 'https://apply.workable.com/j/132E497D22',
    official: 'https://qiddiya.com/ar/careers/',
  }),
  '/coop/kacst-coop': detail({
    logo: 'kacst',
    org: 'مدينة الملك عبدالعزيز للعلوم والتقنية (كاكست)',
    title: 'برنامج التدريب التعاوني في كاكست',
    badge: 'انتهى التسجيل',
    intro: 'تدريب عملي داخل مرافق كاكست لطلاب الجامعات والكليات، مع متابعة وتقييم وشهادة بعد إتمام البرنامج.',
    timing: 'انتهى التسجيل في آخر دورة',
    place: 'الرياض، مدمج',
    apply: 'https://kacst.gov.sa/ar/internal/coop',
    official: 'https://kacst.gov.sa/ar/internal/coop',
  }),
};

/** 1×1 transparent PNG. */
export const LOGO_PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='),
  (char) => char.charCodeAt(0),
);
