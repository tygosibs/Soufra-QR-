import { useEffect, useRef } from 'react';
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
}

export function QrCodeStyledPreview({
  url,
  styleConfig,
  logoUrl = '/assets/aistudio/soufra_QR_logo_3920b39d.png',
  size = 200,
  downloadName = 'soufra-qr-table',
  showDownloadButtons = true,
  isEn = false,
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

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        ref={containerRef}
        className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-2 shadow-sm"
      />
      {showDownloadButtons && (
        <div className="flex items-center gap-2">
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
            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            {isEn ? 'Download SVG' : 'تحميل SVG'}
          </button>
        </div>
      )}
    </div>
  );
}
