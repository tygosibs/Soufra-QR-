import React, { useMemo, useState } from 'react';
import { AlertCircle, RotateCcw, Sliders, TrendingDown, TrendingUp, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import {
  DEFAULT_COST_SIMULATION,
  calculateRecipeTrueCost,
  runCostSimulation,
} from '../../services/tygosEngines';
import type { CostSimulationScenario } from '../../types/tygos';

interface CostSimulationModalProps {
  open: boolean;
  onClose: () => void;
}

export const CostSimulationModal: React.FC<CostSimulationModalProps> = ({ open, onClose }) => {
  const { lang, activeRestaurant } = useApp();
  const { recipes, inventoryItems, financialSummary } = useTygos();
  const isEn = lang === 'en';
  const currency = activeRestaurant.currency || (isEn ? 'EGP' : 'ج.م');

  const [scenario, setScenario] = useState<CostSimulationScenario>(DEFAULT_COST_SIMULATION);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(recipes[0]?.id || '');

  const activeRecipe = useMemo(
    () => recipes.find((r) => r.id === selectedRecipeId) || recipes[0],
    [recipes, selectedRecipeId],
  );

  const simulationResult = useMemo(() => {
    const venueSim = runCostSimulation(scenario, {
      revenue: Math.max(financialSummary.revenue, 120000),
      cogs: Math.max(financialSummary.cogs, 36000),
      opex: Math.max(financialSummary.laborTotal + financialSummary.overheadTotal, 28000),
      waste: Math.max(financialSummary.wasteTotal, 2200),
    });

    if (!activeRecipe) {
      return {
        baselineCost: 95,
        simulatedCost: 95,
        baselineMarginPct: 62,
        simulatedMarginPct: Number((100 - venueSim.projectedFoodCostPct).toFixed(1)),
        monthlyProfitDelta: Math.round(venueSim.profitDelta),
        newSellingPrice: Math.round(250 * (1 + scenario.sellingPriceDeltaPct / 100)),
      };
    }

    const breakdown = calculateRecipeTrueCost(activeRecipe, inventoryItems);
    const baseSellingPrice = Math.max(1, activeRecipe.sellingPrice);
    const newSellingPrice = Number(
      (baseSellingPrice * (1 + scenario.sellingPriceDeltaPct / 100)).toFixed(0),
    );
    const simIngredientCost =
      breakdown.wasteAdjustedIngredientCost *
      (1 + scenario.rawMaterialInflationPct / 100) *
      Math.max(0.7, 1 - scenario.wasteReductionPct / 200);
    const simulatedCost = Number(
      (
        simIngredientCost +
        breakdown.prepLaborPerServing * (1 + scenario.laborChangePct / 100) +
        breakdown.packagingPerServing +
        breakdown.overheadPerServing * (1 + scenario.utilityChangePct / 100)
      ).toFixed(1),
    );

    const baselineMarginPct = Number(
      (((baseSellingPrice - breakdown.trueProductCost) / baseSellingPrice) * 100).toFixed(1),
    );
    const simulatedMarginPct = Number(
      (((newSellingPrice - simulatedCost) / Math.max(1, newSellingPrice)) * 100).toFixed(1),
    );

    return {
      baselineCost: Number(breakdown.trueProductCost.toFixed(1)),
      simulatedCost,
      baselineMarginPct,
      simulatedMarginPct,
      monthlyProfitDelta: Math.round(venueSim.profitDelta),
      newSellingPrice,
    };
  }, [
    activeRecipe,
    financialSummary.cogs,
    financialSummary.laborTotal,
    financialSummary.overheadTotal,
    financialSummary.revenue,
    financialSummary.wasteTotal,
    inventoryItems,
    scenario,
  ]);

  if (!open) return null;

  const positive = simulationResult.monthlyProfitDelta >= 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#071A3D]/65 backdrop-blur-xs no-print"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] rounded-2xl border border-[#E4D8C5] dark:border-slate-700 bg-[#FFFDF8] dark:bg-[#0F172A] shadow-2xl flex flex-col overflow-hidden text-[#0E2356] dark:text-slate-100"
      >
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-[#0B1120] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold">
                {isEn ? 'Price, Food Cost & Margin Simulator' : 'محاكي اختبار الأسعار وتأثير الأرباح الفوري'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Adjust supplier inflation, menu prices, waste, and labor to forecast profit impact.'
                  : 'اختبر تغيّر أسعار الموردين أو تعديل أسعار البيع وتقليل الهالك وشاهد النتيجة على الربح الشهري.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScenario(DEFAULT_COST_SIMULATION)}
              className="px-3 py-2 rounded-xl border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold inline-flex items-center gap-1.5 hover:border-[#F97316]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Reset' : 'إعادة ضبط'}</span>
            </button>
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
        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          {recipes.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF6EE] dark:bg-slate-900 border border-[#E4D8C5] dark:border-slate-800">
              <span className="font-bold">
                {isEn ? 'Simulated Flagship Recipe:' : 'الوصفة المختارة للمحاكاة:'}
              </span>
              <select
                value={activeRecipe?.id || ''}
                onChange={(e) => setSelectedRecipeId(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-slate-950 font-bold text-xs"
              >
                {recipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {isEn ? r.nameEn : r.nameAr} ({r.sellingPrice} {currency})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* KPI Forecast Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-[#FAF6EE] dark:bg-slate-900 border border-[#E4D8C5] dark:border-slate-800">
              <div className="text-[11px] font-bold text-slate-500">
                {isEn ? 'Simulated Portion Cost' : 'تكلفة الحصة المتوقعة'}
              </div>
              <div className="text-xl font-black font-mono mt-1.5 tabular-nums" dir="ltr">
                {simulationResult.simulatedCost} {currency}
              </div>
              <div className="text-[10px] text-slate-500 mt-1 tabular-nums">
                {isEn ? 'Current:' : 'الحالي:'} {simulationResult.baselineCost} {currency}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF6EE] dark:bg-slate-900 border border-[#E4D8C5] dark:border-slate-800">
              <div className="text-[11px] font-bold text-slate-500">
                {isEn ? 'Proposed Selling Price' : 'سعر البيع المقترح'}
              </div>
              <div className="text-xl font-black font-mono mt-1.5 tabular-nums" dir="ltr">
                {simulationResult.newSellingPrice} {currency}
              </div>
              <div className="text-[10px] text-slate-500 mt-1 tabular-nums">
                {isEn ? 'Base:' : 'الأساسي:'} {activeRecipe?.sellingPrice || 250} {currency}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF6EE] dark:bg-slate-900 border border-[#E4D8C5] dark:border-slate-800">
              <div className="text-[11px] font-bold text-slate-500">
                {isEn ? 'Gross Margin %' : 'هامش الربح الإجمالي'}
              </div>
              <div className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1.5 tabular-nums" dir="ltr">
                {simulationResult.simulatedMarginPct}%
              </div>
              <div className="text-[10px] text-slate-500 mt-1 tabular-nums">
                {isEn ? 'Baseline:' : 'الأساسي:'} {simulationResult.baselineMarginPct}%
              </div>
            </div>

            <div
              className={`p-4 rounded-xl border ${
                positive
                  ? 'bg-emerald-500/10 border-emerald-500/40'
                  : 'bg-[#F97316]/10 border-[#F97316]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span>{isEn ? 'Monthly Profit Delta' : 'أثر الربح الشهري'}</span>
                {positive ? (
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-[#F97316]" />
                )}
              </div>
              <div
                className={`text-xl font-black font-mono mt-1.5 tabular-nums ${
                  positive ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#F97316]'
                }`}
                dir="ltr"
              >
                {positive ? `+${simulationResult.monthlyProfitDelta.toLocaleString()}` : simulationResult.monthlyProfitDelta.toLocaleString()} {currency}
              </div>
              <div className="text-[10px] text-slate-500 mt-1 tabular-nums">
                {isEn ? 'Projected monthly impact' : 'تأثير تقديري على صافي الشهر'}
              </div>
            </div>
          </div>

          {/* Interactive Sliders */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE]/60 dark:bg-slate-900 space-y-2">
              <div className="flex justify-between font-bold">
                <span>{isEn ? 'Supplier Ingredient Price Change' : 'تغيّر أسعار الموردين والخامات'}</span>
                <span className="font-mono text-[#F97316] tabular-nums" dir="ltr">
                  {scenario.rawMaterialInflationPct > 0 ? `+${scenario.rawMaterialInflationPct}%` : `${scenario.rawMaterialInflationPct}%`}
                </span>
              </div>
              <input
                type="range"
                min={-20}
                max={35}
                value={scenario.rawMaterialInflationPct}
                onChange={(e) =>
                  setScenario((p) => ({ ...p, rawMaterialInflationPct: Number(e.target.value) }))
                }
                className="w-full accent-[#F97316] cursor-pointer"
              />
            </div>

            <div className="p-4 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE]/60 dark:bg-slate-900 space-y-2">
              <div className="flex justify-between font-bold">
                <span>{isEn ? 'Menu Selling Price Adjustment' : 'تعديل أسعار البيع بالمنيو'}</span>
                <span className="font-mono text-[#F97316] tabular-nums" dir="ltr">
                  {scenario.sellingPriceDeltaPct > 0 ? `+${scenario.sellingPriceDeltaPct}%` : `${scenario.sellingPriceDeltaPct}%`}
                </span>
              </div>
              <input
                type="range"
                min={-15}
                max={30}
                value={scenario.sellingPriceDeltaPct}
                onChange={(e) =>
                  setScenario((p) => ({ ...p, sellingPriceDeltaPct: Number(e.target.value) }))
                }
                className="w-full accent-[#F97316] cursor-pointer"
              />
            </div>

            <div className="p-4 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE]/60 dark:bg-slate-900 space-y-2">
              <div className="flex justify-between font-bold">
                <span>{isEn ? 'Kitchen Waste Reduction' : 'تقليل نسبة الهالك والفاقد'}</span>
                <span className="font-mono text-emerald-600 tabular-nums" dir="ltr">
                  -{scenario.wasteReductionPct}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={50}
                value={scenario.wasteReductionPct}
                onChange={(e) =>
                  setScenario((p) => ({ ...p, wasteReductionPct: Number(e.target.value) }))
                }
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>

            <div className="p-4 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE]/60 dark:bg-slate-900 space-y-2">
              <div className="flex justify-between font-bold">
                <span>{isEn ? 'Monthly Sales Volume (Orders)' : 'حجم المبيعات الشهري (عدد الطلبات)'}</span>
                <span className="font-mono text-[#0E2356] dark:text-white tabular-nums" dir="ltr">
                  {scenario.monthlyVolumeOrders}
                </span>
              </div>
              <input
                type="range"
                min={300}
                max={4000}
                step={50}
                value={scenario.monthlyVolumeOrders}
                onChange={(e) =>
                  setScenario((p) => ({ ...p, monthlyVolumeOrders: Number(e.target.value) }))
                }
                className="w-full accent-[#0E2356] dark:accent-[#F97316] cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-[#0B1120] flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <AlertCircle className="w-4 h-4 text-[#F97316] shrink-0" />
            <span>
              {isEn
                ? 'Simulation connects live weighted-average ingredient costs from Taklefy.'
                : 'تستند الحاسبة لمتوسط أسعار الخامات الفعلي من وحدة تكاليفي.'}
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950 font-extrabold hover:opacity-90"
          >
            {isEn ? 'Done' : 'إغلاق الحاسبة'}
          </button>
        </div>
      </div>
    </div>
  );
};
