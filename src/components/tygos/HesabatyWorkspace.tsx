import { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  BookOpenCheck,
  Building2,
  Coins,
  FileDown,
  FileSpreadsheet,
  Landmark,
  Plus,
  Printer,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import { exportStructuredPdfReport, printStructuredA4Report } from '../../lib/pdfReportExporter';
import { allocateUtilityCostsToDepartments } from '../../services/tygosEngines';
import type { TreasuryTierKind, TygosReasonCode } from '../../types/tygos';

type HesabatySubTab = 'journals' | 'coa' | 'treasuries' | 'cost_centers' | 'statements' | 'governance';

export function HesabatyWorkspace() {
  const { lang, activeRestaurant, activeStaffUser } = useApp();
  const {
    accounts,
    treasuries,
    journals,
    financialSummary,
    postManualJournal,
    treasuryTransfers,
    reasonCodes,
    auditLogs,
    transferTreasuryTier,
    addReasonCode,
  } = useTygos();

  const isEn = lang === 'en';
  const currency = activeRestaurant.currency || (isEn ? 'EGP' : 'ج.م');

  const [subTab, setSubTab] = useState<HesabatySubTab>('journals');

  // Manual journal form
  const [debitCode, setDebitCode] = useState(accounts[5]?.code || '6030');
  const [creditCode, setCreditCode] = useState(accounts[0]?.code || '1010');
  const [jeAmount, setJeAmount] = useState(1250);
  const [jeDesc, setJeDesc] = useState('');
  const [jeCostCenter, setJeCostCenter] = useState('المطبخ الساخن والجريل');

  // Utility cost allocator amount
  const [monthlyUtilitiesTotal, setMonthlyUtilitiesTotal] = useState(14500);

  // 3-Tier Treasury Transfer state
  const [trFromTier, setTrFromTier] = useState<TreasuryTierKind>('cashier_drawer');
  const [trToTier, setTrToTier] = useState<TreasuryTierKind>('branch_subsafe');
  const [trAmount, setTrAmount] = useState(2500);
  const [trNote, setTrNote] = useState('');

  // Reason Code form
  const [rcCode, setRcCode] = useState('');
  const [rcCategory, setRcCategory] = useState<TygosReasonCode['category']>('waste');
  const [rcLabelAr, setRcLabelAr] = useState('');
  const [rcLabelEn, setRcLabelEn] = useState('');

  const allocatedDepartments = useMemo(
    () => allocateUtilityCostsToDepartments(monthlyUtilitiesTotal),
    [monthlyUtilitiesTotal],
  );

  const trialBalance = useMemo(() => {
    return accounts.map((acc) => {
      const normalDebit = acc.type === 'asset' || acc.type === 'cogs' || acc.type === 'expense';
      const debit = normalDebit
        ? Math.max(0, acc.balance)
        : Math.max(0, -acc.balance);
      const credit = !normalDebit
        ? Math.max(0, acc.balance)
        : Math.max(0, -acc.balance);
      return { ...acc, debit, credit };
    });
  }, [accounts]);

  const totalTrialDebit = trialBalance.reduce((s, r) => s + r.debit, 0);
  const totalTrialCredit = trialBalance.reduce((s, r) => s + r.credit, 0);

  const handleManualPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!debitCode || !creditCode || debitCode === creditCode || jeAmount <= 0) return;
    postManualJournal({
      debitAccountCode: debitCode,
      creditAccountCode: creditCode,
      amount: Number(jeAmount),
      descriptionAr: jeDesc.trim() || (isEn ? 'Manual operating entry' : 'قيد تشغيل ومصروفات يدوي'),
      descriptionEn: jeDesc.trim() || 'Manual operating entry',
      costCenter: jeCostCenter,
    });
    setJeDesc('');
  };

  const subTabs: Array<{ id: HesabatySubTab; ar: string; en: string; icon: typeof BookOpenCheck }> = [
    { id: 'journals', ar: 'دفتر القيود الآلية واليدوية', en: 'Double-Entry Journals', icon: BookOpenCheck },
    { id: 'coa', ar: 'شجرة الحسابات', en: 'Chart of Accounts', icon: FileSpreadsheet },
    { id: 'treasuries', ar: 'الخزائن والبنوك', en: 'Treasuries & Safes', icon: Landmark },
    { id: 'cost_centers', ar: 'مراكز التكلفة والمرافق', en: 'Cost Centers & Utilities', icon: Building2 },
    { id: 'statements', ar: 'الضرائب وميزان المراجعة وقائمة الدخل', en: 'VAT, Trial Balance & P&L', icon: Receipt },
    { id: 'governance', ar: 'الحوكمة والأسباب وسجل التدقيق', en: 'Reason Codes & Audit Trail', icon: ShieldCheck },
  ];

  return (
    <div className="space-y-6 overflow-x-clip">
      {/* Header Financial KPIs */}
      <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-extrabold text-[#10B981]">
              {isEn ? 'Hesabaty · Unit 04 Automated Hospitality Ledger' : 'حساباتي · الخزينة والقيود والضرايب'}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0E1B3D] dark:text-white mt-1">
              {isEn ? 'Chart of Accounts, Auto Journals & Net VAT Engine' : 'حسابات المطعم، الخزائن، وإقرار الضريبة'}
            </h2>
            <div className="flex flex-wrap items-center gap-2 mt-3 no-print">
              <button
                type="button"
                onClick={() =>
                  exportStructuredPdfReport({
                    title: isEn ? 'Hesabaty Financial & Trial Balance Report' : 'تقرير حساباتي وميزان المراجعة والضرايب',
                    subtitle: isEn ? 'Chart of Accounts & Net VAT' : 'دفتر القيود والضريبة المستحقة',
                    establishmentName: isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr,
                    lang,
                    metrics: [
                      { label: isEn ? 'Net Sales' : 'صافي الإيراد', value: `${Math.round(financialSummary.revenue)} ${currency}` },
                      { label: isEn ? 'Output VAT' : 'ضريبة المخرجات', value: `${Math.round(financialSummary.outputVat)} ${currency}` },
                      { label: isEn ? 'Input VAT' : 'ضريبة المدخلات', value: `${Math.round(financialSummary.inputVat)} ${currency}` },
                      { label: isEn ? 'Net VAT Due' : 'صافي الضريبة', value: `${Math.round(financialSummary.netVat)} ${currency}` },
                    ],
                    columns: [isEn ? 'Code' : 'الكود', isEn ? 'Account' : 'الحساب', isEn ? 'Debit' : 'مدين', isEn ? 'Credit' : 'دائن'],
                    rows: trialBalance.map((r) => [r.code, isEn ? r.nameEn : r.nameAr, r.debit.toLocaleString(), r.credit.toLocaleString()]),
                    filenamePrefix: 'tygos-hesabaty-a4',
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
                    title: isEn ? 'Hesabaty Financial & Trial Balance Report' : 'تقرير حساباتي وميزان المراجعة والضرايب',
                    subtitle: isEn ? 'Chart of Accounts & Net VAT' : 'دفتر القيود والضريبة المستحقة',
                    establishmentName: isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr,
                    lang,
                    metrics: [
                      { label: isEn ? 'Net Sales' : 'صافي الإيراد', value: `${Math.round(financialSummary.revenue)} ${currency}` },
                      { label: isEn ? 'Output VAT' : 'ضريبة المخرجات', value: `${Math.round(financialSummary.outputVat)} ${currency}` },
                      { label: isEn ? 'Input VAT' : 'ضريبة المدخلات', value: `${Math.round(financialSummary.inputVat)} ${currency}` },
                      { label: isEn ? 'Net VAT Due' : 'صافي الضريبة', value: `${Math.round(financialSummary.netVat)} ${currency}` },
                    ],
                    columns: [isEn ? 'Code' : 'الكود', isEn ? 'Account' : 'الحساب', isEn ? 'Debit' : 'مدين', isEn ? 'Credit' : 'دائن'],
                    rows: trialBalance.map((r) => [r.code, isEn ? r.nameEn : r.nameAr, r.debit.toLocaleString(), r.credit.toLocaleString()]),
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
              <div className="text-[11px] font-semibold text-slate-500">{isEn ? 'Net Sales Ex VAT' : 'صافي الإيرادات'}</div>
              <div className="text-sm sm:text-base font-extrabold text-[#0E1B3D] dark:text-white tabular-nums">
                {Math.round(financialSummary.revenue).toLocaleString()} {currency}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500">{isEn ? 'Output VAT' : 'ضريبة المخرجات'}</div>
              <div className="text-sm sm:text-base font-extrabold text-amber-600 tabular-nums">
                {Math.round(financialSummary.outputVat).toLocaleString()} {currency}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500">{isEn ? 'Input VAT' : 'ضريبة المدخلات'}</div>
              <div className="text-sm sm:text-base font-extrabold text-sky-600 tabular-nums">
                {Math.round(financialSummary.inputVat).toLocaleString()} {currency}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#0E1B3D] text-white px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-[#FDBA74]">{isEn ? 'Net VAT Due' : 'صافي الضريبة المستحقة'}</div>
              <div className="text-sm sm:text-base font-extrabold tabular-nums">
                {Math.round(financialSummary.netVat).toLocaleString()} {currency}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-[#E6D9C3] dark:border-slate-800 pt-4">
          {subTabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                  active
                    ? 'bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-[#E6D9C3] dark:border-slate-700 hover:bg-[#F3EBDD]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{isEn ? t.en : t.ar}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* JOURNALS */}
      {subTab === 'journals' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form
            onSubmit={handleManualPost}
            className="xl:col-span-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit"
          >
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              <Plus className="w-4 h-4 text-[#10B981]" />
              <span>{isEn ? 'Post Balanced Manual Entry' : 'تسجيل قيد مزدوج يدوي متوازن'}</span>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                {isEn ? 'Debit Account (مدين)' : 'الحساب المدين (Debit)'}
              </label>
              <select
                value={debitCode}
                onChange={(e) => setDebitCode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.code}>
                    {a.code} — {isEn ? a.nameEn : a.nameAr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                {isEn ? 'Credit Account (دائن)' : 'الحساب الدائن (Credit)'}
              </label>
              <select
                value={creditCode}
                onChange={(e) => setCreditCode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.code}>
                    {a.code} — {isEn ? a.nameEn : a.nameAr}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  {isEn ? 'Amount' : 'المبلغ'}
                </label>
                <input
                  type="number"
                  step="1"
                  value={jeAmount}
                  onChange={(e) => setJeAmount(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  {isEn ? 'Cost Center' : 'مركز التكلفة'}
                </label>
                <input
                  type="text"
                  value={jeCostCenter}
                  onChange={(e) => setJeCostCenter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                />
              </div>
            </div>
            <input
              type="text"
              value={jeDesc}
              onChange={(e) => setJeDesc(e.target.value)}
              placeholder={isEn ? 'Journal description...' : 'البيان المحاسبي للقيد...'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold hover:opacity-90"
            >
              {isEn ? 'Post Journal Entry' : 'ترحيل القيد في الدفتر'}
            </button>
          </form>

          <div className="xl:col-span-8 space-y-3">
            {journals.map((je) => (
              <div
                key={je.id}
                className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-extrabold text-[#10B981]">
                      {je.entryNumber}
                    </span>
                    <span className="text-xs font-bold text-[#0E1B3D] dark:text-white">
                      {isEn ? je.descriptionEn : je.descriptionAr}
                    </span>
                  </div>
                  <div className="text-xs font-extrabold tabular-nums text-[#0E1B3D] dark:text-[#FDBA74]">
                    {je.totalAmount.toLocaleString()} {currency}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                  {je.lines.map((line, idx) => (
                    <div
                      key={`${je.id}-${idx}`}
                      className="px-3 py-1.5 rounded-lg bg-[#FAF6EE] dark:bg-slate-800 flex items-center justify-between"
                    >
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {line.accountCode} · {isEn ? line.accountNameEn : line.accountNameAr}
                      </span>
                      <span className="tabular-nums font-extrabold">
                        {line.debit > 0 ? (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            {isEn ? 'DR' : 'مدين'} {line.debit.toLocaleString()}
                          </span>
                        ) : (
                          <span className="text-sky-700 dark:text-sky-400">
                            {isEn ? 'CR' : 'دائن'} {line.credit.toLocaleString()}
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CHART OF ACCOUNTS */}
      {subTab === 'coa' && (
        <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-[#FAF6EE] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-extrabold">
                <tr>
                  <th className="px-4 py-3 text-start">{isEn ? 'Code' : 'الكود'}</th>
                  <th className="px-4 py-3 text-start">{isEn ? 'Account Name' : 'اسم الحساب'}</th>
                  <th className="px-4 py-3 text-start">{isEn ? 'Classification' : 'التصنيف'}</th>
                  <th className="px-4 py-3 text-start">{isEn ? 'Current Balance' : 'الرصيد الحالي'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {accounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-extrabold text-[#10B981]">{acc.code}</td>
                    <td className="px-4 py-3 font-bold text-[#0E1B3D] dark:text-white">
                      {isEn ? acc.nameEn : acc.nameAr}
                    </td>
                    <td className="px-4 py-3 uppercase text-[11px] font-bold text-slate-500">
                      {acc.type}
                    </td>
                    <td className="px-4 py-3 tabular-nums font-extrabold text-[#0E1B3D] dark:text-white">
                      {acc.balance.toLocaleString()} {currency}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TREASURIES + 3-TIER HIERARCHY TRANSFERS */}
      {subTab === 'treasuries' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {treasuries.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <Coins className="w-5 h-5 text-[#10B981]" />
                  <span className="text-[11px] font-extrabold uppercase text-slate-500">{t.kind}</span>
                </div>
                <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn ? t.nameEn : t.nameAr}
                </div>
                <div className="text-2xl font-extrabold tabular-nums text-[#0E1B3D] dark:text-[#FDBA74]">
                  {t.balance.toLocaleString()} {currency}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (trFromTier === trToTier || trAmount <= 0) return;
                transferTreasuryTier({
                  fromTier: trFromTier,
                  toTier: trToTier,
                  amount: Number(trAmount),
                  note: trNote.trim() || (isEn ? 'Shift treasury handover' : 'توريد نقدية بين الخزائن'),
                  createdBy: activeStaffUser?.name || (isEn ? 'Accountant' : 'المحاسب'),
                });
                setTrNote('');
              }}
              className="xl:col-span-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                <ArrowRightLeft className="w-4 h-4 text-[#E8833A]" />
                <span>{isEn ? '3-Tier Treasury Transfer' : 'تحويل نقدية عبر هيكل الخزائن (3 طبقات)'}</span>
              </div>
              <p className="text-[11px] text-slate-500">
                {isEn
                  ? 'Cashier Drawer → Branch Sub-Safe → HQ Main Safe with immutable audit logging.'
                  : 'درج الكاشير ← الخزينة الفرعية للفرع ← الخزينة الرئيسية، مع توثيق فوري في سجل التدقيق.'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={trFromTier}
                  onChange={(e) => setTrFromTier(e.target.value as TreasuryTierKind)}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                >
                  <option value="cashier_drawer">{isEn ? 'From: Cashier Drawer' : 'من: درج الكاشير'}</option>
                  <option value="branch_subsafe">{isEn ? 'From: Branch Sub-Safe' : 'من: خزينة الفرع'}</option>
                  <option value="hq_mainsafe">{isEn ? 'From: HQ Main Safe' : 'من: الخزينة الرئيسية'}</option>
                </select>
                <select
                  value={trToTier}
                  onChange={(e) => setTrToTier(e.target.value as TreasuryTierKind)}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                >
                  <option value="branch_subsafe">{isEn ? 'To: Branch Sub-Safe' : 'إلى: خزينة الفرع'}</option>
                  <option value="hq_mainsafe">{isEn ? 'To: HQ Main Safe' : 'إلى: الخزينة الرئيسية'}</option>
                  <option value="cashier_drawer">{isEn ? 'To: Cashier Drawer' : 'إلى: درج الكاشير'}</option>
                </select>
              </div>
              <input
                type="number"
                min="1"
                value={trAmount}
                onChange={(e) => setTrAmount(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-extrabold tabular-nums text-[#0E1B3D] dark:text-white"
              />
              <input
                type="text"
                value={trNote}
                onChange={(e) => setTrNote(e.target.value)}
                placeholder={isEn ? 'Handover reference / note' : 'رقم الحافظة أو ملاحظة التوريد'}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#0E1B3D] dark:text-white"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#10B981] text-white text-xs font-extrabold hover:opacity-90"
              >
                {isEn ? 'Execute Handover Transfer' : 'اعتماد وتوثيق التوريد'}
              </button>
            </form>

            <div className="xl:col-span-7 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
              <h4 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Treasury Handover Ledger' : 'سجل حركة توريدات الخزائن'}
              </h4>
              {treasuryTransfers.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-[#D8CBB4] dark:border-slate-700 rounded-xl">
                  {isEn ? 'No treasury transfers recorded yet.' : 'لا توجد توريدات مسجلة بين الخزائن بعد.'}
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {treasuryTransfers.map((tr) => (
                    <div
                      key={tr.id}
                      className="px-3.5 py-2.5 rounded-xl bg-[#FAF6EE] dark:bg-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-extrabold text-[#0E1B3D] dark:text-white">
                          {tr.fromTier} → {tr.toTier}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {tr.note} · {tr.createdBy}
                        </div>
                      </div>
                      <span className="font-extrabold tabular-nums text-[#10B981]">
                        {tr.amount.toLocaleString()} {currency}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* COST CENTERS & UTILITY ALLOCATOR */}
      {subTab === 'cost_centers' && (
        <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Department Overhead & Utility Allocator' : 'محرك توزيع فواتير المرافق والتشغيل على مراكز التكلفة'}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {isEn
                  ? 'Distributes electricity, gas, water & rent proportionately across kitchen, floor, bar & delivery.'
                  : 'توزيع تلقائي لفواتير الكهرباء والغاز والماء والإيجار وفق الأوزان التشغيلية الفعلية للأقسام.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {isEn ? 'Monthly Utilities:' : 'إجمالي الفاتورة الشهرية:'}
              </label>
              <input
                type="number"
                step="500"
                value={monthlyUtilitiesTotal}
                onChange={(e) => setMonthlyUtilitiesTotal(Number(e.target.value) || 0)}
                className="w-32 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-extrabold tabular-nums text-[#0E1B3D] dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {allocatedDepartments.map((dep) => (
              <div
                key={dep.key}
                className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#FAF6EE] dark:bg-slate-800 p-4 space-y-2"
              >
                <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn ? dep.en : dep.ar}
                </div>
                <div className="text-[11px] font-bold text-slate-500">
                  {Math.round(dep.weight * 100)}% {isEn ? 'Weight' : 'نسبة التحميل'}
                </div>
                <div className="text-lg font-extrabold tabular-nums text-[#10B981]">
                  {dep.allocatedAmount.toLocaleString()} {currency}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VAT, TRIAL BALANCE & INCOME STATEMENT */}
      {subTab === 'statements' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Income Statement P&L */}
          <div className="xl:col-span-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn ? 'Live Income Statement (P&L)' : 'قائمة الدخل الفورية (P&L)'}
            </h3>
            <div className="space-y-2 text-xs">
              {[
                { ar: 'صافي المبيعات (سفرة + صالتي)', en: 'Net Sales Revenue', val: financialSummary.revenue, pos: true },
                { ar: '(-) تكلفة البضاعة والمواد الخام (COGS)', en: '(-) Cost of Goods Sold', val: -financialSummary.cogs, pos: false },
                { ar: '(=) مجمل الربح التشغيلي', en: '(=) Gross Profit', val: financialSummary.grossProfit, pos: true, bold: true },
                { ar: '(-) صافي تكلفة الرواتب والأجور', en: '(-) Direct & Indirect Payroll', val: -financialSummary.laborTotal, pos: false },
                { ar: '(-) التوالف وهدر المخزون', en: '(-) Waste & Spoilage', val: -financialSummary.wasteTotal, pos: false },
                { ar: '(-) الإيجارات والمرافق', en: '(-) Rent & Utilities', val: -financialSummary.overheadTotal, pos: false },
                { ar: '(=) صافي الربح قبل الضريبة', en: '(=) Net Operating Profit', val: financialSummary.netProfit, pos: financialSummary.netProfit >= 0, bold: true },
              ].map((row, idx) => (
                <div
                  key={idx}
                  className={`px-3 py-2 rounded-xl flex items-center justify-between ${
                    row.bold
                      ? 'bg-[#0E1B3D] text-white font-extrabold'
                      : 'bg-[#FAF6EE] dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold'
                  }`}
                >
                  <span>{isEn ? row.en : row.ar}</span>
                  <span className="tabular-nums">
                    {Math.round(row.val).toLocaleString()} {currency}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Trial Balance */}
          <div className="xl:col-span-7 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-extrabold text-[#0E1B3D] dark:text-white">
              <span>{isEn ? 'Live Trial Balance' : 'ميزان المراجعة الفوري'}</span>
              <span className="tabular-nums text-[#10B981]">
                DR {Math.round(totalTrialDebit).toLocaleString()} / CR {Math.round(totalTrialCredit).toLocaleString()}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-[#FAF6EE] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-extrabold">
                  <tr>
                    <th className="px-4 py-2.5 text-start">{isEn ? 'Code' : 'الكود'}</th>
                    <th className="px-4 py-2.5 text-start">{isEn ? 'Account' : 'الحساب'}</th>
                    <th className="px-4 py-2.5 text-start">{isEn ? 'Debit' : 'مدين'}</th>
                    <th className="px-4 py-2.5 text-start">{isEn ? 'Credit' : 'دائن'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {trialBalance.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-2.5 font-mono text-[#10B981] font-bold">{row.code}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#0E1B3D] dark:text-white">
                        {isEn ? row.nameEn : row.nameAr}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums font-bold">
                        {row.debit > 0 ? row.debit.toLocaleString() : '-'}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums font-bold">
                        {row.credit > 0 ? row.credit.toLocaleString() : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* GOVERNANCE: STANDARD REASON CODES & IMMUTABLE AUDIT TRAIL */}
      {subTab === 'governance' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 h-fit">
            <div>
              <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Governed Standard Reason Codes' : 'قائمة الأسباب القياسية الموحدة (Reason Codes)'}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isEn
                  ? 'Every waste, variance, discount, or void must reference a governed code.'
                  : 'كل هدر أو عجز جرد أو خصم أو إلغاء لازم يرتبط بكود سبب معتمد من الإدارة العليا.'}
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!rcCode.trim() || !rcLabelAr.trim()) return;
                addReasonCode({
                  code: rcCode.trim().toUpperCase(),
                  category: rcCategory,
                  labelAr: rcLabelAr.trim(),
                  labelEn: rcLabelEn.trim() || rcLabelAr.trim(),
                  actorName: activeStaffUser?.name || (isEn ? 'Management' : 'الإدارة العليا'),
                });
                setRcCode('');
                setRcLabelAr('');
                setRcLabelEn('');
              }}
              className="space-y-2"
            >
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={rcCode}
                  onChange={(e) => setRcCode(e.target.value)}
                  placeholder="WST-05"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono font-bold text-[#0E1B3D] dark:text-white"
                />
                <select
                  value={rcCategory}
                  onChange={(e) => setRcCategory(e.target.value as TygosReasonCode['category'])}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                >
                  <option value="waste">{isEn ? 'Waste' : 'هدر'}</option>
                  <option value="variance">{isEn ? 'Variance' : 'انحراف جرد'}</option>
                  <option value="discount">{isEn ? 'Discount' : 'خصم'}</option>
                  <option value="void">{isEn ? 'Void' : 'إلغاء'}</option>
                </select>
              </div>
              <input
                type="text"
                value={rcLabelAr}
                onChange={(e) => setRcLabelAr(e.target.value)}
                placeholder={isEn ? 'Reason label (Arabic)' : 'وصف السبب بالعربي'}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#0E1B3D] dark:text-white"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold"
              >
                {isEn ? '+ Add Reason Code' : '+ إضافة سبب قياسي جديد'}
              </button>
            </form>

            <div className="space-y-1.5 max-h-60 overflow-y-auto pt-2 border-t border-slate-100 dark:border-slate-800">
              {reasonCodes.map((rc) => (
                <div
                  key={rc.id}
                  className="px-3 py-2 rounded-xl bg-[#FAF6EE] dark:bg-slate-800 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-mono font-extrabold text-[#10B981]">{rc.code}</span>
                    <span className="font-bold text-[#0E1B3D] dark:text-white ms-2">
                      {isEn ? rc.labelEn : rc.labelAr}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold uppercase text-slate-500">{rc.category}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="xl:col-span-7 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-extrabold text-[#0E1B3D] dark:text-white">
              <span>{isEn ? 'Immutable Operational Audit Trail' : 'سجل التدقيق والرقابة غير القابل للحذف (Audit Trail)'}</span>
              <span className="text-slate-400 tabular-nums">{auditLogs.length}</span>
            </div>
            {auditLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {isEn
                  ? 'Sensitive actions (setup changes, overrides, transfers, room charges) log here automatically.'
                  : 'أي تعديل حساس (تغيير إعدادات، موافقات Auto 86، توريد خزائن، ترحيل غرف) يتسجل هنا تلقائياً باسم المستخدم والوقت.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[420px] overflow-y-auto">
                {auditLogs.map((log) => (
                  <div key={log.id} className="px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-[#0E1B3D] dark:text-white">
                        {isEn ? log.summaryEn : log.summaryAr}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {log.actorName} · {log.module} · {new Date(log.createdAt).toLocaleString()}
                      </div>
                    </div>
                    {log.financialImpact !== 0 && (
                      <span className="font-extrabold tabular-nums text-[#E8833A]">
                        {log.financialImpact.toLocaleString()} {currency}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
