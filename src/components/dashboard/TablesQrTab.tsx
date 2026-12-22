import { useMemo, useState } from 'react';
import { Plus, ExternalLink, Layers, UserCheck, Building2, CheckCircle2, Calendar } from 'lucide-react';
import { createDefaultWorkShifts, useApp } from '../../contexts/AppContext';
import { QrCodeStyledPreview } from '../QrCodeStyledPreview';
import { Hall, QrStyleConfig, RestaurantTable } from '../../types/soufra';

interface TablesQrTabProps {
  onOpenTableMenu: (tableNumber: string, hallName: string) => void;
}

export function TablesQrTab({ onOpenTableMenu }: TablesQrTabProps) {
  const {
    lang,
    activeRestaurant,
    halls,
    tables,
    staff,
    addHall,
    assignCaptainToHallForShift,
    updateRestaurant,
    addTable,
    addTablesBatch,
    updateTableQrStyle,
    updateTableStatus,
    setActiveBranchId,
  } = useApp();
  const isEn = lang === 'en';
  const branches = activeRestaurant.branches || [];
  const activeBranch =
    branches.find((b) => b.id === activeRestaurant.activeBranchId) || branches[0];

  const [selectedTableId, setSelectedTableId] = useState<string>(tables[0]?.id || '');
  const [activeHallFilter, setActiveHallFilter] = useState<string>('all');

  // Single table add
  const [newTableNo, setNewTableNo] = useState('');
  const [newSeats, setNewSeats] = useState('4');
  const [newHallId, setNewHallId] = useState(halls[0]?.id || '');

  // Flexible batch generator
  const [showBatchForm, setShowBatchForm] = useState(false);
  const [batchPrefix, setBatchPrefix] = useState('T-');
  const [batchFrom, setBatchFrom] = useState('1');
  const [batchTo, setBatchTo] = useState('10');
  const [batchSkip, setBatchSkip] = useState('13');
  const [batchSeats, setBatchSeats] = useState('4');
  const [batchHallId, setBatchHallId] = useState(halls[0]?.id || '');

  const shiftSlots = useMemo(
    () =>
      activeBranch?.shifts && activeBranch.shifts.length > 0
        ? activeBranch.shifts
        : activeRestaurant.defaultShifts && activeRestaurant.defaultShifts.length > 0
          ? activeRestaurant.defaultShifts
          : createDefaultWorkShifts(3),
    [activeBranch?.shifts, activeRestaurant.defaultShifts],
  );

  // Daily/Shift Floor Distribution state
  const [assignmentDate, setAssignmentDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [selectedShiftSlot, setSelectedShiftSlot] = useState<string>(
    shiftSlots[0]?.nameAr || 'الوردية الصباحية',
  );

  // Add Hall form (no static captain - assigned dynamically per day/shift by Hall Manager)
  const [showHallForm, setShowHallForm] = useState(false);
  const [hallNameAr, setHallNameAr] = useState('');
  const [hallNameEn, setHallNameEn] = useState('');
  const [hallType, setHallType] = useState<Hall['hallType']>('indoor');

  const [feedback, setFeedback] = useState('');

  const selectedTable = tables.find((t) => t.id === selectedTableId) || tables[0];
  const captainStaffOptions = staff.filter(
    (s) =>
      s.isActive &&
      !s.suspendedType &&
      (s.role === 'captain' || s.role === 'hall_manager' || s.role === 'branch_manager' || s.role === 'manager'),
  );

  const getDynamicAssignmentsForHall = (hallId: string) => {
    const assignments = activeRestaurant.dailyHallAssignments || [];
    return assignments.filter(
      (a) => a.hallId === hallId && a.date === assignmentDate && a.shiftSlot === selectedShiftSlot,
    );
  };

  const getDynamicAssignmentForHall = (hallId: string) => {
    return getDynamicAssignmentsForHall(hallId)[0];
  };

  const getDynamicCaptainForHall = (hallId: string) => {
    const list = getDynamicAssignmentsForHall(hallId);
    if (list.length === 0) return '';
    return list
      .map((a) => `${a.captainName}${a.tableFrom || a.tableTo ? ` (${a.tableFrom || '1'}–${a.tableTo || '∞'})` : ''}`)
      .join(' · ');
  };

  const removeHallCaptainAssignment = (assignmentId: string) => {
    const current = activeRestaurant.dailyHallAssignments || [];
    updateRestaurant(activeRestaurant.id, {
      dailyHallAssignments: current.filter((a) => a.id !== assignmentId),
    });
  };

  const [hallRangeDrafts, setHallRangeDrafts] = useState<
    Record<string, { captainName: string; tableFrom: string; tableTo: string }>
  >({});

  const visibleTables =
    activeHallFilter === 'all' ? tables : tables.filter((t) => t.hallId === activeHallFilter);

  const showNotice = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(''), 3500);
  };

  const handleAddTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTableNo.trim()) return;
    addTable({
      hallId: newHallId || halls[0]?.id || '',
      tableNumber: newTableNo.trim(),
      seats: Number(newSeats) || 4,
    });
    showNotice(isEn ? `Added table ${newTableNo.trim()}` : `تمت إضافة طاولة ${newTableNo.trim()}`);
    setNewTableNo('');
  };

  const handleBatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const skipNumbers = batchSkip
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !Number.isNaN(n));
    const count = addTablesBatch({
      hallId: batchHallId || halls[0]?.id || '',
      prefix: batchPrefix,
      fromNum: Number(batchFrom) || 1,
      toNum: Number(batchTo) || 10,
      skipNumbers,
      seats: Number(batchSeats) || 4,
    });
    showNotice(
      isEn
        ? `Generated ${count} new tables cleanly.`
        : `تم توليد ${count} طاولة بالترقيم المرن وحذف الأرقام المستبعدة تلقائياً.`,
    );
    setShowBatchForm(false);
  };

  const handleAddHall = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hallNameAr.trim() && !hallNameEn.trim()) return;
    const created = addHall({
      nameAr: hallNameAr.trim() || hallNameEn.trim(),
      nameEn: hallNameEn.trim() || hallNameAr.trim(),
      hallType,
    });
    setNewHallId(created.id);
    setBatchHallId(created.id);
    setHallNameAr('');
    setHallNameEn('');
    setShowHallForm(false);
    showNotice(isEn ? `Hall "${created.nameEn}" created.` : `تمت إضافة صالة "${created.nameAr}".`);
  };

  const updateSelectedQr = (patch: Partial<QrStyleConfig>) => {
    if (!selectedTable) return;
    updateTableQrStyle(selectedTable.id, { ...selectedTable.qrStyle, ...patch });
  };

  const statusLabel = (s: RestaurantTable['status']) => {
    if (s === 'empty') return isEn ? 'Available' : 'متاحة';
    if (s === 'occupied') return isEn ? 'Occupied' : 'مشغولة';
    if (s === 'bill_requested') return isEn ? 'Bill Requested' : 'طلب شيك';
    return isEn ? 'Overdue' : 'متأخرة';
  };

  const targetMenuSlug = activeBranch?.menuSlug || activeRestaurant.slug;
  const qrTargetUrl = selectedTable
    ? `${window.location.origin}/m/${encodeURIComponent(targetMenuSlug)}/table/${encodeURIComponent(
        selectedTable.tableNumber,
      )}`
    : `${window.location.origin}/m/${encodeURIComponent(targetMenuSlug)}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEn ? 'Halls, Tables & Branded QR Cards Studio' : 'إدارة الصالات والطاولات واستوديو كروت QR'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Manage dining halls, assign captains, generate flexible table ranges, and print branded QR table cards.'
              : 'إدارة الصالات، تعيين كابتن الصالة، الترقيم الجماعي المرن مع استثناء أرقام، وطباعة كارت الطاولة باللوجو.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {branches.length > 1 && (
            <select
              value={activeBranch?.id || ''}
              onChange={(e) => setActiveBranchId(e.target.value)}
              aria-label={isEn ? 'Select Branch' : 'اختر الفرع'}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {isEn ? b.nameEn : b.nameAr}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setShowHallForm((v) => !v)}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Building2 className="w-3.5 h-3.5 text-amber-500" />
            <span>{isEn ? '+ New Hall' : '+ صالة جديدة'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowBatchForm((v) => !v)}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{isEn ? 'Batch Table Range' : 'توليد مجموعة طاولات'}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Add Hall Form (No Static Captain) */}
      {showHallForm && (
        <form
          onSubmit={handleAddHall}
          className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Hall Name (AR)' : 'اسم الصالة بالعربية'}
            </label>
            <input
              type="text"
              value={hallNameAr}
              onChange={(e) => setHallNameAr(e.target.value)}
              placeholder="مثال: صالة العائلات"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Hall Name (EN)' : 'اسم الصالة بالإنجليزية'}
            </label>
            <input
              type="text"
              value={hallNameEn}
              onChange={(e) => setHallNameEn(e.target.value)}
              placeholder="Family Lounge"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Hall Type' : 'نوع الصالة'}
            </label>
            <select
              value={hallType}
              onChange={(e) => setHallType(e.target.value as Hall['hallType'])}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              <option value="indoor">{isEn ? 'Indoor' : 'صالة داخلية'}</option>
              <option value="outdoor">{isEn ? 'Outdoor / Terrace' : 'أوت دور / تراس'}</option>
              <option value="vip">VIP</option>
            </select>
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            {isEn ? 'Create Hall' : 'حفظ الصالة'}
          </button>
        </form>
      )}

      {/* Flexible Batch Table Range Generator */}
      {showBatchForm && (
        <form
          onSubmit={handleBatchSubmit}
          className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 items-end"
        >
          <div className="col-span-2 sm:col-span-1">
            <label className="block text-xs text-slate-500 mb-1">{isEn ? 'Hall' : 'الصالة'}</label>
            <select
              value={batchHallId}
              onChange={(e) => setBatchHallId(e.target.value)}
              className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {halls.map((h) => (
                <option key={h.id} value={h.id}>
                  {isEn ? h.nameEn : h.nameAr}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">{isEn ? 'Prefix' : 'البادئة'}</label>
            <input
              type="text"
              value={batchPrefix}
              onChange={(e) => setBatchPrefix(e.target.value)}
              placeholder="T-"
              dir="ltr"
              className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">{isEn ? 'From #' : 'من رقم'}</label>
            <input
              type="number"
              min={1}
              value={batchFrom}
              onChange={(e) => setBatchFrom(e.target.value)}
              className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">{isEn ? 'To #' : 'إلى رقم'}</label>
            <input
              type="number"
              min={1}
              value={batchTo}
              onChange={(e) => setBatchTo(e.target.value)}
              className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Skip #s' : 'استثناء أرقام'}
            </label>
            <input
              type="text"
              value={batchSkip}
              onChange={(e) => setBatchSkip(e.target.value)}
              placeholder="13, 14"
              dir="ltr"
              className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">{isEn ? 'Seats' : 'المقاعد'}</label>
            <input
              type="number"
              min={1}
              max={24}
              value={batchSeats}
              onChange={(e) => setBatchSeats(e.target.value)}
              className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-2 text-xs font-bold rounded-lg bg-amber-500 text-slate-950 hover:opacity-90 whitespace-nowrap"
          >
            {isEn ? 'Generate All' : 'توليد الآن'}
          </button>
        </form>
      )}

      {/* Daily / Shift Captain Floor Distribution (Dynamic per shift, replaces static hall captain) */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-amber-500" />
              <span>
                {isEn
                  ? 'Daily / Shift Captain Floor Distribution'
                  : 'توزيع الكباتن اليومي على الصالات (حسب قرار مدير الصالة والوردية)'}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isEn
                ? 'Captains rotate daily by hall & shift. Assigned halls appear automatically on each captain’s terminal.'
                : 'الكباتن يتغيرون يومياً حسب توزيع مدير الصالة؛ وتظهر الصالة المعينة تلقائياً في شاشة الكابتن.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
              <Calendar className="w-3.5 h-3.5 text-amber-500" />
              <input
                type="date"
                value={assignmentDate}
                onChange={(e) => setAssignmentDate(e.target.value)}
                dir="ltr"
                className="bg-transparent text-xs font-mono focus:outline-none"
              />
            </div>
            <select
              value={selectedShiftSlot}
              onChange={(e) => setSelectedShiftSlot(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {shiftSlots.map((sl) => (
                <option key={sl.id} value={sl.nameAr}>
                  {isEn ? sl.nameEn : sl.nameAr} ({sl.startTime} - {sl.endTime})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {halls.map((h) => {
            const activeList = getDynamicAssignmentsForHall(h.id);
            const draft = hallRangeDrafts[h.id] || {
              captainName: '',
              tableFrom: '',
              tableTo: '',
            };
            const handleAddAssign = () => {
              if (!draft.captainName) return;
              const matched = captainStaffOptions.find((c) => c.name === draft.captainName);
              assignCaptainToHallForShift({
                hallId: h.id,
                shiftSlot: selectedShiftSlot,
                captainId: matched?.id || '',
                captainName: draft.captainName,
                date: assignmentDate,
                tableFrom: draft.tableFrom.trim() || undefined,
                tableTo: draft.tableTo.trim() || undefined,
              });
              showNotice(
                isEn
                  ? `Assigned ${draft.captainName} to ${h.nameEn}${draft.tableFrom || draft.tableTo ? ` (${draft.tableFrom || '1'}–${draft.tableTo || '∞'})` : ''}`
                  : `تم توزيع ${draft.captainName} على ${h.nameAr}${draft.tableFrom || draft.tableTo ? ` (من ${draft.tableFrom || '1'} إلى ${draft.tableTo || 'النهاية'})` : ''}`,
              );
              setHallRangeDrafts((prev) => ({
                ...prev,
                [h.id]: { captainName: '', tableFrom: '', tableTo: '' },
              }));
            };
            return (
              <div
                key={h.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-[#254185] bg-slate-50/70 dark:bg-[#081536]/60 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-[#F5EDE0] truncate">
                      {isEn ? h.nameEn : h.nameAr}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-[#C9BDA8]">
                      {h.hallType.toUpperCase()} · {tables.filter((t) => t.hallId === h.id).length}{' '}
                      {isEn ? 'tables' : 'طاولات'}
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-[#EA6A10] dark:text-[#F97316] shrink-0">
                    {activeList.length} {isEn ? 'captains' : 'كباتن'}
                  </span>
                </div>

                {/* Existing Multiple Captain Assignments */}
                {activeList.length > 0 && (
                  <div className="space-y-1.5">
                    {activeList.map((asgn) => (
                      <div
                        key={asgn.id}
                        className="px-2.5 py-1.5 rounded-lg border border-[#DDD0B8] dark:border-[#254185] bg-white dark:bg-[#0F2354] flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-[#0B1E4B] dark:text-[#F5EDE0] truncate">
                            {asgn.captainName}
                          </span>
                          <span className="text-[#626B80] dark:text-[#C9BDA8] ms-1.5 font-mono">
                            {asgn.tableFrom || asgn.tableTo
                              ? `(${asgn.tableFrom || '1'}–${asgn.tableTo || '∞'})`
                              : isEn
                                ? '(All)'
                                : '(كل الصالة)'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeHallCaptainAssignment(asgn.id)}
                          className="text-rose-500 hover:text-rose-600 font-bold text-[10px] shrink-0"
                        >
                          {isEn ? 'Remove' : 'حذف'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add New Captain + Table Range */}
                <div className="pt-1 border-t border-slate-200 dark:border-[#254185] space-y-1.5">
                  <select
                    value={draft.captainName}
                    onChange={(e) =>
                      setHallRangeDrafts((prev) => ({
                        ...prev,
                        [h.id]: { ...draft, captainName: e.target.value },
                      }))
                    }
                    className="w-full px-2 py-1.5 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] text-slate-800 dark:text-[#F5EDE0]"
                  >
                    <option value="">{isEn ? '+ Add Captain to Hall...' : '+ إضافة كابتن بنطاق طاولات...'}</option>
                    {captainStaffOptions.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1.5 text-[11px]">
                    <input
                      type="text"
                      value={draft.tableFrom}
                      onChange={(e) =>
                        setHallRangeDrafts((prev) => ({
                          ...prev,
                          [h.id]: { ...draft, tableFrom: e.target.value },
                        }))
                      }
                      placeholder={isEn ? 'From' : 'من'}
                      className="w-full px-2 py-1 rounded border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] text-slate-800 dark:text-[#F5EDE0] font-mono"
                    />
                    <span className="text-slate-400">—</span>
                    <input
                      type="text"
                      value={draft.tableTo}
                      onChange={(e) =>
                        setHallRangeDrafts((prev) => ({
                          ...prev,
                          [h.id]: { ...draft, tableTo: e.target.value },
                        }))
                      }
                      placeholder={isEn ? 'To' : 'إلى'}
                      className="w-full px-2 py-1 rounded border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] text-slate-800 dark:text-[#F5EDE0] font-mono"
                    />
                    <button
                      type="button"
                      disabled={!draft.captainName}
                      onClick={handleAddAssign}
                      className="px-2.5 py-1 rounded bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] font-bold disabled:opacity-40 shrink-0"
                    >
                      {isEn ? 'Add' : 'توزيع'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Single Table Add + Hall Filter Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveHallFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
              activeHallFilter === 'all'
                ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-slate-950'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {isEn ? 'All Halls' : 'كل الصالات'} ({tables.length})
          </button>
          {halls.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => setActiveHallFilter(h.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                activeHallFilter === h.id
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-slate-950'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {isEn ? h.nameEn : h.nameAr}
            </button>
          ))}
        </div>

        <form onSubmit={handleAddTable} className="flex flex-wrap items-center gap-2">
          <select
            value={newHallId}
            onChange={(e) => setNewHallId(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          >
            {halls.map((h) => (
              <option key={h.id} value={h.id}>
                {isEn ? h.nameEn : h.nameAr}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newTableNo}
            onChange={(e) => setNewTableNo(e.target.value)}
            placeholder={isEn ? 'Table # (T-09)' : 'رقم الطاولة (T-09)'}
            className="w-32 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          />
          <input
            type="number"
            value={newSeats}
            onChange={(e) => setNewSeats(e.target.value)}
            min={1}
            max={20}
            className="w-16 px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
          />
          <button
            type="submit"
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isEn ? 'Add Table' : 'طاولة فردية'}</span>
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Tables Floor Grid */}
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 content-start">
          {visibleTables.map((tbl) => {
            const isSelected = selectedTable?.id === tbl.id;
            const shiftCaptain = getDynamicCaptainForHall(tbl.hallId);
            return (
              <div
                key={tbl.id}
                onClick={() => setSelectedTableId(tbl.id)}
                className={`cursor-pointer p-4 rounded-xl border transition-colors bg-white dark:bg-slate-900 ${
                  isSelected
                    ? 'border-amber-500 ring-1 ring-amber-500/40'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {isEn ? tbl.hallNameEn : tbl.hallNameAr} · {tbl.seats}{' '}
                      {isEn ? 'Seats' : 'مقاعد'}
                      {shiftCaptain ? ` · ${shiftCaptain}` : ''}
                    </div>
                    <div className="mt-1 text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                      {tbl.tableNumber}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      tbl.status === 'empty'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : tbl.status === 'occupied'
                          ? 'text-blue-600 dark:text-blue-400'
                          : tbl.status === 'bill_requested'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {statusLabel(tbl.status)}
                  </span>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <select
                    value={tbl.status}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      updateTableStatus(tbl.id, e.target.value as RestaurantTable['status'])
                    }
                    className="px-2 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                  >
                    <option value="empty">{isEn ? 'Available' : 'متاحة'}</option>
                    <option value="occupied">{isEn ? 'Occupied' : 'مشغولة'}</option>
                    <option value="bill_requested">{isEn ? 'Bill Requested' : 'طلب شيك'}</option>
                    <option value="overdue">{isEn ? 'Overdue' : 'متأخرة'}</option>
                  </select>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenTableMenu(
                        tbl.tableNumber,
                        isEn ? tbl.hallNameEn : tbl.hallNameAr,
                      );
                    }}
                    className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1"
                  >
                    <span>{isEn ? 'Test Scan' : 'معاينة المنيو'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Branded QR Card Studio Panel */}
        {selectedTable && (
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5 h-fit">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {isEn
                  ? `Branded Card — Table ${selectedTable.tableNumber}`
                  : `كارت الطاولة المطبوع — ${selectedTable.tableNumber}`}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 break-all font-mono mt-1">
                {qrTargetUrl}
              </p>
            </div>

            <QrCodeStyledPreview
              url={qrTargetUrl}
              styleConfig={selectedTable.qrStyle}
              logoUrl={activeRestaurant.logoUrl}
              downloadName={`${activeRestaurant.slug}-${selectedTable.tableNumber}`}
              isEn={isEn}
              restaurantName={isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr}
              tableNumber={selectedTable.tableNumber}
              hallName={isEn ? selectedTable.hallNameEn : selectedTable.hallNameAr}
              showCardFrame
            />

            <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">
                  {isEn ? 'Dot Geometry' : 'شكل النقاط'}
                </label>
                <select
                  value={selectedTable.qrStyle.dotStyle}
                  onChange={(e) =>
                    updateSelectedQr({
                      dotStyle: e.target.value as QrStyleConfig['dotStyle'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  <option value="rounded">Rounded</option>
                  <option value="dots">Circular Dots</option>
                  <option value="classy-rounded">Classy Rounded</option>
                  <option value="square">Classic Square</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'QR Color' : 'لون الكود'}
                  </label>
                  <input
                    type="color"
                    value={selectedTable.qrStyle.fgColor}
                    onChange={(e) => updateSelectedQr({ fgColor: e.target.value })}
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Background' : 'لون الخلفية'}
                  </label>
                  <input
                    type="color"
                    value={selectedTable.qrStyle.bgColor}
                    onChange={(e) => updateSelectedQr({ bgColor: e.target.value })}
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between pt-2 cursor-pointer">
                <span className="text-slate-700 dark:text-slate-300">
                  {isEn ? 'Embed Restaurant Logo in QR' : 'دمج لوجو المنشأة داخل الكود'}
                </span>
                <input
                  type="checkbox"
                  checked={selectedTable.qrStyle.includeLogo}
                  onChange={(e) => updateSelectedQr({ includeLogo: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-amber-500"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
