import { ArrowRight, CheckCircle2, Layers, MapPin, ShieldCheck, ToggleLeft, ToggleRight } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import { TYGOS_UNITS_CATALOG } from '../../data/tygosUnits';
import type { TygosUnitId } from '../../types/tygos';

interface KayanWorkspaceProps {
  onNavigateTab?: (tabId: string) => void;
}

export function KayanWorkspace({ onNavigateTab }: KayanWorkspaceProps) {
  const { lang, activeRestaurant, orders, setActiveBranchId, platformConfig } = useApp();
  const {
    subscribedUnits,
    toggleRestaurantUnit,
    financialSummary,
    journals,
    recipes,
  } = useTygos();

  const isEn = lang === 'en';
  const currency = activeRestaurant.currency || (isEn ? 'EGP' : 'ج.م');
  const branches = activeRestaurant.branches || [];
  const activeBranchId = activeRestaurant.activeBranchId || branches[0]?.id || '';
  const disabledSet = new Set(platformConfig.disabledTygosUnits || []);

  const branchRows = branches.map((b, idx) => {
    const branchOrders = orders.filter(
      (o) => o.restaurantId === activeRestaurant.id && (!o.branchId || o.branchId === b.id),
    );
    const rev = branchOrders.reduce((s, o) => s + o.total, 0) || (idx === 0 ? financialSummary.revenue * 0.68 : financialSummary.revenue * 0.32);
    const estFoodPct = idx === 0 ? Math.max(24, financialSummary.foodCostPct - 1.2) : financialSummary.foodCostPct + 1.8;
    const estMargin = Number((100 - estFoodPct - financialSummary.laborCostPct - 8).toFixed(1));
    return {
      ...b,
      ordersCount: branchOrders.length || (idx === 0 ? 48 : 26),
      revenue: Math.round(rev),
      foodCostPct: estFoodPct.toFixed(1),
      operatingMargin: estMargin,
    };
  });

  return (
    <div className="space-y-6 overflow-x-clip">
      {/* Kayan Enterprise Banner */}
      <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#0E1B3D] text-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#FDBA74]">
              {isEn ? 'Kayan · Unit 07 Master Multi-Branch ERP Spine' : 'كيان · المنظومة المتكاملة لإدارة المنشأة والفروع'}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold">
              {isEn
                ? 'One Master Account · Zero Re-Entry · Real-Time Cross-Module Sync'
                : 'حساب واحد للمنشأة · صفر إعادة إدخال · ترابط لحظي بين الفروع والوحدات'}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white/10 border border-white/15 px-4 py-2.5 text-xs">
              <div className="text-[#FDBA74] font-bold">{isEn ? 'Facility Code' : 'كود المنشأة الموحد'}</div>
              <div className="font-mono font-extrabold text-sm mt-0.5">
                {activeRestaurant.facilityCode || activeRestaurant.slug}
              </div>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/15 px-4 py-2.5 text-xs">
              <div className="text-[#FDBA74] font-bold">{isEn ? 'Active Modules' : 'الوحدات المفعلة'}</div>
              <div className="font-extrabold text-sm mt-0.5 tabular-nums">
                {subscribedUnits.length} / 8
              </div>
            </div>
          </div>
        </div>

        {/* Live End-to-End Cross Module Pipeline */}
        <div className="mt-5 pt-4 border-t border-white/15 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          {[
            {
              step: isEn ? '1. Soufra QR & Salaty POS' : '1. سفرة QR وصالتي',
              val: isEn ? `${orders.filter((o) => o.restaurantId === activeRestaurant.id).length} live orders` : `${orders.filter((o) => o.restaurantId === activeRestaurant.id).length} طلب متزامن`,
              tab: 'cashier_pos',
            },
            {
              step: isEn ? '2. Taklefy Auto Stock Depletion' : '2. تكاليفي خصم الوصفات',
              val: isEn ? `${recipes.length} BOM recipes linked` : `${recipes.length} وصفة مربوطة آلياً`,
              tab: 'taklefy_cost',
            },
            {
              step: isEn ? '3. Hesabaty Auto Double-Entry' : '3. حساباتي القيود والضرائب',
              val: isEn ? `${journals.length} balanced journals` : `${journals.length} قيد محاسبي متوازن`,
              tab: 'hesabaty_finance',
            },
            {
              step: isEn ? '4. Amelai Loyalty & Al Qayed' : '4. عملائي والقائد BI',
              val: isEn ? 'Real-time owner P&L' : 'تحليل ربحية لحظي للمالك',
              tab: 'alqayed_bi',
            },
          ].map((node, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onNavigateTab?.(node.tab)}
              className="rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 p-3 text-start transition-colors"
            >
              <div className="font-extrabold text-[#FDBA74] flex items-center justify-between gap-1">
                <span>{node.step}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </div>
              <div className="text-[11px] text-white/90 mt-1">{node.val}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Multi-Branch Comparison Matrix */}
      <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
            <MapPin className="w-4 h-4 text-[#E8833A]" />
            <span>{isEn ? 'Multi-Branch Performance & Switcher' : 'مقارنة أداء الفروع والتبديل الفوري'}</span>
          </div>
          <span className="text-xs font-bold text-slate-500">
            {branches.length} {isEn ? 'Active Branches' : 'فرع مفعّل'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-[#FAF6EE] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-extrabold">
              <tr>
                <th className="px-4 py-3 text-start">{isEn ? 'Branch' : 'الفرع'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Shifts' : 'الورديات'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Orders' : 'الطلبات'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Revenue' : 'المبيعات'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Food Cost %' : 'نسبة الخامات'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Op Margin %' : 'هامش التشغيل'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Switch' : 'التبديل'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {branchRows.map((b) => {
                const isCur = activeBranchId === b.id;
                return (
                  <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-extrabold text-[#0E1B3D] dark:text-white">
                      {isEn ? b.nameEn : b.nameAr}
                      <div className="text-[11px] font-normal text-slate-500">{b.address}</div>
                    </td>
                    <td className="px-4 py-3 tabular-nums font-bold">{b.shifts?.length || 1}</td>
                    <td className="px-4 py-3 tabular-nums font-bold">{b.ordersCount}</td>
                    <td className="px-4 py-3 tabular-nums font-extrabold text-[#0E1B3D] dark:text-[#FDBA74]">
                      {b.revenue.toLocaleString()} {currency}
                    </td>
                    <td className="px-4 py-3 tabular-nums font-bold text-[#0EA5E9]">{b.foodCostPct}%</td>
                    <td className="px-4 py-3 tabular-nums font-extrabold text-emerald-600">{b.operatingMargin}%</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setActiveBranchId(b.id)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold ${
                          isCur
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#FAF6EE] dark:bg-slate-800 text-[#0E1B3D] dark:text-white border border-[#E6D9C3] dark:border-slate-700'
                        }`}
                      >
                        {isCur ? (isEn ? 'Active' : 'الفرع النشط') : (isEn ? 'Select' : 'تفعيل')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Instant Single-Account Module Activation */}
      <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
            <Layers className="w-4 h-4 text-[#0E1B3D] dark:text-[#FDBA74]" />
            <span>{isEn ? 'Single-Account Modular Activation' : 'تفعيل وإدارة وحدات المنظومة على نفس الحساب بدون فقدان بيانات'}</span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
            <ShieldCheck className="w-3.5 h-3.5" />
            {isEn ? 'Zero data re-entry guaranteed' : 'تنتقل كافة الأصناف والفواتير والعملاء تلقائياً'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {TYGOS_UNITS_CATALOG.filter((u) => !disabledSet.has(u.id)).map((u) => {
            const enabled = subscribedUnits.includes('kayan') || subscribedUnits.includes(u.id);
            const directlySelected = subscribedUnits.includes(u.id);
            return (
              <div
                key={u.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                  enabled
                    ? 'border-emerald-300 dark:border-emerald-700 bg-[#FAF6EE] dark:bg-slate-800'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                      {isEn ? u.nameEn : u.nameAr}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleRestaurantUnit(u.id as TygosUnitId)}
                      className="text-[#0E1B3D] dark:text-[#FDBA74]"
                      aria-label={u.id}
                    >
                      {directlySelected ? (
                        <ToggleRight className="w-6 h-6 text-emerald-600" />
                      ) : (
                        <ToggleLeft className="w-6 h-6 text-slate-400" />
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    {isEn ? u.subtitleEn : u.subtitleAr}
                  </p>
                </div>
                <div className="flex items-center justify-between text-[11px] font-bold pt-2 border-t border-slate-200/70 dark:border-slate-700">
                  <span className={enabled ? 'text-emerald-600 inline-flex items-center gap-1' : 'text-slate-500'}>
                    {enabled && <CheckCircle2 className="w-3.5 h-3.5" />}
                    {enabled ? (isEn ? 'Unlocked' : 'مفعّل') : (isEn ? 'Not Active' : 'غير مفعل')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateTab?.(u.primaryTargetTab)}
                    className="text-[#0E1B3D] dark:text-[#FDBA74] hover:underline"
                  >
                    {isEn ? 'Open →' : 'فتح الشاشة ←'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
