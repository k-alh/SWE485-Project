import { useCallback, useEffect, useState } from 'react';
import type { ListingDto, ListingInput } from '@talea/shared';
import { api } from '../api.js';
import { DeadlinePill } from '../components/DeadlinePill.js';
import { DuplicatesPanel } from '../components/DuplicatesPanel.js';
import { ListingLogo } from '../components/ListingLogo.js';
import { LogoEditor } from '../components/LogoEditor.js';
import { ListingForm, toFormValues } from '../components/ListingForm.js';
import { cityLabel, formatDate } from '../lib/ar.js';
import { sourceName } from '../lib/logo.js';

export function ListingsPage() {
  const [listings, setListings] = useState<ListingDto[]>([]);
  const [listingsError, setListingsError] = useState('');
  const [listingsLoading, setListingsLoading] = useState(true);

  const [editing, setEditing] = useState<ListingDto | null>(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState('');
  const [rowBusyId, setRowBusyId] = useState<string | null>(null);

  const refreshListings = useCallback(async () => {
    setListingsLoading(true);
    setListingsError('');
    try {
      const result = await api.listings({ includeArchived: true, sort: 'recent' });
      setListings(result.items);
    } catch (caught) {
      setListingsError(caught instanceof Error ? caught.message : 'تعذّر تحميل الفرص.');
    } finally {
      setListingsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshListings();
  }, [refreshListings]);

  const handleEdit = async (input: ListingInput) => {
    if (!editing) return;
    setEditBusy(true);
    setEditError('');
    try {
      await api.adminUpdateListing(editing.id, input);
      setEditing(null);
      await refreshListings();
    } catch (caught) {
      setEditError(caught instanceof Error ? caught.message : 'تعذّر حفظ التعديلات.');
    } finally {
      setEditBusy(false);
    }
  };

  const toggleActive = async (listing: ListingDto) => {
    setRowBusyId(listing.id);
    setListingsError('');
    try {
      await api.adminUpdateListing(listing.id, { isActive: !listing.isActive });
      await refreshListings();
    } catch (caught) {
      setListingsError(caught instanceof Error ? caught.message : 'تعذّر تحديث هذه الفرصة.');
    } finally {
      setRowBusyId(null);
    }
  };

  return (
    <>
      <section className="hero hero--compact">
        <span className="hero__kicker">لوحة المشرف</span>
        <h1 className="hero__title">جميع الفرص في مكان واحد.</h1>
        <p className="hero__lede">
          عدّل أي فرصة، أو انقل الفرص المنتهية إلى الأرشيف، أو أعدها. الفرص المؤرشفة لا تظهر للطلاب
          لكنها تحتفظ بسجلها.
        </p>
      </section>

      {editing && (
        <section className="panel" style={{ marginBottom: '2.5rem' }}>
          <div className="filters__row" style={{ justifyContent: 'space-between' }}>
            <h2 className="panel__title">تعديل «<span dir="auto">{editing.title}</span>»</h2>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => setEditing(null)}>
              إلغاء
            </button>
          </div>
          <LogoEditor
            listing={editing}
            onChange={(updated) => {
              setEditing(updated);
              void refreshListings();
            }}
          />
          <ListingForm
            key={editing.id}
            initial={toFormValues(editing)}
            submitLabel="حفظ التعديلات"
            busy={editBusy}
            serverError={editError}
            onSubmit={handleEdit}
          />
        </section>
      )}

      {!listingsLoading && <DuplicatesPanel listings={listings} onResolved={refreshListings} />}

      <section aria-labelledby="all-listings-title">
        <div className="results-line">
          <h2 className="panel__title" id="all-listings-title">
            كل الفرص
          </h2>
          <span>المجموع: {listings.length}</span>
        </div>

        {listingsError && (
          <div className="callout callout--error" role="alert" style={{ marginBottom: '1rem' }}>
            {listingsError}
          </div>
        )}

        {listingsLoading && <p className="loading">جارٍ تحميل الفرص…</p>}

        {!listingsLoading && listings.length === 0 && (
          <p className="panel__note">
            لا توجد فرص بعد. <a href="/admin">أضف فرصة</a> للبدء.
          </p>
        )}

        {!listingsLoading && listings.length > 0 && (
          <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">
                  <span className="visually-hidden">الشعار</span>
                </th>
                <th scope="col">الفرصة</th>
                <th scope="col">آخر موعد</th>
                <th scope="col">الحالة</th>
                <th scope="col">
                  <span className="visually-hidden">الإجراءات</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {listings.map((listing) => (
                <tr key={listing.id}>
                  <td className="table__logo">
                    <ListingLogo logoUrl={listing.logoUrl} organisation={listing.organisation} size={40} />
                  </td>
                  <td>
                    <div className="table__title" dir="auto">{listing.title}</div>
                    <div className="table__sub">
                      <span dir="auto">{listing.organisation}</span>
                      {listing.city ? ` · ${cityLabel(listing.city)}` : ''}
                    </div>
                    <div className="table__sub">
                      المصدر: <bdi>{sourceName(listing.admin?.source)}</bdi>
                      {listing.admin?.duplicateOf ? ' · مؤرشفة كنسخة مكررة' : ''}
                    </div>
                  </td>
                  <td>
                    <DeadlinePill deadline={listing.deadline} registrationClosed={listing.registrationClosed} />
                    <div className="table__sub">{formatDate(listing.deadline)}</div>
                  </td>
                  <td>
                    <span className={`pill ${listing.isActive ? 'pill--open' : 'pill--closed'}`}>
                      {listing.isActive ? 'نشطة' : 'مؤرشفة'}
                    </span>
                  </td>
                  <td>
                    <div className="table__actions">
                      <button
                        type="button"
                        className="btn btn--ghost btn--small"
                        onClick={() => {
                          setEditing(listing);
                          setEditError('');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        تعديل
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--small"
                        onClick={() => toggleActive(listing)}
                        disabled={rowBusyId === listing.id}
                      >
                        {listing.isActive ? 'أرشفة' : 'استعادة'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </section>
    </>
  );
}
