import { useMemo, useState } from 'react';
import { CheckCircle2, Clock, DoorOpen, Users, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Order, RestaurantTable } from '../../types/soufra';
import { FloorDotMapBoard, resolveEffectiveTableStatus } from '../floor/FloorDotMapBoard';
import { NotificationCenterBar } from '../NotificationCenterBar';

export function HostFloorScreen() {
  const {
    lang,
    activeRestaurant,
    activeStaffUser,
    halls,
    tables,
    orders,
    updateTableStatus,
  } = useApp();
  const isEn = lang === 'en';

  const [selectedHallFilter, setSelectedHallFilter] = useState<string>('all');
  const [selectedTableModal, setSelectedTableModal] = useState<{
    table: RestaurantTable;
    activeOrders: Order[];
  } | null>(null);
  const [toast, setToast] = useState('');

  const overdueThreshold = activeRestaurant.tableOverdueMinutes || 120;

  const summary = useMemo(() => {
    let available = 0;
    let occupied = 0;
    let overdue = 0;
    let bill = 0;
    const nowMs = Date.now();

    for (const tbl of tables) {
      const tblOrders = orders.filter(
        (o) =>
          o.orderType === 'dine_in' &&
          o.status !== 'completed' &&
          o.status !== 'cancelled' &&
          (o.tableNumber || '').trim().toLowerCase() === tbl.tableNumber.trim().toLowerCase(),
      );
      const { status } = resolveEffectiveTableStatus(tbl, tblOrders, overdueThreshold, nowMs);
      if (status === 'empty') available++;
      else if (status === 'occupied') occupied++;
      else if (status === 'overdue') overdue++;
      else if (status === 'bill_requested') bill++;
    }
    return { available, occupied, overdue, bill };
  }, [tables, orders, overdueThreshold]);

  const handleSeatGuests = (table: RestaurantTable) => {
    updateTableStatus(table.id, 'occupied');
    setToast(
      isEn
        ? `Guests seated at Table ${table.tableNumber}`
        : `تم تسكين الضيوف على طاولة ${table.tableNumber} ✓`,
    );
    setTimeout(() => setToast(''), 3000);
    setSelectedTableModal(null);
  };

  return (
    <div className="space-y-5">
      <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <DoorOpen className="w-5 h-5 text-emerald-500" />
            <span>{isEn ? 'Host & Reception' : 'شاشة الهوست والاستقبال'}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Full restaurant live table availability across all halls for instant guest seating.'
              : 'متابعة الطاولات الفارغة والمشغولة لحظياً على مستوى جميع الصالات لتسكين الضيوف فوراً.'}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="px-3.5 py-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-center">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              {isEn ? 'Available' : 'متاحة للتسكين'}
            </div>
            <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
              {summary.available}
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl border border-amber-500/30 bg-amber-500/10 text-center">
            <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              {isEn ? 'Occupied' : 'مشغولة'}
            </div>
            <div className="text-lg font-black text-amber-600 dark:text-amber-400 tabular-nums">
              {summary.occupied}
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 text-center">
            <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
              {isEn ? 'Overdue' : 'متأخرة'}
            </div>
            <div className="text-lg font-black text-rose-600 dark:text-rose-400 tabular-nums">
              {summary.overdue}
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-xl border border-purple-500/30 bg-purple-500/10 text-center">
            <div className="text-[11px] font-semibold text-purple-700 dark:text-purple-300">
              {isEn ? 'Bill Req.' : 'طلب شيك'}
            </div>
            <div className="text-lg font-black text-purple-600 dark:text-purple-400 tabular-nums">
              {summary.bill}
            </div>
          </div>
        </div>
      </div>

      <NotificationCenterBar
        actorRole={activeStaffUser?.role || 'host'}
        actorKey={activeStaffUser?.id || 'owner_host_view'}
      />

      {toast && (
        <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Full Restaurant Illuminated Dot Map (Zero Prices!) */}
      <FloorDotMapBoard
        tables={tables}
        halls={halls}
        orders={orders}
        lang={lang}
        showPrices={false}
        overdueMinutes={overdueThreshold}
        selectedHallId={selectedHallFilter}
        onSelectHallId={setSelectedHallFilter}
        onSelectTable={(table, activeOrders) =>
          setSelectedTableModal({ table, activeOrders })
        }
        selectedTableId={selectedTableModal?.table.id}
      />

      {selectedTableModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                  {isEn
                    ? `Table ${selectedTableModal.table.tableNumber}`
                    : `طاولة ${selectedTableModal.table.tableNumber}`}
                </h3>
                <p className="text-xs text-slate-500">
                  {isEn
                    ? selectedTableModal.table.hallNameEn
                    : selectedTableModal.table.hallNameAr}{' '}
                  · {selectedTableModal.table.seats} {isEn ? 'seats' : 'مقاعد'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTableModal(null)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedTableModal.table.status === 'empty' &&
            selectedTableModal.activeOrders.length === 0 ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-800 dark:text-emerald-200">
                  {isEn
                    ? 'This table is available and ready for immediate guest seating.'
                    : 'هذه الطاولة متاحة وجاهزة لتسكين الضيوف فوراً.'}
                </div>
                <button
                  type="button"
                  onClick={() => handleSeatGuests(selectedTableModal.table)}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 flex items-center justify-center gap-2"
                >
                  <Users className="w-4 h-4" />
                  <span>
                    {isEn
                      ? 'Seat Guests Now (Mark Occupied)'
                      : 'تسكين الضيوف الآن (تحويل لمشغولة)'}
                  </span>
                </button>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">
                      {isEn ? 'Hall' : 'الصالة'}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {isEn
                        ? selectedTableModal.table.hallNameEn
                        : selectedTableModal.table.hallNameAr}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">
                      {isEn ? 'Elapsed Sitting Time' : 'مدة الجلوس'}
                    </span>
                    <span className="font-bold tabular-nums inline-flex items-center gap-1 text-slate-900 dark:text-white">
                      <Clock className="w-3.5 h-3.5 text-amber-500" />
                      {
                        resolveEffectiveTableStatus(
                          selectedTableModal.table,
                          selectedTableModal.activeOrders,
                          overdueThreshold,
                          Date.now(),
                        ).elapsedMinutes
                      }{' '}
                      {isEn ? 'min' : 'دقيقة'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">
                      {isEn ? 'Active Orders' : 'الطلبات الجارية'}
                    </span>
                    <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {selectedTableModal.activeOrders.length}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  {isEn
                    ? 'Tables revert to green automatically once the cashier settles the check.'
                    : 'تعود الطاولة تلقائياً للون الأخضر (متاحة) فور إغلاق الشيك من شاشة الكاشير.'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
