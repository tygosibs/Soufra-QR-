export interface CompressedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  approxKb: number;
}

export function isSafeImageSrc(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/')) return true;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return true;
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) return true;
  return false;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Invalid image file'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

function encodeCanvasTargetFormat(
  canvas: HTMLCanvasElement,
  quality: number,
  preferWebp: boolean,
): string {
  if (preferWebp) {
    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp')) {
      return webp;
    }
  }
  return canvas.toDataURL('image/jpeg', quality);
}

function measureDataUrlKb(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64Len = commaIdx >= 0 ? dataUrl.length - commaIdx - 1 : dataUrl.length;
  return Math.max(1, Math.round((base64Len * 3) / 4 / 1024));
}

/**
 * Automatically resizes and compresses an uploaded image (dish photo, category thumbnail,
 * restaurant logo, offer banner, or booklet page) on the client using WebP (or JPEG fallback).
 * Adaptively targets <= 100 KB while preserving maximum pixel clarity (stepping quality cleanly
 * first and only reducing dimensions modestly if the photo exceeds the target weight).
 */
export async function compressImageFileToDataUrl(
  file: File,
  options?: { maxDimension?: number; quality?: number; targetMaxKb?: number },
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selected file is not an image');
  }
  const maxDim = Math.max(128, Math.min(1800, options?.maxDimension ?? 1000));
  const initialQuality = Math.max(0.45, Math.min(0.95, options?.quality ?? 0.86));
  const targetMaxKb = Math.max(25, Math.min(500, options?.targetMaxKb ?? 98));

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const srcWidth = img.naturalWidth || img.width || maxDim;
  const srcHeight = img.naturalHeight || img.height || maxDim;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas context unavailable');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const renderAtDim = (dimLimit: number) => {
    const scale = Math.min(1, dimLimit / Math.max(srcWidth, srcHeight));
    const width = Math.max(1, Math.round(srcWidth * scale));
    const height = Math.max(1, Math.round(srcHeight * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return { width, height };
  };

  // Pass 1: Keep full target resolution & step quality gently to preserve crisp edges
  let { width, height } = renderAtDim(maxDim);
  const qualitySteps = Array.from(
    new Set([initialQuality, 0.82, 0.76, 0.70, 0.64, 0.56].map((q) => Math.min(initialQuality, q))),
  ).sort((a, b) => b - a);

  let bestDataUrl = encodeCanvasTargetFormat(canvas, qualitySteps[0], true);
  let bestKb = measureDataUrlKb(bestDataUrl);
  let bestW = width;
  let bestH = height;

  if (bestKb <= targetMaxKb) {
    return { dataUrl: bestDataUrl, width: bestW, height: bestH, approxKb: bestKb };
  }

  for (let i = 1; i < qualitySteps.length; i++) {
    const candidate = encodeCanvasTargetFormat(canvas, qualitySteps[i], true);
    const kb = measureDataUrlKb(candidate);
    if (kb < bestKb) {
      bestDataUrl = candidate;
      bestKb = kb;
      bestW = width;
      bestH = height;
    }
    if (kb <= targetMaxKb) {
      return { dataUrl: candidate, width, height, approxKb: kb };
    }
  }

  // Pass 2: Modestly scale down dimension in 15% steps (never dropping below 380px crisp floor)
  let currentDim = maxDim;
  for (let step = 0; step < 4 && bestKb > targetMaxKb; step++) {
    const nextDim = Math.max(380, Math.round(currentDim * 0.84));
    if (nextDim >= currentDim) break;
    currentDim = nextDim;
    const dims = renderAtDim(currentDim);
    width = dims.width;
    height = dims.height;

    for (const q of [0.74, 0.66, 0.58, 0.50]) {
      const candidate = encodeCanvasTargetFormat(canvas, q, true);
      const kb = measureDataUrlKb(candidate);
      if (kb < bestKb) {
        bestDataUrl = candidate;
        bestKb = kb;
        bestW = width;
        bestH = height;
      }
      if (kb <= targetMaxKb) {
        return { dataUrl: candidate, width, height, approxKb: kb };
      }
    }
  }

  return { dataUrl: bestDataUrl, width: bestW, height: bestH, approxKb: bestKb };
}
