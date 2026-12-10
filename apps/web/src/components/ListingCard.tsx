import { Link } from 'react-router-dom';
import { listingStatus } from '@talea/shared';
import type { ListingDto } from '@talea/shared';
import { DeadlinePill } from './DeadlinePill.js';
import { PinIcon, BriefcaseIcon } from './Icons.js';
import { TYPE_LABELS, cityLabel, orgInitial } from '../lib/ar.js';

export function ListingCard({ listing }: { listing: ListingDto }) {
  const closed = listingStatus(listing) === 'closed';
  const logo = listing.logoUrl;

  return (
    <article className={`card${closed ? ' card--closed' : ''}`}>
      <div className="card__top">
        {logo ? (
          <img className="card__logo" src={logo} alt="" width={52} height={52} loading="lazy" decoding="async" />
        ) : (
          <span className="monogram" aria-hidden="true">
            {orgInitial(listing.organisation)}
          </span>
        )}
        <div className="card__heading">
          <h3 className="card__org" dir="auto">
            {listing.organisation}
          </h3>
          <Link className="card__title" to={`/listings/${listing.id}`} dir="auto">
            {listing.title}
          </Link>
        </div>
      </div>

      {listing.description && (
        <p className="card__desc" dir="auto">
          {listing.description}
        </p>
      )}

      <div className="card__meta">
        <DeadlinePill deadline={listing.deadline} registrationClosed={listing.registrationClosed} />
        {listing.city && (
          <span className="meta-item">
            <PinIcon />
            {cityLabel(listing.city)}
          </span>
        )}
        <span className="meta-item">
          <BriefcaseIcon />
          {TYPE_LABELS[listing.type]}
        </span>
      </div>

      <div className="card__foot">
        {listing.applyUrl && !closed ? (
          <a
            className="btn btn--primary btn--small"
            href={listing.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`التقديم على «${listing.title}» في موقع الجهة`}
          >
            قدّم الآن <span aria-hidden="true">↖</span>
          </a>
        ) : (
          <span />
        )}
        <Link className="text-link" to={`/listings/${listing.id}`} aria-label={`تفاصيل «${listing.title}»`}>
          التفاصيل <span aria-hidden="true">←</span>
        </Link>
      </div>
    </article>
  );
}
