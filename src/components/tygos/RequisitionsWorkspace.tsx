import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  PackageCheck,
  Send,
  Sparkles,
  Warehouse,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import type { TygosRequisition, TygosRequisitionLine } from '../../types/tygos';

const DEPARTMENTS: Array<{
  key: TygosRequisition['departmentKey'];
  ar: string;
  en: string;
  hintAr: string;
  hintEn: string;
}> = [
  { key: 'hot_kitchen', ar: 'المطبخ الساخن والجريل', en: 'Hot Kitchen & Grill', hintAr: 'لحوم، زيوت، توابل، خامات طبخ', hintEn: 'Proteins, oils, spices' },
  { key: 'bar', ar: 'البار والقهوة المختصة', en: 'Bar & Specialty Coffee', hintAr: 'بن، حليب، سيروب، ثلج، أكواب', hintEn: 'Beans, milk, syrups, cups' },
  { key: 'pastry', ar: 'قسم الحلويات والمخبوزات', en: 'Pastry & Bakery', hintAr: 'دقيق، كريمة، شوكولاتة، زبدة', hintEn: 'Flour, cream, chocolate' },
  { key: 'hall_floor', ar: 'مدير الصالة (مستلزمات)', en: 'Hall Manager Supplies', hintAr: 'مناديل، مستلزمات حمامات، ديسبيكس، أدوات تنظيف', hintEn: 'Napkins, restroom, disposables' },
  { key: 'prep_kitchen', ar: 'مطبخ التجهيزات', en: 'Prep Kitchen', hintAr: 'خامات الصوصات والتتبيلات اليومية', hintEn: 'Batch prep raw inputs' },
  { key: 'housekeeping', ar: 'الإشراف الداخلي (فنادق)', en: 'Housekeeping (Hotels)', hintAr: 'مناشف، صابون، كيماويات تنظيف', hintEn: 'Linens & guest amenities' },
];

