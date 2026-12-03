import { useMemo, useState } from 'react';
import {
  Cake,
  ExternalLink,
  Eye,
  Film,
  Gift,
  Heart,
  Image as ImageIcon,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { uploadImageToSupabaseStorage } from '../../lib/supabaseStorage';
import { buildBirthdayOfferWhatsAppText, buildWhatsAppShareUrl } from '../../lib/thermalPrinter';
import { MediaAspectPreset, MenuOffer, OrderType, RestaurantBranch, RestaurantPromoCode } from '../../types/soufra';
import { SmartMediaFrame } from '../SmartMediaFrame';

function daysUntilNextBirthday(birthDate?: string): number | null {
  if (!birthDate) return null;
  const parts = birthDate.split('-').map((x) => parseInt(x, 10));
  if (parts.length < 3 || Number.isNaN(parts[1]) || Number.isNaN(parts[2])) return null;
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), parts[1] - 1, parts[2]);
  if (next.getTime() < todayMidnight.getTime()) {
    next = new Date(now.getFullYear() + 1, parts[1] - 1, parts[2]);
  }
  return Math.round((next.getTime() - todayMidnight.getTime()) / 86400000);
}

function findNearestBranch(
  branches: RestaurantBranch[],
  address?: string,
  branchName?: string,
): RestaurantBranch | undefined {
  if (!branches || branches.length === 0) return undefined;
  const needle = `${address || ''} ${branchName || ''}`.trim().toLowerCase();
  if (needle) {
    const tokens = needle.split(/[\s,،.-]+/).filter((t) => t.length >= 3);
    let best: { branch: RestaurantBranch; score: number } | null = null;
    for (const br of branches) {
      if (!br.isActive) continue;
      const hay = `${br.nameAr} ${br.nameEn} ${br.address}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) score += 1;
      }
      if (score > 0 && (!best || score > best.score)) {
        best = { branch: br, score };
      }
    }
    if (best) return best.branch;
  }
  return branches.find((b) => b.isMain) || branches[0];
}

export function CustomersOffersTab() {
  const {
    lang,
    activeRestaurant,
    customers,
    staff,
    menuOffers,
    restaurantPromos,
    updateRestaurant,
    addMenuOffer,
    toggleMenuOffer,
    deleteMenuOffer,
    addRestaurantPromo,
    toggleRestaurantPromo,
    deleteRestaurantPromo,
  } = useApp();
  const isEn = lang === 'en';
  const branches = activeRestaurant.branches || [];
  const notifyDays = activeRestaurant.birthdayNotifyDaysBefore ?? 2;

  const [subTab, setSubTab] = useState<'customers' | 'offers' | 'promos'>('customers');
  const [custSearch, setCustSearch] = useState('');
  const [orderTypeFilter, setOrderTypeFilter] = useState<'all' | OrderType>('all');

  // Celebration Offer Composer Modal state
  const [bdayTarget, setBdayTarget] = useState<{
    name: string;
    phone: string;
    kind: 'customer' | 'staff';
    nearestBranchName: string;
    daysLeft: number;
  } | null>(null);
  const [bdayHeadline, setBdayHeadline] = useState('');
  const [bdayDiscountPct, setBdayDiscountPct] = useState('20');
  const [bdayPromoCode, setBdayPromoCode] = useState('BDAY20');
  const [bdayPkgPerPerson, setBdayPkgPerPerson] = useState('250');
  const [bdayAskPreferredDate, setBdayAskPreferredDate] = useState(true);
  const [bdayPublishedNotice, setBdayPublishedNotice] = useState('');

  // Offer Builder state
  const [offerTitleAr, setOfferTitleAr] = useState('');
  const [offerTitleEn, setOfferTitleEn] = useState('');
  const [offerSubAr, setOfferSubAr] = useState('');
  const [offerPlacement, setOfferPlacement] = useState<MenuOffer['placement']>('top');
  const [offerAnim, setOfferAnim] = useState<MenuOffer['animation']>('marquee');
  const [offerBg, setOfferBg] = useState('#B45309');
  const [offerText, setOfferText] = useState('#FFFFFF');
  const [offerPromoCode, setOfferPromoCode] = useState('');
  const [offerDiscountPct, setOfferDiscountPct] = useState('10');
  const [offerBgImageUrl, setOfferBgImageUrl] = useState('');
  const [offerBgOpacity, setOfferBgOpacity] = useState(28);
  const [offerVideoUrl, setOfferVideoUrl] = useState('');
  const [offerAspectPreset, setOfferAspectPreset] = useState<MediaAspectPreset>('auto');
  const [offerCtaAr, setOfferCtaAr] = useState('استلام العرض / الهدية');
  const [offerCtaEn, setOfferCtaEn] = useState('Claim Gift / Offer');
  const [offerMarqueeDir, setOfferMarqueeDir] = useState<'auto' | 'rtl' | 'ltr'>('auto');
  const [offerRequireSignupCopy, setOfferRequireSignupCopy] = useState(true);
  const [previewOfferModal, setPreviewOfferModal] = useState<MenuOffer | null>(null);

  // Promo Code Builder state
  const [promoCode, setPromoCode] = useState('');
  const [promoType, setPromoType] = useState<RestaurantPromoCode['promoType']>('percent');
  const [promoValue, setPromoValue] = useState('10');
  const [promoMinOrder, setPromoMinOrder] = useState('100');

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      if (orderTypeFilter !== 'all' && c.preferredOrderType !== orderTypeFilter) return false;
      if (custSearch.trim()) {
        const q = custSearch.toLowerCase();
        return (
          c.fullName.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.address.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [custSearch, customers, orderTypeFilter]);

  const customerStats = useMemo(() => {
    const dineIn = customers.filter((c) => c.preferredOrderType === 'dine_in').length;
    const pickupDelivery = customers.length - dineIn;
    const claimedFirstPromo = customers.filter((c) => c.firstOrderDiscountUsed).length;
    return { total: customers.length, dineIn, pickupDelivery, claimedFirstPromo };
  }, [customers]);

  const upcomingBirthdays = useMemo(() => {
    const items: Array<{
      id: string;
      name: string;
      phone: string;
      kind: 'customer' | 'staff';
      birthDate: string;
      daysLeft: number;
      nearestBranchName: string;
    }> = [];

    for (const c of customers) {
      const d = daysUntilNextBirthday(c.birthDate);
      if (d !== null && d <= notifyDays) {
        const nearest = findNearestBranch(branches, c.address, c.branchName);
        items.push({
          id: `cust_${c.id}`,
          name: c.fullName,
          phone: c.phone,
          kind: 'customer',
          birthDate: c.birthDate || '',
          daysLeft: d,
          nearestBranchName: nearest ? (isEn ? nearest.nameEn : nearest.nameAr) : activeRestaurant.nameAr,
        });
      }
    }

    for (const s of staff) {
      if (!s.isActive || s.suspendedType) continue;
      const d = daysUntilNextBirthday(s.birthDate);
      if (d !== null && d <= notifyDays) {
        const br = branches.find((b) => b.id === s.branchId) || branches[0];
        items.push({
          id: `staff_${s.id}`,
          name: s.name,
          phone: s.phone,
          kind: 'staff',
          birthDate: s.birthDate || '',
          daysLeft: d,
          nearestBranchName: br ? (isEn ? br.nameEn : br.nameAr) : activeRestaurant.nameAr,
        });
      }
    }

    return items.sort((a, b) => a.daysLeft - b.daysLeft);
  }, [activeRestaurant.nameAr, branches, customers, isEn, notifyDays, staff]);

  const openBirthdayComposer = (entry: (typeof upcomingBirthdays)[number]) => {
    setBdayTarget({
      name: entry.name,
      phone: entry.phone,
      kind: entry.kind,
      nearestBranchName: entry.nearestBranchName,
      daysLeft: entry.daysLeft,
    });
    setBdayHeadline(
      isEn
        ? `Celebrate your Birthday at ${entry.nearestBranchName} with our VIP Birthday Table & Discount!`
        : `احتفل بعيد ميلادك معنا في ${entry.nearestBranchName} واستمتع بباقة الاحتفال والخصم الخاص!`,
    );
    setBdayPublishedNotice('');
  };

  const bdayMenuUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/m/${encodeURIComponent(activeRestaurant.slug)}`
      : '';

  const bdayWhatsAppUrl = bdayTarget
    ? buildWhatsAppShareUrl(
        bdayTarget.phone,
        buildBirthdayOfferWhatsAppText({
          restaurant: activeRestaurant,
          recipientName: bdayTarget.name,
          nearestBranchName: bdayTarget.nearestBranchName,
          offerHeadline: bdayHeadline,
          packagePricePerPerson: Number(bdayPkgPerPerson) || undefined,
          discountPercent: Number(bdayDiscountPct) || undefined,
          promoCode: bdayPromoCode.trim().toUpperCase() || undefined,
          askPreferredDate: bdayAskPreferredDate,
          menuUrl: bdayMenuUrl,
          lang,
        }),
      )
    : '#';

  const handlePublishTargetedBirthdayOffer = () => {
    if (!bdayTarget) return;
    addMenuOffer({
      titleAr: `🎂 تهنئة عيد ميلاد ${bdayTarget.name}`,
      titleEn: `🎂 Happy Birthday ${bdayTarget.name}`,
      subtitleAr: bdayHeadline,
      subtitleEn: bdayHeadline,
      placement: 'popup_welcome',
      animation: 'bounce',
      bgColor: '#B45309',
      textColor: '#FFFFFF',
      promoCode: bdayPromoCode.trim().toUpperCase() || undefined,
      discountPercent: Number(bdayDiscountPct) || undefined,
      targetPhone: bdayTarget.phone,
      packagePricePerPerson: Number(bdayPkgPerPerson) || undefined,
      askPreferredDate: bdayAskPreferredDate,
      isActive: true,
    });
    setBdayPublishedNotice(
      isEn
        ? `Targeted birthday offer published to ${bdayTarget.name}'s QR Menu!`
        : `تم تفعيل عرض عيد الميلاد الخاص لـ ${bdayTarget.name} على المنيو فوراً ✓`,
    );
  };

  const handleCreateOffer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerTitleAr.trim() && !offerTitleEn.trim()) return;
    addMenuOffer({
      titleAr: offerTitleAr.trim() || offerTitleEn.trim(),
      titleEn: offerTitleEn.trim() || offerTitleAr.trim(),
      subtitleAr: offerSubAr.trim(),
      subtitleEn: offerSubAr.trim(),
      placement: offerPlacement,
      animation: offerAnim,
      bgColor: offerBg,
      textColor: offerText,
      promoCode: offerPromoCode.trim().toUpperCase(),
      discountPercent: Number(offerDiscountPct) || 0,
      backgroundImageUrl: offerBgImageUrl.trim() || undefined,
      backgroundOpacity: offerBgOpacity,
      videoUrl: offerVideoUrl.trim() || undefined,
      aspectPreset: offerAspectPreset,
      ctaLabelAr: offerCtaAr.trim() || undefined,
      ctaLabelEn: offerCtaEn.trim() || undefined,
      marqueeDirection: offerMarqueeDir,
      requireSignupCopyFlow: offerRequireSignupCopy,
      isActive: true,
    });
    setOfferTitleAr('');
    setOfferTitleEn('');
    setOfferSubAr('');
    setOfferPromoCode('');
    setOfferBgImageUrl('');
    setOfferVideoUrl('');
  };

  const handleCreatePromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCode.trim()) return;
    addRestaurantPromo({
      code: promoCode.trim().toUpperCase(),
      promoType,
      value: Number(promoValue) || 0,
      minOrder: Number(promoMinOrder) || 0,
      isActive: true,
    });
    setPromoCode('');
  };

  const orderTypeLabel = (ot: OrderType) => {
    if (ot === 'dine_in') return isEn ? 'Dine-In' : 'صالة';
    if (ot === 'pickup') return isEn ? 'Pickup' : 'استلام';
    return isEn ? 'Delivery' : 'دليفري';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEn
              ? 'Registered Customers CRM & Menu Offers'
              : 'إدارة العملاء المسجلين وعروض المنيو وأكواد الخصم'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Track QR Menu customer signups, reorder history, animated promotional strips, and promo codes.'
              : 'متابعة العملاء المسجلين عبر رابط المنيو سواء صالة أو استلام أو دليفري مع إدارة العروض المتحركة.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSubTab('customers')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 ${
              subTab === 'customers'
                ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{isEn ? `Customers (${customers.length})` : `العملاء (${customers.length})`}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('offers')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 ${
              subTab === 'offers'
                ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isEn ? `Menu Offers (${menuOffers.length})` : `عروض المنيو (${menuOffers.length})`}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('promos')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 ${
              subTab === 'promos'
                ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>{isEn ? `Promo Codes (${restaurantPromos.length})` : `أكواد الخصم (${restaurantPromos.length})`}</span>
          </button>
        </div>
      </div>

      {/* CUSTOMERS CRM */}
      {subTab === 'customers' && (
        <div className="space-y-4">
          {/* Smart Birthday Radar (Customers & Staff) + Adjustable Lead Days */}
          <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Cake className="w-5 h-5 text-amber-500 shrink-0" />
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    {isEn
                      ? `Smart Upcoming Birthday Alerts (${upcomingBirthdays.length})`
                      : `تنبيهات أعياد الميلاد الذكية (العملاء والموظفون) (${upcomingBirthdays.length})`}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isEn
                      ? 'Automatically matches nearest branch and lets you send celebration packages & targeted menu offers.'
                      : 'يرشح أقرب فرع تلقائياً للعميل ويتيح لك إرسال باقة احتفال وعرض مخصص له على المنيو وواتساب.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <label className="text-slate-600 dark:text-slate-300 font-semibold">
                  {isEn ? 'Alert before (days):' : 'التنبيه قبل الميلاد بـ (أيام):'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={notifyDays}
                  onChange={(e) =>
                    updateRestaurant(activeRestaurant.id, {
                      birthdayNotifyDaysBefore: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-16 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-mono font-bold"
                />
              </div>
            </div>

            {upcomingBirthdays.length === 0 ? (
              <div className="text-xs text-slate-500">
                {isEn
                  ? `No upcoming birthdays in the next ${notifyDays} days.`
                  : `لا توجد أعياد ميلاد مسجلة خلال الـ ${notifyDays} أيام القادمة.`}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {upcomingBirthdays.map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl border border-amber-500/30 bg-white dark:bg-slate-900 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white truncate">
                        <span>{b.name}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-medium">
                          {b.kind === 'staff' ? (isEn ? 'Staff' : 'موظف') : isEn ? 'Guest' : 'عميل'}
                        </span>
                      </div>
                      <div className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                        {b.daysLeft === 0
                          ? isEn
                            ? 'Today! 🎉'
                            : 'اليوم! 🎉'
                          : isEn
                            ? `In ${b.daysLeft} days (${b.birthDate})`
                            : `بعد ${b.daysLeft} يوم (${b.birthDate})`}
                      </div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span>{b.nearestBranchName}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openBirthdayComposer(b)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-bold hover:opacity-90 flex items-center gap-1 shrink-0"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Celebrate' : 'عرض تهنئة'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-xs text-slate-500">{isEn ? 'Registered Guests' : 'إجمالي العملاء المسجلين'}</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{customerStats.total}</div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-xs text-slate-500">{isEn ? 'Dine-In Guests' : 'عملاء الصالة'}</div>
              <div className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {customerStats.dineIn}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-xs text-slate-500">{isEn ? 'Pickup / Delivery' : 'عملاء استلام ودليفري'}</div>
              <div className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {customerStats.pickupDelivery}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-xs text-slate-500">{isEn ? 'First-Order Used' : 'استفادوا بخصم الأول'}</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{customerStats.claimedFirstPromo}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                value={custSearch}
                onChange={(e) => setCustSearch(e.target.value)}
                placeholder={isEn ? 'Search name, phone, or address...' : 'ابحث بالاسم أو رقم الموبايل أو العنوان...'}
                className="w-full ps-8 pe-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <select
              value={orderTypeFilter}
              onChange={(e) => setOrderTypeFilter(e.target.value as 'all' | OrderType)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="all">{isEn ? 'All Order Types' : 'كل أنواع الطلبات'}</option>
              <option value="dine_in">{isEn ? 'Dine-In Only' : 'الصالة فقط'}</option>
              <option value="pickup">{isEn ? 'Pickup Only' : 'الاستلام فقط'}</option>
              <option value="delivery">{isEn ? 'Delivery Only' : 'الدليفري فقط'}</option>
            </select>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">{isEn ? 'Guest Name' : 'اسم العميل'}</th>
                    <th className="px-4 py-3 text-start font-medium">{isEn ? 'Phone' : 'رقم الهاتف'}</th>
                    <th className="px-4 py-3 text-start font-medium">{isEn ? 'Order Channel' : 'القناة المفضلة'}</th>
                    <th className="px-4 py-3 text-start font-medium">{isEn ? 'Orders' : 'الطلبات'}</th>
                    <th className="px-4 py-3 text-start font-medium">{isEn ? 'Favorites' : 'المفضلة'}</th>
                    <th className="px-4 py-3 text-end font-medium">{isEn ? 'WhatsApp' : 'تواصل'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredCustomers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        {isEn
                          ? 'No customers registered yet. Share your QR Menu link!'
                          : 'لا يوجد عملاء مسجلين مطابقين للبحث بعد. شارك رابط المنيو ليبدأ العملاء بالتسجيل.'}
                      </td>
                    </tr>
                  ) : (
                    filteredCustomers.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900 dark:text-white">{c.fullName}</div>
                          {c.address && (
                            <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                              {c.address}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono" dir="ltr">
                          {c.phone}
                        </td>
                        <td className="px-4 py-3 font-medium">
                          <div>{orderTypeLabel(c.preferredOrderType)}</div>
                          {c.birthDate && (
                            <div className="text-[10px] text-amber-600 dark:text-amber-400 font-mono">
                              🎂 {c.birthDate}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono font-bold tabular-nums">{c.totalOrders}</div>
                          <div className="text-[10px] text-slate-500 tabular-nums">
                            {isEn
                              ? `${c.dineInCount || 0}D · ${c.pickupCount || 0}P · ${c.deliveryCount || 0}Del`
                              : `صالة ${c.dineInCount || 0} · استلام ${c.pickupCount || 0} · دليفري ${c.deliveryCount || 0}`}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-rose-500">
                            <Heart className="w-3.5 h-3.5 fill-rose-500" />
                            {c.favoriteItemIds.length}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-end">
                          <a
                            href={buildWhatsAppShareUrl(
                              c.phone,
                              isEn
                                ? `Hello ${c.fullName}, special greetings from ${activeRestaurant.nameEn}!`
                                : `أهلاً بك ${c.fullName} من ${activeRestaurant.nameAr}!`,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-lg border border-emerald-600/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>{isEn ? 'WhatsApp' : 'واتساب'}</span>
                          </a>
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

      {/* ANIMATED MENU OFFERS BUILDER */}
      {subTab === 'offers' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateOffer}
            className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {isEn ? 'Offer Title (AR)' : 'عنوان العرض بالعربية'}
              </label>
              <input
                type="text"
                value={offerTitleAr}
                onChange={(e) => setOfferTitleAr(e.target.value)}
                placeholder="مثال: خصم 15% على الغداء"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {isEn ? 'Offer Title (EN)' : 'عنوان العرض بالإنجليزية'}
              </label>
              <input
                type="text"
                value={offerTitleEn}
                onChange={(e) => setOfferTitleEn(e.target.value)}
                placeholder="15% Lunch Special"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {isEn ? 'Placement' : 'مكان الظهور بالمنيو'}
              </label>
              <select
                value={offerPlacement}
                onChange={(e) => setOfferPlacement(e.target.value as MenuOffer['placement'])}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="top">{isEn ? 'Top Strip' : 'شريط أعلى الصفحة'}</option>
                <option value="above_grid">{isEn ? 'Above Menu Grid' : 'فوق قائمة الأطباق'}</option>
                <option value="below_grid">{isEn ? 'Below Menu Grid' : 'أسفل قائمة الأطباق'}</option>
                <option value="floating">{isEn ? 'Floating Corner Card' : 'بطاقة عائمة بالمنيو'}</option>
                <option value="in_feed">{isEn ? 'In-Feed Dish Grid Card' : 'بطاقة عرض داخل قائمة الأطباق'}</option>
                <option value="popup_welcome">{isEn ? 'Welcome Card Banner' : 'بطاقة ترحيب بالمنيو'}</option>
                <option value="fullscreen_splash">
                  {isEn ? 'Full-Screen Welcome Gift Splash' : 'شاشة عرض كاملة عند فتح المنيو (هدية + X)'}
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                {isEn ? 'Animation Style' : 'حركة الشريط'}
              </label>
              <select
                value={offerAnim}
                onChange={(e) => setOfferAnim(e.target.value as MenuOffer['animation'])}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="marquee">{isEn ? 'Scrolling Marquee' : 'شريط إخباري متحرك'}</option>
                <option value="orbit">{isEn ? 'Rotating Orbit Ring' : 'حلقة إضاءة دائرة (Orbit)'}</option>
                <option value="bounce">{isEn ? 'Gentle Bounce' : 'نبض وحركة ناعمة'}</option>
                <option value="fade">{isEn ? 'Fade Entrance' : 'ظهور متدرج'}</option>
                <option value="static">{isEn ? 'Static Banner' : 'ثابت بدون حركة'}</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-500 mb-1">
                {isEn ? 'Subtitle / Details' : 'وصف إضافي للعرض'}
              </label>
              <input
                type="text"
                value={offerSubAr}
                onChange={(e) => setOfferSubAr(e.target.value)}
                placeholder={isEn ? 'Valid on orders over 200 EGP' : 'ساري على الطلبات طوال اليوم'}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">{isEn ? 'Promo' : 'الكود'}</label>
                <input
                  type="text"
                  value={offerPromoCode}
                  onChange={(e) => setOfferPromoCode(e.target.value)}
                  placeholder="WELCOME10"
                  dir="ltr"
                  className="w-full px-2 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 uppercase"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">{isEn ? 'Bg' : 'الخلفية'}</label>
                <input
                  type="color"
                  value={offerBg}
                  onChange={(e) => setOfferBg(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">{isEn ? 'Text' : 'النص'}</label>
                <input
                  type="color"
                  value={offerText}
                  onChange={(e) => setOfferText(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                />
              </div>
            </div>

            <div className="flex items-end gap-2">
              <div className="w-20">
                <label className="block text-[11px] text-slate-500 mb-1">%</label>
                <input
                  type="number"
                  value={offerDiscountPct}
                  onChange={(e) => setOfferDiscountPct(e.target.value)}
                  className="w-full px-2 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <button
                type="submit"
                className="flex-1 px-3 py-2 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" />
                <span>{isEn ? 'Publish Offer' : 'نشر العرض'}</span>
              </button>
            </div>

            {/* Optional Translucent Background Photo, Opacity, Promo Video & CTA */}
            <div className="sm:col-span-2 lg:col-span-4 grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-amber-500" />
                    <span>{isEn ? 'Background Photo' : 'صورة خلفية العرض'}</span>
                  </span>
                  <span className="font-mono text-[11px] font-bold text-amber-600">{offerBgOpacity}%</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    dir="ltr"
                    value={offerBgImageUrl}
                    onChange={(e) => setOfferBgImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                  <label className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold cursor-pointer inline-flex items-center gap-1">
                    <Upload className="w-3 h-3" />
                    <span>{isEn ? 'Upload' : 'رفع'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        const uploaded = await uploadImageToSupabaseStorage(file, {
                          folder: 'offers',
                          restaurantId: activeRestaurant.id,
                          maxDimension: 1000,
                          quality: 0.8,
                        });
                        setOfferBgImageUrl(uploaded.url);
                      }}
                    />
                  </label>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={offerBgOpacity}
                  onChange={(e) => setOfferBgOpacity(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
                <span className="font-bold flex items-center gap-1.5">
                  <Film className="w-3.5 h-3.5 text-amber-500" />
                  <span>{isEn ? 'Optional Offer Video Link' : 'فيديو داخل العرض (اختياري)'}</span>
                </span>
                <input
                  type="text"
                  dir="ltr"
                  value={offerVideoUrl}
                  onChange={(e) => setOfferVideoUrl(e.target.value)}
                  placeholder="YouTube / TikTok / Facebook / MP4"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
                <select
                  value={offerAspectPreset}
                  onChange={(e) => setOfferAspectPreset(e.target.value as MediaAspectPreset)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="auto">{isEn ? 'Auto Aspect' : 'مقاس تلقائي'}</option>
                  <option value="16:9">16:9</option>
                  <option value="9:16">9:16</option>
                  <option value="4:5">4:5</option>
                  <option value="1:1">1:1</option>
                </select>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
                <span className="font-bold flex items-center gap-1.5">
                  <Gift className="w-3.5 h-3.5 text-amber-500" />
                  <span>{isEn ? 'Splash CTA Label' : 'نص زر استلام الهدية'}</span>
                </span>
                <input
                  type="text"
                  value={offerCtaAr}
                  onChange={(e) => setOfferCtaAr(e.target.value)}
                  placeholder="استلام العرض / الهدية"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={offerCtaEn}
                  onChange={(e) => setOfferCtaEn(e.target.value)}
                  placeholder="Claim Gift / Offer"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <div className="pt-1 space-y-1.5 border-t border-slate-200 dark:border-slate-800">
                  <select
                    value={offerMarqueeDir}
                    onChange={(e) => setOfferMarqueeDir(e.target.value as 'auto' | 'rtl' | 'ltr')}
                    className="w-full px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                  >
                    <option value="auto">{isEn ? 'Ticker Direction: Auto (Language)' : 'اتجاه الشريط: تلقائي حسب اللغة'}</option>
                    <option value="rtl">{isEn ? 'Ticker: Right to Left (Arabic)' : 'اتجاه الشريط: يمين لليسار (عربي)'}</option>
                    <option value="ltr">{isEn ? 'Ticker: Left to Right (English)' : 'اتجاه الشريط: يسار لليمين (إنجليزي)'}</option>
                  </select>
                  <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={offerRequireSignupCopy}
                      onChange={(e) => setOfferRequireSignupCopy(e.target.checked)}
                      className="accent-amber-500"
                    />
                    <span>
                      {isEn
                        ? 'Copy promo & auto-open guest signup to claim'
                        : 'نسخ الكود + توجيه للتسجيل لاستلام الهدية'}
                    </span>
                  </label>
                </div>
              </div>
            </div>
          </form>

          <div className="space-y-3">
            {menuOffers.map((o) => (
              <div
                key={o.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-lg shrink-0 flex items-center justify-center text-xs font-mono font-bold"
                    style={{ backgroundColor: o.bgColor, color: o.textColor }}
                  >
                    {o.discountPercent ? `${o.discountPercent}%` : '★'}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {isEn ? o.titleEn : o.titleAr}
                    </div>
                    <div className="text-xs text-slate-500">
                      {o.placement} · {o.animation} {o.promoCode ? `· ${o.promoCode}` : ''}
                      {o.marqueeDirection && o.marqueeDirection !== 'auto' ? ` · ${o.marqueeDirection.toUpperCase()}` : ''}
                      {o.requireSignupCopyFlow ? (isEn ? ' · Signup+Copy' : ' · نسخ+تسجيل') : ''}
                      {o.videoUrl ? (isEn ? ' · Video' : ' · فيديو') : ''}
                      {o.backgroundImageUrl ? (isEn ? ' · Bg Photo' : ' · صورة خلفية') : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewOfferModal(o)}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5 text-amber-500" />
                    <span>{isEn ? 'Preview' : 'معاينة'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMenuOffer(o.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                      o.isActive
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'border-slate-300 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {o.isActive ? (isEn ? 'Active' : 'مفعل') : isEn ? 'Paused' : 'متوقف'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMenuOffer(o.id)}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {previewOfferModal && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
              onClick={() => setPreviewOfferModal(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl shadow-2xl border border-white/20"
                style={{
                  backgroundColor: previewOfferModal.bgColor,
                  color: previewOfferModal.textColor,
                }}
              >
                {previewOfferModal.backgroundImageUrl && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-3xl"
                  >
                    <img
                      src={previewOfferModal.backgroundImageUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      style={{ opacity: (previewOfferModal.backgroundOpacity ?? 25) / 100 }}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="relative z-10 p-6 sm:p-7 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="px-3 py-1 rounded-xl bg-black/25 text-xs font-extrabold inline-flex items-center gap-1.5">
                      <Gift className="w-4 h-4" />
                      <span>{previewOfferModal.placement}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewOfferModal(null)}
                      className="p-2 rounded-xl bg-black/25 hover:bg-black/40"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <h3 className="text-xl font-extrabold">
                    {isEn ? previewOfferModal.titleEn : previewOfferModal.titleAr}
                  </h3>
                  {(previewOfferModal.subtitleAr || previewOfferModal.subtitleEn) && (
                    <p className="text-xs opacity-90">
                      {isEn ? previewOfferModal.subtitleEn : previewOfferModal.subtitleAr}
                    </p>
                  )}
                  {previewOfferModal.videoUrl && (
                    <SmartMediaFrame
                      url={previewOfferModal.videoUrl}
                      kindHint="video"
                      aspectPreset={previewOfferModal.aspectPreset || 'auto'}
                      stagedDelayMs={0}
                      lazyOnVisible={false}
                      title={isEn ? previewOfferModal.titleEn : previewOfferModal.titleAr}
                      isEn={isEn}
                    />
                  )}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/20">
                    {previewOfferModal.promoCode ? (
                      <span className="px-3 py-1.5 rounded-xl bg-black/25 font-mono text-xs font-bold">
                        {previewOfferModal.promoCode}
                      </span>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => setPreviewOfferModal(null)}
                      className="px-4 py-2 rounded-xl bg-white text-slate-950 text-xs font-extrabold"
                    >
                      {isEn
                        ? previewOfferModal.ctaLabelEn || 'Claim Offer'
                        : previewOfferModal.ctaLabelAr || 'استلام الهدية'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PROMO CODES MANAGER */}
      {subTab === 'promos' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreatePromo}
            className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-xs text-slate-500 mb-1">{isEn ? 'Promo Code' : 'كود الخصم'}</label>
              <input
                type="text"
                required
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="VIP15"
                dir="ltr"
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 uppercase"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">{isEn ? 'Discount Type' : 'نوع الخصم'}</label>
              <select
                value={promoType}
                onChange={(e) => setPromoType(e.target.value as RestaurantPromoCode['promoType'])}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="percent">{isEn ? 'Percentage (%)' : 'نسبة مئوية (%)'}</option>
                <option value="fixed">{isEn ? 'Fixed Amount' : 'مبلغ ثابت'}</option>
                <option value="free_delivery">{isEn ? 'Free Delivery' : 'توصيل مجاني'}</option>
                <option value="bogo">{isEn ? 'Buy 1 Get 1 (BOGO Gift)' : 'اشترِ ١ واحصل على ١ (هدية)'}</option>
                <option value="waive_service">{isEn ? 'Waive Service Charge' : 'إلغاء رسوم الخدمة'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">{isEn ? 'Value' : 'قيمة الخصم'}</label>
              <input
                type="number"
                min={0}
                value={promoValue}
                onChange={(e) => setPromoValue(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">{isEn ? 'Min Order' : 'الحد الأدنى للطلب'}</label>
              <input
                type="number"
                min={0}
                value={promoMinOrder}
                onChange={(e) => setPromoMinOrder(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" />
              <span>{isEn ? 'Create Code' : 'إضافة الكود'}</span>
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {restaurantPromos.map((p) => (
              <div
                key={p.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-mono font-bold text-sm text-amber-600 dark:text-amber-400">
                    {p.code}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {p.promoType === 'percent'
                      ? `${p.value}% OFF`
                      : p.promoType === 'fixed'
                        ? `-${p.value} ${activeRestaurant.currency}`
                        : p.promoType === 'free_delivery'
                          ? isEn
                            ? 'Free Delivery'
                            : 'توصيل مجاني'
                          : p.promoType === 'bogo'
                            ? isEn
                              ? 'Buy 1 Get 1'
                              : '١ + ١ هدية'
                            : isEn
                              ? 'Free Service'
                              : 'إلغاء الخدمة'}{' '}
                    · {isEn ? `Min ${p.minOrder}` : `حد أدنى ${p.minOrder}`}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleRestaurantPromo(p.id)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border ${
                      p.isActive
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'border-slate-300 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {p.isActive ? (isEn ? 'On' : 'نشط') : isEn ? 'Off' : 'معطل'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteRestaurantPromo(p.id)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Birthday Celebration Package & Discount Composer Modal */}
      {bdayTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
          onClick={() => setBdayTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Cake className="w-5 h-5 text-amber-500" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {isEn ? `Birthday Offer — ${bdayTarget.name}` : `تجهيز عرض عيد ميلاد — ${bdayTarget.name}`}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isEn ? 'Suggested Nearest Branch:' : 'أقرب فرع مقترح تلقائياً:'}{' '}
                    <strong>{bdayTarget.nearestBranchName}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBdayTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-slate-500 mb-1">
                  {isEn ? 'Celebration Message' : 'رسالة التهنئة والعرض'}
                </label>
                <textarea
                  rows={2}
                  value={bdayHeadline}
                  onChange={(e) => setBdayHeadline(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-slate-500 mb-1">{isEn ? 'Discount %' : 'خصم %'}</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={bdayDiscountPct}
                    onChange={(e) => setBdayDiscountPct(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">{isEn ? 'Promo Code' : 'كود الخصم'}</label>
                  <input
                    type="text"
                    value={bdayPromoCode}
                    onChange={(e) => setBdayPromoCode(e.target.value)}
                    dir="ltr"
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? `Group Pkg / Person (${activeRestaurant.currency})` : `باقة الفرد (${activeRestaurant.currency})`}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={bdayPkgPerPerson}
                    onChange={(e) => setBdayPkgPerPerson(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bdayAskPreferredDate}
                  onChange={(e) => setBdayAskPreferredDate(e.target.checked)}
                />
                <span>
                  {isEn
                    ? 'Ask guest to reply with their preferred celebration day & party size'
                    : 'اطلب من العميل اختيار اليوم المناسب وعدد الضيوف لتجهيز طاولة الاحتفال'}
                </span>
              </label>

              {bdayPublishedNotice && (
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-semibold">
                  {bdayPublishedNotice}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={handlePublishTargetedBirthdayOffer}
                className="py-2.5 px-3 rounded-xl bg-amber-500 text-slate-950 font-bold hover:opacity-90 flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isEn ? 'Show Offer in Customer Menu' : 'تفعيل العرض داخل منيو العميل'}</span>
              </button>
              <a
                href={bdayWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2.5 px-3 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{isEn ? 'Send via WhatsApp' : 'إرسال التهنئة والباقة واتساب'}</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
