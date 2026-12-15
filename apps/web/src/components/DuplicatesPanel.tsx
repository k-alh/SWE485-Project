import { useMemo, useState } from 'react';
import { findDuplicatePairs } from '@talea/shared';
import type { DuplicateReason, ListingDto } from '@talea/shared';
import { api } from '../api.js';
import { TYPE_LABELS, cityLabel, formatDate } from '../lib/ar.js';
import { sourceName } from '../lib/logo.js';
import { ListingLogo } from './ListingLogo.js';

const REASON_LABELS: Record<DuplicateReason, string> = {
  same_link: 'رابط التقديم نفسه',
  similar_title: 'الجهة نفسها وعنوان متشابه',
  same_deadline: 'الموعد النهائي نفسه',
};

function linkHost(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return null;
  }
}

function Side({
  listing,
  busy,
  onKeep,
}: {
  listing: ListingDto;
  busy: boolean;
  onKeep: () => void;
}) {
  const host = linkHost(listing.applyUrl);
  return (
    <div className="dup__side">
      <div className="dup__head">
        <ListingLogo logoUrl={listing.logoUrl} organisation={listing.organisation} size={44} />
        <div style={{ minWidth: 0 }}>
          <div className="table__sub" dir="auto">{listing.organisation}</div>
          <div className="table__title" dir="auto">{listing.title}</div>
        </div>
      </div>
      <dl className="dup__facts">
        <dt>المصدر</dt>
        <dd>
          <bdi>{sourceName(listing.admin?.source)}</bdi>
        </dd>
        <dt>النوع</dt>
        <dd>{TYPE_LABELS[listing.type]}{listing.city ? ` · ${cityLabel(listing.city)}` : ''}</dd>
        <dt>آخر موعد</dt>
        <dd>{listing.deadline ? formatDate(listing.deadline) : 'مفتوحة'}</dd>
        <dt>رابط التقديم</dt>
        <dd>
          {listing.applyUrl && host ? (
            <a href={listing.applyUrl} target="_blank" rel="noreferrer noopener" dir="ltr">
              {host}
            </a>
          ) : (
            '—'
          )}
        </dd>
        <dt>الشعار</dt>
        <dd>{listing.logoUrl ? 'موجود' : 'لا يوجد'}</dd>
      </dl>
      <button type="button" className="btn btn--primary btn--small" disabled={busy} onClick={onKeep}>
        الإبقاء على هذه
      </button>
    </div>
  );
}

/**
 * The same opportunity reached through two sources. The admin keeps one: the other is
 * archived as its copy and hands over a logo, link or deadline the kept one lacks. Or the
 * admin says they differ, and the pair is not suggested again.
 */
export function DuplicatesPanel({ listings, onResolved }: { listings: ListingDto[]; onResolved: () => Promise<void> }) {
  const [busyPair, setBusyPair] = useState<string | null>(null);
  const [error, setError] = useState('');

  const byId = useMemo(() => new Map(listings.map((listing) => [listing.id, listing])), [listings]);
  const pairs = useMemo(
    () =>
      findDuplicatePairs(
        listings.map((listing) => ({
          ...listing,
          duplicateOf: listing.admin?.duplicateOf ?? null,
          notDuplicateOf: listing.admin?.notDuplicateOf ?? [],
        })),
      ),
    [listings],
  );

  if (pairs.length === 0) return null;

  const act = async (key: string, call: () => Promise<unknown>) => {
    setBusyPair(key);
    setError('');
    try {
      await call();
      await onResolved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذّر حفظ القرار.');
    } finally {
      setBusyPair(null);
    }
  };

  return (
    <section className="panel dup" aria-labelledby="duplicates-title" style={{ marginBottom: '2.5rem' }}>
      <div className="results-line">
        <h2 className="panel__title" id="duplicates-title">
          فرص مكررة محتملة
        </h2>
        <span>{pairs.length}</span>
      </div>
      <p className="panel__note">
        فرص متشابهة وصلت من مصدرين. اختر التي تبقى منشورة: تُؤرشف الأخرى وتنتقل منها إلى المُبقاة أي
        معلومة ناقصة (الشعار أو رابط التقديم أو الموعد). ويمكن استعادة المؤرشفة من الجدول في أي وقت.
      </p>
      {error && (
        <div className="callout callout--error" role="alert" style={{ marginBottom: '1rem' }}>
          {error}
        </div>
      )}
      <ul className="dup__list">
        {pairs.map((pair) => {
          const a = byId.get(pair.a);
          const b = byId.get(pair.b);
          if (!a || !b) return null;
          const key = `${pair.a}:${pair.b}`;
          const busy = busyPair === key;
          return (
            <li key={key} className="dup__pair">
              <div className="dup__reasons">
                {pair.reasons.map((reason) => (
                  <span key={reason} className="pill">
                    {REASON_LABELS[reason]}
                  </span>
                ))}
              </div>
              <div className="dup__sides">
                <Side listing={a} busy={busy} onKeep={() => act(key, () => api.adminUpdateListing(b.id, { mergeInto: a.id }))} />
                <Side listing={b} busy={busy} onKeep={() => act(key, () => api.adminUpdateListing(a.id, { mergeInto: b.id }))} />
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--small"
                disabled={busy}
                onClick={() => act(key, () => api.adminUpdateListing(a.id, { notDuplicateOf: b.id }))}
              >
                ليستا مكررتين
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
