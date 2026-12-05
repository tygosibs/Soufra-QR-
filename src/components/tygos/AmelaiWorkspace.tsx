import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BarChart3,
  Crown,
  Eye,
  Link2,
  Megaphone,
  MousePointerClick,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import {
  fetchRestaurantCustomerAnalytics,
  type RestaurantCustomerAnalytics,
} from '../../lib/menuTelemetry';
import type { TygosCrmCampaign } from '../../types/tygos';

export function AmelaiWorkspace() {
  const { lang, activeRestaurant, customers, orders } = useApp();
  const { crmCampaigns, addCrmCampaign, toggleCrmCampaign } = useTygos();

  const isEn = lang === 'en';
  const currency = activeRestaurant.currency || (isEn ? 'EGP' : 'ج.م');

  const [subTab, setSubTab] = useState<'analytics' | 'crm'>('analytics');
  const [days, setDays] = useState<7 | 14 | 30>(30);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [analytics, setAnalytics] = useState<RestaurantCustomerAnalytics | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | 'platinum' | 'gold' | 'silver'>('all');

  const [campName, setCampName] = useState('');
  const [campChannel, setCampChannel] = useState<TygosCrmCampaign['channel']>('whatsapp');
  const [campTarget, setCampTarget] = useState<TygosCrmCampaign['targetTier']>('gold');
  const [campDiscount, setCampDiscount] = useState(15);

  const loadAnalytics = useCallback(async () => {
    setLoadingAnalytics(true);
    try {
      const res = await fetchRestaurantCustomerAnalytics(
        activeRestaurant.id,
        days,
        orders,
        customers,
      );
      setAnalytics(res);
    } finally {
      setLoadingAnalytics(false);
    }
  }, [activeRestaurant.id, customers, days, orders]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const enrichedCustomers = useMemo(() => {
    return customers
      .map((c) => {
        const guestOrders = orders.filter(
          (o) =>
            o.restaurantId === activeRestaurant.id &&
            (o.customerPhone === c.phone || o.customerName === c.fullName),
        );
        const guestOrderTotal = guestOrders.reduce((s, o) => s + o.total, 0);
        const computedSpend = guestOrderTotal > 0 ? guestOrderTotal : c.totalOrders * 280;
        const totalVisits = Math.max(c.totalOrders, guestOrders.length);
        const loyaltyPoints = Math.round(computedSpend / 10);
        const tier: 'platinum' | 'gold' | 'silver' =
          computedSpend >= 8000 || totalVisits >= 10
            ? 'platinum'
            : computedSpend >= 3000 || totalVisits >= 4
              ? 'gold'
              : 'silver';
        return { ...c, computedSpend, totalVisits, loyaltyPoints, tier };
      })
      .filter((c) => {
        const matchesTier = tierFilter === 'all' || c.tier === tierFilter;
        const q = searchQuery.trim().toLowerCase();
        const matchesSearch =
          !q ||
          c.fullName.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q);
        return matchesTier && matchesSearch;
      });
  }, [customers, orders, activeRestaurant.id, tierFilter, searchQuery]);

  const platinumCount = enrichedCustomers.filter((c) => c.tier === 'platinum').length;
  const totalPointsPool = enrichedCustomers.reduce((s, c) => s + c.loyaltyPoints, 0);

  const totalChannelOrders = useMemo(() => {
    if (!analytics) return 0;
    return (
      analytics.orderChannels.dine_in +
      analytics.orderChannels.delivery +
      analytics.orderChannels.pickup
    );
  }, [analytics]);

  const totalKnownGender = useMemo(() => {
    if (!analytics) return 0;
    return analytics.genderCounts.male + analytics.genderCounts.female;
  }, [analytics]);

  const maxAgeCount = useMemo(() => {
    if (!analytics) return 1;
    return Math.max(
      1,
      analytics.ageGroups['<25'],
      analytics.ageGroups['25-34'],
      analytics.ageGroups['35-44'],
      analytics.ageGroups['45+'],
    );
  }, [analytics]);

  const handleCreateCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!campName.trim()) return;
    addCrmCampaign({
      nameAr: campName.trim(),
      nameEn: campName.trim(),
      channel: campChannel,
      targetTier: campTarget,
      discountPercent: Number(campDiscount) || 10,
      status: 'active',
    });
    setCampName('');
  };

  return (
    <div className="space-y-6 overflow-x-clip">
      <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#EC4899]">
              {isEn
                ? 'Amelai · Unit 06 Customer Traffic, Demographics & Loyalty'
                : 'عملائي · وحدة تقارير العملاء والزيارات والولاء الشاملة'}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0E1B3D] dark:text-white mt-1">
              {isEn
                ? 'Guest Analytics, Acquisition Channels & VIP Retention'
                : 'تحليلات زوار المنيو، قنوات الطلب، الفئات العمرية، والأصناف الأكثر تفاعلاً'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSubTab('analytics')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                subTab === 'analytics'
                  ? 'bg-[#EC4899] text-white'
                  : 'bg-white dark:bg-slate-800 border border-[#E6D9C3] dark:border-slate-700 text-[#0E1B3D] dark:text-slate-200'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>{isEn ? 'Customer & Traffic Reports' : 'تقارير العملاء والزيارات الشاملة'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('crm')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                subTab === 'crm'
                  ? 'bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950'
                  : 'bg-white dark:bg-slate-800 border border-[#E6D9C3] dark:border-slate-700 text-[#0E1B3D] dark:text-slate-200'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>{isEn ? `Guest Directory (${enrichedCustomers.length})` : `سجل الضيوف والولاء (${enrichedCustomers.length})`}</span>
            </button>
          </div>
        </div>
      </div>

      {subTab === 'analytics' && analytics && (
        <div className="space-y-5">
          {/* Period Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {([7, 14, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                    days === d
                      ? 'bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950'
                      : 'bg-white dark:bg-slate-900 border border-[#E6D9C3] dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {isEn ? `Last ${d} days` : `آخر ${d} يوم`}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void loadAnalytics()}
              disabled={loadingAnalytics}
              className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAnalytics ? 'animate-spin' : ''}`} />
              <span>{isEn ? 'Refresh' : 'تحديث فوري'}</span>
            </button>
          </div>

          {/* Traffic & Conversion KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span>{isEn ? 'Daily Visitors' : 'العملاء اليوميون'}</span>
                <Users className="w-4 h-4 text-[#EC4899]" />
              </div>
              <div className="text-xl font-extrabold text-[#0E1B3D] dark:text-white tabular-nums">
                {analytics.dailyVisitors.toLocaleString()}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span>{isEn ? 'Menu Views' : 'تصفحات المنيو'}</span>
                <Eye className="w-4 h-4 text-sky-500" />
              </div>
              <div className="text-xl font-extrabold text-sky-600 dark:text-sky-400 tabular-nums">
                {analytics.menuViews.toLocaleString()}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span>{isEn ? 'Total Clicks' : 'إجمالي النقرات'}</span>
                <MousePointerClick className="w-4 h-4 text-[#E8833A]" />
              </div>
              <div className="text-xl font-extrabold text-[#E8833A] tabular-nums">
                {analytics.totalClicks.toLocaleString()}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span>{isEn ? 'QR Scans / Direct' : 'مسح QR / رابط مباشر'}</span>
                <QrCode className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-xl font-extrabold tabular-nums">
                <span className="text-emerald-600 dark:text-emerald-400">{analytics.qrScans}</span>
                <span className="text-slate-400 text-sm mx-1">/</span>
                <span className="text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1">
                  <Link2 className="w-3.5 h-3.5" />
                  {analytics.directLinks}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span>{isEn ? 'Orders & Conversion' : 'الطلبات ونسبة التحويل'}</span>
                <ShoppingBag className="w-4 h-4 text-violet-500" />
              </div>
              <div className="text-xl font-extrabold text-[#0E1B3D] dark:text-white tabular-nums">
                {analytics.totalOrders}
                <span className="text-xs font-bold text-emerald-600 ms-1.5">
                  ({analytics.menuViews > 0 ? Math.min(100, Math.round((analytics.totalOrders / analytics.menuViews) * 100)) : 0}%)
                </span>
              </div>
            </div>
          </div>

          {/* Daily Trend + Order Channels */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn ? 'Daily Visitors, Menu Views & Clicks' : 'معدل الزيارات اليومية والتصفح والنقرات'}
                </h3>
                <span className="text-[11px] font-semibold text-slate-500">
                  {analytics.uniqueCustomers} {isEn ? 'Registered Guests' : 'عميل مسجل'}
                </span>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="views"
                      name={isEn ? 'Menu Views' : 'التصفحات'}
                      stroke="#0EA5E9"
                      fill="#0EA5E9"
                      fillOpacity={0.18}
                    />
                    <Area
                      type="monotone"
                      dataKey="clicks"
                      name={isEn ? 'Clicks' : 'النقرات'}
                      stroke="#E8833A"
                      fill="#E8833A"
                      fillOpacity={0.16}
                    />
                    <Area
                      type="monotone"
                      dataKey="visitors"
                      name={isEn ? 'Visitors' : 'الزوار'}
                      stroke="#EC4899"
                      fill="#EC4899"
                      fillOpacity={0.14}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Order Channels + Demographics */}
            <div className="xl:col-span-5 space-y-4">
              {/* Channels: Dine-In vs Delivery vs Takeaway */}
              <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn ? 'Where Customers Order From' : 'مصدر الطلبات (صالة أم دليفري أم تيك أواي)'}
                </h3>
                <div className="space-y-2.5 text-xs">
                  {(
                    [
                      {
                        key: 'dine_in',
                        label: isEn ? 'Inside Restaurant (Dine-In)' : 'من داخل المطعم (صالة)',
                        count: analytics.orderChannels.dine_in,
                        bar: 'bg-[#E8833A]',
                      },
                      {
                        key: 'delivery',
                        label: isEn ? 'Delivery' : 'دليفري / توصيل',
                        count: analytics.orderChannels.delivery,
                        bar: 'bg-sky-500',
                      },
                      {
                        key: 'pickup',
                        label: isEn ? 'Takeaway / Pickup' : 'تيك أواي / استلام',
                        count: analytics.orderChannels.pickup,
                        bar: 'bg-emerald-500',
                      },
                    ] as const
                  ).map((ch) => {
                    const pct = totalChannelOrders > 0 ? Math.round((ch.count / totalChannelOrders) * 100) : 0;
                    return (
                      <div key={ch.key} className="space-y-1">
                        <div className="flex justify-between font-bold tabular-nums">
                          <span>{ch.label}</span>
                          <span>
                            {ch.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div className={`h-full rounded-full ${ch.bar}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Gender & Age Groups */}
              <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn ? 'Age Groups & Gender Split' : 'توزيع الفئات العمرية والنوع (ذكور / إناث)'}
                </h3>
                <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/20">
                    <div className="text-[11px] font-bold text-slate-500">{isEn ? 'Male' : 'ذكور'}</div>
                    <div className="text-base font-extrabold text-sky-600 dark:text-sky-400">
                      {analytics.genderCounts.male}{' '}
                      <span className="text-[11px] font-semibold">
                        ({totalKnownGender > 0 ? Math.round((analytics.genderCounts.male / totalKnownGender) * 100) : 0}%)
                      </span>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-pink-500/10 border border-pink-500/20">
                    <div className="text-[11px] font-bold text-slate-500">{isEn ? 'Female' : 'إناث'}</div>
                    <div className="text-base font-extrabold text-[#EC4899]">
                      {analytics.genderCounts.female}{' '}
                      <span className="text-[11px] font-semibold">
                        ({totalKnownGender > 0 ? Math.round((analytics.genderCounts.female / totalKnownGender) * 100) : 0}%)
                      </span>
                    </div>
                  </div>
                </div>
                <div className="space-y-1.5 text-[11px] tabular-nums">
                  {(['<25', '25-34', '35-44', '45+'] as const).map((ag) => {
                    const cnt = analytics.ageGroups[ag];
                    const w = Math.round((cnt / maxAgeCount) * 100);
                    return (
                      <div key={ag} className="flex items-center gap-2">
                        <span className="w-12 font-mono font-bold text-slate-600 dark:text-slate-300">{ag}</span>
                        <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div className="h-full rounded-full bg-violet-500" style={{ width: `${w}%` }} />
                        </div>
                        <span className="w-8 text-end font-extrabold">{cnt}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Top Categories, Top Clicked Dishes, Top Ordered Dishes */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Top Engaged Menu Categories' : 'أكثر القوائم تفاعلاً ونقراً'}
              </h3>
              <div className="space-y-2 text-xs">
                {analytics.topCategories.length === 0 ? (
                  <p className="text-slate-500">
                    {isEn ? 'Category clicks will appear as guests browse.' : 'ستظهر القوائم الأكثر نقراً بمجرد تصفح العملاء للمنيو.'}
                  </p>
                ) : (
                  analytics.topCategories.map((c, idx) => (
                    <div
                      key={c.categoryId || idx}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF6EE] dark:bg-slate-800/60"
                    >
                      <span className="font-bold text-[#0E1B3D] dark:text-white truncate">{c.name}</span>
                      <span className="font-extrabold text-[#E8833A] tabular-nums">
                        {c.clicks} {isEn ? 'clicks' : 'نقرة'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Most Clicked Dishes' : 'أكثر الأصناف نقراً وإضافة للسلة'}
              </h3>
              <div className="space-y-2 text-xs">
                {analytics.topClickedDishes.length === 0 ? (
                  <p className="text-slate-500">
                    {isEn ? 'Dish click data will appear here.' : 'ستظهر الأصناف الأكثر نقراً ومعاينة هنا.'}
                  </p>
                ) : (
                  analytics.topClickedDishes.slice(0, 6).map((d, idx) => (
                    <div
                      key={d.menuItemId || idx}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF6EE] dark:bg-slate-800/60 gap-2"
                    >
                      <span className="font-bold text-[#0E1B3D] dark:text-white truncate">{d.name}</span>
                      <span className="font-extrabold text-sky-600 tabular-nums whitespace-nowrap">
                        {d.clicks} 👆 / {d.addToCarts} 🛒
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Best-Selling Dishes' : 'أكثر الأصناف طلباً ومبيعاً'}
              </h3>
              <div className="space-y-2 text-xs">
                {analytics.topOrderedDishes.length === 0 ? (
                  <p className="text-slate-500">
                    {isEn ? 'Ordered dishes leaderboard will appear here.' : 'ستظهر الأصناف الأعلى مبيعاً بمجرد استلام الطلبات.'}
                  </p>
                ) : (
                  analytics.topOrderedDishes.slice(0, 6).map((d, idx) => (
                    <div
                      key={d.menuItemId || idx}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF6EE] dark:bg-slate-800/60 gap-2"
                    >
                      <span className="font-bold text-[#0E1B3D] dark:text-white truncate">{d.name}</span>
                      <span className="font-extrabold text-emerald-600 tabular-nums whitespace-nowrap">
                        {d.quantity}× · {d.revenue.toLocaleString()} {currency}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'crm' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500">{isEn ? 'CRM Profiles' : 'إجمالي الضيوف'}</div>
              <div className="text-base font-extrabold text-[#0E1B3D] dark:text-white tabular-nums">
                {enrichedCustomers.length}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500">{isEn ? 'Platinum VIP' : 'فئة البلاتينيوم'}</div>
              <div className="text-base font-extrabold text-[#EC4899] tabular-nums">
                {platinumCount}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500">{isEn ? 'Active Points' : 'رصيد النقاط النشط'}</div>
              <div className="text-base font-extrabold text-[#0E1B3D] dark:text-[#FDBA74] tabular-nums">
                {totalPointsPool.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* CRM Profiles Table */}
            <div className="xl:col-span-8 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isEn ? 'Search guest name or phone...' : 'بحث بالاسم أو رقم الهاتف...'}
                    className="w-full ps-9 pe-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  {(['all', 'platinum', 'gold', 'silver'] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setTierFilter(tier)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold capitalize ${
                        tierFilter === tier
                          ? 'bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950'
                          : 'bg-[#FAF6EE] dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {tier === 'all' ? (isEn ? 'All' : 'الكل') : tier}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead className="bg-[#FAF6EE] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-extrabold">
                    <tr>
                      <th className="px-4 py-3 text-start">{isEn ? 'Guest' : 'الضيف'}</th>
                      <th className="px-4 py-3 text-start">{isEn ? 'Tier' : 'المستوى'}</th>
                      <th className="px-4 py-3 text-start">{isEn ? 'Visits' : 'الزيارات'}</th>
                      <th className="px-4 py-3 text-start">{isEn ? 'Points' : 'النقاط'}</th>
                      <th className="px-4 py-3 text-start">{isEn ? 'Total Spend' : 'إجمالي الإنفاق'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {enrichedCustomers.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          <div className="font-extrabold text-[#0E1B3D] dark:text-white">{c.fullName}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {c.phone}
                            {c.gender ? ` · ${c.gender === 'male' ? (isEn ? 'M' : 'ذكر') : isEn ? 'F' : 'أنثى'}` : ''}
                            {c.ageGroup ? ` · ${c.ageGroup}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-extrabold">
                          <span
                            className={`inline-flex items-center gap-1 capitalize ${
                              c.tier === 'platinum'
                                ? 'text-[#EC4899]'
                                : c.tier === 'gold'
                                  ? 'text-amber-600'
                                  : 'text-slate-500'
                            }`}
                          >
                            <Crown className="w-3.5 h-3.5" />
                            {c.tier}
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums font-bold">{c.totalVisits}</td>
                        <td className="px-4 py-3 tabular-nums font-extrabold text-sky-600">
                          {c.loyaltyPoints.toLocaleString()} pts
                        </td>
                        <td className="px-4 py-3 tabular-nums font-extrabold text-[#0E1B3D] dark:text-white">
                          {c.computedSpend.toLocaleString()} {currency}
                        </td>
                      </tr>
                    ))}
                    {enrichedCustomers.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                          <Users className="w-5 h-5 mx-auto mb-1 opacity-50" />
                          {isEn ? 'No matching guest profiles yet.' : 'لا توجد ملفات عملاء مطابقة للبحث.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Campaigns Builder */}
            <div className="xl:col-span-4 space-y-4">
              <form
                onSubmit={handleCreateCampaign}
                className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                  <Megaphone className="w-4 h-4 text-[#EC4899]" />
                  <span>{isEn ? 'Launch Loyalty Campaign' : 'إطلاق حملة استبقاء ومكافآت'}</span>
                </div>
                <input
                  type="text"
                  value={campName}
                  onChange={(e) => setCampName(e.target.value)}
                  placeholder={isEn ? 'Campaign title...' : 'اسم الحملة الترويجية...'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                />
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={campChannel}
                    onChange={(e) => setCampChannel(e.target.value as TygosCrmCampaign['channel'])}
                    className="px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                  >
                    <option value="whatsapp">WhatsApp</option>
                    <option value="qr_banner">Soufra QR</option>
                    <option value="birthday">{isEn ? 'Birthday' : 'عيد ميلاد'}</option>
                  </select>
                  <select
                    value={campTarget}
                    onChange={(e) => setCampTarget(e.target.value as TygosCrmCampaign['targetTier'])}
                    className="px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                  >
                    <option value="all">{isEn ? 'All' : 'الكل'}</option>
                    <option value="platinum">Platinum</option>
                    <option value="gold">Gold</option>
                    <option value="dormant">{isEn ? 'Dormant' : 'غائبون'}</option>
                  </select>
                  <input
                    type="number"
                    value={campDiscount}
                    onChange={(e) => setCampDiscount(Number(e.target.value) || 0)}
                    className="px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#EC4899] text-white text-xs font-extrabold hover:opacity-90 inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isEn ? 'Activate Campaign' : 'تشغيل الحملة الآن'}</span>
                </button>
              </form>

              <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                  <Award className="w-4 h-4 text-[#E8833A]" />
                  <span>{isEn ? 'Active Campaigns' : 'الحملات النشطة والمتوقفة'}</span>
                </div>
                {crmCampaigns.map((cmp) => (
                  <div
                    key={cmp.id}
                    className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-800/60 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-extrabold text-[#0E1B3D] dark:text-white">
                        {isEn ? cmp.nameEn : cmp.nameAr}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {cmp.discountPercent}% · {cmp.channel} · {cmp.redeemedCount}/{cmp.sentCount}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleCrmCampaign(cmp.id)}
                      className={`px-3 py-1 rounded-lg text-[11px] font-extrabold ${
                        cmp.status === 'active'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {cmp.status === 'active' ? (isEn ? 'Active' : 'نشط') : (isEn ? 'Paused' : 'متوقف')}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
