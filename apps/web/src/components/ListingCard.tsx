import { Link } from 'react-router-dom';
import { eligibilityHint, listingStatus } from '@talea/shared';
import type { ListingDto, PublicUser } from '@talea/shared';
import { DeadlinePill } from './DeadlinePill.js';
import { TYPE_LABELS, cityLabel } from '../lib/ar.js';
import { eligibilityHintText } from '../lib/labels.js';
import { organisationProfile } from '../lib/organisations.js';

interface ListingCardProps {
  listing: ListingDto;
  user: PublicUser | null;
  tracked: boolean;
  saving: boolean;
  onSave: (listing: ListingDto) => void;
}

export function ListingCard({ listing, user, tracked, saving, onSave }: ListingCardProps) {
  const closed = listingStatus(listing) === 'closed';
  const hint = eligibilityHint(listing.eligibilityYears, user?.academicYear ?? null);
  const logo = organisationProfile(listing.organisation)?.logo ?? listing.logoUrl;
  const canTrack = user?.role !== 'admin';
  return (
    <article className={`card${closed ? ' card--closed' : ''}`}>
      <div className="card__top">
        <span className="card__org">
          {logo ? (
            <img
              className="card__logo"
              src={logo}
              alt=""
              width={38}
              height={38}
              loading="lazy"
              decoding="async"
            />
          ) : null}
          <span dir="auto">{listing.organisation}</span>
        </span>
        <DeadlinePill deadline={listing.deadline} registrationClosed={listing.registrationClosed} />
      </div>

      <Link className="card__title" to={`/listings/${listing.id}`} dir="auto">
        {listing.title}
      </Link>

      <div className="card__meta">
        <span className="pill pill--type">{TYPE_LABELS[listing.type]}</span>
        {listing.city && <span>{cityLabel(listing.city)}</span>}
      </div>

      {listing.eligibilityYears.length > 0 ? (
        <div className="card__meta">
          <span className={`pill pill--${hint}`}>{eligibilityHintText(hint, listing.eligibilityYears)}</span>
        </div>
      ) : (
        listing.description && (
          <p className="card__meta" dir="auto" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {listing.description}
          </p>
        )
      )}

      <div className="card__foot">
        <Link className="btn btn--ghost btn--small" to={`/listings/${listing.id}`}>
          التفاصيل
        </Link>
        {canTrack &&
          (tracked ? (
            <span className="pill pill--open">في متابعتك</span>
          ) : (
            <button
              type="button"
              className="btn btn--primary btn--small"
              onClick={() => onSave(listing)}
              disabled={saving || closed}
              aria-label={`حفظ «${listing.title}» في متابعتك`}
            >
              {saving ? 'جارٍ الحفظ…' : closed ? 'مغلقة' : 'حفظ'}
            </button>
          ))}
      </div>
    </article>
  );
}
