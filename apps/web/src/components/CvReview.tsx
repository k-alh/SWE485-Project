import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, RefObject } from 'react';
import { CV_MAX_BYTES, CV_MIME_TYPES } from '@talea/shared';
import type { CvFitLevel, CvReviewDto } from '@talea/shared';
import { ApiError, api } from '../api.js';
import { ShieldIcon } from './Icons.js';
import { SparkleIcon } from './AssistantPanel.js';

/**
 * CV review for one listing (FR-13): a card in the side column and the review in the
 * main column. The file is read in the browser, sent once, and never stored.
 */

export type CvPhase = 'idle' | 'reading' | 'done' | 'error';

export interface CvState {
  phase: CvPhase;
  fileName: string;
  review: CvReviewDto | null;
  error: string;
}

export const INITIAL_CV_STATE: CvState = { phase: 'idle', fileName: '', review: null, error: '' };

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export const FIT_LABELS: Record<CvFitLevel, string> = {
  1: 'بعيدة عن المطلوب',
  2: 'تحتاج إلى عمل',
  3: 'قريبة من المطلوب',
  4: 'مناسبة جدًا',
};

function mimeFor(file: File): (typeof CV_MIME_TYPES)[number] | null {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return 'application/pdf';
  if (file.type === DOCX || /\.docx$/i.test(file.name)) return DOCX;
  return null;
}

function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

const STEPS = ['قراءة السيرة', 'مقارنتها بوصف الفرصة', 'كتابة الاقتراحات'];

function FileIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="m9 15 2 2 4-4" />
    </svg>
  );
}

interface CvReviewCardProps {
  listingId: string;
  state: CvState;
  onChange: (state: CvState) => void;
  onShowReview: () => void;
}

