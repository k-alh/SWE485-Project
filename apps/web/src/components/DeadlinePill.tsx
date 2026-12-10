import { daysUntil, listingStatus } from '@talea/shared';
import { daysLabel } from '../lib/ar.js';

interface DeadlinePillProps {
  deadline: string | null;
  registrationClosed?: boolean;
}

export function DeadlinePill({ deadline, registrationClosed = false }: DeadlinePillProps) {
  const status = listingStatus({ deadline, registrationClosed });

  let label: string;
  if (registrationClosed) {
    label = 'انتهى التسجيل';
  } else if (deadline === null) {
    label = 'التسجيل مفتوح';
  } else {
    const days = daysUntil(deadline);
    if (status === 'closed') label = 'مغلقة';
    else if (days === 0) label = 'تُغلق اليوم';
    else if (status === 'closing_soon') label = `تُغلق خلال ${daysLabel(days)}`;
    else label = `مفتوحة · ${daysLabel(days)}`;
  }

  return <span className={`pill pill--${status}`}>{label}</span>;
}
