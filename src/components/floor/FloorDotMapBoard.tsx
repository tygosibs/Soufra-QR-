import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Users } from 'lucide-react';
import { AppLang, Hall, Order, RestaurantTable } from '../../types/soufra';

interface FloorDotMapBoardProps {
  tables: RestaurantTable[];
  halls: Hall[];
  orders: Order[];
  lang: AppLang;
  showPrices: boolean;
  currency?: string;
  overdueMinutes?: number;
  selectedHallId?: string;
  onSelectHallId?: (hallId: string) => void;
  onSelectTable: (table: RestaurantTable, activeOrders: Order[]) => void;
  selectedTableId?: string;
  emptyStateAr?: string;
  emptyStateEn?: string;
}

export function resolveEffectiveTableStatus(
  table: RestaurantTable,
  activeOrders: Order[],
  overdueMinutes: number,
  nowMs: number,
): { status: RestaurantTable['status']; elapsedMinutes: number } {
  if (table.status === 'bill_requested') {
    const startMs = table.occupiedSince
      ? new Date(table.occupiedSince).getTime()
      : activeOrders[0]
        ? new Date(activeOrders[0].createdAt).getTime()
        : nowMs;
    const elapsed = Math.max(0, Math.floor((nowMs - startMs) / 60000));
    return { status: 'bill_requested', elapsedMinutes: elapsed };
  }

  const hasActiveOrder = activeOrders.length > 0;
  if (table.status === 'empty' && !hasActiveOrder) {
    return { status: 'empty', elapsedMinutes: 0 };
  }

  const earliestOrderMs = activeOrders.reduce((min, o) => {
    const t = new Date(o.createdAt).getTime();
    return Number.isFinite(t) ? Math.min(min, t) : min;
  }, Number.POSITIVE_INFINITY);

  const startMs = table.occupiedSince
    ? new Date(table.occupiedSince).getTime()
    : Number.isFinite(earliestOrderMs)
      ? earliestOrderMs
      : nowMs;

  const elapsedMinutes = Math.max(0, Math.floor((nowMs - startMs) / 60000));
  const threshold = Math.max(5, overdueMinutes || 120);

  if (table.status === 'overdue' || elapsedMinutes >= threshold) {
    return { status: 'overdue', elapsedMinutes };
  }
  return { status: 'occupied', elapsedMinutes };
}

