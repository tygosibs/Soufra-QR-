import { useMemo, useState } from 'react';
import { BellRing, CheckCircle2, Printer, MessageSquare, CreditCard, Banknote, Split } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  buildCustomerReceiptTicket,
  buildStationKitchenTicket,
  buildWhatsAppShareUrl,
  FormattedTicket,
} from '../../lib/thermalPrinter';
import { ItemPrepState } from '../../types/soufra';
import { ThermalTicketModal } from '../ThermalTicketModal';

function formatKdsServiceCall(callType: string, isEn: boolean): string {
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

export function KitchenDepartmentsView() {
  const {
    lang,
    activeRestaurant,
    activeStaffUser,
    isSuperAdmin,
    stations,
    orders,
    serviceCalls,
    advanceOrderItemPrepState,
    settleOrder,
    resolveServiceCall,
    sendWhatsAppMessage,
    enqueueThermalPrintJob,
  } = useApp();
  const isEn = lang === 'en';

  const visibleStations = useMemo(() => {
    if (!activeStaffUser || activeStaffUser.role === 'owner' || isSuperAdmin) return stations;
    if (activeStaffUser.role === 'manager' && activeStaffUser.permissions.canViewOrders) return stations;
    return stations.filter(
      (st) =>
        activeStaffUser.allowedStations.includes(st.stationKey) ||
        activeStaffUser.allowedScreens.includes(`station:${st.stationKey}`),
    );
  }, [activeStaffUser, isSuperAdmin, stations]);

  const canUpdatePrep =
    !activeStaffUser ||
    activeStaffUser.role === 'owner' ||
    isSuperAdmin ||
    activeStaffUser.permissions.canUpdatePrepProgress;

  const canResolveCalls =
    !activeStaffUser ||
    activeStaffUser.role === 'owner' ||
    isSuperAdmin ||
    activeStaffUser.permissions.canManageServiceCalls;

  const canSettle =
    !activeStaffUser ||
    activeStaffUser.role === 'owner' ||
    isSuperAdmin ||
    activeStaffUser.permissions.canSettleChecks;

  const canSeeCashier =
    !activeStaffUser ||
    activeStaffUser.role === 'owner' ||
    isSuperAdmin ||
    activeStaffUser.allowedScreens.includes('cashier') ||
    activeStaffUser.permissions.canSettleChecks;

  const canSeeAllStations =
    !activeStaffUser ||
    activeStaffUser.role === 'owner' ||
    isSuperAdmin ||
    visibleStations.length === stations.length;

  const [activeStation, setActiveStation] = useState<string>(
    canSeeAllStations ? 'all' : visibleStations[0]?.stationKey || (canSeeCashier ? 'cashier' : 'all'),
  );
  const activeStationObj = stations.find((s) => s.stationKey === activeStation);
  const isCashierMode =
    activeStation === 'cashier' ||
    (activeStationObj?.screenType === 'cashier' && Boolean(activeStationObj.showPrices));
  const [ticketModal, setTicketModal] = useState<FormattedTicket | null>(null);
  const [toast, setToast] = useState<string>('');
  const [splittingOrderId, setSplittingOrderId] = useState<string | null>(null);
  const [splitCashInput, setSplitCashInput] = useState('');

  const filteredOrders = useMemo(() => {
    const allowedKeys = new Set(visibleStations.map((s) => s.stationKey));
    return orders
      .map((order) => {
        const items =
          activeStation === 'all' || activeStation === 'cashier'
            ? order.items.filter((i) => canSeeAllStations || allowedKeys.has(i.stationKey))
            : order.items.filter((i) => i.stationKey === activeStation);
        return { ...order, visibleItems: items };
      })
      .filter((o) => o.visibleItems.length > 0);
  }, [activeStation, canSeeAllStations, orders, visibleStations]);

  const pendingCalls = serviceCalls.filter((c) => c.status !== 'resolved');

  const nextStateFor = (cur: ItemPrepState): ItemPrepState => {
    if (cur === 'pending') return 'preparing';
    if (cur === 'preparing') return 'ready';
    return 'served';
  };

  const stateLabel = (s: ItemPrepState) => {
    if (s === 'pending') return isEn ? 'Pending' : 'قيد الانتظار';
    if (s === 'preparing') return isEn ? 'Preparing' : 'قيد التجهيز';
    if (s === 'ready') return isEn ? 'Ready' : 'جاهز';
    return isEn ? 'Served' : 'مُقدم';
  };

  const handlePrintStation = (orderId: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    if (isCashierMode) {
      enqueueThermalPrintJob(order, 'cashier', 'browser', 80);
      setTicketModal(buildCustomerReceiptTicket(activeRestaurant, order, lang, 80));
    } else {
      const stationTarget = activeStation === 'all' ? 'kitchen' : activeStation;
      const items =
        activeStation === 'all'
          ? order.items
          : order.items.filter((i) => i.stationKey === activeStation);
      enqueueThermalPrintJob(order, stationTarget, 'browser', 80);
      setTicketModal(
        buildStationKitchenTicket(activeRestaurant, order, stationTarget, items, lang, 80),
      );
    }
  };

  const buildReadyBody = (order: typeof orders[number]) =>
    isEn
      ? `Great news ${order.customerName}! Your order #${order.orderNumber} from ${activeRestaurant.nameEn} is ready.`
      : `أهلاً ${order.customerName}! طلبك رقم #${order.orderNumber} من ${activeRestaurant.nameAr} أصبح جاهزاً الآن.`;

  const handleNotifyReadyWhatsapp = async (orderId: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    await sendWhatsAppMessage({
      order,
      phone: order.customerPhone || activeRestaurant.whatsappNumber,
      recipientName: order.customerName,
      messageType: 'order_share',
      body: buildReadyBody(order),
      status: 'opened',
    });
    setToast(isEn ? `Prepared WhatsApp share for #${order.orderNumber}` : `تم فتح مشاركة واتساب للطلب #${order.orderNumber}`);
    setTimeout(() => setToast(''), 3000);
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header & Station Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {isEn ? 'Kitchen Departments & Cashier KDS' : 'شاشة أقسام المطبخ والكاشير المباشرة'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEn
              ? `${activeRestaurant.nameEn} · Automatic per-item routing across preparation stations`
              : `${activeRestaurant.nameAr} · توزيع آلي للأطباق على أقسام التحضير`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
          {canSeeAllStations && (
            <button
              type="button"
              onClick={() => setActiveStation('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                activeStation === 'all'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {isEn ? 'All Stations' : 'كل الأقسام'}
            </button>
          )}
          {visibleStations.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveStation(st.stationKey)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                activeStation === st.stationKey
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {isEn ? st.nameEn : st.nameAr}
            </button>
          ))}
          {canSeeCashier && (
            <button
              type="button"
              onClick={() => setActiveStation('cashier')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                activeStation === 'cashier'
                  ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {isEn ? 'Cashier POS' : 'صندوق الكاشير'}
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}

      {/* Pending Table Service Calls */}
      {pendingCalls.length > 0 && (
        <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-300 font-semibold">
            <BellRing className="w-4 h-4 shrink-0" />
            <span>
              {isEn ? 'Active Table Service Calls:' : 'نداءات طاولات نشطة:'}{' '}
              {pendingCalls
                .map((c) => `${c.tableNumber} (${formatKdsServiceCall(c.callType, isEn)})`)
                .join(' · ')}
            </span>
          </div>
          {canResolveCalls && (
            <div className="flex items-center gap-2">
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

      {/* Order Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filteredOrders.map((order) => (
          <div
            key={order.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between overflow-hidden"
          >
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-bold text-slate-900 dark:text-white text-sm">
                    #{order.orderNumber}
                  </span>
                  <span>·</span>
                  <span>
                    {order.tableNumber
                      ? `${isEn ? 'Table' : 'طاولة'} ${order.tableNumber}`
                      : order.orderType.toUpperCase()}
                  </span>
                </div>
                <div className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                  {order.customerName}
                </div>
              </div>

              <span
                className={`text-xs font-semibold ${
                  order.status === 'completed'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : order.status === 'preparing'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-blue-600 dark:text-blue-400'
                }`}
              >
                {order.status.toUpperCase()}
              </span>
            </div>

            <div className="p-4 space-y-3 flex-1">
              {order.visibleItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800/70 last:border-0 last:pb-0"
                >
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      <span className="font-mono text-amber-600 dark:text-amber-400 me-1.5">
                        {item.quantity}x
                      </span>
                      {isEn ? item.nameEn : item.nameAr}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isEn ? item.stationNameEn : item.stationNameAr}
                      {item.sizeName ? ` · ${item.sizeName}` : ''}
                      {item.guestName ? ` · 👤 ${item.guestName}` : ''}
                    </div>
                    {item.notes && (
                      <div className="text-[11px] text-amber-600 dark:text-amber-400">
                        * {item.notes}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={item.prepState === 'served' || !canUpdatePrep}
                    onClick={() => {
                      if (!canUpdatePrep) return;
                      advanceOrderItemPrepState(
                        order.id,
                        item.id,
                        nextStateFor(item.prepState),
                        activeStaffUser?.name || (isEn ? 'Station Chef' : 'شيف القسم'),
                      );
                    }}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors shrink-0 disabled:opacity-60 ${
                      item.prepState === 'served'
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : item.prepState === 'ready'
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : item.prepState === 'preparing'
                            ? 'border-amber-500 bg-amber-500 text-slate-950'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {stateLabel(item.prepState)}
                  </button>
                </div>
              ))}
            </div>

            {/* Footer Controls (Strictly NO prices or cash/visa settlement on Prep / All Stations screens!) */}
            <div className="p-3 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handlePrintStation(order.id)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Print' : 'طباعة'}</span>
                </button>
                <a
                  href={buildWhatsAppShareUrl(
                    order.customerPhone || activeRestaurant.whatsappNumber,
                    buildReadyBody(order),
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleNotifyReadyWhatsapp(order.id)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-emerald-600/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 flex items-center gap-1"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{isEn ? 'WhatsApp' : 'واتساب'}</span>
                </a>
              </div>

              {isCashierMode && canSettle ? (
                order.status !== 'completed' ? (
                  <div className="flex flex-col gap-2 w-full sm:w-auto">
                    <div className="flex items-center gap-1.5">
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
                          setSplitCashInput(String(Math.round(order.total / 2)));
                        }}
                        className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 flex items-center gap-1"
                      >
                        <Split className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Split' : 'مقسم'}</span>
                      </button>
                    </div>
                    {splittingOrderId === order.id && (
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <input
                          type="number"
                          min={0}
                          max={order.total}
                          value={splitCashInput}
                          onChange={(e) => setSplitCashInput(e.target.value)}
                          className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                        />
                        <span className="font-mono text-slate-500">
                          + {Math.max(0, order.total - (Number(splitCashInput) || 0)).toFixed(0)} Visa
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const cashAmt = Math.min(order.total, Math.max(0, Number(splitCashInput) || 0));
                            const visaAmt = Math.max(0, order.total - cashAmt);
                            settleOrder(order.id, 'split', { cashAmount: cashAmt, visaAmount: visaAmt });
                            setSplittingOrderId(null);
                          }}
                          className="px-2 py-1 rounded bg-emerald-600 text-white font-bold"
                        >
                          {isEn ? 'OK' : 'تأكيد'}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <span className="text-xs font-mono font-bold tabular-nums text-slate-700 dark:text-slate-300">
                    {order.total.toFixed(2)} {activeRestaurant.currency}
                  </span>
                )
              ) : (
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {order.visibleItems.every((i) => i.prepState === 'served' || i.prepState === 'ready')
                    ? isEn
                      ? 'Ready / Served ✓'
                      : 'جاهز للتقديم ✓'
                    : isEn
                      ? 'Prep Mode · No Prices'
                      : 'شاشة تحضير · بدون أسعار'}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      <ThermalTicketModal
        ticket={ticketModal}
        onClose={() => setTicketModal(null)}
        isEn={isEn}
      />
    </div>
  );
}
