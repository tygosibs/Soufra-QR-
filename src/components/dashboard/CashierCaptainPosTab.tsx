import { useMemo, useState } from 'react';
import {
  Banknote,
  BellRing,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Lock,
  Minus,
  Plus,
  Printer,
  Receipt,
  Search,
  Send,
  Split,
  Unlock,
  Wallet,
} from 'lucide-react';
import { createDefaultWorkShifts, useApp } from '../../contexts/AppContext';
import { buildCustomerReceiptTicket, FormattedTicket } from '../../lib/thermalPrinter';
import { MenuItem, OrderType } from '../../types/soufra';
import { ThermalTicketModal } from '../ThermalTicketModal';

interface PosCartLine {
  key: string;
  item: MenuItem;
  sizeName?: string;
  unitPrice: number;
  quantity: number;
  notes?: string;
  guestName?: string;
}

function formatServiceCallType(callType: string, isEn: boolean): string {
  switch (callType) {
    case 'call_waiter':
      return isEn ? 'Call Waiter' : 'استدعاء كابتن';
    case 'clean_table':
      return isEn ? 'Clean Table' : 'تنظيف الطاولة';
    case 'request_napkins':
      return isEn ? 'Request Napkins' : 'طلب مناديل';
    case 'request_bill_cash':
      return isEn ? 'Request Check (Cash)' : 'طلب الشيك (كاش)';
    case 'request_bill_card':
      return isEn ? 'Request Check (Visa)' : 'طلب الشيك (فيزا)';
    default:
      return callType.replace(/_/g, ' ');
  }
}

