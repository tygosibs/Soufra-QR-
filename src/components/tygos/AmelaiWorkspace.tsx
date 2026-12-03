import { useMemo, useState } from 'react';
import { Award, Crown, Megaphone, Plus, Search, Users } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import type { TygosCrmCampaign } from '../../types/tygos';

export function AmelaiWorkspace() {
  const { lang, activeRestaurant, customers, orders } = useApp();
  const { crmCampaigns, addCrmCampaign, toggleCrmCampaign } = useTygos();

  const isEn = lang === 'en';
  const currency = activeRestaurant.currency || (isEn ? 'EGP' : 'ج.م');

  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | 'platinum' | 'gold' | 'silver'>('all');

  const [campName, setCampName] = useState('');
  const [campChannel, setCampChannel] = useState<TygosCrmCampaign['channel']>('whatsapp');
  const [campTarget, setCampTarget] = useState<TygosCrmCampaign['targetTier']>('gold');
  const [campDiscount, setCampDiscount] = useState(15);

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
              {isEn ? 'Amelai · Unit 06 Unified Guest CRM & Loyalty' : 'عملائي · وحدة قاعدة العملاء الموحدة والولاء والحملات'}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0E1B3D] dark:text-white mt-1">
              {isEn ? 'VIP Tiers, Loyalty Points & Retention Engine' : 'توحيد ملفات ضيوف سفرة وصالتي وبرامج النقاط والعروض'}
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500">{isEn ? 'CRM Profiles' : 'إجمالي الضيوف'}</div>
              <div className="text-base font-extrabold text-[#0E1B3D] dark:text-white tabular-nums">
                {enrichedCustomers.length}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500">{isEn ? 'Platinum VIP' : 'فئة البلاتينيوم'}</div>
              <div className="text-base font-extrabold text-[#EC4899] tabular-nums">
                {platinumCount}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500">{isEn ? 'Active Points' : 'رصيد النقاط النشط'}</div>
              <div className="text-base font-extrabold text-[#0E1B3D] dark:text-[#FDBA74] tabular-nums">
                {totalPointsPool.toLocaleString()}
              </div>
            </div>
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
                      <div className="text-[11px] font-mono text-slate-500">{c.phone}</div>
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
  );
}
