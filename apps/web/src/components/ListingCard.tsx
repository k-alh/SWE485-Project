import { Link } from 'react-router-dom';
import { listingStatus } from '@talea/shared';
import type { ListingDto } from '@talea/shared';
import { DeadlinePill } from './DeadlinePill.js';
import { TYPE_LABELS, cityLabel } from '../lib/ar.js';
import { organisationProfile } from '../lib/organisations.js';

export function ListingCard({ listing }: { listing: ListingDto }) {
  const closed = listingStatus(listing) === 'closed';
  const logo = organisationProfile(listing.organisation)?.logo ?? listing.logoUrl;

  return (
    <article className={`card${closed ? ' card--closed' : ''}`}>
      <div className="card__top">
        <span className="card__org">
          {logo ? (
            <img className="card__logo" src={logo} alt="" width={38} height={38} loading="lazy" decoding="async" />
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

      {listing.description && (
        <p className="card__desc" dir="auto">
          {listing.description}
        </p>
      )}

      <div className="card__foot">
        <Link className="btn btn--ghost btn--small" to={`/listings/${listing.id}`}>
          التفاصيل
        </Link>
        {listing.applyUrl && !closed && (
          <a
            className="btn btn--primary btn--small"
            href={listing.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`التقديم على «${listing.title}» في موقع الجهة`}
          >
            قدّم الآن <span aria-hidden="true">↖</span>
          </a>
        )}
      </div>
    </article>
  );
}