export function CashierCaptainPosTab() {
  const {
    lang,
    authEmail,
    activeStaffUser,
    isSuperAdmin,
    activeRestaurant,
    categories,
    menuItems,
    halls,
    tables,
    orders,
    shifts,
    drawerExpenses,
    serviceCalls,
    openShift,
    closeShift,
    addDrawerExpense,
    submitOrder,
    settleOrder,
    resolveServiceCall,
    enqueueThermalPrintJob,
  } = useApp();
  const isEn = lang === 'en';

  const perms = activeStaffUser?.permissions;
  const fullControl = !activeStaffUser || activeStaffUser.role === 'owner' || isSuperAdmin;

  const canCashier =
    fullControl ||
    Boolean(perms?.canSettleChecks || perms?.canManageShifts || activeStaffUser?.allowedScreens.includes('cashier'));

  const canCaptain =
    fullControl ||
    Boolean(perms?.canAddEditTableOrders || activeStaffUser?.allowedScreens.includes('captain'));

  const canManageShifts = fullControl || Boolean(perms?.canManageShifts);
  const canAddDrawerExpenses = fullControl || Boolean(perms?.canAddDrawerExpenses);
  const canEditDrawerFloat = fullControl || Boolean(perms?.canEditDrawerFloat);
  const canSettleChecks = fullControl || Boolean(perms?.canSettleChecks);
  const canApplyInstantDiscount = fullControl || Boolean(perms?.canApplyInstantDiscount);
  const canManageServiceCalls = fullControl || Boolean(perms?.canManageServiceCalls);
  const canCreateTableOrder = fullControl || Boolean(perms?.canAddEditTableOrders);

  const [requestedMode, setRequestedMode] = useState<'cashier' | 'captain'>(
    canCashier ? 'cashier' : 'captain',
  );
  const posMode: 'cashier' | 'captain' =
    requestedMode === 'cashier' && canCashier
      ? 'cashier'
      : canCaptain
        ? 'captain'
        : canCashier
          ? 'cashier'
          : 'captain';
  const setPosMode = (mode: 'cashier' | 'captain') => setRequestedMode(mode);

  // Shift & Expense state
  const activeBranch =
    activeRestaurant.branches?.find((b) => b.id === activeRestaurant.activeBranchId) ||
    activeRestaurant.branches?.[0];
  const branchShiftSlots =
    activeBranch?.shifts && activeBranch.shifts.length > 0
      ? activeBranch.shifts
      : createDefaultWorkShifts(3);

  const openShiftRecord = useMemo(
    () => shifts.find((s) => s.status === 'open') || null,
    [shifts],
  );

  const [shiftSlotName, setShiftSlotName] = useState(
    branchShiftSlots[0]?.nameAr || 'الوردية الصباحية',
  );
  const [cashierNameInput, setCashierNameInput] = useState(
    activeStaffUser?.name || authEmail.split('@')[0] || 'الكاشير',
  );
  const [openingFloatInput, setOpeningFloatInput] = useState('1000');
  const [actualCashInput, setActualCashInput] = useState('');
  const [showCloseShiftBox, setShowCloseShiftBox] = useState(false);

  const [expAmount, setExpAmount] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [expNote, setExpNote] = useState('');

  // Split settlement inline state
  const [splittingOrderId, setSplittingOrderId] = useState<string | null>(null);
  const [splitCashValue, setSplitCashValue] = useState('');
  const [ticketModal, setTicketModal] = useState<FormattedTicket | null>(null);

  // Shared Quick Order Builder state (Cashier POS vs Captain Manual Order)
  const [posCatId, setPosCatId] = useState<string>('all');
  const [posSearch, setPosSearch] = useState('');
  const [posOrderType, setPosOrderType] = useState<OrderType>('dine_in');
  const [selectedHallId, setSelectedHallId] = useState<string>(halls[0]?.id || '');
  const [selectedTableNumber, setSelectedTableNumber] = useState<string>(
    tables[0]?.tableNumber || 'T-01',
  );
  const [posCustomerName, setPosCustomerName] = useState('');
  const [posCustomerPhone, setPosCustomerPhone] = useState('');
  const [posDiscount, setPosDiscount] = useState('0');
  const [posCart, setPosCart] = useState<PosCartLine[]>([]);
  const [sizePickItem, setSizePickItem] = useState<MenuItem | null>(null);
  const [posToast, setPosToast] = useState('');
  const [submittingPos, setSubmittingPos] = useState(false);

  const openOrders = useMemo(
    () => orders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled'),
    [orders],
  );

  const pendingCalls = useMemo(
    () => serviceCalls.filter((c) => c.status !== 'resolved'),
    [serviceCalls],
  );

  const hallTables = useMemo(
    () => (selectedHallId ? tables.filter((t) => t.hallId === selectedHallId) : tables),
    [selectedHallId, tables],
  );

  const availableMenu = useMemo(
    () =>
      menuItems.filter((item) => {
        if (!item.isAvailable) return false;
        if (posCatId !== 'all' && item.categoryId !== posCatId) return false;
        if (posSearch.trim()) {
          const q = posSearch.toLowerCase();
          return (
            item.nameAr.toLowerCase().includes(q) ||
            item.nameEn.toLowerCase().includes(q)
          );
        }
        return true;
      }),
    [menuItems, posCatId, posSearch],
  );

  const posSubtotal = posCart.reduce((s, c) => s + c.unitPrice * c.quantity, 0);
  const posDiscountVal = Math.max(0, Number(posDiscount) || 0);
  const posTotal = Math.max(0, posSubtotal - posDiscountVal);

  const shiftExpenses = useMemo(
    () =>
      openShiftRecord
        ? drawerExpenses.filter((e) => e.shiftId === openShiftRecord.id)
        : [],
    [drawerExpenses, openShiftRecord],
  );

  const addDishToPosCart = (item: MenuItem, sizeIdx?: number) => {
    if (item.sizes.length > 0 && sizeIdx === undefined) {
      setSizePickItem(item);
      return;
    }
    const chosenSize = sizeIdx !== undefined ? item.sizes[sizeIdx] : undefined;
    const sizeName = chosenSize ? (isEn ? chosenSize.nameEn : chosenSize.nameAr) : undefined;
    const unitPrice = chosenSize ? chosenSize.price : item.basePrice;
    const key = `${item.id}_${sizeName || 'std'}`;
    setPosCart((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) => (l.key === key ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [...prev, { key, item, sizeName, unitPrice, quantity: 1 }];
    });
    setSizePickItem(null);
  };

  const updateCartLine = (key: string, delta: number) => {
    setPosCart((prev) =>
      prev
        .map((l) => (l.key === key ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0),
    );
  };

  const updateCartLineNote = (key: string, notes: string) => {
    setPosCart((prev) => prev.map((l) => (l.key === key ? { ...l, notes } : l)));
  };

  const updateCartLineGuest = (key: string, guestName: string) => {
    setPosCart((prev) => prev.map((l) => (l.key === key ? { ...l, guestName } : l)));
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayAssignments = (activeRestaurant.dailyHallAssignments || []).filter(
    (a) => a.date === todayStr,
  );
  const captainAssignedHalls = activeStaffUser
    ? todayAssignments.filter(
        (a) => a.captainId === activeStaffUser.id || a.captainName === activeStaffUser.name,
      )
    : todayAssignments;

  const handleSubmitPosOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreateTableOrder || posCart.length === 0) return;
    setSubmittingPos(true);
    try {
      const selectedHall = halls.find((h) => h.id === selectedHallId);
      const created = await submitOrder({
        restaurantId: activeRestaurant.id,
        customerName:
          posCustomerName.trim() ||
          (posMode === 'captain'
            ? isEn
              ? `Table ${selectedTableNumber}`
              : `طاولة ${selectedTableNumber}`
            : isEn
              ? 'Walk-in Guest'
              : 'عميل صالة'),
        customerPhone: posCustomerPhone.trim(),
        orderType: posOrderType,
        hallName:
          posOrderType === 'dine_in'
            ? isEn
              ? selectedHall?.nameEn || 'Main Dining'
              : selectedHall?.nameAr || 'الصالة الرئيسية'
            : undefined,
        tableNumber: posOrderType === 'dine_in' ? selectedTableNumber : undefined,
        discountAmount: posMode === 'cashier' && canApplyInstantDiscount ? posDiscountVal : 0,
        items: posCart.map((c) => ({
          menuItem: c.item,
          quantity: c.quantity,
          sizeName: c.sizeName,
          addonNames: [],
          unitPrice: c.unitPrice,
          notes: c.notes,
          guestName: c.guestName?.trim() || undefined,
        })),
      });
      setPosCart([]);
      setPosDiscount('0');
      setPosCustomerName('');
      setPosToast(
        isEn
          ? `Order #${created.orderNumber} sent to Kitchen & Cashier!`
          : `تم إرسال الطلب #${created.orderNumber} للمطبخ والكاشير فوراً ✓`,
      );
      setTimeout(() => setPosToast(''), 3500);
    } finally {
      setSubmittingPos(false);
    }
  };

  const handleOpenShift = (e: React.FormEvent) => {
    e.preventDefault();
    openShift({
      cashierName: cashierNameInput.trim() || 'الكاشير',
      slotName: shiftSlotName,
      openingFloat: Math.max(0, Number(openingFloatInput) || 0),
    });
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!openShiftRecord || !expDesc.trim() || Number(expAmount) <= 0) return;
    addDrawerExpense({
      shiftId: openShiftRecord.id,
      cashierName: openShiftRecord.cashierName,
      amount: Number(expAmount),
      description: expDesc.trim(),
      note: expNote.trim(),
    });
    setExpAmount('');
    setExpDesc('');
    setExpNote('');
  };

  const handleCloseShiftConfirm = () => {
    if (!openShiftRecord) return;
    const counted = Number(actualCashInput);
    if (Number.isNaN(counted)) return;
    closeShift(openShiftRecord.id, counted);
    setShowCloseShiftBox(false);
    setActualCashInput('');
  };

  return (
    <div className="space-y-6">
      {/* Header + Sub-Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {posMode === 'cashier'
              ? isEn
                ? 'Cashier POS, Shifts & Cash Drawer'
                : 'نقطة بيع الكاشير والورديات وصندوق النقدية'
              : isEn
                ? 'Captain Order Terminal (No Prices)'
                : 'شاشة طلبات الكابتن (بدون عرض أسعار)'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {posMode === 'cashier'
              ? isEn
                ? 'Manage shift float, drawer expenses, split Cash/Visa check settlement, and manual orders.'
                : 'إدارة رصيد بداية الوردية والمصروفات وتحصيل الشيكات (كاش / فيزا / مقسّم) وتسجيل الطلبات.'
              : isEn
                ? 'Fast table ordering for captains & waiters — strictly zero prices or check totals shown.'
                : 'تسجيل طلبات الطاولات وإرسالها للمطبخ مباشرة — واجهة تشغيلية خالية تماماً من الأسعار.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          {canCashier && (
            <button
              type="button"
              onClick={() => setPosMode('cashier')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors ${
                posMode === 'cashier'
                  ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>{isEn ? 'Cashier & Drawer' : 'الكاشير والصندوق'}</span>
            </button>
          )}
          {canCaptain && (
            <button
              type="button"
              onClick={() => setPosMode('captain')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors ${
                posMode === 'captain'
                  ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>{isEn ? 'Captain (No Prices)' : 'الكابتن (بدون أسعار)'}</span>
            </button>
          )}
        </div>
      </div>

      {posToast && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{posToast}</span>
        </div>
      )}

      {/* Dynamic Captain Daily Hall Distribution Banner (when in Captain mode) */}
      {posMode === 'captain' && captainAssignedHalls.length > 0 && (
        <div className="p-3.5 rounded-xl border border-blue-500/30 bg-blue-500/5 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-800 dark:text-slate-100">
            {isEn ? "Today's Floor Assignment:" : 'توزيع الصالات اليوم:'}
          </span>
          {captainAssignedHalls.map((a) => {
            const hallObj = halls.find((h) => h.id === a.hallId);
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  setSelectedHallId(a.hallId);
                  const firstTbl = tables.find((t) => t.hallId === a.hallId);
                  if (firstTbl) setSelectedTableNumber(firstTbl.tableNumber);
                }}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-blue-500/30 font-semibold text-blue-700 dark:text-blue-300"
              >
                {hallObj ? (isEn ? hallObj.nameEn : hallObj.nameAr) : a.hallId} · {a.shiftSlot} ({a.captainName})
              </button>
            );
          })}
        </div>
      )}

      {/* Pending Service Calls (shown to both Cashier & Captain) */}
      {pendingCalls.length > 0 && (
        <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-300 font-semibold">
            <BellRing className="w-4 h-4 shrink-0" />
            <span>
              {isEn ? 'Active Table Service Calls:' : 'نداءات طاولات نشطة:'}{' '}
              {pendingCalls
                .map((c) => `${c.tableNumber} (${formatServiceCallType(c.callType, isEn)})`)
                .join(' · ')}
            </span>
          </div>
          {canManageServiceCalls && (
            <div className="flex flex-wrap items-center gap-2">
              {pendingCalls.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => resolveServiceCall(c.id)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:opacity-90"
                >
                  {isEn ? `Resolve ${c.tableNumber}` : `تلبية ${c.tableNumber}`}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CASHIER MODE: SHIFT & DRAWER RECONCILIATION */}
      {posMode === 'cashier' && (
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          {!openShiftRecord ? (
            canManageShifts ? (
              <form
                onSubmit={handleOpenShift}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs text-slate-500 mb-1">
                    {isEn ? 'Work Shift Slot' : 'فترة الوردية'}
                  </label>
                  <select
                    value={shiftSlotName}
                    onChange={(e) => setShiftSlotName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    {branchShiftSlots.map((slot) => (
                      <option key={slot.id} value={isEn ? slot.nameEn : slot.nameAr}>
                        {isEn ? slot.nameEn : slot.nameAr} ({slot.startTime} - {slot.endTime})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">
                    {isEn ? 'Cashier Name' : 'اسم الكاشير'}
                  </label>
                  <input
                    type="text"
                    value={cashierNameInput}
                    onChange={(e) => setCashierNameInput(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">
                    {isEn ? 'Opening Cash Float' : 'رصيد بداية الدرج (العهدة)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={!canEditDrawerFloat}
                    value={openingFloatInput}
                    onChange={(e) => setOpeningFloatInput(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 tabular-nums disabled:opacity-60"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 flex items-center justify-center gap-1.5"
                >
                  <Unlock className="w-4 h-4" />
                  <span>{isEn ? 'Open Shift Drawer' : 'فتح وردية الكاشير'}</span>
                </button>
              </form>
            ) : (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'No active shift open. Ask a manager with shift permissions to open the drawer.'
                  : 'لا توجد وردية مفتوحة حالياً. يتطلب فتح الوردية صلاحية إدارة الورديات.'}
              </div>
            )
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs space-y-0.5">
                  <div className="font-bold text-sm text-slate-900 dark:text-white">
                    {openShiftRecord.slotName} · {openShiftRecord.cashierName}
                  </div>
                  <div className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    {isEn ? 'Shift Active & Drawer Open' : 'وردية مفتوحة وتستقبل التحصيل'}
                  </div>
                </div>
                {canManageShifts && (
                  <button
                    type="button"
                    onClick={() => setShowCloseShiftBox((prev) => !prev)}
                    className="px-3.5 py-2 text-xs font-bold rounded-lg border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-1.5"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Close Shift & Reconcile' : 'تقفيل الوردية وجرد الدرج'}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">{isEn ? 'Opening Float' : 'رصيد البداية'}</div>
                  <div className="mt-1 text-sm font-mono font-bold tabular-nums">
                    {openShiftRecord.openingFloat.toFixed(2)} {activeRestaurant.currency}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">{isEn ? 'Cash Sales' : 'مبيعات الكاش'}</div>
                  <div className="mt-1 text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    +{openShiftRecord.cashSales.toFixed(2)} {activeRestaurant.currency}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">{isEn ? 'Visa Sales' : 'مبيعات الفيزا'}</div>
                  <div className="mt-1 text-sm font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                    {openShiftRecord.visaSales.toFixed(2)} {activeRestaurant.currency}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500">{isEn ? 'Drawer Expenses' : 'مصروفات الدرج'}</div>
                  <div className="mt-1 text-sm font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                    -{openShiftRecord.expensesTotal.toFixed(2)} {activeRestaurant.currency}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
                  <div className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                    {isEn ? 'Expected Cash' : 'صافي الكاش المتوقع بالدرج'}
                  </div>
                  <div className="mt-1 text-sm font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                    {openShiftRecord.expectedCash.toFixed(2)} {activeRestaurant.currency}
                  </div>
                </div>
              </div>

              {showCloseShiftBox && (
                <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/5 flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[180px]">
                    <label className="block text-xs text-slate-600 dark:text-slate-300 mb-1">
                      {isEn ? 'Actual Counted Cash in Drawer' : 'النقدية الفعلية المعدودة في الدرج'}
                    </label>
                    <input
                      type="number"
                      value={actualCashInput}
                      onChange={(e) => setActualCashInput(e.target.value)}
                      placeholder={String(openShiftRecord.expectedCash)}
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  {actualCashInput !== '' && (
                    <div className="text-xs font-mono px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 tabular-nums">
                      {isEn ? 'Variance:' : 'العجز / الزيادة:'}{' '}
                      {(Number(actualCashInput) - openShiftRecord.expectedCash).toFixed(2)} {activeRestaurant.currency}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleCloseShiftConfirm}
                    className="px-4 py-2 text-xs font-bold rounded-lg bg-rose-600 text-white hover:bg-rose-700"
                  >
                    {isEn ? 'Confirm Close Shift' : 'تأكيد إغلاق الوردية'}
                  </button>
                </div>
              )}

              {/* Drawer Expense Form + Recent Expenses */}
              {canAddDrawerExpenses && (
                <form
                  onSubmit={handleAddExpense}
                  className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end"
                >
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {isEn ? 'Expense Description' : 'بيان مصروف من الدرج'}
                    </label>
                    <input
                      type="text"
                      value={expDesc}
                      onChange={(e) => setExpDesc(e.target.value)}
                      placeholder={isEn ? 'Ice / Supplies' : 'مثال: ثلج / مستلزمات'}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {isEn ? 'Amount' : 'المبلغ'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                      placeholder="150"
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {isEn ? 'Note (Optional)' : 'ملاحظة (اختياري)'}
                    </label>
                    <input
                      type="text"
                      value={expNote}
                      onChange={(e) => setExpNote(e.target.value)}
                      placeholder={isEn ? 'Receipt #...' : 'رقم الإيصال...'}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-slate-800 hover:opacity-90"
                  >
                    {isEn ? '+ Record Expense' : '+ خصم مصروف من الدرج'}
                  </button>
                </form>
              )}

              {shiftExpenses.length > 0 && (
                <div className="flex flex-wrap gap-2 text-[11px] text-slate-500">
                  {shiftExpenses.slice(0, 5).map((ex) => (
                    <span key={ex.id} className="font-mono">
                      [{ex.description}: -{ex.amount} {activeRestaurant.currency}]
                    </span>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* LEFT: UNPAID CHECKS (Cashier Mode) OR LIVE TABLE STATUS (Captain Mode - NO PRICES) */}
        <div className="xl:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-amber-500" />
              <span>
                {posMode === 'cashier'
                  ? isEn
                    ? `Open Checks Queue (${openOrders.length})`
                    : `الشيكات المفتوحة للتحصيل (${openOrders.length})`
                  : isEn
                    ? `Active Kitchen Orders (${openOrders.length})`
                    : `الطلبات النشطة بالمطبخ (${openOrders.length})`}
              </span>
            </h3>
          </div>

          {openOrders.length === 0 ? (
            <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center text-xs text-slate-500">
              {isEn ? 'All active orders are settled.' : 'لا توجد طلبات مفتوحة حالياً.'}
            </div>
          ) : (
            <div className="space-y-3">
              {openOrders.map((order) => (
                <div
                  key={order.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white font-mono">
                        #{order.orderNumber}{' '}
                        <span className="font-sans text-xs font-medium text-slate-500">
                          · {order.tableNumber ? `${isEn ? 'Table' : 'طاولة'} ${order.tableNumber}` : order.orderType}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">{order.customerName}</div>
                    </div>

                    {posMode === 'cashier' && (
                      <div className="text-end font-mono font-bold text-sm text-amber-600 dark:text-amber-400 tabular-nums">
                        {order.total.toFixed(2)} {activeRestaurant.currency}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {order.items.map((it) => (
                      <div key={it.id} className="flex items-center justify-between gap-2">
                        <span>
                          <span className="font-mono font-bold me-1">{it.quantity}x</span>
                          {isEn ? it.nameEn : it.nameAr}
                          {it.sizeName ? ` (${it.sizeName})` : ''}
                          {it.guestName && (
                            <span className="ms-1.5 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                              {it.guestName}
                            </span>
                          )}
                        </span>
                        <span className="text-[11px] font-mono opacity-75">
                          {it.prepState.toUpperCase()}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Per-person breakdown when multiple guests ordered on this table */}
                  {order.items.some((i) => i.guestName) && (() => {
                    const guestMap = new Map<string, { total: number; itemsCount: number }>();
                    for (const it of order.items) {
                      const g = it.guestName?.trim() || (isEn ? 'Shared / Table' : 'مشترك');
                      const cur = guestMap.get(g) || { total: 0, itemsCount: 0 };
                      cur.total += it.lineTotal;
                      cur.itemsCount += it.quantity;
                      guestMap.set(g, cur);
                    }
                    return (
                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1">
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          {isEn ? 'Per-Person Check Breakdown:' : 'تفصيل الحساب حسب الشخص:'}
                        </div>
                        {Array.from(guestMap.entries()).map(([gName, info]) => (
                          <div key={gName} className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {gName} ({info.itemsCount})
                            </span>
                            {posMode === 'cashier' && (
                              <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                                {info.total.toFixed(2)} {activeRestaurant.currency}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    );
                  })()}

                  {posMode === 'cashier' && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {canSettleChecks && (
                          <>
                            <button
                              type="button"
                              onClick={() => settleOrder(order.id, 'cash')}
                              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-slate-800 hover:opacity-90 flex items-center gap-1"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Cash' : 'كاش'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => settleOrder(order.id, 'visa')}
                              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:opacity-90 flex items-center gap-1"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Visa' : 'فيزا'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSplittingOrderId(splittingOrderId === order.id ? null : order.id);
                                setSplitCashValue(String(Math.round(order.total / 2)));
                              }}
                              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
                            >
                              <Split className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Split' : 'دفع مقسّم'}</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            enqueueThermalPrintJob(order, 'cashier', 'browser', 80);
                            setTicketModal(buildCustomerReceiptTicket(activeRestaurant, order, lang, 80));
                          }}
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 ms-auto flex items-center gap-1"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Check' : 'الشيك'}</span>
                        </button>
                      </div>

                      {splittingOrderId === order.id && (
                        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
                          <label className="text-slate-500">{isEn ? 'Cash:' : 'كاش:'}</label>
                          <input
                            type="number"
                            min={0}
                            max={order.total}
                            value={splitCashValue}
                            onChange={(e) => setSplitCashValue(e.target.value)}
                            className="w-24 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                          />
                          <span className="text-slate-500 font-mono tabular-nums">
                            {isEn ? 'Visa:' : 'فيزا:'}{' '}
                            {Math.max(0, order.total - (Number(splitCashValue) || 0)).toFixed(2)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const cashAmt = Math.min(order.total, Math.max(0, Number(splitCashValue) || 0));
                              const visaAmt = Math.max(0, order.total - cashAmt);
                              settleOrder(order.id, 'split', { cashAmount: cashAmt, visaAmount: visaAmt });
                              setSplittingOrderId(null);
                            }}
                            className="px-3 py-1 rounded bg-emerald-600 text-white font-bold ms-auto"
                          >
                            {isEn ? 'Confirm Split' : 'تأكيد التقسيم'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT: QUICK MANUAL ORDER TERMINAL (With Prices in Cashier, STRICTLY NO PRICES in Captain) */}
        <div className="xl:col-span-7 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <select
              value={posOrderType}
              onChange={(e) => setPosOrderType(e.target.value as OrderType)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-medium"
            >
              <option value="dine_in">{isEn ? 'Dine-In Table' : 'طلب صالة / طاولة'}</option>
              <option value="pickup">{isEn ? 'Takeaway / Pickup' : 'تيك أواي / استلام'}</option>
              <option value="delivery">{isEn ? 'Delivery' : 'دليفري / توصيل'}</option>
            </select>

            {posOrderType === 'dine_in' ? (
              <>
                <select
                  value={selectedHallId}
                  onChange={(e) => {
                    setSelectedHallId(e.target.value);
                    const firstTbl = tables.find((t) => t.hallId === e.target.value);
                    if (firstTbl) setSelectedTableNumber(firstTbl.tableNumber);
                  }}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {halls.map((h) => (
                    <option key={h.id} value={h.id}>
                      {isEn ? h.nameEn : h.nameAr}
                    </option>
                  ))}
                </select>
                {hallTables.length > 0 ? (
                  <select
                    value={selectedTableNumber}
                    onChange={(e) => setSelectedTableNumber(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-bold"
                  >
                    {hallTables.map((t) => (
                      <option key={t.id} value={t.tableNumber}>
                        {isEn ? `Table ${t.tableNumber}` : `طاولة ${t.tableNumber}`}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={selectedTableNumber}
                    onChange={(e) => setSelectedTableNumber(e.target.value)}
                    placeholder={isEn ? 'Table #' : 'رقم الطاولة'}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                )}
              </>
            ) : (
              <>
                <input
                  type="text"
                  value={posCustomerName}
                  onChange={(e) => setPosCustomerName(e.target.value)}
                  placeholder={isEn ? 'Customer Name' : 'اسم العميل'}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={posCustomerPhone}
                  onChange={(e) => setPosCustomerPhone(e.target.value)}
                  placeholder={isEn ? 'Phone Number' : 'رقم الهاتف'}
                  dir="ltr"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                />
              </>
            )}
          </div>

          {/* Search & Categories */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                value={posSearch}
                onChange={(e) => setPosSearch(e.target.value)}
                placeholder={isEn ? 'Search dishes...' : 'ابحث عن صنف...'}
                className="w-full ps-8 pe-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPosCatId('all')}
                className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border ${
                  posCatId === 'all'
                    ? 'border-amber-500 bg-amber-500 text-slate-950 font-bold'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {isEn ? 'All' : 'الكل'}
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setPosCatId(c.id)}
                  className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border ${
                    posCatId === c.id
                      ? 'border-amber-500 bg-amber-500 text-slate-950 font-bold'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {isEn ? c.nameEn : c.nameAr}
                </button>
              ))}
            </div>
          </div>

          {/* Dishes Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pe-1">
            {availableMenu.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => addDishToPosCart(item)}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-amber-500 text-start transition-colors flex flex-col justify-between gap-1.5 bg-slate-50/70 dark:bg-slate-950/60"
              >
                <div className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2">
                  {isEn ? item.nameEn : item.nameAr}
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 truncate">
                    {item.sizes.length > 0 ? (isEn ? 'Sizes' : 'أحجام') : item.stationKey}
                  </span>
                  {posMode === 'cashier' && (
                    <span className="font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                      {item.basePrice} {activeRestaurant.currency}
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>

          {/* Inline Size Picker when dish has multiple sizes */}
          {sizePickItem && (
            <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold">
                {isEn ? `Select size for ${sizePickItem.nameEn}:` : `اختر حجم ${sizePickItem.nameAr}:`}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {sizePickItem.sizes.map((sz, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => addDishToPosCart(sizePickItem, idx)}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-500 font-semibold"
                  >
                    {isEn ? sz.nameEn : sz.nameAr}
                    {posMode === 'cashier' && ` (${sz.price})`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Active Order Cart */}
          <form
            onSubmit={handleSubmitPosOrder}
            className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {posCart.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-3">
                  {isEn
                    ? 'Tap dishes above to add them to this order.'
                    : 'اضغط على الأصناف بالأعلى لإضافتها إلى الطلب.'}
                </p>
              ) : (
                posCart.map((line) => (
                  <div
                    key={line.key}
                    className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        {isEn ? line.item.nameEn : line.item.nameAr}
                        {line.sizeName ? ` (${line.sizeName})` : ''}
                      </span>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center rounded border border-slate-300 dark:border-slate-700">
                          <button
                            type="button"
                            onClick={() => updateCartLine(line.key, -1)}
                            className="p-1"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 font-mono font-bold tabular-nums">{line.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartLine(line.key, 1)}
                            className="p-1"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        {posMode === 'cashier' && (
                          <span className="font-mono font-bold tabular-nums w-16 text-end">
                            {(line.unitPrice * line.quantity).toFixed(2)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={line.guestName || ''}
                        onChange={(e) => updateCartLineGuest(line.key, e.target.value)}
                        placeholder={isEn ? 'Person name (optional)...' : 'اسم الشخص على الطاولة (اختياري)...'}
                        className="w-full px-2.5 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                      />
                      <input
                        type="text"
                        value={line.notes || ''}
                        onChange={(e) => updateCartLineNote(line.key, e.target.value)}
                        placeholder={isEn ? 'Kitchen note...' : 'ملاحظة للمطبخ (اختياري)...'}
                        className="w-full px-2.5 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>
                ))
              )}
            </div>

            {posCart.length > 0 && (
              <>
                {posMode === 'cashier' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1">
                    {canApplyInstantDiscount && (
                      <div className="flex items-center gap-2">
                        <label className="text-slate-500">{isEn ? 'Instant Discount:' : 'خصم مباشر:'}</label>
                        <input
                          type="number"
                          min={0}
                          value={posDiscount}
                          onChange={(e) => setPosDiscount(e.target.value)}
                          className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                        />
                      </div>
                    )}
                    <div className="text-sm font-bold font-mono tabular-nums ms-auto">
                      {isEn ? 'Total:' : 'الإجمالي:'} {posTotal.toFixed(2)} {activeRestaurant.currency}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingPos || !canCreateTableOrder}
                  className="w-full py-2.5 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {!canCreateTableOrder
                      ? isEn
                        ? 'Order Creation Restricted by Role'
                        : 'صلاحية تسجيل الطلبات غير مفعلة لهذا الحساب'
                      : submittingPos
                        ? isEn
                          ? 'Sending...'
                          : 'جارٍ الإرسال...'
                        : posMode === 'captain'
                          ? isEn
                            ? 'Send Captain Order to Kitchen & Cashier'
                            : 'إرسال طلب الكابتن للمطبخ والكاشير'
                          : isEn
                            ? 'Submit POS Order to Kitchen'
                            : 'تأكيد طلب الكاشير وإرساله للمطبخ'}
                  </span>
                </button>
              </>
            )}
          </form>
        </div>
      </div>

      <ThermalTicketModal
        ticket={ticketModal}
        onClose={() => setTicketModal(null)}
        isEn={isEn}
      />
    </div>
  );
}
