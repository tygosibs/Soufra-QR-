import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  Eye,
  ExternalLink,
  MousePointerClick,
  QrCode,
  RefreshCw,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  fetchRestaurantCustomerAnalytics,
  fetchSuperAdminPlatformAnalytics,
  type RestaurantCustomerAnalytics,
  type SuperAdminEstablishmentRow,
} from '../../lib/menuTelemetry';

interface PlatformAnalyticsTabProps {
  onEnterRestaurant?: (restaurantId: string) => void;
}

export function PlatformAnalyticsTab({ onEnterRestaurant }: PlatformAnalyticsTabProps) {
  const { lang, restaurants, orders, customers, menuItems } = useApp();
  const isEn = lang === 'en';

  const [days, setDays] = useState<7 | 14 | 30>(30);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<SuperAdminEstablishmentRow[]>([]);
  const [selectedRestId, setSelectedRestId] = useState<string>('');
  const [inspectedStats, setInspectedStats] = useState<RestaurantCustomerAnalytics | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [sortBy, setSortBy] = useState<'revenue' | 'views' | 'clicks' | 'orders'>('revenue');

  const loadPlatformOverview = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchSuperAdminPlatformAnalytics(
        days,
        restaurants,
        orders,
        customers,
        menuItems,
      );
      setRows(list);
      setSelectedRestId((prev) =>
        prev && list.some((r) => r.restaurantId === prev) ? prev : list[0]?.restaurantId || '',
      );
    } finally {
      setLoading(false);
    }
  }, [customers, days, menuItems, orders, restaurants]);

  useEffect(() => {
    void loadPlatformOverview();
  }, [loadPlatformOverview]);

  useEffect(() => {
    if (!selectedRestId) {
      setInspectedStats(null);
      return;
    }
    let active = true;
    setInspectLoading(true);
    void fetchRestaurantCustomerAnalytics(selectedRestId, days, orders, customers).then((res) => {
      if (active) {
        setInspectedStats(res);
        setInspectLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [customers, days, orders, selectedRestId]);

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      if (sortBy === 'views') return b.menuViews - a.menuViews;
      if (sortBy === 'clicks') return b.totalClicks - a.totalClicks;
      if (sortBy === 'orders') return b.ordersCount - a.ordersCount;
      return b.revenue - a.revenue || b.ordersCount - a.ordersCount;
    });
    return copy;
  }, [rows, sortBy]);

  const platformSummary = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        establishments: acc.establishments + 1,
        views: acc.views + r.menuViews,
        clicks: acc.clicks + r.totalClicks,
        qrScans: acc.qrScans + r.qrScans,
        orders: acc.orders + r.ordersCount,
        revenue: acc.revenue + r.revenue,
        customers: acc.customers + r.customersCount,
        issueCount: acc.issueCount + (r.diagnostics.length > 0 ? 1 : 0),
      }),
      {
        establishments: 0,
        views: 0,
        clicks: 0,
        qrScans: 0,
        orders: 0,
        revenue: 0,
        customers: 0,
        issueCount: 0,
      },
    );
  }, [rows]);

  const inspectedRest = restaurants.find((r) => r.id === selectedRestId);
  const diagLabel = (code: string) => {
    if (code === 'suspended') return isEn ? 'Suspended' : 'موقوف';
    if (code === 'closed') return isEn ? 'Closed' : 'مغلق';
    if (code === 'empty_menu') return isEn ? 'Empty Menu' : 'منيو فارغ';
    if (code === 'traffic_no_orders') return isEn ? 'Visits, 0 Orders' : 'زيارات بدون طلبات';
    return isEn ? 'Quiet' : 'بانتظار النشاط';
  };

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#E8833A] uppercase">
            <BarChart3 className="w-4 h-4" />
            <span>{isEn ? 'Platform Intelligence & Tenant Diagnostics' : 'التقارير الشاملة ومراقبة أداء المنشآت'}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#0E1B3D] dark:text-white mt-0.5">
            {isEn
              ? 'Cross-Establishment Traffic, Orders & Troubleshooting Console'
              : 'مراقبة التفاعل والطلبات وتشخيص مشاكل المطاعم والكافيهات لحظياً'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {([7, 14, 30] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                days === d
                  ? 'bg-[#14285A] text-white dark:bg-[#E8833A] dark:text-slate-950'
                  : 'bg-[#FAF6EE] dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              {isEn ? `${d}d` : `آخر ${d} يوم`}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void loadPlatformOverview()}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isEn ? 'Refresh' : 'تحديث'}</span>
          </button>
        </div>
      </div>

      {/* Global Platform KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          {
            label: isEn ? 'Establishments' : 'إجمالي المنشآت',
            val: platformSummary.establishments.toLocaleString(),
            Icon: Building2,
            tone: 'text-[#0E1B3D] dark:text-white',
          },
          {
            label: isEn ? 'Menu Views' : 'تصفحات المنيو',
            val: platformSummary.views.toLocaleString(),
            Icon: Eye,
            tone: 'text-sky-600 dark:text-sky-400',
          },
          {
            label: isEn ? 'QR Scans / Clicks' : 'مسح QR / نقرات',
            val: `${platformSummary.qrScans} / ${platformSummary.clicks}`,
            Icon: QrCode,
            tone: 'text-[#E8833A]',
          },
          {
            label: isEn ? 'Orders' : 'إجمالي الطلبات',
            val: platformSummary.orders.toLocaleString(),
            Icon: ShoppingBag,
            tone: 'text-emerald-600 dark:text-emerald-400',
          },
          {
            label: isEn ? 'Platform GMV' : 'حجم المبيعات',
            val: platformSummary.revenue.toLocaleString(),
            Icon: BarChart3,
            tone: 'text-indigo-600 dark:text-indigo-400',
          },
          {
            label: isEn ? 'Needs Attention' : 'تحتاج مراجعة',
            val: platformSummary.issueCount.toLocaleString(),
            Icon: AlertTriangle,
            tone: platformSummary.issueCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600',
          },
        ].map((card) => (
          <div
            key={card.label}
            className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1.5"
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
              <span>{card.label}</span>
              <card.Icon className="w-4 h-4 text-slate-400" />
            </div>
            <div className={`text-lg font-extrabold tabular-nums ${card.tone}`}>{card.val}</div>
          </div>
        ))}
      </div>

      {/* Establishments Ranked Table + Issue Flags */}
      <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
            {isEn ? 'All Establishments Performance Matrix' : 'ترتيب المنشآت وحالة التشغيل والأصناف الأكثر طلباً'}
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-500 font-semibold">{isEn ? 'Sort:' : 'الترتيب حسب:'}</span>
            {(
              [
                ['revenue', isEn ? 'Revenue' : 'الإيراد'],
                ['orders', isEn ? 'Orders' : 'الطلبات'],
                ['views', isEn ? 'Views' : 'التصفح'],
                ['clicks', isEn ? 'Clicks' : 'النقرات'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSortBy(k)}
                className={`px-2.5 py-1 rounded-lg font-bold ${
                  sortBy === k
                    ? 'bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-[#FAF6EE] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-extrabold">
              <tr>
                <th className="px-4 py-3 text-start">{isEn ? 'Establishment' : 'المنشأة'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Views / Clicks' : 'تصفح / نقرات'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'QR / Direct' : 'QR / مباشر'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Orders / GMV' : 'الطلبات / المبيعات'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Top Dish' : 'الأكثر طلباً'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Health Status' : 'التشخيص'}</th>
                <th className="px-4 py-3 text-end">{isEn ? 'Actions' : 'تحكم'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedRows.map((row) => {
                const isSelected = row.restaurantId === selectedRestId;
                return (
                  <tr
                    key={row.restaurantId}
                    onClick={() => setSelectedRestId(row.restaurantId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#E8833A]/10'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-extrabold text-[#0E1B3D] dark:text-white">
                        {isEn ? row.nameEn : row.nameAr}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        [{row.facilityCode || row.slug}] · /m/{row.slug}
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums font-bold">
                      {row.menuViews} / <span className="text-[#E8833A]">{row.totalClicks}</span>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <span className="font-bold text-emerald-600">{row.qrScans}</span> / {row.directLinks}
                    </td>
                    <td className="px-4 py-3 tabular-nums font-extrabold">
                      {row.ordersCount} · <span className="text-sky-600">{row.revenue.toLocaleString()}</span>
                    </td>
                    <td className="px-4 py-3 max-w-[180px] truncate font-semibold">{row.topDishName}</td>
                    <td className="px-4 py-3">
                      {row.diagnostics.length === 0 ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {isEn ? 'Healthy' : 'سليم'}
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {row.diagnostics.slice(0, 2).map((d) => (
                            <span
                              key={d}
                              className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold text-[10px]"
                            >
                              {diagLabel(d)}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-end space-x-1 space-x-reverse whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedRestId(row.restaurantId);
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {isEn ? 'Inspect' : 'فحص'}
                      </button>
                      {onEnterRestaurant && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEnterRestaurant(row.restaurantId);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#14285A] text-white dark:bg-[#E8833A] dark:text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{isEn ? 'Enter' : 'دخول'}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Establishment Deep Drill-Down */}
      {inspectedRest && (
        <div className="p-5 sm:p-6 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-extrabold text-[#E8833A] uppercase">
                {isEn ? 'Selected Establishment Inspector' : 'تقرير المنشأة المحددة وتشخيص العملاء'}
              </div>
              <h3 className="text-lg font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? inspectedRest.nameEn : inspectedRest.nameAr} ({inspectedRest.facilityCode || inspectedRest.slug})
              </h3>
            </div>
            {onEnterRestaurant && (
              <button
                type="button"
                onClick={() => onEnterRestaurant(inspectedRest.id)}
                className="px-4 py-2 rounded-xl bg-[#E8833A] text-slate-950 text-xs font-extrabold inline-flex items-center gap-2 hover:opacity-90"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{isEn ? 'Enter Establishment Dashboard' : 'دخول للوحة المنشأة وحل المشكلات'}</span>
              </button>
            )}
          </div>

          {inspectLoading || !inspectedStats ? (
            <div className="py-8 text-center text-xs text-slate-500">
              {isEn ? 'Loading establishment report...' : 'جاري تحميل تقرير المنشأة...'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Channels & Acquisition */}
              <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-[#E6D9C3] dark:border-slate-700 space-y-2.5 text-xs">
                <div className="font-extrabold text-[#0E1B3D] dark:text-white flex items-center gap-1.5">
                  <MousePointerClick className="w-4 h-4 text-[#E8833A]" />
                  <span>{isEn ? 'Channels & Traffic Sources' : 'مصادر الزيارات وقنوات الطلب'}</span>
                </div>
                <div className="space-y-1.5 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-500">{isEn ? 'QR Scans / Direct' : 'مسح QR / رابط مباشر'}</span>
                    <span className="font-extrabold">{inspectedStats.qrScans} / {inspectedStats.directLinks}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{isEn ? 'Dine-In Orders' : 'طلبات داخل الصالة'}</span>
                    <span className="font-extrabold text-amber-600">{inspectedStats.orderChannels.dine_in}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{isEn ? 'Delivery Orders' : 'طلبات الدليفري'}</span>
                    <span className="font-extrabold text-sky-600">{inspectedStats.orderChannels.delivery}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{isEn ? 'Takeaway / Pickup' : 'طلبات التيك أواي'}</span>
                    <span className="font-extrabold text-emerald-600">{inspectedStats.orderChannels.pickup}</span>
                  </div>
                </div>
              </div>

              {/* Demographics */}
              <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-[#E6D9C3] dark:border-slate-700 space-y-2.5 text-xs">
                <div className="font-extrabold text-[#0E1B3D] dark:text-white flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-sky-500" />
                  <span>{isEn ? 'Customer Demographics' : 'الفئات العمرية والنوع'}</span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-2 tabular-nums">
                  <span>{isEn ? 'Male / Female' : 'ذكور / إناث'}</span>
                  <span className="font-extrabold">
                    {inspectedStats.genderCounts.male} / {inspectedStats.genderCounts.female}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] tabular-nums">
                  {(['<25', '25-34', '35-44', '45+'] as const).map((ag) => (
                    <div key={ag} className="flex justify-between px-2 py-1 rounded bg-slate-50 dark:bg-slate-900">
                      <span className="font-mono">{ag}</span>
                      <span className="font-extrabold">{inspectedStats.ageGroups[ag]}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top Dishes */}
              <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-[#E6D9C3] dark:border-slate-700 space-y-2.5 text-xs">
                <div className="font-extrabold text-[#0E1B3D] dark:text-white flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 text-emerald-500" />
                  <span>{isEn ? 'Top Dishes & Categories' : 'الأكثر طلباً ونقراً'}</span>
                </div>
                {inspectedStats.topOrderedDishes.slice(0, 4).map((d, idx) => (
                  <div key={d.menuItemId || idx} className="flex justify-between text-[11px] tabular-nums">
                    <span className="truncate max-w-[180px] font-semibold">{d.name}</span>
                    <span className="font-extrabold text-emerald-600">{d.quantity}×</span>
                  </div>
                ))}
                {inspectedStats.topOrderedDishes.length === 0 &&
                  inspectedStats.topClickedDishes.slice(0, 4).map((d, idx) => (
                    <div key={d.menuItemId || idx} className="flex justify-between text-[11px] tabular-nums">
                      <span className="truncate max-w-[180px] font-semibold">{d.name}</span>
                      <span className="font-extrabold text-[#E8833A]">{d.clicks} {isEn ? 'clicks' : 'نقرة'}</span>
                    </div>
                  ))}
                {inspectedStats.topOrderedDishes.length === 0 &&
                  inspectedStats.topClickedDishes.length === 0 && (
                    <div className="text-[11px] text-slate-500">
                      {isEn ? 'No dish interactions recorded yet.' : 'لا توجد تفاعلات أصناف مسجلة بعد.'}
                    </div>
                  )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
