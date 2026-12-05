import { useEffect, useMemo, useState } from 'react';
import { BellRing, CheckCircle2, Printer, MessageSquare } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  buildStationKitchenTicket,
  buildWhatsAppShareUrl,
  FormattedTicket,
} from '../../lib/thermalPrinter';
import { ItemPrepState } from '../../types/soufra';
import { NotificationCenterBar } from '../NotificationCenterBar';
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
    resolveServiceCall,
    sendWhatsAppMessage,
    enqueueThermalPrintJob,
  } = useApp();
  const isEn = lang === 'en';

  const prepStationsOnly = useMemo(
    () => stations.filter((st) => st.screenType !== 'cashier' && st.stationKey !== 'cashier'),
    [stations],
  );

  const visibleStations = useMemo(() => {
    if (!activeStaffUser || activeStaffUser.role === 'owner' || isSuperAdmin) {
      return prepStationsOnly;
    }
    if (activeStaffUser.role === 'manager' && activeStaffUser.permissions.canViewOrders) {
      return prepStationsOnly;
    }
    return prepStationsOnly.filter(
      (st) =>
        activeStaffUser.allowedStations.includes(st.stationKey) ||
        activeStaffUser.allowedScreens.includes(`station:${st.stationKey}`),
    );
  }, [activeStaffUser, isSuperAdmin, prepStationsOnly]);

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

  const canSeeAllStations =
    !activeStaffUser ||
    activeStaffUser.role === 'owner' ||
    isSuperAdmin ||
    visibleStations.length === prepStationsOnly.length;

  const [activeStation, setActiveStation] = useState<string>(
    canSeeAllStations ? 'all' : visibleStations[0]?.stationKey || 'all',
  );
  useEffect(() => {
    if (!canSeeAllStations && visibleStations.length > 0) {
      if (
        activeStation === 'all' ||
        !visibleStations.some((st) => st.stationKey === activeStation)
      ) {
        setActiveStation(visibleStations[0].stationKey);
      }
    }
  }, [activeStation, canSeeAllStations, visibleStations]);
  const [viewMode, setViewMode] = useState<'cards' | 'kanban'>('cards');
  const [ticketModal, setTicketModal] = useState<FormattedTicket | null>(null);
  const [toast, setToast] = useState<string>('');

  const filteredOrders = useMemo(() => {
    const allowedKeys = new Set(visibleStations.map((s) => s.stationKey));
    return orders
      .filter((o) => o.status !== 'completed' && o.status !== 'cancelled')
      .map((order) => {
        const items =
          activeStation === 'all'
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
    const stationTarget = activeStation === 'all' ? 'kitchen' : activeStation;
    const items =
      activeStation === 'all'
        ? order.items
        : order.items.filter((i) => i.stationKey === activeStation);
    enqueueThermalPrintJob(order, stationTarget, 'browser', 80);
    setTicketModal(
      buildStationKitchenTicket(activeRestaurant, order, stationTarget, items, lang, 80),
    );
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

  const kanbanColumns: Array<{ state: ItemPrepState; ar: string; en: string }> = [
    { state: 'pending', ar: 'جديد', en: 'New / Pending' },
    { state: 'preparing', ar: 'جاري التحضير', en: 'Preparing' },
    { state: 'ready', ar: 'جاهز للتقديم', en: 'Ready' },
    { state: 'served', ar: 'تم التسليم', en: 'Served' },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header & Station Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {isEn ? 'Kitchen Preparation Screens (KDS)' : 'شاشات المطبخ وأقسام التحضير المباشرة'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEn
              ? `${activeRestaurant.nameEn} · Automatic per-item routing across preparation stations`
              : `${activeRestaurant.nameAr} · توزيع آلي للأصناف على أقسام التحضير (بدون أسعار)`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#FAF6EE] dark:bg-slate-900 rounded-xl border border-[#E4D8C5] dark:border-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                viewMode === 'cards'
                  ? 'bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {isEn ? 'Order Cards' : 'كروت الطلبات'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                viewMode === 'kanban'
                  ? 'bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {isEn ? '4-Column Kanban' : 'كانبان 4 أعمدة'}
            </button>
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
          </div>
        </div>
      </div>

      {/* Station-Scoped Notification Center */}
      <NotificationCenterBar
        actorRole={activeStaffUser?.role || 'kitchen'}
        actorKey={activeStaffUser?.id || 'owner_kds_view'}
        allowedStations={activeStation === 'all' ? visibleStations.map((s) => s.stationKey) : [activeStation]}
      />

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

      {/* 4-Column Kanban Board */}
      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {kanbanColumns.map((col) => {
            const itemsInCol = filteredOrders.flatMap((o) =>
              o.visibleItems
                .filter((it) => it.prepState === col.state)
                .map((it) => ({ order: o, item: it })),
            );
            return (
              <div
                key={col.state}
                className="rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-900 p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[#E4D8C5] dark:border-slate-800">
                  <span className="text-xs font-extrabold text-[#0E2356] dark:text-white">
                    {isEn ? col.en : col.ar}
                  </span>
                  <span className="font-mono text-xs font-bold text-[#F97316] tabular-nums">
                    {itemsInCol.length}
                  </span>
                </div>
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto">
                  {itemsInCol.length === 0 ? (
                    <div className="py-6 text-center text-[11px] text-slate-400">
                      {isEn ? 'Empty stage' : 'لا توجد أصناف'}
                    </div>
                  ) : (
                    itemsInCol.map(({ order, item }) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-white dark:bg-slate-950 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                          <span className="font-bold text-[#0E2356] dark:text-white">
                            #{order.orderNumber} · {order.tableNumber || order.orderType}
                          </span>
                          <span>{isEn ? item.stationNameEn : item.stationNameAr}</span>
                        </div>
                        <div className="font-bold text-[#0E2356] dark:text-white">
                          <span className="text-[#F97316] font-mono me-1">{item.quantity}x</span>
                          {isEn ? item.nameEn : item.nameAr}
                        </div>
                        {item.notes && (
                          <div className="text-[11px] text-amber-600 dark:text-amber-400">
                            * {item.notes}
                          </div>
                        )}
                        {item.prepState !== 'served' && canUpdatePrep && (
                          <button
                            type="button"
                            onClick={() =>
                              advanceOrderItemPrepState(
                                order.id,
                                item.id,
                                nextStateFor(item.prepState),
                                activeStaffUser?.name || (isEn ? 'Station Chef' : 'شيف القسم'),
                              )
                            }
                            className="w-full py-1.5 rounded-lg bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950 text-[11px] font-extrabold hover:opacity-90"
                          >
                            {isEn ? `Move → ${stateLabel(nextStateFor(item.prepState))}` : `تحريك ← ${stateLabel(nextStateFor(item.prepState))}`}
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
      /* Order Cards Grid */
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

              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {order.visibleItems.every((i) => i.prepState === 'served' || i.prepState === 'ready')
                  ? isEn
                    ? 'Ready / Served ✓'
                    : 'جاهز للتقديم ✓'
                  : isEn
                    ? 'Prep Mode · No Prices'
                    : 'شاشة تحضير · بدون أسعار'}
              </span>
            </div>
          </div>
        ))}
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
