import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import type { AssistantMessage, AssistantPickDto } from '@talea/shared';
import { ApiError, api } from '../api.js';
import { DeadlinePill } from './DeadlinePill.js';
import { orgInitial } from '../lib/ar.js';

/**
 * The home-page opportunity assistant (FR-12). The conversation lives in this
 * component's state only: nothing is saved, and a reload starts fresh.
 */

interface Turn {
  role: 'user' | 'assistant';
  content: string;
  picks?: AssistantPickDto[];
  followUps?: string[];
  failed?: boolean;
}

const WELCOME = 'أهلًا! أخبرني عن تخصصك وسنتك والمدينة التي تفضّلها، وأقترح لك فرصًا مفتوحة الآن.';
const STARTERS = ['أنا طالب مالية، وش يناسبني؟', 'أدرس علوم الحاسب في الرياض', 'فرص لطلاب الهندسة'];

export function SparkleIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
    </svg>
  );
}

/** What the model sees of an earlier answer: the reply and the names it suggested. */
function historyText(turn: Turn): string {
  if (turn.role === 'user' || !turn.picks?.length) return turn.content;
  return `${turn.content}\n${turn.picks.map((pick) => `- ${pick.listing.organisation}: ${pick.listing.title}`).join('\n')}`;
}

function PickCard({ pick }: { pick: AssistantPickDto }) {
  const { listing } = pick;
  return (
    <Link className="assistant-pick" to={`/listings/${listing.id}`}>
      <span className="assistant-pick__top">
        {listing.logoUrl ? (
          <img className="assistant-pick__logo" src={listing.logoUrl} alt="" width={34} height={34} />
        ) : (
          <span className="monogram assistant-pick__logo" aria-hidden="true">
            {orgInitial(listing.organisation)}
          </span>
        )}
        <span className="assistant-pick__org" dir="auto">
          {listing.organisation}
        </span>
        <DeadlinePill deadline={listing.deadline} registrationClosed={listing.registrationClosed} />
      </span>
      {pick.why && (
        <span className="assistant-pick__why" dir="auto">
          {pick.why}
        </span>
      )}
    </Link>
  );
}

interface AssistantPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AssistantPanel({ open, onOpenChange }: AssistantPanelProps) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [turns, sending]);

  const close = () => {
    onOpenChange(false);
    requestAnimationFrame(() => launcherRef.current?.focus());
  };

  const ask = async (question: string) => {
    const content = question.trim().slice(0, 1000);
    if (!content || sending) return;

    const next: Turn[] = [...turns.filter((turn) => !turn.failed), { role: 'user', content }];
    setTurns(next);
    setDraft('');
    setSending(true);

    const history: AssistantMessage[] = next.slice(-12).map((turn) => ({
      role: turn.role,
      content: historyText(turn).slice(0, 1000),
    }));

    try {
      const reply = await api.assistantChat(history);
      setTurns((current) => [
        ...current,
        { role: 'assistant', content: reply.reply, picks: reply.picks, followUps: reply.followUps },
      ]);
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'تعذّر الوصول إلى المساعد. حاول مرة أخرى.';
      setTurns((current) => [...current, { role: 'assistant', content: message, failed: true }]);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void ask(draft);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') close();
  };

  const lastAssistant = [...turns].reverse().find((turn) => turn.role === 'assistant' && !turn.failed);
  const followUps = turns.length === 0 ? STARTERS : (lastAssistant?.followUps ?? []);

  if (!open) {
    return (
      <button ref={launcherRef} type="button" className="assistant-launcher" onClick={() => onOpenChange(true)}>
        <span className="assistant-launcher__icon">
          <SparkleIcon />
        </span>
        اسأل مساعد طليعة
      </button>
    );
  }

  return (
    <section className="assistant" role="dialog" aria-label="مساعد طليعة" onKeyDown={handleKeyDown}>
      <header className="assistant__head">
        <span className="assistant__avatar">
          <SparkleIcon size={22} />
        </span>
        <div className="assistant__title">
          <h2>مساعد طليعة</h2>
          <span>يقترح من الفرص المنشورة في طليعة</span>
        </div>
        <button
          type="button"
          className="icon-btn assistant__btn"
          onClick={() => setTurns([])}
          aria-label="محادثة جديدة"
          title="محادثة جديدة"
          disabled={sending || turns.length === 0}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </button>
        <button type="button" className="icon-btn assistant__btn" onClick={close} aria-label="إغلاق المساعد" title="إغلاق">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </header>

      <div className="assistant__body" aria-live="polite">
        <p className="bubble bubble--assistant">{WELCOME}</p>

        {turns.map((turn, index) =>
          turn.role === 'user' ? (
            <p key={index} className="bubble bubble--user" dir="auto">
              {turn.content}
            </p>
          ) : (
            <div key={index} className="assistant__answer">
              <p className={`bubble bubble--assistant${turn.failed ? ' bubble--error' : ''}`} dir="auto">
                {turn.content}
              </p>
              {turn.picks?.map((pick) => <PickCard key={pick.listing.id} pick={pick} />)}
            </div>
          ),
        )}

        {sending && (
          <p className="bubble bubble--assistant bubble--typing" aria-label="المساعد يكتب">
            <span />
            <span />
            <span />
          </p>
        )}

        {!sending && followUps.length > 0 && (
          <div className="assistant__chips">
            {followUps.map((question) => (
              <button key={question} type="button" className="assistant__chip" onClick={() => void ask(question)}>
                {question}
              </button>
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form className="assistant__form" onSubmit={handleSubmit}>
        <div className="assistant__input">
          <label className="visually-hidden" htmlFor="assistant-input">
            اسأل المساعد
          </label>
          <input
            ref={inputRef}
            id="assistant-input"
            type="text"
            maxLength={1000}
            placeholder="مثلًا: أنا طالب حاسب، ما الأنسب لي؟"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            autoComplete="off"
          />
          <button type="submit" className="assistant__send" aria-label="إرسال" disabled={sending || !draft.trim()}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5" />
              <path d="m11 6-6 6 6 6" />
            </svg>
          </button>
        </div>
        <p className="assistant__note">يقترح المساعد من الفرص المنشورة فقط وقد يخطئ. تحقّق من صفحة الجهة قبل التقديم.</p>
      </form>
    </section>
  );
}
