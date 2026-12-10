import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ExtractionHoldReason, SourceRunSummaryDto, SourcesStatusDto } from '@talea/shared';
import { api } from '../api.js';

const SKIP_REASON: Record<ExtractionHoldReason, string> = {
  flagged: 'نص مريب في الصفحة',
  missing: 'بيانات ناقصة',
  invalid: 'بيانات غير صالحة',
  duplicate: 'منشورة مسبقًا',
  closed: 'انتهى موعدها',
  ai_unavailable: 'الذكاء الاصطناعي غير متاح',
  manual: 'يدوي',
};

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function runError(error: string | null): string {
  if (!error) return '';
  if (error.includes('robots.txt')) return 'ملف robots.txt للموقع لا يسمح بقراءة هذه الصفحة.';
  if (error.includes('JavaScript') || error.includes('almost no text'))
    return 'الصفحة شبه فارغة — ربما تحتاج JavaScript أو تسجيل دخول.';
  if (error.includes('HTTP')) return `الموقع ردّ بخطأ (${error.replace(/\D+/g, '')}).`;
  if (error.includes('AI request failed')) return 'تعذّر الوصول إلى خدمة الذكاء الاصطناعي.';
  return 'تعذّر فحص المصدر.';
}

export function SourcesPanel() {
  const [status, setStatus] = useState<SourcesStatusDto | null>(null);
  const [loadError, setLoadError] = useState('');
  const [running, setRunning] = useState(false);
  const [lastRun, setLastRun] = useState<{ reason: string | null; results: SourceRunSummaryDto[] } | null>(null);

  const load = useCallback(async () => {
    try {
      setStatus(await api.adminSources());
      setLoadError('');
    } catch (caught) {
      setLoadError(caught instanceof Error ? caught.message : 'تعذّر تحميل المصادر.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const runNow = async () => {
    setRunning(true);
    try {
      const result = await api.adminRunSources();
      setLastRun(result);
      await load();
    } catch (caught) {
      setLoadError(caught instanceof Error ? caught.message : 'تعذّر تشغيل الفحص.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className="panel" aria-labelledby="sources-title" style={{ marginBottom: '1.25rem' }}>
      <div className="results-line" style={{ marginBottom: 0 }}>
        <h2 className="panel__title" id="sources-title">
          المصادر التلقائية
        </h2>
        <button
          type="button"
          className="btn btn--ghost btn--small"
          onClick={runNow}
          disabled={running || !status || status.sources.length === 0 || !status.aiConfigured}
        >
          {running ? 'جارٍ الفحص…' : 'فحص الآن'}
        </button>
      </div>

      <p className="panel__note">
        يفحص الذكاء الاصطناعي هذه المواقع يوميًا، ويضيف فرص التدريب التعاوني وبرامج الخريجين الجديدة
        مباشرة مع رابط للإعلان الأصلي. يتخطّى الفرص الناقصة أو المنتهية أو المكررة.
      </p>

      {loadError && (
        <div className="callout callout--error" role="alert">
          {loadError}
        </div>
      )}

      {status && (
        <div className="card__meta">
          {status.sources.length === 0 ? (
            <span>لا توجد مصادر — أضفها في متغير LISTING_SOURCES.</span>
          ) : (
            status.sources.map((source) => (
              <a key={source} className="pill pill--type ltr" href={source} target="_blank" rel="noopener noreferrer">
                {hostOf(source)}
              </a>
            ))
          )}
          <span className="pill pill--status">
            {status.schedule.startsWith('daily') ? 'يوميًا الساعة 6:00 صباحًا' : status.schedule}
          </span>
          {!status.aiConfigured && <span className="pill pill--closing_soon">أضف AI_API_KEY لتفعيل الفحص</span>}
        </div>
      )}

      {lastRun && (
        <div className={`callout ${lastRun.reason ? 'callout--warn' : 'callout--success'}`} role="status">
          {lastRun.reason ? (
            <span>لم يتم الفحص: {lastRun.reason}</span>
          ) : (
            <ul>
              {lastRun.results.map((result) => (
                <li key={result.source}>
                  <span className="ltr">{hostOf(result.source)}</span>:{' '}
                  {result.ok
                    ? `وُجدت ${result.found}، نُشرت ${result.published}، تم تخطّي ${result.skipped}`
                    : runError(result.error)}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {status && status.recent.length > 0 && (
        <ul className="activity">
          {status.recent.slice(0, 8).map((item) => (
            <li className="activity__item" key={item.id}>
              <div className="activity__head">
                {item.listingId ? (
                  <Link className="activity__title" to={`/listings/${item.listingId}`} dir="auto">
                    {item.title || 'بدون مسمى'}
                  </Link>
                ) : (
                  <span className="activity__title" dir="auto">
                    {item.title || 'بدون مسمى'}
                  </span>
                )}
                <span className={`pill ${item.outcome === 'published' ? 'pill--open' : 'pill--closed'}`}>
                  {item.outcome === 'published'
                    ? 'نُشرت'
                    : `تخطّي: ${item.reasons.map((reason) => SKIP_REASON[reason]).join('، ')}`}
                </span>
              </div>
              <span className="activity__sub">
                <span dir="auto">{item.organisation}</span> · <span className="ltr">{item.source}</span> ·{' '}
                {new Date(item.at).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'short' })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
