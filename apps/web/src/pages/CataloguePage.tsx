import { useEffect, useState } from 'react';
import { listingStatus } from '@talea/shared';
import type { ListingDto } from '@talea/shared';
import { api } from '../api.js';
import { ListingCard } from '../components/ListingCard.js';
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

export function CataloguePage() {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [type, setType] = useState<TypeFilter>('');
  const [city, setCity] = useState('');
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilter>('');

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
      <section className="hero">
        <span className="hero__kicker">التدريب التعاوني وبرامج تطوير الخريجين</span>
        <h1 className="hero__title">كل فرص التدريب التعاوني في مكان واحد.</h1>
        <p className="hero__lede">
          جهات تستقبل متدربي التدريب التعاوني، مع المدينة وآخر موعد ورابط التقديم الرسمي لكل جهة —
          تُحدَّث يوميًا، ودون الحاجة إلى حساب.
        </p>

      </section>

      {status === 'ready' && items.length > 0 && (
        <section className="stats" aria-label="ملخص">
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

      <section className="filters" aria-label="تصفية الفرص">
        <div className="filters__row">
          <div className="search">
            <label className="field__label" htmlFor="search">
              بحث
            </label>
            <input
              id="search"
              className="input"
              type="search"
              placeholder="المسمى أو الجهة أو المدينة"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>

          <div className="filters__field">
            <label className="field__label" htmlFor="type-filter">
              النوع
            </label>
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
          </div>

          <div className="filters__field">
            <label className="field__label" htmlFor="city-filter">
              المدينة
            </label>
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
          </div>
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
      </section>

      <div className="results-line">
        <span>
          {status === 'ready' ? countLabel(items.length, 'فرصة واحدة', 'فرصتان', 'فرص', 'فرصة') : 'جارٍ التحميل'}
        </span>
      </div>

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
    </>
  );
}