export function RequisitionsWorkspace() {
  const { lang, activeStaffUser } = useApp();
  const {
    warehouses,
    requisitions,
    generateAutoRequisition,
    submitRequisition,
    dispatchRequisition,
    confirmRequisitionReceipt,
  } = useTygos();
  const isEn = lang === 'en';
  const actor = activeStaffUser?.name || (isEn ? 'Manager' : 'المسؤول');

  const [roleView, setRoleView] = useState<'department' | 'storekeeper' | 'shortages'>('department');
  const [selectedDept, setSelectedDept] = useState<TygosRequisition['departmentKey']>('hot_kitchen');
  const [fromWh, setFromWh] = useState(warehouses[0]?.id || '');
  const [toWh, setToWh] = useState(warehouses[1]?.id || warehouses[0]?.id || '');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Per-requisition editable drafts
  const [draftLinesMap, setDraftLinesMap] = useState<Record<string, TygosRequisitionLine[]>>({});
  const [storeDecisions, setStoreDecisions] = useState<
    Record<string, Record<string, { qty: number; status: 'approved' | 'not_available' | 'partial'; note: string }>>
  >({});

  const shortageRows = useMemo(() => {
    const out: Array<{
      reqNumber: string;
      deptAr: string;
      deptEn: string;
      itemName: string;
      unit: string;
      requestedQty: number;
      dispatchedQty: number;
      status: string;
      date: string;
    }> = [];
    for (const r of requisitions) {
      for (const l of r.lines) {
        if (l.status === 'not_available' || l.status === 'partial') {
          out.push({
            reqNumber: r.reqNumber,
            deptAr: r.departmentLabelAr,
            deptEn: r.departmentLabelEn,
            itemName: l.itemName,
            unit: l.unit,
            requestedQty: l.requestedQty,
            dispatchedQty: l.dispatchedQty,
            status: l.status,
            date: r.dispatchedAt || r.createdAt,
          });
        }
      }
    }
    return out;
  }, [requisitions]);

  const draftReqs = requisitions.filter((r) => r.status === 'draft');
  const submittedReqs = requisitions.filter((r) => r.status === 'submitted');
  const dispatchedReqs = requisitions.filter((r) => r.status === 'dispatched');
  const receivedReqs = requisitions.filter((r) => r.status === 'received');

  const handleGenerate = (autoSubmit: boolean) => {
    const dept = DEPARTMENTS.find((d) => d.key === selectedDept) || DEPARTMENTS[0];
    const res = generateAutoRequisition({
      departmentKey: dept.key,
      departmentLabelAr: dept.ar,
      departmentLabelEn: dept.en,
      fromWarehouseId: fromWh || warehouses[0]?.id || '',
      toWarehouseId: toWh || warehouses[0]?.id || '',
      requestedBy: actor,
      autoSubmit,
    });
    setFeedback(
      autoSubmit
        ? isEn
          ? `Sent auto requisition ${res.reqNumber} (${res.linesCount} items) to Storekeeper.`
          : `تم إرسال السند التلقائي ${res.reqNumber} (${res.linesCount} صنف) لأمين المخزن مباشرة.`
        : isEn
          ? `Drafted auto requisition ${res.reqNumber} (${res.linesCount} items) — adjust quantities then Send.`
          : `تم تجهيز طلبية تلقائية ${res.reqNumber} (${res.linesCount} صنف) — عدّل الكميات لو حابب ثم اضغط إرسال للمخزن.`,
    );
  };

  const getEditableLines = (req: TygosRequisition) => draftLinesMap[req.id] || req.lines;

  const updateDraftQty = (req: TygosRequisition, itemId: string, nextQty: number) => {
    const lines = getEditableLines(req).map((l) =>
      l.inventoryItemId === itemId ? { ...l, requestedQty: Math.max(0, nextQty) } : l,
    );
    setDraftLinesMap((prev) => ({ ...prev, [req.id]: lines }));
  };

  const getStoreDecision = (reqId: string, line: TygosRequisitionLine) =>
    storeDecisions[reqId]?.[line.inventoryItemId] || {
      qty: line.requestedQty,
      status: 'approved' as const,
      note: '',
    };

  const setLineDecision = (
    reqId: string,
    line: TygosRequisitionLine,
    patch: Partial<{ qty: number; status: 'approved' | 'not_available' | 'partial'; note: string }>,
  ) => {
    const current = getStoreDecision(reqId, line);
    const merged = { ...current, ...patch };
    setStoreDecisions((prev) => ({
      ...prev,
      [reqId]: {
        ...(prev[reqId] || {}),
        [line.inventoryItemId]: merged,
      },
    }));
  };

  return (
    <div className="space-y-6 overflow-x-clip">
      {/* Header */}
      <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#0EA5E9]">
              <ClipboardCheck className="w-4 h-4" />
              <span>{isEn ? 'Auto Department Requisitions & Storekeeper Flow' : 'طلبيات الإدارات التلقائية للمخازن (شيف / بار / حلويات / مدير صالة)'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0E1B3D] dark:text-white mt-1">
              {isEn
                ? 'Auto-Suggested Requests → Storekeeper Accept/N/A → Dept Confirm Receipt'
                : 'طلبية تلقائية ← موافقة المخزن أو تعليم غير متوفر ← تأكيد استلام الإدارة'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              {isEn
                ? 'Every shortage (Not Available / Partial) automatically shows in the Owner report and Tigo Executive Assistant.'
                : 'تشمل مستلزمات المطبخ والبار والحلويات والصالة (مناديل، حمامات، ديسبيكس) وأي صنف غير متوفر بيروح فوراً في تقرير المالك!'}
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center shrink-0">
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2">
              <div className="text-[10px] font-bold text-slate-500">{isEn ? 'Draft' : 'مسودات'}</div>
              <div className="text-base font-extrabold tabular-nums text-[#0E1B3D] dark:text-white">{draftReqs.length}</div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2">
              <div className="text-[10px] font-bold text-slate-500">{isEn ? 'Waiting Store' : 'عند المخزن'}</div>
              <div className="text-base font-extrabold tabular-nums text-sky-600">{submittedReqs.length}</div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2">
              <div className="text-[10px] font-bold text-slate-500">{isEn ? 'In Transit' : 'بانتظار الاستلام'}</div>
              <div className="text-base font-extrabold tabular-nums text-amber-600">{dispatchedReqs.length}</div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2">
              <div className="text-[10px] font-bold text-slate-500">{isEn ? 'Shortages' : 'نواقص/غير متوفر'}</div>
              <div className="text-base font-extrabold tabular-nums text-rose-600">{shortageRows.length}</div>
            </div>
          </div>
        </div>

        {/* Role View Switcher */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E6D9C3] dark:border-slate-800">
          {([
            { id: 'department', ar: '١. واجهة الأقسام (إنشاء واستلام)', en: '1. Departments (Request & Confirm)', icon: Send },
            { id: 'storekeeper', ar: `٢. واجهة أمين المخزن (${submittedReqs.length})`, en: `2. Storekeeper (${submittedReqs.length})`, icon: Warehouse },
            { id: 'shortages', ar: `٣. تقرير النواقص للمالك (${shortageRows.length})`, en: `3. Owner Shortage Report (${shortageRows.length})`, icon: AlertTriangle },
          ] as const).map((tab) => {
            const Icon = tab.icon;
            const active = roleView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleView(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                  active
                    ? 'bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950'
                    : 'bg-white dark:bg-slate-800 border border-[#E6D9C3] dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{isEn ? tab.en : tab.ar}</span>
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 px-4 py-2.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      {/* VIEW 1: DEPARTMENT REQUEST & RECEIPT */}
      {roleView === 'department' && (
        <div className="space-y-5">
          {/* Auto-Requisition Generator */}
          <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              <Sparkles className="w-4 h-4 text-[#E8833A]" />
              <span>{isEn ? 'Generate Auto Requisition Voucher' : 'توليد طلبية تلقائية للقسم أو الصالة'}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {DEPARTMENTS.map((dept) => {
                const active = selectedDept === dept.key;
                return (
                  <button
                    key={dept.key}
                    type="button"
                    onClick={() => setSelectedDept(dept.key)}
                    className={`text-start p-3 rounded-xl border transition-colors ${
                      active
                        ? 'border-[#0EA5E9] bg-[#FAF6EE] dark:bg-slate-800'
                        : 'border-slate-200 dark:border-slate-700 hover:border-[#0EA5E9]'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                      {isEn ? dept.en : dept.ar}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{isEn ? dept.hintEn : dept.hintAr}</div>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  {isEn ? 'Source Warehouse' : 'من المخزن'}
                </label>
                <select
                  value={fromWh}
                  onChange={(e) => setFromWh(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {isEn ? w.nameEn : w.nameAr}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  {isEn ? 'Destination Dept Store' : 'إلى مخزن القسم'}
                </label>
                <select
                  value={toWh}
                  onChange={(e) => setToWh(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {isEn ? w.nameEn : w.nameAr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleGenerate(false)}
                  className="flex-1 px-3 py-2.5 rounded-xl border border-[#0E1B3D] dark:border-[#E8833A] text-[#0E1B3D] dark:text-[#FDBA74] text-xs font-extrabold hover:opacity-90"
                >
                  {isEn ? 'Review Draft' : 'تجهيز للمراجعة'}
                </button>
                <button
                  type="button"
                  onClick={() => handleGenerate(true)}
                  className="flex-1 px-3 py-2.5 rounded-xl bg-[#0EA5E9] text-white text-xs font-extrabold hover:opacity-90"
                >
                  {isEn ? 'Send Direct' : 'إرسال للمخزن فوراً'}
                </button>
              </div>
            </div>
          </div>

          {/* Drafts Waiting Department Edit & Send */}
          {draftReqs.map((req) => {
            const lines = getEditableLines(req);
            return (
              <div key={req.id} className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-extrabold text-[#0EA5E9]">{req.reqNumber}</span>
                    <span className="text-sm font-extrabold text-[#0E1B3D] dark:text-white ms-2">
                      {isEn ? req.departmentLabelEn : req.departmentLabelAr}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      submitRequisition(req.id, lines);
                      setFeedback(isEn ? `Voucher ${req.reqNumber} sent to Storekeeper.` : `تم إرسال السند ${req.reqNumber} لأمين المخزن.`);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0E1B3D] dark:bg-[#E8833A] text-white dark:text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Send Voucher to Warehouse' : 'إرسال سند للمخزن'}</span>
                  </button>
                </div>
                <div className="space-y-2">
                  {lines.map((l) => (
                    <div key={l.inventoryItemId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF6EE] dark:bg-slate-800 text-xs">
                      <span className="font-bold text-[#0E1B3D] dark:text-white">{l.itemName}</span>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-[11px] text-slate-500">
                          {isEn ? `Suggested: ${l.suggestedQty}` : `مقترح: ${l.suggestedQty}`} {l.unit}
                        </span>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={l.requestedQty}
                          onChange={(e) => updateDraftQty(req, l.inventoryItemId, Number(e.target.value) || 0)}
                          className="w-24 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-extrabold text-[#0E1B3D] dark:text-white"
                        />
                        <span className="text-[11px] font-bold text-slate-500">{l.unit}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {/* Dispatched Vouchers Waiting Department Acceptance */}
          {dispatchedReqs.map((req) => (
            <div key={req.id} className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/20 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-extrabold text-amber-700 dark:text-amber-300">{req.reqNumber}</span>
                  <span className="text-sm font-extrabold text-[#0E1B3D] dark:text-white ms-2">
                    {isEn ? 'Dispatched — Confirm Actual Receipt' : 'خرجت من المخزن — بانتظار تأكيد استلامك الفعلي'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    confirmRequisitionReceipt(
                      req.id,
                      req.lines.map((l) => ({ inventoryItemId: l.inventoryItemId, receivedQty: l.dispatchedQty })),
                      actor,
                    );
                    setFeedback(isEn ? `Confirmed receipt of ${req.reqNumber}.` : `تم تأكيد الاستلام الفعلي للسند ${req.reqNumber} وقيد الحركة.`);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <PackageCheck className="w-4 h-4" />
                  <span>{isEn ? 'Accept & Confirm Received' : 'موافق — تأكيد الاستلام الفعلي'}</span>
                </button>
              </div>
              <div className="space-y-1.5">
                {req.lines.map((l) => (
                  <div key={l.inventoryItemId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 text-xs">
                    <span className="font-bold text-[#0E1B3D] dark:text-white">{l.itemName}</span>
                    {l.status === 'not_available' ? (
                      <span className="text-rose-600 font-extrabold">{isEn ? 'Not Available in Store' : 'غير متوفر بالمخزن'}</span>
                    ) : (
                      <span className="tabular-nums font-extrabold text-emerald-700 dark:text-emerald-400">
                        {isEn ? `Sent: ${l.dispatchedQty} / ${l.requestedQty}` : `المنصرف: ${l.dispatchedQty} من ${l.requestedQty}`} {l.unit}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Received History */}
          {receivedReqs.length > 0 && (
            <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
              <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Completed & Confirmed Requisitions' : 'الطلبيات المستلمة والمعتمدة'}
              </div>
              {receivedReqs.slice(0, 10).map((req) => (
                <div key={req.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF6EE] dark:bg-slate-800 text-xs">
                  <span className="font-bold text-[#0E1B3D] dark:text-white">
                    {req.reqNumber} · {isEn ? req.departmentLabelEn : req.departmentLabelAr}
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-extrabold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {isEn ? 'Confirmed' : 'تم الاستلام والتأكيد'} ({req.receivedBy})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: STOREKEEPER ACCEPT / NOT AVAILABLE */}
      {roleView === 'storekeeper' && (
        <div className="space-y-4">
          {submittedReqs.length === 0 ? (
            <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs font-bold text-slate-500">
              {isEn
                ? 'No pending department vouchers waiting for dispatch.'
                : 'لا توجد طلبيات إدارات معلقة لدى أمين المخزن حالياً.'}
            </div>
          ) : (
            submittedReqs.map((req) => (
              <div key={req.id} className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-extrabold text-[#0EA5E9]">{req.reqNumber}</span>
                    <span className="text-sm font-extrabold text-[#0E1B3D] dark:text-white ms-2">
                      {isEn ? req.departmentLabelEn : req.departmentLabelAr}
                    </span>
                    <div className="text-[11px] text-slate-500">{isEn ? 'Requested by:' : 'مقدم الطلب:'} {req.requestedBy}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const decisions = req.lines.map((line) => {
                        const d = getStoreDecision(req.id, line);
                        return {
                          inventoryItemId: line.inventoryItemId,
                          dispatchedQty: d.status === 'not_available' ? 0 : d.qty,
                          status: d.status,
                          note: d.note,
                        };
                      });
                      dispatchRequisition(req.id, decisions, actor);
                      setFeedback(isEn ? `Dispatched ${req.reqNumber} — awaiting department receipt confirmation.` : `تم صرف السند ${req.reqNumber} وإرساله للقسم لتأكيد الاستلام.`);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0E1B3D] dark:bg-[#E8833A] text-white dark:text-slate-950 text-xs font-extrabold"
                  >
                    {isEn ? 'Approve & Dispatch Voucher' : 'اعتماد وصرف الطلبية للقسم'}
                  </button>
                </div>
                <div className="space-y-2">
                  {req.lines.map((line) => {
                    const d = getStoreDecision(req.id, line);
                    return (
                      <div key={line.inventoryItemId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#FAF6EE] dark:bg-slate-800 text-xs">
                        <div>
                          <div className="font-bold text-[#0E1B3D] dark:text-white">{line.itemName}</div>
                          <div className="text-[10px] text-slate-500 tabular-nums">
                            {isEn ? `Requested: ${line.requestedQty}` : `المطلوب: ${line.requestedQty}`} {line.unit}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            disabled={d.status === 'not_available'}
                            value={d.status === 'not_available' ? 0 : d.qty}
                            onChange={(e) => {
                              const q = Math.max(0, Number(e.target.value) || 0);
                              setLineDecision(req.id, line, {
                                qty: q,
                                status: q === 0 ? 'not_available' : q < line.requestedQty ? 'partial' : 'approved',
                              });
                            }}
                            className="w-20 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-extrabold tabular-nums text-[#0E1B3D] dark:text-white disabled:opacity-40"
                          />
                          <button
                            type="button"
                            onClick={() => setLineDecision(req.id, line, { qty: line.requestedQty, status: 'approved' })}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 ${
                              d.status === 'approved'
                                ? 'bg-emerald-600 text-white'
                                : 'border border-emerald-500 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{isEn ? 'Accept' : 'موافق'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setLineDecision(req.id, line, { qty: 0, status: 'not_available' })}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 ${
                              d.status === 'not_available'
                                ? 'bg-rose-600 text-white'
                                : 'border border-rose-500 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            <XCircle className="w-3 h-3" />
                            <span>{isEn ? 'Not Available' : 'غير متوفر'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* VIEW 3: OWNER SHORTAGE REPORT */}
      {roleView === 'shortages' && (
        <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn ? 'Unavailable & Partial Stock Report (Direct to Owner)' : 'تقرير النواقص والأصناف غير المتوفرة بالمخزن (مباشرة للمالك)'}
            </div>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent('tygos:open-tigo', {
                    detail: { prompt: isEn ? 'Check branch status & issues' : 'الفرع عامل إيه وإيه المشاكل والناقص؟' },
                  }),
                )
              }
              className="px-3 py-1.5 rounded-lg bg-[#E8833A] text-slate-950 text-[11px] font-extrabold"
            >
              {isEn ? 'Ask Tigo Summary' : 'اسأل تيجو ملخص النواقص'}
            </button>
          </div>
          {shortageRows.length === 0 ? (
            <div className="p-8 text-center text-xs font-bold text-slate-500">
              {isEn ? 'No out-of-stock requisitions reported yet.' : 'لا توجد نواقص أو أصناف غير متوفرة مسجّلة حتى الآن.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-[#FAF6EE] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-extrabold">
                  <tr>
                    <th className="px-4 py-3 text-start">{isEn ? 'Voucher' : 'السند'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Department' : 'الإدارة'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Item' : 'الصنف'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Requested' : 'المطلوب'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Dispatched' : 'المنصرف'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Status' : 'الحالة'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {shortageRows.map((row, idx) => (
                    <tr key={`${row.reqNumber}-${idx}`}>
                      <td className="px-4 py-3 font-mono font-bold text-[#0E1B3D] dark:text-white">{row.reqNumber}</td>
                      <td className="px-4 py-3 font-semibold">{isEn ? row.deptEn : row.deptAr}</td>
                      <td className="px-4 py-3 font-bold text-[#0E1B3D] dark:text-white">{row.itemName}</td>
                      <td className="px-4 py-3 tabular-nums">{row.requestedQty} {row.unit}</td>
                      <td className="px-4 py-3 tabular-nums">{row.dispatchedQty} {row.unit}</td>
                      <td className="px-4 py-3 font-extrabold">
                        {row.status === 'not_available' ? (
                          <span className="text-rose-600 dark:text-rose-400">{isEn ? 'Not Available' : 'غير متوفر'}</span>
                        ) : (
                          <span className="text-amber-600">{isEn ? 'Partial Dispatch' : 'صرف جزئي'}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
