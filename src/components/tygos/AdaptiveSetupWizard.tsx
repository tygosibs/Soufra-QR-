import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ChefHat,
  Coffee,
  Hotel,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Wallet,
  Warehouse,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import { SCALE_PRESET_CONFIGS } from '../../services/tygosEngines';
import type {
  TygosKitchenMode,
  TygosOperatingBlueprint,
  TygosRecipeMode,
  TygosScalePreset,
  TygosTreasuryMode,
  TygosWarehouseMode,
} from '../../types/tygos';

const PRESET_ICONS: Record<TygosScalePreset, typeof Coffee> = {
  micro_kiosk: Coffee,
  single_restaurant: Store,
  multi_branch: Building2,
  hotel_resort: Hotel,
};

interface AdaptiveSetupWizardProps {
  onNavigateTab?: (tab: string) => void;
}

export function AdaptiveSetupWizard({ onNavigateTab }: AdaptiveSetupWizardProps) {
  const { lang, activeRestaurant, activeStaffUser } = useApp();
  const { operatingBlueprint, saveOperatingBlueprint, applyScalePreset } = useTygos();
  const isEn = lang === 'en';
  const currency = activeRestaurant.currency || (isEn ? 'EGP' : 'ج.م');

  const [draft, setDraft] = useState<TygosOperatingBlueprint>(operatingBlueprint);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setDraft(operatingBlueprint);
  }, [operatingBlueprint]);

  const actor = activeStaffUser?.name || (isEn ? 'Operational Owner' : 'المالك التشغيلي');

  const handleSelectPreset = (preset: TygosScalePreset) => {
    applyScalePreset(preset, actor);
    setDraft({
      ...SCALE_PRESET_CONFIGS[preset].blueprint,
      operationalOwnerName: draft.operationalOwnerName || actor,
      silentPartnersNote: draft.silentPartnersNote,
    });
    setSavedNotice(
      isEn
        ? `Applied preset: ${SCALE_PRESET_CONFIGS[preset].titleEn}`
        : `تم تطبيق نمط: ${SCALE_PRESET_CONFIGS[preset].titleAr} بنجاح وتحديث سجل التدقيق.`,
    );
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    saveOperatingBlueprint(draft, actor);
    setSavedNotice(
      isEn
        ? 'Custom operating blueprint saved and applied immediately.'
        : 'تم حفظ إعدادات التكييف المخصصة وتطبيقها فوراً على كامل المنظومة.',
    );
  };

  return (
    <div className="space-y-6 overflow-x-clip">
      {/* Header */}
      <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#E8833A]">
              <SlidersHorizontal className="w-4 h-4" />
              <span>{isEn ? 'Adaptive Setup Wizard' : 'معالج تكييف المنظومة على مقاس منشأتك'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn
                ? 'Scale Seamlessly From a Street Cart to a 7-Star Resort'
                : 'من أول عربية وقهوة بلدي لحد أعظم فندق 7 نجوم وقرية سياحية'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl">
              {isEn
                ? 'Pick a preset or fine-tune kitchens, stores, recipes, treasuries, approvals, and enterprise modules without deleting any existing data.'
                : 'اختار النمط الأقرب لشغلك أو عدّل كل محور بنفسك (المطابخ، المخازن، الوصفات، الخزائن، الصلاحيات، الفنادق) من غير ما تهدم أي بيانات قديمة.'}
            </p>
          </div>
          {operatingBlueprint.setupCompletedAt && (
            <div className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-xs font-extrabold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-2 shrink-0">
              <CheckCircle2 className="w-4 h-4" />
              <span>{isEn ? 'Configured & Active' : 'مهيأ ونشط الآن'}</span>
            </div>
          )}
        </div>
      </div>

      {/* 4 Scale Presets */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {(['micro_kiosk', 'single_restaurant', 'multi_branch', 'hotel_resort'] as TygosScalePreset[]).map(
          (presetKey) => {
            const cfg = SCALE_PRESET_CONFIGS[presetKey];
            const Icon = PRESET_ICONS[presetKey];
            const active = draft.scalePreset === presetKey;
            return (
              <button
                key={presetKey}
                type="button"
                onClick={() => handleSelectPreset(presetKey)}
                className={`text-start rounded-2xl border p-4 space-y-2.5 transition-all ${
                  active
                    ? 'border-[#E8833A] bg-[#0E1B3D] text-white shadow-lg'
                    : 'border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 text-[#0E1B3D] dark:text-white hover:border-[#E8833A]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      active ? 'bg-[#E8833A] text-slate-950' : 'bg-[#FAF6EE] dark:bg-slate-800 text-[#E8833A]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  {active && (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-[#E8833A] text-slate-950">
                      {isEn ? 'Active' : 'مفعّل'}
                    </span>
                  )}
                </div>
                <div className="text-sm font-extrabold leading-snug">
                  {isEn ? cfg.titleEn : cfg.titleAr}
                </div>
                <p className={`text-[11px] leading-relaxed ${active ? 'text-slate-200' : 'text-slate-600 dark:text-slate-400'}`}>
                  {isEn ? cfg.descEn : cfg.descAr}
                </p>
              </button>
            );
          },
        )}
      </div>

      {savedNotice && (
        <div className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-extrabold text-emerald-700 dark:text-emerald-300 flex flex-wrap items-center justify-between gap-2">
          <span>{savedNotice}</span>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('taklefy_cost')}
              className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold"
            >
              {isEn ? 'Go to Taklefy' : 'افتح تكاليفي'}
            </button>
          )}
        </div>
      )}

      {/* Detailed Custom Configuration Form */}
      <form onSubmit={handleSaveCustom} className="space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Kitchen Mode */}
          <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              <ChefHat className="w-4 h-4 text-[#E8833A]" />
              <span>{isEn ? 'Kitchen Structure' : 'هيكل المطابخ (حتى لو فرع واحد)'}</span>
            </div>
            <div className="space-y-2">
              {([
                { id: 'single_direct', ar: 'مطبخ واحد مباشر (كاشير + تحضير مباشر)', en: 'Single Direct Kitchen' },
                { id: 'prep_and_line', ar: 'مطبخ تجهيزات (Prep Kitchen) + مطبخ تشغيل/بار/حلويات', en: 'Prep Kitchen + Line Stations' },
                { id: 'central_commissary', ar: 'مطبخ مركزي (Commissary) يموّن عدة فروع', en: 'Central Commissary Supplying Branches' },
              ] as Array<{ id: TygosKitchenMode; ar: string; en: string }>).map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    draft.kitchenMode === opt.id
                      ? 'border-[#0E1B3D] bg-[#FAF6EE] dark:border-[#E8833A] dark:bg-slate-800 text-[#0E1B3D] dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="kitchenMode"
                    checked={draft.kitchenMode === opt.id}
                    onChange={() => setDraft((p) => ({ ...p, kitchenMode: opt.id }))}
                    className="accent-[#E8833A]"
                  />
                  <span>{isEn ? opt.en : opt.ar}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Warehouse Hierarchy */}
          <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              <Warehouse className="w-4 h-4 text-[#0EA5E9]" />
              <span>{isEn ? 'Warehouse Hierarchy' : 'هيكل المخازن والمنصرف'}</span>
            </div>
            <div className="space-y-2">
              {([
                { id: 'single_store', ar: 'مخزن واحد فقط (مناسب للأماكن الصغيرة)', en: 'Single Warehouse Only' },
                { id: 'hierarchical', ar: 'هرمي كامل: رئيسي ← فرعي ← تجهيزات ← تشغيل (مطبخ/بار/حلويات/صالة)', en: 'Hierarchical: Main → Sub → Prep → Station' },
              ] as Array<{ id: TygosWarehouseMode; ar: string; en: string }>).map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    draft.warehouseMode === opt.id
                      ? 'border-[#0E1B3D] bg-[#FAF6EE] dark:border-[#E8833A] dark:bg-slate-800 text-[#0E1B3D] dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="warehouseMode"
                    checked={draft.warehouseMode === opt.id}
                    onChange={() => setDraft((p) => ({ ...p, warehouseMode: opt.id }))}
                    className="accent-[#0EA5E9]"
                  />
                  <span>{isEn ? opt.en : opt.ar}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Recipe Costing Mode */}
          <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              <Layers className="w-4 h-4 text-emerald-600" />
              <span>{isEn ? 'Recipe & Sub-Recipe Deduction Mode' : 'أسلوب الوصفات وكروت التصنيع (Sub-Recipes)'}</span>
            </div>
            <div className="space-y-2">
              {([
                { id: 'backflushing', ar: 'التفكيك التلقائي (Backflushing) — خصم المكونات الأساسية مباشرة عند البيع', en: 'Auto Backflushing on Sale' },
                { id: 'production_orders', ar: 'أوامر إنتاج داخلية دورية (Production Orders) — إنتاج الصوصات والتجهيزات لرصيد مستقل', en: 'Periodic Internal Production Orders' },
              ] as Array<{ id: TygosRecipeMode; ar: string; en: string }>).map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    draft.recipeMode === opt.id
                      ? 'border-[#0E1B3D] bg-[#FAF6EE] dark:border-[#E8833A] dark:bg-slate-800 text-[#0E1B3D] dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="recipeMode"
                    checked={draft.recipeMode === opt.id}
                    onChange={() => setDraft((p) => ({ ...p, recipeMode: opt.id }))}
                    className="accent-emerald-600"
                  />
                  <span>{isEn ? opt.en : opt.ar}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Treasury Hierarchy */}
          <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              <Wallet className="w-4 h-4 text-purple-600" />
              <span>{isEn ? 'Treasury & Cash Control Structure' : 'هيكل الخزائن والذمم النقدية'}</span>
            </div>
            <div className="space-y-2">
              {([
                { id: 'cashier_only', ar: 'خزينة كاشير واحدة فقط (إقفال وردية يومي)', en: 'Cashier Drawer Only' },
                { id: 'three_tier', ar: '3 طبقات: خزينة الكاشير ← الخزينة الفرعية للفرع ← الخزينة الرئيسية للإدارة', en: '3-Tier: Drawer → Branch Safe → HQ Safe' },
              ] as Array<{ id: TygosTreasuryMode; ar: string; en: string }>).map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-bold cursor-pointer ${
                    draft.treasuryMode === opt.id
                      ? 'border-[#0E1B3D] bg-[#FAF6EE] dark:border-[#E8833A] dark:bg-slate-800 text-[#0E1B3D] dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="treasuryMode"
                    checked={draft.treasuryMode === opt.id}
                    onChange={() => setDraft((p) => ({ ...p, treasuryMode: opt.id }))}
                    className="accent-purple-600"
                  />
                  <span>{isEn ? opt.en : opt.ar}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Toggle Switches for Advanced & Hotel Modules */}
        <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
            {isEn ? 'Smart Automation & Enterprise Modules' : 'تفعيل الأتمتة ومحاور الفنادق والتوسع'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {([
              { key: 'enableAuto86', ar: 'Auto 86 (الإخفاء التلقائي عند النفاد)', en: 'Auto 86 Instant Out-of-Stock' },
              { key: 'enableDepartmentRequisitions', ar: 'طلبيات الإدارات التلقائية للمخزن', en: 'Auto Department Requisitions' },
              { key: 'enableHotelPms', ar: 'الفنادق والغرف (PMS & Room Charge)', en: 'Hotel PMS & Room Charge' },
              { key: 'enableCatering', ar: 'البوفيهات والحفلات (Per Pax)', en: 'Banquets & Catering (Per Pax)' },
              { key: 'enableAggregators', ar: 'منصات التوصيل وحساب العمولات', en: 'Delivery Aggregators & Fees' },
              { key: 'enableHaccp', ar: 'الأمان الغذائي (HACCP & FIFO/FEFO)', en: 'HACCP & FIFO/FEFO Logs' },
              { key: 'enableAssets', ar: 'سجل الأصول والصيانة (مربوط بـ 6030)', en: 'Assets & Maintenance' },
              { key: 'enableUsali', ar: 'تقارير الضيافة القياسية (USALI P&L)', en: 'USALI P&L & Prime Cost' },
              { key: 'enableServiceCharge12', ar: 'رسوم الخدمة 12% وتوزيع الإكراميات', en: '12% Service Charge & Tips Pool' },
            ] as const).map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#FAF6EE] dark:bg-slate-800/60 cursor-pointer text-xs font-bold text-[#0E1B3D] dark:text-white"
              >
                <span>{isEn ? item.en : item.ar}</span>
                <input
                  type="checkbox"
                  checked={draft[item.key]}
                  onChange={(e) => setDraft((p) => ({ ...p, [item.key]: e.target.checked }))}
                  className="w-4 h-4 accent-[#E8833A] rounded shrink-0"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Governance & Multi-Tier Financial Approvals (Blueprint Chapter 6) */}
        <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
            <ShieldCheck className="w-4 h-4 text-[#0E1B3D] dark:text-[#FDBA74]" />
            <span>{isEn ? 'Multi-Tier Approval Limits & Operational Owner' : 'مستويات الاعتماد المالي والمالك التشغيلي (قرارات الحوكمة)'}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                {isEn ? 'Operational Owner' : 'اسم المالك التشغيلي'}
              </label>
              <input
                type="text"
                value={draft.operationalOwnerName}
                onChange={(e) => setDraft((p) => ({ ...p, operationalOwnerName: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                {isEn ? `Branch Mgr Max (${currency})` : `سقف مدير الفرع/الشيف (${currency})`}
              </label>
              <input
                type="number"
                value={draft.approvalLimits.smallVarianceMax}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    approvalLimits: { ...p.approvalLimits, smallVarianceMax: Number(e.target.value) || 0 },
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                {isEn ? `Accountant Max (${currency})` : `سقف مدير الحسابات (${currency})`}
              </label>
              <input
                type="number"
                value={draft.approvalLimits.mediumVarianceMax}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    approvalLimits: { ...p.approvalLimits, mediumVarianceMax: Number(e.target.value) || 0 },
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                {isEn ? 'Above Max → Owner Approval' : 'أعلى من السقف ← المالك التشغيلي'}
              </label>
              <input
                type="text"
                value={draft.silentPartnersNote || ''}
                onChange={(e) => setDraft((p) => ({ ...p, silentPartnersNote: e.target.value }))}
                placeholder={isEn ? 'Partners alert note...' : 'تنبيه الشركاء عند التجاوز...'}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#0E1B3D] dark:text-white"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold hover:opacity-90"
            >
              {isEn ? 'Save & Apply Operating Blueprint' : 'حفظ وتطبيق إعدادات المنظومة'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
