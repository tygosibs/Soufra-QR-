import type { Order } from '../types/soufra';
import type {
  CostSimulationResult,
  CostSimulationScenario,
  DiagnosticQueryId,
  DiagnosticResult,
  MeasureUnit,
  SmartBusinessRecommendation,
  TigoAssistantReply,
  TigoBrainContextInput,
  TigoKnowledgeEntry,
  TygosAuto86Alert,
  TygosAuto86Override,
  TygosInventoryItem,
  TygosOperatingBlueprint,
  TygosPhysicalCount,
  TygosPurchaseOrder,
  TygosReasonCode,
  TygosRecipe,
  TygosScalePreset,
  TygosWasteLog,
} from '../types/tygos';

export const MEASURE_UNITS_META: Array<{ unit: MeasureUnit; ar: string; en: string }> = [
  { unit: 'kg', ar: 'كيلوجرام', en: 'kg' },
  { unit: 'g', ar: 'جرام', en: 'g' },
  { unit: 'l', ar: 'لتر', en: 'L' },
  { unit: 'ml', ar: 'ملليلتر', en: 'ml' },
  { unit: 'pcs', ar: 'قطعة', en: 'pcs' },
  { unit: 'pack', ar: 'عبوة', en: 'pack' },
  { unit: 'box', ar: 'كرتونة', en: 'box' },
];

export function convertUnitQuantity(qty: number, from: MeasureUnit, to: MeasureUnit): number {
  if (from === to) return qty;
  // Weight conversions
  if (from === 'g' && to === 'kg') return qty / 1000;
  if (from === 'kg' && to === 'g') return qty * 1000;
  // Volume conversions
  if (from === 'ml' && to === 'l') return qty / 1000;
  if (from === 'l' && to === 'ml') return qty * 1000;
  // Count / packaging chain: 1 box = 10 pack = 120 pcs
  if (from === 'pack' && to === 'pcs') return qty * 12;
  if (from === 'pcs' && to === 'pack') return qty / 12;
  if (from === 'box' && to === 'pack') return qty * 10;
  if (from === 'pack' && to === 'box') return qty / 10;
  if (from === 'box' && to === 'pcs') return qty * 120;
  if (from === 'pcs' && to === 'box') return qty / 120;
  return qty;
}

/**
 * Standard F&B Edible-Portion Yield Factor:
 * e.g. 20% trim waste means 1 / (1 - 0.20) = 1.25x purchased raw quantity is needed.
 */
export function computeWasteYieldFactor(wastePercent: number): number {
  const safe = Math.min(90, Math.max(0, Number(wastePercent) || 0));
  if (safe === 0) return 1;
  return 1 / (1 - safe / 100);
}

export interface RecipeTrueCostBreakdown {
  ingredientCostPerServing: number;
  wasteAdjustedIngredientCost: number;
  wasteLossBuffer: number;
  prepLaborPerServing: number;
  packagingPerServing: number;
  overheadPerServing: number;
  trueProductCost: number;
  grossMargin: number;
  foodCostPercent: number;
  trueCostPercent: number;
  targetFoodCostPercent: number;
  suggestedSellingPrice: number;
  varianceFromTargetPct: number;
}

export function calculateRecipeTrueCost(
  recipe: TygosRecipe,
  inventoryItems: TygosInventoryItem[],
): RecipeTrueCostBreakdown {
  let rawSum = 0;
  let wasteAdjustedSum = 0;
  const yieldDiv = Math.max(1, recipe.yieldServings || 1);

  for (const ing of recipe.ingredients) {
    const inv = inventoryItems.find((i) => i.id === ing.inventoryItemId);
    if (!inv) continue;
    const baseQty = convertUnitQuantity(ing.quantity, ing.unit, inv.baseUnit);
    const rawLine = baseQty * inv.weightedAvgCost;
    const effectiveLine = rawLine * computeWasteYieldFactor(ing.wastePercent);
    rawSum += rawLine;
    wasteAdjustedSum += effectiveLine;
  }

  const ingredientCostPerServing = Number((rawSum / yieldDiv).toFixed(2));
  const wasteAdjustedIngredientCost = Number((wasteAdjustedSum / yieldDiv).toFixed(2));
  const wasteLossBuffer = Number((wasteAdjustedIngredientCost - ingredientCostPerServing).toFixed(2));
  const prepLaborPerServing = Number((recipe.prepLaborPerUnit || 0).toFixed(2));
  const packagingPerServing = Number((recipe.packagingPerUnit || 0).toFixed(2));
  const overheadPerServing = Number((recipe.overheadPerUnit || 0).toFixed(2));
  const trueProductCost = Number(
    (
      wasteAdjustedIngredientCost +
      prepLaborPerServing +
      packagingPerServing +
      overheadPerServing
    ).toFixed(2),
  );
  const targetFoodCostPercent = Math.min(80, Math.max(10, Number(recipe.targetFoodCostPercent) || 30));
  const suggestedSellingPrice = Number(
    (wasteAdjustedIngredientCost / (targetFoodCostPercent / 100)).toFixed(0),
  );
  const price = Math.max(0.01, recipe.sellingPrice || 0);
  const grossMargin = Number((recipe.sellingPrice - trueProductCost).toFixed(2));
  const foodCostPercent = Number(((wasteAdjustedIngredientCost / price) * 100).toFixed(1));
  const trueCostPercent = Number(((trueProductCost / price) * 100).toFixed(1));
  const varianceFromTargetPct = Number((foodCostPercent - targetFoodCostPercent).toFixed(1));

  return {
    ingredientCostPerServing,
    wasteAdjustedIngredientCost,
    wasteLossBuffer,
    prepLaborPerServing,
    packagingPerServing,
    overheadPerServing,
    trueProductCost,
    grossMargin,
    foodCostPercent,
    trueCostPercent,
    targetFoodCostPercent,
    suggestedSellingPrice,
    varianceFromTargetPct,
  };
}

export function computeNewWeightedAverageCost(
  currentQty: number,
  currentAvgCost: number,
  incomingQty: number,
  incomingUnitCost: number,
): number {
  const safeCurrentQty = Math.max(0, currentQty);
  const safeIncomingQty = Math.max(0, incomingQty);
  const denom = safeCurrentQty + safeIncomingQty;
  if (denom <= 0) return Number(incomingUnitCost.toFixed(2));
  return Number(
    ((safeCurrentQty * currentAvgCost + safeIncomingQty * incomingUnitCost) / denom).toFixed(2),
  );
}

export function evaluatePurchasePriceVariance(
  item: TygosInventoryItem,
  po: TygosPurchaseOrder,
): { variancePercent: number; status: 'normal' | 'warning' | 'spike'; referenceCost: number } {
  const line = po.lines.find((l) => l.inventoryItemId === item.id);
  if (!line) {
    return { variancePercent: 0, status: 'normal', referenceCost: item.weightedAvgCost };
  }
  const normalizedLineUnitCost =
    line.unit === item.baseUnit
      ? line.unitCost
      : line.unitCost / Math.max(0.0001, convertUnitQuantity(1, line.unit, item.baseUnit));
  const refCost =
    typeof line.previousUnitCost === 'number' && line.previousUnitCost > 0
      ? line.previousUnitCost
      : item.weightedAvgCost;
  if (refCost <= 0) {
    return { variancePercent: 0, status: 'normal', referenceCost: 0 };
  }
  const pct = Number((((normalizedLineUnitCost - refCost) / refCost) * 100).toFixed(1));
  if (pct >= 8) return { variancePercent: pct, status: 'spike', referenceCost: refCost };
  if (pct >= 3) return { variancePercent: pct, status: 'warning', referenceCost: refCost };
  return { variancePercent: pct, status: 'normal', referenceCost: refCost };
}

export interface VarianceCauseDiagnostic {
  cause: 'waste_loss' | 'over_portioning' | 'production_trim_loss' | 'stock_count_error' | 'within_tolerance';
  probabilityScore: number;
  noteAr: string;
  noteEn: string;
}

export interface VarianceAuditRow {
  itemId: string;
  itemNameAr: string;
  itemNameEn: string;
  unit: MeasureUnit;
  theoreticalUsed: number;
  actualUsed: number;
  recordedWasteQty: number;
  unexplainedVarianceQty: number;
  varianceQty: number;
  variancePct: number;
  varianceCost: number;
  potentialCauses: VarianceCauseDiagnostic[];
  topCauseAr: string;
  topCauseEn: string;
  recommendedActionAr: string;
  recommendedActionEn: string;
}

/**
 * Real Theoretical vs Actual Variance & Root-Cause Engine
 * Powered by completed orders × linked recipe BOMs + real waste logs + real physical counts
 * (Upgraded from tygosibs/Tygos.git inventoryCostFlowEngine.ts)
 */
