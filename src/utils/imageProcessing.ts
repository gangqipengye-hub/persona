import type { ClipShape, ImageFilter } from '../themes/themeTypes';

export const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export const FILTER_OPTIONS: Array<{ value: ImageFilter; label: string; description: string }> = [
  { value: 'original', label: 'ORIGINAL', description: '真彩保留' },
  { value: 'contrast', label: 'HIGH CONTRAST', description: '高反差' },
  { value: 'manga', label: 'MANGA B&W', description: '黑白漫画' },
  { value: 'pop', label: 'RED / BLACK POP', description: '红黑海报' },
  { value: 'halftone', label: 'HALFTONE COMIC', description: '网点叠印' },
];

export const CLIP_OPTIONS: Array<{ value: ClipShape; label: string }> = [
  { value: 'jagged', label: 'JAGGED' },
  { value: 'slant', label: 'SLANT' },
  { value: 'torn', label: 'TORN' },
  { value: 'arch', label: 'ARCH' },
];

export const CLIP_POLYGONS: Record<ClipShape, string> = {
  slant: 'polygon(0% 0%, 100% 2%, 100% 88%, 0% 100%)',
  jagged:
    'polygon(2% 0%, 76% 2%, 100% 0%, 98% 26%, 100% 96%, 72% 100%, 22% 96%, 0% 100%, 1% 58%, 0% 20%)',
  torn: 'polygon(0% 4%, 7% 1%, 31% 3%, 53% 0%, 80% 4%, 100% 2%, 97% 31%, 100% 63%, 95% 100%, 66% 96%, 38% 100%, 11% 97%, 2% 100%, 0% 68%, 3% 38%)',
  arch: 'polygon(9% 0%, 91% 0%, 100% 13%, 100% 100%, 0% 100%, 0% 13%)',
};

export const FILTER_CSS: Record<ImageFilter, string> = {
  original: 'none',
  contrast: 'contrast(1.32) saturate(1.08) brightness(1.04)',
  manga: 'grayscale(1) contrast(1.62) brightness(1.06)',
  pop: 'url(#pc-duotone) contrast(1.08)',
  halftone: 'url(#pc-duotone) contrast(1.18) brightness(1.04)',
};

export async function fileToProcessedImage(
  file: File,
  maxDimension = 2600,
): Promise<{ blob: Blob; width: number; height: number; hasAlpha: boolean }> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('只支持 PNG、JPG 或 WebP 图片。');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('文件超过 20MB，请先压缩后再上传。');
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('图片无法解码，请换一个文件。');
  }

  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    throw new Error('浏览器无法创建图片画布。');
  }
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let hasAlpha = false;
  try {
    const pixels = context.getImageData(0, 0, width, height).data;
    for (let index = 3; index < pixels.length; index += 4 * 13) {
      if (pixels[index] < 245) {
        hasAlpha = true;
        break;
      }
    }
  } catch {
    // Tainted canvases cannot be inspected; the image still displays.
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', 0.9),
  );
  if (!blob) throw new Error('图片压缩失败，请换一个文件。');
  return { blob, width, height, hasAlpha };
}

export async function preloadImage(src: string): Promise<void> {
  const image = new Image();
  image.decoding = 'async';
  image.src = src;
  try {
    await image.decode();
  } catch {
    // A broken image is handled by the caller's fallback UI.
  }
}

export function downloadJson(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
