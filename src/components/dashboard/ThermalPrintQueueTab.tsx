import { useState } from 'react';
import { Printer, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  buildCustomerReceiptTicket,
  buildStationKitchenTicket,
  FormattedTicket,
} from '../../lib/thermalPrinter';
import { ThermalTicketModal } from '../ThermalTicketModal';

export function ThermalPrintQueueTab() {
  const { lang, activeRestaurant, printJobs, orders, markPrintJobPrinted, enqueueThermalPrintJob } =
    useApp();
  const isEn = lang === 'en';

  const [activeTicket, setActiveTicket] = useState<{
    ticket: FormattedTicket;
    jobId?: string;
    orderNumber: string;
  } | null>(null);

  const openJobPreview = (jobId: string) => {
    const job = printJobs.find((j) => j.id === jobId);
    if (!job) return;
    const order = orders.find((o) => o.id === job.orderId);
    if (!order) return;

    const ticket =
      job.stationKey === 'cashier'
        ? buildCustomerReceiptTicket(activeRestaurant, order, lang, job.paperWidth)
        : buildStationKitchenTicket(
            activeRestaurant,
            order,
            job.stationKey,
            order.items.filter((i) => i.stationKey === job.stationKey),
            lang,
            job.paperWidth,
          );

    setActiveTicket({ ticket, jobId: job.id, orderNumber: order.orderNumber });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEn ? 'Real-Time Thermal Print Queue' : 'طابور الطباعة الحرارية المباشر (58 / 80 mm)'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Automatic station ticket splitting via ESC/POS (WebUSB, Bluetooth BLE, WebSerial, Browser).'
              : 'توزيع تذاكر المطبخ تلقائياً على الطابعات الحرارية لكل قسم بصيغة ESC/POS.'}
          </p>
        </div>

        {orders[0] && (
          <button
            type="button"
            onClick={() => enqueueThermalPrintJob(orders[0], 'cashier', 'browser', 80)}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 flex items-center gap-2 whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>
              {isEn
                ? `Queue Cashier Ticket #${orders[0].orderNumber}`
                : `إضافة تذكرة كاشير #${orders[0].orderNumber}`}
            </span>
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Order' : 'الطلب'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Station' : 'القسم'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Paper / Port' : 'المقاس / المنفذ'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Status' : 'الحالة'}</th>
                <th className="px-4 py-3 text-end font-medium">{isEn ? 'Action' : 'إجراء'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {printJobs.map((job) => (
                <tr key={job.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                    #{job.orderNumber}
                  </td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                    {isEn ? job.stationNameEn : job.stationNameAr}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500">
                    {job.paperWidth}mm · {job.transport.toUpperCase()}
                  </td>
                  <td className="px-4 py-3">
                    {job.status === 'printed' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {isEn ? 'Printed' : 'تمت الطباعة'}
                      </span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400 font-semibold">
                        {isEn ? 'Queued' : 'في الانتظار'}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-end">
                    <button
                      type="button"
                      onClick={() => openJobPreview(job.id)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {isEn ? 'Preview & Print' : 'معاينة وطباعة'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ThermalTicketModal
        ticket={activeTicket?.ticket || null}
        qrVerifyUrl={
          activeTicket
            ? `${window.location.origin}/m/${encodeURIComponent(
                activeRestaurant.branches?.find((b) => b.id === activeRestaurant.activeBranchId)
                  ?.menuSlug || activeRestaurant.slug,
              )}?order=${activeTicket.orderNumber}`
            : undefined
        }
        onClose={() => setActiveTicket(null)}
        onPrinted={() => {
          if (activeTicket?.jobId) markPrintJobPrinted(activeTicket.jobId);
        }}
        isEn={isEn}
      />
    </div>
  );
}
