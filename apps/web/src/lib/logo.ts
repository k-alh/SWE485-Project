import { LOGO_MAX_BYTES } from '@talea/shared';
import type { LogoUpload } from '@talea/shared';

/** Longest side of a stored logo: cards show logos at 52px, so 256px stays sharp on any screen. */
const LOGO_SIDE = 256;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ''));
    reader.onerror = () => reject(new Error('تعذّرت قراءة الصورة.'));
    reader.readAsDataURL(blob);
  });
}

function canvasBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.9));
}

/**
 * Any image the browser can open, shrunk to fit 256px and re-encoded as WebP (PNG where
 * WebP is unsupported). Re-drawing also strips anything an SVG or a photo's metadata carried.
 */
export async function prepareLogo(file: File): Promise<LogoUpload> {
  if (!file.type.startsWith('image/')) throw new Error('اختر ملف صورة.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error('تعذّر فتح هذه الصورة.');
    });
    const scale = Math.min(1, LOGO_SIDE / Math.max(image.naturalWidth || 1, image.naturalHeight || 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round((image.naturalWidth || LOGO_SIDE) * scale));
    canvas.height = Math.max(1, Math.round((image.naturalHeight || LOGO_SIDE) * scale));
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);

    let blob = await canvasBlob(canvas, 'image/webp');
    let type: LogoUpload['type'] = 'image/webp';
    if (!blob || blob.type !== 'image/webp') {
      blob = await canvasBlob(canvas, 'image/png');
      type = 'image/png';
    }
    if (!blob) throw new Error('تعذّر تجهيز الصورة.');
    if (blob.size > LOGO_MAX_BYTES) throw new Error('الصورة أكبر من 300 كيلوبايت بعد تصغيرها.');
    return { type, data: await blobToBase64(blob) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Where a listing came from, as the admin reads it. */
export function sourceName(source: string | null | undefined): string {
  if (!source) return 'أُضيفت يدويًا';
  if (source === 't.me') return 'Telegram';
  return source;
}
