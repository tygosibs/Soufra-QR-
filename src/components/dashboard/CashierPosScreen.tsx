import { useMemo, useState } from 'react';
import {
  Banknote,
  BarChart3,
  BedDouble,
  Calculator,
  CheckCircle2,
  Clock,
  CreditCard,
  LayoutGrid,
  Lock,
  MessageSquare,
  Minus,
  Palette,
  PauseCircle,
  Play,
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
import { playTactileClickSound } from '../../lib/alertSound';
import { createDefaultWorkShifts, useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import {
  buildCustomerReceiptTicket,
  buildWhatsAppReceiptText,
  buildWhatsAppShareUrl,
  FormattedTicket,
} from '../../lib/thermalPrinter';
import { MenuItem, Order, OrderItem, OrderType, PaymentMethod, RestaurantTable } from '../../types/soufra';
import type { SalatyUiStyle } from '../../types/tygos';
import { FloorDotMapBoard } from '../floor/FloorDotMapBoard';
import { NotificationCenterBar } from '../NotificationCenterBar';
import { ThermalTicketModal } from '../ThermalTicketModal';

type CashierTab = 'salaty_overview' | 'floor_checks' | 'quick_pos' | 'drawer_shift';

interface PosCartLine {
  key: string;
  menuItem: MenuItem;
  quantity: number;
  sizeName?: string;
  unitPrice: number;
}

interface HeldOrderTicket {
  id: string;
  label: string;
  orderType: OrderType;
  tableNumber?: string;
  customerName: string;
  customerPhone: string;
  items: PosCartLine[];
  savedAt: string;
}

const DENOMINATIONS = [200, 100, 50, 20, 10, 5, 1] as const;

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
  const {
    salatyUiStyle,
    setSalatyUiStyle,
    auto86Alerts,
    operatingBlueprint,
    hotelRooms,
    postRoomCharge,
  } = useTygos();
  const isEn = lang === 'en';
  const actorName = activeStaffUser?.name || (isEn ? 'Cashier' : 'الكاشير');

  const occupiedHotelRooms = useMemo(
    () => hotelRooms.filter((r) => r.status === 'occupied'),
    [hotelRooms],
  );
  const auto86Map = useMemo(() => {
    const map = new Map<string, (typeof auto86Alerts)[number]>();
    if (operatingBlueprint.enableAuto86) {
      for (const al of auto86Alerts) map.set(al.menuItemId, al);
    }
    return map;
  }, [auto86Alerts, operatingBlueprint.enableAuto86]);

  const [subTab, setSubTab] = useState<CashierTab>('quick_pos');
  const [selectedHallFilter, setSelectedHallFilter] = useState<string>('all');
  const [floorStatusFilter, setFloorStatusFilter] = useState<'all' | 'free' | 'occupied' | 'reserved'>('all');
  const [showFloorDotMap, setShowFloorDotMap] = useState(false);
  const [toast, setToast] = useState('');
  const [ticketModal, setTicketModal] = useState<FormattedTicket | null>(null);

  // Settlement modal state
  const [settlingOrder, setSettlingOrder] = useState<Order | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod | 'room_charge'>('cash');
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [cashReceivedInput, setCashReceivedInput] = useState<string>('');
  const [splitCashInput, setSplitCashInput] = useState<string>('');

  // Edit / Cancel open order with mandatory written reason
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editItemsDraft, setEditItemsDraft] = useState<OrderItem[]>([]);
  const [editDiscountDraft, setEditDiscountDraft] = useState<string>('0');
  const [editReason, setEditReason] = useState<string>('');
  const [editError, setEditError] = useState<string>('');

  // Quick POS state
  const [posOrderType, setPosOrderType] = useState<OrderType>('dine_in');
  const [posCustomerName, setPosCustomerName] = useState('');
  const [posCustomerPhone, setPosCustomerPhone] = useState('');
  const [posAddress, setPosAddress] = useState('');
  const [posTableNo, setPosTableNo] = useState('T-01');
  const [posKitchenNote, setPosKitchenNote] = useState('');
  const [posPromoCode, setPosPromoCode] = useState('');
  const [posSearch, setPosSearch] = useState('');
  const [posCategory, setPosCategory] = useState('all');
  const [posCart, setPosCart] = useState<PosCartLine[]>([]);
  const [lastAddedPosKey, setLastAddedPosKey] = useState<string>('');
  const [heldOrders, setHeldOrders] = useState<HeldOrderTicket[]>([]);
  const [posSubmitting, setPosSubmitting] = useState(false);

  const handlePosQuickAdd = (item: MenuItem) => {
    const alert86 = auto86Map.get(item.id);
    if (alert86?.status === 'blocked') {
      showNotice(
        isEn
          ? `Auto 86: "${item.nameEn}" is blocked (missing ${alert86.blockingItemNameEn}). Ask Chef to override in Taklefy.`
          : `Auto 86: الصنف "${item.nameAr}" موقوف مؤقتاً لنفاد "${alert86.blockingItemNameAr}" — يمكن للشيف تشغيله من تكاليفي.`,
      );
      return;
    }
    const defaultSize = item.sizes[0];
    const price = defaultSize ? defaultSize.price : item.basePrice;
    const key = `${item.id}::${defaultSize?.nameEn || ''}`;
    playTactileClickSound('pos_add');
    setLastAddedPosKey(key);
    window.setTimeout(() => {
      setLastAddedPosKey((prev) => (prev === key ? '' : prev));
    }, 340);
    setPosCart((prev) => {
      const ex = prev.find((x) => x.key === key);
      if (ex) {
        return prev.map((x) => (x.key === key ? { ...x, quantity: x.quantity + 1 } : x));
      }
      return [
        ...prev,
        {
          key,
          menuItem: item,
          quantity: 1,
          sizeName: defaultSize ? (isEn ? defaultSize.nameEn : defaultSize.nameAr) : undefined,
          unitPrice: price,
        },
      ];
    });
  };

  const handlePosQuickDecrement = (key: string) => {
    playTactileClickSound('tap');
    setPosCart((prev) =>
      prev
        .map((x) => (x.key === key ? { ...x, quantity: x.quantity - 1 } : x))
        .filter((x) => x.quantity > 0),
    );
  };

  // Drawer & Shift state + Bill Denomination Counter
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
  const [billCounts, setBillCounts] = useState<Record<number, number>>({
    200: 0,
    100: 0,
    50: 0,
    20: 0,
    10: 0,
    5: 0,
    1: 0,
  });

  const billCountTotal = useMemo(
    () => DENOMINATIONS.reduce((sum, d) => sum + d * (billCounts[d] || 0), 0),
    [billCounts],
  );

  // Salaty Skin Token Mapping
  const skinTokens = useMemo(() => {
    if (salatyUiStyle === 'obsidian_dark') {
      return {
        shell: 'bg-[#0A101D] border-slate-800 text-slate-100',
        headerBar: 'bg-[#11192C] text-white border-b border-slate-800',
        surface: 'bg-[#11192C] border-slate-800 text-slate-100',
        mutedSurface: 'bg-[#0B1220] border-slate-800',
        accentBtn: 'bg-[#10B981] text-slate-950 hover:opacity-90',
        navyBtn: 'bg-slate-800 text-white hover:bg-slate-700',
        tableFree: 'bg-[#11192C] border-slate-700 text-slate-100',
        tableOcc: 'bg-emerald-900/60 border-emerald-500/60 text-white',
      };
    }
    if (salatyUiStyle === 'classic_express') {
      return {
        shell: 'bg-slate-50 border-slate-200 text-slate-900 dark:bg-slate-950 dark:border-slate-800 dark:text-white',
        headerBar: 'bg-slate-900 text-white border-b border-slate-800',
        surface: 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white',
        mutedSurface: 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800',
        accentBtn: 'bg-amber-500 text-slate-950 hover:opacity-90',
        navyBtn: 'bg-slate-900 text-white dark:bg-slate-800',
        tableFree: 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white',
        tableOcc: 'bg-slate-900 text-white border-slate-900',
      };
    }
    // Default: navy_cream (#0E2356 Navy + #FAF6EE Cream + #F97316 Orange)
    return {
      shell: 'bg-[#FAF6EE] dark:bg-[#0B1324] border-[#E4D8C5] dark:border-slate-800 text-[#0E2356] dark:text-[#FAF6EE]',
      headerBar: 'bg-[#0E2356] text-[#FAF6EE] border-b border-[#1E3A7A]',
      surface: 'bg-white dark:bg-[#111E3A] border-[#E4D8C5] dark:border-slate-800 text-[#0E2356] dark:text-white',
      mutedSurface: 'bg-[#FAF6EE] dark:bg-[#0D162B] border-[#E4D8C5] dark:border-slate-800',
      accentBtn: 'bg-[#F97316] text-white hover:bg-[#EA580C]',
      navyBtn: 'bg-[#0E2356] text-white hover:opacity-90',
      tableFree: 'bg-[#F7F1E5] dark:bg-[#13203E] border-[#E4D8C5] dark:border-slate-700 text-[#0E2356] dark:text-[#FAF6EE]',
      tableOcc: 'bg-[#0E2356] text-[#FAF6EE] border-[#0E2356]',
    };
  }, [salatyUiStyle]);

  const openOrders = useMemo(
    () => orders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled'),
    [orders],
  );
  const recentClosedOrders = useMemo(
    () => orders.filter((o) => o.status === 'completed').slice(0, 12),
    [orders],
  );

  // Salaty Live KPI & Hourly Analytics
  const salatyKpis = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const totalSales = validOrders.reduce((s, o) => s + o.total, 0);
    const count = validOrders.length;
    const avgTicket = count > 0 ? totalSales / count : 0;
    const drawerCash = openShiftRec
      ? openShiftRec.netCashToRemit ?? openShiftRec.expectedCash
      : 0;

    // Group by hour bucket (9AM..11PM or order hour)
    const buckets = new Map<number, number>();
    for (let h = 10; h <= 22; h++) buckets.set(h, 0);
    for (const o of validOrders) {
      const hr = new Date(o.createdAt).getHours();
      const clampedHr = Math.min(22, Math.max(10, hr));
      buckets.set(clampedHr, (buckets.get(clampedHr) || 0) + o.total);
    }
    const hourlyBars = Array.from(buckets.entries()).map(([hour, amount]) => ({
      hour,
      label: hour > 12 ? `${hour - 12}PM` : hour === 12 ? '12PM' : `${hour}AM`,
      amount: Number(amount.toFixed(0)),
    }));
    const maxHourAmount = Math.max(100, ...hourlyBars.map((b) => b.amount));
    const peakBar = hourlyBars.reduce((best, cur) => (cur.amount > best.amount ? cur : best), hourlyBars[0]);

    return { totalSales, count, avgTicket, drawerCash, hourlyBars, maxHourAmount, peakBar };
  }, [orders, openShiftRec]);

  // Floor Plan Cards enrichment (Tables + active order status)
  const floorCards = useMemo(() => {
    return tables
      .filter((t) => selectedHallFilter === 'all' || t.hallId === selectedHallFilter)
      .map((t) => {
        const tableOrders = openOrders.filter(
          (o) =>
            o.orderType === 'dine_in' &&
            (o.tableNumber || '').toLowerCase() === t.tableNumber.toLowerCase(),
        );
        const total = tableOrders.reduce((s, o) => s + o.total, 0);
        const status: 'free' | 'occupied' | 'reserved' =
          tableOrders.length > 0 ? 'occupied' : t.status === 'overdue' ? 'reserved' : 'free';
        return { table: t, activeOrders: tableOrders, total, status };
      });
  }, [tables, openOrders, selectedHallFilter]);

  const floorCounts = useMemo(
    () => ({
      total: floorCards.length,
      free: floorCards.filter((c) => c.status === 'free').length,
      occupied: floorCards.filter((c) => c.status === 'occupied').length,
      reserved: floorCards.filter((c) => c.status === 'reserved').length,
    }),
    [floorCards],
  );

  const visibleFloorCards = useMemo(
    () =>
      floorStatusFilter === 'all'
        ? floorCards
        : floorCards.filter((c) => c.status === floorStatusFilter),
    [floorCards, floorStatusFilter],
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
    setSelectedRoomId(occupiedHotelRooms[0]?.id || '');
    setCashReceivedInput(String(Math.ceil(order.total)));
    setSplitCashInput(String(Math.round(order.total / 2)));
  };

  const handleConfirmSettle = (printAfter = false) => {
    if (!settlingOrder) return;
    const targetOrder = settlingOrder;
    if (payMethod === 'room_charge') {
      const targetRoom = occupiedHotelRooms.find((r) => r.id === selectedRoomId) || occupiedHotelRooms[0];
      if (!targetRoom) {
        showNotice(isEn ? 'Select an occupied hotel room first.' : 'اختر غرفة مشغولة أولاً للترحيل عليها.');
        return;
      }
      postRoomCharge(
        targetRoom.id,
        `POS #${targetOrder.orderNumber} (${targetOrder.items.length} ${isEn ? 'items' : 'أصناف'})`,
        targetOrder.total,
        actorName,
      );
      settleOrder(targetOrder.id, 'visa', { actorName: `${actorName} · Room ${targetRoom.roomNumber}` });
      if (printAfter) {
        enqueueThermalPrintJob(targetOrder, 'cashier', 'browser', 80);
        setTicketModal(buildCustomerReceiptTicket(activeRestaurant, targetOrder, lang, 80));
      }
      showNotice(
        isEn
          ? `Check #${targetOrder.orderNumber} posted to Room ${targetRoom.roomNumber} Folio.`
          : `تم ترحيل الشيك #${targetOrder.orderNumber} على فاتورة غرفة ${targetRoom.roomNumber}`,
      );
      setSettlingOrder(null);
      return;
    }
    if (payMethod === 'cash') {
      settleOrder(targetOrder.id, 'cash', {
        cashReceived: Math.max(cashDueAmount, Number(cashReceivedInput) || cashDueAmount),
        actorName,
      });
    } else if (payMethod === 'visa') {
      settleOrder(targetOrder.id, 'visa', { actorName });
    } else {
      const cashAmt = Math.min(targetOrder.total, Math.max(0, Number(splitCashInput) || 0));
      const visaAmt = Math.max(0, Number((targetOrder.total - cashAmt).toFixed(2)));
      settleOrder(targetOrder.id, 'split', {
        cashAmount: cashAmt,
        visaAmount: visaAmt,
        cashReceived: Math.max(cashAmt, Number(cashReceivedInput) || cashAmt),
        actorName,
      });
    }
    if (printAfter) {
      enqueueThermalPrintJob(targetOrder, 'cashier', 'browser', 80);
      setTicketModal(buildCustomerReceiptTicket(activeRestaurant, targetOrder, lang, 80));
    }
    showNotice(
      isEn
        ? `Check #${targetOrder.orderNumber} settled and locked cleanly.`
        : `تم إغلاق وتحصيل الشيك #${targetOrder.orderNumber} وتفريغ الطاولة بنجاح`,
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
  const posServiceEstimate = posOrderType === 'dine_in' ? Number((((posSubtotal - posDiscount) * (activeRestaurant?.serviceCharge || 0)) / 100).toFixed(2)) : 0;
  const posTaxEstimate = Number((((posSubtotal - posDiscount) * (activeRestaurant.taxRate || 0)) / 100).toFixed(2));
  const posEstimatedTotal = Math.max(0, Number((posSubtotal - posDiscount + posServiceEstimate + posTaxEstimate).toFixed(2)));

  const handleHoldCurrentOrder = () => {
    if (posCart.length === 0) return;
    const held: HeldOrderTicket = {
      id: `hold_${Date.now()}`,
      label:
        posOrderType === 'dine_in'
          ? `${isEn ? 'Table' : 'طاولة'} ${posTableNo || 'T-01'}`
          : posCustomerName || (isEn ? 'Walk-in' : 'تيك أواي'),
      orderType: posOrderType,
      tableNumber: posTableNo,
      customerName: posCustomerName,
      customerPhone: posCustomerPhone,
      items: posCart,
      savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setHeldOrders((prev) => [held, ...prev]);
    setPosCart([]);
    setPosCustomerName('');
    setPosCustomerPhone('');
    setPosKitchenNote('');
    showNotice(isEn ? 'Order held neatly in parking queue.' : 'تم تعليق الفاتورة مؤقتاً لاستكمالها لاحقاً');
  };

  const handleResumeHeldOrder = (heldId: string) => {
    const target = heldOrders.find((h) => h.id === heldId);
    if (!target) return;
    setPosCart(target.items);
    setPosOrderType(target.orderType);
    if (target.tableNumber) setPosTableNo(target.tableNumber);
    setPosCustomerName(target.customerName);
    setPosCustomerPhone(target.customerPhone);
    setHeldOrders((prev) => prev.filter((h) => h.id !== heldId));
  };

  const handleSubmitQuickPos = async (openSettleImmediately = false) => {
    if (posCart.length === 0 || posSubmitting) return;
    setPosSubmitting(true);
    try {
      const order = await submitOrder({
        restaurantId: activeRestaurant.id,
        customerName: posCustomerName.trim() || (isEn ? 'Walk-in Guest' : 'عميل صالة'),
        customerPhone: posCustomerPhone.trim(),
        orderType: posOrderType,
        branchId: activeBranch?.id,
        branchName: activeBranch ? (isEn ? activeBranch.nameEn : activeBranch.nameAr) : undefined,
        tableNumber: posOrderType === 'dine_in' ? posTableNo.trim() || 'T-01' : undefined,
        deliveryAddress: posOrderType === 'delivery' ? posAddress.trim() : undefined,
        notes: posKitchenNote.trim() || undefined,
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
      setPosKitchenNote('');
      setPosPromoCode('');
      showNotice(
        isEn
          ? `Order #${order.orderNumber} created and routed to kitchen.`
          : `تم تسجيل الطلب #${order.orderNumber} وترحيله للمطبخ`,
      );
      if (openSettleImmediately) {
        openSettleDialog(order);
      } else {
        setSubTab('floor_checks');
      }
    } finally {
      setPosSubmitting(false);
    }
  };

  const skinOptions: Array<{ id: SalatyUiStyle; ar: string; en: string }> = [
    { id: 'navy_cream', ar: 'كحلي وكريمي', en: 'Navy & Cream' },
    { id: 'obsidian_dark', ar: 'داكن احترافي', en: 'Obsidian Dark' },
    { id: 'classic_express', ar: 'كلاسيكي سريع', en: 'Classic Express' },
  ];

  return (
    <div className={`rounded-2xl border overflow-hidden transition-colors ${skinTokens.shell}`}>
      {/* Salaty POS Top Chrome Bar (Matching Screenshot Aesthetic) */}
      <div className={`px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 ${skinTokens.headerBar}`}>
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 rounded-xl bg-white/10 shrink-0">
            <Receipt className="w-5 h-5 text-[#F97316]" />
          </div>
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-extrabold truncate">
              {isEn ? 'Salaty POS · Floor, Checks & Drawer' : 'صالتي | الكاشير وإدارة الصالة والدرج'}
            </div>
            <div className="text-[11px] opacity-80 truncate">
              {isEn
                ? `${activeBranch ? activeBranch.nameEn : activeRestaurant.nameEn} · Cashier: ${actorName}`
                : `${activeBranch ? activeBranch.nameAr : activeRestaurant.nameAr} · الكاشير: ${actorName}`}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick POS Top-Bar Order Type Segmented Switcher (Reference Screenshot 1) */}
          {subTab === 'quick_pos' && (
            <div className="hidden md:flex items-center gap-1.5 bg-white/10 p-1 rounded-xl">
              {posOrderType === 'dine_in' && posTableNo && (
                <span className="px-2 py-1 text-[11px] font-bold text-[#FDBA74] font-mono">
                  {isEn ? `Table ${posTableNo}` : `طاولة ${posTableNo}`}
                </span>
              )}
              {(['dine_in', 'pickup', 'delivery'] as const).map((ot) => (
                <button
                  key={ot}
                  type="button"
                  onClick={() => setPosOrderType(ot)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-colors ${
                    posOrderType === ot
                      ? 'bg-white text-[#0E2356] shadow-xs'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  {ot === 'pickup'
                    ? isEn
                      ? 'Takeaway'
                      : 'تيك أواي'
                    : ot === 'delivery'
                      ? isEn
                        ? 'Delivery'
                        : 'توصيل'
                      : isEn
                        ? 'Dine-In'
                        : 'صالة'}
                </button>
              ))}
            </div>
          )}

          {/* Selectable POS UI Skin */}
          <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-white/10 text-[11px]">
            <Palette className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
            <select
              value={salatyUiStyle}
              onChange={(e) => setSalatyUiStyle(e.target.value as SalatyUiStyle)}
              aria-label={isEn ? 'POS Interface Theme' : 'تصميم شاشة الكاشير'}
              className="bg-transparent text-white font-bold focus:outline-none cursor-pointer"
            >
              {skinOptions.map((s) => (
                <option key={s.id} value={s.id} className="text-slate-900">
                  {isEn ? s.en : s.ar}
                </option>
              ))}
            </select>
          </div>

          {/* 4 Salaty Workspace Subtabs */}
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'quick_pos', ar: 'الكاشير', en: 'POS' },
                { id: 'floor_checks', ar: `الصالة (${openOrders.length})`, en: `Floor (${openOrders.length})` },
                { id: 'salaty_overview', ar: 'مؤشرات اليوم', en: 'Dashboard' },
                { id: 'drawer_shift', ar: 'الدرج والوردية', en: 'Cash Drawer' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition-colors ${
                  subTab === t.id
                    ? 'bg-[#F97316] text-white shadow-sm'
                    : 'bg-white/10 text-white/85 hover:bg-white/20'
                }`}
              >
                {isEn ? t.en : t.ar}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-5">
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

        {/* SUBTAB 0: SALATY HOURLY KPI DASHBOARD */}
        {subTab === 'salaty_overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className={`p-4 rounded-xl border ${skinTokens.surface}`}>
                <div className="text-xs opacity-70">{isEn ? "Today's Sales" : 'مبيعات اليوم'}</div>
                <div className="mt-1.5 text-2xl font-black tabular-nums" dir="ltr">
                  {salatyKpis.totalSales.toLocaleString(undefined, { maximumFractionDigits: 0 })} {activeRestaurant.currency}
                </div>
              </div>
              <div className={`p-4 rounded-xl border ${skinTokens.surface}`}>
                <div className="text-xs opacity-70">{isEn ? 'Total Orders' : 'عدد الطلبات'}</div>
                <div className="mt-1.5 text-2xl font-black tabular-nums">{salatyKpis.count}</div>
              </div>
              <div className={`p-4 rounded-xl border ${skinTokens.surface}`}>
                <div className="text-xs opacity-70">{isEn ? 'Average Ticket' : 'متوسط الفاتورة'}</div>
                <div className="mt-1.5 text-2xl font-black tabular-nums" dir="ltr">
                  {salatyKpis.avgTicket.toFixed(1)} {activeRestaurant.currency}
                </div>
              </div>
              <div className={`p-4 rounded-xl border ${skinTokens.surface}`}>
                <div className="text-xs opacity-70">{isEn ? 'Cash in Drawer' : 'الرصيد المتوقع بالدرج'}</div>
                <div className="mt-1.5 text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums" dir="ltr">
                  {salatyKpis.drawerCash.toFixed(0)} {activeRestaurant.currency}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Sales by Hour Chart */}
              <div className={`lg:col-span-7 p-5 rounded-2xl border space-y-4 ${skinTokens.surface}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#F97316]" />
                    <h3 className="text-sm font-extrabold">
                      {isEn ? 'Sales by Hour' : 'المبيعات بالساعة'}
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-[#F97316] tabular-nums">
                    {isEn ? 'Peak:' : 'الذروة:'} {salatyKpis.peakBar?.label} ({salatyKpis.peakBar?.amount} {activeRestaurant.currency})
                  </span>
                </div>

                <div className="h-48 flex items-end gap-2 pt-4 border-b border-current/10">
                  {salatyKpis.hourlyBars.map((bar) => {
                    const heightPct = Math.max(8, Math.round((bar.amount / salatyKpis.maxHourAmount) * 100));
                    const isPeak = bar.hour === salatyKpis.peakBar?.hour && bar.amount > 0;
                    return (
                      <div key={bar.hour} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <span className="text-[10px] font-mono tabular-nums opacity-75">
                          {bar.amount > 0 ? bar.amount : ''}
                        </span>
                        <div
                          className={`w-full max-w-[32px] rounded-t-md transition-all ${
                            isPeak ? 'bg-[#F97316]' : 'bg-[#0E2356] dark:bg-sky-500/80'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                        <span className="text-[10px] font-mono opacity-65">{bar.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Stack: Opening vs Live Cash Drawer Card + Live Active Checks (Reference Screenshot 3) */}
              <div className="lg:col-span-5 space-y-4">
                <div className={`p-4 rounded-2xl border space-y-2.5 ${skinTokens.surface}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold flex items-center gap-1.5">
                      <Wallet className="w-4 h-4 text-[#F97316]" />
                      <span>{isEn ? 'Cash Drawer Live Check' : 'مراجعة خزينة الدرج اللحظية'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSubTab('drawer_shift')}
                      className="text-[11px] font-bold text-[#F97316] hover:underline"
                    >
                      {isEn ? 'Shift Details' : 'تفاصيل الوردية'}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className={`p-2.5 rounded-xl border ${skinTokens.mutedSurface}`}>
                      <div className="text-[10px] opacity-70">{isEn ? 'Opening' : 'العهدة'}</div>
                      <div className="font-mono font-extrabold tabular-nums mt-0.5">
                        {(openShiftRec?.openingFloat || 0).toFixed(0)}
                      </div>
                    </div>
                    <div className={`p-2.5 rounded-xl border ${skinTokens.mutedSurface}`}>
                      <div className="text-[10px] opacity-70">{isEn ? 'Cash Sales' : 'كاش الوردية'}</div>
                      <div className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                        +{(openShiftRec?.cashSales || 0).toFixed(0)}
                      </div>
                    </div>
                    <div className={`p-2.5 rounded-xl border ${skinTokens.mutedSurface}`}>
                      <div className="text-[10px] opacity-70">{isEn ? 'Expected' : 'المتوقع'}</div>
                      <div className="font-mono font-extrabold text-[#F97316] tabular-nums mt-0.5">
                        {salatyKpis.drawerCash.toFixed(0)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className={`p-5 rounded-2xl border space-y-3 ${skinTokens.surface}`}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold">{isEn ? 'Live Active Checks' : 'الشيكات الجارية الآن'}</h3>
                    <button
                      type="button"
                      onClick={() => setSubTab('floor_checks')}
                      className="text-xs font-bold text-[#F97316] hover:underline"
                    >
                      {isEn ? 'View All' : 'عرض الكل'}
                    </button>
                  </div>

                  <div className="space-y-2 max-h-44 overflow-y-auto">
                    {openOrders.length === 0 ? (
                      <div className="py-6 text-center text-xs opacity-60">
                        {isEn ? 'No open checks right now.' : 'لا توجد شيكات مفتوحة حالياً.'}
                      </div>
                    ) : (
                      openOrders.slice(0, 6).map((o) => (
                        <div
                          key={o.id}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${skinTokens.mutedSurface}`}
                        >
                          <div className="min-w-0">
                            <div className="font-mono font-bold truncate">
                              #{o.orderNumber} · {o.tableNumber || o.orderType.toUpperCase()}
                            </div>
                            <div className="text-[11px] opacity-70 truncate">
                              {o.items.length} {isEn ? 'items' : 'أصناف'} · {o.customerName}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openSettleDialog(o)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold tabular-nums shrink-0 ${skinTokens.accentBtn}`}
                          >
                            {o.total.toFixed(0)} {activeRestaurant.currency}
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 1: FLOOR PLAN + OPEN CHECKS */}
        {subTab === 'floor_checks' && (
          <div className="space-y-6">
            {/* Floor Summary + Status Filters + Toggle Classic Dot Map */}
            <div className={`p-4 rounded-2xl border space-y-4 ${skinTokens.surface}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', ar: `الكل (${floorCounts.total})`, en: `All (${floorCounts.total})` },
                      { id: 'free', ar: `متاحة (${floorCounts.free})`, en: `Free (${floorCounts.free})` },
                      { id: 'occupied', ar: `مشغولة (${floorCounts.occupied})`, en: `Occupied (${floorCounts.occupied})` },
                      { id: 'reserved', ar: `محجوزة (${floorCounts.reserved})`, en: `Reserved (${floorCounts.reserved})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFloorStatusFilter(f.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                        floorStatusFilter === f.id
                          ? 'bg-[#0E2356] text-white border-[#0E2356] dark:bg-[#F97316] dark:text-slate-950'
                          : 'border-current/15 opacity-80 hover:opacity-100'
                      }`}
                    >
                      {isEn ? f.en : f.ar}
                    </button>
                  ))}
                  <span className="px-2.5 py-1 rounded-lg bg-[#F97316]/15 text-[#9A3412] dark:text-[#FDBA74] text-[11px] font-mono font-extrabold tabular-nums">
                    {isEn ? 'Open Total:' : 'إجمالي المفتوح:'}{' '}
                    {openOrders.reduce((s, o) => s + o.total, 0).toFixed(0)} {activeRestaurant.currency}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowFloorDotMap((v) => !v)}
                  className="px-3 py-1.5 rounded-lg border border-current/20 text-xs font-bold inline-flex items-center gap-1.5 hover:border-[#F97316]"
                >
                  <LayoutGrid className="w-3.5 h-3.5 text-[#F97316]" />
                  <span>
                    {showFloorDotMap
                      ? isEn
                        ? 'Show 16-Card Floor Grid'
                        : 'عرض كروت الطاولات'
                      : isEn
                        ? 'Interactive Floor Dot Map'
                        : 'خريطة الطاولات التفصيلية'}
                  </span>
                </button>
              </div>

              {showFloorDotMap ? (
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
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {visibleFloorCards.map(({ table, activeOrders, total, status }) => (
                    <button
                      key={table.id}
                      type="button"
                      onClick={() => handleTableSelectFromMap(table, activeOrders)}
                      className={`p-3.5 rounded-xl border text-start transition-transform hover:-translate-y-0.5 space-y-1.5 ${
                        status === 'occupied'
                          ? skinTokens.tableOcc
                          : status === 'reserved'
                            ? 'bg-[#F97316] text-white border-[#F97316]'
                            : skinTokens.tableFree
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-black font-mono">{table.tableNumber}</span>
                        <span className="text-[11px] font-bold opacity-85">
                          {status === 'occupied'
                            ? isEn
                              ? 'Occupied'
                              : 'مشغولة'
                            : status === 'reserved'
                              ? isEn
                                ? 'Reserved'
                                : 'محجوزة'
                              : isEn
                                ? 'Free'
                                : 'متاحة'}
                        </span>
                      </div>
                      {status === 'occupied' ? (
                        <div className="text-xs font-mono font-extrabold tabular-nums">
                          {total.toFixed(2)} {activeRestaurant.currency} · {activeOrders.length} {isEn ? 'chk' : 'شيك'}
                        </div>
                      ) : (
                        <div className="text-[11px] opacity-75">
                          {isEn ? `Seats: ${table.seats}` : `السعة: ${table.seats} أفراد`}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Active Open Checks List */}
            <div className="space-y-3">
              <h3 className="text-sm font-black">
                {isEn ? `Open Checks Ready for Cashier (${openOrders.length})` : `الشيكات المفتوحة لدى الكاشير (${openOrders.length})`}
              </h3>
              {openOrders.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-current/25 text-center text-xs opacity-60">
                  {isEn ? 'All checks settled!' : 'لا توجد شيكات مفتوحة حالياً.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {openOrders.map((order) => (
                    <div
                      key={order.id}
                      className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${skinTokens.surface}`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-black font-mono">
                              #{order.orderNumber} ·{' '}
                              {order.tableNumber
                                ? `${isEn ? 'Table' : 'طاولة'} ${order.tableNumber}`
                                : order.orderType.toUpperCase()}
                            </div>
                            <div className="text-xs font-semibold opacity-80">
                              {order.customerName}
                              {order.customerPhone ? ` · ${order.customerPhone}` : ''}
                            </div>
                          </div>
                          <div className="text-end">
                            <div className="text-base font-black text-[#F97316] tabular-nums">
                              {order.total.toFixed(2)} {activeRestaurant.currency}
                            </div>
                            <div className="text-[10px] opacity-65 tabular-nums">
                              {order.items.length} {isEn ? 'lines' : 'أصناف'}
                            </div>
                          </div>
                        </div>

                        <div className="border-t border-current/10 pt-2 space-y-1 max-h-36 overflow-y-auto text-xs">
                          {order.items.map((it) => (
                            <div key={it.id} className="flex items-center justify-between gap-2">
                              <span className="truncate opacity-85">
                                <span className="font-mono font-bold text-[#F97316] me-1">
                                  {it.quantity}x
                                </span>
                                {isEn ? it.nameEn : it.nameAr}
                              </span>
                              <span className="font-mono tabular-nums opacity-70 shrink-0">
                                {it.lineTotal.toFixed(2)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-current/10 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              enqueueThermalPrintJob(order, 'cashier', 'browser', 80);
                              setTicketModal(buildCustomerReceiptTicket(activeRestaurant, order, lang, 80));
                            }}
                            className="p-2 rounded-lg border border-current/20 hover:border-[#F97316]"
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
                            className="px-2.5 py-1.5 rounded-lg border border-current/20 text-[11px] font-bold hover:border-[#F97316]"
                          >
                            {isEn ? 'Edit / Void' : 'تعديل بسبب'}
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => openSettleDialog(order)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap ${skinTokens.accentBtn}`}
                        >
                          {isEn ? 'Settle & Close' : 'تحصيل وإغلاق'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {recentClosedOrders.length > 0 && (
              <div className={`p-4 rounded-2xl border space-y-2.5 ${skinTokens.surface}`}>
                <div className="flex items-center gap-1.5 text-xs font-bold opacity-80">
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    {isEn
                      ? 'Recently Settled Checks (Locked — Accountant / Owner Only)'
                      : 'آخر الشيكات المغلقة (مقفولة تلقائياً)'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                  {recentClosedOrders.map((co) => (
                    <div
                      key={co.id}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${skinTokens.mutedSurface}`}
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-bold truncate">
                          #{co.orderNumber} · {co.customerName}
                        </div>
                        <div className="text-[10px] opacity-65 tabular-nums">
                          {co.paymentMethod?.toUpperCase() || 'CASH'}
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

        {/* SUBTAB 2: QUICK POS REGISTER (Matching Navy/Cream/Orange Layout) */}
        {subTab === 'quick_pos' && (
          <div className="space-y-4">
            {/* Held Orders Bar */}
            {heldOrders.length > 0 && (
              <div className={`p-3 rounded-xl border flex flex-wrap items-center gap-2 text-xs ${skinTokens.surface}`}>
                <span className="font-bold inline-flex items-center gap-1.5 text-[#F97316]">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Held Orders:' : 'فواتير معلقة:'}</span>
                </span>
                {heldOrders.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => handleResumeHeldOrder(h.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${skinTokens.navyBtn}`}
                  >
                    <Play className="w-3 h-3 text-[#F97316]" />
                    <span>{h.label} ({h.items.length})</span>
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left Category Rail */}
              <div className={`lg:col-span-2 p-3 rounded-2xl border space-y-1.5 ${skinTokens.surface}`}>
                <div className="text-xs font-extrabold px-2 pb-1.5 border-b border-current/10">
                  {isEn ? 'Categories' : 'الأقسام'}
                </div>
                <button
                  type="button"
                  onClick={() => setPosCategory('all')}
                  className={`w-full text-start px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                    posCategory === 'all' ? skinTokens.navyBtn : 'hover:bg-current/5'
                  }`}
                >
                  {isEn ? 'All Items' : 'كل الأصناف'}
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setPosCategory(cat.id)}
                    className={`w-full text-start px-3 py-2 rounded-xl text-xs font-bold transition-colors truncate ${
                      posCategory === cat.id ? skinTokens.navyBtn : 'hover:bg-current/5'
                    }`}
                  >
                    {isEn ? cat.nameEn : cat.nameAr}
                  </button>
                ))}
              </div>

              {/* Center Menu Items */}
              <div className={`lg:col-span-6 p-4 rounded-2xl border space-y-3.5 ${skinTokens.surface}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold">{isEn ? 'Menu Items' : 'أصناف المنيو'}</h3>
                    <div className="text-[11px] opacity-65 tabular-nums">
                      {posFilteredItems.length} {isEn ? 'available items' : 'صنف متاح'}
                    </div>
                  </div>
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search className="w-4 h-4 opacity-50 absolute top-2.5 start-3" />
                    <input
                      type="text"
                      value={posSearch}
                      onChange={(e) => setPosSearch(e.target.value)}
                      placeholder={isEn ? 'Search items...' : 'ابحث عن صنف...'}
                      className={`w-full ps-9 pe-3 py-2 text-xs rounded-xl border ${skinTokens.mutedSurface}`}
                    />
                  </div>
                </div>

                <div className="space-y-2 max-h-[500px] overflow-y-auto pe-1">
                  {posFilteredItems.map((item) => {
                    const defaultSize = item.sizes[0];
                    const price = defaultSize ? defaultSize.price : item.basePrice;
                    const key = `${item.id}::${defaultSize?.nameEn || ''}`;
                    const inCartQty = posCart
                      .filter((line) => line.menuItem.id === item.id)
                      .reduce((sum, line) => sum + line.quantity, 0);
                    const isFlashing = lastAddedPosKey === key;
                    const alert86 = auto86Map.get(item.id);
                    const isBlocked86 = alert86?.status === 'blocked';

                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={0}
                        data-pos-add="1"
                        onClick={() => handlePosQuickAdd(item)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handlePosQuickAdd(item);
                          }
                        }}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2.5 select-none transition-all ${
                          isBlocked86
                            ? 'opacity-60 border-rose-300 dark:border-rose-800 bg-rose-50/40 dark:bg-rose-950/20 cursor-not-allowed'
                            : 'cursor-pointer hover:border-[#F97316]/70'
                        } ${
                          isFlashing ? 'soufra-pos-flash bg-[#F97316]/12 border-[#F97316]' : ''
                        } ${
                          inCartQty > 0
                            ? 'border-[#F97316]/70 ring-1 ring-[#F97316]/25'
                            : !isBlocked86
                              ? skinTokens.mutedSurface
                              : ''
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs sm:text-sm font-extrabold truncate">
                              {isEn ? item.nameEn : item.nameAr}
                            </span>
                            {isBlocked86 && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold shrink-0">
                                86
                              </span>
                            )}
                            {alert86?.status === 'override_active' && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-extrabold shrink-0 tabular-nums">
                                +{alert86.overrideRemaining}
                              </span>
                            )}
                            {inCartQty > 0 && (
                              <span className="px-1.5 py-0.5 rounded-md bg-[#F97316] text-slate-950 font-mono text-[10px] font-black tabular-nums shrink-0">
                                ×{inCartQty}
                              </span>
                            )}
                            {isFlashing && (
                              <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 shrink-0">
                                +1
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] opacity-70 truncate">
                            {isBlocked86
                              ? isEn
                                ? `Out of stock: ${alert86.blockingItemNameEn}`
                                : `موقوف لنفاد: ${alert86.blockingItemNameAr}`
                              : isEn
                                ? item.descriptionEn
                                : item.descriptionAr}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <span className="font-mono text-xs sm:text-sm font-extrabold tabular-nums">
                            {price.toFixed(2)}
                          </span>
                          {inCartQty > 0 && (
                            <button
                              type="button"
                              onClick={() => handlePosQuickDecrement(key)}
                              aria-label={isEn ? 'Decrease' : 'إنقاص'}
                              className="w-7 h-7 rounded-lg border border-current/25 flex items-center justify-center font-bold hover:bg-rose-500/15"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            data-pos-add="1"
                            onClick={() => handlePosQuickAdd(item)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1 ${skinTokens.navyBtn}`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{inCartQty > 0 ? (isEn ? '+1' : '+١') : isEn ? 'Add' : 'إضافة'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Current Order Ticket */}
              <div className={`lg:col-span-4 p-4 rounded-2xl border space-y-3.5 ${skinTokens.surface}`}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-black flex items-center gap-1.5">
                    <ShoppingBag className="w-4 h-4 text-[#F97316]" />
                    <span>{isEn ? 'Current Order' : 'الفاتورة الحالية'}</span>
                  </h3>
                  <div className="flex items-center gap-1">
                    {(['dine_in', 'pickup', 'delivery'] as const).map((ot) => (
                      <button
                        key={ot}
                        type="button"
                        onClick={() => setPosOrderType(ot)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${
                          posOrderType === ot
                            ? 'bg-[#0E2356] text-white border-[#0E2356] dark:bg-[#F97316] dark:text-slate-950'
                            : 'border-current/15 opacity-75'
                        }`}
                      >
                        {ot === 'pickup'
                          ? isEn
                            ? 'Takeaway'
                            : 'تيك أواي'
                          : ot === 'delivery'
                            ? isEn
                              ? 'Delivery'
                              : 'توصيل'
                            : isEn
                              ? 'Dine-In'
                              : 'صالة'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <input
                    type="text"
                    value={posCustomerName}
                    onChange={(e) => setPosCustomerName(e.target.value)}
                    placeholder={isEn ? 'Guest Name' : 'اسم العميل'}
                    className={`px-3 py-2 rounded-xl border ${skinTokens.mutedSurface}`}
                  />
                  <input
                    type="text"
                    value={posCustomerPhone}
                    onChange={(e) => setPosCustomerPhone(e.target.value)}
                    placeholder={isEn ? 'Phone' : 'الهاتف'}
                    dir="ltr"
                    className={`px-3 py-2 rounded-xl border font-mono ${skinTokens.mutedSurface}`}
                  />
                  {posOrderType === 'dine_in' && (
                    <input
                      type="text"
                      value={posTableNo}
                      onChange={(e) => setPosTableNo(e.target.value)}
                      placeholder={isEn ? 'Table # (T-01)' : 'رقم الطاولة'}
                      className={`col-span-2 px-3 py-2 rounded-xl border ${skinTokens.mutedSurface}`}
                    />
                  )}
                  {posOrderType === 'delivery' && (
                    <input
                      type="text"
                      value={posAddress}
                      onChange={(e) => setPosAddress(e.target.value)}
                      placeholder={isEn ? 'Delivery Address' : 'عنوان التوصيل'}
                      className={`col-span-2 px-3 py-2 rounded-xl border ${skinTokens.mutedSurface}`}
                    />
                  )}
                </div>

                {posCart.length === 0 ? (
                  <div className="py-8 text-center text-xs opacity-60">
                    {isEn ? 'Select items to build an order.' : 'اضغط إضافة على الأصناف لبدء الشيك.'}
                  </div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {posCart.map((c) => (
                      <div
                        key={c.key}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${skinTokens.mutedSurface}`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate">{isEn ? c.menuItem.nameEn : c.menuItem.nameAr}</div>
                          <div className="text-[11px] font-mono text-[#F97316] tabular-nums">
                            {(c.unitPrice * c.quantity).toFixed(2)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setPosCart((prev) =>
                                prev
                                  .map((x) => (x.key === c.key ? { ...x, quantity: x.quantity - 1 } : x))
                                  .filter((x) => x.quantity > 0),
                              )
                            }
                            className="w-6 h-6 rounded border border-current/25 font-bold"
                          >
                            -
                          </button>
                          <span className="w-5 text-center font-mono font-bold tabular-nums">{c.quantity}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setPosCart((prev) =>
                                prev.map((x) => (x.key === c.key ? { ...x, quantity: x.quantity + 1 } : x)),
                              )
                            }
                            className="w-6 h-6 rounded border border-current/25 font-bold"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <input
                  type="text"
                  value={posKitchenNote}
                  onChange={(e) => setPosKitchenNote(e.target.value)}
                  placeholder={isEn ? 'Kitchen note (optional)...' : 'ملاحظة للمطبخ (اختياري)...'}
                  className={`w-full px-3 py-2 rounded-xl border text-xs ${skinTokens.mutedSurface}`}
                />

                <input
                  type="text"
                  value={posPromoCode}
                  onChange={(e) => setPosPromoCode(e.target.value)}
                  placeholder={isEn ? 'Promo code (optional)' : 'كود خصم (اختياري)'}
                  dir="ltr"
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-mono ${skinTokens.mutedSurface}`}
                />

                <div className="space-y-1.5 pt-2 border-t border-current/10 text-xs">
                  <div className="flex justify-between opacity-75">
                    <span>{isEn ? 'Subtotal' : 'المجموع الفرعي'}</span>
                    <span className="font-mono tabular-nums">{posSubtotal.toFixed(2)}</span>
                  </div>
                  {posDiscount > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span>{isEn ? 'Discount' : 'الخصم'}</span>
                      <span className="font-mono tabular-nums">-{posDiscount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between opacity-75">
                    <span>{isEn ? `Tax (${activeRestaurant.taxRate}%)` : `الضريبة (${activeRestaurant.taxRate}%)`}</span>
                    <span className="font-mono tabular-nums">{posTaxEstimate.toFixed(2)}</span>
                  </div>
                  {posServiceEstimate > 0 && (
                    <div className="flex justify-between opacity-75">
                      <span>{isEn ? `Service (${activeRestaurant.serviceCharge}%)` : `الخدمة (${activeRestaurant.serviceCharge}%)`}</span>
                      <span className="font-mono tabular-nums">{posServiceEstimate.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-black pt-1">
                    <span>{isEn ? 'Total' : 'الإجمالي'}</span>
                    <span className="font-mono text-[#F97316] tabular-nums">
                      {posEstimatedTotal.toFixed(2)} {activeRestaurant.currency}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={posCart.length === 0}
                    onClick={handleHoldCurrentOrder}
                    className="py-2.5 px-3 rounded-xl border border-current/20 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:border-[#F97316] disabled:opacity-45"
                  >
                    <PauseCircle className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Hold Order' : 'تعليق الفاتورة'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={posCart.length === 0 || posSubmitting}
                    onClick={() => void handleSubmitQuickPos(false)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-extrabold disabled:opacity-45 ${skinTokens.navyBtn}`}
                  >
                    {isEn ? 'Send to Kitchen' : 'إرسال للمطبخ'}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={posCart.length === 0 || posSubmitting}
                  onClick={() => void handleSubmitQuickPos(true)}
                  className={`w-full py-3 rounded-xl text-xs font-black disabled:opacity-45 ${skinTokens.accentBtn}`}
                >
                  {posSubmitting
                    ? isEn
                      ? 'Saving...'
                      : 'جاري الحفظ...'
                    : isEn
                      ? 'Confirm & Open Checkout'
                      : 'حفظ الشيك والتحصيل الفوري'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 3: CASH DRAWER & SHIFT + BILL DENOMINATION COUNTER */}
        {subTab === 'drawer_shift' && (
          <div className="space-y-5">
            {!openShiftRec ? (
              <div className={`p-5 rounded-2xl border max-w-lg space-y-4 ${skinTokens.surface}`}>
                <h3 className="text-sm font-black flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#F97316]" />
                  <span>{isEn ? 'Open New Shift & Cash Drawer' : 'فتح وردية ودرج كاشير جديد'}</span>
                </h3>
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block opacity-70 mb-1">{isEn ? 'Shift Slot' : 'الفترة / الوردية'}</label>
                    <select
                      value={newSlotName}
                      onChange={(e) => setNewSlotName(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl border ${skinTokens.mutedSurface}`}
                    >
                      {shiftSlots.map((s) => (
                        <option key={s.id} value={s.nameAr}>
                          {isEn ? s.nameEn : s.nameAr}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block opacity-70 mb-1">
                      {isEn ? 'Opening Float (Petty Cash)' : 'العهدة الافتتاحية (رصيد بداية الدرج)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={newFloatInput}
                      onChange={(e) => setNewFloatInput(e.target.value)}
                      dir="ltr"
                      className={`w-full px-3 py-2 rounded-xl border font-mono tabular-nums ${skinTokens.mutedSurface}`}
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
                      showNotice(isEn ? 'Shift opened cleanly.' : 'تم فتح الوردية ودرج النقدية بنجاح');
                    }}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                  >
                    {isEn ? 'Start Shift Now' : 'بدء الوردية الآن'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className={`lg:col-span-7 p-5 rounded-2xl border space-y-4 ${skinTokens.surface}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black">
                        {openShiftRec.slotName} · {openShiftRec.cashierName}
                      </h3>
                      <div className="text-[11px] opacity-65">
                        {isEn ? 'Started:' : 'بدأت:'} {new Date(openShiftRec.startedAt).toLocaleString()}
                      </div>
                    </div>
                    <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                      {isEn ? 'OPEN SHIFT' : 'وردية مفتوحة'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div className={`p-3 rounded-xl border ${skinTokens.mutedSurface}`}>
                      <div className="opacity-70">{isEn ? 'Opening Float' : 'العهدة الافتتاحية'}</div>
                      <div className="mt-1 text-base font-black tabular-nums">
                        {openShiftRec.openingFloat.toFixed(2)}
                      </div>
                    </div>
                    <div className={`p-3 rounded-xl border ${skinTokens.mutedSurface}`}>
                      <div className="opacity-70">{isEn ? 'Cash Sales' : 'مبيعات الكاش'}</div>
                      <div className="mt-1 text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {openShiftRec.cashSales.toFixed(2)}
                      </div>
                    </div>
                    <div className={`p-3 rounded-xl border ${skinTokens.mutedSurface}`}>
                      <div className="opacity-70">{isEn ? 'Visa Sales' : 'مبيعات الفيزا'}</div>
                      <div className="mt-1 text-base font-black text-sky-600 dark:text-sky-400 tabular-nums">
                        {openShiftRec.visaSales.toFixed(2)}
                      </div>
                    </div>
                    <div className={`p-3 rounded-xl border ${skinTokens.mutedSurface}`}>
                      <div className="opacity-70">{isEn ? 'Drawer Expenses' : 'مصروفات الدرج'}</div>
                      <div className="mt-1 text-base font-black text-rose-600 dark:text-rose-400 tabular-nums">
                        -{openShiftRec.expensesTotal.toFixed(2)}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10">
                      <div className="text-amber-700 dark:text-amber-300 font-semibold">
                        {isEn ? '5-EGP Diff (Cashier)' : 'فرق فكة 5 ج (للكاشير)'}
                      </div>
                      <div className="mt-1 text-base font-black text-amber-600 dark:text-amber-400 tabular-nums">
                        +{(openShiftRec.drawerDiffTotal || 0).toFixed(2)}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10">
                      <div className="text-emerald-700 dark:text-emerald-300 font-semibold">
                        {isEn ? 'Net Cash To Remit' : 'صافي الكاش للتوريد'}
                      </div>
                      <div className="mt-1 text-base font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {(openShiftRec.netCashToRemit ?? openShiftRec.expectedCash).toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {/* Interactive Bill Denomination Counter */}
                  <div className={`p-4 rounded-xl border space-y-3 ${skinTokens.mutedSurface}`}>
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span>{isEn ? 'Bill Denomination Counter' : 'حاسبة جرد الفئات النقدية'}</span>
                      <button
                        type="button"
                        onClick={() => setCloseActualCash(String(billCountTotal))}
                        className="text-[#F97316] hover:underline tabular-nums"
                      >
                        {isEn ? 'Apply Sum:' : 'اعتماد الإجمالي:'} {billCountTotal} {activeRestaurant.currency}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      {DENOMINATIONS.map((denom) => (
                        <div
                          key={denom}
                          className={`p-2 rounded-lg border flex items-center justify-between gap-1.5 ${skinTokens.surface}`}
                        >
                          <span className="font-mono font-bold tabular-nums">{denom}</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setBillCounts((prev) => ({
                                  ...prev,
                                  [denom]: Math.max(0, (prev[denom] || 0) - 1),
                                }))
                              }
                              className="w-5 h-5 rounded border border-current/25 font-bold"
                            >
                              -
                            </button>
                            <span className="w-5 text-center font-mono tabular-nums">
                              {billCounts[denom] || 0}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setBillCounts((prev) => ({
                                  ...prev,
                                  [denom]: (prev[denom] || 0) + 1,
                                }))
                              }
                              className="w-5 h-5 rounded border border-current/25 font-bold"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Close Shift Form */}
                  <div className="pt-3 border-t border-current/10 flex flex-wrap items-end gap-3 text-xs">
                    <div className="flex-1 min-w-[180px]">
                      <label className="block opacity-70 mb-1">
                        {isEn ? 'Actual Counted Cash in Drawer' : 'النقدية الفعلية المعدودة عند التقفيل'}
                      </label>
                      <input
                        type="number"
                        value={closeActualCash}
                        onChange={(e) => setCloseActualCash(e.target.value)}
                        placeholder={String(
                          (openShiftRec.netCashToRemit ?? openShiftRec.expectedCash).toFixed(2),
                        )}
                        dir="ltr"
                        className={`w-full px-3 py-2 rounded-xl border font-mono tabular-nums ${skinTokens.mutedSurface}`}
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
                        showNotice(isEn ? 'Shift closed & locked.' : 'تم تقفيل الوردية وتسجيل الجرد بنجاح');
                      }}
                      className="px-4 py-2.5 rounded-xl bg-rose-600 text-white font-bold hover:bg-rose-700 whitespace-nowrap"
                    >
                      {isEn ? 'Close & Reconcile Shift' : 'إغلاق الوردية وتقفيل الدرج'}
                    </button>
                  </div>
                </div>

                {/* Drawer Expenses Recorder */}
                <div className={`lg:col-span-5 p-5 rounded-2xl border space-y-4 ${skinTokens.surface}`}>
                  <h3 className="text-sm font-black">{isEn ? 'Drawer Petty Expenses' : 'مصروفات درج النقدية'}</h3>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <input
                      type="number"
                      min={1}
                      value={expenseAmt}
                      onChange={(e) => setExpenseAmt(e.target.value)}
                      placeholder={isEn ? 'Amount' : 'المبلغ'}
                      dir="ltr"
                      className={`w-24 px-3 py-2 rounded-xl border font-mono tabular-nums ${skinTokens.mutedSurface}`}
                    />
                    <input
                      type="text"
                      value={expenseDesc}
                      onChange={(e) => setExpenseDesc(e.target.value)}
                      placeholder={isEn ? 'Description (ice, supplies...)' : 'البيان (ثلج، مستلزمات...)'}
                      className={`flex-1 min-w-[140px] px-3 py-2 rounded-xl border ${skinTokens.mutedSurface}`}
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
                        showNotice(isEn ? 'Expense recorded.' : 'تم خصم المصروف من الدرج');
                      }}
                      className={`px-3.5 py-2 rounded-xl font-bold ${skinTokens.accentBtn}`}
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
                          className={`p-2.5 rounded-xl border flex items-center justify-between ${skinTokens.mutedSurface}`}
                        >
                          <div>
                            <div className="font-bold">{ex.description}</div>
                            <div className="text-[10px] opacity-65">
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
      </div>

      {/* SETTLEMENT MODAL WITH SPLIT PAYMENT, 5-EGP ROUNDING & LIVE RECEIPT PREVIEW */}
      {settlingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className={`w-full max-w-2xl rounded-2xl border p-5 shadow-2xl max-h-[92vh] overflow-y-auto ${skinTokens.surface}`}>
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-current/10">
              <div>
                <h3 className="text-base font-black flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[#F97316]" />
                  <span>
                    {isEn
                      ? `Settle Check #${settlingOrder.orderNumber}`
                      : `تحصيل وإغلاق الشيك #${settlingOrder.orderNumber}`}
                  </span>
                </h3>
                <p className="text-xs opacity-70">
                  {settlingOrder.customerName}
                  {settlingOrder.tableNumber ? ` · ${isEn ? 'Table' : 'طاولة'} ${settlingOrder.tableNumber}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettlingOrder(null)}
                className="p-1.5 rounded-lg border border-current/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-4">
              <div className="md:col-span-7 space-y-3">
                <div className="p-3.5 rounded-xl border border-[#F97316]/40 bg-[#F97316]/10 flex items-center justify-between">
                  <span className="text-xs font-bold">{isEn ? 'Check Total Due' : 'إجمالي الفاتورة المستحق'}</span>
                  <span className="text-xl font-black text-[#F97316] font-mono tabular-nums">
                    {settlingOrder.total.toFixed(2)} {activeRestaurant.currency}
                  </span>
                </div>

                <div className={`grid ${operatingBlueprint.enableHotelPms && occupiedHotelRooms.length > 0 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'} gap-2 text-xs`}>
                  <button
                    type="button"
                    onClick={() => setPayMethod('cash')}
                    className={`py-2.5 px-3 rounded-xl font-bold border flex items-center justify-center gap-1.5 ${
                      payMethod === 'cash' ? skinTokens.navyBtn : 'border-current/20'
                    }`}
                  >
                    <Banknote className="w-4 h-4" />
                    <span>{isEn ? 'Cash' : 'كاش'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayMethod('visa')}
                    className={`py-2.5 px-3 rounded-xl font-bold border flex items-center justify-center gap-1.5 ${
                      payMethod === 'visa' ? skinTokens.navyBtn : 'border-current/20'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>{isEn ? 'Visa' : 'فيزا'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayMethod('split')}
                    className={`py-2.5 px-3 rounded-xl font-bold border flex items-center justify-center gap-1.5 ${
                      payMethod === 'split' ? skinTokens.navyBtn : 'border-current/20'
                    }`}
                  >
                    <Split className="w-4 h-4" />
                    <span>{isEn ? 'Split' : 'مقسم'}</span>
                  </button>
                  {operatingBlueprint.enableHotelPms && occupiedHotelRooms.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPayMethod('room_charge')}
                      className={`py-2.5 px-3 rounded-xl font-bold border flex items-center justify-center gap-1.5 ${
                        payMethod === 'room_charge' ? skinTokens.navyBtn : 'border-current/20'
                      }`}
                    >
                      <BedDouble className="w-4 h-4" />
                      <span>{isEn ? 'Room' : 'غرفة'}</span>
                    </button>
                  )}
                </div>

                {payMethod === 'room_charge' && (
                  <div className={`p-3 rounded-xl border space-y-2 text-xs ${skinTokens.mutedSurface}`}>
                    <label className="block font-bold">
                      {isEn ? 'Select Occupied Hotel Room (Folio)' : 'اختر الغرفة المشغولة للترحيل على فاتورتها'}
                    </label>
                    <select
                      value={selectedRoomId}
                      onChange={(e) => setSelectedRoomId(e.target.value)}
                      className={`w-full px-3 py-2 rounded-lg border font-bold ${skinTokens.surface}`}
                    >
                      {occupiedHotelRooms.map((rm) => (
                        <option key={rm.id} value={rm.id}>
                          {isEn ? `Room ${rm.roomNumber}` : `غرفة ${rm.roomNumber}`}
                          {rm.guestName ? ` — ${rm.guestName}` : ''} ({isEn ? 'Folio' : 'الرصيد'}: {rm.folioBalance})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {payMethod === 'split' && (
                  <div className={`p-3 rounded-xl border space-y-1.5 text-xs ${skinTokens.mutedSurface}`}>
                    <label className="block font-semibold">{isEn ? 'Cash Portion Amount' : 'جزء الكاش من الفاتورة'}</label>
                    <div className="flex items-center justify-between gap-3">
                      <input
                        type="number"
                        min={0}
                        max={settlingOrder.total}
                        value={splitCashInput}
                        onChange={(e) => setSplitCashInput(e.target.value)}
                        dir="ltr"
                        className={`w-32 px-3 py-2 rounded-lg border font-mono tabular-nums ${skinTokens.surface}`}
                      />
                      <span className="font-mono font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                        + {Math.max(0, settlingOrder.total - (Number(splitCashInput) || 0)).toFixed(2)} Visa
                      </span>
                    </div>
                  </div>
                )}

                {(payMethod === 'cash' || payMethod === 'split') && (
                  <div className={`p-3.5 rounded-xl border space-y-2.5 text-xs ${skinTokens.mutedSurface}`}>
                    <div>
                      <label className="block font-bold mb-1">
                        {isEn ? 'Cash Received from Guest' : 'المبلغ المستلم نقداً من العميل'}
                      </label>
                      <input
                        type="number"
                        min={cashDueAmount}
                        step="1"
                        value={cashReceivedInput}
                        onChange={(e) => setCashReceivedInput(e.target.value)}
                        dir="ltr"
                        className={`w-full px-3 py-2 text-sm font-mono font-bold rounded-xl border tabular-nums ${skinTokens.surface}`}
                      />
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {[50, 100, 200, 500].map((quickAmt) => (
                          <button
                            key={quickAmt}
                            type="button"
                            onClick={() =>
                              setCashReceivedInput(String((Number(cashReceivedInput) || 0) + quickAmt))
                            }
                            className={`px-2 py-1 rounded border text-[11px] font-mono font-bold tabular-nums ${skinTokens.surface}`}
                          >
                            +{quickAmt}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1 pt-2 border-t border-current/10">
                      <div className="flex justify-between">
                        <span className="opacity-70">{isEn ? 'Exact Change' : 'الباقي الحسابي'}</span>
                        <span className="font-mono tabular-nums">{cashRoundingPreview.rawChange.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between font-black text-emerald-600 dark:text-emerald-400">
                        <span>{isEn ? 'Rounded Change (5-EGP)' : 'الباقي الفعلي (مضاعف 5 ج)'}</span>
                        <span className="font-mono tabular-nums">
                          {cashRoundingPreview.changeGiven.toFixed(2)} {activeRestaurant.currency}
                        </span>
                      </div>
                      <div className="flex justify-between text-[#F97316] font-bold">
                        <span>{isEn ? 'Cashier Drawer Diff' : 'فرق فكة الدرج'}</span>
                        <span className="font-mono tabular-nums">+{cashRoundingPreview.changeRoundingDiff.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleConfirmSettle(true)}
                    className={`py-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 ${skinTokens.navyBtn}`}
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Settle & Print' : 'تحصيل وطباعة'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmSettle(false)}
                    className="py-3 rounded-xl bg-emerald-600 text-white text-xs font-black hover:bg-emerald-700"
                  >
                    {isEn ? 'Confirm & Lock' : 'تأكيد وإغلاق الشيك'}
                  </button>
                </div>
              </div>

              {/* Side-by-Side Live Receipt Preview */}
              <div className="md:col-span-5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white text-slate-900 p-4 font-mono text-[11px] space-y-2 h-fit">
                <div className="text-center border-b border-dashed border-slate-300 pb-2">
                  <div className="font-black text-xs">{isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr}</div>
                  <div className="text-[10px] text-slate-500">
                    #{settlingOrder.orderNumber} · {settlingOrder.tableNumber || settlingOrder.orderType}
                  </div>
                </div>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {settlingOrder.items.map((it) => (
                    <div key={it.id} className="flex justify-between gap-2">
                      <span className="truncate">{it.quantity}x {isEn ? it.nameEn : it.nameAr}</span>
                      <span className="tabular-nums shrink-0">{it.lineTotal.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-dashed border-slate-300 pt-2 space-y-1">
                  <div className="flex justify-between">
                    <span>{isEn ? 'Subtotal' : 'المجموع'}</span>
                    <span className="tabular-nums">{settlingOrder.subtotal.toFixed(2)}</span>
                  </div>
                  {settlingOrder.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>{isEn ? 'Discount' : 'الخصم'}</span>
                      <span className="tabular-nums">-{settlingOrder.discountAmount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>{isEn ? 'Tax' : 'الضريبة'}</span>
                    <span className="tabular-nums">{settlingOrder.taxAmount.toFixed(2)}</span>
                  </div>
                  {settlingOrder.serviceCharge > 0 && (
                    <div className="flex justify-between">
                      <span>{isEn ? 'Service' : 'الخدمة'}</span>
                      <span className="tabular-nums">{settlingOrder.serviceCharge.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-black text-xs pt-1 border-t border-slate-200">
                    <span>{isEn ? 'TOTAL' : 'الإجمالي'}</span>
                    <span className="tabular-nums">{settlingOrder.total.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OPEN ORDER EDIT / CANCEL MODAL WITH MANDATORY WRITTEN REASON */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className={`w-full max-w-lg rounded-2xl border p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto ${skinTokens.surface}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-black">
                  {isEn
                    ? `Edit / Void Open Check #${editingOrder.orderNumber}`
                    : `تعديل أو إلغاء الشيك المفتوح #${editingOrder.orderNumber}`}
                </h3>
                <p className="text-xs opacity-70">
                  {isEn
                    ? 'A mandatory written reason is required and logged for accounting audit.'
                    : 'كتابة السبب إجبارية لأي تعديل أو حذف ويتم تسجيلها فوراً باسمك.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="p-1.5 rounded-lg border border-current/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
              {editItemsDraft.map((item) => (
                <div
                  key={item.id}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${skinTokens.mutedSurface}`}
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">{isEn ? item.nameEn : item.nameAr}</div>
                    <div className="text-[11px] font-mono opacity-70 tabular-nums">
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
                      className="w-6 h-6 rounded border border-current/25 font-bold"
                    >
                      -
                    </button>
                    <span className="w-5 text-center font-mono font-bold tabular-nums">{item.quantity}</span>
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
                      className="w-6 h-6 rounded border border-current/25 font-bold"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditItemsDraft((prev) => prev.filter((x) => x.id !== item.id))}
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
                <label className="block font-semibold opacity-75 mb-1">
                  {isEn ? 'Discount Amount' : 'قيمة الخصم الفوري'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={editDiscountDraft}
                  onChange={(e) => setEditDiscountDraft(e.target.value)}
                  dir="ltr"
                  className={`w-full px-3 py-2 rounded-xl border font-mono tabular-nums ${skinTokens.mutedSurface}`}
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
                    isEn ? 'e.g. Guest changed item before prep...' : 'مثال: العميل استبدل الصنف قبل التحضير...'
                  }
                  className={`w-full px-3 py-2 rounded-xl border ${skinTokens.mutedSurface}`}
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
                className={`px-4 py-2 rounded-xl text-xs font-black disabled:opacity-45 ${skinTokens.accentBtn}`}
              >
                {isEn ? 'Save Edit with Reason' : 'حفظ التعديل وتوثيق السبب'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ThermalTicketModal ticket={ticketModal} onClose={() => setTicketModal(null)} isEn={isEn} />
    </div>
  );
}
