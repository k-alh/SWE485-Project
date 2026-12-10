import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  ExtractionDraftDto,
  ExtractionHoldReason,
  ExtractionOutcomeDto,
  ListingInput,
} from '@talea/shared';
import { api } from '../api.js';
import { ListingForm } from '../components/ListingForm.js';
import { SourcesPanel } from '../components/SourcesPanel.js';
import type { ListingFormValues } from '../components/ListingForm.js';
import { TYPE_LABELS, cityLabel } from '../lib/ar.js';
import { formatDate } from '../lib/labels.js';

const HOLD_REASON_TEXT: Record<ExtractionHoldReason, string> = {
  flagged: 'يحتوي النص على أسطر تشبه التعليمات الموجّهة للذكاء الاصطناعي.',
  missing: 'لم يجد الذكاء الاصطناعي بعض الحقول المطلوبة في النص.',
  invalid: 'بعض القيم المستخرجة لا تستوفي شروط الفرصة.',
  duplicate: 'هذه الفرصة منشورة مسبقًا بنفس الجهة والمسمى وآخر موعد.',
  closed: 'آخر موعد للتقديم قد انتهى.',
  ai_unavailable: 'تعذّر الوصول إلى خدمة الذكاء الاصطناعي، فاستُخدم المستخرج الاحتياطي.',
  manual: 'النشر التلقائي متوقف لهذه العملية.',
};

const STEPS = ['قراءة النص', 'استخراج الحقول بالذكاء الاصطناعي', 'التحقق من الصحة والتكرار', 'النشر'];

interface ActivityItem {
  id: string;
  title: string;
  published: boolean;
  listingId: string | null;
  provider: string;
  at: Date;
}

function draftToFormValues(draft: ExtractionDraftDto): ListingFormValues {
  return {
    title: draft.fields.title,
    organisation: draft.fields.organisation,
    type: draft.fields.type,
    city: draft.fields.city,
    description: draft.fields.description,
    deadline: draft.fields.deadline,
    eligibilityYears: [...draft.fields.eligibilityYears],
  };
}

function providerLabel(provider: string): string {
  if (provider.startsWith('ai:')) return provider.slice(3);
  if (provider === 'mock') return 'المستخرج المحلي';
  return 'المستخرج الاحتياطي';
}

