import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  History,
  Lock,
  Pencil,
  RotateCcw,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Order, WorkShiftRecord } from '../../types/soufra';

export function AccountantAuditTab() {
  const {
    lang,
    activeRestaurant,
    activeStaffUser,
    isSuperAdmin,
    shifts,
    orders,
    updateShiftOpeningFloat,
    reopenClosedOrder,
  } = useApp();
  const isEn = lang === 'en';
  const actorName = activeStaffUser?.name || (isEn ? 'Accountant' : 'المحاسب');

  const canReopenClosed =
    isSuperAdmin ||
    !activeStaffUser ||
    activeStaffUser.role === 'owner' ||
    activeStaffUser.role === 'general_manager' ||
    activeStaffUser.role === 'accountant' ||
    Boolean(activeStaffUser.permissions.canEditClosedChecks);

  const canEditFloat =
    isSuperAdmin ||
    !activeStaffUser ||
    activeStaffUser.role === 'owner' ||
    activeStaffUser.role === 'general_manager' ||
    activeStaffUser.role === 'accountant' ||
    Boolean(activeStaffUser.permissions.canEditDrawerFloat);

  const [editingFloatShift, setEditingFloatShift] = useState<WorkShiftRecord | null>(null);
  const [newFloatVal, setNewFloatVal] = useState<string>('');

  const [reopeningOrder, setReopeningOrder] = useState<Order | null>(null);
  const [reopenReason, setReopenReason] = useState('');
  const [reopenError, setReopenError] = useState('');
  const [toast, setToast] = useState('');

  const closedOrders = useMemo(
    () => orders.filter((o) => o.status === 'completed'),
    [orders],
  );

  const auditedOrders = useMemo(
    () => orders.filter((o) => (o.auditLogs && o.auditLogs.length > 0) || o.reopenReason),
    [orders],
  );

  const totals = useMemo(() => {
    return shifts.reduce(
      (acc, s) => {
        const net = s.netCashToRemit ?? s.expectedCash;
        return {
          cash: acc.cash + s.cashSales,
          visa: acc.visa + s.visaSales,
          expenses: acc.expenses + s.expensesTotal,
          drawerDiff: acc.drawerDiff + (s.drawerDiffTotal || 0),
          netRemit: acc.netRemit + net,
        };
      },
      { cash: 0, visa: 0, expenses: 0, drawerDiff: 0, netRemit: 0 },
    );
  }, [shifts]);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const handleSaveFloat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFloatShift) return;
    updateShiftOpeningFloat(
      editingFloatShift.id,
      Math.max(0, Number(newFloatVal) || 0),
      actorName,
    );
    showNotice(
      isEn
        ? `Updated opening float for ${editingFloatShift.slotName}.`
        : `تم تحديث العهدة الافتتاحية للوردية بنجاح ✓`,
    );
    setEditingFloatShift(null);
  };

  const handleConfirmReopen = () => {
    if (!reopeningOrder) return;
    if (!reopenReason.trim()) {
      setReopenError(
        isEn
          ? 'Mandatory reason is required to reopen a settled check.'
          : 'يجب كتابة سبب واضح لإعادة فتح الشيك المغلق.',
      );
      return;
    }
    const ok = reopenClosedOrder(reopeningOrder.id, reopenReason.trim(), actorName);
    if (!ok) {
      setReopenError(
        isEn ? 'Unable to reopen check.' : 'تعذر إعادة فتح الشيك — تأكد من الصلاحية والسبب.',
      );
      return;
    }
    showNotice(
      isEn
        ? `Check #${reopeningOrder.orderNumber} reopened and shift balance reversed.`
        : `تمت إعادة فتح الشيك #${reopeningOrder.orderNumber} وعكس رصيده في الوردية ✓`,
    );
    setReopeningOrder(null);
    setReopenReason('');
    setReopenError('');
  };

  return (
    <div className="space-y-6">
      {/* Header & Financial Summary */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-amber-500" />
              <span>{isEn ? 'Accountant & Shift Audit' : 'المحاسب والمراجعة المالية'}</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEn
                ? 'Audit opening floats, exact cash-to-remit vs 5-EGP cashier drawer diffs, and locked checks.'
                : 'مراجعة العهد، مطابقة صافي التوريد النقدي، فصل فروق الفكة (5ج)، وإدارة إعادة فتح الشيكات المغلقة.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
            <div className="text-slate-500">{isEn ? 'Cash Sales' : 'مبيعات الكاش'}</div>
            <div className="mt-1 text-base font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
              {totals.cash.toFixed(2)} {activeRestaurant.currency}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
            <div className="text-slate-500">{isEn ? 'Visa Sales' : 'مبيعات الفيزا'}</div>
            <div className="mt-1 text-base font-black text-sky-600 dark:text-sky-400 tabular-nums">
              {totals.visa.toFixed(2)} {activeRestaurant.currency}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
            <div className="text-slate-500">{isEn ? 'Expenses' : 'المصروفات'}</div>
            <div className="mt-1 text-base font-black text-rose-600 dark:text-rose-400 tabular-nums">
              -{totals.expenses.toFixed(2)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10">
            <div className="text-amber-800 dark:text-amber-300 font-semibold">
              {isEn ? '5-EGP Diff (Cashiers)' : 'فروق فكة 5ج (للكاشير)'}
            </div>
            <div className="mt-1 text-base font-black text-amber-600 dark:text-amber-400 tabular-nums">
              +{totals.drawerDiff.toFixed(2)}
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10">
            <div className="text-emerald-800 dark:text-emerald-300 font-semibold">
              {isEn ? 'Exact Cash To Remit' : 'صافي الكاش للتوريد'}
            </div>
            <div className="mt-1 text-base font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
              {totals.netRemit.toFixed(2)} {activeRestaurant.currency}
            </div>
          </div>
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Shifts & Opening Float Reconciliation Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
          <Wallet className="w-4 h-4 text-amber-500" />
          <span>{isEn ? 'Shift Reconciliation & Opening Floats' : 'مطابقة الورديات والعهد النقدية'}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 text-start">{isEn ? 'Shift / Cashier' : 'الوردية / الكاشير'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Opening Float' : 'العهدة'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Cash' : 'الكاش'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Visa' : 'الفيزا'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Expenses' : 'المصروفات'}</th>
                <th className="px-4 py-3 text-start">{isEn ? '5-EGP Diff' : 'فرق 5ج'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Net To Remit' : 'صافي التوريد'}</th>
                <th className="px-4 py-3 text-start">{isEn ? 'Actual / Var' : 'الفعلي / العجز'}</th>
                <th className="px-4 py-3 text-end">{isEn ? 'Status' : 'الحالة'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {shifts.map((s) => {
                const netRemit = s.netCashToRemit ?? s.expectedCash;
                return (
                  <tr key={s.id}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900 dark:text-white">{s.slotName}</div>
                      <div className="text-[11px] text-slate-500">{s.cashierName}</div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      <div className="inline-flex items-center gap-1.5">
                        <span>{s.openingFloat.toFixed(2)}</span>
                        {canEditFloat && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFloatShift(s);
                              setNewFloatVal(String(s.openingFloat));
                            }}
                            title={isEn ? 'Edit Opening Float' : 'تعديل العهدة الافتتاحية'}
                            className="p-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-500"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {s.cashSales.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-sky-600 dark:text-sky-400">
                      {s.visaSales.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-rose-600 dark:text-rose-400">
                      -{s.expensesTotal.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-amber-600 dark:text-amber-400 font-bold">
                      +{(s.drawerDiffTotal || 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums font-black text-slate-900 dark:text-white">
                      {netRemit.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      {s.actualCash !== undefined ? (
                        <div>
                          <span>{s.actualCash.toFixed(2)}</span>
                          <div
                            className={`text-[10px] font-bold ${
                              (s.variance || 0) === 0
                                ? 'text-emerald-500'
                                : (s.variance || 0) < 0
                                  ? 'text-rose-500'
                                  : 'text-sky-500'
                            }`}
                          >
                            {(s.variance || 0) >= 0 ? `+${(s.variance || 0).toFixed(2)}` : (s.variance || 0).toFixed(2)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-end font-bold">
                      <span
                        className={
                          s.status === 'open'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500'
                        }
                      >
                        {s.status === 'open' ? (isEn ? 'Open' : 'مفتوحة') : isEn ? 'Closed' : 'مغلقة'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Closed Checks Ledger & Reason-Gated Reopen */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-500" />
              <span>
                {isEn
                  ? `Settled Checks (${closedOrders.length})`
                  : `الشيكات المغلقة (${closedOrders.length})`}
              </span>
            </h3>
          </div>

          {closedOrders.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 text-center">
              {isEn ? 'No closed checks yet.' : 'لا توجد شيكات مغلقة حتى الآن.'}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pe-1 text-xs">
              {closedOrders.map((co) => (
                <div
                  key={co.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-mono font-black text-slate-900 dark:text-white">
                      #{co.orderNumber} · {co.customerName}
                      {co.tableNumber ? ` (${co.tableNumber})` : ''}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {co.total.toFixed(2)} {activeRestaurant.currency} ·{' '}
                      {(co.paymentMethod || 'cash').toUpperCase()}
                      {co.cashReceived !== undefined
                        ? ` · ${isEn ? 'Paid' : 'مستلم'}: ${co.cashReceived} · ${isEn ? 'Change' : 'باقي'}: ${co.changeGiven ?? 0} · ${isEn ? 'Diff' : 'فكة 5ج'}: +${co.changeRoundingDiff ?? 0}`
                        : ''}
                    </div>
                  </div>

                  {canReopenClosed && (
                    <button
                      type="button"
                      onClick={() => {
                        setReopeningOrder(co);
                        setReopenReason('');
                        setReopenError('');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold hover:bg-amber-500/20 inline-flex items-center gap-1.5 shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Reopen Check' : 'إعادة فتح الشيك'}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Audit Trail Timeline */}
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <History className="w-4 h-4 text-amber-500" />
            <span>
              {isEn
                ? 'Audit Trail (Edits, Voids & Reopened Checks)'
                : 'سجل الرقابة المحاسبية (التعديلات والإلغاءات وإعادة الفتح)'}
            </span>
          </h3>

          {auditedOrders.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 text-center">
              {isEn
                ? 'No post-order edits, voids, or reopen actions logged.'
                : 'لا توجد تعديلات أو حالات إعادة فتح مسجلة حتى الآن.'}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pe-1 text-xs">
              {auditedOrders.map((ao) => (
                <div
                  key={ao.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-1.5"
                >
                  <div className="font-mono font-bold text-slate-900 dark:text-white">
                    #{ao.orderNumber} · {ao.customerName} ({ao.status.toUpperCase()})
                  </div>
                  {(ao.auditLogs || []).map((entry, idx) => (
                    <div
                      key={`${ao.id}-${idx}`}
                      className="text-[11px] p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-0.5"
                    >
                      <div className="flex justify-between font-bold text-amber-600 dark:text-amber-400">
                        <span>
                          {entry.action.toUpperCase()} · {entry.actor}
                        </span>
                        <span className="font-mono text-slate-400">
                          {new Date(entry.at).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-slate-700 dark:text-slate-300">
                        {isEn ? 'Reason:' : 'السبب:'} {entry.reason}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Opening Float Modal */}
      {editingFloatShift && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveFloat}
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                {isEn ? 'Update Opening Float' : 'تعديل العهدة الافتتاحية للدرج'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingFloatShift(null)}
                className="p-1 rounded border border-slate-200 dark:border-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">
                {editingFloatShift.slotName} ({editingFloatShift.cashierName})
              </label>
              <input
                type="number"
                min={0}
                value={newFloatVal}
                onChange={(e) => setNewFloatVal(e.target.value)}
                dir="ltr"
                className="w-full px-3 py-2 text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black hover:opacity-90"
            >
              {isEn ? 'Save Float Adjustment' : 'حفظ العهدة وتحديث التوريد'}
            </button>
          </form>
        </div>
      )}

      {/* Reopen Closed Check Modal (Mandatory Reason) */}
      {reopeningOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  {isEn
                    ? `Reopen Closed Check #${reopeningOrder.orderNumber}`
                    : `إعادة فتح الشيك المغلق #${reopeningOrder.orderNumber}`}
                </h3>
                <p className="text-slate-500">
                  {isEn
                    ? 'Reopening will reverse its payment from the shift drawer and return it to Cashier.'
                    : 'إعادة الفتح ستعكس قيمة الشيك من رصيد الوردية وتعيده مفتوحاً لدى الكاشير.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReopeningOrder(null)}
                className="p-1 rounded border border-slate-200 dark:border-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block font-bold text-rose-600 dark:text-rose-400 mb-1">
                {isEn ? 'Written Reason for Reopening *' : 'سبب إعادة فتح الشيك المغلق (إجباري) *'}
              </label>
              <textarea
                rows={3}
                value={reopenReason}
                onChange={(e) => {
                  setReopenReason(e.target.value);
                  setReopenError('');
                }}
                placeholder={
                  isEn
                    ? 'e.g. Guest switched payment from Cash to Visa...'
                    : 'مثال: العميل غيّر طريقة الدفع من كاش إلى فيزا أو تعديل خطأ محاسبي...'
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            {reopenError && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/40 font-bold text-rose-600 dark:text-rose-400">
                {reopenError}
              </div>
            )}

            <button
              type="button"
              onClick={handleConfirmReopen}
              className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black hover:opacity-90"
            >
              {isEn ? 'Confirm Reopen & Reverse Shift' : 'تأكيد إعادة الفتح وعكس الرصيد'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
