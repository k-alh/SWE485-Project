import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from './BrandMark.js';
import { HUB_CENTER, HUB_FEATURES, HUB_SIZE, hubLayout } from '../lib/hub.js';
import type { HubTone } from '../lib/hub.js';

/**
 * Talea's features orbiting the logo (home and About pages). Lines carry a flowing dash into the
 * centre; the hub moves to the next feature every few seconds until the visitor points
 * at, clicks or tabs to one. On phones the same features show as a grid.
 */

const ICONS: Record<HubTone, ReactNode> = {
  green: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
      <path d="M3 13h18" />
    </>
  ),
  teal: (
    <>
      <path d="M22 10 12 5 2 10l10 5z" />
      <path d="M6 12v5c3 2.5 9 2.5 12 0v-5" />
      <path d="M22 10v6" />
    </>
  ),
  violet: (
    <>
      <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
    </>
  ),
  pink: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="m9 15 2 2 4-4" />
    </>
  ),
  amber: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  blue: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </>
  ),
  olive: (
    <>
      <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
      <path d="M21 3v5h-5" />
    </>
  ),
  rose: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
};

function FeatureIcon({ tone, size = 30 }: { tone: HubTone; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[tone]}
    </svg>
  );
}

function CtaLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="btn btn--primary" to={to}>
      {children} <span aria-hidden="true">←</span>
    </Link>
  );
}

const CYCLE_MS = 3200;
const LAYOUT = hubLayout();

interface FeatureHubProps {
  /** The home page shows the hub inside its hero, which already has the headline. */
  withHeading?: boolean;
}

export function FeatureHub({ withHeading = true }: FeatureHubProps) {
  const [active, setActive] = useState(2);
  const [paused, setPaused] = useState(false);
  const [reduce] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (paused || reduce) return;
    const timer = setInterval(() => setActive((current) => (current + 1) % HUB_FEATURES.length), CYCLE_MS);
    return () => clearInterval(timer);
  }, [paused, reduce]);

  const pick = (index: number) => {
    setActive(index);
    setPaused(true);
  };

  const feature = HUB_FEATURES[active]!;

  return (
    <section
      className={`hub${withHeading ? '' : ' hub--in-hero'}`}
      {...(withHeading ? { 'aria-labelledby': 'hub-title' } : { 'aria-label': 'مزايا طليعة' })}
    >
      <div className="hub__text">
        {withHeading && (
          <>
            <span className="hero__kicker">كيف تعمل طليعة</span>
            <h2 id="hub-title" className="hub__title">
              كل ما تحتاجه للتدريب التعاوني <span className="hero__accent hub__accent">في مكان واحد</span>
            </h2>
          </>
        )}
        <p className="hub__lede">مرّر المؤشر على أي ميزة، أو اضغطها، لتعرف ما تقدّمه لك.</p>

        <div className="hub-card" aria-live="polite">
          <div className="hub-card__head">
            <span className={`hub-card__icon tone-${feature.tone}`}>
              <FeatureIcon tone={feature.tone} size={26} />
            </span>
            <div>
              <span className="hub-card__count">
                {active + 1} من {HUB_FEATURES.length}
              </span>
              <h3>{feature.title}</h3>
            </div>
          </div>
          <p>{feature.description}</p>
          <CtaLink to={feature.cta.to}>{feature.cta.label}</CtaLink>
        </div>
      </div>

      <div className="hub__stage" onMouseLeave={() => setPaused(false)}>
        <svg className="hub__lines" viewBox={`0 0 ${HUB_SIZE.width} ${HUB_SIZE.height}`} aria-hidden="true">
          <ellipse
            className="hub__orbit"
            cx={HUB_CENTER.x}
            cy={HUB_CENTER.y}
            rx={HUB_CENTER.rx}
            ry={HUB_CENTER.ry}
          />
          {LAYOUT.map((node, index) => (
            <g key={index}>
              <path className="hub__line" d={node.path} />
              {/* pathLength 100: every line is measured the same, so all the dashes reach the
                  centre together, whatever each line's real length */}
              <path
                className={`hub__flow${index === active ? ' is-active' : ''}`}
                d={node.path}
                pathLength={100}
              />
            </g>
          ))}
          {[138, 110, 86, 64].map((r) => (
            <circle key={r} className="hub__ring" cx={HUB_CENTER.x} cy={HUB_CENTER.y} r={r} />
          ))}
          {/* one ripple as the dashes arrive, a softer one half a cycle later */}
          {['is-arrival', 'is-echo'].map((kind) => (
            <circle
              key={kind}
              className={`hub__wave ${kind}`}
              cx={HUB_CENTER.x}
              cy={HUB_CENTER.y}
              r={64}
              style={{ transformOrigin: `${HUB_CENTER.x}px ${HUB_CENTER.y}px` }}
            />
          ))}
        </svg>

        <span className="hub__logo" aria-hidden="true">
          <BrandMark size={88} />
        </span>

        <div role="group" aria-label="مزايا طليعة">
          {LAYOUT.map((node, index) => {
            const item = HUB_FEATURES[index]!;
            const style = {
              left: `${(node.x / HUB_SIZE.width) * 100}%`,
              top: `${(node.y / HUB_SIZE.height) * 100}%`,
              animationDelay: `-${index * 0.7}s`,
            } as CSSProperties;
            const button = (
              <button
                type="button"
                className={`hub-tile tone-${item.tone}${index === active ? ' is-active' : ''}`}
                aria-pressed={index === active}
                onClick={() => pick(index)}
                onMouseEnter={() => pick(index)}
                onFocus={() => pick(index)}
              >
                <FeatureIcon tone={item.tone} />
                <span className="visually-hidden">{item.title}</span>
              </button>
            );
            return (
              <div key={item.title} className="hub-node" style={style}>
                {button}
                <span
                  className={`hub-node__label hub-node__label--${node.labelBelow ? 'below' : 'above'}`}
                  aria-hidden="true"
                >
                  {item.title}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Phones: the same features as a grid of buttons. */}
      <div className="hub__grid" role="group" aria-label="مزايا طليعة">
        {HUB_FEATURES.map((item, index) => (
          <button
            key={item.title}
            type="button"
            className={`hub-chip${index === active ? ' is-active' : ''}`}
            aria-pressed={index === active}
            onClick={() => pick(index)}
          >
            <span className={`hub-chip__icon tone-${item.tone}`}>
              <FeatureIcon tone={item.tone} size={20} />
            </span>
            {item.title}
          </button>
        ))}
      </div>
    </section>
  );
}
