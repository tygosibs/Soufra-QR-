import { useEffect, useState } from 'react';
import { Printer, Usb, Bluetooth, Cable, CheckCircle2, FileDown, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  dispatchHardwareEscPos,
  FormattedTicket,
  PrinterTransport,
} from '../lib/thermalPrinter';
import { exportStructuredPdfReport, printStructuredA4Report } from '../lib/pdfReportExporter';

type PrintFormatMode = '80mm' | '58mm' | 'a4';

interface ThermalTicketModalProps {
  ticket: FormattedTicket | null;
  qrVerifyUrl?: string;
  onClose: () => void;
  onPrinted?: () => void;
  isEn: boolean;
}

export function ThermalTicketModal({
  ticket,
  qrVerifyUrl,
  onClose,
  onPrinted,
  isEn,
}: ThermalTicketModalProps) {
  const [transport, setTransport] = useState<PrinterTransport>('browser');
  const [paperMode, setPaperMode] = useState<PrintFormatMode>(() =>
    ticket?.paperWidth === 58 ? '58mm' : '80mm',
  );
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    if (ticket) {
      setPaperMode(ticket.paperWidth === 58 ? '58mm' : '80mm');
      setStatusMessage('');
    }
  }, [ticket]);

  if (!ticket) return null;

  const effectiveTicket: FormattedTicket = {
    ...ticket,
    paperWidth: paperMode === '58mm' ? 58 : 80,
  };

  const buildA4Input = () => ({
    title: ticket.title,
    subtitle: ticket.subtitle,
    establishmentName: ticket.title,
    lang: (isEn ? 'en' : 'ar') as 'ar' | 'en',
    columns: [isEn ? 'Item / Detail' : 'البند / البيان', isEn ? 'Amount' : 'القيمة'],
    rows: ticket.lines
      .filter((l) => l.kind !== 'divider')
      .map((l) => [l.left, l.right || '—']),
    footerNote: qrVerifyUrl || 'TYGOS Official Tax & Operations Receipt',
    filenamePrefix: 'tygos-receipt-a4',
  });

  const handleExportPdf = () => {
    exportStructuredPdfReport(buildA4Input());
    setStatusMessage(isEn ? 'PDF A4 saved cleanly.' : 'تم تحميل الفاتورة PDF مقاس A4 بنجاح.');
  };

  const handlePrint = async () => {
    setPrinting(true);
    setStatusMessage('');
    try {
      if (paperMode === 'a4') {
        printStructuredA4Report(buildA4Input());
        setStatusMessage(isEn ? 'Dispatched to A4 printer' : 'تم إرسال المستند لطابعة A4');
      } else if (transport === 'browser') {
        window.print();
        setStatusMessage(
          isEn
            ? `Dispatched to ${effectiveTicket.paperWidth}mm thermal printer`
            : `تم إرسال الإيصال الحراري (${effectiveTicket.paperWidth}mm) للطباعة`,
        );
      } else {
        const res = await dispatchHardwareEscPos(transport, effectiveTicket);
        setStatusMessage(res.detail);
      }
      onPrinted?.();
    } catch (err) {
      setStatusMessage(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Printer not connected — use instant browser print or A4'
            : 'الطابعة مش متوصلة — جرب الطباعة المباشرة أو A4',
      );
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 no-print">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
              {paperMode === 'a4'
                ? isEn
                  ? 'A4 Invoice & PDF Print'
                  : 'طباعة فاتورة A4 أو حفظ PDF'
                : isEn
                  ? `Thermal Receipt Preview (${effectiveTicket.paperWidth}mm)`
                  : `معاينة الإيصال الحراري (${effectiveTicket.paperWidth}mm)`}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{ticket.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Paper Size Mode Selector: 80mm Thermal / 58mm Thermal / A4 Official */}
        <div className="px-5 pt-3 flex items-center gap-2 no-print">
          {(
            [
              { id: '80mm', ar: 'حراري 80mm', en: '80mm Thermal' },
              { id: '58mm', ar: 'حراري 58mm', en: '58mm Mini' },
              { id: 'a4', ar: 'ورق A4 رسمي', en: 'A4 Sheet' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setPaperMode(mode.id)}
              className={`flex-1 py-2 px-2.5 text-xs font-extrabold rounded-xl border transition-colors ${
                paperMode === mode.id
                  ? 'border-[#0E2356] bg-[#0E2356] text-white dark:border-[#F97316] dark:bg-[#F97316] dark:text-slate-950'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {isEn ? mode.en : mode.ar}
            </button>
          ))}
        </div>

        {/* Thermal Hardware Transport Selector (when thermal paper is selected) */}
        {paperMode !== 'a4' && (
          <div className="px-5 pt-2.5 flex items-center gap-1.5 no-print">
            {(
              [
                { id: 'browser', labelAr: 'طباعة فورية', labelEn: 'Browser', Icon: Printer },
                { id: 'usb', labelAr: 'USB', labelEn: 'WebUSB', Icon: Usb },
                { id: 'bluetooth', labelAr: 'بلوتوث', labelEn: 'BLE', Icon: Bluetooth },
                { id: 'serial', labelAr: 'سيريال', labelEn: 'Serial', Icon: Cable },
              ] as const
            ).map(({ id, labelAr, labelEn, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTransport(id)}
                className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-bold rounded-lg border transition-colors ${
                  transport === id
                    ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? labelEn : labelAr}</span>
              </button>
            ))}
          </div>
        )}

        {/* Paper Preview */}
        <div className="p-5 flex justify-center bg-slate-100 dark:bg-slate-950/60 max-h-[52vh] overflow-y-auto">
          <div
            className={`bg-white text-slate-900 rounded-sm shadow border border-slate-200 leading-relaxed ${
              paperMode === 'a4'
                ? 'w-full max-w-[430px] p-5 font-sans text-xs'
                : paperMode === '58mm'
                  ? 'w-[240px] p-4 font-mono text-xs'
                  : 'w-[310px] p-4 font-mono text-xs'
            }`}
            dir={paperMode === 'a4' && !isEn ? 'rtl' : 'ltr'}
          >
            <div className="text-center border-b border-dashed border-slate-400 pb-2 mb-2">
              <div className="text-sm font-bold tracking-tight">{ticket.title}</div>
              <div className="text-[11px] text-slate-600">{ticket.subtitle}</div>
            </div>

            <div className="space-y-1">
              {ticket.lines.map((line, i) => {
                if (line.kind === 'divider') {
                  return (
                    <div key={i} className="text-slate-400 overflow-hidden whitespace-nowrap my-1">
                      {line.left}
                    </div>
                  );
                }
                if (line.kind === 'header') {
                  return (
                    <div key={i} className="text-center font-bold text-xs py-1">
                      {line.left}
                    </div>
                  );
                }
                if (line.kind === 'note') {
                  return (
                    <div key={i} className="text-[11px] text-slate-600 ps-2">
                      {line.left}
                    </div>
                  );
                }
                return (
                  <div
                    key={i}
                    className={`flex items-start justify-between gap-2 ${
                      line.bold ? 'font-bold' : ''
                    } ${line.kind === 'total' ? 'text-sm pt-1' : ''}`}
                  >
                    <span className="break-words">{line.left}</span>
                    {line.right && <span className="shrink-0 tabular-nums">{line.right}</span>}
                  </div>
                );
              })}
            </div>

            {qrVerifyUrl && (
              <div className="mt-3 pt-3 border-t border-dashed border-slate-400 flex flex-col items-center gap-1">
                <QRCodeSVG value={qrVerifyUrl} size={76} />
                <span className="text-[10px] text-slate-500">TYGOS Verified Receipt</span>
              </div>
            )}
          </div>
        </div>

        {statusMessage && (
          <div className="px-5 py-2.5 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2 no-print">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2 no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
          >
            {isEn ? 'Close' : 'إغلاق'}
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="px-3.5 py-2 text-xs font-bold rounded-xl border border-[#0E2356]/30 dark:border-slate-600 text-[#0E2356] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{isEn ? 'Export PDF' : 'تصدير PDF'}</span>
          </button>
          <button
            type="button"
            disabled={printing}
            onClick={handlePrint}
            className="px-4 py-2 text-xs font-extrabold rounded-xl bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950 hover:opacity-90 flex items-center gap-2"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>
              {printing
                ? isEn
                  ? 'Printing...'
                  : 'جاري الطباعة...'
                : paperMode === 'a4'
                  ? isEn
                    ? 'Print A4'
                    : 'طباعة A4'
                  : isEn
                    ? 'Print Thermal'
                    : 'طباعة حراري'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
