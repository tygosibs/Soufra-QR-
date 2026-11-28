import { useMemo, useState } from 'react';
import { ShoppingBag, Bell, CheckCircle2, Send, X, ExternalLink, Sun, Moon, MapPin } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { INITIAL_CATEGORIES, INITIAL_MENU_ITEMS } from '../../data/seedStore';
import { MENU_THEMES } from '../../data/themes';
import { buildWhatsAppReceiptText, buildWhatsAppShareUrl } from '../../lib/thermalPrinter';
import { BuiltinThemeId, MenuItem, OrderType } from '../../types/soufra';
import { CartEntry, MenuThemeLayouts } from './MenuThemeLayouts';

interface PublicQrMenuViewProps {
  initialTable?: string;
  initialHall?: string;
}

export function PublicQrMenuView({
  initialTable = 'T-01',
  initialHall = 'Main Dining',
}: PublicQrMenuViewProps) {
  const {
    lang,
    isRtl,
    platformConfig,
    activeRestaurant,
    categories: tenantCategories,
    menuItems: tenantMenuItems,
    submitOrder,
    createServiceCall,
    updateThemeSettings,
    setActiveBranchId,
  } = useApp();
  const isEn = lang === 'en';

  const categories =
    tenantCategories.length > 0
      ? tenantCategories
      : INITIAL_CATEGORIES.filter((c) => c.restaurantId === 'rest_saffron');
  const menuItems =
    tenantMenuItems.length > 0
      ? tenantMenuItems
      : INITIAL_MENU_ITEMS.filter((m) => m.restaurantId === 'rest_saffron');

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [modalItem, setModalItem] = useState<MenuItem | null>(null);
  const [selectedSizeIdx, setSelectedSizeIdx] = useState<number>(0);
  const [selectedAddons, setSelectedAddons] = useState<number[]>([]);
  const [itemNotes, setItemNotes] = useState('');

  const [orderType, setOrderType] = useState<OrderType>('dine_in');
  const [tableNumber, setTableNumber] = useState(initialTable);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('201012345678');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [placedOrderNumber, setPlacedOrderNumber] = useState<string>('');
  const [placedShareUrl, setPlacedShareUrl] = useState<string>('');
  const [serviceToast, setServiceToast] = useState<string>('');

  const activeThemeMeta =
    MENU_THEMES.find((t) => t.id === activeRestaurant.activeTheme) || MENU_THEMES[0];

  const availableThemes = useMemo(() => {
    const ordered = platformConfig.themeOrder
      .map((id) => MENU_THEMES.find((t) => t.id === id))
      .filter(
        (t): t is NonNullable<typeof t> =>
          Boolean(t && !platformConfig.disabledThemes.includes(t.id)),
      );
    return ordered.length > 0 ? ordered : MENU_THEMES;
  }, [platformConfig.themeOrder, platformConfig.disabledThemes]);

  const isDarkView =
    activeRestaurant.colorMode === 'dark'
      ? true
      : activeRestaurant.colorMode === 'light'
        ? false
        : activeThemeMeta.isDark;

  const accentColor = activeRestaurant.primaryColor || activeThemeMeta.recommendedColor;
  const activeBranch =
    activeRestaurant.branches?.find((b) => b.id === activeRestaurant.activeBranchId) ||
    activeRestaurant.branches?.[0];

  const availableItems = useMemo(
    () => menuItems.filter((item) => item.isAvailable),
    [menuItems],
  );

  const visibleItems = useMemo(() => {
    return availableItems.filter((item) => {
      if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.nameAr.toLowerCase().includes(q) ||
          item.nameEn.toLowerCase().includes(q) ||
          item.descriptionEn.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [availableItems, searchQuery, selectedCategory]);

  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);
  const cartSubtotal = cart.reduce((s, c) => s + c.unitPrice * c.quantity, 0);

  const quickAddToCart = (item: MenuItem) => {
    const key = `${item.id}_default`;
    setCart((prev) => {
      const found = prev.find((e) => e.key === key);
      if (found) {
        return prev.map((e) => (e.key === key ? { ...e, quantity: e.quantity + 1 } : e));
      }
      return [
        ...prev,
        {
          key,
          item,
          addonNames: [],
          unitPrice: item.basePrice,
          quantity: 1,
        },
      ];
    });
  };

  const decrementQuickCart = (itemId: string) => {
    const key = `${itemId}_default`;
    setCart((prev) =>
      prev
        .map((e) => (e.key === key ? { ...e, quantity: e.quantity - 1 } : e))
        .filter((e) => e.quantity > 0),
    );
  };

  const openCustomizeModal = (item: MenuItem) => {
    setModalItem(item);
    setSelectedSizeIdx(0);
    setSelectedAddons([]);
    setItemNotes('');
  };

  const confirmModalAdd = () => {
    if (!modalItem) return;
    const size = modalItem.sizes[selectedSizeIdx];
    const addons = selectedAddons.map((idx) => modalItem.addons[idx]).filter(Boolean);
    const unitPrice =
      (size ? size.price : modalItem.basePrice) + addons.reduce((s, a) => s + a.price, 0);
    const sizeName = size ? (isEn ? size.nameEn : size.nameAr) : undefined;
    const addonNames = addons.map((a) => (isEn ? a.nameEn : a.nameAr));
    const key = `${modalItem.id}_${sizeName || 'std'}_${addonNames.join(',')}_${itemNotes}`;

    setCart((prev) => [
      ...prev,
      { key, item: modalItem, sizeName, addonNames, unitPrice, quantity: 1, notes: itemNotes },
    ]);
    setModalItem(null);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      const order = await submitOrder({
        restaurantId: activeRestaurant.id,
        customerName: customerName.trim() || (isEn ? 'Table Guest' : 'ضيف الطاولة'),
        customerPhone: customerPhone.trim(),
        orderType,
        hallName: orderType === 'dine_in' ? initialHall : undefined,
        tableNumber: orderType === 'dine_in' ? tableNumber : undefined,
        deliveryAddress: orderType === 'delivery' ? deliveryAddress : undefined,
        items: cart.map((c) => ({
          menuItem: c.item,
          quantity: c.quantity,
          sizeName: c.sizeName,
          addonNames: c.addonNames,
          unitPrice: c.unitPrice,
          notes: c.notes,
        })),
      });
      const targetPhone =
        activeRestaurant.whatsappConfig.sharePhone || activeRestaurant.whatsappNumber || '';
      const receiptText = buildWhatsAppReceiptText(restSafeOrder(order), order, lang);
      setPlacedShareUrl(buildWhatsAppShareUrl(targetPhone, receiptText));
      setPlacedOrderNumber(order.orderNumber);
      setCart([]);
      setCartOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const restSafeOrder = (_order: unknown) => activeRestaurant;

  const triggerServiceCall = (type: 'call_waiter' | 'request_bill_card') => {
    createServiceCall({
      restaurantId: activeRestaurant.id,
      hallName: initialHall,
      tableNumber,
      guestName: customerName || (isEn ? 'Guest' : 'ضيف'),
      callType: type,
    });
    setServiceToast(
      type === 'call_waiter'
        ? isEn
          ? `Waiter notified for Table ${tableNumber}`
          : `تم استدعاء الكابتن لطاولة ${tableNumber}`
        : isEn
          ? `Bill requested for Table ${tableNumber}`
          : `تم طلب الشيك لطاولة ${tableNumber}`,
    );
    setTimeout(() => setServiceToast(''), 3500);
  };

  return (
    <div
      className="min-h-screen transition-colors pb-16"
      style={{
        backgroundColor: isDarkView
          ? activeThemeMeta.isDark
            ? activeThemeMeta.bgPreview
            : '#0B1120'
          : activeThemeMeta.isDark
            ? '#F8FAFC'
            : activeThemeMeta.bgPreview,
        color: isDarkView ? '#F8FAFC' : '#0F172A',
      }}
    >
      <div className="max-w-5xl mx-auto px-4 pt-6 space-y-5">
        {/* Restaurant Header + Live Theme Switcher */}
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-black/10 dark:border-white/10 shadow-sm"
          style={{
            backgroundColor: isDarkView
              ? activeThemeMeta.isDark
                ? activeThemeMeta.cardPreview
                : '#0F172A'
              : activeThemeMeta.isDark
                ? '#FFFFFF'
                : activeThemeMeta.cardPreview,
            color: isDarkView ? '#F8FAFC' : '#0F172A',
          }}
        >
          <div className="flex items-center gap-3.5">
            <img
              src={activeRestaurant.logoUrl}
              alt={activeRestaurant.nameEn}
              className="w-14 h-14 rounded-xl object-cover shrink-0"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs opacity-80">
                {activeRestaurant.facilityCode && (
                  <span
                    className="px-2 py-0.5 rounded font-mono font-bold text-[10px] text-white"
                    style={{ backgroundColor: accentColor }}
                    dir="ltr"
                  >
                    {activeRestaurant.facilityCode}
                  </span>
                )}
                <span>{isEn ? activeThemeMeta.nameEn : activeThemeMeta.nameAr}</span>
                <span>· {isEn ? `Table ${tableNumber}` : `طاولة ${tableNumber}`}</span>
              </div>
              <h1 className="text-xl font-bold">
                {isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs opacity-80">
                <span>{isEn ? activeRestaurant.taglineEn : activeRestaurant.taglineAr}</span>
                {activeBranch && (
                  <span className="inline-flex items-center gap-1 opacity-90">
                    <MapPin className="w-3 h-3" />
                    {isEn ? activeBranch.nameEn : activeBranch.nameAr}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeRestaurant.branches && activeRestaurant.branches.length > 1 && (
              <select
                value={activeBranch?.id || ''}
                onChange={(e) => setActiveBranchId(e.target.value)}
                aria-label="Branch selector"
                className="px-2.5 py-2 text-xs rounded-lg border border-slate-300/40 bg-black/5 dark:bg-white/10 font-medium"
              >
                {activeRestaurant.branches
                  .filter((b) => b.isActive)
                  .map((b) => (
                    <option key={b.id} value={b.id} className="text-slate-900">
                      {isEn ? b.nameEn : b.nameAr}
                    </option>
                  ))}
              </select>
            )}

            <select
              value={activeRestaurant.activeTheme}
              onChange={(e) => {
                const nextId = e.target.value as BuiltinThemeId;
                const found = MENU_THEMES.find((t) => t.id === nextId);
                updateThemeSettings(
                  nextId,
                  found?.recommendedColor || activeRestaurant.primaryColor,
                  found?.isDark ? 'dark' : 'light',
                  activeRestaurant.menuColumns,
                );
              }}
              aria-label="Theme preview switcher"
              className="px-3 py-2 text-xs rounded-lg border border-slate-300/40 bg-black/5 dark:bg-white/10 font-medium"
            >
              {availableThemes.map((t) => (
                <option key={t.id} value={t.id} className="text-slate-900">
                  #{t.number} · {isEn ? t.nameEn : t.nameAr}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                updateThemeSettings(
                  activeRestaurant.activeTheme,
                  accentColor,
                  isDarkView ? 'light' : 'dark',
                  activeRestaurant.menuColumns,
                )
              }
              title={isEn ? 'Toggle Light / Dark Menu Mode' : 'تبديل الوضع الفاتح / الداكن للمنيو'}
              className="p-2 rounded-lg border border-slate-300/40 hover:opacity-80"
            >
              {isDarkView ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="hidden sm:flex items-center rounded-lg border border-slate-300/40 overflow-hidden text-[11px] font-mono">
              {([1, 2, 3] as const).map((cols) => (
                <button
                  key={cols}
                  type="button"
                  onClick={() =>
                    updateThemeSettings(
                      activeRestaurant.activeTheme,
                      accentColor,
                      activeRestaurant.colorMode,
                      cols,
                    )
                  }
                  className={`px-2 py-1.5 font-bold ${
                    activeRestaurant.menuColumns === cols ? 'text-white' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={activeRestaurant.menuColumns === cols ? { backgroundColor: accentColor } : undefined}
                >
                  {cols}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => triggerServiceCall('call_waiter')}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300/40 hover:opacity-80 flex items-center gap-1.5"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{isEn ? 'Call Waiter' : 'نداء الكابتن'}</span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="px-4 py-2 text-xs font-semibold rounded-lg text-white flex items-center gap-2 shadow-sm"
              style={{ backgroundColor: accentColor }}
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">
                {isEn ? 'Cart' : 'السلة'} ({cartCount})
              </span>
            </button>
          </div>
        </div>

        {serviceToast && (
          <div className="p-3 rounded-xl bg-emerald-600 text-white text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{serviceToast}</span>
          </div>
        )}

        {placedOrderNumber && (
          <div className="p-4 rounded-xl bg-emerald-600 text-white text-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? `Order #${placedOrderNumber} confirmed & routed to Kitchen Stations!`
                  : `تم تأكيد الطلب #${placedOrderNumber} وإرساله مباشرة لأقسام المطبخ!`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {placedShareUrl && (
                <a
                  href={placedShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-white text-emerald-700 font-bold inline-flex items-center gap-1.5 hover:opacity-90"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Send Order via WhatsApp' : 'مشاركة الطلب عبر واتساب'}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setPlacedOrderNumber('')}
                className="underline opacity-90"
              >
                {isEn ? 'Dismiss' : 'إخفاء'}
              </button>
            </div>
          </div>
        )}

        {/* Distinct Theme Layout Renderer */}
        <MenuThemeLayouts
          themeId={activeRestaurant.activeTheme}
          restaurant={activeRestaurant}
          categories={categories}
          items={visibleItems}
          allItems={availableItems}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          cart={cart}
          cartCount={cartCount}
          cartSubtotal={cartSubtotal}
          onQuickAdd={quickAddToCart}
          onQuickDecrement={decrementQuickCart}
          onOpenCustomize={openCustomizeModal}
          onOpenCart={() => setCartOpen(true)}
          isEn={isEn}
          isRtl={isRtl}
        />
      </div>

      {/* Item Customization Modal */}
      {modalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {isEn ? modalItem.nameEn : modalItem.nameAr}
              </h3>
              <button
                type="button"
                onClick={() => setModalItem(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalItem.sizes.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500">
                  {isEn ? 'Choose Size' : 'اختر الحجم'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {modalItem.sizes.map((sz, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedSizeIdx(idx)}
                      className={`p-2.5 text-xs rounded-lg border text-start ${
                        selectedSizeIdx === idx
                          ? 'border-amber-500 bg-amber-500/10 font-semibold'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div>{isEn ? sz.nameEn : sz.nameAr}</div>
                      <div className="font-mono text-amber-600 dark:text-amber-400">
                        {sz.price} {activeRestaurant.currency}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {modalItem.addons.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500">
                  {isEn ? 'Optional Addons' : 'إضافات اختيارية'}
                </div>
                {modalItem.addons.map((ad, idx) => (
                  <label
                    key={idx}
                    className="flex items-center justify-between text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer"
                  >
                    <span>{isEn ? ad.nameEn : ad.nameAr}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono">+{ad.price}</span>
                      <input
                        type="checkbox"
                        checked={selectedAddons.includes(idx)}
                        onChange={(e) =>
                          setSelectedAddons((prev) =>
                            e.target.checked ? [...prev, idx] : prev.filter((i) => i !== idx),
                          )
                        }
                      />
                    </div>
                  </label>
                ))}
              </div>
            )}

            <input
              type="text"
              value={itemNotes}
              onChange={(e) => setItemNotes(e.target.value)}
              placeholder={isEn ? 'Kitchen note...' : 'ملاحظة للمطبخ...'}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />

            <button
              type="button"
              onClick={confirmModalAdd}
              className="w-full py-2.5 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:opacity-90"
            >
              {isEn ? 'Add to Cart' : 'إضافة للطلب'}
            </button>
          </div>
        </div>
      )}

      {/* Cart & Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md h-full bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-5 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-base font-bold">
                  {isEn ? 'Your Order Cart' : 'سلة الطلبات'} ({cartCount})
                </h3>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {cart.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  {isEn ? 'Your cart is empty.' : 'السلة فارغة حالياً.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {cart.map((entry) => (
                    <div
                      key={entry.key}
                      className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800 text-xs"
                    >
                      <div>
                        <div className="font-semibold">
                          {entry.quantity}x {isEn ? entry.item.nameEn : entry.item.nameAr}
                        </div>
                        {entry.sizeName && (
                          <div className="text-slate-500">{entry.sizeName}</div>
                        )}
                      </div>
                      <span className="font-mono font-semibold tabular-nums">
                        {(entry.unitPrice * entry.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <form
                onSubmit={handlePlaceOrder}
                className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="grid grid-cols-3 gap-1.5 text-xs">
                  {(['dine_in', 'pickup', 'delivery'] as const).map((ot) => (
                    <button
                      key={ot}
                      type="button"
                      onClick={() => setOrderType(ot)}
                      className={`py-2 rounded-lg border font-medium ${
                        orderType === ot
                          ? 'border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {ot === 'dine_in'
                        ? isEn
                          ? 'Dine In'
                          : 'صالة'
                        : ot === 'pickup'
                          ? isEn
                            ? 'Pickup'
                            : 'استلام'
                          : isEn
                            ? 'Delivery'
                            : 'دليفري'}
                    </button>
                  ))}
                </div>

                {orderType === 'dine_in' && (
                  <input
                    type="text"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder={isEn ? 'Table Number' : 'رقم الطاولة'}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                )}

                {orderType === 'delivery' && (
                  <input
                    type="text"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder={isEn ? 'Delivery Address' : 'عنوان التوصيل'}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                )}

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={isEn ? 'Your Name' : 'الاسم'}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder={isEn ? 'WhatsApp Phone' : 'رقم واتساب للفاتورة'}
                    dir="ltr"
                    className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </div>

                <div className="flex items-center justify-between text-sm font-bold pt-1">
                  <span>{isEn ? 'Subtotal' : 'الإجمالي الفرعي'}</span>
                  <span className="font-mono tabular-nums">
                    {cartSubtotal.toFixed(2)} {activeRestaurant.currency}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {submitting
                      ? isEn
                        ? 'Sending...'
                        : 'جارٍ الإرسال...'
                      : isEn
                        ? 'Confirm Order & Prepare WhatsApp Share'
                        : 'تأكيد الطلب وتجهيز مشاركة واتساب'}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
