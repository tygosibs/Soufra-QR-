import { useEffect, useRef } from 'react';
import { Printer } from 'lucide-react';
import QRCodeStyling from 'qr-code-styling';
import { QrStyleConfig } from '../types/soufra';

interface QrCodeStyledPreviewProps {
  url: string;
  styleConfig: QrStyleConfig;
  logoUrl?: string;
  size?: number;
  downloadName?: string;
  showDownloadButtons?: boolean;
  isEn?: boolean;
  restaurantName?: string;
  tableNumber?: string;
  hallName?: string;
  showCardFrame?: boolean;
}

export function QrCodeStyledPreview({
  url,
  styleConfig,
  logoUrl = '/assets/aistudio/soufra_QR_logo_3920b39d.png',
  size = 200,
  downloadName = 'soufra-qr-table',
  showDownloadButtons = true,
  isEn = false,
  restaurantName,
  tableNumber,
  hallName,
  showCardFrame = false,
}: QrCodeStyledPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const qrInstanceRef = useRef<QRCodeStyling | null>(null);

  useEffect(() => {
    const qr = new QRCodeStyling({
      width: size,
      height: size,
      type: 'svg',
      data: url,
      image: styleConfig.includeLogo ? logoUrl : undefined,
      dotsOptions: {
        color: styleConfig.fgColor,
        type: styleConfig.dotStyle,
      },
      cornersSquareOptions: {
        color: styleConfig.fgColor,
        type: styleConfig.cornerStyle,
      },
      backgroundOptions: {
        color: styleConfig.bgColor,
      },
      imageOptions: {
        crossOrigin: 'anonymous',
        margin: 4,
        imageSize: 0.34,
      },
    });

    qrInstanceRef.current = qr;
    if (containerRef.current) {
      containerRef.current.innerHTML = '';
      qr.append(containerRef.current);
    }
  }, [url, styleConfig, logoUrl, size]);

  const handleDownload = (ext: 'png' | 'svg') => {
    qrInstanceRef.current?.download({ name: downloadName, extension: ext });
  };

  const handlePrintTableCard = () => {
    const svgMarkup = containerRef.current?.innerHTML || '';
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }

    const safeRest = restaurantName || 'Soufra QR';
    const safeTable = tableNumber ? `${isEn ? 'Table' : 'طاولة'} ${tableNumber}` : isEn ? 'Digital Menu' : 'المنيو الإلكتروني';
    const safeHall = hallName ? ` · ${hallName}` : '';

    doc.open();
    doc.write(`<!doctype html>
<html dir="${isEn ? 'ltr' : 'rtl'}">
<head>
  <meta charset="utf-8" />
  <title>${safeRest} - ${safeTable}</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; padding: 24px; display: flex; justify-content: center; background: #fff; color: #0f172a; }
    .card { width: 320px; border: 2px solid #0f172a; border-radius: 20px; padding: 20px; text-align: center; }
    .brand { display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 14px; }
    .brand img { width: 42px; height: 42px; border-radius: 10px; object-fit: cover; border: 1px solid #cbd5e1; }
    .brand-name { font-size: 18px; font-weight: 800; }
    .qr-box { display: flex; justify-content: center; padding: 10px; background: ${styleConfig.bgColor}; border-radius: 14px; border: 1px solid #e2e8f0; }
    .footer { margin-top: 14px; padding-top: 12px; border-top: 1px dashed #cbd5e1; }
    .table-label { font-size: 20px; font-weight: 800; }
    .hall-label { font-size: 13px; color: #475569; margin-top: 4px; }
    .scan-hint { font-size: 11px; color: #64748b; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">
      <img src="${logoUrl}" alt="${safeRest}" />
      <div class="brand-name">${safeRest}</div>
    </div>
    <div class="qr-box">${svgMarkup}</div>
    <div class="footer">
      <div class="table-label">${safeTable}</div>
      <div class="hall-label">${safeHall.replace(/^ · /, '')}</div>
      <div class="scan-hint">${isEn ? 'Scan to browse menu & order directly' : 'امسح الكود لعرض المنيو والطلب مباشرة'}</div>
    </div>
  </div>
</body>
</html>`);
    doc.close();
    window.setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      window.setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 800);
    }, 250);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      {showCardFrame ? (
        <div className="w-full max-w-[280px] rounded-2xl border-2 border-slate-900 dark:border-amber-500/60 bg-white dark:bg-slate-950 p-4 text-center shadow-sm space-y-3">
          <div className="flex items-center justify-center gap-2.5">
            <img
              src={logoUrl}
              alt={restaurantName || 'Logo'}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
            />
            <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {restaurantName || 'Soufra QR'}
            </div>
          </div>

          <div
            ref={containerRef}
            className="inline-flex overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-2 shadow-sm"
          />

          <div className="pt-2 border-t border-dashed border-slate-200 dark:border-slate-800 space-y-0.5">
            <div className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
              {tableNumber
                ? isEn
                  ? `Table ${tableNumber}`
                  : `طاولة ${tableNumber}`
                : isEn
                  ? 'Menu QR'
                  : 'كود المنيو'}
            </div>
            {hallName && (
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {hallName}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div
          ref={containerRef}
          className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-2 shadow-sm"
        />
      )}

      {showDownloadButtons && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => handleDownload('png')}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {isEn ? 'Download PNG' : 'تحميل PNG'}
          </button>
          <button
            type="button"
            onClick={() => handleDownload('svg')}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {isEn ? 'Download SVG' : 'تحميل SVG'}
          </button>
          {showCardFrame && (
            <button
              type="button"
              onClick={handlePrintTableCard}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isEn ? 'Print Card' : 'طباعة كارت الطاولة'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
