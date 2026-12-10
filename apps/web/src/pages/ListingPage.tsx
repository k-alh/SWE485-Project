import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { listingStatus } from '@talea/shared';
import type { ListingDto } from '@talea/shared';
import { ApiError, api } from '../api.js';
import { DeadlinePill } from '../components/DeadlinePill.js';
import { TYPE_LABELS, cityLabel, formatDate } from '../lib/ar.js';
import { organisationProfile } from '../lib/organisations.js';

export function ListingPage() {
  const { id } = useParams<{ id: string }>();

  const [listing, setListing] = useState<ListingDto | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    let active = true;
    setStatus('loading');

    api
      .listing(id)
      .then((result) => {
        if (!active) return;
        setListing(result.listing);
        setStatus('ready');
      })
      .catch((caught) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 404) {
          setStatus('missing');
        } else {
          setError(caught instanceof Error ? caught.message : 'تعذّر تحميل هذه الفرصة.');
          setStatus('error');
        }
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (status === 'loading') return <p className="loading">جارٍ التحميل…</p>;

  if (status === 'missing') {
    return (
      <div className="empty-state">
        <h1>الفرصة غير موجودة</h1>
        <p>ربما حُذفت أو نُقلت إلى الأرشيف.</p>
        <Link className="btn btn--primary" to="/">
          العودة إلى الفرص
        </Link>
      </div>
    );
  }

  if (status === 'error' || !listing) {
    return (
      <div className="callout callout--error" role="alert">
        {error || 'تعذّر تحميل هذه الفرصة.'}
      </div>
    );
  }

  const organisation = organisationProfile(listing.organisation);
  const logo = organisation?.logo ?? listing.logoUrl;
  const website = organisation?.website ?? null;
  const closed = listingStatus(listing) === 'closed';

  return (
    <>
      <Link className="back-link" to="/">
        <span aria-hidden="true">→</span> كل الفرص
      </Link>

      <article className="detail">
        <header className="detail__head">
          {website ? (
            <a
              className="detail__org detail__org--link"
              href={website}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${listing.organisation} — الموقع الرسمي، يفتح في نافذة جديدة`}
            >
              {logo && <img className="detail__logo" src={logo} alt="" width={46} height={46} decoding="async" />}
              <span className="detail__org-text">
                <span dir="auto">{listing.organisation}</span>
                <span className="detail__org-cta">
                  زيارة الموقع الرسمي{' '}
                  <span className="detail__org-arrow" aria-hidden="true">
                    ↖
                  </span>
                </span>
              </span>
            </a>
          ) : (
            <p className="detail__org detail__org--link">
              {logo && <img className="detail__logo" src={logo} alt="" width={46} height={46} decoding="async" />}
              <span dir="auto">{listing.organisation}</span>
            </p>
          )}
          <h1 className="detail__title" dir="auto">
            {listing.title}
          </h1>
          <div className="card__meta">
            <span className="pill pill--type">{TYPE_LABELS[listing.type]}</span>
            {listing.city && <span>{cityLabel(listing.city)}</span>}
            <DeadlinePill deadline={listing.deadline} registrationClosed={listing.registrationClosed} />
          </div>
        </header>

        <p className="prose" dir="auto">
          {listing.description}
        </p>

        <aside className="side-panel" aria-label="الموعد والتقديم">
          <div className="side-panel__row">
            <span className="side-panel__label">آخر موعد للتقديم</span>
            <span>{listing.registrationClosed && !listing.deadline ? 'انتهى التسجيل' : formatDate(listing.deadline)}</span>
          </div>

          <div className="side-panel__row">
            <span className="side-panel__label">المدينة</span>
            <span>{listing.city ? cityLabel(listing.city) : 'غير محددة'}</span>
          </div>

          <div className="side-panel__row">
            <span className="side-panel__label">النوع</span>
            <span>{TYPE_LABELS[listing.type]}</span>
          </div>

          {listing.applyUrl && (
            <div className="side-panel__action">
              <a
                className={`btn ${closed ? 'btn--ghost' : 'btn--primary'}`}
                href={listing.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {closed ? 'صفحة التقديم الرسمية' : 'التقديم الرسمي'} <span aria-hidden="true">↖</span>
              </a>
            </div>
          )}

          <p className="field__hint">
            لا تقدّم طليعة الطلبات نيابةً عنك. يتم التقديم عبر موقع الجهة نفسها، فتحقّق من التفاصيل هناك.
          </p>
        </aside>
      </article>
    </>
  );
}
