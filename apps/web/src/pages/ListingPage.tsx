import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { listingStatus } from '@talea/shared';
import type { ListingDto } from '@talea/shared';
import { ApiError, api } from '../api.js';
import { DeadlinePill } from '../components/DeadlinePill.js';
import { CvReviewCard, CvReviewResult, INITIAL_CV_STATE } from '../components/CvReview.js';
import type { CvState } from '../components/CvReview.js';
import { BriefcaseIcon, CalendarIcon, PinIcon, ShieldIcon } from '../components/Icons.js';
import { TYPE_LABELS, cityLabel, formatDate, orgInitial } from '../lib/ar.js';

function InfoTile({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="info-tile">
      <span className="info-tile__icon">{icon}</span>
      <span className="info-tile__text">
        <span className="info-tile__label">{label}</span>
        <span className="info-tile__value">{value}</span>
      </span>
    </div>
  );
}

export function ListingPage() {
  const { id } = useParams<{ id: string }>();

  const [listing, setListing] = useState<ListingDto | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [error, setError] = useState('');
  const [cv, setCv] = useState<CvState>(INITIAL_CV_STATE);
  const reviewHeadingRef = useRef<HTMLHeadingElement>(null);

  const showReview = () => {
    requestAnimationFrame(() => {
      reviewHeadingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      reviewHeadingRef.current?.focus({ preventScroll: true });
    });
  };

  useEffect(() => {
    if (!id) return;
    let active = true;
    setStatus('loading');
    setCv(INITIAL_CV_STATE);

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

  const logo = listing.logoUrl;
  const closed = listingStatus(listing) === 'closed';

  const deadlineText =
    listing.registrationClosed && !listing.deadline ? 'انتهى التسجيل' : formatDate(listing.deadline);

  return (
    <>
      <nav className="breadcrumb" aria-label="مسار التنقل">
        <Link to="/">الفرص</Link>
        <span aria-hidden="true">‹</span>
        <span aria-current="page" dir="auto">
          {listing.organisation}
        </span>
      </nav>

      <article className="detail">
        <header className="detail__head">
          {logo ? (
            <img className="detail__logo" src={logo} alt="" width={88} height={88} decoding="async" />
          ) : (
            <span className="monogram monogram--large" aria-hidden="true">
              {orgInitial(listing.organisation)}
            </span>
          )}
          <div className="detail__head-text">
            <p className="detail__org" dir="auto">
              {listing.organisation}
            </p>
            <h1 className="detail__title" dir="auto">
              {listing.title}
            </h1>
            <div className="card__meta">
              <DeadlinePill deadline={listing.deadline} registrationClosed={listing.registrationClosed} />
              <span className="pill pill--type">{TYPE_LABELS[listing.type]}</span>
            </div>
          </div>
        </header>

        <div className="detail__layout">
          <div className="detail__main">
            <div className="info-tiles">
              <InfoTile icon={<CalendarIcon size={20} />} label="آخر موعد للتقديم" value={deadlineText} />
              <InfoTile
                icon={<PinIcon size={20} />}
                label="المدينة"
                value={listing.city ? cityLabel(listing.city) : 'غير محددة'}
              />
              <InfoTile icon={<BriefcaseIcon size={20} />} label="النوع" value={TYPE_LABELS[listing.type]} />
            </div>

            {cv.phase === 'done' && cv.review && (
              <CvReviewResult review={cv.review} fileName={cv.fileName} headingRef={reviewHeadingRef} />
            )}

            {listing.description && (
              <section className="section-card" aria-labelledby="about-heading">
                <h2 id="about-heading">عن البرنامج</h2>
                <p className="prose" dir="auto">
                  {listing.description}
                </p>
              </section>
            )}
          </div>

          <aside className="detail__aside" aria-label="التقديم">
            <div className="apply-card">
              <h2>التقديم الرسمي</h2>
              <p>
                لا تقدّم طليعة الطلبات نيابةً عنك. يتم التقديم عبر موقع الجهة نفسها، فتحقّق من التفاصيل
                هناك.
              </p>
              {listing.applyUrl ? (
                <a
                  className={`btn btn--large btn--block ${closed ? 'btn--ghost' : 'btn--primary'}`}
                  href={listing.applyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {listing.applyUrl.startsWith('mailto:')
                    ? 'التقديم عبر البريد الإلكتروني'
                    : closed
                      ? 'صفحة التقديم الرسمية'
                      : 'التقديم الرسمي'}{' '}
                  <span aria-hidden="true">↖</span>
                </a>
              ) : (
                <p>لا يوجد رابط تقديم لهذه الفرصة بعد.</p>
              )}
              <Link className="btn btn--ghost btn--large btn--block" to="/">
                كل الفرص
              </Link>
            </div>
            <CvReviewCard listingId={listing.id} state={cv} onChange={setCv} onShowReview={showReview} />
            <p className="source-note">
              <ShieldIcon size={16} />
              <span>المعلومات من الصفحة الرسمية للجهة، وتُحدَّث يوميًا.</span>
            </p>
          </aside>
        </div>
      </article>
    </>
  );
}
