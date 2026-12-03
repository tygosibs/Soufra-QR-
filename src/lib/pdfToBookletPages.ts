import {
  uploadDataUrlToSupabaseStorage,
  uploadImageToSupabaseStorage,
} from './supabaseStorage';

export interface RenderedPdfPage {
  pageNumber: number;
  defaultNameAr: string;
  defaultNameEn: string;
  imageUrl: string;
  approxKb: number;
}

function measureDataUrlKb(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64Len = commaIdx >= 0 ? dataUrl.length - commaIdx - 1 : dataUrl.length;
  return Math.max(1, Math.round((base64Len * 3) / 4 / 1024));
}

function encodeCrispCanvasToTargetKb(
  sourceCanvas: HTMLCanvasElement,
  targetMaxKb = 98,
): { dataUrl: string; approxKb: number } {
  const qualities = [0.84, 0.76, 0.68, 0.60, 0.52];
  let bestUrl = '';
  let bestKb = Number.POSITIVE_INFINITY;

  for (const q of qualities) {
    let url = sourceCanvas.toDataURL('image/webp', q);
    if (!url.startsWith('data:image/webp')) {
      url = sourceCanvas.toDataURL('image/jpeg', q);
    }
    const kb = measureDataUrlKb(url);
    if (kb < bestKb) {
      bestKb = kb;
      bestUrl = url;
    }
    if (kb <= targetMaxKb) {
      return { dataUrl: url, approxKb: kb };
    }
  }

  return { dataUrl: bestUrl, approxKb: bestKb };
}

/**
 * Converts a multi-page PDF menu uploaded by the restaurant owner into
 * lightweight compressed WebP/JPEG booklet pages (<= 100 KB) and uploads them
 * to Supabase Storage.
 */
export async function convertPdfFileToBookletPages(
  file: File,
  options?: {
    maxPages?: number;
    maxWidth?: number;
    quality?: number;
    restaurantId?: string;
    onProgress?: (current: number, total: number) => void;
  },
): Promise<RenderedPdfPage[]> {
  const maxPages = options?.maxPages ?? 30;
  const maxWidth = options?.maxWidth ?? 1200;

  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const totalPages = Math.min(pdf.numPages, maxPages);
  const pages: RenderedPdfPage[] = [];

  for (let p = 1; p <= totalPages; p++) {
    options?.onProgress?.(p, totalPages);
    const page = await pdf.getPage(p);
    const unscaledViewport = page.getViewport({ scale: 1 });
    const targetScale = Math.min(
      2.2,
      Math.max(1.1, maxWidth / Math.max(320, unscaledViewport.width)),
    );
    const viewport = page.getViewport({ scale: targetScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    const encoded = encodeCrispCanvasToTargetKb(canvas, 98);
    const uploaded = await uploadDataUrlToSupabaseStorage(encoded.dataUrl, {
      folder: 'booklets',
      restaurantId: options?.restaurantId || 'global',
    });
    pages.push({
      pageNumber: p,
      defaultNameAr: `صفحة ${p}`,
      defaultNameEn: `Page ${p}`,
      imageUrl: uploaded.url,
      approxKb: encoded.approxKb,
    });
  }

  return pages;
}

/**
 * Helper to compress an uploaded single booklet page photo (JPG/PNG/WebP).
 */
export async function convertImageToBookletPage(
  file: File,
  index: number,
  restaurantId?: string,
): Promise<RenderedPdfPage> {
  const uploaded = await uploadImageToSupabaseStorage(file, {
    folder: 'booklets',
    restaurantId: restaurantId || 'global',
    maxDimension: 1280,
    quality: 0.84,
  });
  const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return {
    pageNumber: index + 1,
    defaultNameAr: baseName || `صفحة ${index + 1}`,
    defaultNameEn: baseName || `Page ${index + 1}`,
    imageUrl: uploaded.url,
    approxKb: uploaded.approxKb,
  };
}
