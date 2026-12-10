/** Talea's mark: the letter ط with its stem drawn as an upward arrow, on a green tile. */
export function BrandMark({ size = 36 }: { size?: number }) {
  const glyph = Math.round(size * 0.67);
  return (
    <span className="mark" style={{ width: size, height: size, borderRadius: Math.round(size * 0.28) }} aria-hidden="true">
      <svg
        width={glyph}
        height={glyph}
        viewBox="0 0 64 64"
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M26 50V12" />
        <path d="M17 21l9-9 9 9" />
        <path d="M26 50c0-13 24-13 24 0" />
        <path d="M12 50h40" />
      </svg>
    </span>
  );
}
