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
import {
  Activity,
  ArrowUpRight,
  Bot,
  Calculator,
  Calendar,
  ChefHat,
  CreditCard,
  DollarSign,
  FileDown,
  Landmark,
  Layers,
  MessageSquare,
  Package,
  Printer,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import { exportAnalyticsPdfReport, printStructuredA4Report } from '../../lib/pdfReportExporter';
import { buildSection12Diagnostics, generateSmartRecommendations } from '../../services/tygosEngines';
import type { DiagnosticQueryId } from '../../types/tygos';

interface AnalyticsOverviewTabProps {
  onNavigateTab?: (tab: string) => void;
  onOpenCostSimulator?: () => void;
  onOpenAuditLog?: () => void;
  onOpenKds?: () => void;
  onOpenMenuPreview?: () => void;
  onOpenTigoWithPrompt?: (prompt: string) => void;
}

function toInputDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function AnalyticsOverviewTab({
  onNavigateTab,
  onOpenCostSimulator,
  onOpenAuditLog,
  onOpenKds,
  onOpenMenuPreview,
  onOpenTigoWithPrompt,
}: AnalyticsOverviewTabProps = {}) {
  const {
    lang,
    activeRestaurant,
    allBranchOrders,
    whatsappMessages,
    stations,
    printJobs,
    allBranchShifts,
    allBranchDrawerExpenses,
    tables,
  } = useApp();
  const {
    inventoryItems,
    treasuries,
    financialSummary,
  } = useTygos();
  const isEn = lang === 'en';
  const branches = activeRestaurant.branches || [];
  const currency = activeRestaurant.currency || (isEn ? 'EGP' : 'ج.م');

  const todayStr = useMemo(() => toInputDate(new Date()), []);
  const sevenDaysAgoStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return toInputDate(d);
  }, []);

  const [hubSectionView, setHubSectionView] = useState<'all' | 'command' | 'reports'>('all');
  const [selectedDiagId, setSelectedDiagId] = useState<DiagnosticQueryId>('why_profit_decreased');
  const [includeOrders, setIncludeOrders] = useState(true);
  const [includeWhatsapp, setIncludeWhatsapp] = useState(true);
  const [dateFrom, setDateFrom] = useState<string>(sevenDaysAgoStr);
  const [dateTo, setDateTo] = useState<string>(todayStr);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('all');
  const [selectedShiftIds, setSelectedShiftIds] = useState<string[]>([]);

  const branchScopedShifts = useMemo(
    () =>
      selectedBranchId === 'all'
        ? allBranchShifts
        : allBranchShifts.filter((sh) => sh.branchId === selectedBranchId),
    [allBranchShifts, selectedBranchId],
  );

  const toggleShiftFilter = (shiftId: string) => {
    setSelectedShiftIds((prev) =>
      prev.includes(shiftId) ? prev.filter((id) => id !== shiftId) : [...prev, shiftId],
    );
  };

  const filteredOrders = useMemo(() => {
    const fromMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : 0;
    const toMs = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : Number.MAX_SAFE_INTEGER;
    const shiftSet = new Set(selectedShiftIds);
    return allBranchOrders.filter((o) => {
      if (selectedBranchId !== 'all' && o.branchId !== selectedBranchId) return false;
      if (shiftSet.size > 0 && (!o.shiftId || !shiftSet.has(o.shiftId))) return false;
      const t = new Date(o.createdAt).getTime();
      if (!Number.isNaN(t)) {
        if (t < fromMs || t > toMs) return false;
      }
      return true;
    });
  }, [allBranchOrders, dateFrom, dateTo, selectedBranchId, selectedShiftIds]);

  const filteredShifts = useMemo(() => {
    const fromMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : 0;
    const toMs = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : Number.MAX_SAFE_INTEGER;
    const shiftSet = new Set(selectedShiftIds);
    return branchScopedShifts.filter((sh) => {
      if (shiftSet.size > 0 && !shiftSet.has(sh.id)) return false;
      const t = new Date(sh.startedAt).getTime();
      if (!Number.isNaN(t)) {
        if (t < fromMs || t > toMs) return false;
      }
      return true;
    });
  }, [branchScopedShifts, dateFrom, dateTo, selectedShiftIds]);

  const filteredExpenses = useMemo(() => {
    const fromMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : 0;
    const toMs = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : Number.MAX_SAFE_INTEGER;
    const shiftSet = new Set(selectedShiftIds);
    return allBranchDrawerExpenses.filter((ex) => {
      if (selectedBranchId !== 'all' && ex.branchId !== selectedBranchId) return false;
      if (shiftSet.size > 0 && (!ex.shiftId || !shiftSet.has(ex.shiftId))) return false;
      const t = new Date(ex.createdAt).getTime();
      if (!Number.isNaN(t)) {
        if (t < fromMs || t > toMs) return false;
      }
      return true;
    });
  }, [allBranchDrawerExpenses, dateFrom, dateTo, selectedBranchId, selectedShiftIds]);

  const kpis = useMemo(() => {
    const nonCancelled = filteredOrders.filter((o) => o.status !== 'cancelled');
    const grossRevenue = nonCancelled.reduce((acc, o) => acc + o.total, 0);

    let cashSales = 0;
    let visaSales = 0;
    for (const o of nonCancelled) {
      if (o.paymentMethod === 'cash') {
        cashSales += o.cashPaidAmount ?? o.total;
      } else if (o.paymentMethod === 'visa') {
        visaSales += o.visaPaidAmount ?? o.total;
      } else if (o.paymentMethod === 'split') {
        cashSales += o.cashPaidAmount ?? 0;
        visaSales += o.visaPaidAmount ?? 0;
      }
    }

    const expensesTotal = filteredExpenses.reduce((s, e) => s + e.amount, 0);
    const totalOpeningFloat = filteredShifts.reduce((s, sh) => s + sh.openingFloat, 0);
    const netExpectedCash = totalOpeningFloat + cashSales - expensesTotal;

    const completedCount = filteredOrders.filter((o) => o.status === 'completed').length;
    const completionRate =
      filteredOrders.length > 0 ? Math.round((completedCount / filteredOrders.length) * 100) : 100;

    const dineInCount = nonCancelled.filter((o) => o.orderType === 'dine_in').length;
    const pickupCount = nonCancelled.filter((o) => o.orderType === 'pickup').length;
    const deliveryCount = nonCancelled.filter((o) => o.orderType === 'delivery').length;

    const filteredPrintIds = new Set(filteredOrders.map((o) => o.id));
    const relevantPrints = printJobs.filter((p) => filteredPrintIds.has(p.orderId));
    const printedCount = relevantPrints.filter((p) => p.status === 'printed').length;

    return {
      grossRevenue,
      cashSales,
      visaSales,
      expensesTotal,
      netExpectedCash,
      ordersCount: filteredOrders.length,
      completedCount,
      completionRate,
      dineInCount,
      pickupCount,
      deliveryCount,
      sharedCount: whatsappMessages.length,
      printedCount,
      totalPrintJobs: relevantPrints.length,
    };
  }, [filteredExpenses, filteredOrders, filteredShifts, printJobs, whatsappMessages.length]);

  const stationPerformance = useMemo(() => {
    return stations
      .filter((st) => st.screenType !== 'captain')
      .map((st) => {
        const items = filteredOrders
          .flatMap((o) => o.items)
          .filter((i) => i.stationKey === st.stationKey);
        const pending = items.filter(
          (i) => i.prepState === 'pending' || i.prepState === 'preparing',
        ).length;
        const completed = items.filter(
          (i) => i.prepState === 'ready' || i.prepState === 'served',
        ).length;
        return {
          name: isEn ? st.nameEn : st.nameAr,
          pending,
          completed,
        };
      });
  }, [filteredOrders, isEn, stations]);

  const chartData = useMemo(() => {
    const bucket = new Map<string, { day: string; orders: number; revenue: number }>();
    for (const o of filteredOrders) {
      if (o.status === 'cancelled') continue;
      const d = new Date(o.createdAt);
      const key = Number.isNaN(d.getTime()) ? todayStr : toInputDate(d);
      const cur = bucket.get(key) || { day: key.slice(5), orders: 0, revenue: 0 };
      cur.orders += 1;
      cur.revenue += o.total;
      bucket.set(key, cur);
    }
    const sorted = Array.from(bucket.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => ({
        day: v.day,
        orders: v.orders,
        revenue: Math.round(v.revenue),
      }));
    if (sorted.length === 0) {
      return [{ day: (dateTo || todayStr).slice(5), orders: 0, revenue: 0 }];
    }
    return sorted;
  }, [dateTo, filteredOrders, todayStr]);

  const handleResetFilters = () => {
    setDateFrom('');
    setDateTo('');
    setSelectedBranchId('all');
    setSelectedShiftIds([]);
  };

  const handlePrintA4 = () => {
    const dateLabel =
      dateFrom || dateTo
        ? `${dateFrom || 'Start'} -> ${dateTo || 'Now'}`
        : isEn
          ? 'All Recorded Dates'
          : 'كل الفترات المسجلة';
    printStructuredA4Report({
      title: isEn ? 'Performance & Shift Operations Report' : 'تقرير المبيعات والورديات والتشغيل',
      subtitle: `${isEn ? 'Period' : 'الفترة'}: ${dateLabel}`,
      establishmentName: isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr,
      lang,
      metrics: [
        { label: isEn ? 'Cash Sales' : 'مبيعات الكاش', value: `${kpis.cashSales.toFixed(0)} ${activeRestaurant.currency}` },
        { label: isEn ? 'Visa Sales' : 'مبيعات الفيزا', value: `${kpis.visaSales.toFixed(0)} ${activeRestaurant.currency}` },
        { label: isEn ? 'Expenses' : 'مصروفات الدرج', value: `${kpis.expensesTotal.toFixed(0)} ${activeRestaurant.currency}` },
        { label: isEn ? 'Net Drawer' : 'صافي الدرج المتوقع', value: `${kpis.netExpectedCash.toFixed(0)} ${activeRestaurant.currency}` },
      ],
      columns: [
        isEn ? 'Order #' : 'رقم الطلب',
        isEn ? 'Type' : 'النوع',
        isEn ? 'Status' : 'الحالة',
        isEn ? 'Payment' : 'الدفع',
        isEn ? 'Total' : 'الإجمالي',
      ],
      rows: filteredOrders.slice(0, 35).map((o) => [
        `#${o.orderNumber}`,
        o.orderType,
        o.status,
        o.paymentMethod || 'cash',
        `${o.total.toFixed(2)} ${activeRestaurant.currency}`,
      ]),
    });
  };

  const handleExportPdf = () => {
    const dateLabel =
      dateFrom || dateTo
        ? `${dateFrom || 'Start'} -> ${dateTo || 'Now'}`
        : 'All Recorded Dates';
    exportAnalyticsPdfReport({
      restaurant: activeRestaurant,
      orders: filteredOrders,
      messages: whatsappMessages,
      lang,
      includeOrders,
      includeWhatsapp,
      dateLabel,
      shiftSummary: {
        cashSales: kpis.cashSales,
        visaSales: kpis.visaSales,
        expensesTotal: kpis.expensesTotal,
        netExpectedCash: kpis.netExpectedCash,
        shiftsCount: filteredShifts.length,
      },
    });
  };

  const commandHubMetrics = useMemo(() => {
    const nonCancelledAll = allBranchOrders.filter((o) => o.status !== 'cancelled');
    const ordersTotal = nonCancelledAll.reduce((sum, o) => sum + o.total, 0);
    const liveRevenue = Math.max(financialSummary.revenue, ordersTotal);
    const activeOrdersCount = allBranchOrders.filter(
      (o) => o.status !== 'completed' && o.status !== 'cancelled',
    ).length;
    const occupiedTables = (tables || []).filter((t) => t.status === 'occupied').length;
    const avgTicket =
      nonCancelledAll.length > 0 ? Math.round(ordersTotal / nonCancelledAll.length) : 285;
    const cashAndBank = treasuries.reduce((sum, tr) => sum + tr.balance, 0);
    const stockValuation = inventoryItems.reduce(
      (sum, item) => sum + item.currentStock * item.weightedAvgCost,
      0,
    );
    const primeCostPct = Number(
      (financialSummary.foodCostPct + financialSummary.laborCostPct).toFixed(1),
    );
    return {
      liveRevenue,
      activeOrdersCount,
      occupiedTables,
      avgTicket,
      cashAndBank: Math.round(cashAndBank),
      stockValuation: Math.round(stockValuation),
      primeCostPct,
    };
  }, [allBranchOrders, financialSummary, inventoryItems, tables, treasuries]);

  const diagnosticsList = useMemo(
    () =>
      buildSection12Diagnostics({
        revenue: financialSummary.revenue,
        cogs: financialSummary.cogs,
        laborTotal: financialSummary.laborTotal,
        wasteTotal: financialSummary.wasteTotal,
        netProfit: financialSummary.netProfit,
        currency,
      }),
    [currency, financialSummary],
  );

  const activeDiagnostic =
    diagnosticsList.find((d) => d.queryId === selectedDiagId) || diagnosticsList[0];

  const smartRecommendations = useMemo(() => generateSmartRecommendations(), []);

  const triggerTigo = (prompt: string) => {
    if (onOpenTigoWithPrompt) {
      onOpenTigoWithPrompt(prompt);
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('tygos:open-tigo', { detail: { prompt } }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Segmented View Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 no-print">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#E8833A]" />
          <span className="text-xs sm:text-sm font-extrabold text-[#0E1B3D] dark:text-white">
            {isEn ? 'TYGOS Command Hub & Operations Analytics' : 'مركز قيادة TYGOS وتحليلات التشغيل'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all' as const, ar: 'عرض شامل', en: 'Full View' },
            { id: 'command' as const, ar: 'مركز القيادة والتشخيص', en: 'Command Hub' },
            { id: 'reports' as const, ar: 'الرسوم والورديات وPDF', en: 'Shifts & PDF' },
          ].map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setHubSectionView(mode.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                hubSectionView === mode.id
                  ? 'bg-[#0E2356] text-white dark:bg-[#E8833A] dark:text-slate-950'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-[#E6D9C3] dark:border-slate-700 hover:bg-[#F3EBDD]'
              }`}
            >
              {isEn ? mode.en : mode.ar}
            </button>
          ))}
        </div>
      </div>

      {/* SECTION A: TYGOS COMMAND HUB */}
      {(hubSectionView === 'all' || hubSectionView === 'command') && (
        <div className="space-y-6 no-print">
          {/* 6 Live ERP KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <span>{isEn ? 'Consolidated Revenue' : 'إجمالي الإيرادات'}</span>
                <DollarSign className="w-4 h-4 text-[#E8833A]" />
              </div>
              <div className="mt-2 text-lg font-extrabold text-[#0E2356] dark:text-white tabular-nums font-mono">
                {commandHubMetrics.liveRevenue.toLocaleString()} {currency}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                {isEn ? 'Soufra + Salaty POS' : 'سفرة QR + صالتي POS'}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <span>{isEn ? 'Active Orders / Tables' : 'الطلبات والطاولات النشطة'}</span>
                <Activity className="w-4 h-4 text-[#14285A] dark:text-[#FDBA74]" />
              </div>
              <div className="mt-2 text-lg font-extrabold text-[#0E2356] dark:text-white tabular-nums font-mono">
                {commandHubMetrics.activeOrdersCount} / {commandHubMetrics.occupiedTables}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isEn ? 'Open checks & floor seats' : 'شيكات مفتوحة / طاولات مشغولة'}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <span>{isEn ? 'Average Ticket' : 'متوسط قيمة الشيك'}</span>
                <CreditCard className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-lg font-extrabold text-[#0E2356] dark:text-white tabular-nums font-mono">
                {commandHubMetrics.avgTicket.toLocaleString()} {currency}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                {isEn ? 'Live guest check mean' : 'متوسط الفاتورة الحالية'}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <span>{isEn ? 'Cash & Bank Balances' : 'أرصدة الخزائن والبنوك'}</span>
                <Landmark className="w-4 h-4 text-[#0E2356] dark:text-[#E8833A]" />
              </div>
              <div className="mt-2 text-lg font-extrabold text-[#0E2356] dark:text-white tabular-nums font-mono">
                {commandHubMetrics.cashAndBank.toLocaleString()} {currency}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {treasuries.length} {isEn ? 'active treasuries' : 'خزائن وحسابات بنكية'}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <span>{isEn ? 'Stock Valuation' : 'تقييم المخزون الحالي'}</span>
                <Package className="w-4 h-4 text-[#E8833A]" />
              </div>
              <div className="mt-2 text-lg font-extrabold text-[#0E2356] dark:text-white tabular-nums font-mono">
                {commandHubMetrics.stockValuation.toLocaleString()} {currency}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                {financialSummary.lowStockCount} {isEn ? 'low stock alerts' : 'تنبيهات حد الطلب'}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <span>{isEn ? 'Prime Cost %' : 'نسبة التكلفة الأولية'}</span>
                <TrendingUp className="w-4 h-4 text-rose-500" />
              </div>
              <div className="mt-2 text-lg font-extrabold text-[#0E2356] dark:text-white tabular-nums font-mono">
                {commandHubMetrics.primeCostPct}%
              </div>
              <div className="mt-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Food {financialSummary.foodCostPct}% · Labor {financialSummary.laborCostPct}%
              </div>
            </div>
          </div>

          {/* 4 Organized Department Quick-Launch Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* Dept 1: Sales & Guest Service */}
            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#0E2356] dark:text-white inline-flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-[#E8833A]" />
                  <span>{isEn ? 'Sales & Guest Service' : 'المبيعات وخدمة الضيوف'}</span>
                </span>
              </div>
              <div className="space-y-1.5">
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('cashier_pos')}
                    className="w-full px-3 py-2 rounded-xl bg-[#0E2356] text-white text-xs font-bold flex items-center justify-between hover:opacity-95 transition-opacity"
                  >
                    <span>{isEn ? 'Cashier POS & Splits' : 'شاشة الكاشير صالتي POS'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#E8833A]" />
                  </button>
                )}
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('captain_floor')}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 text-xs font-bold text-[#0E1B3D] dark:text-slate-200 flex items-center justify-between hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
                  >
                    <span>{isEn ? 'Floor Plan & Captain' : 'خريطة الطاولات والكابتن'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
                {onOpenMenuPreview && (
                  <button
                    type="button"
                    onClick={onOpenMenuPreview}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 text-xs font-bold text-[#0E1B3D] dark:text-slate-200 flex items-center justify-between hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5 text-[#E8833A]" />
                      <span>{isEn ? 'Live Guest QR Menu' : 'منيو سفرة QR التفاعلي'}</span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Dept 2: Kitchen, Recipes & Pricing */}
            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#0E2356] dark:text-white inline-flex items-center gap-1.5">
                  <ChefHat className="w-4 h-4 text-[#E8833A]" />
                  <span>{isEn ? 'Kitchen, Recipes & Pricing' : 'المطبخ والوصفات والتسعير'}</span>
                </span>
              </div>
              <div className="space-y-1.5">
                {onOpenKds && (
                  <button
                    type="button"
                    onClick={onOpenKds}
                    className="w-full px-3 py-2 rounded-xl bg-[#E8833A] text-slate-950 text-xs font-extrabold flex items-center justify-between hover:opacity-95"
                  >
                    <span>{isEn ? 'Live Kitchen KDS Screens' : 'شاشات المطبخ الحية KDS'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('menu')}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 text-xs font-bold text-[#0E1B3D] dark:text-slate-200 flex items-center justify-between hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
                  >
                    <span>{isEn ? 'Menu & Modifiers Editor' : 'إدارة المنيو والإضافات'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
                {onOpenCostSimulator && (
                  <button
                    type="button"
                    onClick={onOpenCostSimulator}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 text-xs font-bold text-[#0E1B3D] dark:text-slate-200 flex items-center justify-between hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-[#E8833A]" />
                      <span>{isEn ? 'What-If Price Simulator' : 'محاكي الأسعار والأرباح'}</span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Dept 3: Inventory, Purchasing & Multi-Branch */}
            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#0E2356] dark:text-white inline-flex items-center gap-1.5">
                  <Calculator className="w-4 h-4 text-[#E8833A]" />
                  <span>{isEn ? 'Inventory & Costing' : 'المخازن والمشتريات والتكاليف'}</span>
                </span>
              </div>
              <div className="space-y-1.5">
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('taklefy_cost')}
                    className="w-full px-3 py-2 rounded-xl bg-[#0E2356] text-white text-xs font-bold flex items-center justify-between hover:opacity-95"
                  >
                    <span>{isEn ? 'Taklefy BOM & Stock' : 'تكاليفي (الريسيبي والمخزون)'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#E8833A]" />
                  </button>
                )}
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('kayan_erp')}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 text-xs font-bold text-[#0E1B3D] dark:text-slate-200 flex items-center justify-between hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#E8833A]" />
                      <span>{isEn ? 'Kayan Multi-Branch ERP' : 'كيان للربط بين الفروع'}</span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('team_chat')}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 text-xs font-bold text-[#0E1B3D] dark:text-slate-200 flex items-center justify-between hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{isEn ? 'Team Internal Chat' : 'محادثات الفريق الداخلية'}</span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Dept 4: Finance, HR, CRM & Audit */}
            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#0E2356] dark:text-white inline-flex items-center gap-1.5">
                  <Landmark className="w-4 h-4 text-[#E8833A]" />
                  <span>{isEn ? 'Finance, HR & Audit' : 'المالية والضرائب والموظفين'}</span>
                </span>
              </div>
              <div className="space-y-1.5">
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('hesabaty_finance')}
                    className="w-full px-3 py-2 rounded-xl bg-[#0E2356] text-white text-xs font-bold flex items-center justify-between hover:opacity-95"
                  >
                    <span>{isEn ? 'Hesabaty Journals & VAT' : 'حساباتي (القيود و14% ضريبة)'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#E8833A]" />
                  </button>
                )}
                {onNavigateTab && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onNavigateTab('fareeqy_hr')}
                      className="px-2.5 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 text-[11px] font-bold text-[#0E1B3D] dark:text-slate-200 flex items-center justify-center gap-1 hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-[#E8833A]" />
                      <span>{isEn ? 'Fareeqy HR' : 'فريقي HR'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('amelai_crm')}
                      className="px-2.5 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 text-[11px] font-bold text-[#0E1B3D] dark:text-slate-200 flex items-center justify-center gap-1 hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
                    >
                      <Users className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{isEn ? 'Amelai CRM' : 'عملائي'}</span>
                    </button>
                  </div>
                )}
                {onOpenAuditLog && (
                  <button
                    type="button"
                    onClick={onOpenAuditLog}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 text-xs font-bold text-[#0E1B3D] dark:text-slate-200 flex items-center justify-between hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#E8833A]" />
                      <span>{isEn ? 'Audit & Security Log' : 'سجل الرقابة والأمان'}</span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Interactive 9 Business Profit Diagnostic Questions + 3 Smart Recommendations */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-[#0E2356] dark:text-white">
                    {isEn ? '9 Interactive Profit & Margin Diagnostics' : '9 أسئلة تشخيصية للربحية والتكاليف'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isEn
                      ? 'Click any diagnostic question to inspect root causes & jump straight to the fix.'
                      : 'اختر أي سؤال لتحليل سبب انخفاض الهامش أو ارتفاع التكلفة مع الانتقال الفوري للحل.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    triggerTigo(
                      isEn ? activeDiagnostic.questionEn : activeDiagnostic.questionAr,
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-[#0E2356] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90"
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Ask Tigo Advisor' : 'استشارة تيجو BI'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {diagnosticsList.map((diag) => {
                  const active = diag.queryId === activeDiagnostic.queryId;
                  return (
                    <button
                      key={diag.queryId}
                      type="button"
                      onClick={() => setSelectedDiagId(diag.queryId)}
                      className={`p-2.5 rounded-xl border text-start text-[11px] font-bold transition-colors ${
                        active
                          ? 'border-[#E8833A] bg-[#0E2356] text-white dark:bg-[#E8833A] dark:text-slate-950'
                          : 'border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF] dark:bg-slate-800/60 text-[#0E1B3D] dark:text-slate-200 hover:bg-[#F3EBDD]'
                      }`}
                    >
                      {isEn ? diag.questionEn : diag.questionAr}
                    </button>
                  );
                })}
              </div>

              {activeDiagnostic && (
                <div className="p-4 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#FAF6EE] dark:bg-slate-950/60 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-[#0E2356] dark:text-white">
                      {isEn ? activeDiagnostic.questionEn : activeDiagnostic.questionAr}
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#0E2356] text-[#FDBA74] text-xs font-mono font-extrabold tabular-nums">
                      {isEn
                        ? activeDiagnostic.headlineMetricLabelEn
                        : activeDiagnostic.headlineMetricLabelAr}
                      : {activeDiagnostic.headlineMetricValue}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isEn ? activeDiagnostic.summaryEn : activeDiagnostic.summaryAr}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {activeDiagnostic.drivers.map((drv, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E6D9C3] dark:border-slate-800 text-[11px]"
                      >
                        <div className="font-bold text-[#0E1B3D] dark:text-slate-200">
                          {isEn ? drv.labelEn : drv.labelAr}
                        </div>
                        <div
                          className={`mt-1 font-mono font-extrabold tabular-nums ${
                            drv.direction === 'positive'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {drv.impactAmount >= 0 ? '+' : ''}
                          {drv.impactAmount.toLocaleString()} {currency} ({drv.sharePercent}%)
                        </div>
                      </div>
                    ))}
                  </div>
                  {onNavigateTab && activeDiagnostic.targetTab && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => onNavigateTab(activeDiagnostic.targetTab)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#E8833A] text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 hover:opacity-90"
                      >
                        <span>
                          {isEn ? activeDiagnostic.actionLabelEn : activeDiagnostic.actionLabelAr}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 3 Actionable Smart Business Recommendations */}
            <div className="xl:col-span-5 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#0E2356] dark:text-white">
                  {isEn ? 'Top Profit Action Recommendations' : 'أهم توصيات تحسين الربحية'}
                </h3>
                <span className="text-[11px] font-bold text-[#E8833A]">
                  {smartRecommendations.length} {isEn ? 'Insights' : 'توصيات'}
                </span>
              </div>

              <div className="space-y-3">
                {smartRecommendations.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-3.5 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-950/60 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-extrabold text-[#0E2356] dark:text-white leading-snug">
                        {isEn ? rec.titleEn : rec.titleAr}
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono font-bold whitespace-nowrap shrink-0 tabular-nums">
                        +{rec.estimatedSavingsMonthly.toLocaleString()} {currency}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {isEn ? rec.evidenceEn : rec.evidenceAr}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E6D9C3]/60 dark:border-slate-800">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {isEn ? rec.actionEn : rec.actionAr}
                      </span>
                      {onNavigateTab && (
                        <button
                          type="button"
                          onClick={() => onNavigateTab(rec.targetTab)}
                          className="px-2.5 py-1 rounded-lg bg-[#0E2356] text-white text-[11px] font-bold shrink-0 hover:opacity-90"
                        >
                          {isEn ? 'Execute' : 'تنفيذ'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION B: EXISTING OPERATIONS, SHIFTS & PDF ANALYTICS */}
      {(hubSectionView === 'all' || hubSectionView === 'reports') && (
        <div className="space-y-6">
          {/* Header + Calendar Date Range & Shift Filter */}
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {isEn
                  ? 'Operations, Shift & Sales Analytics'
                  : 'التحليلات وتقارير الأداء والورديات بالتاريخ'}
              </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Filter revenue, Cash vs Visa payments, drawer expenses, and kitchen stations by exact date range & shift.'
              : 'فلترة دقيقة للمبيعات والكاش والفيزا ومصروفات الدرج وحركة الأقسام حسب التاريخ والوردية.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
            <Calendar className="w-3.5 h-3.5 text-amber-500 ms-1" />
            <span className="text-slate-500">{isEn ? 'From:' : 'من:'}</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
            />
            <span className="text-slate-500">{isEn ? 'To:' : 'إلى:'}</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
            />
            {branches.length > 0 && (
              <select
                value={selectedBranchId}
                onChange={(e) => {
                  setSelectedBranchId(e.target.value);
                  setSelectedShiftIds([]);
                }}
                aria-label={isEn ? 'Filter by Branch' : 'تصفية حسب الفرع'}
                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
              >
                <option value="all">{isEn ? 'All Branches' : 'كل الفروع'}</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {isEn ? b.nameEn : b.nameAr}
                  </option>
                ))}
              </select>
            )}
            {(dateFrom || dateTo || selectedBranchId !== 'all' || selectedShiftIds.length > 0) && (
              <button
                type="button"
                onClick={handleResetFilters}
                title={isEn ? 'Reset filters' : 'إعادة ضبط الفلاتر'}
                className="p-1.5 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 flex items-center gap-2 whitespace-nowrap"
          >
            <FileDown className="w-4 h-4" />
            <span>{isEn ? 'Export PDF' : 'تصدير PDF'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrintA4}
            className="px-3.5 py-2 text-xs font-extrabold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>{isEn ? 'Print A4' : 'طباعة A4'}</span>
          </button>
        </div>
      </div>

      {/* Multi-Select Shifts Filter Bar */}
      {branchScopedShifts.length > 0 && (
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center gap-2 text-xs no-print">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            {isEn ? 'Select Shifts (1 or more):' : 'تحديد الورديات (وردية أو أكثر):'}
          </span>
          <button
            type="button"
            onClick={() => setSelectedShiftIds([])}
            className={`px-2.5 py-1 rounded-lg border font-semibold transition-colors ${
              selectedShiftIds.length === 0
                ? 'border-amber-500 bg-amber-500 text-slate-950'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {isEn ? 'All Shifts' : 'كل الورديات'} ({branchScopedShifts.length})
          </button>
          {branchScopedShifts.map((sh) => {
            const checked = selectedShiftIds.includes(sh.id);
            return (
              <label
                key={sh.id}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer transition-colors ${
                  checked
                    ? 'border-amber-500 bg-amber-500/15 text-slate-900 dark:text-white font-semibold'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleShiftFilter(sh.id)}
                  className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                />
                <span>
                  {sh.slotName} · {sh.cashierName}
                </span>
              </label>
            );
          })}
        </div>
      )}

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
          <span>{isEn ? 'Filtered Orders & Department Routing' : 'الطلبات المفلترة وتوزيع الأقسام'}</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={includeWhatsapp}
            onChange={(e) => setIncludeWhatsapp(e.target.checked)}
            className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
          />
          <span>{isEn ? 'WhatsApp Phone Shares Log' : 'سجل مشاركات وإيصالات واتساب'}</span>
        </label>
      </div>

      {/* 4-Column KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isEn ? 'Filtered Net Sales' : 'صافي المبيعات للفترة'}
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums font-mono">
            {kpis.grossRevenue.toLocaleString()} {activeRestaurant.currency}
          </div>
          <div className="mt-1 text-xs text-emerald-600 dark:text-emerald-400 tabular-nums">
            {kpis.ordersCount} {isEn ? 'orders' : 'طلبات'} ({kpis.dineInCount} {isEn ? 'Dine' : 'صالة'} ·{' '}
            {kpis.pickupCount} {isEn ? 'Pickup' : 'استلام'} · {kpis.deliveryCount}{' '}
            {isEn ? 'Deliv' : 'دليفري'})
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isEn ? 'Cash vs Visa / Card Split' : 'توزيع التحصيل (كاش مقابل فيزا)'}
          </div>
          <div className="mt-2 text-lg font-bold text-slate-900 dark:text-white tabular-nums font-mono">
            {kpis.cashSales.toLocaleString()} {isEn ? 'Cash' : 'كاش'} ·{' '}
            {kpis.visaSales.toLocaleString()} {isEn ? 'Visa' : 'فيزا'}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {kpis.completionRate}% {isEn ? 'orders settled' : 'نسبة إغلاق الشيكات'} ({kpis.completedCount})
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isEn ? 'Drawer Expenses & Net Cash' : 'مصروفات الدرج وصافي النقدية'}
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums font-mono">
            {kpis.netExpectedCash.toLocaleString()} {activeRestaurant.currency}
          </div>
          <div className="mt-1 text-xs text-rose-600 dark:text-rose-400 tabular-nums">
            -{kpis.expensesTotal.toLocaleString()} {activeRestaurant.currency}{' '}
            {isEn ? `(${filteredExpenses.length} expenses)` : `(${filteredExpenses.length} مصروفات)`}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isEn ? 'Thermal Prints & WhatsApp' : 'الطباعة الحرارية وواتساب'}
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums font-mono">
            {kpis.printedCount} / {kpis.totalPrintJobs}
          </div>
          <div className="mt-1 text-xs text-emerald-600 dark:text-emerald-400 tabular-nums">
            {kpis.sharedCount} {isEn ? 'free wa.me shares' : 'مشاركة مجانية عبر واتساب'}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {isEn ? 'Daily Orders & Revenue Trend' : 'مؤشر الطلبات والإيرادات حسب التاريخ'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEn
                ? 'Live revenue and order volume for the selected date range'
                : 'الإيرادات وعدد الطلبات للفترة والوردية المحددة'}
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
                  dataKey="orders"
                  name={isEn ? 'Orders' : 'الطلبات'}
                  stroke="#D4AF37"
                  fill="#D4AF37"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name={isEn ? `Revenue (${activeRestaurant.currency})` : `المبيعات (${activeRestaurant.currency})`}
                  stroke="#10B981"
                  fill="#10B981"
                  fillOpacity={0.18}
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
                ? 'Live item routing across active preparation stations'
                : 'الأطباق قيد التحضير والجاهزة في كل قسم للفترة المحددة'}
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

      {/* Shift & Drawer Reconciliation Ledger Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {isEn ? 'Shift & Cash Drawer Audit Ledger' : 'سجل جرد الورديات وصندوق النقدية'}
          </h3>
          <span className="text-xs text-slate-500 tabular-nums">
            {filteredShifts.length} {isEn ? 'shifts' : 'ورديات'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Shift / Cashier' : 'الوردية / الكاشير'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Opening Float' : 'بداية الدرج'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Cash Sales' : 'مبيعات كاش'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Visa Sales' : 'مبيعات فيزا'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Expenses' : 'مصروفات'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Expected Cash' : 'المتوقع'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Actual / Var' : 'الفعلي / الفرق'}</th>
                <th className="px-4 py-3 text-end font-medium">{isEn ? 'Status' : 'الحالة'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredShifts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                    {isEn ? 'No shifts recorded in this date range.' : 'لا توجد ورديات مسجلة في هذا النطاق الزمني.'}
                  </td>
                </tr>
              ) : (
                filteredShifts.map((sh) => (
                  <tr key={sh.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{sh.slotName}</div>
                      <div className="text-[11px] text-slate-500">{sh.cashierName}</div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">{sh.openingFloat.toFixed(2)}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {sh.cashSales.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-blue-600 dark:text-blue-400">
                      {sh.visaSales.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-rose-600 dark:text-rose-400">
                      -{sh.expensesTotal.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold tabular-nums">{sh.expectedCash.toFixed(2)}</td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      {sh.actualCash !== undefined
                        ? `${sh.actualCash.toFixed(2)} (${sh.variance !== undefined && sh.variance >= 0 ? '+' : ''}${sh.variance?.toFixed(2) || 0})`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-end font-semibold">
                      <span
                        className={
                          sh.status === 'open'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500'
                        }
                      >
                        {sh.status === 'open' ? (isEn ? 'Open' : 'مفتوحة') : isEn ? 'Closed' : 'مغلقة'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
        </div>
      )}
    </div>
  );
}
