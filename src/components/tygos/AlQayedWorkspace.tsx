import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bot,
  BrainCircuit,
  FileDown,
  Lightbulb,
  Printer,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import { exportStructuredPdfReport, printStructuredA4Report } from '../../lib/pdfReportExporter';
import {
  buildSection12Diagnostics,
  generateSmartRecommendations,
} from '../../services/tygosEngines';

interface AlQayedWorkspaceProps {
  onNavigateTab?: (tabId: string) => void;
  onOpenTigoWithPrompt?: (prompt: string) => void;
}

export function AlQayedWorkspace({ onNavigateTab, onOpenTigoWithPrompt }: AlQayedWorkspaceProps) {
  const { lang, activeRestaurant } = useApp();
  const { financialSummary } = useTygos();

  const isEn = lang === 'en';
  const currency = activeRestaurant.currency || (isEn ? 'EGP' : 'ج.م');

  const diagnostics = useMemo(
    () =>
      buildSection12Diagnostics({
        revenue: financialSummary.revenue,
        cogs: financialSummary.cogs,
        laborTotal: financialSummary.laborTotal,
        wasteTotal: financialSummary.wasteTotal,
        netProfit: financialSummary.netProfit,
        currency,
      }),
    [financialSummary, currency],
  );

  const [selectedDiagId, setSelectedDiagId] = useState(diagnostics[0]?.queryId || 'why_profit_decreased');
  const activeDiagnostic =
    diagnostics.find((d) => d.queryId === selectedDiagId) || diagnostics[0];

  const recommendations = useMemo(() => generateSmartRecommendations(), []);

  const grossMarginPct =
    financialSummary.revenue > 0
      ? ((financialSummary.grossProfit / financialSummary.revenue) * 100).toFixed(1)
      : '0.0';
  const netMarginPct =
    financialSummary.revenue > 0
      ? ((financialSummary.netProfit / financialSummary.revenue) * 100).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-6 overflow-x-clip">
      {/* Executive Owner Header */}
      <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#0E1B3D] text-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-extrabold text-[#00BFFF]">
              {isEn ? 'Al Qayed · Executive P&L & Decision BI' : 'القائد · خلاصة الأرباح وقرارات الإدارة'}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold mt-1">
              {isEn
                ? 'Executive P&L Cockpit, 9 Profit Diagnostics & Tigo Advisor'
                : 'كسبانين كام وإيه سبب أي خسارة؟ (9 إجابات سريعة للمالك)'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start lg:self-auto no-print">
            <button
              type="button"
              onClick={() =>
                exportStructuredPdfReport({
                  title: isEn ? 'Al Qayed Executive Profit & Margin Report' : 'تقرير القائد التنفيذي للأرباح والهوامش',
                  subtitle: activeDiagnostic ? (isEn ? activeDiagnostic.questionEn : activeDiagnostic.questionAr) : '',
                  establishmentName: isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr,
                  lang,
                  metrics: [
                    { label: isEn ? 'Revenue' : 'المبيعات', value: `${Math.round(financialSummary.revenue)} ${currency}` },
                    { label: isEn ? 'Food Cost %' : 'تكلفة الأكل', value: `${financialSummary.foodCostPct}%` },
                    { label: isEn ? 'Labor %' : 'نسبة العمالة', value: `${financialSummary.laborCostPct}%` },
                    { label: isEn ? 'Net Profit' : 'صافي الربح', value: `${Math.round(financialSummary.netProfit)} ${currency}` },
                  ],
                  columns: [isEn ? 'Driver' : 'البند المؤثر', isEn ? 'Share %' : 'النسبة', isEn ? 'Impact' : 'الأثر المالي'],
                  rows: (activeDiagnostic?.drivers || []).map((d) => [
                    isEn ? d.labelEn : d.labelAr,
                    `${d.sharePercent}%`,
                    `${d.impactAmount} ${currency}`,
                  ]),
                  filenamePrefix: 'tygos-alqayed-a4',
                })
              }
              className="px-3 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-extrabold hover:bg-white/20 inline-flex items-center gap-1.5"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{isEn ? 'Export PDF' : 'تصدير PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                printStructuredA4Report({
                  title: isEn ? 'Al Qayed Executive Profit & Margin Report' : 'تقرير القائد التنفيذي للأرباح والهوامش',
                  subtitle: activeDiagnostic ? (isEn ? activeDiagnostic.questionEn : activeDiagnostic.questionAr) : '',
                  establishmentName: isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr,
                  lang,
                  metrics: [
                    { label: isEn ? 'Revenue' : 'المبيعات', value: `${Math.round(financialSummary.revenue)} ${currency}` },
                    { label: isEn ? 'Food Cost %' : 'تكلفة الأكل', value: `${financialSummary.foodCostPct}%` },
                    { label: isEn ? 'Labor %' : 'نسبة العمالة', value: `${financialSummary.laborCostPct}%` },
                    { label: isEn ? 'Net Profit' : 'صافي الربح', value: `${Math.round(financialSummary.netProfit)} ${currency}` },
                  ],
                  columns: [isEn ? 'Driver' : 'البند المؤثر', isEn ? 'Share %' : 'النسبة', isEn ? 'Impact' : 'الأثر المالي'],
                  rows: (activeDiagnostic?.drivers || []).map((d) => [
                    isEn ? d.labelEn : d.labelAr,
                    `${d.sharePercent}%`,
                    `${d.impactAmount} ${currency}`,
                  ]),
                })
              }
              className="px-3 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-extrabold hover:bg-white/20 inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isEn ? 'Print A4' : 'طباعة A4'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenTigoWithPrompt?.(
                  isEn ? 'Why did net profit drop and how can we recover margin?' : 'لماذا قلّ صافي الربح وما أفضل خطوة لتعظيم العائد؟',
                )
              }
              className="px-4 py-2.5 rounded-xl bg-[#00BFFF] text-slate-950 text-xs font-extrabold hover:opacity-90 inline-flex items-center gap-2"
            >
              <Bot className="w-4 h-4" />
              <span>{isEn ? 'Ask Tigo AI' : 'اسأل تيجو الآن'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-5">
          {[
            {
              ar: 'إجمالي المبيعات',
              en: 'Total Revenue',
              val: `${Math.round(financialSummary.revenue).toLocaleString()} ${currency}`,
            },
            {
              ar: 'هامش مجمل الربح',
              en: 'Gross Margin',
              val: `${grossMarginPct}%`,
            },
            {
              ar: 'نسبة الخامات Food Cost',
              en: 'Food Cost %',
              val: `${financialSummary.foodCostPct}%`,
            },
            {
              ar: 'نسبة العمالة Labor %',
              en: 'Labor Cost %',
              val: `${financialSummary.laborCostPct}%`,
            },
            {
              ar: 'صافي الربح الفعلي',
              en: 'Net Profit',
              val: `${Math.round(financialSummary.netProfit).toLocaleString()} ${currency}`,
            },
            {
              ar: 'هامش الربح الصافي',
              en: 'Net Margin %',
              val: `${netMarginPct}%`,
            },
          ].map((k, idx) => (
            <div key={idx} className="rounded-xl bg-white/10 border border-white/15 p-3">
              <div className="text-[11px] font-bold text-[#FDBA74]">{isEn ? k.en : k.ar}</div>
              <div className="text-sm sm:text-base font-extrabold tabular-nums mt-1">{k.val}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 12: Interactive 9-Scenario Profit Diagnostics */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0E1B3D] dark:text-white px-1 pb-1">
            <BrainCircuit className="w-4 h-4 text-[#00BFFF]" />
            <span>{isEn ? 'Select Executive Diagnostic Query (9 Scenarios)' : 'أسئلة الذكاء التشخيصي التسعة للإدارة العليا'}</span>
          </div>
          <div className="space-y-1.5">
            {diagnostics.map((d) => {
              const active = d.queryId === activeDiagnostic.queryId;
              return (
                <button
                  key={d.queryId}
                  type="button"
                  onClick={() => setSelectedDiagId(d.queryId)}
                  className={`w-full text-start px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950'
                      : 'bg-[#FAF6EE] dark:bg-slate-800 text-[#0E1B3D] dark:text-slate-200 hover:bg-[#F3EBDD]'
                  }`}
                >
                  {isEn ? d.questionEn : d.questionAr}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Diagnostic Answer Card */}
        {activeDiagnostic && (
          <div className="xl:col-span-7 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-[220px]">
                  <div className="text-[11px] font-extrabold uppercase text-[#00BFFF]">
                    {isEn ? 'Live Numerical Diagnosis' : 'التحليل الرقمي المباشر'}
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn ? activeDiagnostic.questionEn : activeDiagnostic.questionAr}
                  </h3>
                </div>
                <div className="rounded-xl bg-[#FAF6EE] dark:bg-slate-800 border border-[#E6D9C3] dark:border-slate-700 px-4 py-2.5 text-end">
                  <div className="text-[10px] font-bold text-slate-500">
                    {isEn ? activeDiagnostic.headlineMetricLabelEn : activeDiagnostic.headlineMetricLabelAr}
                  </div>
                  <div className="text-lg font-extrabold text-[#0E1B3D] dark:text-[#FDBA74] tabular-nums">
                    {activeDiagnostic.headlineMetricValue}
                  </div>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-[#FAF6EE] dark:bg-slate-800/70 rounded-xl p-4 border border-[#E6D9C3] dark:border-slate-700">
                {isEn ? activeDiagnostic.summaryEn : activeDiagnostic.summaryAr}
              </p>

              <div className="space-y-2.5">
                <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn ? 'Monetary Drivers Breakdown' : 'المسببات المالية بالأرقام والنسب'}
                </div>
                {activeDiagnostic.drivers.map((drv, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0E1B3D] dark:text-white inline-flex items-center gap-1.5">
                        {drv.direction === 'positive' ? (
                          <TrendingUp className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <TrendingDown className="w-4 h-4 text-rose-600" />
                        )}
                        {isEn ? drv.labelEn : drv.labelAr}
                      </span>
                      <span
                        className={`tabular-nums font-extrabold ${
                          drv.direction === 'positive' ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {drv.impactAmount >= 0 ? '+' : ''}
                        {drv.impactAmount.toLocaleString()} {currency} ({drv.sharePercent}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          drv.direction === 'positive' ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.min(100, drv.sharePercent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onNavigateTab?.(activeDiagnostic.targetTab)}
                className="px-4 py-2.5 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold hover:opacity-90 inline-flex items-center gap-1.5"
              >
                <span>{isEn ? activeDiagnostic.actionLabelEn : activeDiagnostic.actionLabelAr}</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenTigoWithPrompt?.(isEn ? activeDiagnostic.questionEn : activeDiagnostic.questionAr)
                }
                className="px-3.5 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 text-xs font-extrabold text-[#0E1B3D] dark:text-white hover:bg-[#FAF6EE] dark:hover:bg-slate-800"
              >
                {isEn ? 'Ask Tigo Follow-up' : 'ناقش التفاصيل مع تيجو'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Prioritized Actionable Recommendations */}
      <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
          <Lightbulb className="w-4 h-4 text-[#E8833A]" />
          <span>{isEn ? 'Actionable Executive Recommendations' : 'التوصيات الإدارية الفورية والأثر الشهري المتوقع'}</span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {recommendations.map((rec) => (
            <div
              key={rec.id}
              className="rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-800/60 p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-extrabold">
                  <span className="uppercase text-[#E8833A]">{rec.unitId}</span>
                  <span className="text-emerald-600 tabular-nums">
                    +{rec.estimatedSavingsMonthly.toLocaleString()} {currency}/{isEn ? 'mo' : 'شهر'}
                  </span>
                </div>
                <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn ? rec.titleEn : rec.titleAr}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isEn ? rec.evidenceEn : rec.evidenceAr}
                </p>
                <p className="text-[11px] font-bold text-[#0E1B3D] dark:text-[#FDBA74]">
                  {isEn ? rec.actionEn : rec.actionAr}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab?.(rec.targetTab)}
                className="w-full py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#E6D9C3] dark:border-slate-700 text-xs font-extrabold text-[#0E1B3D] dark:text-white hover:bg-slate-50"
              >
                {isEn ? 'Execute in Module →' : 'تنفيذ الإجراء في الوحدة ←'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
