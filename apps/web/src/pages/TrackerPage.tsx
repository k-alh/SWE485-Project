import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ALLOWED_TRANSITIONS, TRACKER_STATUSES, listingStatus } from '@talea/shared';
import type { TrackerEntryDto, TrackerStatus } from '@talea/shared';
import { api } from '../api.js';
import { useAuth } from '../auth.js';
import { DeadlinePill } from '../components/DeadlinePill.js';
import { STATUS_LABELS, TYPE_LABELS, yearLabel } from '../lib/ar.js';

export function TrackerPage() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<TrackerEntryDto[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [busyEntryId, setBusyEntryId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .tracker()
      .then((result) => {
        if (!active) return;
        setEntries(result.items);
        setStatus('ready');
      })
      .catch((caught) => {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : 'تعذّر تحميل متابعتك.');
        setStatus('error');
      });
    return () => {
      active = false;
    };
  }, []);

  const move = async (entry: TrackerEntryDto, to: TrackerStatus) => {
    setBusyEntryId(entry.id);
    setError('');
    try {
      const result = await api.transition(entry.id, to);
      setEntries((previous) =>
        previous.map((item) => (item.id === result.entry.id ? result.entry : item)),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذّر تحديث هذا الطلب.');
    } finally {
      setBusyEntryId(null);
    }
  };

  const total = entries.length;

  return (
    <>
      <section className="hero hero--compact">
        <span className="hero__kicker">متابعتي</span>
        <h1 className="hero__title">أين وصل كل طلب من طلباتك.</h1>
        <p className="hero__lede">
          انقل كل طلب مرحلة واحدة في كل مرة. «مرفوض» مرحلة نهائية ولا يمكن إعادة فتحها.
        </p>
      </section>

      {error && (
        <div className="callout callout--error" role="alert" style={{ marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      {status === 'loading' && <p className="loading">جارٍ تحميل متابعتك…</p>}

      {status === 'error' && (
        <div className="callout callout--error" role="alert">
          {error}
        </div>
      )}

      {status === 'ready' && total === 0 && (
        <div className="empty-state">
          <h2>لا توجد طلبات في متابعتك</h2>
          <p>احفظ فرصة من صفحة الفرص وستظهر هنا.</p>
          <Link className="btn btn--primary" to="/">
            تصفّح الفرص
          </Link>
        </div>
      )}

      {status === 'ready' && total > 0 && (
        <div className="pipeline">
          {TRACKER_STATUSES.map((column) => {
            const columnEntries = entries.filter((entry) => entry.status === column);
            return (
              <section className="column" key={column} aria-labelledby={`col-${column}`}>
                <div className="column__head">
                  <h2 className="column__title" id={`col-${column}`}>
                    {STATUS_LABELS[column]}
                  </h2>
                  <span className="column__count">{columnEntries.length}</span>
                </div>

                {columnEntries.length === 0 && <p className="column__empty">لا شيء هنا بعد.</p>}

                {columnEntries.map((entry) => {
                  const nextStatuses = ALLOWED_TRANSITIONS[entry.status];
                  const closed = listingStatus(entry.listing) === 'closed';
                  return (
                    <article className="entry" key={entry.id}>
                      <span className="entry__org" dir="auto">{entry.listing.organisation}</span>
                      <Link className="entry__title" to={`/listings/${entry.listing.id}`} dir="auto">
                        {entry.listing.title}
                      </Link>
                      <div className="card__meta">
                        <span>{TYPE_LABELS[entry.listing.type]}</span>
                        {closed ? (
                          <span className="pill pill--closed">مغلقة</span>
                        ) : (
                          <DeadlinePill deadline={entry.listing.deadline} registrationClosed={entry.listing.registrationClosed} />
                        )}
                      </div>

                      {nextStatuses.length > 0 && (
                        <div className="entry__actions">
                          {nextStatuses.map((next) => (
                            <button
                              key={next}
                              type="button"
                              className={
                                next === 'rejected'
                                  ? 'btn btn--danger btn--small'
                                  : 'btn btn--ghost btn--small'
                              }
                              onClick={() => move(entry, next)}
                              disabled={busyEntryId === entry.id}
                            >
                              {next === 'rejected' ? 'مرفوض' : `نقل إلى: ${STATUS_LABELS[next]}`}
                            </button>
                          ))}
                        </div>
                      )}

                      {nextStatuses.length === 0 && (
                        <p className="field__hint">نتيجة نهائية. لا توجد مراحل أخرى.</p>
                      )}
                    </article>
                  );
                })}
              </section>
            );
          })}
        </div>
      )}

      {user && (
        <p className="field__hint" style={{ marginTop: '1.5rem' }}>
          مسجّل الدخول باسم {user.name}
          {user.academicYear
            ? ` · ${yearLabel(user.academicYear)}`
            : ''}
        </p>
      )}
    </>
  );
}
