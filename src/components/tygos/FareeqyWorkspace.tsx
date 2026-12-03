import { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, Clock, FileDown, Plus, Printer, Users2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import { exportStructuredPdfReport, printStructuredA4Report } from '../../lib/pdfReportExporter';
import type { TygosHrProfile } from '../../types/tygos';

export function FareeqyWorkspace() {
  const { lang, activeRestaurant, staff } = useApp();
  const {
    hrProfiles,
    payrollRuns,
    financialSummary,
    addHrProfile,
    updateHrAdvance,
    runMonthlyPayroll,
  } = useTygos();

  const isEn = lang === 'en';
  const currency = activeRestaurant.currency || (isEn ? 'EGP' : 'ج.م');

  const [laborFilter, setLaborFilter] = useState<'all' | 'direct' | 'indirect'>('all');
  const [payrollMonth, setPayrollMonth] = useState('2026-12');
  const [payrollToast, setPayrollToast] = useState('');

  // Add HR Employee form
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState<TygosHrProfile['department']>('kitchen');
  const [laborClass, setLaborClass] = useState<'direct' | 'indirect'>('direct');
  const [baseSalary, setBaseSalary] = useState(8500);
  const [allowances, setAllowances] = useState(750);

  const filteredProfiles = useMemo(
    () =>
      laborFilter === 'all'
        ? hrProfiles
        : hrProfiles.filter((p) => p.laborClass === laborFilter),
    [hrProfiles, laborFilter],
  );

  const handleAddHr = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    addHrProfile({
      fullName: fullName.trim(),
      role: laborClass === 'direct' ? 'captain' : 'accountant',
      department,
      laborClass,
      baseMonthlySalary: Number(baseSalary) || 0,
      hourlyRate: Math.round((Number(baseSalary) || 6000) / 180),
      scheduledHoursMonth: 208,
      actualHoursMonth: 206,
      advancesAmount: 0,
      serviceChargeShare: laborClass === 'direct' ? 950 : 0,
      allowances: Number(allowances) || 0,
      attendanceRate: 98,
      status: 'active',
    });
    setFullName('');
  };

  const handleRunPayroll = () => {
    const run = runMonthlyPayroll(payrollMonth);
    setPayrollToast(
      isEn
        ? `Payroll ${run.monthLabel} approved & posted (${run.totalNetPaid.toLocaleString()} ${currency})`
        : `تم اعتماد وصرف رواتب ${run.monthLabel} (${run.totalNetPaid.toLocaleString()} ${currency}) وترحيل القيد لحساباتي`,
    );
  };

  return (
    <div className="space-y-6 overflow-x-clip">
      <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-extrabold text-[#6366F1]">
              {isEn ? 'Fareeqy · Unit 05 Workforce & Payroll' : 'فريقي · شؤون الموظفين والرواتب والسلف'}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0E1B3D] dark:text-white mt-1">
              {isEn ? 'Direct vs Indirect Labor, Advances & Payroll Posting' : 'توزيع فريقك والعمالة المباشرة وصرف الرواتب'}
            </h2>
            <div className="flex flex-wrap items-center gap-2 mt-3 no-print">
              <button
                type="button"
                onClick={() =>
                  exportStructuredPdfReport({
                    title: isEn ? `Fareeqy Payroll & Staff Report (${payrollMonth})` : `تقرير فريقي للرواتب والعمالة (${payrollMonth})`,
                    subtitle: `${hrProfiles.length} ${isEn ? 'Employees' : 'موظف'}`,
                    establishmentName: isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr,
                    lang,
                    metrics: [
                      { label: isEn ? 'Direct Labor' : 'عمالة مباشرة', value: `${Math.round(financialSummary.directLabor)} ${currency}` },
                      { label: isEn ? 'Indirect Labor' : 'عمالة إدارية', value: `${Math.round(financialSummary.indirectLabor)} ${currency}` },
                      { label: isEn ? 'Labor %' : 'نسبة العمالة', value: `${financialSummary.laborCostPct}%` },
                    ],
                    columns: [isEn ? 'Name' : 'الاسم', isEn ? 'Dept' : 'القسم', isEn ? 'Base' : 'الأساسي', isEn ? 'Advances' : 'السلف'],
                    rows: hrProfiles.map((p) => [p.fullName, p.department, `${p.baseMonthlySalary} ${currency}`, `${p.advancesAmount} ${currency}`]),
                    filenamePrefix: 'tygos-fareeqy-a4',
                  })
                }
                className="px-3.5 py-2 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 hover:opacity-90"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>{isEn ? 'Export PDF' : 'تصدير PDF'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  printStructuredA4Report({
                    title: isEn ? `Fareeqy Payroll & Staff Report (${payrollMonth})` : `تقرير فريقي للرواتب والعمالة (${payrollMonth})`,
                    subtitle: `${hrProfiles.length} ${isEn ? 'Employees' : 'موظف'}`,
                    establishmentName: isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr,
                    lang,
                    metrics: [
                      { label: isEn ? 'Direct Labor' : 'عمالة مباشرة', value: `${Math.round(financialSummary.directLabor)} ${currency}` },
                      { label: isEn ? 'Indirect Labor' : 'عمالة إدارية', value: `${Math.round(financialSummary.indirectLabor)} ${currency}` },
                      { label: isEn ? 'Labor %' : 'نسبة العمالة', value: `${financialSummary.laborCostPct}%` },
                    ],
                    columns: [isEn ? 'Name' : 'الاسم', isEn ? 'Dept' : 'القسم', isEn ? 'Base' : 'الأساسي', isEn ? 'Advances' : 'السلف'],
                    rows: hrProfiles.map((p) => [p.fullName, p.department, `${p.baseMonthlySalary} ${currency}`, `${p.advancesAmount} ${currency}`]),
                  })
                }
                className="px-3.5 py-2 rounded-xl border border-[#D8CBB4] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-extrabold inline-flex items-center gap-1.5 hover:border-[#E8833A]"
              >
                <Printer className="w-3.5 h-3.5 text-[#E8833A]" />
                <span>{isEn ? 'Print A4' : 'طباعة A4'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500">{isEn ? 'Direct Labor' : 'عمالة مباشرة (مطبخ/صالة)'}</div>
              <div className="text-sm sm:text-base font-extrabold text-[#0E1B3D] dark:text-white tabular-nums">
                {Math.round(financialSummary.directLabor).toLocaleString()} {currency}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500">{isEn ? 'Indirect Labor' : 'عمالة إدارية غير مباشرة'}</div>
              <div className="text-sm sm:text-base font-extrabold text-[#6366F1] tabular-nums">
                {Math.round(financialSummary.indirectLabor).toLocaleString()} {currency}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500">{isEn ? 'Labor % of Sales' : 'نسبة العمالة للمبيعات'}</div>
              <div className="text-sm sm:text-base font-extrabold text-[#0E1B3D] dark:text-[#FDBA74] tabular-nums">
                {financialSummary.laborCostPct}%
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500">{isEn ? 'Synced RBAC Accounts' : 'حسابات بوابة الدخول'}</div>
              <div className="text-sm sm:text-base font-extrabold text-emerald-600 tabular-nums">
                {staff.length} / {hrProfiles.length}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Payroll Runner */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {(['all', 'direct', 'indirect'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setLaborFilter(f)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                    laborFilter === f
                      ? 'bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950'
                      : 'bg-[#FAF6EE] dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {f === 'all'
                    ? isEn ? 'All Staff' : 'كل الكادر'
                    : f === 'direct'
                      ? isEn ? 'Direct (Kitchen/Floor)' : 'عمالة مباشرة'
                      : isEn ? 'Indirect (Admin/Finance)' : 'عمالة غير مباشرة'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="month"
                value={payrollMonth}
                onChange={(e) => setPayrollMonth(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
              />
              <button
                type="button"
                onClick={handleRunPayroll}
                className="px-3.5 py-2 rounded-xl bg-[#6366F1] text-white text-xs font-extrabold hover:opacity-90 inline-flex items-center gap-1.5"
              >
                <Banknote className="w-4 h-4" />
                <span>{isEn ? 'Approve & Post Payroll' : 'صرف وترحيل الرواتب لحساباتي'}</span>
              </button>
            </div>
          </div>

          {payrollToast && (
            <div className="mx-5 mt-3 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{payrollToast}</span>
            </div>
          )}

          <div className="overflow-x-auto mt-2">
            <table className="w-full text-xs text-start">
              <thead className="bg-[#FAF6EE] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-extrabold">
                <tr>
                  <th className="px-4 py-3 text-start">{isEn ? 'Employee' : 'الموظف'}</th>
                  <th className="px-4 py-3 text-start">{isEn ? 'Class' : 'التصنيف'}</th>
                  <th className="px-4 py-3 text-start">{isEn ? 'Hours / Att.' : 'الساعات والحضور'}</th>
                  <th className="px-4 py-3 text-start">{isEn ? 'Gross Pay' : 'الراتب + البدلات'}</th>
                  <th className="px-4 py-3 text-start">{isEn ? 'Advances' : 'السلف'}</th>
                  <th className="px-4 py-3 text-start">{isEn ? 'Net Payable' : 'الصافي'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredProfiles.map((hr) => {
                  const gross = hr.baseMonthlySalary + hr.allowances + hr.serviceChargeShare;
                  const net = Math.max(0, gross - hr.advancesAmount);
                  return (
                    <tr key={hr.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <div className="font-extrabold text-[#0E1B3D] dark:text-white">{hr.fullName}</div>
                        <div className="text-[11px] text-slate-500">
                          {hr.department} · {hr.role}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-bold">
                        <span className={hr.laborClass === 'direct' ? 'text-[#E8833A]' : 'text-[#6366F1]'}>
                          {hr.laborClass === 'direct' ? (isEn ? 'Direct' : 'مباشرة') : (isEn ? 'Indirect' : 'إدارية')}
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        <div className="inline-flex items-center gap-1 font-bold text-slate-700 dark:text-slate-200">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {hr.actualHoursMonth}h · {hr.attendanceRate}%
                        </div>
                      </td>
                      <td className="px-4 py-3 tabular-nums font-bold text-[#0E1B3D] dark:text-white">
                        {gross.toLocaleString()} {currency}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-rose-600">{hr.advancesAmount.toLocaleString()}</span>
                          <button
                            type="button"
                            onClick={() => updateHrAdvance(hr.id, 500)}
                            className="px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] font-extrabold hover:bg-slate-100 dark:hover:bg-slate-700"
                          >
                            +500
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 tabular-nums font-extrabold text-emerald-600 dark:text-emerald-400">
                        {net.toLocaleString()} {currency}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Add HR Profile + Runs */}
        <div className="xl:col-span-4 space-y-4">
          <form
            onSubmit={handleAddHr}
            className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              <Users2 className="w-4 h-4 text-[#6366F1]" />
              <span>{isEn ? 'Add HR Employee Profile' : 'إضافة ملف موظف للرواتب'}</span>
            </div>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={isEn ? 'Employee Full Name' : 'الاسم بالكامل'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value as TygosHrProfile['department'])}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
              >
                <option value="kitchen">{isEn ? 'Kitchen' : 'المطبخ'}</option>
                <option value="floor">{isEn ? 'Dining Floor' : 'الصالة'}</option>
                <option value="bar">{isEn ? 'Barista & Bar' : 'البار والقهوة'}</option>
                <option value="delivery">{isEn ? 'Delivery' : 'التوصيل'}</option>
                <option value="management">{isEn ? 'Management' : 'الإدارة'}</option>
                <option value="finance">{isEn ? 'Finance' : 'المالية'}</option>
              </select>
              <select
                value={laborClass}
                onChange={(e) => setLaborClass(e.target.value as 'direct' | 'indirect')}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
              >
                <option value="direct">{isEn ? 'Direct Labor' : 'عمالة مباشرة'}</option>
                <option value="indirect">{isEn ? 'Indirect Admin' : 'إدارية غير مباشرة'}</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-500">
                  {isEn ? 'Base Salary' : 'الراتب الأساسي'}
                </label>
                <input
                  type="number"
                  value={baseSalary}
                  onChange={(e) => setBaseSalary(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500">
                  {isEn ? 'Allowances' : 'البدلات والحوافز'}
                </label>
                <input
                  type="number"
                  value={allowances}
                  onChange={(e) => setAllowances(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold hover:opacity-90 inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{isEn ? 'Save Profile' : 'حفظ الموظف'}</span>
            </button>
          </form>

          {payrollRuns.length > 0 && (
            <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
              <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Posted Payroll Runs' : 'مسيرات الرواتب المرحلة محاسبياً'}
              </div>
              {payrollRuns.map((run) => (
                <div
                  key={run.id}
                  className="px-3 py-2 rounded-xl bg-[#FAF6EE] dark:bg-slate-800 flex items-center justify-between text-xs"
                >
                  <span className="font-extrabold text-[#0E1B3D] dark:text-white">{run.monthLabel}</span>
                  <span className="tabular-nums font-extrabold text-emerald-600">
                    {run.totalNetPaid.toLocaleString()} {currency}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