/** The side-column card: upload, progress, done, or an error. */
export function CvReviewCard({ listingId, state, onChange, onShowReview }: CvReviewCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [step, setStep] = useState(0);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (state.phase !== 'reading') return;
    setStep(0);
    const timers = [setTimeout(() => setStep(1), 1500), setTimeout(() => setStep(2), 5000)];
    return () => timers.forEach(clearTimeout);
  }, [state.phase]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const start = async (file: File) => {
    const mimeType = mimeFor(file);
    if (!mimeType) {
      onChange({ ...INITIAL_CV_STATE, phase: 'error', fileName: file.name, error: 'ارفع سيرتك بصيغة PDF أو Word ‏(.docx).' });
      return;
    }
    if (file.size > CV_MAX_BYTES) {
      onChange({ ...INITIAL_CV_STATE, phase: 'error', fileName: file.name, error: 'حجم الملف أكبر من 3 ميجابايت.' });
      return;
    }

    onChange({ ...INITIAL_CV_STATE, phase: 'reading', fileName: file.name });
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const data = await toBase64(file);
      const { review } = await api.cvReview(listingId, { fileName: file.name, mimeType, data }, controller.signal);
      if (controller.signal.aborted) return;
      onChange({ phase: 'done', fileName: file.name, review, error: '' });
      onShowReview();
    } catch (error) {
      if (controller.signal.aborted) return;
      const message = error instanceof ApiError ? error.message : 'تعذّرت مراجعة الملف. حاول مرة أخرى.';
      onChange({ ...INITIAL_CV_STATE, phase: 'error', fileName: file.name, error: message });
    }
  };

  const cancel = () => {
    abortRef.current?.abort();
    onChange(INITIAL_CV_STATE);
  };

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void start(file);
  };

  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void start(file);
  };

  const picker = (
    <input
      ref={inputRef}
      id="cv-file"
      type="file"
      className="visually-hidden"
      accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      onChange={handleFile}
    />
  );

  if (state.phase === 'reading') {
    return (
      <section className="cv-card" aria-label="مراجعة السيرة" aria-busy="true">
        <div className="cv-card__file">
          <span className="cv-card__badge">{/\.docx$/i.test(state.fileName) ? 'DOCX' : 'PDF'}</span>
          <span className="cv-card__name" dir="auto">
            {state.fileName}
          </span>
        </div>
        <div className="cv-progress" role="progressbar" aria-label="تقدّم المراجعة" aria-valuemin={0} aria-valuemax={3} aria-valuenow={step + 1}>
          <span style={{ width: `${((step + 1) / 3) * 100}%` }} />
        </div>
        <ul className="cv-steps">
          {STEPS.map((label, index) => (
            <li key={label} className={index < step ? 'is-done' : index === step ? 'is-active' : ''}>
              <span className="cv-steps__dot" aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn--ghost btn--block" onClick={cancel}>
          إلغاء
        </button>
      </section>
    );
  }

  if (state.phase === 'done' && state.review) {
    return (
      <section className="cv-card" aria-label="مراجعة السيرة">
        <div className="cv-card__status">
          <span className="info-tile__icon">
            <FileIcon />
          </span>
          <div>
            <p className="cv-card__title">تمت مراجعة سيرتك</p>
            <p className="cv-card__sub">
              {FIT_LABELS[state.review.fit]} · {state.review.tips.length} اقتراحات
            </p>
          </div>
        </div>
        <button type="button" className="btn btn--primary btn--block" onClick={onShowReview}>
          عرض المراجعة
        </button>
        <label htmlFor="cv-file" className="btn btn--ghost btn--block">
          ارفع نسخة محدّثة
        </label>
        {picker}
      </section>
    );
  }

  return (
    <section className={`cv-card${state.phase === 'error' ? ' cv-card--error' : ''}`} aria-labelledby="cv-heading">
      <div>
        <h2 id="cv-heading" className="cv-card__title">
          راجع سيرتك لهذه الفرصة
        </h2>
        <p className="cv-card__sub">نقارن سيرتك بوصف البرنامج ونقترح ما يجعلك مرشحًا أقوى.</p>
      </div>

      {state.phase === 'error' && (
        <p className="cv-card__error" role="alert">
          {state.error}
        </p>
      )}

      <label
        htmlFor="cv-file"
        className={`cv-drop${dragging ? ' cv-drop--active' : ''}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <span className="cv-drop__icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 16V4" />
            <path d="m6 10 6-6 6 6" />
            <path d="M4 20h16" />
          </svg>
        </span>
        <span className="cv-drop__title">{state.phase === 'error' ? 'اختر ملفًا آخر' : 'اسحب سيرتك هنا أو اختر ملفًا'}</span>
        <span className="cv-drop__hint">PDF أو Word، حتى 3 ميجابايت</span>
      </label>
      {picker}

      <p className="cv-card__privacy">
        <ShieldIcon size={14} />
        تُقرأ سيرتك لإعداد المراجعة فقط ولا تُحفظ.
      </p>
    </section>
  );
}

/** The review itself, shown in the main column. */
export function CvReviewResult({
  review,
  fileName,
  headingRef,
}: {
  review: CvReviewDto;
  fileName: string;
  headingRef: RefObject<HTMLHeadingElement>;
}) {
  const offline = review.provider.startsWith('offline');

  return (
    <section className="section-card cv-review" aria-labelledby="cv-review-heading">
      <div className="cv-review__head">
        <div>
          <span className="cv-review__kicker">
            <SparkleIcon size={15} />
            {offline ? 'مراجعة آلية بالكلمات' : 'مراجعة بالذكاء الاصطناعي'}
          </span>
          <h2 id="cv-review-heading" ref={headingRef} tabIndex={-1}>
            مراجعة سيرتك لهذه الفرصة
          </h2>
        </div>
        <span className="cv-review__file" dir="auto">
          {fileName}
        </span>
      </div>

      <div className="cv-fit">
        <div className="cv-fit__level">
          <span className="cv-fit__label">مدى ملاءمة سيرتك</span>
          <span className="cv-fit__value">{FIT_LABELS[review.fit]}</span>
          <span className="cv-fit__bars" role="img" aria-label={`المستوى ${review.fit} من 4`}>
            {[1, 2, 3, 4].map((level) => (
              <span key={level} className={level <= review.fit ? 'is-on' : ''} />
            ))}
          </span>
        </div>
        <p className="cv-fit__summary" dir="auto">
          {review.summary}
        </p>
      </div>

      {(review.strengths.length > 0 || review.gaps.length > 0) && (
        <div className="cv-columns">
          {review.strengths.length > 0 && (
            <div className="cv-list cv-list--good">
              <h3>نقاط القوة</h3>
              <ul>
                {review.strengths.map((item) => (
                  <li key={item} dir="auto">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {review.gaps.length > 0 && (
            <div className="cv-list cv-list--gap">
              <h3>ما ينقص سيرتك</h3>
              <ul>
                {review.gaps.map((item) => (
                  <li key={item} dir="auto">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {review.tips.length > 0 && (
        <div className="cv-tips">
          <h3>اقتراحات لهذه الفرصة</h3>
          <ol>
            {review.tips.map((tip, index) => (
              <li key={tip.title}>
                <span className="cv-tips__num" aria-hidden="true">
                  {index + 1}
                </span>
                <span>
                  <strong dir="auto">{tip.title}</strong>
                  <span dir="auto">{tip.detail}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {review.rewrite && (
        <div className="cv-rewrite">
          <div className="cv-rewrite__before">
            <span>في سيرتك الآن</span>
            <p dir="auto">{review.rewrite.before}</p>
          </div>
          <div className="cv-rewrite__after">
            <span>صياغة مقترحة</span>
            <p dir="auto">{review.rewrite.after}</p>
          </div>
        </div>
      )}

      <p className="source-note">
        <ShieldIcon size={16} />
        <span>
          المراجعة مبنية على وصف الفرصة المنشور في طليعة، وقد تخطئ ولا تضمن القبول. تُقرأ سيرتك لإعداد هذه
          المراجعة فقط ولا تُحفظ.
        </span>
      </p>
    </section>
  );
}
