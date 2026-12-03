import { useMemo, useState } from 'react';
import {
  Banknote,
  Calculator,
  CheckCircle2,
  CreditCard,
  Lock,
  MessageSquare,
  Plus,
  Printer,
  Receipt,
  Search,
  ShoppingBag,
  Split,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { createDefaultWorkShifts, useApp } from '../../contexts/AppContext';
import {
  buildCustomerReceiptTicket,
  buildWhatsAppReceiptText,
  buildWhatsAppShareUrl,
  FormattedTicket,
} from '../../lib/thermalPrinter';
import { MenuItem, Order, OrderItem, OrderType, PaymentMethod, RestaurantTable } from '../../types/soufra';
import { FloorDotMapBoard } from '../floor/FloorDotMapBoard';
import { NotificationCenterBar } from '../NotificationCenterBar';
import { ThermalTicketModal } from '../ThermalTicketModal';

type CashierTab = 'floor_checks' | 'quick_pos' | 'drawer_shift';

export function CashierPosScreen() {
  const {
    lang,
    activeRestaurant,
    activeStaffUser,
    halls,
    tables,
    categories,
    menuItems,
    orders,
    shifts,
    drawerExpenses,
    restaurantPromos,
    submitOrder,
    settleOrder,
    editOpenOrderWithReason,
    openShift,
    closeShift,
    addDrawerExpense,
    enqueueThermalPrintJob,
    sendWhatsAppMessage,
  } = useApp();
  const isEn = lang === 'en';
  const actorName = activeStaffUser?.name || (isEn ? 'Cashier' : 'الكاشير');

  const [subTab, setSubTab] = useState<CashierTab>('floor_checks');
  const [selectedHallFilter, setSelectedHallFilter] = useState<string>('all');
  const [toast, setToast] = useState('');
  const [ticketModal, setTicketModal] = useState<FormattedTicket | null>(null);

  // Settlement modal state
  const [settlingOrder, setSettlingOrder] = useState<Order | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [cashReceivedInput, setCashReceivedInput] = useState<string>('');
  const [splitCashInput, setSplitCashInput] = useState<string>('');

  // Edit / Cancel open order with mandatory written reason
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editItemsDraft, setEditItemsDraft] = useState<OrderItem[]>([]);
  const [editDiscountDraft, setEditDiscountDraft] = useState<string>('0');
  const [editReason, setEditReason] = useState<string>('');
  const [editError, setEditError] = useState<string>('');

  // Quick POS state
  const [posOrderType, setPosOrderType] = useState<OrderType>('pickup');
  const [posCustomerName, setPosCustomerName] = useState('');
  const [posCustomerPhone, setPosCustomerPhone] = useState('');
  const [posAddress, setPosAddress] = useState('');
  const [posTableNo, setPosTableNo] = useState('');
  const [posPromoCode, setPosPromoCode] = useState('');
  const [posSearch, setPosSearch] = useState('');
  const [posCategory, setPosCategory] = useState('all');
  const [posCart, setPosCart] = useState<
    Array<{
      key: string;
      menuItem: MenuItem;
      quantity: number;
      sizeName?: string;
      unitPrice: number;
    }>
  >([]);
  const [posSubmitting, setPosSubmitting] = useState(false);

  // Drawer & Shift state
  const branches = activeRestaurant.branches || [];
  const activeBranch =
    branches.find((b) => b.id === activeRestaurant.activeBranchId) || branches[0];
  const shiftSlots =
    activeBranch?.shifts && activeBranch.shifts.length > 0
      ? activeBranch.shifts
      : createDefaultWorkShifts(3);

  const openShiftRec = shifts.find((s) => s.status === 'open') || null;
  const [newFloatInput, setNewFloatInput] = useState('1000');
  const [newSlotName, setNewSlotName] = useState(shiftSlots[0]?.nameAr || 'الوردية الصباحية');
  const [closeActualCash, setCloseActualCash] = useState('');
  const [expenseAmt, setExpenseAmt] = useState('');
  const [expenseDesc, setExpenseDesc] = useState('');

  const openOrders = useMemo(
    () => orders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled'),
    [orders],
  );
  const recentClosedOrders = useMemo(
    () => orders.filter((o) => o.status === 'completed').slice(0, 12),
    [orders],
  );

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  // Settlement 5-EGP Rounding Preview
  const cashDueAmount = useMemo(() => {
    if (!settlingOrder) return 0;
    if (payMethod === 'visa') return 0;
    if (payMethod === 'split') {
      return Math.min(settlingOrder.total, Math.max(0, Number(splitCashInput) || 0));
    }
    return settlingOrder.total;
  }, [settlingOrder, payMethod, splitCashInput]);

  const cashRoundingPreview = useMemo(() => {
    const received = Number(cashReceivedInput) || cashDueAmount;
    const rawChange = Math.max(0, Number((received - cashDueAmount).toFixed(2)));
    const changeGiven = Math.floor(rawChange / 5) * 5;
    const changeRoundingDiff = Number((rawChange - changeGiven).toFixed(2));
    return { received, rawChange, changeGiven, changeRoundingDiff };
  }, [cashDueAmount, cashReceivedInput]);

  const openSettleDialog = (order: Order) => {
    setSettlingOrder(order);
    setPayMethod('cash');
    setCashReceivedInput(String(Math.ceil(order.total)));
    setSplitCashInput(String(Math.round(order.total / 2)));
  };

  const handleConfirmSettle = () => {
    if (!settlingOrder) return;
    if (payMethod === 'cash') {
      settleOrder(settlingOrder.id, 'cash', {
        cashReceived: Math.max(cashDueAmount, Number(cashReceivedInput) || cashDueAmount),
        actorName,
      });
    } else if (payMethod === 'visa') {
      settleOrder(settlingOrder.id, 'visa', { actorName });
    } else {
      const cashAmt = Math.min(settlingOrder.total, Math.max(0, Number(splitCashInput) || 0));
      const visaAmt = Math.max(0, Number((settlingOrder.total - cashAmt).toFixed(2)));
      settleOrder(settlingOrder.id, 'split', {
        cashAmount: cashAmt,
        visaAmount: visaAmt,
        cashReceived: Math.max(cashAmt, Number(cashReceivedInput) || cashAmt),
        actorName,
      });
    }
    showNotice(
      isEn
        ? `Check #${settlingOrder.orderNumber} settled and locked cleanly.`
        : `تم إغلاق وتحصيل الشيك #${settlingOrder.orderNumber} وتفريغ الطاولة بنجاح ✓`,
    );
    setSettlingOrder(null);
  };

  const openEditDialog = (order: Order) => {
    setEditingOrder(order);
    setEditItemsDraft(order.items.map((i) => ({ ...i })));
    setEditDiscountDraft(String(order.discountAmount || 0));
    setEditReason('');
    setEditError('');
  };

  const handleApplyOrderEdit = (cancelWholeOrder: boolean) => {
    if (!editingOrder) return;
    if (!editReason.trim()) {
      setEditError(
        isEn
          ? 'Please write a clear reason before saving or cancelling.'
          : 'يجب كتابة سبب التعديل أو الإلغاء إجبارياً لحفظه في سجل الرقابة.',
      );
      return;
    }

    const ok = editOpenOrderWithReason(editingOrder.id, {
      items: cancelWholeOrder ? undefined : editItemsDraft,
      discountAmount: Number(editDiscountDraft) || 0,
      cancelOrder: cancelWholeOrder,
      reason: editReason.trim(),
      actorName,
    });
    if (!ok) {
      setEditError(
        isEn
          ? 'Could not apply edit (check may be closed or reason missing).'
          : 'تعذر التعديل — الشيك مغلق أو ينقصه سبب التعديل.',
      );
      return;
    }
    showNotice(
      cancelWholeOrder
        ? isEn
          ? `Order #${editingOrder.orderNumber} cancelled.`
          : `تم إلغاء الطلب #${editingOrder.orderNumber} وتوثيق السبب.`
        : isEn
          ? `Order #${editingOrder.orderNumber} updated.`
          : `تم تعديل الشيك #${editingOrder.orderNumber} وتوثيق السبب.`,
    );
    setEditingOrder(null);
  };

  const handleTableSelectFromMap = (table: RestaurantTable, activeOrders: Order[]) => {
    if (activeOrders.length > 0) {
      openSettleDialog(activeOrders[0]);
      return;
    }
    setPosOrderType('dine_in');
    setPosTableNo(table.tableNumber);
    setSubTab('quick_pos');
  };

  const posFilteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      if (!item.isAvailable || item.isHidden) return false;
      if (posCategory !== 'all' && item.categoryId !== posCategory) return false;
      if (posSearch.trim()) {
        const q = posSearch.trim().toLowerCase();
        return item.nameAr.toLowerCase().includes(q) || item.nameEn.toLowerCase().includes(q);
      }
      return true;
    });
  }, [menuItems, posCategory, posSearch]);

  const posSubtotal = posCart.reduce((s, c) => s + c.unitPrice * c.quantity, 0);
  const matchedPromo = restaurantPromos.find(
    (p) => p.isActive && p.code.toUpperCase() === posPromoCode.trim().toUpperCase(),
  );
  const posDiscount = matchedPromo
    ? matchedPromo.promoType === 'percent'
      ? Number(((posSubtotal * matchedPromo.value) / 100).toFixed(2))
      : matchedPromo.promoType === 'fixed'
        ? Math.min(posSubtotal, matchedPromo.value)
        : 0
    : 0;

  const handleSubmitQuickPos = async () => {
    if (posCart.length === 0 || posSubmitting) return;
    setPosSubmitting(true);
    try {
      const order = await submitOrder({
        restaurantId: activeRestaurant.id,
        customerName: posCustomerName.trim() || (isEn ? 'Walk-in Guest' : 'عميل كاشير'),
        customerPhone: posCustomerPhone.trim(),
        orderType: posOrderType,
        branchId: activeBranch?.id,
        branchName: activeBranch ? (isEn ? activeBranch.nameEn : activeBranch.nameAr) : undefined,
        tableNumber: posOrderType === 'dine_in' ? posTableNo.trim() || 'T-01' : undefined,
        deliveryAddress: posOrderType === 'delivery' ? posAddress.trim() : undefined,
        discountAmount: posDiscount,
        promoCode: matchedPromo?.code,
        items: posCart.map((c) => ({
          menuItem: c.menuItem,
          quantity: c.quantity,
          sizeName: c.sizeName,
          addonNames: [],
          unitPrice: c.unitPrice,
        })),
      });
      setPosCart([]);
      setPosCustomerName('');
      setPosCustomerPhone('');
      setPosAddress('');
      setPosPromoCode('');
      showNotice(
        isEn
          ? `Order #${order.orderNumber} created and routed to kitchen.`
          : `تم تسجيل الطلب #${order.orderNumber} وترحيله للمطبخ ✓`,
      );
      setSubTab('floor_checks');
    } finally {
      setPosSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Sub Navigation */}
      <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Receipt className="w-5 h-5 text-amber-500" />
            <span>{isEn ? 'Cashier POS & Cash Drawer' : 'الكاشير ودرج النقدية'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Check settlement with 5-EGP rounding, live table totals, fast takeaway register, and shift cash drawer.'
              : 'إغلاق الشيكات بتقريب الـ 5 جنيه، خريطة الصالة بالأسعار، تسجيل طلبات الكاشير السريعة، ودرج الوردية.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'floor_checks', ar: `الشيكات والطاولات (${openOrders.length})`, en: `Checks & Floor (${openOrders.length})` },
              { id: 'quick_pos', ar: 'طلب كاشير سريع', en: 'Quick POS' },
              { id: 'drawer_shift', ar: 'درج الكاشير والوردية', en: 'Cash Drawer & Shift' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border whitespace-nowrap transition-colors ${
                subTab === t.id
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {isEn ? t.en : t.ar}
            </button>
          ))}
        </div>
      </div>

      {/* Cashier Role-Scoped Notification Center */}
      <NotificationCenterBar
        actorRole={activeStaffUser?.role || 'cashier'}
        actorKey={activeStaffUser?.id || 'owner_cashier_view'}
      />

      {toast && (
        <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* SUBTAB 1: OPEN CHECKS + ILLUMINATED FLOOR WITH PRICES */}
      {subTab === 'floor_checks' && (
        <div className="space-y-6">
          <FloorDotMapBoard
            tables={tables}
            halls={halls}
            orders={orders}
            lang={lang}
            showPrices={true}
            currency={activeRestaurant.currency}
            overdueMinutes={activeRestaurant.tableOverdueMinutes || 120}
            selectedHallId={selectedHallFilter}
            onSelectHallId={setSelectedHallFilter}
            onSelectTable={handleTableSelectFromMap}
          />

          {/* Active Open Checks List */}
          <div className="space-y-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              {isEn ? `Open Checks Ready for Cashier (${openOrders.length})` : `الشيكات المفتوحة لدى الكاشير (${openOrders.length})`}
            </h3>
            {openOrders.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">
                {isEn ? 'All checks settled!' : 'لا توجد شيكات مفتوحة حالياً.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {openOrders.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-black text-slate-900 dark:text-white font-mono">
                            #{order.orderNumber} ·{' '}
                            {order.tableNumber
                              ? `${isEn ? 'Table' : 'طاولة'} ${order.tableNumber}`
                              : order.orderType.toUpperCase()}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-300 font-semibold">
                            {order.customerName}
                            {order.customerPhone ? ` · ${order.customerPhone}` : ''}
                          </div>
                        </div>
                        <div className="text-end">
                          <div className="text-base font-black text-amber-600 dark:text-amber-400 tabular-nums">
                            {order.total.toFixed(2)} {activeRestaurant.currency}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {order.items.length} {isEn ? 'lines' : 'أصناف'}
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-slate-100 dark:border-slate-800 pt-2 space-y-1 max-h-36 overflow-y-auto text-xs">
                        {order.items.map((it) => (
                          <div key={it.id} className="flex items-center justify-between gap-2">
                            <span className="text-slate-700 dark:text-slate-300 truncate">
                              <span className="font-mono font-bold text-amber-600 dark:text-amber-400 me-1">
                                {it.quantity}x
                              </span>
                              {isEn ? it.nameEn : it.nameAr}
                              {it.guestName ? ` (${it.guestName})` : ''}
                            </span>
                            <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                              {it.lineTotal.toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            enqueueThermalPrintJob(order, 'cashier', 'browser', 80);
                            setTicketModal(buildCustomerReceiptTicket(activeRestaurant, order, lang, 80));
                          }}
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title={isEn ? 'Print Receipt' : 'طباعة الفاتورة'}
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <a
                          href={buildWhatsAppShareUrl(
                            order.customerPhone || activeRestaurant.whatsappNumber,
                            buildWhatsAppReceiptText(activeRestaurant, order, lang),
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            void sendWhatsAppMessage({
                              order,
                              phone: order.customerPhone || activeRestaurant.whatsappNumber,
                              recipientName: order.customerName,
                              messageType: 'receipt',
                              body: buildWhatsAppReceiptText(activeRestaurant, order, lang),
                              status: 'opened',
                            })
                          }
                          className="p-2 rounded-lg border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
                          title={isEn ? 'WhatsApp Receipt' : 'واتساب'}
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => openEditDialog(order)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {isEn ? 'Edit / Void' : 'تعديل بسبب'}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => openSettleDialog(order)}
                        className="px-3.5 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-black hover:opacity-90 whitespace-nowrap"
                      >
                        {isEn ? 'Settle & Close' : 'تحصيل وإغلاق الشيك'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Closed Checks Locked Status */}
          {recentClosedOrders.length > 0 && (
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                <span className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    {isEn
                      ? 'Recently Settled Checks (Locked — Accountant / Owner Only)'
                      : 'آخر الشيكات المغلقة (مقفولة تلقائياً — يُعاد فتحها من المحاسب أو المدير فقط)'}
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                {recentClosedOrders.map((co) => (
                  <div
                    key={co.id}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-slate-900 dark:text-white truncate">
                        #{co.orderNumber} · {co.customerName}
                      </div>
                      <div className="text-[10px] text-slate-500 tabular-nums">
                        {co.paymentMethod?.toUpperCase() || 'CASH'}
                        {co.changeRoundingDiff
                          ? ` · ${isEn ? '5-EGP diff' : 'فكة 5ج'}: +${co.changeRoundingDiff}`
                          : ''}
                      </div>
                    </div>
                    <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                      {co.total.toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: QUICK POS REGISTER */}
      {subTab === 'quick_pos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
                <input
                  type="text"
                  value={posSearch}
                  onChange={(e) => setPosSearch(e.target.value)}
                  placeholder={isEn ? 'Search menu items...' : 'ابحث عن صنف أو مشروب...'}
                  className="w-full ps-9 pe-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPosCategory('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                  posCategory === 'all'
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {isEn ? 'All Categories' : 'كل الأقسام'}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setPosCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                    posCategory === cat.id
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {isEn ? cat.nameEn : cat.nameAr}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[460px] overflow-y-auto pe-1">
              {posFilteredItems.map((item) => {
                const defaultSize = item.sizes[0];
                const price = defaultSize ? defaultSize.price : item.basePrice;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      const key = `${item.id}::${defaultSize?.nameEn || ''}`;
                      setPosCart((prev) => {
                        const ex = prev.find((x) => x.key === key);
                        if (ex) {
                          return prev.map((x) =>
                            x.key === key ? { ...x, quantity: x.quantity + 1 } : x,
                          );
                        }
                        return [
                          ...prev,
                          {
                            key,
                            menuItem: item,
                            quantity: 1,
                            sizeName: defaultSize
                              ? isEn
                                ? defaultSize.nameEn
                                : defaultSize.nameAr
                              : undefined,
                            unitPrice: price,
                          },
                        ];
                      });
                    }}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-amber-500 flex items-center justify-between gap-2 text-start transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {isEn ? item.nameEn : item.nameAr}
                      </div>
                      <div className="text-[11px] font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                        {price.toFixed(2)} {activeRestaurant.currency}
                      </div>
                    </div>
                    <Plus className="w-4 h-4 text-amber-500 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 h-fit">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 text-amber-500" />
                <span>{isEn ? 'Order Ticket' : 'تذكرة الطلب الجديد'}</span>
              </h3>
              <div className="flex items-center gap-1">
                {(['pickup', 'delivery', 'dine_in'] as const).map((ot) => (
                  <button
                    key={ot}
                    type="button"
                    onClick={() => setPosOrderType(ot)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                      posOrderType === ot
                        ? 'bg-amber-500 text-slate-950 border-amber-500'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {ot === 'pickup'
                      ? isEn
                        ? 'Takeaway'
                        : 'تيك أواي'
                      : ot === 'delivery'
                        ? isEn
                          ? 'Delivery'
                          : 'دليفري'
                        : isEn
                          ? 'Dine-in'
                          : 'صالة'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <input
                type="text"
                value={posCustomerName}
                onChange={(e) => setPosCustomerName(e.target.value)}
                placeholder={isEn ? 'Guest Name' : 'اسم العميل'}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <input
                type="text"
                value={posCustomerPhone}
                onChange={(e) => setPosCustomerPhone(e.target.value)}
                placeholder={isEn ? 'Phone (optional)' : 'التليفون (اختياري)'}
                dir="ltr"
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
              {posOrderType === 'dine_in' && (
                <input
                  type="text"
                  value={posTableNo}
                  onChange={(e) => setPosTableNo(e.target.value)}
                  placeholder={isEn ? 'Table # (e.g. T-01)' : 'رقم الطاولة (T-01)'}
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              )}
              {posOrderType === 'delivery' && (
                <input
                  type="text"
                  value={posAddress}
                  onChange={(e) => setPosAddress(e.target.value)}
                  placeholder={isEn ? 'Delivery Address' : 'عنوان التوصيل'}
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              )}
            </div>

            {posCart.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                {isEn ? 'Select items to build an order.' : 'اختر أصناف من المنيو لإضافتها للشيك.'}
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {posCart.map((c) => (
                  <div
                    key={c.key}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold truncate text-slate-900 dark:text-white">
                        {isEn ? c.menuItem.nameEn : c.menuItem.nameAr}
                      </div>
                      <div className="text-[11px] font-mono text-amber-600 dark:text-amber-400 tabular-nums">
                        {(c.unitPrice * c.quantity).toFixed(2)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPosCart((prev) =>
                            prev
                              .map((x) =>
                                x.key === c.key ? { ...x, quantity: x.quantity - 1 } : x,
                              )
                              .filter((x) => x.quantity > 0),
                          )
                        }
                        className="w-6 h-6 rounded border border-slate-300 dark:border-slate-700 font-bold"
                      >
                        -
                      </button>
                      <span className="w-5 text-center font-mono font-bold tabular-nums">
                        {c.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPosCart((prev) =>
                            prev.map((x) =>
                              x.key === c.key ? { ...x, quantity: x.quantity + 1 } : x,
                            ),
                          )
                        }
                        className="w-6 h-6 rounded border border-slate-300 dark:border-slate-700 font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <input
                type="text"
                value={posPromoCode}
                onChange={(e) => setPosPromoCode(e.target.value)}
                placeholder={isEn ? 'Promo code (optional)' : 'كود خصم (اختياري)'}
                dir="ltr"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
              <div className="flex justify-between">
                <span className="text-slate-500">{isEn ? 'Subtotal' : 'المجموع'}</span>
                <span className="font-mono font-bold tabular-nums">
                  {posSubtotal.toFixed(2)} {activeRestaurant.currency}
                </span>
              </div>
              {posDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>{isEn ? 'Discount' : 'الخصم'}</span>
                  <span className="font-mono font-bold tabular-nums">-{posDiscount.toFixed(2)}</span>
                </div>
              )}
              {matchedPromo && posDiscount === 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 text-[11px] font-bold">
                  <span>{isEn ? 'Active Promo Benefit' : 'ميزة الكود المفعّل'}</span>
                  <span>
                    {matchedPromo.promoType === 'free_delivery'
                      ? isEn
                        ? 'Free Delivery'
                        : 'توصيل مجاني'
                      : matchedPromo.promoType === 'bogo'
                        ? isEn
                          ? 'Buy 1 Get 1'
                          : '١ + ١ هدية'
                        : isEn
                          ? 'Waive Service Charge'
                          : 'إعفاء رسوم الخدمة'}
                  </span>
                </div>
              )}
              <button
                type="button"
                disabled={posCart.length === 0 || posSubmitting}
                onClick={handleSubmitQuickPos}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 text-slate-950 font-black text-xs hover:opacity-90 disabled:opacity-45"
              >
                {posSubmitting
                  ? isEn
                    ? 'Sending...'
                    : 'جاري الحفظ...'
                  : isEn
                    ? 'Create Order & Send to Kitchen'
                    : 'تأكيد الطلب وإرسال للمطبخ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: CASH DRAWER & SHIFT REGISTER */}
      {subTab === 'drawer_shift' && (
        <div className="space-y-5">
          {!openShiftRec ? (
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 max-w-lg space-y-4">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Wallet className="w-4 h-4 text-amber-500" />
                <span>{isEn ? 'Open New Shift & Cash Drawer' : 'فتح وردية ودرج كاشير جديد'}</span>
              </h3>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Shift Slot' : 'الفترة / الوردية'}
                  </label>
                  <select
                    value={newSlotName}
                    onChange={(e) => setNewSlotName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    {shiftSlots.map((s) => (
                      <option key={s.id} value={s.nameAr}>
                        {isEn ? s.nameEn : s.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Opening Float (Petty Cash)' : 'العهدة الافتتاحية (رصيد بداية الدرج)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newFloatInput}
                    onChange={(e) => setNewFloatInput(e.target.value)}
                    dir="ltr"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    openShift({
                      cashierName: actorName,
                      slotName: newSlotName,
                      openingFloat: Math.max(0, Number(newFloatInput) || 0),
                    });
                    showNotice(isEn ? 'Shift opened cleanly.' : 'تم فتح الوردية ودرج النقدية بنجاح ✓');
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                >
                  {isEn ? 'Start Shift Now' : 'بدء الوردية الآن'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Live Drawer KPIs */}
              <div className="lg:col-span-7 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                      {openShiftRec.slotName} · {openShiftRec.cashierName}
                    </h3>
                    <div className="text-[11px] text-slate-500">
                      {isEn ? 'Started:' : 'بدأت:'}{' '}
                      {new Date(openShiftRec.startedAt).toLocaleString()}
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                    {isEn ? 'OPEN SHIFT' : 'وردية مفتوحة'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                    <div className="text-slate-500">{isEn ? 'Opening Float' : 'العهدة الافتتاحية'}</div>
                    <div className="mt-1 text-base font-black tabular-nums">
                      {openShiftRec.openingFloat.toFixed(2)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                    <div className="text-slate-500">{isEn ? 'Cash Sales' : 'مبيعات الكاش'}</div>
                    <div className="mt-1 text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {openShiftRec.cashSales.toFixed(2)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                    <div className="text-slate-500">{isEn ? 'Visa Sales' : 'مبيعات الفيزا'}</div>
                    <div className="mt-1 text-base font-black text-sky-600 dark:text-sky-400 tabular-nums">
                      {openShiftRec.visaSales.toFixed(2)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                    <div className="text-slate-500">{isEn ? 'Drawer Expenses' : 'مصروفات الدرج'}</div>
                    <div className="mt-1 text-base font-black text-rose-600 dark:text-rose-400 tabular-nums">
                      -{openShiftRec.expensesTotal.toFixed(2)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10">
                    <div className="text-amber-800 dark:text-amber-300 font-semibold">
                      {isEn ? '5-EGP Diff (Cashier)' : 'فرق الدرج فكة 5ج (يخص الكاشير)'}
                    </div>
                    <div className="mt-1 text-base font-black text-amber-600 dark:text-amber-400 tabular-nums">
                      +{(openShiftRec.drawerDiffTotal || 0).toFixed(2)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10">
                    <div className="text-emerald-800 dark:text-emerald-300 font-semibold">
                      {isEn ? 'Net Cash To Remit' : 'صافي الكاش للتوريد'}
                    </div>
                    <div className="mt-1 text-base font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {(openShiftRec.netCashToRemit ?? openShiftRec.expectedCash).toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Close Shift Form */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-end gap-3 text-xs">
                  <div className="flex-1 min-w-[180px]">
                    <label className="block text-slate-500 mb-1">
                      {isEn
                        ? 'Actual Counted Cash in Drawer'
                        : 'النقدية الفعلية المعدودة عند التقفيل'}
                    </label>
                    <input
                      type="number"
                      value={closeActualCash}
                      onChange={(e) => setCloseActualCash(e.target.value)}
                      placeholder={String(
                        (openShiftRec.netCashToRemit ?? openShiftRec.expectedCash).toFixed(2),
                      )}
                      dir="ltr"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const val =
                        closeActualCash.trim() !== ''
                          ? Number(closeActualCash)
                          : openShiftRec.netCashToRemit ?? openShiftRec.expectedCash;
                      closeShift(openShiftRec.id, val);
                      setCloseActualCash('');
                      showNotice(isEn ? 'Shift closed & locked.' : 'تم تقفيل الوردية وتسجيل الجرد بنجاح ✓');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-rose-600 text-white font-bold hover:bg-rose-700 whitespace-nowrap"
                  >
                    {isEn ? 'Close & Reconcile Shift' : 'إغلاق الوردية وتقفيل الدرج'}
                  </button>
                </div>
              </div>

              {/* Drawer Expenses Recorder */}
              <div className="lg:col-span-5 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  {isEn ? 'Drawer Petty Expenses' : 'مصروفات درج النقدية'}
                </h3>
                <div className="flex flex-wrap gap-2 text-xs">
                  <input
                    type="number"
                    min={1}
                    value={expenseAmt}
                    onChange={(e) => setExpenseAmt(e.target.value)}
                    placeholder={isEn ? 'Amount' : 'المبلغ'}
                    dir="ltr"
                    className="w-24 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
                  />
                  <input
                    type="text"
                    value={expenseDesc}
                    onChange={(e) => setExpenseDesc(e.target.value)}
                    placeholder={isEn ? 'Description (ice, delivery, supplies...)' : 'البيان (ثلج، دليفري، مستلزمات...)'}
                    className="flex-1 min-w-[140px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!expenseDesc.trim() || !(Number(expenseAmt) > 0)) return;
                      addDrawerExpense({
                        shiftId: openShiftRec.id,
                        cashierName: actorName,
                        amount: Number(expenseAmt),
                        description: expenseDesc.trim(),
                      });
                      setExpenseAmt('');
                      setExpenseDesc('');
                      showNotice(isEn ? 'Expense recorded.' : 'تم خصم المصروف من الدرج ✓');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-bold"
                  >
                    {isEn ? 'Record' : 'تسجيل'}
                  </button>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
                  {drawerExpenses
                    .filter((ex) => ex.shiftId === openShiftRec.id)
                    .map((ex) => (
                      <div
                        key={ex.id}
                        className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {ex.description}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {ex.cashierName} · {new Date(ex.createdAt).toLocaleTimeString()}
                          </div>
                        </div>
                        <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                          -{ex.amount.toFixed(2)}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SETTLEMENT MODAL WITH 5-EGP ROUNDING CALCULATOR */}
      {settlingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-amber-500" />
                  <span>
                    {isEn
                      ? `Settle Check #${settlingOrder.orderNumber}`
                      : `تحصيل وإغلاق الشيك #${settlingOrder.orderNumber}`}
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  {settlingOrder.customerName}
                  {settlingOrder.tableNumber ? ` · ${isEn ? 'Table' : 'طاولة'} ${settlingOrder.tableNumber}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettlingOrder(null)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {isEn ? 'Check Total Due' : 'إجمالي الفاتورة المستحق'}
              </span>
              <span className="text-xl font-black text-amber-600 dark:text-amber-400 font-mono tabular-nums">
                {settlingOrder.total.toFixed(2)} {activeRestaurant.currency}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setPayMethod('cash')}
                className={`py-2.5 px-3 rounded-xl font-bold border flex items-center justify-center gap-1.5 ${
                  payMethod === 'cash'
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <Banknote className="w-4 h-4" />
                <span>{isEn ? 'Cash' : 'كاش'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPayMethod('visa')}
                className={`py-2.5 px-3 rounded-xl font-bold border flex items-center justify-center gap-1.5 ${
                  payMethod === 'visa'
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span>{isEn ? 'Visa' : 'فيزا'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPayMethod('split')}
                className={`py-2.5 px-3 rounded-xl font-bold border flex items-center justify-center gap-1.5 ${
                  payMethod === 'split'
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <Split className="w-4 h-4" />
                <span>{isEn ? 'Split' : 'مقسم'}</span>
              </button>
            </div>

            {payMethod === 'split' && (
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-1.5 text-xs">
                <label className="block font-semibold text-slate-600 dark:text-slate-300">
                  {isEn ? 'Cash Portion Amount' : 'جزء الكاش من الفاتورة'}
                </label>
                <div className="flex items-center justify-between gap-3">
                  <input
                    type="number"
                    min={0}
                    max={settlingOrder.total}
                    value={splitCashInput}
                    onChange={(e) => setSplitCashInput(e.target.value)}
                    dir="ltr"
                    className="w-32 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums"
                  />
                  <span className="font-mono font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                    + {Math.max(0, settlingOrder.total - (Number(splitCashInput) || 0)).toFixed(2)} Visa
                  </span>
                </div>
              </div>
            )}

            {(payMethod === 'cash' || payMethod === 'split') && (
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    {isEn ? 'Cash Received from Guest' : 'المبلغ المستلم نقداً من العميل'}
                  </label>
                  <input
                    type="number"
                    min={cashDueAmount}
                    step="1"
                    value={cashReceivedInput}
                    onChange={(e) => setCashReceivedInput(e.target.value)}
                    dir="ltr"
                    className="w-full px-3 py-2 text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                  />
                </div>
                <div className="space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex justify-between">
                    <span className="text-slate-500">{isEn ? 'Exact Change' : 'الباقي الحسابي الأصلي'}</span>
                    <span className="font-mono tabular-nums">{cashRoundingPreview.rawChange.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-black text-emerald-600 dark:text-emerald-400">
                    <span>{isEn ? 'Rounded Change Returned (5-EGP)' : 'الباقي الفعلي للمضاعف 5 ج'}</span>
                    <span className="font-mono tabular-nums">
                      {cashRoundingPreview.changeGiven.toFixed(2)} {activeRestaurant.currency}
                    </span>
                  </div>
                  <div className="flex justify-between text-amber-600 dark:text-amber-400 font-bold">
                    <span>
                      {isEn ? 'Cashier Drawer Diff (5-EGP)' : 'فرق الدرج (يخص الكاشير، ليس في التوريد)'}
                    </span>
                    <span className="font-mono tabular-nums">
                      +{cashRoundingPreview.changeRoundingDiff.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleConfirmSettle}
              className="w-full py-3 rounded-xl bg-emerald-600 text-white text-xs font-black hover:bg-emerald-700"
            >
              {isEn ? 'Confirm Settlement & Lock Check' : 'تأكيد التحصيل وإغلاق الشيك نهائياً'}
            </button>
          </div>
        </div>
      )}

      {/* OPEN ORDER EDIT / CANCEL MODAL WITH MANDATORY WRITTEN REASON */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {isEn
                    ? `Edit / Void Open Check #${editingOrder.orderNumber}`
                    : `تعديل أو إلغاء الشيك المفتوح #${editingOrder.orderNumber}`}
                </h3>
                <p className="text-xs text-slate-500">
                  {isEn
                    ? 'A mandatory written reason is required and logged for accounting audit.'
                    : 'كتابة السبب إجبارية لأي تعديل أو حذف ويتم تسجيلها فوراً باسمك في سجل المحاسبة.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
              {editItemsDraft.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">{isEn ? item.nameEn : item.nameAr}</div>
                    <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {item.unitPrice.toFixed(2)} x {item.quantity}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setEditItemsDraft((prev) =>
                          prev
                            .map((x) =>
                              x.id === item.id
                                ? {
                                    ...x,
                                    quantity: x.quantity - 1,
                                    lineTotal: Number((x.unitPrice * (x.quantity - 1)).toFixed(2)),
                                  }
                                : x,
                            )
                            .filter((x) => x.quantity > 0),
                        )
                      }
                      className="w-6 h-6 rounded border border-slate-300 dark:border-slate-700 font-bold"
                    >
                      -
                    </button>
                    <span className="w-5 text-center font-mono font-bold tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditItemsDraft((prev) =>
                          prev.map((x) =>
                            x.id === item.id
                              ? {
                                  ...x,
                                  quantity: x.quantity + 1,
                                  lineTotal: Number((x.unitPrice * (x.quantity + 1)).toFixed(2)),
                                }
                              : x,
                          ),
                        )
                      }
                      className="w-6 h-6 rounded border border-slate-300 dark:border-slate-700 font-bold"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditItemsDraft((prev) => prev.filter((x) => x.id !== item.id))
                      }
                      className="p-1 text-rose-500 hover:bg-rose-500/10 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  {isEn ? 'Discount Amount' : 'قيمة الخصم الفوري'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={editDiscountDraft}
                  onChange={(e) => setEditDiscountDraft(e.target.value)}
                  dir="ltr"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-bold text-rose-600 dark:text-rose-400 mb-1">
                  {isEn ? 'Mandatory Reason for Edit / Void *' : 'سبب التعديل أو الإلغاء (إجباري) *'}
                </label>
                <textarea
                  rows={2}
                  value={editReason}
                  onChange={(e) => {
                    setEditReason(e.target.value);
                    setEditError('');
                  }}
                  placeholder={
                    isEn
                      ? 'e.g. Guest changed item before preparation...'
                      : 'مثال: العميل استبدل الصنف قبل البدء في تجهيزه...'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>

            {editError && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/40 text-xs font-bold text-rose-600 dark:text-rose-400">
                {editError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleApplyOrderEdit(true)}
                className="px-3.5 py-2 rounded-xl border border-rose-500/40 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-500/10"
              >
                {isEn ? 'Void Entire Order' : 'إلغاء الطلب بالكامل'}
              </button>
              <button
                type="button"
                disabled={editItemsDraft.length === 0}
                onClick={() => handleApplyOrderEdit(false)}
                className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-black hover:opacity-90 disabled:opacity-45"
              >
                {isEn ? 'Save Edit with Reason' : 'حفظ التعديل وتوثيق السبب'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ThermalTicketModal
        ticket={ticketModal}
        onClose={() => setTicketModal(null)}
        isEn={isEn}
      />
    </div>
  );
}