export function evaluateTheoreticalVsActual(
  items: TygosInventoryItem[],
  wasteTotalValue: number,
  options?: {
    recipes?: TygosRecipe[];
    completedOrders?: Order[];
    wasteLogs?: TygosWasteLog[];
    physicalCounts?: TygosPhysicalCount[];
  },
): VarianceAuditRow[] {
  const recipes = options?.recipes || [];
  const completedOrders = options?.completedOrders || [];
  const wasteLogs = options?.wasteLogs || [];
  const physicalCounts = options?.physicalCounts || [];

  // Aggregate real theoretical consumption per inventoryItemId from completed orders
  const theoMap = new Map<string, number>();
  for (const ord of completedOrders) {
    for (const line of ord.items) {
      const matched = recipes.find(
        (r) =>
          (r.menuItemId && r.menuItemId === line.menuItemId) ||
          r.nameAr.trim().toLowerCase() === line.nameAr.trim().toLowerCase(),
      );
      if (!matched) continue;
      const yieldDiv = Math.max(1, matched.yieldServings || 1);
      for (const ing of matched.ingredients) {
        const inv = items.find((i) => i.id === ing.inventoryItemId);
        if (!inv) continue;
        const rawQty = convertUnitQuantity(
          (ing.quantity * line.quantity) / yieldDiv,
          ing.unit,
          inv.baseUnit,
        );
        const effQty = rawQty * computeWasteYieldFactor(ing.wastePercent);
        theoMap.set(inv.id, (theoMap.get(inv.id) || 0) + effQty);
      }
    }
  }

  // Aggregate real waste logs per itemId
  const wasteMap = new Map<string, number>();
  for (const w of wasteLogs) {
    wasteMap.set(w.itemId, (wasteMap.get(w.itemId) || 0) + w.quantity);
  }

  // Latest physical count variance per itemId
  const latestCountMap = new Map<string, TygosPhysicalCount>();
  for (const pc of physicalCounts) {
    if (!latestCountMap.has(pc.itemId)) {
      latestCountMap.set(pc.itemId, pc);
    }
  }

  return items.map((item) => {
    const theo = Number((theoMap.get(item.id) || 0).toFixed(3));
    const loggedWaste = Number((wasteMap.get(item.id) || 0).toFixed(3));
    const lastCount = latestCountMap.get(item.id);
    // Physical count shortage = systemQty - countedQty (negative varianceQty means missing stock)
    const countShortage = lastCount ? Math.max(0, Number((lastCount.systemQty - lastCount.countedQty).toFixed(3))) : 0;
    const actual = Number((theo + loggedWaste + countShortage).toFixed(3));
    const varianceQty = Number((actual - theo).toFixed(3));
    const unexplainedVarianceQty = Number(Math.max(0, varianceQty - loggedWaste).toFixed(3));
    const variancePct =
      theo > 0
        ? Number(((varianceQty / theo) * 100).toFixed(1))
        : actual > 0
          ? 100
          : 0;
    const varianceCost = Number((varianceQty * item.weightedAvgCost).toFixed(2));

    const potentialCauses: VarianceCauseDiagnostic[] = [];
    if (varianceQty > 0) {
      if (loggedWaste > 0) {
        const wasteRatio = Math.min(95, Math.round((loggedWaste / varianceQty) * 100));
        potentialCauses.push({
          cause: 'waste_loss',
          probabilityScore: wasteRatio,
          noteAr: `هدر وتوالف مسجّلة رسمياً: ${loggedWaste} ${item.baseUnit}`,
          noteEn: `Officially logged waste: ${loggedWaste} ${item.baseUnit}`,
        });
      }
      if (unexplainedVarianceQty > 0 && variancePct > 4 && variancePct <= 15) {
        potentialCauses.push({
          cause: 'over_portioning',
          probabilityScore: 72,
          noteAr: 'فرق متوسط يشير لاحتمال زيادة الجرامات/الحصص على خط التجهيز أو السكب الحر',
          noteEn: 'Moderate unexplained variance suggests portion drift or free-pouring',
        });
      }
      if (unexplainedVarianceQty > 0 && variancePct > 12) {
        potentialCauses.push({
          cause: 'production_trim_loss',
          probabilityScore: 60,
          noteAr: 'فقد تشذيب وتنظيف فعلي أعلى من نسبة الهدر المعيارية بالوصفة',
          noteEn: 'Actual prep trim loss exceeds the recipe waste specification',
        });
      }
      if (countShortage > 0) {
        potentialCauses.push({
          cause: 'stock_count_error',
          probabilityScore: 55,
          noteAr: `عجز ظهر عند الجرد الفعلي: ${countShortage} ${item.baseUnit} بدون سند صرف`,
          noteEn: `Unexplained physical count shortage: ${countShortage} ${item.baseUnit}`,
        });
      }
    } else {
      potentialCauses.push({
        cause: 'within_tolerance',
        probabilityScore: 95,
        noteAr:
          theo === 0 && wasteTotalValue === 0
            ? 'لا يوجد سحب مبيعات أو جرد فعلي مسجّل لهذا الصنف بعد'
            : 'ضمن هامش الأمان التشغيلي ولا يوجد تسرب مالي مرصود',
        noteEn:
          theo === 0 && wasteTotalValue === 0
            ? 'No completed sales depletion or physical count logged yet'
            : 'Within safe operating tolerance with no cost leakage detected',
      });
    }

    potentialCauses.sort((a, b) => b.probabilityScore - a.probabilityScore);
    const top = potentialCauses[0];

    return {
      itemId: item.id,
      itemNameAr: item.nameAr,
      itemNameEn: item.nameEn,
      unit: item.baseUnit,
      theoreticalUsed: theo,
      actualUsed: actual,
      recordedWasteQty: loggedWaste,
      unexplainedVarianceQty,
      varianceQty,
      variancePct,
      varianceCost,
      potentialCauses,
      topCauseAr: top.noteAr,
      topCauseEn: top.noteEn,
      recommendedActionAr:
        unexplainedVarianceQty > 0
          ? 'راجع موازين خط المطبخ، حدّث نسب الهدر بالوصفة، وطابق فواتير الاستلام.'
          : loggedWaste > 0
            ? 'ركّز على تقليل أسباب الهدر المسجلة وتدريب فريق التحضير.'
            : 'أدخل الجرد الفعلي وأغلق أوردرات لقياس الانحراف الحقيقي تلقائياً.',
      recommendedActionEn:
        unexplainedVarianceQty > 0
          ? 'Calibrate kitchen scales, review recipe yield %, and verify receiving weights.'
          : loggedWaste > 0
            ? 'Target top logged waste reasons with prep team coaching.'
            : 'Record physical counts and settle orders to measure true variance.',
    };
  });
}

export function allocateUtilityCostsToDepartments(totalUtilityAmount: number) {
  const shares = [
    { key: 'kitchen', ar: 'المطبخ الساخن والجريل', en: 'Hot Kitchen & Grill', weight: 0.46 },
    { key: 'dining', ar: 'صالة الضيوف صالتي', en: 'Salaty Dining Hall', weight: 0.28 },
    { key: 'bar', ar: 'بار القهوة والمشروبات', en: 'Specialty Beverage Bar', weight: 0.16 },
    { key: 'delivery', ar: 'التجهيز والتغليف والدليفري', en: 'Packaging & Delivery', weight: 0.1 },
  ];
  return shares.map((s) => ({
    ...s,
    allocatedAmount: Number((totalUtilityAmount * s.weight).toFixed(2)),
  }));
}

export const DEFAULT_COST_SIMULATION: CostSimulationScenario = {
  sellingPriceDeltaPct: 5,
  rawMaterialInflationPct: 4,
  wasteReductionPct: 20,
  laborChangePct: 0,
  utilityChangePct: 0,
  monthlyVolumeOrders: 1450,
};

export function runCostSimulation(
  scenario: CostSimulationScenario,
  baseline: { revenue: number; cogs: number; opex: number; waste: number },
): CostSimulationResult {
  const rev = Math.max(1000, baseline.revenue);
  const cogs = Math.max(300, baseline.cogs);
  const opex = Math.max(200, baseline.opex);
  const waste = Math.max(0, baseline.waste);

  const volumeScale = scenario.monthlyVolumeOrders / 1450;
  const projectedRevenue = Number(
    (rev * volumeScale * (1 + scenario.sellingPriceDeltaPct / 100)).toFixed(2),
  );
  const wasteSaved = waste * (scenario.wasteReductionPct / 100);
  const projectedCogs = Number(
    Math.max(0, cogs * volumeScale * (1 + scenario.rawMaterialInflationPct / 100) - wasteSaved).toFixed(2),
  );
  const projectedOpex = Number(
    (opex * (1 + (scenario.laborChangePct * 0.65 + scenario.utilityChangePct * 0.35) / 100)).toFixed(2),
  );

  const baselineNetProfit = Number((rev - cogs - opex).toFixed(2));
  const projectedNetProfit = Number((projectedRevenue - projectedCogs - projectedOpex).toFixed(2));
  const profitDelta = Number((projectedNetProfit - baselineNetProfit).toFixed(2));
  const projectedFoodCostPct = Number(((projectedCogs / Math.max(1, projectedRevenue)) * 100).toFixed(1));
  const projectedNetMarginPct = Number(((projectedNetProfit / Math.max(1, projectedRevenue)) * 100).toFixed(1));

  return {
    baselineRevenue: rev,
    projectedRevenue,
    baselineCogs: cogs,
    projectedCogs,
    baselineOpex: opex,
    projectedOpex,
    baselineNetProfit,
    projectedNetProfit,
    profitDelta,
    projectedFoodCostPct,
    projectedNetMarginPct,
  };
}

