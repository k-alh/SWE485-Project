/** Content and geometry of the About page's feature hub. */

export type HubTone = 'green' | 'teal' | 'violet' | 'pink' | 'amber' | 'blue' | 'olive' | 'rose';

export interface HubFeature {
  title: string;
  description: string;
  tone: HubTone;
  /** Angle on the orbit in degrees: 0 is the right, 90 the bottom. */
  angle: number;
  /** An address inside Talea; the home page reads ?type, ?status and ?assistant. */
  cta: { label: string; to: string };
}

export const HUB_FEATURES: HubFeature[] = [
  {
    title: 'التدريب التعاوني',
    description: 'جهات تستقبل متدربي التدريب التعاوني، مع المدينة وآخر موعد ورابط التقديم الرسمي.',
    tone: 'green',
    angle: -90,
    cta: { label: 'تصفّح الفرص', to: '/?type=coop' },
  },
  {
    title: 'برامج الخريجين',
    description: 'برامج تطوير الخريجين في الجهات الكبرى، في القائمة نفسها ومعها مواعيدها.',
    tone: 'teal',
    angle: -42,
    cta: { label: 'عرض البرامج', to: '/?type=gdp' },
  },
  {
    title: 'المساعد الذكي',
    description: 'اكتب تخصصك ومدينتك، ويقترح لك المساعد فرصًا منشورة تناسبك مع سبب لكل واحدة.',
    tone: 'violet',
    angle: 0,
    cta: { label: 'اسأل المساعد', to: '/?assistant=open' },
  },
  {
    title: 'مراجعة السيرة',
    description: 'ارفع سيرتك في صفحة أي فرصة، واحصل على نصائح محددة لتكون مرشحًا أقوى لها.',
    tone: 'pink',
    angle: 42,
    cta: { label: 'اختر فرصة وجرّب', to: '/?status=open' },
  },
  {
    title: 'المواعيد أولًا',
    description: 'الفرص الأقرب إغلاقًا تظهر أولًا، وتُعلَّم كل فرصة تُغلق خلال سبعة أيام.',
    tone: 'amber',
    angle: 90,
    cta: { label: 'ما يُغلق قريبًا', to: '/?status=closing_soon' },
  },
  {
    title: 'روابط رسمية',
    description: 'كل زر «قدّم الآن» يأخذك إلى صفحة التقديم الرسمية للجهة نفسها.',
    tone: 'blue',
    angle: 138,
    cta: { label: 'كيف يتم التقديم', to: '/about#apply' },
  },
  {
    title: 'تحديث يومي',
    description: 'تُراجَع مصادر الفرص كل صباح، وتُنشر الجديدة تلقائيًا.',
    tone: 'olive',
    angle: 180,
    cta: { label: 'كيف تُحدَّث الفرص', to: '/about#updates' },
  },
  {
    title: 'بحث وتصفية',
    description: 'ابحث باسم الجهة أو البرنامج أو المدينة، وصفِّ حسب النوع والحالة.',
    tone: 'rose',
    angle: 222,
    cta: { label: 'ابدأ البحث', to: '/' },
  },
];

export const HUB_SIZE = { width: 900, height: 680 };
export const HUB_CENTER = { x: 450, y: 340, rx: 372, ry: 260 };
const TILE = 92;
const LINE_END = 150; // just outside the rings

export interface HubNode {
  x: number;
  y: number;
  /** Curved line from beside the tile to the edge of the rings. */
  path: string;
  labelBelow: boolean;
}

export function hubLayout(): HubNode[] {
  const { x: cx, y: cy, rx, ry } = HUB_CENTER;
  return HUB_FEATURES.map(({ angle }) => {
    const t = (angle * Math.PI) / 180;
    const x = cx + rx * Math.cos(t);
    const y = cy + ry * Math.sin(t);
    const d = Math.hypot(cx - x, cy - y);
    const ux = (cx - x) / d;
    const uy = (cy - y) / d;
    const sx = x + ux * (TILE / 2 + 22);
    const sy = y + uy * (TILE / 2 + 22);
    const ex = cx - ux * LINE_END;
    const ey = cy - uy * LINE_END;
    const qx = (sx + ex) / 2 - uy * 26;
    const qy = (sy + ey) / 2 + ux * 26;
    const f = (n: number) => n.toFixed(1);
    return {
      x,
      y,
      path: `M${f(sx)} ${f(sy)} Q${f(qx)} ${f(qy)} ${f(ex)} ${f(ey)}`,
      labelBelow: Math.sin(t) > 0.15,
    };
  });
}
