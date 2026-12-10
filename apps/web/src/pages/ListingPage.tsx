import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { eligibilityHint } from '@talea/shared';
import type { ListingDto } from '@talea/shared';
import { ApiError, api } from '../api.js';
import { useAuth } from '../auth.js';
import { DeadlinePill } from '../components/DeadlinePill.js';
import { eligibilityHintText, eligibilityText, formatDate } from '../lib/labels.js';
import { organisationProfile } from '../lib/organisations.js';
import { TYPE_LABELS, cityLabel } from '../lib/ar.js';

export function ListingPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [listing, setListing] = useState<ListingDto | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [error, setError] = useState('');
  const [tracked, setTracked] = useState(false);
  const [saving, setSaving] = useState(false);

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

  useEffect(() => {
    if (!user || user.role === 'admin' || !id) {
      setTracked(false);
      return;
    }
    let active = true;
    api
      .tracker()
      .then((result) => {
        if (active) setTracked(result.items.some((entry) => entry.listingId === id));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user, id]);

  const handleSave = async () => {
    if (!listing) return;
    if (!user) {
      navigate(`/login?next=/listings/${listing.id}`);
      return;
    }
    setSaving(true);
    try {
      await api.track(listing.id);
      setTracked(true);
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'ALREADY_TRACKED') {
        setTracked(true);
      } else {
        setError(caught instanceof Error ? caught.message : 'تعذّر حفظ هذه الفرصة.');
      }
    } finally {
      setSaving(false);
    }
  };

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

  const hint = eligibilityHint(listing.eligibilityYears, user?.academicYear ?? null);
  const organisation = organisationProfile(listing.organisation);
  const logo = organisation?.logo ?? listing.logoUrl;
  const website = organisation?.website ?? null;
  const canTrack = user?.role !== 'admin';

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
              <img
                className="detail__logo"
                src={logo ?? ''}
                alt=""
                width={46}
                height={46}
                decoding="async"
              />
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
          <h1 className="detail__title" dir="auto">{listing.title}</h1>
          <div className="card__meta">
            <span className="pill pill--type">{TYPE_LABELS[listing.type]}</span>
            {listing.city && <span>{cityLabel(listing.city)}</span>}
            <DeadlinePill deadline={listing.deadline} registrationClosed={listing.registrationClosed} />
          </div>
        </header>

        <p className="prose" dir="auto">{listing.description}</p>

        <aside className="side-panel" aria-label="الموعد والأهلية والمتابعة">
          <div className="side-panel__row">
            <span className="side-panel__label">آخر موعد للتقديم</span>
            <span>{listing.registrationClosed && !listing.deadline ? 'انتهى التسجيل' : formatDate(listing.deadline)}</span>
          </div>

          <div className="side-panel__row">
            <span className="side-panel__label">السنوات المؤهلة</span>
            <span>{eligibilityText(listing.eligibilityYears)}</span>
            {listing.eligibilityYears.length > 0 && (
              <span className={`pill pill--${hint}`}>{eligibilityHintText(hint, listing.eligibilityYears)}</span>
            )}
          </div>

          <div className="side-panel__row">
            <span className="side-panel__label">النوع</span>
            <span>{TYPE_LABELS[listing.type]}</span>
          </div>

          {listing.applyUrl && (
            <div className="side-panel__action">
              <a className="btn btn--primary" href={listing.applyUrl} target="_blank" rel="noopener noreferrer">
                التقديم الرسمي <span aria-hidden="true">↖</span>
              </a>
            </div>
          )}

          {canTrack && (
            <div className="side-panel__action">
              {tracked ? (
                <Link className="btn btn--ghost" to="/tracker">
                  في متابعتك — افتحها
                </Link>
              ) : (
                <button type="button" className="btn btn--clay" onClick={handleSave} disabled={saving}>
                  {saving ? 'جارٍ الحفظ…' : 'حفظ في متابعتي'}
                </button>
              )}
            </div>
          )}

          <p className="field__hint">
            لا تقدّم طليعة الطلبات نيابةً عنك. قدّم عبر موقع الجهة نفسها، ثم سجّل تقدّمك هنا.
          </p>
        </aside>
      </article>
    </>
  );
}
