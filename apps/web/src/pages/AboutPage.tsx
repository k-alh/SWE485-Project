import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FeatureHub } from '../components/FeatureHub.js';
import { CONTACT_EMAIL, CONTACT_MAILTO } from '../lib/site.js';

export function AboutPage() {
  const { hash } = useLocation();

  // The page renders after the browser looks for #updates or #apply, so scroll here.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash]);

  return (
    <div className="about">
      <section className="hero hero--compact">
        <span className="hero__kicker">عن طليعة</span>
        <h1 className="hero__title">
          فرص التدريب التعاوني <span className="hero__accent">من غير بحث طويل</span>
        </h1>
        <p className="hero__lede">
          طليعة تجمع فرص التدريب التعاوني وبرامج تطوير الخريجين في السعودية في صفحة واحدة، حتى تعرف
          ما المفتوح الآن، وما يُغلق قريبًا، وأين تقدّم، دون أن تتنقّل بين عشرات المواقع.
        </p>
        <div className="hero__actions">
          <Link className="btn btn--primary btn--large" to="/">
            تصفّح الفرص <span aria-hidden="true">←</span>
          </Link>
        </div>
      </section>

      <FeatureHub />

      <div className="about__columns">
        <section className="section-card" id="updates" aria-labelledby="updates-heading">
          <h2 id="updates-heading">كيف تُحدَّث الفرص؟</h2>
          <p className="prose">
            تراجع طليعة صفحات الفرص العامة مرة كل يوم، وتأخذ من كل إعلان اسم الجهة والمدينة والموعد
            ورابط التقديم، ثم تنشر الفرص الجديدة تلقائيًا. ويستطيع المشرف تعديل أي فرصة أو إخفاءها إذا لم
            تعد متاحة.
          </p>
        </section>

        <section className="section-card" id="apply" aria-labelledby="apply-heading">
          <h2 id="apply-heading">التقديم من موقع الجهة</h2>
          <p className="prose">
            طليعة لا تستقبل طلبات ولا تقدّم نيابةً عنك. زر «قدّم الآن» ينقلك إلى صفحة التقديم الرسمية
            للجهة، وهناك تجد الشروط والتفاصيل النهائية، فتحقّق منها قبل أن تقدّم.
          </p>
        </section>
      </div>

      <section className="apply-card about__contact" id="contact" aria-labelledby="contact-heading">
        <h2 id="contact-heading">تواصل معنا</h2>
        <p>
          وجدت فرصة غير موجودة في طليعة، أو معلومة تحتاج إلى تصحيح؟ راسلنا وسنراجعها.
        </p>
        <div className="about__contact-row">
          <a className="btn btn--primary btn--large" href={CONTACT_MAILTO}>
            راسلنا بالبريد
          </a>
          <a className="text-link" href={CONTACT_MAILTO} dir="ltr">
            {CONTACT_EMAIL}
          </a>
        </div>
      </section>
    </div>
  );
}