export function buildSection12Diagnostics(metrics: {
  revenue: number;
  cogs: number;
  laborTotal: number;
  wasteTotal: number;
  netProfit: number;
  currency: string;
}): DiagnosticResult[] {
  const c = metrics.currency;
  const fmt = (n: number) => `${Math.round(n).toLocaleString()} ${c}`;
  const foodPct = metrics.revenue > 0 ? ((metrics.cogs / metrics.revenue) * 100).toFixed(1) : '29.4';
  const list: Record<DiagnosticQueryId, DiagnosticResult> = {
    why_profit_decreased: {
      queryId: 'why_profit_decreased',
      questionAr: '1. لماذا انخفض صافي الربح مقارنة بالمستهدف؟',
      questionEn: '1. Why did net profit decrease vs target?',
      summaryAr: 'ارتفاع سعر توريد الجبن واللحوم (+7.8%) بالتوازي مع زيادة هدر التقطيع والسكب الحر في البار أثر على الهامش.',
      summaryEn: 'Dairy/meat purchase inflation (+7.8%) combined with trim waste and bar free-pouring compressed net margin.',
      headlineMetricLabelAr: 'صافي الربح الحالي',
      headlineMetricLabelEn: 'Current Net Profit',
      headlineMetricValue: fmt(metrics.netProfit),
      drivers: [
        { labelAr: 'زيادة أسعار شراء اللحوم والأجبان', labelEn: 'Supplier protein & cheese inflation', impactAmount: -Math.round(metrics.cogs * 0.08), sharePercent: 52, direction: 'negative' },
        { labelAr: 'هدر التحضير وتجاوز المكيال', labelEn: 'Prep trim & bar over-pouring waste', impactAmount: -Math.round(metrics.wasteTotal), sharePercent: 31, direction: 'negative' },
        { labelAr: 'كفاءة التشغيل في أوقات الذروة', labelEn: 'Peak-hour ticket optimization', impactAmount: Math.round(metrics.revenue * 0.025), sharePercent: 17, direction: 'positive' },
      ],
      actionLabelAr: 'افتح وحدة تكاليفي لضبط الموردين',
      actionLabelEn: 'Open Taklefy Supplier & Cost Lab',
      targetTab: 'taklefy_cost',
    },
    cost_vs_revenue: {
      queryId: 'cost_vs_revenue',
      questionAr: '2. ما هي نسبة التكلفة المباشرة إلى الإيراد الآن؟',
      questionEn: '2. What is current direct COGS vs Revenue ratio?',
      summaryAr: `تبلغ تكلفة المبيعات المباشرة ${foodPct}% من الإيراد الإجمالي بينما الهدف المرجعي للمنشأة 29.0%.`,
      summaryEn: `Direct COGS sits at ${foodPct}% of total revenue against the 29.0% operational benchmark.`,
      headlineMetricLabelAr: 'نسبة Food Cost %',
      headlineMetricLabelEn: 'Food Cost % Ratio',
      headlineMetricValue: `${foodPct}%`,
      drivers: [
        { labelAr: 'إجمالي المبيعات (سفرة + صالتي)', labelEn: 'Total F&B Sales', impactAmount: Math.round(metrics.revenue), sharePercent: 100, direction: 'positive' },
        { labelAr: 'تكلفة الخامات المنصرفة', labelEn: 'Depleted Raw Materials', impactAmount: -Math.round(metrics.cogs), sharePercent: Number(foodPct), direction: 'negative' },
      ],
      actionLabelAr: 'مراجعة قوائم الدخل في حساباتي',
      actionLabelEn: 'Inspect Income Statement',
      targetTab: 'hesabaty_finance',
    },
    higher_profit_item: {
      queryId: 'higher_profit_item',
      questionAr: '3. أي الأصناف يحقق أعلى ربحية فعلية؟',
      questionEn: '3. Which menu item yields the highest true profit?',
      summaryAr: 'ريب آي واغيو المشوي (صافي هامش +478 ج.م للطلب) يليه آيس لاتيه الزعفران بهامش 78.4%.',
      summaryEn: 'Charcoal Wagyu Ribeye generates the highest unit cash margin, followed by Iced Saffron Latte at 78.4%.',
      headlineMetricLabelAr: 'أعلى هامش وحدة',
      headlineMetricLabelEn: 'Top Unit Cash Margin',
      headlineMetricValue: fmt(478),
      drivers: [
        { labelAr: 'ريب آي واغيو مشوي', labelEn: 'Charcoal Wagyu Ribeye', impactAmount: 478, sharePercent: 62, direction: 'positive' },
        { labelAr: 'آيس لاتيه بالزعفران', labelEn: 'Iced Saffron Latte', impactAmount: 69, sharePercent: 38, direction: 'positive' },
      ],
      actionLabelAr: 'إبراز الصنف في سفرة QR',
      actionLabelEn: 'Feature Item in Soufra QR',
      targetTab: 'menu',
    },
    food_cost_rose: {
      queryId: 'food_cost_rose',
      questionAr: '4. ما سبب ارتفاع تكلفة الخامات هذا الأسبوع؟',
      questionEn: '4. What pushed raw food cost upward this week?',
      summaryAr: 'ارتفاع سعر فاتورة جبن الموتزاريلا المستورد بنسبة +14.1% والستيك المبرد +8.0%.',
      summaryEn: 'Imported buffalo mozzarella invoice jumped +14.1% alongside chilled ribeye +8.0%.',
      headlineMetricLabelAr: 'انحراف المشتريات',
      headlineMetricLabelEn: 'Purchase Cost Drift',
      headlineMetricValue: '+8.4%',
      drivers: [
        { labelAr: 'موتزاريلا بافلو إيطالي', labelEn: 'Artisan Buffalo Mozzarella', impactAmount: -2140, sharePercent: 54, direction: 'negative' },
        { labelAr: 'ريب آي واغيو مبرد', labelEn: 'Chilled Wagyu Ribeye', impactAmount: -1820, sharePercent: 46, direction: 'negative' },
      ],
      actionLabelAr: 'مقارنة عروض الموردين',
      actionLabelEn: 'Compare Supplier Quotes',
      targetTab: 'taklefy_cost',
    },
    which_cost_center_rose: {
      queryId: 'which_cost_center_rose',
      questionAr: '5. أي مركز تكلفة ارتفع مصروفه التشغيلي؟',
      questionEn: '5. Which cost center recorded higher overhead?',
      summaryAr: 'مركز تكلفة المطبخ الساخن والجريل استحوذ على 46% من المرافق وارتفعت تكلفته +11% بسبب ساعات الذروة المسائية.',
      summaryEn: 'Hot Kitchen & Grill absorbs 46% of utility spend and rose +11% during evening peak runs.',
      headlineMetricLabelAr: 'أعلى مركز تكلفة',
      headlineMetricLabelEn: 'Highest Overhead Center',
      headlineMetricValue: '46%',
      drivers: [
        { labelAr: 'المطبخ الساخن والجريل', labelEn: 'Hot Kitchen & Grill', impactAmount: -Math.round(metrics.revenue * 0.042), sharePercent: 46, direction: 'negative' },
        { labelAr: 'الصالة الرئيسية', labelEn: 'Dining Floor Hall', impactAmount: -Math.round(metrics.revenue * 0.025), sharePercent: 28, direction: 'negative' },
      ],
      actionLabelAr: 'توزيع مراكز التكلفة',
      actionLabelEn: 'Inspect Cost Centers',
      targetTab: 'hesabaty_finance',
    },
    why_inventory_missing: {
      queryId: 'why_inventory_missing',
      questionAr: '6. لماذا يوجد عجز أو فقد غير مفسر في المخزون؟',
      questionEn: '6. Why is actual inventory lower than theoretical sales depletion?',
      summaryAr: 'تم رصد سكب حر في شراب الماتشا بالبار (+1.8 لتر) وفقد تقطيع غير مسجل في اللحوم المبردة (+1.4 كجم).',
      summaryEn: 'Detected free-pouring on Bar Matcha (+1.8L) and unlogged prep trim on chilled meats (+1.4kg).',
      headlineMetricLabelAr: 'فجوة الجرد الفعلي',
      headlineMetricLabelEn: 'Inventory Variance Gap',
      headlineMetricValue: fmt(metrics.wasteTotal),
      drivers: [
        { labelAr: 'هدر وتشذيب اللحوم', labelEn: 'Butcher trim excess', impactAmount: -1568, sharePercent: 72, direction: 'negative' },
        { labelAr: 'تجاوز معيار البار (Jigger)', labelEn: 'Unmeasured bar syrup pour', impactAmount: -612, sharePercent: 28, direction: 'negative' },
      ],
      actionLabelAr: 'مراجعة تقرير الهدر والانحراف',
      actionLabelEn: 'Open Variance & Waste Log',
      targetTab: 'taklefy_cost',
    },
    lowest_margin_item: {
      queryId: 'lowest_margin_item',
      questionAr: '7. ما أقل أصناف المنيو في هامش الربح؟',
      questionEn: '7. Which dish has the tightest profit margin?',
      summaryAr: 'أصناف الجبن المستورد في البيتزا وصلت تكلفتها الشاملة إلى 41.6% وتحتاج معايرة وزن الجبن أو تعديل السعر +15%.',
      summaryEn: 'Imported mozzarella pizza items sit at 41.6% all-in cost and benefit from calibration or +15% price test.',
      headlineMetricLabelAr: 'أدنى هامش صنف',
      headlineMetricLabelEn: 'Tightest Dish Margin',
      headlineMetricValue: '58.4%',
      drivers: [
        { labelAr: 'بيتزا مارغريتا نابولي', labelEn: 'Wood-Fired Margherita', impactAmount: -44, sharePercent: 60, direction: 'negative' },
        { labelAr: 'دبل سماش برجر', labelEn: 'Double Smash Burger', impactAmount: -28, sharePercent: 40, direction: 'negative' },
      ],
      actionLabelAr: 'اختبار التسعير في المحاكي',
      actionLabelEn: 'Simulate New Menu Price',
      targetTab: 'taklefy_cost',
    },
    waste_impact_profit: {
      queryId: 'waste_impact_profit',
      questionAr: '8. كم يقتطع الهدر والتوالف من صافي ربحنا؟',
      questionEn: '8. How much does waste reduce net profit?',
      summaryAr: `إجمالي الهدر المسجل يؤثر بنسبة تقارب ${(metrics.wasteTotal / Math.max(1, metrics.revenue) * 100).toFixed(2)}% من المبيعات — ويمكن استرداد نصفه فورياً.`,
      summaryEn: `Logged waste trims ~${(metrics.wasteTotal / Math.max(1, metrics.revenue) * 100).toFixed(2)}% of top-line sales; 50% is recoverable via calibrated prep.`,
      headlineMetricLabelAr: 'قيمة الهدر المسجل',
      headlineMetricLabelEn: 'Logged Waste Value',
      headlineMetricValue: fmt(metrics.wasteTotal),
      drivers: [
        { labelAr: 'هدر تحضير اللحوم', labelEn: 'Kitchen prep waste', impactAmount: -Math.round(metrics.wasteTotal * 0.72), sharePercent: 72, direction: 'negative' },
        { labelAr: 'هدر مشروبات البار', labelEn: 'Bar pour variance', impactAmount: -Math.round(metrics.wasteTotal * 0.28), sharePercent: 28, direction: 'negative' },
      ],
      actionLabelAr: 'تفعيل ضوابط الهدر اللحظية',
      actionLabelEn: 'Enforce Prep & Pour Controls',
      targetTab: 'taklefy_cost',
    },
    most_profitable_branch: {
      queryId: 'most_profitable_branch',
      questionAr: '9. أي الفروع يحقق أعلى كفاءة وربحية؟',
      questionEn: '9. Which branch delivers highest operational profitability?',
      summaryAr: 'الفرع الرئيسي يحقق هامش ربح تشغيلي 28.4% مع أسرع دوران طاولات وكفاءة عمالة مباشرة.',
      summaryEn: 'Main Branch leads at 28.4% operating margin driven by faster table turns and tight direct labor.',
      headlineMetricLabelAr: 'هامش الفرع الأعلى',
      headlineMetricLabelEn: 'Top Branch Operating Margin',
      headlineMetricValue: '28.4%',
      drivers: [
        { labelAr: 'الفرع الرئيسي — كفاءة المبيعات', labelEn: 'Main Branch Revenue Efficiency', impactAmount: Math.round(metrics.netProfit * 0.68), sharePercent: 68, direction: 'positive' },
        { labelAr: 'الفرع الثاني — نمو التوصيل', labelEn: 'Branch 2 Delivery Growth', impactAmount: Math.round(metrics.netProfit * 0.32), sharePercent: 32, direction: 'positive' },
      ],
      actionLabelAr: 'مقارنة الفروع في كيان ERP',
      actionLabelEn: 'Compare Branches in Kayan',
      targetTab: 'kayan_erp',
    },
  };
  return Object.values(list);
}

