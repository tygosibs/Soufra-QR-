import { useState } from 'react';
import { Printer, Usb, Bluetooth, CheckCircle2, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  dispatchHardwareEscPos,
  FormattedTicket,
  PrinterTransport,
} from '../lib/thermalPrinter';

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
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [printing, setPrinting] = useState(false);

  if (!ticket) return null;

  const handlePrint = async () => {
    setPrinting(true);
    setStatusMessage('');
    try {
      if (transport === 'browser') {
        window.print();
        setStatusMessage(
          isEn ? 'Dispatched to thermal system dialog' : 'تم إرسال الفاتورة لطابعة النظام الحرارية',
        );
      } else {
        const res = await dispatchHardwareEscPos(transport, ticket);
        setStatusMessage(res.detail);
      }
      onPrinted?.();
    } catch (err) {
      setStatusMessage(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Printer not connected — fallback to browser print'
            : 'لم يتم العثور على طابعة متصلة — جرب الطباعة المباشرة',
      );
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 no-print">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {isEn ? 'Thermal Receipt Preview' : 'معاينة الإيصال الحراري'} ({ticket.paperWidth}mm)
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

        {/* Transport Selector */}
        <div className="px-5 pt-4 flex items-center gap-2 no-print">
          {(
            [
              { id: 'browser', labelAr: 'طباعة فورية', labelEn: 'Browser', Icon: Printer },
              { id: 'usb', labelAr: 'USB', labelEn: 'WebUSB', Icon: Usb },
              { id: 'bluetooth', labelAr: 'بلوتوث', labelEn: 'BLE', Icon: Bluetooth },
            ] as const
          ).map(({ id, labelAr, labelEn, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTransport(id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium rounded-lg border transition-colors ${
                transport === id
                  ? 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isEn ? labelEn : labelAr}</span>
            </button>
          ))}
        </div>

        {/* Thermal Paper Preview */}
        <div className="p-5 flex justify-center bg-slate-100 dark:bg-slate-950/60 max-h-[55vh] overflow-y-auto">
          <div
            className={`bg-white text-slate-900 p-4 rounded-sm shadow border border-slate-200 font-mono text-xs leading-relaxed ${
              ticket.paperWidth === 58 ? 'w-[240px]' : 'w-[310px]'
            }`}
            dir="ltr"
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
                    <div key={i} className="text-[11px] text-slate-600 pl-2">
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
                <span className="text-[10px] text-slate-500">Soufra QR Verified Receipt</span>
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

        <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
          >
            {isEn ? 'Close' : 'إغلاق'}
          </button>
          <button
            type="button"
            disabled={printing}
            onClick={handlePrint}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 flex items-center gap-2"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{printing ? (isEn ? 'Printing...' : 'جارٍ الطباعة...') : isEn ? 'Print Ticket' : 'طباعة الإيصال'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
