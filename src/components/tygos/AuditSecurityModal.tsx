import React, { useMemo, useState } from 'react';
import { FileText, Filter, Printer, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';

interface AuditSecurityModalProps {
  open: boolean;
  onClose: () => void;
}

interface AuditRow {
  id: string;
  at: string;
  actor: string;
  action: 'ORDER_AUDIT' | 'WASTE_LOG' | 'AUTO_JOURNAL' | 'HR_PAYROLL';
  section: string;
  note: string;
  status: 'SUCCESS' | 'REVIEW';
}

export const AuditSecurityModal: React.FC<AuditSecurityModalProps> = ({ open, onClose }) => {
  const { lang, activeRestaurant, orders } = useApp();
  const { wasteLogs, journals, hrProfiles } = useTygos();
  const isEn = lang === 'en';
  const currency = activeRestaurant.currency || (isEn ? 'EGP' : 'ج.م');

  const [activeTab, setActiveTab] = useState<'audit' | 'hr_review' | 'printable'>('audit');
  const [filterType, setFilterType] = useState<string>('ALL');

  const auditRows = useMemo<AuditRow[]>(() => {
    const rows: AuditRow[] = [];

    for (const o of orders) {
      if (o.auditLogs && o.auditLogs.length > 0) {
        for (const a of o.auditLogs) {
          rows.push({
            id: `${o.id}_${a.at}`,
            at: a.at.slice(0, 16).replace('T', ' '),
            actor: a.actor,
            action: 'ORDER_AUDIT',
            section: `#${o.orderNumber}`,
            note: a.reason,
            status: 'REVIEW',
          });
        }
      }
    }

    for (const w of wasteLogs) {
      rows.push({
        id: w.id,
        at: w.createdAt.slice(0, 16).replace('T', ' '),
        actor: w.recordedBy,
        action: 'WASTE_LOG',
        section: w.itemName,
        note: `${w.quantity} ${w.unit} (${w.estimatedValue} ${currency}) — ${w.notes}`,
        status: 'REVIEW',
      });
    }

    for (const je of journals) {
      rows.push({
        id: je.id,
        at: je.createdAt.slice(0, 16).replace('T', ' '),
        actor: je.sourceModule.toUpperCase(),
        action: 'AUTO_JOURNAL',
        section: je.entryNumber,
        note: isEn ? je.descriptionEn : je.descriptionAr,
        status: 'SUCCESS',
      });
    }

    return rows.sort((a, b) => b.at.localeCompare(a.at));
  }, [currency, isEn, journals, orders, wasteLogs]);

  const filtered = useMemo(
    () => auditRows.filter((r) => filterType === 'ALL' || r.action === filterType),
    [auditRows, filterType],
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#071A3D]/65 backdrop-blur-xs no-print"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] rounded-2xl border border-[#E4D8C5] dark:border-slate-700 bg-[#FFFDF8] dark:bg-[#0F172A] shadow-2xl flex flex-col overflow-hidden text-[#0E2356] dark:text-slate-100"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-[#0B1120] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold">
                {isEn ? 'Management Audit & Compliance Center' : 'سجل الرقابة وتقارير الإدارة والأمان'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Live order adjustments, kitchen waste entries, auto-journals, and fair HR reviews.'
                  : 'تتبع تعديلات الفواتير، سجلات الهالك، قيود اليومية الآلية، ومراجعة الأداء العادلة.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex p-1 rounded-xl border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-slate-900">
              {(
                [
                  { id: 'audit', ar: 'سجل العمليات', en: 'Activity Log' },
                  { id: 'hr_review', ar: 'مراجعة الفريق', en: 'Staff Review' },
                  { id: 'printable', ar: 'التقرير الرسمي', en: 'Printable Report' },
                ] as const
              ).map((tb) => (
                <button
                  key={tb.id}
                  type="button"
                  onClick={() => setActiveTab(tb.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    activeTab === tb.id
                      ? 'bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {isEn ? tb.en : tb.ar}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-[#0E2356] dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 p-5 overflow-y-auto text-xs space-y-4">
          {activeTab === 'audit' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-500 tabular-nums">
                  {isEn ? `Total Logged Events: ${filtered.length}` : `إجمالي العمليات المسجلة: ${filtered.length}`}
                </span>
                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-[#F97316]" />
                  <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-[#E4D8C5] dark:border-slate-700 bg-[#FAF6EE] dark:bg-slate-900 text-xs font-bold"
                  >
                    <option value="ALL">{isEn ? 'All Events' : 'كل العمليات'}</option>
                    <option value="AUTO_JOURNAL">{isEn ? 'Accounting Journals' : 'قيود حسابية آلية'}</option>
                    <option value="WASTE_LOG">{isEn ? 'Kitchen Waste Logs' : 'تسجيل هالك'}</option>
                    <option value="ORDER_AUDIT">{isEn ? 'Order Modifications' : 'تعديل / إعادة فتح فاتورة'}</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#E4D8C5] dark:border-slate-800">
                <table className="w-full text-start text-xs">
                  <thead className="bg-[#FAF6EE] dark:bg-[#0B1120] border-b border-[#E4D8C5] dark:border-slate-800 font-bold">
                    <tr>
                      <th className="py-2.5 px-3 text-start">{isEn ? 'Time' : 'التوقيت'}</th>
                      <th className="py-2.5 px-3 text-start">{isEn ? 'Actor' : 'المسؤول'}</th>
                      <th className="py-2.5 px-3 text-start">{isEn ? 'Event Type' : 'النوع'}</th>
                      <th className="py-2.5 px-3 text-start">{isEn ? 'Reference' : 'المرجع'}</th>
                      <th className="py-2.5 px-3 text-start">{isEn ? 'Details' : 'التفاصيل'}</th>
                      <th className="py-2.5 px-3 text-center">{isEn ? 'Status' : 'الحالة'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4D8C5] dark:divide-slate-800">
                    {filtered.map((ev) => (
                      <tr key={ev.id} className="hover:bg-[#FAF6EE]/60 dark:hover:bg-slate-900/50">
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 tabular-nums" dir="ltr">
                          {ev.at}
                        </td>
                        <td className="py-2.5 px-3 font-bold">{ev.actor}</td>
                        <td className="py-2.5 px-3 font-mono text-[10px] font-bold text-[#F97316]">
                          {ev.action}
                        </td>
                        <td className="py-2.5 px-3 font-semibold">{ev.section}</td>
                        <td className="py-2.5 px-3 max-w-xs truncate">{ev.note}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              ev.status === 'SUCCESS'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {ev.status === 'SUCCESS' ? (isEn ? 'Verified' : 'معتمد') : isEn ? 'Audited' : 'تحت المراجعة'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'hr_review' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-[#F97316]/40 bg-[#F97316]/10">
                <div className="font-bold text-[#F97316] mb-1">
                  {isEn ? 'Fair Management Review Policy' : 'سياسة المراجعة العادلة لشؤون الفريق'}
                </div>
                <p className="text-[11px] leading-relaxed">
                  {isEn
                    ? 'Attendance, prep pace, and waste flags are reviewed alongside coaching support — never auto-penalized.'
                    : 'يتم عرض مؤشرات الحضور والهالك والتنبيهات لمسؤول الموارد البشرية للتوجيه والتطوير العادل بدون خصم تلقائي.'}
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {hrProfiles.map((hr) => (
                  <div
                    key={hr.id}
                    className="p-4 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE]/60 dark:bg-slate-900 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-sm">{hr.fullName}</span>
                      <span className="text-[11px] font-mono font-bold text-emerald-600 tabular-nums">
                        {hr.attendanceRate}% {isEn ? 'Attendance' : 'انضباط'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {hr.department} · {hr.laborClass === 'direct' ? (isEn ? 'Direct Ops' : 'تشغيل مباشر') : isEn ? 'Admin' : 'إداري'} ·{' '}
                      {hr.actualHoursMonth}/{hr.scheduledHoursMonth}h
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'printable' && (
            <div className="p-6 rounded-xl border border-[#E4D8C5] bg-white text-[#0E2356] space-y-5">
              <div className="flex items-center justify-between pb-4 border-b border-[#E4D8C5]">
                <div>
                  <h2 className="text-xl font-black">TYGOS Compliance Summary</h2>
                  <p className="text-xs text-slate-500">
                    {isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr} ({activeRestaurant.facilityCode || '—'})
                  </p>
                </div>
                <div className="text-end font-mono text-xs text-slate-500">
                  {new Date().toISOString().slice(0, 10)}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#FAF6EE] border border-[#E4D8C5] flex items-center gap-2 text-xs font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {isEn
                    ? `${filtered.length} logged audit events, double-entry postings, and HR compliance checks verified.`
                    : `تم توثيق ${filtered.length} عملية رقابية وقيد محاسبي وتدقيق ورديات بالكامل.`}
                </span>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-[#F97316] text-white font-bold inline-flex items-center gap-2 hover:opacity-90"
                >
                  <Printer className="w-4 h-4" />
                  <span>{isEn ? 'Print Report / Save PDF' : 'طباعة / حفظ التقرير'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
