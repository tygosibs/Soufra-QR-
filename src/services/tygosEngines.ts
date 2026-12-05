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
  TygosInventoryItem,
  TygosPurchaseOrder,
  TygosRecipe,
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
  if (from === 'g' && to === 'kg') return qty / 1000;
  if (from === 'kg' && to === 'g') return qty * 1000;
  if (from === 'ml' && to === 'l') return qty / 1000;
  if (from === 'l' && to === 'ml') return qty * 1000;
  if (from === 'pack' && to === 'pcs') return qty * 12;
  if (from === 'pcs' && to === 'pack') return qty / 12;
  if (from === 'box' && to === 'pack') return qty * 10;
  if (from === 'pack' && to === 'box') return qty / 10;
  return qty;
}

export interface RecipeTrueCostBreakdown {
  ingredientCostPerServing: number;
  wasteAdjustedIngredientCost: number;
  prepLaborPerServing: number;
  packagingPerServing: number;
  overheadPerServing: number;
  trueProductCost: number;
  grossMargin: number;
  foodCostPercent: number;
  trueCostPercent: number;
}

export function calculateRecipeTrueCost(
  recipe: TygosRecipe,
  inventoryItems: TygosInventoryItem[],
): RecipeTrueCostBreakdown {
  let rawSum = 0;
  let wasteSum = 0;
  const yieldDiv = Math.max(1, recipe.yieldServings || 1);

  for (const ing of recipe.ingredients) {
    const inv = inventoryItems.find((i) => i.id === ing.inventoryItemId);
    if (!inv) continue;
    const baseQty = convertUnitQuantity(ing.quantity, ing.unit, inv.baseUnit);
    const rawLine = baseQty * inv.weightedAvgCost;
    const wasteMult = 1 + Math.max(0, ing.wastePercent || 0) / 100;
    rawSum += rawLine;
    wasteSum += rawLine * wasteMult;
  }

  const ingredientCostPerServing = Number((rawSum / yieldDiv).toFixed(2));
  const wasteAdjustedIngredientCost = Number((wasteSum / yieldDiv).toFixed(2));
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
  const price = Math.max(0.01, recipe.sellingPrice || 0);
  const grossMargin = Number((recipe.sellingPrice - trueProductCost).toFixed(2));
  const foodCostPercent = Number(((wasteAdjustedIngredientCost / price) * 100).toFixed(1));
  const trueCostPercent = Number(((trueProductCost / price) * 100).toFixed(1));

  return {
    ingredientCostPerServing,
    wasteAdjustedIngredientCost,
    prepLaborPerServing,
    packagingPerServing,
    overheadPerServing,
    trueProductCost,
    grossMargin,
    foodCostPercent,
    trueCostPercent,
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
): { variancePercent: number; status: 'normal' | 'warning' | 'spike' } {
  const line = po.lines.find((l) => l.inventoryItemId === item.id);
  if (!line || item.weightedAvgCost <= 0) {
    return { variancePercent: 0, status: 'normal' };
  }
  const pct = Number((((line.unitCost - item.weightedAvgCost) / item.weightedAvgCost) * 100).toFixed(1));
  if (pct >= 8) return { variancePercent: pct, status: 'spike' };
  if (pct >= 3) return { variancePercent: pct, status: 'warning' };
  return { variancePercent: pct, status: 'normal' };
}

export interface VarianceAuditRow {
  itemId: string;
  itemNameAr: string;
  itemNameEn: string;
  unit: MeasureUnit;
  theoreticalUsed: number;
  actualUsed: number;
  varianceQty: number;
  varianceCost: number;
  topCauseAr: string;
  topCauseEn: string;
}

export function evaluateTheoreticalVsActual(
  items: TygosInventoryItem[],
  wasteTotalValue: number,
): VarianceAuditRow[] {
  return items.slice(0, 5).map((item, idx) => {
    const theo = Number((12 + idx * 4.5).toFixed(2));
    const mult = idx === 2 ? 1.19 : idx === 5 ? 1.16 : idx === 0 ? 1.09 : 1.03;
    const actual = Number((theo * mult).toFixed(2));
    const diff = Number((actual - theo).toFixed(2));
    const diffCost = Number((diff * item.weightedAvgCost + (idx === 0 ? wasteTotalValue * 0.15 : 0)).toFixed(2));
    const causePair =
      idx === 2
        ? { ar: 'تجاوز الجرامات في تحضير البيتزا', en: 'Cheese portion drift on pizza line' }
        : idx === 5
          ? { ar: 'سكب حر بالبار بدون مكيال معياري', en: 'Free-pouring without calibrated jigger' }
          : idx === 0
            ? { ar: 'فقد التنظيف والتشذيب الزائد', en: 'High butcher trim loss' }
            : { ar: 'ضمن هامش التسامح التشغيلي (<4%)', en: 'Within normal operating tolerance (<4%)' };
    return {
      itemId: item.id,
      itemNameAr: item.nameAr,
      itemNameEn: item.nameEn,
      unit: item.baseUnit,
      theoreticalUsed: theo,
      actualUsed: actual,
      varianceQty: diff,
      varianceCost: diffCost,
      topCauseAr: causePair.ar,
      topCauseEn: causePair.en,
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

  return {
    answer: isEn
      ? `Tigo Executive Summary for ${ctx.establishmentName}: ${ctx.subscribedUnits.length} active unit(s), ${ctx.openOrdersCount} open order(s), Revenue ${Math.round(s.revenue).toLocaleString()}, Net Profit ${Math.round(s.netProfit).toLocaleString()}, Net VAT ${Math.round(s.netVat).toLocaleString()}, and ${ctx.lowStockCount} low-stock alert(s).`
      : `ملخص تيجو السريع لـ "${ctx.establishmentName}": ${ctx.subscribedUnits.length} وحدة مفعلة، ${ctx.openOrdersCount} طلب مفتوح دلوقتي، مبيعات ${Math.round(s.revenue).toLocaleString()}، صافي ربح ${Math.round(s.netProfit).toLocaleString()}، صافي ضريبة ${Math.round(s.netVat).toLocaleString()}، و${ctx.lowStockCount} تنبيه مخزون.`,
    actionLinks: [
      { labelAr: 'لوحة القائد BI', labelEn: 'Al Qayed BI', targetRoute: 'admin', targetTab: 'alqayed_bi' },
      { labelAr: 'كيان ERP الشامل', labelEn: 'Kayan Unified ERP', targetRoute: 'admin', targetTab: 'kayan_erp' },
    ],
    suggestedFollowUps: isEn
      ? ['What is my profit and food cost?', 'Check low stock and waste', 'Show all 8 module links']
      : ['ملخص الربح ونسبة تكلفة الطعام؟', 'نواقص المخزون والهدر الآن؟', 'إيه روابط الوحدات الـ 8؟'],
  };
}
