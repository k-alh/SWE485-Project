import { useId, useState } from 'react';
import type { ListingDto } from '@talea/shared';
import { api } from '../api.js';
import { prepareLogo } from '../lib/logo.js';
import { ListingLogo } from './ListingLogo.js';

/** Upload, replace or remove one listing's logo. Saved at once, apart from the form. */
export function LogoEditor({ listing, onChange }: { listing: ListingDto; onChange: (listing: ListingDto) => void }) {
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (logo: Awaited<ReturnType<typeof prepareLogo>> | null) => {
    setBusy(true);
    setError('');
    try {
      const result = await api.adminUpdateListing(listing.id, { logo });
      onChange(result.listing);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذّر حفظ الشعار.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="logo-editor">
      <ListingLogo logoUrl={listing.logoUrl} organisation={listing.organisation} size={72} />
      <div className="logo-editor__body">
        <span className="logo-editor__label">شعار الجهة</span>
        <p className="table__sub">
          PNG أو JPEG أو WebP. يُصغَّر تلقائيًا ويظهر للطلاب في البطاقة وصفحة الفرصة.
        </p>
        <div className="table__actions" style={{ justifyContent: 'flex-start' }}>
          <label className={`btn btn--ghost btn--small${busy ? ' is-disabled' : ''}`} htmlFor={inputId}>
            {listing.logoUrl ? 'استبدال الشعار' : 'رفع شعار'}
          </label>
          <input
            id={inputId}
            className="visually-hidden"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            disabled={busy}
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              try {
                await save(await prepareLogo(file));
              } catch (caught) {
                setError(caught instanceof Error ? caught.message : 'تعذّر تجهيز الصورة.');
              }
            }}
          />
          {listing.logoUrl && (
            <button type="button" className="btn btn--ghost btn--small" disabled={busy} onClick={() => save(null)}>
              إزالة الشعار
            </button>
          )}
          {busy && <span className="table__sub">جارٍ الحفظ…</span>}
        </div>
        {error && (
          <p className="callout callout--error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