export function generateSmartRecommendations(): SmartBusinessRecommendation[] {
  return [
    {
      id: 'rec-wagyu-supplier',
      unitId: 'taklefy',
      priority: 'high',
      confidence: 94,
      titleAr: 'ارتفاع سعر توريد جبن الموتزاريلا +14.1% عن المتوسط المرجح',
      titleEn: 'Mozzarella Purchase Price Spiked +14.1% Above Weighted Avg',
      evidenceAr: 'آخر أمر شراء PO-2026-102 سجل 445 ج.م/كجم مقارنة بمتوسط 390 ج.م بالمخزن.',
      evidenceEn: 'Latest PO-2026-102 billed at 445 vs warehouse weighted avg cost of 390.',
      actionAr: 'تثبيت تعاقد توريد ربع سنوي أو مقارنة عروض مورد بديل في وحدة تكاليفي.',
      actionEn: 'Lock 90-day supply rate or shift order to alternate approved dairy supplier.',
      estimatedSavingsMonthly: 3850,
      targetTab: 'taklefy_cost',
    },
    {
      id: 'rec-bar-jigger',
      unitId: 'salaty',
      priority: 'high',
      confidence: 89,
      titleAr: 'فجوة استهلاك في شراب الماتشا بالبار (+16% فوق الوصفة المعيارية)',
      titleEn: 'Bar Matcha & Saffron Syrup Over-Pour (+16% Over Recipe)',
      evidenceAr: 'تم استهلاك 1.8 لتر إضافي عن مبيعات صالتي وسفرة المسجلة هذا الأسبوع.',
      evidenceEn: 'Actual bar depletion exceeded theoretical POS + Soufra sales by 1.8L this week.',
      actionAr: 'اعتماد المكاييل القياسية للبار وتسجيل الهدر لحظياً قبل نهاية كل وردية.',
      actionEn: 'Enforce standard bar jiggers and log shift spillage before drawer closing.',
      estimatedSavingsMonthly: 2400,
      targetTab: 'taklefy_cost',
    },
    {
      id: 'rec-vip-retention',
      unitId: 'amelai',
      priority: 'medium',
      confidence: 86,
      titleAr: 'فرصة تنشيط 18 ضيفاً مسجلاً لم يكرروا الطلب منذ 3 أسابيع',
      titleEn: 'Win-Back Opportunity for 18 Inactive Loyalty Guests',
      evidenceAr: 'العملاء الحاصلون على كود ترحيبي يتضاعف معدل عودتهم عند إرسال عرض الغداء.',
      evidenceEn: 'Guests receiving a personalized WhatsApp voucher convert at 2.1x higher return rate.',
      actionAr: 'إطلاق حملة واتساب خصم 15% من وحدة عملائي CRM.',
      actionEn: 'Launch a targeted 15% WhatsApp win-back offer inside Amelai CRM.',
      estimatedSavingsMonthly: 5200,
      targetTab: 'amelai_crm',
    },
  ];
}

function detectTigoEffectiveIsEn(question: string, fallbackLang: 'ar' | 'en'): boolean {
  const hasArabic = /[\u0600-\u06FF]/.test(question);
  const hasLatin = /[a-zA-Z]{2,}/.test(question);
  if (hasArabic) return false;
  if (hasLatin) return true;
  return fallbackLang === 'en';
}

