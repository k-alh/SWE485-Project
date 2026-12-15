import { orgInitial } from '../lib/ar.js';

/** The organisation's logo, or its initial when there is none. */
export function ListingLogo({
  logoUrl,
  organisation,
  size = 40,
}: {
  logoUrl: string | null;
  organisation: string;
  size?: number;
}) {
  const style = { width: size, height: size, borderRadius: Math.round(size * 0.27) };
  return logoUrl ? (
    <img className="card__logo" src={logoUrl} alt="" width={size} height={size} style={style} loading="lazy" decoding="async" />
  ) : (
    <span className="monogram" style={{ ...style, fontSize: size * 0.4 }} aria-hidden="true">
      {orgInitial(organisation)}
    </span>
  );
}
