import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FileDown, Printer } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { WEEKLY_ANALYTICS_SERIES } from '../../data/seedStore';
import { exportAnalyticsPdfReport } from '../../lib/pdfReportExporter';

export function AnalyticsOverviewTab() {
  const { lang, activeRestaurant, orders, whatsappMessages, stations, printJobs } = useApp();
  const isEn = lang === 'en';

  const [includeOrders, setIncludeOrders] = useState(true);
  const [includeWhatsapp, setIncludeWhatsapp] = useState(true);
  const [dateRange, setDateRange] = useState<'7d' | '30d' | 'today'>('7d');

  const kpis = useMemo(() => {
    const grossRevenue = orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((acc, o) => acc + o.total, 0);

    const outbound = whatsappMessages.filter((m) => m.direction === 'outbound');
    const delivered = outbound.filter((m) => m.status === 'delivered' || m.status === 'read').length;
    const readCount = outbound.filter((m) => m.status === 'read').length;
    const deliveryRate = outbound.length > 0 ? Math.round((delivered / outbound.length) * 100) : 100;
    const avgLatency =
      outbound.length > 0
        ? Math.round(outbound.reduce((s, m) => s + m.latencyMs, 0) / outbound.length)
        : 0;
    const printedCount = printJobs.filter((p) => p.status === 'printed').length;

    return {
      grossRevenue,
      ordersCount: orders.length,
      deliveryRate,
      readCount,
      avgLatency,
      printedCount,
      totalPrintJobs: printJobs.length,
    };
  }, [orders, printJobs, whatsappMessages]);

  const stationPerformance = useMemo(() => {
    return stations.map((st) => {
      const items = orders.flatMap((o) => o.items).filter((i) => i.stationKey === st.stationKey);
      const pending = items.filter((i) => i.prepState === 'pending' || i.prepState === 'preparing').length;
      const completed = items.filter((i) => i.prepState === 'ready' || i.prepState === 'served').length;
      return {
        name: isEn ? st.nameEn : st.nameAr,
        pending,
        completed,
        revenue: items.reduce((s, i) => s + i.lineTotal, 0),
      };
    });
  }, [isEn, orders, stations]);

  const chartData = useMemo(
    () =>
      WEEKLY_ANALYTICS_SERIES.map((d) => ({
        day: isEn ? d.dayEn : d.dayAr,
        sent: d.sent,
        delivered: d.delivered,
        read: d.read,
        replies: d.replies,
      })),
    [isEn],
  );

  const handleExportPdf = () => {
    const dateLabel =
      dateRange === 'today' ? 'Today' : dateRange === '7d' ? 'Last 7 Days' : 'Last 30 Days';
    exportAnalyticsPdfReport({
      restaurant: activeRestaurant,
      orders,
      messages: whatsappMessages,
      lang,
      includeOrders,
      includeWhatsapp,
      dateLabel,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header + PDF Export Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEn ? 'Operations & WhatsApp Analytics' : 'التحليلات وتقارير الأداء والواتساب'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Real-time overview of revenue, kitchen station distribution, and WhatsApp receipt delivery.'
              : 'متابعة لحظية للإيرادات وتوزيع الطلبات على الأقسام وأداء رسائل وإيصالات واتساب.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
            {(
              [
                { id: 'today', ar: 'اليوم', en: 'Today' },
                { id: '7d', ar: '7 أيام', en: '7 Days' },
                { id: '30d', ar: '30 يوم', en: '30 Days' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateRange(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  dateRange === opt.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isEn ? opt.en : opt.ar}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 flex items-center gap-2 whitespace-nowrap"
          >
            <FileDown className="w-4 h-4" />
            <span>{isEn ? 'Export PDF Report' : 'تصدير تقرير PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>{isEn ? 'Print View' : 'طباعة التقرير'}</span>
          </button>
        </div>
      </div>

      {/* PDF Report Section Filters */}
      <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600 dark:text-slate-300 no-print">
        <span className="font-semibold text-slate-800 dark:text-slate-200">
          {isEn ? 'PDF Export Scope:' : 'نطاق تصدير PDF:'}
        </span>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={includeOrders}
            onChange={(e) => setIncludeOrders(e.target.checked)}
            className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
          />
          <span>{isEn ? 'Orders & Department Routing' : 'الطلبات وتوزيع الأقسام'}</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={includeWhatsapp}
            onChange={(e) => setIncludeWhatsapp(e.target.checked)}
            className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
          />
          <span>{isEn ? 'WhatsApp Message Telemetry' : 'سجل رسائل وإيصالات واتساب'}</span>
        </label>
      </div>

      {/* 4-Column KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isEn ? 'Live Shift Revenue' : 'إجمالي مبيعات الوردية'}
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {kpis.grossRevenue.toLocaleString()} {activeRestaurant.currency}
          </div>
          <div className="mt-1 text-xs text-emerald-600 dark:text-emerald-400 tabular-nums">
            {kpis.ordersCount} {isEn ? 'active & settled orders' : 'طلبات مسجلة'}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isEn ? 'WhatsApp Delivery Rate' : 'نسبة تسليم رسائل واتساب'}
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {kpis.deliveryRate}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {kpis.readCount} {isEn ? 'read by guests' : 'رسالة مقروءة من العملاء'}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isEn ? 'Gateway Avg Latency' : 'متوسط سرعة إرسال واتساب'}
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums font-mono">
            {kpis.avgLatency} ms
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {activeRestaurant.whatsappConfig.provider === 'evolution' ? 'Evolution API' : 'WAHA Gateway'}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isEn ? 'Thermal Tickets Printed' : 'تذاكر الطباعة الحرارية'}
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {kpis.printedCount} / {kpis.totalPrintJobs}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {stations.length} {isEn ? 'active kitchen stations' : 'أقسام مطبخ نشطة'}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {isEn
                ? 'WhatsApp Message Funnel (Sent vs Delivered vs Read)'
                : 'أداء رسائل واتساب (المرسل / المستلم / المقروء)'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEn ? '7-day receipt and customer reply telemetry' : 'إحصائيات الإيصالات والردود خلال 7 أيام'}
            </p>
          </div>
          <div className="h-72 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#1E293B',
                    color: '#F8FAFC',
                    fontSize: '12px',
                    borderRadius: '8px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="sent"
                  name={isEn ? 'Sent' : 'المرسل'}
                  stroke="#D4AF37"
                  fill="#D4AF37"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="read"
                  name={isEn ? 'Read' : 'المقروء'}
                  stroke="#10B981"
                  fill="#10B981"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="replies"
                  name={isEn ? 'Replies' : 'الردود'}
                  stroke="#3B82F6"
                  fill="#3B82F6"
                  fillOpacity={0.15}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {isEn
                ? 'Kitchen Department Load (Pending vs Completed Items)'
                : 'توزيع الطلبات على أقسام المطبخ'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEn
                ? 'Live item routing across Grill, Kitchen, Bar, and Pastry'
                : 'الأطباق قيد التحضير والجاهزة في كل قسم'}
            </p>
          </div>
          <div className="h-72 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stationPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#1E293B',
                    color: '#F8FAFC',
                    fontSize: '12px',
                    borderRadius: '8px',
                  }}
                />
                <Bar
                  dataKey="pending"
                  name={isEn ? 'In Queue' : 'قيد التجهيز'}
                  fill="#F59E0B"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="completed"
                  name={isEn ? 'Ready / Served' : 'جاهز / مُقدم'}
                  fill="#10B981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