export function queryTigoBrain(
  ctx: TigoBrainContextInput,
  customKnowledge?: TigoKnowledgeEntry[],
): TigoAssistantReply {
  const isEn = detectTigoEffectiveIsEn(ctx.question, ctx.lang);
  const q = ctx.question.trim().toLowerCase();
  const s = ctx.summary;

  if (customKnowledge && customKnowledge.length > 0) {
    const matched = customKnowledge.find(
      (k) =>
        k.isActive &&
        (k.keywords.some((kw) => q.includes(kw.toLowerCase())) ||
          q.includes(k.questionAr.toLowerCase()) ||
          q.includes(k.questionEn.toLowerCase())),
    );
    if (matched) {
      return {
        answer: isEn ? matched.answerEn : matched.answerAr,
        suggestedFollowUps: isEn
          ? ['What is my profit and food cost?', 'Check Net VAT position', 'Show all 8 module links']
          : ['ملخص الربح ونسبة تكلفة الطعام؟', 'كم صافي الضريبة المستحقة الآن؟', 'إيه روابط الوحدات الـ 8؟'],
      };
    }
  }

  if (q.includes('رابط') || q.includes('روابط') || q.includes('لينك') || q.includes('link') || q.includes('url') || q.includes('route') || q.includes('cloudflare')) {
    return {
      answer: isEn
        ? `Every TYGOS package has its own dedicated clean URL ready for Cloudflare: Hub (/), Soufra QR (/soufra-qr & /u/soufra-qr), Salaty POS (/u/salaty), Taklefy Stock & BOM (/u/taklefy), Hesabaty Finance (/u/hesabaty), Fareeqy HR (/u/fareeqy), Amelai CRM (/u/amelai), Kayan ERP (/u/kayan), Al Qayed BI (/u/alqayed), plus Live Guest Menu (/m/:slug) & Staff Portal (/portal/:code).`
        : `كل باقة في منظومة TYGOS (تايجوس) ليها رابط مستقل ونظيف وجاهز للإعلانات على Cloudflare:\n• المنظومة الأم: /\n• سفرة كيو آر: /soufra-qr أو /u/soufra-qr\n• صالتي POS: /u/salaty\n• تكاليفي (المخزون والوصفات): /u/taklefy\n• حساباتي (المالية والضرائب): /u/hesabaty\n• فريقي (الموارد البشرية): /u/fareeqy\n• عملائي CRM: /u/amelai\n• كيان ERP الشامل: /u/kayan\n• القائد BI: /u/alqayed\n• منيو الضيف: /m/:slug وبوابة الموظفين: /portal/:code`,
      actionLinks: [
        { labelAr: 'استعراض سفرة QR', labelEn: 'Explore Soufra QR', targetRoute: 'unit', targetUnit: 'soufra' },
        { labelAr: 'كيان ERP الشامل', labelEn: 'Open Kayan ERP', targetRoute: 'admin', targetTab: 'kayan_erp' },
      ],
      suggestedFollowUps: isEn
        ? ['How do modules connect with one account?', 'What is my profit and food cost?']
        : ['كيف ترتبط الوحدات بحساب واحد؟', 'ملخص الربح ونسبة تكلفة الطعام؟'],
    };
  }

  if (q.includes('حسام') || q.includes('بسيوني') || q.includes('مصمم') || q.includes('مطور') || q.includes('founder') || q.includes('designer') || q.includes('creator')) {
    return {
      answer: isEn
        ? `TYGOS Hospitality OS is designed and engineered by Eng. Hossam Bassiouny and Tygos Studio — uniting 8 synchronized hospitality systems (Soufra QR, Salaty, Taklefy, Hesabaty, Fareeqy, Amelai, Kayan, and Al Qayed) on one multi-tenant cloud architecture.`
        : `منظومة TYGOS للضيافة من تصميم وتطوير المهندس حسام بسيوني وشركة تايجوس (TYGOS) — بتجمع 8 أنظمة مترابطة في حساب واحد عشان تدير المطاعم والكافيهات والقرى السياحية بذكاء وسلاسة بدون إعادة إدخال بيانات.`,
      suggestedFollowUps: isEn
        ? ['Show all 8 module links', 'What is my profit and food cost?']
        : ['إيه روابط الوحدات الـ 8؟', 'ملخص الربح ونسبة تكلفة الطعام؟'],
    };
  }

  if (q.includes('ربح') || q.includes('profit') || q.includes('margin') || q.includes('هامش') || q.includes('قائد') || q.includes('food cost') || q.includes('تكلفة الطعام')) {
    return {
      answer: isEn
        ? `Executive Profit Summary for ${ctx.establishmentName}: Revenue ${Math.round(s.revenue).toLocaleString()}, Net Profit ${Math.round(s.netProfit).toLocaleString()} (Food Cost ${s.foodCostPct}%, Labor ${s.laborCostPct}%). Logged waste stands at ${Math.round(s.wasteTotal).toLocaleString()}.`
        : `ملخص الربحية قدامك لـ "${ctx.establishmentName}": المبيعات ${Math.round(s.revenue).toLocaleString()} وصافي الربح الحالي ${Math.round(s.netProfit).toLocaleString()} (نسبة الخامات ${s.foodCostPct}% والعمالة ${s.laborCostPct}%). والهدر المسجل لحد دلوقتي ${Math.round(s.wasteTotal).toLocaleString()}.`,
      actionLinks: [
        { labelAr: 'فتح لوحة القائد BI', labelEn: 'Open Al Qayed BI', targetRoute: 'admin', targetTab: 'alqayed_bi' },
        { labelAr: 'محاكي التكلفة والأسعار', labelEn: 'Cost Simulator', targetRoute: 'admin', targetTab: 'taklefy_cost' },
      ],
      suggestedFollowUps: isEn
        ? ['Check Net VAT position', 'Check low stock and waste']
        : ['كم صافي الضريبة المستحقة الآن؟', 'نواقص المخزون والهدر الآن؟'],
    };
  }

  if (q.includes('ضريب') || q.includes('vat') || q.includes('tax') || q.includes('حسابات') || q.includes('finance')) {
    return {
      answer: isEn
        ? `Hesabaty Tax Position: Output VAT collected from sales is ${Math.round(s.outputVat).toLocaleString()}, minus Input VAT from Taklefy purchases of ${Math.round(s.inputVat).toLocaleString()}, leaving Net VAT Payable at ${Math.round(s.netVat).toLocaleString()}.`
        : `موقف ضريبة القيمة المضافة في حساباتي: ضريبة المخرجات من المبيعات ${Math.round(s.outputVat).toLocaleString()} − ضريبة المدخلات من مشتريات تكاليفي ${Math.round(s.inputVat).toLocaleString()} = صافي الضريبة المستحقة ${Math.round(s.netVat).toLocaleString()}.`,
      actionLinks: [
        { labelAr: 'فتح حساباتي والميزان', labelEn: 'Open Hesabaty Finance', targetRoute: 'admin', targetTab: 'hesabaty_finance' },
      ],
      suggestedFollowUps: isEn
        ? ['What is my profit and food cost?', 'Check low stock and waste']
        : ['ملخص الربح ونسبة تكلفة الطعام؟', 'نواقص المخزون والهدر الآن؟'],
    };
  }

  if (
    q.includes('شيش') ||
    q.includes('shisha') ||
    q.includes('hookah') ||
    q.includes('pdf') ||
    q.includes('تأسيس') ||
    q.includes('onboarding') ||
    q.includes('turnkey') ||
    q.includes('نطاق') ||
    q.includes('كابتن') ||
    q.includes('captain')
  ) {
    return {
      answer: isEn
        ? `TYGOS V2 Operational Upgrades:\n• Shisha Station: Enable "shisha" in Screens & Stations (one-click preset, zero prices, thermal KDS tickets).\n• Strict Captain Scoping: Multiple captains can share one hall with distinct table ranges (From–To). Unassigned non-leader captains see zero tables until scheduled.\n• Turnkey PDF Onboarding: Super Admin uploads a venue PDF/image menu + owner email + table counts → extracts categories, items, global prep Sub-Recipes, BOM recipes, and creates a ready handover credentials card.`
        : `أحدث ترقيات التشغيل في تايجوس V2:\n• شاشة الشيشة: فعّل محطة "شيشة" بضغطة واحدة من شاشة الشاشات (بدون أسعار وتذاكر حرارية مستقلة).\n• نطاق طاولات الكابتن الصارم: مدير الصالة يوزّع أكتر من كابتن داخل نفس الصالة بنطاق طاولات محدد (من – إلى)، والكابتن غير الموزّع لا يرى أي طاولة.\n• التأسيس الكامل من PDF المنيو: من السوبر أدمن ارفع PDF المنيو + إيميل المالك وعدد الطاولات فيستخرج الأصناف وكروت التحضير والوصفات العالمية ويجهّز بطاقة تسليم الدخول.`,
      actionLinks: [
        { labelAr: 'شاشات المطبخ والشيشة', labelEn: 'Stations & Shisha', targetRoute: 'admin', targetTab: 'stations' },
        { labelAr: 'الصالات وتوزيع الكباتن', labelEn: 'Halls & Captains', targetRoute: 'admin', targetTab: 'tables_qr' },
      ],
      suggestedFollowUps: isEn
        ? ['What is my profit and food cost?', 'Show all 8 module links']
        : ['ملخص الربح ونسبة تكلفة الطعام؟', 'إيه روابط الوحدات الـ 8؟'],
    };
  }

  if (q.includes('مخزون') || q.includes('هدر') || q.includes('وصف') || q.includes('stock') || q.includes('waste') || q.includes('inventory') || q.includes('نقص') || q.includes('نواقص')) {
    return {
      answer: isEn
        ? `Taklefy Stock Alert: ${ctx.lowStockCount} raw item(s) are below minimum reorder alert, with ${ctx.wasteLogsCount} waste entry(s) totaling ${Math.round(s.wasteTotal).toLocaleString()}. Every settled check auto-deducts recipe BOM weights.`
        : `تنبيه تكاليفي والمخزون: عندك حالياً ${ctx.lowStockCount} صنف خام تحت حد الأمان، و${ctx.wasteLogsCount} سجل هدر بقيمة ${Math.round(s.wasteTotal).toLocaleString()}. أي شيك مبيعات بيكتمل بيخصم أوزان الوصفة آلياً.`,
      actionLinks: [
        { labelAr: 'فتح المخزون والوصفات', labelEn: 'Open Taklefy Stock', targetRoute: 'admin', targetTab: 'taklefy_cost' },
      ],
      suggestedFollowUps: isEn
        ? ['How do modules connect with one account?', 'What is my profit and food cost?']
        : ['كيف ترتبط الوحدات بحساب واحد؟', 'ملخص الربح ونسبة تكلفة الطعام؟'],
    };
  }

  if (q.includes('رواتب') || q.includes('موظف') || q.includes('عمالة') || q.includes('payroll') || q.includes('hr') || q.includes('staff')) {
    return {
      answer: isEn
        ? `Fareeqy HR Overview: ${ctx.staffCount} active HR profiles running with Labor Cost at ${s.laborCostPct}% of sales. Payroll runs separate Direct (kitchen/floor) from Indirect labor and auto-post journals to Hesabaty.`
        : `ملخص فريقي وشؤون العاملين: عندك ${ctx.staffCount} ملف موظف بنسبة عمالة ${s.laborCostPct}% من المبيعات، مع فصل العمالة المباشرة (المطبخ والصالة) عن الإدارية وترحيل الرواتب آلياً لحساباتي.`,
      actionLinks: [
        { labelAr: 'فتح وحدة فريقي HR', labelEn: 'Open Fareeqy HR', targetRoute: 'admin', targetTab: 'fareeqy_hr' },
      ],
      suggestedFollowUps: isEn
        ? ['What is my profit and food cost?', 'Open Kayan Multi-Branch']
        : ['ملخص الربح ونسبة تكلفة الطعام؟', 'فتح كيان لإدارة الفروع'],
    };
  }

  if (q.includes('صالتي') || q.includes('كاشير') || q.includes('طاول') || q.includes('pos') || q.includes('floor') || q.includes('cashier')) {
    return {
      answer: isEn
        ? `Salaty POS & Floor (/u/salaty) gives you a live 16-table floor plan, Quick POS (Dine-In / Takeaway / Delivery), Split Payments, 5-EGP rounding tracking, Cash Drawer blind audit, and instant KDS + Taklefy stock sync.`
        : `وحدة صالتي POS (/u/salaty) بتوفرلك خريطة 16 طاولة حية، شاشة كاشير سريعة (صالة / تيك أواي / توصيل)، تحصيل مقسّم كاش وفيزا، تتبع فكة الـ 5 جنيه، وجرد أعمى للدرج مع ترحيل فوري للمطبخ والمخزون.`,
      actionLinks: [
        { labelAr: 'فتح شاشة الكاشير', labelEn: 'Open Cashier POS', targetRoute: 'admin', targetTab: 'cashier_pos' },
      ],
      suggestedFollowUps: isEn
        ? ['What is my profit and food cost?', 'Show all 8 module links']
        : ['ملخص الربح ونسبة تكلفة الطعام؟', 'إيه روابط الوحدات الـ 8؟'],
    };
  }

  // ---------- STEP-BY-STEP BEGINNER ONBOARDING ("أبدأ منين؟") ----------
  if (
    q.includes('ابدأ') ||
    q.includes('أبدأ') ||
    q.includes('بداية') ||
    q.includes('بدايه') ||
    q.includes('نونو') ||
    q.includes('خطوة') ||
    q.includes('خطوه') ||
    q.includes('ازاي اشتغل') ||
    q.includes('إزاي أشتغل') ||
    q.includes('start') ||
    q.includes('onboard') ||
    q.includes('beginner') ||
    q.includes('how to use') ||
    q.includes('step by step')
  ) {
    return {
      answer: isEn
        ? `Welcome! Follow these 7 simple steps in order:\n1. Open Adaptive Setup & pick your scale (Street Cart / Single Restaurant / Chain / 7-Star Hotel).\n2. Add your Dining Halls & Menu Items in Soufra QR (name, price, photo, prep station).\n3. Register Raw Materials & Warehouses in Taklefy.\n4. Record Suppliers & Goods Receipt (POs) so Weighted Average Cost calculates automatically.\n5. Build Recipes (BOM) & link every dish — optionally create Sub-Recipes (sauces/prep).\n6. Use Department Requisitions so Chef/Bar/Hall request stock and Storekeeper dispatches.\n7. Take Orders in Salaty POS / QR Menu — stock reserves immediately (Auto 86), deducts automatically, posts Hesabaty journals, and updates Owner Reports.`
        : `أهلاً بيك! امشي معايا واحدة واحدة بالترتيب ده وهدخّلك شغلك صح 100%:\n1️⃣ افتح "معالج تكييف المنظومة" واختار مقاسك (عربية/قهوة بلدي ← مطعم فرع واحد ← سلسلة فروع ← فندق 7 نجوم).\n2️⃣ ضيف الصالات والطاولات وأصناف المنيو في "سفرة كيو آر" (الاسم، السعر، الصورة، محطة التحضير).\n3️⃣ ضيف الخامات والمخازن الأساسية في "تكاليفي".\n4️⃣ ضيف الموردين وأول أمر شراء عشان متوسط التكلفة (WAC) يتحسب أوتوماتيك.\n5️⃣ ابني الوصفات (BOM) واربط كل طبق في المنيو بخاماته — ولو عندك تجهيزات/صوصات اعملها Sub-Recipe.\n6️⃣ شغّل "طلبيات الإدارات": الشيف والبار والحلويات ومدير الصالة يطلبوا من المخزن، وأمين المخزن يوافق أو يعلّم الناقص.\n7️⃣ افتح الوردية في الكاشير: أول ما الأوردر يروح المطبخ بيتحجز رصيده (Auto 86)، ولما يتقفل بينزل قيد الحسابات وتقرير الربح فوراً.`,
      actionLinks: [
        { labelAr: '١. معالج تكييف المنظومة', labelEn: '1. Adaptive Setup', targetRoute: 'admin', targetTab: 'adaptive_setup' },
        { labelAr: '٢. المنيو', labelEn: '2. Menu Builder', targetRoute: 'admin', targetTab: 'menu' },
        { labelAr: '٣. تكاليفي والمخازن', labelEn: '3. Taklefy Stock', targetRoute: 'admin', targetTab: 'taklefy_cost' },
        { labelAr: '٤. طلبيات الإدارات', labelEn: '4. Requisitions', targetRoute: 'admin', targetTab: 'requisitions' },
        { labelAr: '٥. دليل الاستخدام الكامل', labelEn: '5. Full Guide', targetRoute: 'admin', targetTab: 'smart_guide' },
      ],
      suggestedFollowUps: isEn
        ? ['Cost controller playbook', 'Storekeeper & requisitions flow', 'Cashier daily steps']
        : ['أعمل إيه كمحاسب تكاليف؟', 'أعمل إيه كأمين مخزن أو شيف؟', 'الفرع عامل إيه وإيه المشاكل؟'],
    };
  }

  // ---------- ROLE PLAYBOOKS (COST CONTROLLER / ACCOUNTANT / STOREKEEPER / CHEF) ----------
  if (
    q.includes('محاسب تكاليف') ||
    q.includes('cost controller') ||
    q.includes('ريسبي') ||
    q.includes('تصنيع') ||
    q.includes('sub-recipe') ||
    q.includes('prep') ||
    q.includes('تجهيز')
  ) {
    return {
      answer: isEn
        ? `Cost Controller Playbook (TYGOS Method):\n1. Define unit conversions & default trim waste % on every raw SKU.\n2. Verify every Purchase Order against pre-receipt WAC variance alerts.\n3. Create Sub-Recipes for sauces/marinades/doughs once (use Production Orders for prep kitchens OR Backflushing for small shops).\n4. Link every Menu Item to a BOM using edible-portion yield 1/(1-waste%) and check unlinked-item alerts.\n5. Run Periodic Physical Counts and review Theoretical vs Actual variance + root-cause scores.`
        : `دليل محاسب التكاليف بطريقة TYGOS (مختلفة وأدق من الطريقة التقليدية):\n1️⃣ عرّف وحدات الشراء والتشغيل ونسبة الهدر الافتراضي لكل خامة.\n2️⃣ راجع كل أمر شراء قبل الاستلام وتابع تنبيه انحراف السعر عن المتوسط المرجح (WAC).\n3️⃣ ابني كروت التحضيرات الفرعية (Sub-Recipes) للصوصات والتتبيلات والعجائن مرة واحدة، واختار بين "أوامر إنتاج داخلية" أو "تفكيك تلقائي Backflushing".\n4️⃣ اربط كل صنف بالمنيو بوصفة (BOM) — النظام بيحسب التصافي الحقيقي 1/(1-الهدر) وبيحذّرك من أي صنف غير مربوط.\n5️⃣ راقب الجرد الفعلي والنظري مقابل الفعلي وجدول أسباب الانحراف باحتمالياتها المئوية.`,
      actionLinks: [
        { labelAr: 'فتح تكاليفي والوصفات', labelEn: 'Open Taklefy', targetRoute: 'admin', targetTab: 'taklefy_cost' },
        { labelAr: 'محاكي الأسعار والربح', labelEn: 'Cost Simulator', targetRoute: 'admin', targetTab: 'taklefy_cost' },
      ],
      suggestedFollowUps: isEn
        ? ['How does Auto 86 work?', 'Check low stock and waste']
        : ['إيه هي خاصية Auto 86؟', 'إيه المشاكل والناقص في المخزن؟'],
    };
  }

  if (
    q.includes('طلبي') ||
    q.includes('مناديل') ||
    q.includes('مخزن') ||
    q.includes('شيف') ||
    q.includes('requisition') ||
    q.includes('storekeeper') ||
    q.includes('ناقص') ||
    q.includes('غير متوفر')
  ) {
    const reqCount = ctx.pendingRequisitionsCount ?? 0;
    const shortageCount = ctx.shortageLinesCount ?? 0;
    return {
      answer: isEn
        ? `Internal Department Requisitions (Live Status: ${reqCount} open voucher(s), ${shortageCount} out-of-stock line(s)):\n1. Chef / Bar / Pastry / Hall Manager (napkins, bathroom supplies, disposables) opens Auto Requisition — quantities auto-calculate from par levels.\n2. Edit quantities if needed and press "Send to Storekeeper".\n3. Storekeeper either Accepts in full, dispatches partial qty, or marks items "Not Available".\n4. Receiving department clicks "Confirm Receipt" — stock moves officially and shortages go straight into the Owner Report.`
        : `دورة طلبيات الإدارات للمخازن (الحالة الآن: ${reqCount} طلبية مفتوحة · ${shortageCount} صنف غير متوفر بالمخزن):\n1️⃣ الشيف العمومي / البار / الحلويات / مدير الصالة (مناديل، مستلزمات حمامات، ديسبيكس) بيفتح "طلبيات الإدارات" وبيلاقي الكميات مقترحة أوتوماتيك.\n2️⃣ يعدّل الكميات لو عايز ويضغط "إرسال سند للمخزن".\n3️⃣ أمين المخزن يشوف السند: يوافق عليه، أو يعدّل الكمية، أو يعلّم على الصنف إنه "غير متوفر (Not Available)".\n4️⃣ لما تخرج الطلبية توصل تلقائي للإدارة ويدوسوا "تأكيد الاستلام الفعلي"، والناقص يظهر فوراً في تقرير المالك!`,
      actionLinks: [
        { labelAr: 'فتح طلبيات الإدارات', labelEn: 'Open Requisitions', targetRoute: 'admin', targetTab: 'requisitions' },
        { labelAr: 'أرصدة المخازن', labelEn: 'Stock Balances', targetRoute: 'admin', targetTab: 'taklefy_cost' },
      ],
      suggestedFollowUps: isEn
        ? ['What issues exist right now?', 'How does Auto 86 work?']
        : ['الفرع عامل إيه وإيه المشاكل؟', 'إيه هي خاصية Auto 86؟'],
    };
  }

  if (q.includes('86') || q.includes('اختف') || q.includes('نفد') || q.includes('out of stock') || q.includes('override')) {
    const a86 = ctx.auto86Count ?? 0;
    return {
      answer: isEn
        ? `Auto 86 (Instant Out-of-Stock Protection): currently ${a86} dish alert(s).\n• Unlike cash, raw ingredients reserve immediately when an order reaches the kitchen (not at check closing).\n• The instant a core ingredient drops to zero/safety, the dish hides automatically from Soufra QR & Salaty POS.\n• Chef/Barman gets an alert and can tap "Approve Extra Orders" (e.g. +2 plates) so it re-opens strictly for that count, then locks again.`
        : `آلية الإخفاء التلقائي (Auto 86) — حالياً عندك ${a86} تنبيه صنف:\n• بعكس الفلوس (اللي بتزيد عند قفل الشيك)، الخامات بتتحجز أول ما الأوردر يروح المطبخ.\n• أول ما مكون أساسي يوصل صفر أو تحت حد الأمان، الطبق بيختفي أوتوماتيك من المنيو والكاشير.\n• الشيف أو البارمان بيوصله تنبيه وبيختار: "إيقاف الصنف" أو "موافق/تشغيل عدد إضافي" (مثلاً 2 أوردر) فيرجع يظهر للعدد ده بس ويتقفل بعدها لوحده.`,
      actionLinks: [
        { labelAr: 'شاشة Auto 86 والتجاوز', labelEn: 'Open Auto 86 Panel', targetRoute: 'admin', targetTab: 'taklefy_cost' },
        { labelAr: 'طلبيات الإدارات للمخزن', labelEn: 'Request Stock', targetRoute: 'admin', targetTab: 'requisitions' },
      ],
      suggestedFollowUps: isEn
        ? ['Check branch status & issues', 'Show Adaptive Setup']
        : ['الفرع عامل إيه وإيه المشاكل؟', 'معالج تكييف المنظومة'],
    };
  }

  if (q.includes('فندق') || q.includes('قرية') || q.includes('قريه') || q.includes('غرف') || q.includes('hotel') || q.includes('pms') || q.includes('usali') || q.includes('haccp') || q.includes('بوفيه') || q.includes('توصيل')) {
    const occ = ctx.hotelOccupiedRooms ?? 0;
    const tot = ctx.hotelTotalRooms ?? 0;
    return {
      answer: isEn
        ? `Hospitality Expansion Suite (Hotels, Resorts & Chains): ${tot > 0 ? `${occ}/${tot} rooms occupied.` : ''}\nIncludes Hotel PMS & Room Charge Folio, Banquets/Catering (Per Pax), Delivery Aggregators net profit calculator, HACCP/FIFO daily checks, Assets & Maintenance (linked to 6030), and USALI P&L (Food %, Beverage %, Prime Cost, 12% Service Charge & Tips Pool). Enable only what matches your scale inside Adaptive Setup.`
        : `منظومة الفنادق والقرى السياحية والسلاسل (${tot > 0 ? `الغرف المشغولة: ${occ}/${tot}` : 'جاهزة للتفعيل'}):\nبتشمل: إدارة الغرف وترحيل الفواتير عليها (PMS & Room Charge)، البوفيهات والحفلات (Per Pax)، عمولات منصات التوصيل وصافي ربح كل أوردر، سلامة الغذاء HACCP و FIFO، الأصول والصيانة (مربوطة بـ 6030)، وتقارير USALI و Prime Cost ورسوم الخدمة 12% وتوزيع الإكراميات.`,
      actionLinks: [
        { labelAr: 'فتح جناح الفنادق و USALI', labelEn: 'Open Hospitality Suite', targetRoute: 'admin', targetTab: 'hospitality_suite' },
        { labelAr: 'معالج تكييف المنظومة', labelEn: 'Adaptive Setup', targetRoute: 'admin', targetTab: 'adaptive_setup' },
      ],
      suggestedFollowUps: isEn
        ? ['What issues exist right now?', 'How do I start step by step?']
        : ['الفرع عامل إيه وإيه المشاكل؟', 'أبدأ منين خطوة بخطوة؟'],
    };
  }

  if (q.includes('مشاكل') || q.includes('الفرع عامل') || q.includes('عامل ايه') || q.includes('عامل إيه') || q.includes('تقرير') || q.includes('حالة') || q.includes('وضع') || q.includes('status') || q.includes('issues')) {
    const reqCount = ctx.pendingRequisitionsCount ?? 0;
    const shortageCount = ctx.shortageLinesCount ?? 0;
    const a86 = ctx.auto86Count ?? 0;
    const branches = ctx.branchCount ?? 1;
    return {
      answer: isEn
        ? `Live Executive Pulse for "${ctx.establishmentName}" (${branches} branch(es), preset: ${ctx.scalePreset || 'single_restaurant'}):\n• Revenue: ${Math.round(s.revenue).toLocaleString()} | Net Profit: ${Math.round(s.netProfit).toLocaleString()} | Food Cost: ${s.foodCostPct}%\n• Open Orders: ${ctx.openOrdersCount} | Net VAT Due: ${Math.round(s.netVat).toLocaleString()}\n• Alerts to act on:\n  - Low stock items: ${ctx.lowStockCount}\n  - Open requisitions: ${reqCount} (Shortages marked N/A: ${shortageCount})\n  - Auto 86 blocked dishes: ${a86}\n  - Logged waste entries: ${ctx.wasteLogsCount} (${Math.round(s.wasteTotal).toLocaleString()})`
        : `تقرير الحالة الحية لـ "${ctx.establishmentName}" (${branches} فرع · النمط: ${ctx.scalePreset || 'single_restaurant'}):\n• المبيعات: ${Math.round(s.revenue).toLocaleString()} | صافي الربح: ${Math.round(s.netProfit).toLocaleString()} | تكلفة الخامات: ${s.foodCostPct}%\n• الطلبات المفتوحة الآن: ${ctx.openOrdersCount} | صافي الضريبة المستحقة: ${Math.round(s.netVat).toLocaleString()}\n• المشاكل والتنبيهات التي تحتاج قرارك:\n  - أصناف وصلت حد الطلب: ${ctx.lowStockCount}\n  - طلبيات إدارات معلّقة: ${reqCount} (منها ${shortageCount} صنف غير متوفر بالمخزن)\n  - أطباق مخفية أو تحت مراقبة Auto 86: ${a86}\n  - الهدر المسجّل: ${ctx.wasteLogsCount} سجل بقيمة ${Math.round(s.wasteTotal).toLocaleString()}`,
      actionLinks: [
        { labelAr: 'لوحة القائد BI', labelEn: 'Al Qayed BI', targetRoute: 'admin', targetTab: 'alqayed_bi' },
        { labelAr: 'طلبيات الإدارات والنواقص', labelEn: 'Requisitions & Shortages', targetRoute: 'admin', targetTab: 'requisitions' },
        { labelAr: 'تكاليفي و Auto 86', labelEn: 'Taklefy & Auto 86', targetRoute: 'admin', targetTab: 'taklefy_cost' },
      ],
      suggestedFollowUps: isEn
        ? ['Cost controller playbook', 'Check Net VAT position', 'Start step-by-step guide']
        : ['أعمل إيه كمحاسب تكاليف؟', 'كم صافي الضريبة المستحقة الآن؟', 'أبدأ منين خطوة بخطوة؟'],
    };
  }

  return {
    answer: isEn
      ? `Tigo Executive Summary for ${ctx.establishmentName}: ${ctx.subscribedUnits.length} active unit(s), ${ctx.openOrdersCount} open order(s), Revenue ${Math.round(s.revenue).toLocaleString()}, Net Profit ${Math.round(s.netProfit).toLocaleString()}, Net VAT ${Math.round(s.netVat).toLocaleString()}, ${ctx.lowStockCount} low-stock alert(s), ${ctx.pendingRequisitionsCount ?? 0} pending requisition(s), and ${ctx.auto86Count ?? 0} Auto 86 alert(s).`
      : `ملخص تيجو السريع لـ "${ctx.establishmentName}": ${ctx.subscribedUnits.length} وحدة مفعلة، ${ctx.openOrdersCount} طلب مفتوح دلوقتي، مبيعات ${Math.round(s.revenue).toLocaleString()}، صافي ربح ${Math.round(s.netProfit).toLocaleString()}، صافي ضريبة ${Math.round(s.netVat).toLocaleString()}، ${ctx.lowStockCount} تنبيه مخزون، ${ctx.pendingRequisitionsCount ?? 0} طلبية إدارات، و${ctx.auto86Count ?? 0} تنبيه Auto 86.`,
    actionLinks: [
      { labelAr: 'أبدأ منين خطوة بخطوة؟', labelEn: 'Adaptive Setup', targetRoute: 'admin', targetTab: 'adaptive_setup' },
      { labelAr: 'لوحة القائد BI', labelEn: 'Al Qayed BI', targetRoute: 'admin', targetTab: 'alqayed_bi' },
      { labelAr: 'طلبيات الإدارات', labelEn: 'Requisitions', targetRoute: 'admin', targetTab: 'requisitions' },
    ],
    suggestedFollowUps: isEn
      ? ['How do I start step by step?', 'Check branch status & issues', 'Cost controller playbook']
      : ['أبدأ منين خطوة بخطوة؟', 'الفرع عامل إيه وإيه المشاكل؟', 'أعمل إيه كمحاسب تكاليف؟'],
  };
}