export function AdminPage() {
  const [rawText, setRawText] = useState('');
  const [autoPublish, setAutoPublish] = useState(true);
  const [step, setStep] = useState(-1);
  const [error, setError] = useState('');

  const [outcome, setOutcome] = useState<ExtractionOutcomeDto | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [activity, setActivity] = useState<ActivityItem[]>([]);

  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  const busy = step >= 0;

  const record = (item: ActivityItem) => setActivity((previous) => [item, ...previous].slice(0, 8));

  const handleRun = async () => {
    setError('');
    setPublishError('');
    setOutcome(null);
    setStep(0);
    // The request is a single call; the steps advance to show progress while it runs.
    timer.current = setInterval(() => setStep((current) => Math.min(current + 1, 2)), 900);
    try {
      const result = await api.adminExtract(rawText, autoPublish);
      setStep(3);
      setOutcome(result);
      record({
        id: result.draft.id,
        title: result.draft.fields.title || 'بدون مسمى',
        published: result.published,
        listingId: result.listing?.id ?? null,
        provider: result.draft.provider,
        at: new Date(),
      });
      if (result.published) setRawText('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذّر تحليل النص.');
    } finally {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      setTimeout(() => setStep(-1), 400);
    }
  };

  const handleApprove = async (input: ListingInput) => {
    if (!outcome) return;
    setPublishing(true);
    setPublishError('');
    try {
      const result = await api.adminCreateListing(input, outcome.draft.id);
      record({
        id: `${outcome.draft.id}-manual`,
        title: result.listing.title,
        published: true,
        listingId: result.listing.id,
        provider: outcome.draft.provider,
        at: new Date(),
      });
      setOutcome({ ...outcome, published: true, listing: result.listing, holdReasons: [] });
      setRawText('');
    } catch (caught) {
      setPublishError(caught instanceof Error ? caught.message : 'تعذّر نشر هذه الفرصة.');
    } finally {
      setPublishing(false);
    }
  };

  const held = outcome && !outcome.published;

  return (
    <>
      <section className="hero hero--compact">
        <span className="hero__kicker">الإضافة بالذكاء الاصطناعي</span>
        <h1 className="hero__title">فرص جديدة كل يوم، دون إدخال يدوي.</h1>
        <p className="hero__lede">
          يفحص الذكاء الاصطناعي المصادر يوميًا وينشر الفرص الجديدة مباشرة. ويمكنك أيضًا لصق أي إعلان
          ليستخرج بياناته وينشره إذا كانت كاملة وسليمة.
        </p>
      </section>

      <SourcesPanel />

      <h2 className="panel__title" style={{ margin: '0.5rem 0 0.9rem' }}>
        أو الصق إعلانًا يدويًا
      </h2>

      <div className="admin-grid">
        <section className="panel" aria-labelledby="ingest-title">
          <h2 className="panel__title" id="ingest-title">
            نص الإعلان
          </h2>
          <p className="panel__note">
            يعتمد الذكاء الاصطناعي على النص الملصق فقط، دون أي بحث خارجي. يمكن أن يكون النص بالعربية أو
            الإنجليزية.
          </p>

          <div className="form__row">
            <label className="field__label" htmlFor="raw-text">
              النص كما وصلك
            </label>
            <textarea
              id="raw-text"
              className="textarea textarea--tall"
              dir="auto"
              value={rawText}
              onChange={(event) => setRawText(event.target.value)}
              placeholder="الصق نص الإعلان هنا: البريد، أو رسالة واتساب، أو نص منسوخ من ملف…"
            />
            <span className="field__hint">{rawText.trim().length} / 8000 حرف</span>
          </div>

          <label className="checkbox" style={{ width: 'fit-content' }}>
            <input
              type="checkbox"
              checked={autoPublish}
              onChange={(event) => setAutoPublish(event.target.checked)}
            />
            النشر تلقائيًا عندما تكون البيانات كاملة
          </label>

          {error && (
            <div className="callout callout--error" role="alert">
              {error}
            </div>
          )}

          <div>
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleRun}
              disabled={busy || rawText.trim().length < 20}
            >
              {busy ? 'جارٍ المعالجة…' : autoPublish ? 'تحليل ونشر' : 'تحليل فقط'}
              {!busy && (
                <span className="btn__arrow" aria-hidden="true">
                  ←
                </span>
              )}
            </button>
          </div>

          {busy && (
            <ol className="steps" aria-live="polite">
              {STEPS.map((label, index) => (
                <li
                  key={label}
                  className={`step${index < step ? ' step--done' : index === step ? ' step--active' : ''}`}
                >
                  <span className="step__dot">{index < step ? '✓' : index + 1}</span>
                  {label}
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="panel" aria-labelledby="result-title">
          <h2 className="panel__title" id="result-title">
            النتيجة
          </h2>

          {!outcome && (
            <p className="panel__note">
              لا توجد نتيجة بعد. الصق نص إعلان واضغط «تحليل ونشر».
            </p>
          )}

          {outcome?.published && outcome.listing && (
            <div className="callout callout--success" role="status">
              <span className="callout__title">تم النشر في صفحة الفرص</span>
              <span>
                «<span dir="auto">{outcome.listing.title}</span>» —{' '}
                <span dir="auto">{outcome.listing.organisation}</span>،{' '}
                {cityLabel(outcome.listing.city)}، {TYPE_LABELS[outcome.listing.type]}، آخر موعد{' '}
                {formatDate(outcome.listing.deadline)}.
              </span>
              <span>
                <Link to={`/listings/${outcome.listing.id}`}>عرض الفرصة</Link> ·{' '}
                <Link to="/admin/listings">إدارة الفرص</Link>
              </span>
            </div>
          )}

          {held && (
            <>
              <div className="callout callout--warn" role="status">
                <span className="callout__title">محجوزة للمراجعة</span>
                <ul>
                  {outcome.holdReasons.map((reason) => (
                    <li key={reason}>{HOLD_REASON_TEXT[reason]}</li>
                  ))}
                </ul>
                {outcome.existingListingId && (
                  <Link to={`/listings/${outcome.existingListingId}`}>عرض الفرصة الموجودة</Link>
                )}
              </div>
              <p className="panel__note">
                المصدر: <span className="pill pill--ai ltr">{providerLabel(outcome.draft.provider)}</span>{' '}
                راجع الحقول وعدّل ما يلزم، ثم انشر.
              </p>
              <ListingForm
                key={outcome.draft.id}
                initial={draftToFormValues(outcome.draft)}
                submitLabel="اعتماد ونشر"
                busy={publishing}
                serverError={publishError}
                missing={outcome.draft.missing}
                flagged={outcome.draft.flaggedInstructions}
                onSubmit={handleApprove}
              />
            </>
          )}

          {activity.length > 0 && (
            <>
              <h3 className="panel__title" style={{ fontSize: '0.98rem', marginTop: '0.5rem' }}>
                آخر العمليات
              </h3>
              <ul className="activity">
                {activity.map((item) => (
                  <li className="activity__item" key={item.id}>
                    <div className="activity__head">
                      {item.listingId ? (
                        <Link className="activity__title" to={`/listings/${item.listingId}`} dir="auto">
                          {item.title}
                        </Link>
                      ) : (
                        <span className="activity__title" dir="auto">
                          {item.title}
                        </span>
                      )}
                      <span className={`pill ${item.published ? 'pill--open' : 'pill--closing_soon'}`}>
                        {item.published ? 'منشورة' : 'بانتظار المراجعة'}
                      </span>
                    </div>
                    <span className="activity__sub">
                      {providerLabel(item.provider)} ·{' '}
                      {item.at.toLocaleTimeString('ar-SA-u-nu-latn', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </>
  );
}