export function FloorDotMapBoard({
  tables,
  halls,
  orders,
  lang,
  showPrices,
  currency = 'EGP',
  overdueMinutes = 120,
  selectedHallId = 'all',
  onSelectHallId,
  onSelectTable,
  selectedTableId,
  emptyStateAr = 'لا توجد طاولات مطابقة للنطاق الحالي.',
  emptyStateEn = 'No tables match the current scope.',
}: FloorDotMapBoardProps) {
  const isAr = lang === 'ar';
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const enrichedTables = useMemo(() => {
    return tables.map((table) => {
      const tableOrders = orders.filter(
        (o) =>
          o.orderType === 'dine_in' &&
          o.status !== 'completed' &&
          o.status !== 'cancelled' &&
          (o.tableNumber || '').trim().toLowerCase() === table.tableNumber.trim().toLowerCase() &&
          (!o.hallName ||
            o.hallName.trim().toLowerCase() === table.hallNameAr.trim().toLowerCase() ||
            o.hallName.trim().toLowerCase() === table.hallNameEn.trim().toLowerCase()),
      );
      const { status, elapsedMinutes } = resolveEffectiveTableStatus(
        table,
        tableOrders,
        overdueMinutes,
        nowMs,
      );
      const runningTotal = tableOrders.reduce((s, o) => s + Number(o.total || 0), 0);
      const guestCount = new Set(
        tableOrders.flatMap((o) =>
          o.items.map((i) => (i.guestName || o.customerName || '').trim()).filter(Boolean),
        ),
      ).size;

      return {
        table,
        tableOrders,
        status,
        elapsedMinutes,
        runningTotal,
        guestCount,
      };
    });
  }, [tables, orders, overdueMinutes, nowMs]);

  const counts = useMemo(() => {
    let empty = 0;
    let occupied = 0;
    let overdue = 0;
    let bill = 0;
    for (const item of enrichedTables) {
      if (item.status === 'empty') empty++;
      else if (item.status === 'occupied') occupied++;
      else if (item.status === 'overdue') overdue++;
      else if (item.status === 'bill_requested') bill++;
    }
    return { empty, occupied, overdue, bill };
  }, [enrichedTables]);

  const visibleTables = useMemo(() => {
    if (!selectedHallId || selectedHallId === 'all') return enrichedTables;
    return enrichedTables.filter((t) => t.table.hallId === selectedHallId);
  }, [enrichedTables, selectedHallId]);

  const getStatusMeta = (status: RestaurantTable['status']) => {
    if (status === 'empty') {
      return {
        label: isAr ? 'متاحة' : 'Available',
        dotClass: 'bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.75)] ring-4 ring-emerald-500/15',
        cardBorder: 'border-emerald-500/35 hover:border-emerald-500 bg-white dark:bg-slate-900',
        textAccent: 'text-emerald-600 dark:text-emerald-400',
      };
    }
    if (status === 'bill_requested') {
      return {
        label: isAr ? 'طلب الشيك' : 'Bill Requested',
        dotClass: 'bg-purple-500 shadow-[0_0_14px_rgba(168,85,247,0.85)] ring-4 ring-purple-500/20',
        cardBorder: 'border-purple-500/50 hover:border-purple-500 bg-purple-50/40 dark:bg-purple-950/20',
        textAccent: 'text-purple-700 dark:text-purple-300',
      };
    }
    if (status === 'overdue') {
      return {
        label: isAr ? 'تأخير' : 'Overdue',
        dotClass: 'bg-rose-500 shadow-[0_0_14px_rgba(244,63,94,0.85)] ring-4 ring-rose-500/20',
        cardBorder: 'border-rose-500/50 hover:border-rose-500 bg-rose-50/40 dark:bg-rose-950/20',
        textAccent: 'text-rose-700 dark:text-rose-300',
      };
    }
    return {
      label: isAr ? 'مشغولة' : 'Occupied',
      dotClass: 'bg-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.8)] ring-4 ring-amber-500/20',
      cardBorder: 'border-amber-500/45 hover:border-amber-500 bg-amber-50/35 dark:bg-amber-950/15',
      textAccent: 'text-amber-700 dark:text-amber-300',
    };
  };

  return (
    <div className="space-y-4">
      {/* Illuminated 4-Color Status Legend & Counters */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs font-bold">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
            <span className="w-3 h-3 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.85)]" />
            <span>{isAr ? 'متاحة' : 'Available'}</span>
            <span className="tabular-nums text-emerald-600 dark:text-emerald-400">({counts.empty})</span>
          </div>
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
            <span className="w-3 h-3 rounded-full bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.85)]" />
            <span>{isAr ? 'مشغولة' : 'Occupied'}</span>
            <span className="tabular-nums text-amber-600 dark:text-amber-400">({counts.occupied})</span>
          </div>
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
            <span className="w-3 h-3 rounded-full bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.85)]" />
            <span>{isAr ? `متأخرة (+${overdueMinutes}د)` : `Overdue (+${overdueMinutes}m)`}</span>
            <span className="tabular-nums text-rose-600 dark:text-rose-400">({counts.overdue})</span>
          </div>
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
            <span className="w-3 h-3 rounded-full bg-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.85)]" />
            <span>{isAr ? 'طلب الشيك' : 'Bill Requested'}</span>
            <span className="tabular-nums text-purple-600 dark:text-purple-400">({counts.bill})</span>
          </div>
        </div>

        {onSelectHallId && halls.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectHallId('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors border ${
                selectedHallId === 'all'
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                  : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {isAr ? 'كل الصالات' : 'All Halls'}
            </button>
            {halls.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => onSelectHallId(h.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors border ${
                  selectedHallId === h.id
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {isAr ? h.nameAr : h.nameEn}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tables Dot Grid */}
      {visibleTables.length === 0 ? (
        <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-sm text-slate-500 dark:text-slate-400">
          {isAr ? emptyStateAr : emptyStateEn}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
          {visibleTables.map(({ table, tableOrders, status, elapsedMinutes, runningTotal, guestCount }) => {
            const meta = getStatusMeta(status);
            const isSelected = selectedTableId === table.id;
            return (
              <button
                key={table.id}
                type="button"
                onClick={() => onSelectTable(table, tableOrders)}
                className={`text-start p-4 rounded-2xl border transition-all cursor-pointer ${
                  meta.cardBorder
                } ${isSelected ? 'ring-2 ring-slate-900 dark:ring-amber-400 shadow-lg' : 'shadow-sm hover:shadow-md'}`}
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div>
                    <div className="text-lg font-black text-slate-900 dark:text-white tracking-tight tabular-nums">
                      {table.tableNumber}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {isAr ? table.hallNameAr : table.hallNameEn}
                    </div>
                  </div>
                  <span
                    className={`mt-1 w-3.5 h-3.5 rounded-full shrink-0 ${meta.dotClass}`}
                    title={meta.label}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className={`font-extrabold ${meta.textAccent}`}>{meta.label}</span>
                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 tabular-nums">
                    <Users className="w-3.5 h-3.5" />
                    {guestCount > 0 ? `${guestCount}/${table.seats}` : table.seats}
                  </span>
                </div>

                {status !== 'empty' && (
                  <div className="mt-2.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 tabular-nums">
                      <Clock className="w-3 h-3" />
                      {elapsedMinutes} {isAr ? 'د' : 'm'}
                    </span>
                    {showPrices ? (
                      <span className="font-black text-slate-900 dark:text-white tabular-nums">
                        {runningTotal.toFixed(0)} {currency}
                      </span>
                    ) : (
                      <span className="font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                        {tableOrders.reduce((s, o) => s + o.items.reduce((q, i) => q + i.quantity, 0), 0)}{' '}
                        {isAr ? 'صنف' : 'items'}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