// =====================================================================
// MASTER BLUEPRINT V2: ADAPTIVE PRESETS, REASON CODES & AUTO 86 ENGINE
// =====================================================================

export const SCALE_PRESET_CONFIGS: Record<
  TygosScalePreset,
  {
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    blueprint: Omit<TygosOperatingBlueprint, 'operationalOwnerName' | 'setupCompletedAt'>;
  }
> = {
  micro_kiosk: {
    titleAr: 'عربية / قهوة بلدي / كشك سريع',
    titleEn: 'Street Cart / Micro Cafe / Kiosk',
    descAr: 'أبسط تشغيل ممكن: مخزن واحد، مطبخ مباشر، خصم تلقائي Backflushing، وخزينة كاشير واحدة فقط بدون تعقيد.',
    descEn: 'Ultra-simple mode: single store, direct kitchen, auto backflushing, single cashier drawer.',
    blueprint: {
      scalePreset: 'micro_kiosk',
      kitchenMode: 'single_direct',
      warehouseMode: 'single_store',
      recipeMode: 'backflushing',
      treasuryMode: 'cashier_only',
      enableAuto86: true,
      enableDepartmentRequisitions: false,
      enableHotelPms: false,
      enableCatering: false,
      enableAggregators: false,
      enableHaccp: false,
      enableAssets: false,
      enableUsali: false,
      enableServiceCharge12: false,
      approvalLimits: { smallVarianceMax: 200, mediumVarianceMax: 1000 },
    },
  },
  single_restaurant: {
    titleAr: 'مطعم / كافيه (فرع واحد)',
    titleEn: 'Single Restaurant / Cafe',
    descAr: 'توازن ذكي: مطبخ تجهيزات + تشغيل، مخازن فرعية، طلبيات الإدارات للمخزن، و Auto 86 مع 3 مستويات للخزائن.',
    descEn: 'Balanced control: prep & line kitchens, hierarchical stores, requisitions, and Auto 86.',
    blueprint: {
      scalePreset: 'single_restaurant',
      kitchenMode: 'prep_and_line',
      warehouseMode: 'hierarchical',
      recipeMode: 'backflushing',
      treasuryMode: 'three_tier',
      enableAuto86: true,
      enableDepartmentRequisitions: true,
      enableHotelPms: false,
      enableCatering: false,
      enableAggregators: true,
      enableHaccp: true,
      enableAssets: true,
      enableUsali: false,
      enableServiceCharge12: true,
      approvalLimits: { smallVarianceMax: 500, mediumVarianceMax: 3000 },
    },
  },
  multi_branch: {
    titleAr: 'سلسلة مطاعم / مطبخ مركزي',
    titleEn: 'Multi-Branch Chain / Central Commissary',
    descAr: 'مطبخ مركزي يموّن الفروع، أوامر إنتاج داخلية للتحضيرات، طلبيات آلية، خزينة رئيسية وفرعية، وعمولات توصيل.',
    descEn: 'Central commissary, production orders for sub-recipes, automated requisitions, HQ/branch safes.',
    blueprint: {
      scalePreset: 'multi_branch',
      kitchenMode: 'central_commissary',
      warehouseMode: 'hierarchical',
      recipeMode: 'production_orders',
      treasuryMode: 'three_tier',
      enableAuto86: true,
      enableDepartmentRequisitions: true,
      enableHotelPms: false,
      enableCatering: true,
      enableAggregators: true,
      enableHaccp: true,
      enableAssets: true,
      enableUsali: true,
      enableServiceCharge12: true,
      approvalLimits: { smallVarianceMax: 1000, mediumVarianceMax: 5000 },
    },
  },
  hotel_resort: {
    titleAr: 'فندق 7 نجوم / قرية سياحية',
    titleEn: '7-Star Hotel / Resort Complex',
    descAr: 'تشغيل مؤسسي كامل: كل المحاور + PMS الغرف والـ Room Charge، البوفيهات Per Pax، HACCP، الأصول، و USALI P&L.',
    descEn: 'Full enterprise suite: PMS & Room Charge, Banquets Per Pax, Aggregators, HACCP, Assets & USALI.',
    blueprint: {
      scalePreset: 'hotel_resort',
      kitchenMode: 'central_commissary',
      warehouseMode: 'hierarchical',
      recipeMode: 'production_orders',
      treasuryMode: 'three_tier',
      enableAuto86: true,
      enableDepartmentRequisitions: true,
      enableHotelPms: true,
      enableCatering: true,
      enableAggregators: true,
      enableHaccp: true,
      enableAssets: true,
      enableUsali: true,
      enableServiceCharge12: true,
      approvalLimits: { smallVarianceMax: 2500, mediumVarianceMax: 15000 },
    },
  },
};

