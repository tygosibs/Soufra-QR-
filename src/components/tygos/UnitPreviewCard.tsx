import React from 'react';
import {
  BarChart3,
  Calculator,
  CheckCircle2,
  ChefHat,
  HeartHandshake,
  Landmark,
  Layers,
  MonitorSmartphone,
  QrCode,
  Users,
} from 'lucide-react';
import { AppLang } from '../../types/soufra';
import { TygosUnitId } from '../../types/tygos';

interface UnitPreviewCardProps {
  unitId: TygosUnitId;
  lang: AppLang;
  accentHex?: string;
}

export const UnitPreviewCard: React.FC<UnitPreviewCardProps> = ({
  unitId,
  lang,
  accentHex = '#F97316',
}) => {
  const isEn = lang === 'en';

  return (
    <div className="w-full rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-[#0D162B] p-3.5 space-y-3 select-none">
      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
        <span className="truncate text-[#0E2356] dark:text-slate-200 font-bold">
          TYGOS / {unitId}
        </span>
        <span className="tabular-nums text-[10px]" dir="ltr">
          14:20
        </span>
      </div>

      {unitId === 'soufra' && (
        <div className="grid grid-cols-12 gap-2.5 items-center">
          <div className="col-span-5 rounded-lg border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-[#13203E] p-2.5 flex flex-col items-center text-center">
            <QrCode className="w-7 h-7 text-[#0E2356] dark:text-[#FAF6EE] mb-1" />
            <span style={{ color: accentHex }} className="text-[10px] font-extrabold tabular-nums">
              {isEn ? '75+ Themes' : '75+ تصميماً'}
            </span>
          </div>
          <div className="col-span-7 space-y-1.5">
            <div className="rounded-lg border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-[#13203E] px-2.5 py-1.5 flex items-center justify-between text-[11px]">
              <span className="font-bold text-[#0E2356] dark:text-white truncate">
                {isEn ? 'Table T7 · QR Menu' : 'طاولة T7 · منيو الضيف'}
              </span>
              <span style={{ color: accentHex }} className="font-mono text-[10px] font-bold">
                QR
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[10px] font-bold text-center">
              <div className="py-1 rounded bg-[#0E2356] text-white truncate px-1">
                {isEn ? 'Call Waiter' : 'نداء الكابتن'}
              </div>
              <div className="py-1 rounded bg-[#0EA5E9] text-white truncate px-1">
                {isEn ? 'Sanfor AI' : 'سنفور الشطور'}
              </div>
            </div>
          </div>
        </div>
      )}

      {unitId === 'salaty' && (
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-[#13203E] p-2 space-y-1">
            <MonitorSmartphone style={{ color: accentHex }} className="w-4 h-4" />
            <div className="text-[11px] font-bold text-[#0E2356] dark:text-white">POS</div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {isEn ? 'Dine / Delivery' : 'صالة وتوصيل'}
            </div>
          </div>
          <div className="rounded-lg border border-[#E4D8C5] dark:border-slate-700 bg-[#0E2356] text-white p-2 space-y-1">
            <ChefHat className="w-4 h-4 text-[#F97316]" />
            <div className="text-[11px] font-bold">KDS</div>
            <div className="text-[10px] text-slate-300 truncate">
              {isEn ? '4-Stage Screen' : 'شاشة المطبخ'}
            </div>
          </div>
          <div className="rounded-lg border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-[#13203E] p-2 space-y-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <div className="text-[11px] font-bold text-[#0E2356] dark:text-white tabular-nums">
              16 {isEn ? 'Tbls' : 'طاولة'}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {isEn ? 'Shift & Cash' : 'الدرج والوردية'}
            </div>
          </div>
        </div>
      )}

      {unitId === 'taklefy' && (
        <div className="rounded-lg border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-[#13203E] p-2.5 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-[#0E2356] dark:text-white inline-flex items-center gap-1.5">
              <Calculator style={{ color: accentHex }} className="w-3.5 h-3.5" />
              {isEn ? 'Food Cost vs Price' : 'التكلفة الفعلية للوصفة'}
            </span>
            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              28.6%
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
            <div className="h-full bg-[#0E2356]" style={{ width: '36%' }} />
            <div className="h-full" style={{ width: '22%', backgroundColor: accentHex }} />
            <div className="h-full bg-emerald-500" style={{ width: '42%' }} />
          </div>
          <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400">
            <span>{isEn ? 'BOM Raw' : 'مكونات خام'}</span>
            <span>{isEn ? 'Prep & Waste' : 'تشغيل وهدر'}</span>
            <span>{isEn ? 'Net Margin' : 'صافي الربح'}</span>
          </div>
        </div>
      )}

      {unitId === 'hesabaty' && (
        <div className="rounded-lg border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-[#13203E] p-2.5 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-[#0E2356] dark:text-white inline-flex items-center gap-1.5">
              <Landmark style={{ color: accentHex }} className="w-3.5 h-3.5" />
              {isEn ? 'Double-Entry Ledger & VAT' : 'القيود الآلية وضريبة القيمة'}
            </span>
            <span className="font-mono text-[10px] font-bold tabular-nums text-[#0E2356] dark:text-slate-200">
              14% VAT
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-bold">
            <div className="py-1.5 rounded bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
              {isEn ? 'Balanced Dr/Cr' : 'قيد متوازن'}
            </div>
            <div className="py-1.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300">
              {isEn ? 'Net VAT' : 'صافي الضريبة'}
            </div>
            <div className="py-1.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300">
              {isEn ? 'P&L Statement' : 'قائمة الدخل'}
            </div>
          </div>
        </div>
      )}

      {unitId === 'fareeqy' && (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-[#13203E] p-2 space-y-1">
            <Users style={{ color: accentHex }} className="w-4 h-4" />
            <div className="text-[11px] font-bold text-[#0E2356] dark:text-white">
              {isEn ? 'Direct vs Admin' : 'عمالة مباشرة وإدارية'}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
              {isEn ? '14.2% Labor Ratio' : 'نسبة العمالة 14.2%'}
            </div>
          </div>
          <div className="rounded-lg border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-[#13203E] p-2 space-y-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <div className="text-[11px] font-bold text-[#0E2356] dark:text-white">
              {isEn ? 'Monthly Payroll' : 'كشف الرواتب الآلي'}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              {isEn ? 'Advances & Shifts' : 'السلف والخصومات'}
            </div>
          </div>
        </div>
      )}

      {unitId === 'amelai' && (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-[#13203E] p-2 space-y-1">
            <HeartHandshake className="w-4 h-4 text-pink-600 dark:text-pink-400" />
            <div className="text-[11px] font-bold text-[#0E2356] dark:text-white">
              {isEn ? 'Loyalty & Tiers' : 'شرائح ونقاط الولاء'}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              Platinum · Gold · Silver
            </div>
          </div>
          <div className="rounded-lg border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-[#13203E] p-2 space-y-1">
            <QrCode style={{ color: accentHex }} className="w-4 h-4" />
            <div className="text-[11px] font-bold text-[#0E2356] dark:text-white">
              {isEn ? 'Offers & Birthdays' : 'حملات وأعياد ميلاد'}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              {isEn ? 'Synced with Orders' : 'تحديث تلقائي مع الطلبات'}
            </div>
          </div>
        </div>
      )}

      {unitId === 'kayan' && (
        <div className="rounded-lg border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-[#13203E] p-2.5 flex items-center justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <div className="text-[11px] font-bold text-[#0E2356] dark:text-white inline-flex items-center gap-1.5">
              <Layers style={{ color: accentHex }} className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{isEn ? 'All Units Unified' : 'كافة الوحدات في كيان واحد'}</span>
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate" dir="ltr">
              Soufra · Salaty · Taklefy · Hesabaty · Fareeqy · Amelai
            </div>
          </div>
          <span
            style={{ backgroundColor: accentHex }}
            className="px-2 py-1 rounded text-[10px] font-bold text-white shrink-0"
          >
            ERP
          </span>
        </div>
      )}

      {unitId === 'alqayed' && (
        <div className="rounded-lg border border-[#1E3A7A] bg-[#0E2356] p-2.5 flex items-center justify-between gap-2 text-[#FAF6EE]">
          <div className="space-y-0.5 min-w-0">
            <div className="text-[11px] font-bold inline-flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
              <span className="truncate">{isEn ? 'Executive BI & Tigo' : 'تحليل الأرباح ومساعد تيجو'}</span>
            </div>
            <div className="text-[10px] text-slate-300 truncate">
              {isEn ? '9 Diagnostics & What-If Lab' : '٩ سيناريوهات ربحية ومحاكاة الأسعار'}
            </div>
          </div>
          <img
            src="/assets/aistudio/Tygos_chat_icon_f27f2f19.png"
            alt="Tigo"
            referrerPolicy="no-referrer"
            className="w-8 h-8 object-contain shrink-0 tygos-mascot-contour"
          />
        </div>
      )}
    </div>
  );
};
