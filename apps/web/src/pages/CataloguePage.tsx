import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { listingStatus } from '@talea/shared';
import type { ListingDto } from '@talea/shared';
import { api } from '../api.js';
import { ListingCard } from '../components/ListingCard.js';
import { SearchIcon } from '../components/Icons.js';
import { AssistantPanel, SparkleIcon } from '../components/AssistantPanel.js';
import { FeatureHub } from '../components/FeatureHub.js';
import { cityLabel, countLabel } from '../lib/ar.js';

const CITIES = [
  'Riyadh',
  'Jeddah',
  'Dammam',
  'Khobar',
  'Dhahran',
  'Makkah',
  'Madinah',
  'Abha',
  'Tabuk',
  'Hail',
  'Buraidah',
  'Jubail',
  'Yanbu',
  'NEOM',
];

type DeadlineFilter = '' | 'open' | 'closing_soon' | 'closed';
type TypeFilter = '' | 'coop' | 'gdp';

const DEADLINE_CHIPS: Array<{ value: DeadlineFilter; label: string }> = [
  { value: '', label: 'الكل' },
  { value: 'open', label: 'مفتوحة' },
  { value: 'closing_soon', label: 'تُغلق قريبًا' },
  { value: 'closed', label: 'مغلقة' },
];

/** Links from elsewhere (the About page's hub) can open the page pre-filtered. */
function fromParam<T extends string>(value: string | null, allowed: readonly T[]): T | '' {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : '';
}

export function CataloguePage() {
  const [params] = useSearchParams();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [type, setType] = useState<TypeFilter>(() => fromParam(params.get('type'), ['coop', 'gdp'] as const));
  const [city, setCity] = useState('');
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilter>(() =>
    fromParam(params.get('status'), ['open', 'closing_soon', 'closed'] as const),
  );
  const [assistantOpen, setAssistantOpen] = useState(() => params.get('assistant') === 'open');
  const listingsRef = useRef<HTMLDivElement>(null);
  const firstParams = useRef(true);

  // A hub link clicked on this page changes only the address: apply it, and bring
  // the filtered list into view.
  useEffect(() => {
    if (firstParams.current) {
      firstParams.current = false;
      return;
    }
    setType(fromParam(params.get('type'), ['coop', 'gdp'] as const));
    setDeadlineFilter(fromParam(params.get('status'), ['open', 'closing_soon', 'closed'] as const));
    if (params.get('assistant') === 'open') {
      setAssistantOpen(true);
    } else {
      listingsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [params]);

  const [items, setItems] = useState<ListingDto[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    setStatus('loading');

    api
      .listings({
        q: debouncedQuery || undefined,
        type: type || undefined,
        city: city || undefined,
        deadlineStatus: deadlineFilter || undefined,
      })
      .then((result) => {
        if (!active) return;
        setItems(result.items);
        setStatus('ready');
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : 'تعذّر تحميل الفرص.');
        setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [debouncedQuery, type, city, deadlineFilter]);

  return (
    <>
      <section className="hero hero--home">
        <span className="hero__kicker">تُحدَّث يوميًا من المصادر الرسمية</span>
        <h1 className="hero__title">
          كل فرص التدريب التعاوني <span className="hero__accent">في مكان واحد</span>
        </h1>
        <p className="hero__lede">
          جهات تستقبل متدربي التدريب التعاوني وبرامج تطوير الخريجين، مع المدينة وآخر موعد ورابط
          التقديم الرسمي لكل جهة، ودون الحاجة إلى حساب.
        </p>

        <div className="hero-search" role="search">
          <SearchIcon size={20} />
          <label className="visually-hidden" htmlFor="search">
            بحث
          </label>
          <input
            id="search"
            type="search"
            placeholder="ابحث باسم الجهة أو البرنامج أو المدينة"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        <button type="button" className="assistant-entry" onClick={() => setAssistantOpen(true)}>
          <span className="assistant-entry__icon">
            <SparkleIcon size={16} />
          </span>
          <span>
            ما تدري من أين تبدأ؟ <strong>اسأل مساعد طليعة</strong> عن الفرص التي تناسب تخصصك
          </span>
        </button>

        {status === 'ready' && items.length > 0 && (
          <section className="stats stats--inline" aria-label="ملخص">
            <div className="stat">
              <span className="stat__value">{items.length}</span>
              <span className="stat__label">فرصة معروضة</span>
            </div>
            <div className="stat">
              <span className="stat__value">
                {items.filter((item) => listingStatus(item) === 'closing_soon').length}
              </span>
              <span className="stat__label">تُغلق خلال أيام</span>
            </div>
            <div className="stat">
              <span className="stat__value">{new Set(items.map((item) => item.organisation)).size}</span>
              <span className="stat__label">جهة</span>
            </div>
          </section>
        )}
      </section>

      <div className="listing-head" id="listings" ref={listingsRef}>
        <div>
          <h2>الفرص المتاحة</h2>
          <p className="results-line" style={{ margin: 0 }}>
            {status === 'ready' ? countLabel(items.length, 'فرصة واحدة', 'فرصتان', 'فرص', 'فرصة') : 'جارٍ التحميل'}
          </p>
        </div>

        <div className="chips" role="group" aria-label="حالة الموعد النهائي">
          {DEADLINE_CHIPS.map((chip) => (
            <button
              key={chip.value}
              type="button"
              className={`chip${deadlineFilter === chip.value ? ' chip--active' : ''}`}
              aria-pressed={deadlineFilter === chip.value}
              onClick={() => setDeadlineFilter(chip.value)}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      <section className="filter-bar" aria-label="تصفية الفرص">
        <label className="filter-pill" htmlFor="type-filter">
          النوع
          <select
            id="type-filter"
            className="select"
            value={type}
            onChange={(event) => setType(event.target.value as TypeFilter)}
          >
            <option value="">كل الأنواع</option>
            <option value="coop">تدريب تعاوني</option>
            <option value="gdp">برنامج تطوير الخريجين</option>
          </select>
        </label>

        <label className="filter-pill" htmlFor="city-filter">
          المدينة
          <select
            id="city-filter"
            className="select"
            value={city}
            onChange={(event) => setCity(event.target.value)}
          >
            <option value="">كل المدن</option>
            {CITIES.map((option) => (
              <option key={option} value={option}>
                {cityLabel(option)}
              </option>
            ))}
          </select>
        </label>
      </section>

      {status === 'loading' && <p className="loading">جارٍ تحميل الفرص…</p>}

      {status === 'error' && (
        <div className="callout callout--error" role="alert">
          {error}
        </div>
      )}

      {status === 'ready' && items.length === 0 && (
        <div className="empty-state">
          <h2>لا توجد فرص مطابقة</h2>
          <p>جرّب مدينة أو نوعًا أو موعدًا مختلفًا.</p>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              setQuery('');
              setType('');
              setCity('');
              setDeadlineFilter('');
            }}
          >
            مسح عوامل التصفية
          </button>
        </div>
      )}

      {status === 'ready' && items.length > 0 && (
        <div className="grid">
          {items.map((listing) => (
            <ListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      )}

      <div className="home-hub">
        <FeatureHub />
      </div>

      <AssistantPanel open={assistantOpen} onOpenChange={setAssistantOpen} />
    </>
  );
}