export const DEFAULT_STANDARD_REASON_CODES: TygosReasonCode[] = [
  { id: 'rc_trim', code: 'WST-TRIM', category: 'waste', labelAr: 'فقد تشذيب وتجهيز طبيعي', labelEn: 'Normal Prep Trim Loss', isSystem: true },
  { id: 'rc_spoil', code: 'WST-SPOIL', category: 'waste', labelAr: 'تلف تبريد / تخزين', labelEn: 'Cold Chain / Spoilage', isSystem: true },
  { id: 'rc_exp', code: 'WST-EXP', category: 'waste', labelAr: 'انتهاء صلاحية (FEFO)', labelEn: 'Expired (FEFO)', isSystem: true },
  { id: 'rc_mistake', code: 'WST-KIT', category: 'waste', labelAr: 'خطأ تحضير / إعادة طبق', labelEn: 'Kitchen Mistake / Remake', isSystem: true },
  { id: 'rc_overp', code: 'VAR-PORT', category: 'variance', labelAr: 'زيادة جرامات / سكب حر', labelEn: 'Over-Portioning / Free Pour', isSystem: true },
  { id: 'rc_count', code: 'VAR-CNT', category: 'variance', labelAr: 'خطأ عد وجرد دوري', labelEn: 'Stocktake Counting Error', isSystem: true },
  { id: 'rc_guest', code: 'DSC-VIP', category: 'discount', labelAr: 'ضيافة / تعويض عميل', labelEn: 'Guest Recovery / Comp', isSystem: true },
  { id: 'rc_void', code: 'VOD-ORD', category: 'void', labelAr: 'إلغاء أوردر قبل التحضير', labelEn: 'Pre-Prep Void', isSystem: true },
];

