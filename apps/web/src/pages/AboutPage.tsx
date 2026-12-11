import { Link } from 'react-router-dom';
import { BriefcaseIcon, CalendarIcon, SearchIcon, ShieldIcon } from '../components/Icons.js';
import { CONTACT_EMAIL, CONTACT_MAILTO } from '../lib/site.js';

const FEATURES = [
  {
    icon: <BriefcaseIcon size={20} />,
    title: 'كل الفرص في مكان واحد',
    text: 'اسم الجهة، والمدينة، وآخر موعد للتقديم، ونبذة قصيرة عن كل برنامج، في صفحة واحدة.',
  },
  {
    icon: <CalendarIcon size={20} />,
    title: 'المواعيد أولًا',
    text: 'الفرص الأقرب إغلاقًا تظهر أولًا، وتُعلَّم كل فرصة تُغلق خلال سبعة أيام حتى لا تفوتك.',
  },
  {
    icon: <SearchIcon size={20} />,
    title: 'بحث وتصفية',
    text: 'ابحث باسم الجهة أو البرنامج أو المدينة، وصفِّ النتائج حسب النوع والمدينة وحالة التقديم.',
  },
  {
    icon: <ShieldIcon size={20} />,
    title: 'دون حساب',
    text: 'تصفّح كل شيء مباشرة؛ لا تسجيل ولا كلمات مرور، ولا نطلب أي بيانات شخصية.',
  },
];

export function AboutPage() {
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

      <section className="about__section" aria-labelledby="features-heading">
        <h2 id="features-heading">ماذا تجد في طليعة؟</h2>
        <div className="about__features">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="section-card about__feature">
              <span className="info-tile__icon">{feature.icon}</span>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="about__columns">
        <section className="section-card" aria-labelledby="updates-heading">
          <h2 id="updates-heading">كيف تُحدَّث الفرص؟</h2>
          <p className="prose">
            تراجع طليعة صفحات الفرص العامة مرة كل يوم، وتأخذ من كل إعلان اسم الجهة والمدينة والموعد
            ورابط التقديم، ثم تنشر الفرص الجديدة تلقائيًا. ويستطيع المشرف تعديل أي فرصة أو إخفاءها إذا لم
            تعد متاحة.
          </p>
        </section>

        <section className="section-card" aria-labelledby="apply-heading">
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
