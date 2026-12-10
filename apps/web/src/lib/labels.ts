import type { AcademicYear, EligibilityHint } from '@talea/shared';
import { yearLabel } from './ar.js';

export { formatDate } from './ar.js';

export function eligibilityText(years: readonly AcademicYear[]): string {
  if (years.length === 0) return 'غير محدد';
  const sorted = [...years].sort((a, b) => {
    if (a === 'graduate') return 1;
    if (b === 'graduate') return -1;
    return a - b;
  });
  return sorted.map(yearLabel).join('، ');
}

export function eligibilityHintText(
  hint: EligibilityHint,
  years: readonly AcademicYear[],
): string {
  if (hint === 'eligible') return 'متاحة لسنتك الدراسية';
  if (hint === 'not_yet') return `مخصّصة لـ: ${eligibilityText(years)}`;
  return eligibilityText(years);
}
