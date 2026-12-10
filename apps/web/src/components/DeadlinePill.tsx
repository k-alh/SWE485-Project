import { deadlineStatus, daysUntil } from '@talea/shared';
import { daysLabel } from '../lib/ar.js';

export function DeadlinePill({ deadline }: { deadline: string }) {
  const status = deadlineStatus(deadline);
  const days = daysUntil(deadline);

  let label: string;
  if (status === 'closed') {
    label = 'مغلقة';
  } else if (days === 0) {
    label = 'تُغلق اليوم';
  } else if (status === 'closing_soon') {
    label = `تُغلق خلال ${daysLabel(days)}`;
  } else {
    label = `مفتوحة · ${daysLabel(days)}`;
  }

  return <span className={`pill pill--${status}`}>{label}</span>;
}
