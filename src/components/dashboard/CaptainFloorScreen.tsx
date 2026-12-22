import { useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  ClipboardList,
  Lock,
  Plus,
  Search,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { createDefaultWorkShifts, useApp } from '../../contexts/AppContext';
import { MenuItem, Order, RestaurantTable } from '../../types/soufra';
import { FloorDotMapBoard } from '../floor/FloorDotMapBoard';
import { NotificationCenterBar } from '../NotificationCenterBar';

function parseTableRangeMatch(
  tableNumber: string,
  tableFrom?: string,
  tableTo?: string,
  tableNumbers?: string[],
): boolean {
  if (tableNumbers && tableNumbers.length > 0) {
    return tableNumbers.some(
      (t) => t.trim().toLowerCase() === tableNumber.trim().toLowerCase(),
    );
  }
  if (!tableFrom && !tableTo) return true;
  const extractNum = (v: string) => {
    const m = v.match(/\d+/);
    return m ? parseInt(m[0], 10) : NaN;
  };
  const nCur = extractNum(tableNumber);
  const nFrom = tableFrom ? extractNum(tableFrom) : NaN;
  const nTo = tableTo ? extractNum(tableTo) : NaN;
  if (!Number.isNaN(nCur) && !Number.isNaN(nFrom) && !Number.isNaN(nTo)) {
    const min = Math.min(nFrom, nTo);
    const max = Math.max(nFrom, nTo);
    return nCur >= min && nCur <= max;
  }
  return true;
}

export function CaptainFloorScreen() {
  const {
    lang,
    activeRestaurant,
    activeStaffUser,
    isSuperAdmin,
    staff,
    halls,
    tables,
    menuItems,
    categories,
    orders,
    serviceCalls,
    submitOrder,
    addItemsToOpenOrder,
    resolveServiceCall,
  } = useApp();
  const isEn = lang === 'en';

  const todayIso = new Date().toISOString().slice(0, 10);
  const isFloorLeader =
    isSuperAdmin ||
    !activeStaffUser ||
    activeStaffUser.role === 'owner' ||
    activeStaffUser.role === 'general_manager' ||
    activeStaffUser.role === 'manager' ||
    activeStaffUser.role === 'branch_manager' ||
    activeStaffUser.role === 'hall_manager';

  const captainOptions = useMemo(
    () =>
      staff.filter(
        (s) =>
          s.isActive &&
          (s.role === 'captain' || s.role === 'hall_manager'),
      ),
    [staff],
  );

  const [leaderSelectedCaptainId, setLeaderSelectedCaptainId] = useState<string>('all');
  const [selectedHallFilter, setSelectedHallFilter] = useState<string>('all');

  const effectiveCaptain = useMemo(() => {
    if (!isFloorLeader && activeStaffUser) return activeStaffUser;
    if (leaderSelectedCaptainId !== 'all') {
      return captainOptions.find((c) => c.id === leaderSelectedCaptainId) || null;
    }
    return null;
  }, [isFloorLeader, activeStaffUser, leaderSelectedCaptainId, captainOptions]);

  const activeBranches = activeRestaurant.branches || [];
  const activeBranch =
    activeBranches.find((b) => b.id === activeRestaurant.activeBranchId) || activeBranches[0];
  const shiftSlots =
    activeBranch?.shifts && activeBranch.shifts.length > 0
      ? activeBranch.shifts
      : createDefaultWorkShifts(3);

  const [selectedShiftFilter, setSelectedShiftFilter] = useState<string>(
    shiftSlots[0]?.nameAr || '',
  );

  const assignmentsForToday = useMemo(() => {
    const all = activeRestaurant.dailyHallAssignments || [];
    return all.filter((a) => a.date === todayIso);
  }, [activeRestaurant.dailyHallAssignments, todayIso]);

  const captainAssignments = useMemo(() => {
    if (!effectiveCaptain) return [];
    const exactShift = assignmentsForToday.filter(
      (a) =>
        (!selectedShiftFilter || a.shiftSlot === selectedShiftFilter) &&
        ((a.captainId && a.captainId === effectiveCaptain.id) ||
          a.captainName.trim().toLowerCase() === effectiveCaptain.name.trim().toLowerCase()),
    );
    if (exactShift.length > 0) return exactShift;
    return assignmentsForToday.filter(
      (a) =>
        (a.captainId && a.captainId === effectiveCaptain.id) ||
        a.captainName.trim().toLowerCase() === effectiveCaptain.name.trim().toLowerCase(),
    );
  }, [effectiveCaptain, assignmentsForToday, selectedShiftFilter]);

  const captainIsStrictlyUnassigned =
    !isFloorLeader && activeStaffUser?.role === 'captain' && captainAssignments.length === 0;

  const scopedTables = useMemo(() => {
    if (!effectiveCaptain) return tables;
    if (captainAssignments.length === 0) {
      return !isFloorLeader && activeStaffUser?.role === 'captain' ? [] : tables;
    }
    return tables.filter((tbl) =>
      captainAssignments.some((a) => {
        const hallMatch = a.hallId === 'all' || a.hallId === tbl.hallId;
        if (!hallMatch) return false;
        return parseTableRangeMatch(tbl.tableNumber, a.tableFrom, a.tableTo, a.tableNumbers);
      }),
    );
  }, [tables, effectiveCaptain, captainAssignments, isFloorLeader, activeStaffUser]);

  const scopedHalls = useMemo(() => {
    const hallIds = new Set(scopedTables.map((t) => t.hallId));
    return halls.filter((h) => hallIds.has(h.id));
  }, [halls, scopedTables]);

  const assignedHallIds = useMemo(() => {
    if (!effectiveCaptain) return undefined;
    if (captainAssignments.length === 0) {
      return captainIsStrictlyUnassigned ? [] : undefined;
    }
    return captainAssignments.map((a) => a.hallId);
  }, [effectiveCaptain, captainAssignments, captainIsStrictlyUnassigned]);

  const assignedTableNums = useMemo(() => {
    if (!effectiveCaptain) return undefined;
    if (captainAssignments.length === 0) {
      return captainIsStrictlyUnassigned ? [] : undefined;
    }
    return scopedTables.map((t) => t.tableNumber);
  }, [effectiveCaptain, captainAssignments, scopedTables, captainIsStrictlyUnassigned]);

  // Modal state when clicking a table
  const [modalTable, setModalTable] = useState<RestaurantTable | null>(null);
  const [modalMode, setModalMode] = useState<'new_order' | 'manage_table' | 'bill_locked' | null>(null);
  const [targetOrderId, setTargetOrderId] = useState<string>('');
  const [guestNameInput, setGuestNameInput] = useState('');
  const [orderNotesInput, setOrderNotesInput] = useState('');
  const [searchMenu, setSearchMenu] = useState('');
  const [selectedCatId, setSelectedCatId] = useState<string>('all');
  const [draftItems, setDraftItems] = useState<
    Array<{
      key: string;
      menuItem: MenuItem;
      quantity: number;
      sizeName?: string;
      addonNames: string[];
      unitPrice: number;
      notes?: string;
      guestName?: string;
    }>
  >([]);
  const [toast, setToast] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const modalActiveOrders = useMemo(() => {
    if (!modalTable) return [];
    return orders.filter(
      (o) =>
        o.orderType === 'dine_in' &&
        o.status !== 'completed' &&
        o.status !== 'cancelled' &&
        (o.tableNumber || '').trim().toLowerCase() === modalTable.tableNumber.trim().toLowerCase() &&
        (!o.hallName ||
          o.hallName.trim().toLowerCase() === modalTable.hallNameAr.trim().toLowerCase() ||
          o.hallName.trim().toLowerCase() === modalTable.hallNameEn.trim().toLowerCase()),
    );
  }, [modalTable, orders]);

  const groupedByGuest = useMemo(() => {
    const groups = new Map<string, Order['items']>();
    for (const o of modalActiveOrders) {
      for (const item of o.items) {
        const gName = (item.guestName || o.customerName || (isEn ? 'Main Guest' : 'ضيف رئيسي')).trim();
        const list = groups.get(gName) || [];
        list.push(item);
        groups.set(gName, list);
      }
    }
    return Array.from(groups.entries());
  }, [modalActiveOrders, isEn]);

  const filteredMenu = useMemo(() => {
    return menuItems.filter((item) => {
      if (!item.isAvailable || item.isHidden) return false;
      if (selectedCatId !== 'all' && item.categoryId !== selectedCatId) return false;
      if (searchMenu.trim()) {
        const q = searchMenu.trim().toLowerCase();
        return (
          item.nameAr.toLowerCase().includes(q) ||
          item.nameEn.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [menuItems, selectedCatId, searchMenu]);

  const pendingCalls = useMemo(() => {
    const tableNumSet = new Set(scopedTables.map((t) => t.tableNumber.trim().toLowerCase()));
    return serviceCalls.filter(
      (c) =>
        c.status !== 'resolved' &&
        tableNumSet.has(c.tableNumber.trim().toLowerCase()),
    );
  }, [serviceCalls, scopedTables]);

  const openTableModal = (table: RestaurantTable, activeOrders: Order[]) => {
    setModalTable(table);
    setDraftItems([]);
    setOrderNotesInput('');
    setSearchMenu('');
    setSelectedCatId('all');

    if (table.status === 'bill_requested') {
      setModalMode('bill_locked');
      setTargetOrderId('');
      return;
    }

    if (table.status === 'empty' && activeOrders.length === 0) {
      setGuestNameInput('');
      setTargetOrderId('');
      setModalMode('new_order');
      return;
    }

    setGuestNameInput(activeOrders[0]?.customerName || '');
    setTargetOrderId(activeOrders[0]?.id || '');
    setModalMode('manage_table');
  };

  const addDraftMenuItem = (item: MenuItem) => {
    const defaultSize = item.sizes && item.sizes.length > 0 ? item.sizes[0] : undefined;
    const unitPrice = defaultSize ? defaultSize.price : item.basePrice;
    const gName = guestNameInput.trim() || (isEn ? 'Table Guest' : 'ضيف الطاولة');
    const key = `${item.id}::${defaultSize?.nameEn || ''}::${gName}`;

    setDraftItems((prev) => {
      const existing = prev.find((x) => x.key === key);
      if (existing) {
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
          sizeName: defaultSize ? (isEn ? defaultSize.nameEn : defaultSize.nameAr) : undefined,
          addonNames: [],
          unitPrice,
          guestName: gName,
        },
      ];
    });
  };

  const handleSendToKitchen = async () => {
    if (!modalTable || draftItems.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      const guestLabel =
        guestNameInput.trim() ||
        modalActiveOrders[0]?.customerName ||
        (isEn ? `Guest (${modalTable.tableNumber})` : `ضيف طاولة ${modalTable.tableNumber}`);

      if (modalMode === 'manage_table' && targetOrderId) {
        await addItemsToOpenOrder(
          targetOrderId,
          draftItems.map((d) => ({
            menuItem: d.menuItem,
            quantity: d.quantity,
            sizeName: d.sizeName,
            addonNames: d.addonNames,
            unitPrice: d.unitPrice,
            notes: orderNotesInput.trim() || undefined,
            guestName: d.guestName || guestLabel,
          })),
          activeStaffUser?.name || (isEn ? 'Hall Captain' : 'كابتن الصالة'),
        );
      } else {
        await submitOrder({
          restaurantId: activeRestaurant.id,
          customerName: guestLabel,
          customerPhone: '',
          orderType: 'dine_in',
          branchId: activeBranch?.id,
          branchName: activeBranch ? (isEn ? activeBranch.nameEn : activeBranch.nameAr) : undefined,
          hallName: isEn ? modalTable.hallNameEn : modalTable.hallNameAr,
          tableNumber: modalTable.tableNumber,
          notes: orderNotesInput.trim() || undefined,
          items: draftItems.map((d) => ({
            menuItem: d.menuItem,
            quantity: d.quantity,
            sizeName: d.sizeName,
            addonNames: d.addonNames,
            unitPrice: d.unitPrice,
            notes: orderNotesInput.trim() || undefined,
            guestName: d.guestName || guestLabel,
          })),
        });
      }

      setToast(
        isEn
          ? `Order dispatched to kitchen for table ${modalTable.tableNumber}`
          : `تم إرسال الطلب إلى أقسام المطبخ للطاولة ${modalTable.tableNumber} ✓`,
      );
      setTimeout(() => setToast(''), 3500);
      setModalTable(null);
      setModalMode(null);
      setDraftItems([]);
    } finally {
      setSubmitting(false);
    }
  };

  const prepLabel = (s: string) => {
    if (s === 'pending') return isEn ? 'Pending' : 'انتظار';
    if (s === 'preparing') return isEn ? 'Preparing' : 'جاري التحضير';
    if (s === 'ready') return isEn ? 'Ready' : 'جاهز للتقديم';
    return isEn ? 'Served' : 'تم التقديم';
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-amber-500" />
            <span>{isEn ? 'Captain Floor' : 'شاشة الكابتن'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {effectiveCaptain
              ? isEn
                ? `Assigned shift zone for ${effectiveCaptain.name}`
                : `نطاق العمل المعيّن اليوم للكابتن: ${effectiveCaptain.name}`
              : isEn
                ? 'Live floor table status, guest seating, multi-guest orders, and waiter calls.'
                : 'متابعة حالة الطاولات، تسجيل طلبات الضيوف، وتلبية نداءات الصالة لحظياً.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isFloorLeader && captainOptions.length > 0 && (
            <select
              value={leaderSelectedCaptainId}
              onChange={(e) => setLeaderSelectedCaptainId(e.target.value)}
              className="px-3 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              <option value="all">{isEn ? 'All Floor Captains' : 'كل الكباتن'}</option>
              {captainOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          {shiftSlots.length > 0 && (
            <select
              value={selectedShiftFilter}
              onChange={(e) => setSelectedShiftFilter(e.target.value)}
              className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {shiftSlots.map((sl) => (
                <option key={sl.id} value={sl.nameAr}>
                  {isEn ? sl.nameEn : sl.nameAr}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Role & Hall Scoped Notification Center */}
      <NotificationCenterBar
        actorRole={activeStaffUser?.role || 'captain'}
        actorKey={activeStaffUser?.id || 'owner_captain_view'}
        assignedHallIds={assignedHallIds}
        assignedTableNumbers={assignedTableNums}
      />

      {toast && (
        <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Pending Service Calls Banner */}
      {pendingCalls.length > 0 && (
        <div className="p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-amber-800 dark:text-amber-300">
            <BellRing className="w-4 h-4 shrink-0" />
            <span>
              {isEn
                ? `Active Floor Service Calls (${pendingCalls.length})`
                : `نداءات طاولات نشطة (${pendingCalls.length})`}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {pendingCalls.map((call) => (
              <div
                key={call.id}
                className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-500/30 flex items-center gap-3 text-xs"
              >
                <div>
                  <span className="font-black text-slate-900 dark:text-white tabular-nums">
                    {call.tableNumber}
                  </span>
                  <span className="text-slate-500 mx-1.5">·</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {call.callType === 'call_waiter'
                      ? isEn
                        ? 'Call Captain'
                        : 'استدعاء كابتن'
                      : call.callType === 'clean_table'
                        ? isEn
                          ? 'Clean Table'
                          : 'تنظيف الطاولة'
                        : call.callType === 'request_napkins'
                          ? isEn
                            ? 'Napkins'
                            : 'مناديل'
                          : call.callType.includes('bill')
                            ? isEn
                              ? 'Bill Requested'
                              : 'طلب الشيك'
                            : isEn
                              ? 'Water / Cutlery'
                              : 'مياه وأدوات'}
                  </span>
                  {call.guestName && (
                    <span className="text-slate-500 ms-1.5">({call.guestName})</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => resolveServiceCall(call.id)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 whitespace-nowrap"
                >
                  {isEn ? 'Done' : 'تم التنفيذ'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Illuminated 4-Color Dot Map (Zero Prices!) */}
      {captainIsStrictlyUnassigned ? (
        <div className="p-8 rounded-2xl border border-[#EA6A10]/40 bg-[#FCF8F0] dark:bg-[#0F2354] text-center space-y-2">
          <div className="text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
            {isEn
              ? 'No tables assigned to you for today’s shift yet'
              : 'لم يتم تعيين نطاق طاولات لك في وردية اليوم بعد'}
          </div>
          <p className="text-xs text-[#4A556E] dark:text-[#C9BDA8] max-w-md mx-auto">
            {isEn
              ? 'Ask your Hall Manager to assign your hall and table range (From – To) inside Halls & Tables QR Studio.'
              : 'يرجى التواصل مع مدير الصالة لتوزيع الصالة ونطاق الطاولات الخاص بك (من – إلى) من شاشة الصالات والطاولات.'}
          </p>
        </div>
      ) : (
        <FloorDotMapBoard
          tables={scopedTables}
          halls={scopedHalls}
          orders={orders}
          lang={lang}
          showPrices={false}
          overdueMinutes={activeRestaurant.tableOverdueMinutes || 120}
          selectedHallId={selectedHallFilter}
          onSelectHallId={setSelectedHallFilter}
          onSelectTable={openTableModal}
          selectedTableId={modalTable?.id}
        />
      )}

      {/* Captain Table Action Modal (Strictly ZERO Prices!) */}
      {modalTable && modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                  {isEn
                    ? `Table ${modalTable.tableNumber} — ${modalTable.hallNameEn}`
                    : `طاولة ${modalTable.tableNumber} — ${modalTable.hallNameAr}`}
                </h3>
                <p className="text-xs text-slate-500">
                  {modalMode === 'bill_locked'
                    ? isEn
                      ? 'Check requested — Cashier settlement only'
                      : 'تم طلب الشيك — التسوية لدى الكاشير فقط'
                    : isEn
                      ? 'Select guest name and add items directly to kitchen stations'
                      : 'حدد اسم الضيف وأضف الأصناف لترحيلها مباشرة لأقسام التحضير'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalTable(null);
                  setModalMode(null);
                }}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalMode === 'bill_locked' ? (
              <div className="p-6 space-y-5 overflow-y-auto">
                <div className="p-4 rounded-xl border border-purple-500/40 bg-purple-500/10 text-purple-800 dark:text-purple-200 flex items-start gap-3 text-xs">
                  <Lock className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-bold">
                      {isEn
                        ? 'Bill Requested — Read-Only View'
                        : 'الطاولة في حالة طلب الشيك — للعرض فقط'}
                    </div>
                    <p>
                      {isEn
                        ? 'Only the Cashier terminal can print the bill or settle and reopen this table.'
                        : 'إغلاق الشيك وتحصيل الفاتورة وتفريغ الطاولة متاح حصرياً من شاشة الكاشير.'}
                    </p>
                  </div>
                </div>

                {groupedByGuest.map(([gName, items]) => (
                  <div
                    key={gName}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-amber-500" />
                      <span>{gName}</span>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {items.map((it) => (
                        <div
                          key={it.id}
                          className="py-1.5 flex items-center justify-between text-xs"
                        >
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            <span className="font-mono text-amber-600 dark:text-amber-400 me-1.5">
                              {it.quantity}x
                            </span>
                            {isEn ? it.nameEn : it.nameAr}
                            {it.sizeName ? ` (${it.sizeName})` : ''}
                          </span>
                          <span className="text-[11px] font-bold text-slate-500">
                            {prepLabel(it.prepState)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left / Top: Existing Guest Orders + Guest Selector */}
                <div className="lg:col-span-5 space-y-4">
                  {groupedByGuest.length > 0 && (
                    <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-3">
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {isEn ? 'Current Table Guests & Items' : 'طلبات الضيوف الحالية على الطاولة'}
                      </div>
                      <div className="space-y-2.5 max-h-56 overflow-y-auto pe-1">
                        {groupedByGuest.map(([gName, items]) => (
                          <div
                            key={gName}
                            className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                                {gName}
                              </span>
                              <button
                                type="button"
                                onClick={() => setGuestNameInput(gName)}
                                className="text-[10px] font-bold text-slate-500 hover:text-amber-500"
                              >
                                {isEn ? '+ Add for guest' : '+ طلب لهذا الضيف'}
                              </button>
                            </div>
                            {items.map((it) => (
                              <div
                                key={it.id}
                                className="flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-300"
                              >
                                <span>
                                  {it.quantity}x {isEn ? it.nameEn : it.nameAr}
                                </span>
                                <span className="font-semibold text-slate-500">
                                  {prepLabel(it.prepState)}
                                </span>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* New Draft Basket (Zero Prices!) */}
                  <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/5 space-y-3">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <ShoppingBag className="w-4 h-4 text-amber-500" />
                      <span>
                        {modalMode === 'manage_table'
                          ? isEn
                            ? 'Add More Items to Table'
                            : 'زيادة طلبات للطاولة'
                          : isEn
                            ? 'New Table Order'
                            : 'طلب جديد للطاولة'}
                      </span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        {isEn ? 'Guest Name (for split tracking)' : 'اسم الضيف / العميل على الطاولة'}
                      </label>
                      <input
                        type="text"
                        value={guestNameInput}
                        onChange={(e) => setGuestNameInput(e.target.value)}
                        placeholder={isEn ? 'e.g. Ahmed / Guest 1' : 'مثال: أحمد / ضيف 1'}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        {isEn ? 'Kitchen Note (optional)' : 'ملاحظات المطبخ (اختياري)'}
                      </label>
                      <input
                        type="text"
                        value={orderNotesInput}
                        onChange={(e) => setOrderNotesInput(e.target.value)}
                        placeholder={isEn ? 'No onions, well done...' : 'بدون بصل، تسوية كاملة...'}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                      />
                    </div>

                    {draftItems.length === 0 ? (
                      <div className="text-[11px] text-slate-500 py-3 text-center">
                        {isEn
                          ? 'Tap any item on the right to add it for this guest.'
                          : 'اضغط على أي صنف من القائمة لإضافته باسم الضيف.'}
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {draftItems.map((d) => (
                          <div
                            key={d.key}
                            className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 dark:text-white truncate">
                                {isEn ? d.menuItem.nameEn : d.menuItem.nameAr}
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {d.guestName} {d.sizeName ? `· ${d.sizeName}` : ''}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftItems((prev) =>
                                    prev
                                      .map((x) =>
                                        x.key === d.key
                                          ? { ...x, quantity: x.quantity - 1 }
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
                                {d.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftItems((prev) =>
                                    prev.map((x) =>
                                      x.key === d.key
                                        ? { ...x, quantity: x.quantity + 1 }
                                        : x,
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

                    <button
                      type="button"
                      disabled={draftItems.length === 0 || submitting}
                      onClick={handleSendToKitchen}
                      className="w-full py-2.5 px-4 rounded-xl bg-amber-500 text-slate-950 font-black text-xs hover:opacity-90 disabled:opacity-45"
                    >
                      {submitting
                        ? isEn
                          ? 'Sending...'
                          : 'جاري الإرسال...'
                        : isEn
                          ? 'Dispatch to Kitchen Stations'
                          : 'إرسال الطلب لأقسام المطبخ'}
                    </button>
                  </div>
                </div>

                {/* Right: Menu Picker (Zero Prices!) */}
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[180px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute top-2.5 start-3" />
                      <input
                        type="text"
                        value={searchMenu}
                        onChange={(e) => setSearchMenu(e.target.value)}
                        placeholder={isEn ? 'Search dishes...' : 'ابحث عن صنف...'}
                        className="w-full ps-8 pe-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedCatId('all')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                        selectedCatId === 'all'
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {isEn ? 'All' : 'الكل'}
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCatId(cat.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                          selectedCatId === cat.id
                            ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {isEn ? cat.nameEn : cat.nameAr}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pe-1">
                    {filteredMenu.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => addDraftMenuItem(item)}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-amber-500 flex items-center justify-between gap-2 text-start transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {isEn ? item.nameEn : item.nameAr}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {item.sizes.length > 0
                              ? item.sizes.map((s) => (isEn ? s.nameEn : s.nameAr)).join(' / ')
                              : isEn
                                ? 'Standard portion'
                                : 'حجم قياسي'}
                          </div>
                        </div>
                        <span className="p-1.5 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                          <Plus className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
