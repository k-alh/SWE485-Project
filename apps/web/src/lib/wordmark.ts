/**
 * Draws «طليعة» with Talea's logo ط: the logo glyph (its stem an upward arrow) on the
 * right, joined by its baseline to «ـليعة». The logo's strokes are sized from the font
 * itself — the kashida's thickness and height, the ل stem's width and top — so the join
 * has no step and the two stems match whatever the size.
 */

interface GlyphMetrics {
  /** Thickness of the joining stroke. */
  kashida: number;
  /** Height of its centre above the baseline. */
  lineAbove: number;
  /** Width of the ل stem. */
  stemW: number;
  /** Height of the ل stem's top above the baseline. */
  stemTop: number;
}

function measureGlyphs(size: number, font: string): GlyphMetrics {
  const W = Math.ceil(size * 2);
  const H = Math.ceil(size * 2);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  const by = Math.round(H * 0.7);
  g.font = font;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'center';
  g.direction = 'rtl';

  const rows = (x: number): [number, number] => {
    const d = g.getImageData(x, 0, 1, H).data;
    let top = -1;
    let bottom = -1;
    for (let y = 0; y < H; y++) {
      if (d[y * 4 + 3]! > 128) {
        if (top < 0) top = y;
        bottom = y;
      }
    }
    return [top, bottom];
  };
  const cols = (y: number): [number, number] => {
    const d = g.getImageData(0, y, W, 1).data;
    let left = -1;
    let right = -1;
    for (let x = 0; x < W; x++) {
      if (d[x * 4 + 3]! > 128) {
        if (left < 0) left = x;
        right = x;
      }
    }
    return [left, right];
  };

  g.clearRect(0, 0, W, H);
  g.fillText('ــ', W / 2, by);
  const [kt, kb] = rows(Math.round(W / 2));

  g.clearRect(0, 0, W, H);
  g.fillText('ل', W / 2, by);
  let lTop = H;
  for (let x = 0; x < W; x += 2) {
    const [t] = rows(x);
    if (t >= 0 && t < lTop) lTop = t;
  }
  const [sl, sr] = cols(Math.round((lTop + kt) / 2));

  // A font that failed to load can return nothing useful: fall back to proportions.
  const ok = kt >= 0 && kb > kt && sl >= 0 && sr > sl && lTop < by;
  return ok
    ? { kashida: kb - kt + 1, lineAbove: by - (kt + kb) / 2, stemW: sr - sl + 1, stemTop: by - lTop }
    : { kashida: size * 0.15, lineAbove: size * 0.08, stemW: size * 0.12, stemTop: size * 0.74 };
}

/** Draws the word in the context's current fill and stroke style, centred in w × h. */
export function drawTaleaWord(o: CanvasRenderingContext2D, w: number, h: number, size: number, fontFamily: string) {
  const font = `700 ${size}px ${fontFamily}`;
  const m = measureGlyphs(size, font);

  o.font = font;
  o.direction = 'rtl';
  o.textBaseline = 'alphabetic';
  o.textAlign = 'right';

  const rest = 'ـليعة';
  const textW = o.measureText(rest).width;
  const by = Math.round(h * 0.68);
  const lineY = by - m.lineAbove;
  const lw = m.kashida;

  // Logo units: baseline y=50, arrow tip y=12; the tip reaches the ل's top.
  const tipY = by - m.stemTop + m.stemW / 2;
  const s = (lineY - tipY) / 38;
  const X0 = 12;
  const X1 = 52;
  const total = textW + (X1 - X0) * s;
  const textRight = (w - total) / 2 + textW;

  o.fillText(rest, textRight, by);

  const ox = textRight - X0 * s;
  const X = (u: number) => ox + u * s;
  const Y = (u: number) => lineY + (u - 50) * s;

  // baseline: flat where it meets the word, round at the far end
  o.lineCap = 'butt';
  o.lineWidth = lw;
  o.beginPath();
  o.moveTo(textRight - lw * 0.6, lineY);
  o.lineTo(X(X1) - lw / 2, lineY);
  o.stroke();
  o.beginPath();
  o.arc(X(X1) - lw / 2, lineY, lw / 2, -Math.PI / 2, Math.PI / 2);
  o.fill();

  // bowl, the same weight as the baseline
  o.lineCap = 'round';
  o.lineJoin = 'round';
  o.beginPath();
  o.moveTo(X(26), lineY);
  o.bezierCurveTo(X(26), Y(27), X(50), Y(27), X(50), lineY);
  o.stroke();

  // stem and arrow, as wide as the ل stem
  o.lineWidth = m.stemW;
  o.lineCap = 'butt';
  o.beginPath();
  o.moveTo(X(26), lineY);
  o.lineTo(X(26), Y(12) + m.stemW * 0.2);
  o.stroke();
  o.lineCap = 'round';
  o.beginPath();
  o.moveTo(X(16.5), Y(21.5));
  o.lineTo(X(26), Y(12));
  o.lineTo(X(35.5), Y(21.5));
  o.stroke();
}