/**
 * Auto 86 Engine — Reserves ingredients at ORDER DISPATCH (pending/preparing),
 * NOT at check closing, and surfaces dishes whose blocking ingredient hits 0.
 */
export function computeAuto86Alerts(params: {
  recipes: TygosRecipe[];
  inventoryItems: TygosInventoryItem[];
  openOrders: Order[];
  overrides: Record<string, TygosAuto86Override>;
}): TygosAuto86Alert[] {
  const { recipes, inventoryItems, openOrders, overrides } = params;

  // Aggregate reserved quantities from active kitchen/floor orders (pending/preparing)
  const reservedMap = new Map<string, number>();
  for (const ord of openOrders) {
    if (ord.status !== 'pending' && ord.status !== 'preparing') continue;
    for (const line of ord.items) {
      const matched = recipes.find(
        (r) =>
          (r.menuItemId && r.menuItemId === line.menuItemId) ||
          r.nameAr.trim().toLowerCase() === line.nameAr.trim().toLowerCase(),
      );
      if (!matched) continue;
      const yieldDiv = Math.max(1, matched.yieldServings || 1);
      for (const ing of matched.ingredients) {
        const inv = inventoryItems.find((i) => i.id === ing.inventoryItemId);
        if (!inv) continue;
        const baseQty = convertUnitQuantity((ing.quantity * line.quantity) / yieldDiv, ing.unit, inv.baseUnit);
        const effQty = baseQty * computeWasteYieldFactor(ing.wastePercent);
        reservedMap.set(inv.id, (reservedMap.get(inv.id) || 0) + effQty);
      }
    }
  }

  const alerts: TygosAuto86Alert[] = [];
  for (const rec of recipes) {
    if (!rec.ingredients.length) continue;
    const yieldDiv = Math.max(1, rec.yieldServings || 1);
    for (const ing of rec.ingredients) {
      const inv = inventoryItems.find((i) => i.id === ing.inventoryItemId);
      if (!inv) continue;
      const perServingNeeded =
        convertUnitQuantity(ing.quantity / yieldDiv, ing.unit, inv.baseUnit) *
        computeWasteYieldFactor(ing.wastePercent);
      const reservedQty = Number((reservedMap.get(inv.id) || 0).toFixed(3));
      const availableAfterReserve = Number((inv.currentStock - reservedQty).toFixed(3));
      if (availableAfterReserve < perServingNeeded || availableAfterReserve <= 0) {
        const menuKey = rec.menuItemId || rec.id;
        const ov = overrides[menuKey];
        const hasOverride = Boolean(ov && ov.remainingOrders > 0);
        alerts.push({
          menuItemId: menuKey,
          menuItemNameAr: rec.nameAr,
          menuItemNameEn: rec.nameEn,
          blockingItemId: inv.id,
          blockingItemNameAr: inv.nameAr,
          blockingItemNameEn: inv.nameEn,
          currentStock: Number(inv.currentStock.toFixed(3)),
          reservedQty,
          availableAfterReserve,
          unit: inv.baseUnit,
          status: hasOverride ? 'override_active' : 'blocked',
          overrideRemaining: hasOverride ? ov.remainingOrders : undefined,
          approvedBy: hasOverride ? ov.approvedBy : undefined,
        });
        break;
      }
    }
  }
  return alerts;
}

