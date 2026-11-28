import { useMemo, useState } from 'react';
import {
  ExternalLink,
  Heart,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { buildWhatsAppShareUrl } from '../../lib/thermalPrinter';
import { MenuOffer, OrderType, RestaurantPromoCode } from '../../types/soufra';

export function CustomersOffersTab() {
  const {
    lang,
    activeRestaurant,
    customers,
    menuOffers,
    restaurantPromos,
    addMenuOffer,
    toggleMenuOffer,
    deleteMenuOffer,
    addRestaurantPromo,
    toggleRestaurantPromo,
    deleteRestaurantPromo,
  } = useApp();
  const isEn = lang === 'en';

  const [subTab, setSubTab] = useState<'customers' | 'offers' | 'promos'>('customers');
  const [custSearch, setCustSearch] = useState('');
  const [orderTypeFilter, setOrderTypeFilter] = useState<'all' | OrderType>('all');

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
      isActive: true,
    });
    setOfferTitleAr('');
    setOfferTitleEn('');
    setOfferSubAr('');
    setOfferPromoCode('');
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
                          {orderTypeLabel(c.preferredOrderType)}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold tabular-nums">
                          {c.totalOrders}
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
                <option value="popup_welcome">{isEn ? 'Welcome Card Banner' : 'بطاقة ترحيب بالمنيو'}</option>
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
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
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
    </div>
  );
}
