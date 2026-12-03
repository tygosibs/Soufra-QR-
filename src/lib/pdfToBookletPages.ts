import { compressImageFileToDataUrl } from './imageCompression';

export interface RenderedPdfPage {
  pageNumber: number;
  defaultNameAr: string;
  defaultNameEn: string;
  imageUrl: string;
  approxKb: number;
}

/**
 * Converts a multi-page PDF menu uploaded by the restaurant owner into
 * lightweight compressed JPEG booklet pages in the browser.
 * Customers then flip through instant crisp pages inside "منيو الجدعنة"
 * without ever being prompted to download a heavy raw PDF file.
 */
export async function convertPdfFileToBookletPages(
  file: File,
  options?: {
    maxPages?: number;
    maxWidth?: number;
    quality?: number;
    onProgress?: (current: number, total: number) => void;
  },
): Promise<RenderedPdfPage[]> {
  const maxPages = options?.maxPages ?? 30;
  const maxWidth = options?.maxWidth ?? 1240;
  const quality = options?.quality ?? 0.82;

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

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const approxKb = Math.max(1, Math.round((dataUrl.length * 0.75) / 1024));
    pages.push({
      pageNumber: p,
      defaultNameAr: `صفحة ${p}`,
      defaultNameEn: `Page ${p}`,
      imageUrl: dataUrl,
      approxKb,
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
): Promise<RenderedPdfPage> {
  const compressed = await compressImageFileToDataUrl(file, {
    maxDimension: 1280,
    quality: 0.84,
  });
  const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return {
    pageNumber: index + 1,
    defaultNameAr: baseName || `صفحة ${index + 1}`,
    defaultNameEn: baseName || `Page ${index + 1}`,
    imageUrl: compressed.dataUrl,
    approxKb: compressed.approxKb,
  };
}
