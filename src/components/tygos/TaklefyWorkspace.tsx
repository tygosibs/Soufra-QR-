import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Calculator,
  CheckCircle2,
  ChefHat,
  FileDown,
  PackagePlus,
  Plus,
  Printer,
  Scale,
  Sliders,
  Trash2,
  Truck,
  Warehouse,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import { exportStructuredPdfReport, printStructuredA4Report } from '../../lib/pdfReportExporter';
import {
  DEFAULT_COST_SIMULATION,
  MEASURE_UNITS_META,
  calculateRecipeTrueCost,
  convertUnitQuantity,
  evaluatePurchasePriceVariance,
  evaluateTheoreticalVsActual,
  runCostSimulation,
} from '../../services/tygosEngines';
import type { CostSimulationScenario, MeasureUnit, TygosRecipe, TygosWasteLog } from '../../types/tygos';

type TaklefySubTab = 'inventory' | 'purchasing' | 'recipes' | 'variance' | 'simulator';

export function TaklefyWorkspace() {
  const { lang, activeRestaurant, activeStaffUser, menuItems } = useApp();
  const {
    warehouses,
    inventoryItems,
    transfers,
    wasteLogs,
    recipes,
    suppliers,
    purchaseOrders,
    financialSummary,
    addInventoryItem,
    transferStock,
    logWaste,
    saveRecipe,
    addSupplier,
    createAndReceivePo,
    markPoReceived,
  } = useTygos();

  const isEn = lang === 'en';
  const currency = activeRestaurant.currency || (isEn ? 'EGP' : 'ج.م');

  const [subTab, setSubTab] = useState<TaklefySubTab>('inventory');

  // Unit Converter state
  const [convQty, setConvQty] = useState(2.5);
  const [convFrom, setConvFrom] = useState<MeasureUnit>('kg');
  const [convTo, setConvTo] = useState<MeasureUnit>('g');

  // Add raw material form
  const [newSku, setNewSku] = useState('');
  const [newNameAr, setNewNameAr] = useState('');
  const [newCategory, setNewCategory] = useState('خامات ومكونات');
  const [newUnit, setNewUnit] = useState<MeasureUnit>('kg');
  const [newWhId, setNewWhId] = useState(warehouses[0]?.id || '');
  const [newStock, setNewStock] = useState(20);
  const [newMinAlert, setNewMinAlert] = useState(8);
  const [newAvgCost, setNewAvgCost] = useState(140);

  // Stock Transfer form
  const [trItemId, setTrItemId] = useState(inventoryItems[0]?.id || '');
  const [trFromWh, setTrFromWh] = useState(warehouses[0]?.id || '');
  const [trToWh, setTrToWh] = useState(warehouses[1]?.id || warehouses[0]?.id || '');
  const [trQty, setTrQty] = useState(5);
  const [trNotes, setTrNotes] = useState('');

  // Purchasing / Supplier state
  const [supName, setSupName] = useState('');
  const [supCategory, setSupCategory] = useState('أغذية طازجة');
  const [supPhone, setSupPhone] = useState('');
  const [poSupId, setPoSupId] = useState(suppliers[0]?.id || '');
  const [poWhId, setPoWhId] = useState(warehouses[0]?.id || '');
  const [poItemId, setPoItemId] = useState(inventoryItems[0]?.id || '');
  const [poQty, setPoQty] = useState(10);
  const [poCost, setPoCost] = useState(inventoryItems[0]?.weightedAvgCost || 100);
  const [poReceiveNow, setPoReceiveNow] = useState(true);

  // Recipe BOM Builder
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(recipes[0]?.id || '');
  const [newRecNameAr, setNewRecNameAr] = useState('');
  const [newRecPrice, setNewRecPrice] = useState(185);
  const [newRecPrepLabor, setNewRecPrepLabor] = useState(14);
  const [newRecPack, setNewRecPack] = useState(7);
  const [newRecOverhead, setNewRecOverhead] = useState(11);
  const [newRecIngId, setNewRecIngId] = useState(inventoryItems[0]?.id || '');
  const [newRecIngQty, setNewRecIngQty] = useState(200);
  const [newRecIngUnit, setNewRecIngUnit] = useState<MeasureUnit>('g');
  const [newRecIngWaste, setNewRecIngWaste] = useState(4);

  // Waste Log
  const [wasteItemId, setWasteItemId] = useState(inventoryItems[0]?.id || '');
  const [wasteQty, setWasteQty] = useState(1.2);
  const [wasteReason, setWasteReason] = useState<TygosWasteLog['reason']>('prep_trim');
  const [wasteNote, setWasteNote] = useState('');

  // What-If Simulator
  const [scenario, setScenario] = useState<CostSimulationScenario>(DEFAULT_COST_SIMULATION);

  const selectedRecipe = useMemo(
    () => recipes.find((r) => r.id === selectedRecipeId) || recipes[0],
    [recipes, selectedRecipeId],
  );

  const selectedRecipeBreakdown = useMemo(
    () => (selectedRecipe ? calculateRecipeTrueCost(selectedRecipe, inventoryItems) : null),
    [selectedRecipe, inventoryItems],
  );

  const varianceRows = useMemo(
    () => evaluateTheoreticalVsActual(inventoryItems, financialSummary.wasteTotal),
    [inventoryItems, financialSummary.wasteTotal],
  );

  const simResult = useMemo(
    () =>
      runCostSimulation(scenario, {
        revenue: financialSummary.revenue || 120000,
        cogs: financialSummary.cogs || 36000,
        opex: financialSummary.laborTotal + financialSummary.overheadTotal || 42000,
        waste: financialSummary.wasteTotal || 3200,
      }),
    [scenario, financialSummary],
  );

  const totalInventoryValuation = useMemo(
    () =>
      inventoryItems.reduce((sum, item) => sum + item.currentStock * item.weightedAvgCost, 0),
    [inventoryItems],
  );

  const convertedOutput = convertUnitQuantity(convQty, convFrom, convTo);

  const handleAddInventoryItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNameAr.trim()) return;
    addInventoryItem({
      sku: newSku.trim() || `RM-${Date.now().toString().slice(-4)}`,
      nameAr: newNameAr.trim(),
      nameEn: newNameAr.trim(),
      category: newCategory,
      baseUnit: newUnit,
      warehouseId: newWhId || warehouses[0]?.id || '',
      currentStock: Number(newStock) || 0,
      minStockAlert: Number(newMinAlert) || 0,
      weightedAvgCost: Number(newAvgCost) || 0,
    });
    setNewSku('');
    setNewNameAr('');
  };

  const handleTransferStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trItemId || !trFromWh || !trToWh || trFromWh === trToWh || trQty <= 0) return;
    transferStock({
      fromWarehouseId: trFromWh,
      toWarehouseId: trToWh,
      itemId: trItemId,
      quantity: Number(trQty),
      notes: trNotes,
    });
    setTrNotes('');
  };

  const handleCreateSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    addSupplier({
      nameAr: supName.trim(),
      nameEn: supName.trim(),
      category: supCategory,
      phone: supPhone.trim() || '01000000000',
      paymentTermsDays: 14,
    });
    setSupName('');
    setSupPhone('');
  };

  const handleCreatePo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!poSupId || !poItemId || poQty <= 0) return;
    createAndReceivePo({
      supplierId: poSupId,
      warehouseId: poWhId || warehouses[0]?.id || '',
      inventoryItemId: poItemId,
      quantity: Number(poQty),
      unitCost: Number(poCost),
      receiveNow: poReceiveNow,
    });
  };

  const handleAddIngredientToSelectedRecipe = () => {
    if (!selectedRecipe || !newRecIngId || newRecIngQty <= 0) return;
    const updatedIngredients = [
      ...selectedRecipe.ingredients.filter((i) => i.inventoryItemId !== newRecIngId),
      {
        inventoryItemId: newRecIngId,
        quantity: Number(newRecIngQty),
        unit: newRecIngUnit,
        wastePercent: Number(newRecIngWaste) || 0,
      },
    ];
    const draft: TygosRecipe = { ...selectedRecipe, ingredients: updatedIngredients };
    const breakdown = calculateRecipeTrueCost(draft, inventoryItems);
    const nextVersionNumber = (selectedRecipe.versions?.length || 0) + 1;
    saveRecipe({
      ...draft,
      versions: [
        {
          version: nextVersionNumber,
          createdAt: new Date().toISOString(),
          trueUnitCost: breakdown.trueProductCost,
          sellingPrice: draft.sellingPrice,
          foodCostPercent: breakdown.foodCostPercent,
          notes: isEn ? 'BOM ingredient update' : 'تحديث مكونات الوصفة المعيارية',
        },
        ...(selectedRecipe.versions || []),
      ],
    });
  };

  const handleCreateRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRecNameAr.trim()) return;
    const matchedMenu = menuItems.find((m) => m.nameAr === newRecNameAr.trim());
    const newRecipe: TygosRecipe = {
      id: `rec_${Date.now()}`,
      restaurantId: activeRestaurant.id,
      menuItemId: matchedMenu?.id,
      nameAr: newRecNameAr.trim(),
      nameEn: newRecNameAr.trim(),
      yieldServings: 1,
      sellingPrice: Number(newRecPrice) || 100,
      prepLaborPerUnit: Number(newRecPrepLabor) || 0,
      packagingPerUnit: Number(newRecPack) || 0,
      overheadPerUnit: Number(newRecOverhead) || 0,
      ingredients: newRecIngId
        ? [
            {
              inventoryItemId: newRecIngId,
              quantity: Number(newRecIngQty) || 150,
              unit: newRecIngUnit,
              wastePercent: Number(newRecIngWaste) || 3,
            },
          ]
        : [],
      versions: [],
    };
    const breakdown = calculateRecipeTrueCost(newRecipe, inventoryItems);
    newRecipe.versions = [
      {
        version: 1,
        createdAt: new Date().toISOString(),
        trueUnitCost: breakdown.trueProductCost,
        sellingPrice: newRecipe.sellingPrice,
        foodCostPercent: breakdown.foodCostPercent,
        notes: isEn ? 'Initial BOM baseline' : 'الإصدار التأسيسي للوصفة',
      },
    ];
    saveRecipe(newRecipe);
    setSelectedRecipeId(newRecipe.id);
    setNewRecNameAr('');
  };

  const handleRecordWaste = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wasteItemId || wasteQty <= 0) return;
    logWaste({
      itemId: wasteItemId,
      quantity: Number(wasteQty),
      reason: wasteReason,
      notes: wasteNote.trim() || (isEn ? 'Logged from Taklefy lab' : 'مسجل من وحدة تكاليفي'),
      recordedBy: activeStaffUser?.name || (isEn ? 'Operations Manager' : 'مدير التشغيل'),
    });
    setWasteNote('');
  };

  const subTabs: Array<{ id: TaklefySubTab; step: number; labelAr: string; labelEn: string; icon: typeof Warehouse }> = [
    { id: 'inventory', step: 1, labelAr: '١. المخازن والتحويلات', labelEn: '1. Stock & Units', icon: Warehouse },
    { id: 'purchasing', step: 2, labelAr: '٢. المشتريات والموردون', labelEn: '2. PO & Suppliers', icon: Truck },
    { id: 'recipes', step: 3, labelAr: '٣. الوصفات BOM والتكلفة', labelEn: '3. True Cost BOM', icon: ChefHat },
    { id: 'variance', step: 4, labelAr: '٤. النظري مقابل الفعلي والهدر', labelEn: '4. Variance & Waste', icon: Scale },
    { id: 'simulator', step: 5, labelAr: '٥. محاكي التسعير والربح', labelEn: '5. Cost Simulator', icon: Sliders },
  ];

  return (
    <div className="space-y-6 overflow-x-clip">
      {/* Header Summary Strip */}
      <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-extrabold text-[#0EA5E9]">
              {isEn ? 'Taklefy · Unit 03 Inventory & Cost Control' : 'تكاليفي · المخازن والمشتريات وتكلفة الأكل'}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0E1B3D] dark:text-white mt-1">
              {isEn ? 'True Cost Control, Recipe BOM & Variance Audit' : 'مخازنك ومشترياتك وتكلفة كل طبق لحظة بلحظة'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              {isEn
                ? 'Synced live with Salaty POS & Hesabaty Ledger: every settled order deducts recipe ingredients automatically.'
                : 'مربوط تلقائياً مع الكاشير والحسابات: أي أوردر يتقفل يتخصم من المخزن وتتحسب تكلفته فوراً.'}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-3 no-print">
              <button
                type="button"
                onClick={() =>
                  exportStructuredPdfReport({
                    title: isEn ? 'Taklefy Stock Valuation & Cost Report' : 'تقرير تكاليفي لجرد المخزون وتكلفة الأطباق',
                    subtitle: `${inventoryItems.length} ${isEn ? 'Raw Items' : 'صنف خام'} · ${recipes.length} ${isEn ? 'Recipes' : 'وصفة'}`,
                    establishmentName: isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr,
                    lang,
                    metrics: [
                      { label: isEn ? 'Stock Value' : 'قيمة المخزن', value: `${Math.round(totalInventoryValuation)} ${currency}` },
                      { label: isEn ? 'Food Cost %' : 'نسبة الخامات', value: `${financialSummary.foodCostPct}%` },
                      { label: isEn ? 'Low Stock' : 'نواقص', value: String(financialSummary.lowStockCount) },
                      { label: isEn ? 'Waste' : 'الهدر', value: `${Math.round(financialSummary.wasteTotal)} ${currency}` },
                    ],
                    columns: [isEn ? 'SKU' : 'الكود', isEn ? 'Material' : 'الصنف', isEn ? 'Stock' : 'الرصيد', isEn ? 'Avg Cost' : 'متوسط السعر'],
                    rows: inventoryItems.map((i) => [i.sku, isEn ? i.nameEn : i.nameAr, `${i.currentStock} ${i.baseUnit}`, `${i.weightedAvgCost} ${currency}`]),
                    filenamePrefix: 'tygos-taklefy-a4',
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
                    title: isEn ? 'Taklefy Stock Valuation & Cost Report' : 'تقرير تكاليفي لجرد المخزون وتكلفة الأطباق',
                    subtitle: `${inventoryItems.length} ${isEn ? 'Raw Items' : 'صنف خام'} · ${recipes.length} ${isEn ? 'Recipes' : 'وصفة'}`,
                    establishmentName: isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr,
                    lang,
                    metrics: [
                      { label: isEn ? 'Stock Value' : 'قيمة المخزن', value: `${Math.round(totalInventoryValuation)} ${currency}` },
                      { label: isEn ? 'Food Cost %' : 'نسبة الخامات', value: `${financialSummary.foodCostPct}%` },
                      { label: isEn ? 'Low Stock' : 'نواقص', value: String(financialSummary.lowStockCount) },
                      { label: isEn ? 'Waste' : 'الهدر', value: `${Math.round(financialSummary.wasteTotal)} ${currency}` },
                    ],
                    columns: [isEn ? 'SKU' : 'الكود', isEn ? 'Material' : 'الصنف', isEn ? 'Stock' : 'الرصيد', isEn ? 'Avg Cost' : 'متوسط السعر'],
                    rows: inventoryItems.map((i) => [i.sku, isEn ? i.nameEn : i.nameAr, `${i.currentStock} ${i.baseUnit}`, `${i.weightedAvgCost} ${currency}`]),
                  })
                }
                className="px-3.5 py-2 rounded-xl border border-[#D8CBB4] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-extrabold inline-flex items-center gap-1.5 hover:border-[#E8833A]"
              >
                <Printer className="w-3.5 h-3.5 text-[#E8833A]" />
                <span>{isEn ? 'Print A4' : 'طباعة A4'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-start">
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isEn ? 'Stock Valuation' : 'قيمة المخزون الحالية'}
              </div>
              <div className="text-sm sm:text-base font-extrabold text-[#0E1B3D] dark:text-white tabular-nums">
                {Math.round(totalInventoryValuation).toLocaleString()} {currency}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isEn ? 'Food Cost %' : 'نسبة تكلفة الخامات'}
              </div>
              <div className="text-sm sm:text-base font-extrabold text-[#0EA5E9] tabular-nums">
                {financialSummary.foodCostPct}%
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isEn ? 'Low Stock Alerts' : 'تنبيهات حد الطلب'}
              </div>
              <div className="text-sm sm:text-base font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                {financialSummary.lowStockCount}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isEn ? 'Tracked Waste' : 'إجمالي الهدر المسجل'}
              </div>
              <div className="text-sm sm:text-base font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                {Math.round(financialSummary.wasteTotal).toLocaleString()} {currency}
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
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-[#E6D9C3] dark:border-slate-700 hover:bg-[#F3EBDD] dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{isEn ? t.labelEn : t.labelAr}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: INVENTORY, UNIT CONVERTER & WAREHOUSE TRANSFERS */}
      {subTab === 'inventory' && (
        <div className="space-y-6">
          {/* Interactive Metric Unit Converter + Add Item */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                <Calculator className="w-4 h-4 text-[#0EA5E9]" />
                <span>{isEn ? 'Live Measurement Unit Converter' : 'محول وحدات القياس والمعايرة الفوري'}</span>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <input
                  type="number"
                  step="0.01"
                  value={convQty}
                  onChange={(e) => setConvQty(Number(e.target.value) || 0)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white tabular-nums"
                />
                <select
                  value={convFrom}
                  onChange={(e) => setConvFrom(e.target.value as MeasureUnit)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                >
                  {MEASURE_UNITS_META.map((u) => (
                    <option key={u.unit} value={u.unit}>
                      {isEn ? u.en : u.ar}
                    </option>
                  ))}
                </select>
                <select
                  value={convTo}
                  onChange={(e) => setConvTo(e.target.value as MeasureUnit)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                >
                  {MEASURE_UNITS_META.map((u) => (
                    <option key={u.unit} value={u.unit}>
                      {isEn ? u.en : u.ar}
                    </option>
                  ))}
                </select>
              </div>
              <div className="rounded-xl bg-[#FAF6EE] dark:bg-slate-800 border border-[#E6D9C3] dark:border-slate-700 px-4 py-3 flex items-center justify-between text-xs font-bold">
                <span className="text-slate-600 dark:text-slate-300">
                  {convQty} {convFrom} =
                </span>
                <span className="text-base font-extrabold text-[#0E1B3D] dark:text-[#FDBA74] tabular-nums">
                  {Number(convertedOutput.toFixed(4)).toLocaleString()} {convTo}
                </span>
              </div>

              {/* Warehouse Inter-Store Transfer */}
              <form onSubmit={handleTransferStock} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                  <ArrowRightLeft className="w-4 h-4 text-[#E8833A]" />
                  <span>{isEn ? 'Transfer Between Warehouses' : 'تحويل خامات بين المخازن'}</span>
                </div>
                <select
                  value={trItemId}
                  onChange={(e) => setTrItemId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                >
                  {inventoryItems.map((i) => (
                    <option key={i.id} value={i.id}>
                      {isEn ? i.nameEn : i.nameAr} ({i.currentStock} {i.baseUnit})
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={trFromWh}
                    onChange={(e) => setTrFromWh(e.target.value)}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-[#0E1B3D] dark:text-white"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {isEn ? w.nameEn : w.nameAr}
                      </option>
                    ))}
                  </select>
                  <select
                    value={trToWh}
                    onChange={(e) => setTrToWh(e.target.value)}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-[#0E1B3D] dark:text-white"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {isEn ? w.nameEn : w.nameAr}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.5"
                    value={trQty}
                    onChange={(e) => setTrQty(Number(e.target.value) || 0)}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold hover:opacity-90"
                >
                  {isEn ? 'Execute Stock Transfer' : 'تنفيذ التحويل المخزني'}
                </button>
              </form>
            </div>

            {/* Add Raw Material Form */}
            <form
              onSubmit={handleAddInventoryItem}
              className="xl:col-span-7 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                <PackagePlus className="w-4 h-4 text-[#10B981]" />
                <span>{isEn ? 'Register Raw Material Card' : 'إضافة بطاقة مادة خام جديدة'}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {isEn ? 'Material Name' : 'اسم الصنف الخام'}
                  </label>
                  <input
                    type="text"
                    value={newNameAr}
                    onChange={(e) => setNewNameAr(e.target.value)}
                    placeholder={isEn ? 'e.g. Fresh Salmon Fillet' : 'مثال: فيليه سلمون طازج'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">SKU</label>
                  <input
                    type="text"
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value)}
                    placeholder="RM-SLM-09"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-[#0E1B3D] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {isEn ? 'Category' : 'التصنيف'}
                  </label>
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {isEn ? 'Base Unit' : 'وحدة القياس الأساسية'}
                  </label>
                  <select
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value as MeasureUnit)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                  >
                    {MEASURE_UNITS_META.map((u) => (
                      <option key={u.unit} value={u.unit}>
                        {isEn ? u.en : u.ar}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {isEn ? 'Warehouse' : 'المخزن'}
                  </label>
                  <select
                    value={newWhId}
                    onChange={(e) => setNewWhId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {isEn ? w.nameEn : w.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">
                      {isEn ? 'Qty' : 'الرصيد'}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={newStock}
                      onChange={(e) => setNewStock(Number(e.target.value) || 0)}
                      className="w-full px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">
                      {isEn ? 'Min' : 'حد الطلب'}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={newMinAlert}
                      onChange={(e) => setNewMinAlert(Number(e.target.value) || 0)}
                      className="w-full px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">
                      {isEn ? 'Unit Cost' : 'متوسط السعر'}
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={newAvgCost}
                      onChange={(e) => setNewAvgCost(Number(e.target.value) || 0)}
                      className="w-full px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                    />
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn
                    ? 'Weighted average cost updates automatically upon every Goods Receipt Note.'
                    : 'يتم تحديث متوسط التكلفة المرجح تلقائياً مع كل إذن استلام مشتريات.'}
                </p>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-[#0EA5E9] text-white text-xs font-extrabold hover:opacity-90 shrink-0 inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isEn ? 'Save Material' : 'حفظ المادة الخام'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Live Raw Materials Balance Table */}
          <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Live Stock & Weighted Average Valuation' : 'أرصدة المخازن ومتوسط التكلفة المرجح اللحظي'}
              </div>
              {transfers.length > 0 && (
                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {isEn ? `Recent transfers: ${transfers.length}` : `التحويلات المنفذة: ${transfers.length}`}
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-[#FAF6EE] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-extrabold">
                  <tr>
                    <th className="px-4 py-3 text-start">SKU</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Raw Material' : 'المادة الخام'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Warehouse' : 'المخزن'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Current Stock' : 'الرصيد الفعلي'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Weighted Avg' : 'المتوسط المرجح'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Last PO' : 'آخر شراء'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Total Value' : 'القيمة الإجمالية'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Status' : 'الحالة'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {inventoryItems.map((item) => {
                    const wh = warehouses.find((w) => w.id === item.warehouseId);
                    const low = item.currentStock <= item.minStockAlert;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-mono text-slate-500">{item.sku}</td>
                        <td className="px-4 py-3 font-bold text-[#0E1B3D] dark:text-white">
                          {isEn ? item.nameEn : item.nameAr}
                          <div className="text-[11px] text-slate-500 font-normal">{item.category}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {wh ? (isEn ? wh.nameEn : wh.nameAr) : '-'}
                        </td>
                        <td className="px-4 py-3 font-extrabold tabular-nums text-[#0E1B3D] dark:text-white">
                          {item.currentStock} {item.baseUnit}
                        </td>
                        <td className="px-4 py-3 tabular-nums font-bold text-slate-700 dark:text-slate-200">
                          {item.weightedAvgCost.toLocaleString()} {currency}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-slate-500">
                          {item.lastPurchaseCost.toLocaleString()} {currency}
                        </td>
                        <td className="px-4 py-3 tabular-nums font-extrabold text-[#0E1B3D] dark:text-white">
                          {Math.round(item.currentStock * item.weightedAvgCost).toLocaleString()} {currency}
                        </td>
                        <td className="px-4 py-3">
                          {low ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-700 dark:text-amber-300">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              {isEn ? 'Reorder' : 'تحت حد الطلب'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {isEn ? 'Healthy' : 'آمن'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SUPPLIERS & PURCHASE ORDERS */}
      {subTab === 'purchasing' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleCreatePo}
              className="lg:col-span-7 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn
                  ? 'Issue & Receive Purchase Order (Auto Updates Weighted Cost + Hesabaty Input VAT)'
                  : 'إصدار واستلام أمر شراء (تحديث المتوسط المرجح + قيد ضريبة المدخلات في حساباتي)'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {isEn ? 'Supplier' : 'المورد'}
                  </label>
                  <select
                    value={poSupId}
                    onChange={(e) => setPoSupId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {isEn ? s.nameEn : s.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {isEn ? 'Receiving Warehouse' : 'مخزن الاستلام'}
                  </label>
                  <select
                    value={poWhId}
                    onChange={(e) => setPoWhId(e.target.value)}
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
                    {isEn ? 'Raw Material' : 'المادة الخام'}
                  </label>
                  <select
                    value={poItemId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setPoItemId(nextId);
                      const found = inventoryItems.find((i) => i.id === nextId);
                      if (found) setPoCost(found.weightedAvgCost);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                  >
                    {inventoryItems.map((i) => (
                      <option key={i.id} value={i.id}>
                        {isEn ? i.nameEn : i.nameAr} ({i.baseUnit})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">
                      {isEn ? 'Qty' : 'الكمية'}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={poQty}
                      onChange={(e) => setPoQty(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">
                      {isEn ? 'Unit Price (Ex VAT)' : 'سعر الوحدة قبل الضريبة'}
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={poCost}
                      onChange={(e) => setPoCost(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                    />
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={poReceiveNow}
                    onChange={(e) => setPoReceiveNow(e.target.checked)}
                    className="rounded accent-[#0EA5E9]"
                  />
                  <span>
                    {isEn ? 'Receive immediately & post Hesabaty journal' : 'استلام فوري وترحيل القيد المحاسبي وضريبة 14%'}
                  </span>
                </label>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold hover:opacity-90"
                >
                  {isEn ? 'Submit Purchase Order' : 'اعتماد أمر الشراء'}
                </button>
              </div>
            </form>

            {/* Add Supplier */}
            <form
              onSubmit={handleCreateSupplier}
              className="lg:col-span-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Suppliers Directory' : 'دليل الموردين والأرصدة الآجلة'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  placeholder={isEn ? 'Supplier Name' : 'اسم المورد الجديد'}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                />
                <input
                  type="text"
                  value={supPhone}
                  onChange={(e) => setSupPhone(e.target.value)}
                  placeholder={isEn ? 'Phone' : 'رقم الهاتف'}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-[#0E1B3D] dark:text-white"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={supCategory}
                  onChange={(e) => setSupCategory(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0EA5E9] text-white text-xs font-extrabold hover:opacity-90"
                >
                  {isEn ? '+ Add' : '+ إضافة'}
                </button>
              </div>
              <div className="space-y-2 pt-2 max-h-40 overflow-y-auto">
                {suppliers.map((sup) => (
                  <div
                    key={sup.id}
                    className="px-3 py-2 rounded-xl border border-slate-100 dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-800/60 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-extrabold text-[#0E1B3D] dark:text-white">
                        {isEn ? sup.nameEn : sup.nameAr}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {sup.category} · {sup.phone}
                      </div>
                    </div>
                    <div className="font-extrabold tabular-nums text-[#0E1B3D] dark:text-[#FDBA74]">
                      {sup.balancePayable.toLocaleString()} {currency}
                    </div>
                  </div>
                ))}
              </div>
            </form>
          </div>

          {/* PO Ledger & Price Variance Alerts */}
          <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn ? 'Purchase Orders & Price Variance Monitor' : 'سجل أوامر الشراء ومراقبة انحراف الأسعار'}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-[#FAF6EE] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-extrabold">
                  <tr>
                    <th className="px-4 py-3 text-start">PO #</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Supplier' : 'المورد'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Items' : 'الأصناف'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Price Variance' : 'انحراف السعر'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Input VAT' : 'ضريبة مدخلات'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Total' : 'الإجمالي'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Status' : 'الحالة'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {purchaseOrders.map((po) => {
                    const firstLine = po.lines[0];
                    const invItem = firstLine
                      ? inventoryItems.find((i) => i.id === firstLine.inventoryItemId)
                      : undefined;
                    const varCheck = invItem
                      ? evaluatePurchasePriceVariance(invItem, po)
                      : { variancePercent: 0, status: 'normal' as const };
                    return (
                      <tr key={po.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-mono font-bold text-[#0E1B3D] dark:text-white">
                          {po.poNumber}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-700 dark:text-slate-200">
                          {po.supplierName}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {po.lines.map((l) => `${l.itemName} (${l.quantity} ${l.unit})`).join('، ')}
                        </td>
                        <td className="px-4 py-3 tabular-nums font-bold">
                          <span
                            className={
                              varCheck.status === 'spike'
                                ? 'text-rose-600 dark:text-rose-400'
                                : varCheck.status === 'warning'
                                  ? 'text-amber-600'
                                  : 'text-emerald-600'
                            }
                          >
                            {varCheck.variancePercent > 0 ? `+${varCheck.variancePercent}%` : `${varCheck.variancePercent}%`}
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums text-slate-600 dark:text-slate-300">
                          {po.inputVat.toLocaleString()} {currency}
                        </td>
                        <td className="px-4 py-3 tabular-nums font-extrabold text-[#0E1B3D] dark:text-white">
                          {po.totalAmount.toLocaleString()} {currency}
                        </td>
                        <td className="px-4 py-3">
                          {po.status === 'ordered' ? (
                            <button
                              type="button"
                              onClick={() => markPoReceived(po.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#0EA5E9] text-white text-[11px] font-extrabold hover:opacity-90"
                            >
                              {isEn ? 'Mark Received' : 'تأكيد الاستلام'}
                            </button>
                          ) : (
                            <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400">
                              {isEn ? 'Received & Posted' : 'مستلم ومرحّل'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RECIPE BOM & TRUE PRODUCT COST */}
      {subTab === 'recipes' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left: Recipe Selector & Create New */}
          <div className="xl:col-span-4 space-y-4">
            <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Standardized BOM Recipes' : 'الوصفات المعيارية للمنيو'}
              </div>
              <div className="space-y-2">
                {recipes.map((rec) => {
                  const bd = calculateRecipeTrueCost(rec, inventoryItems);
                  const isSel = selectedRecipe?.id === rec.id;
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => setSelectedRecipeId(rec.id)}
                      className={`w-full text-start p-3 rounded-xl border transition-colors ${
                        isSel
                          ? 'border-[#0E1B3D] bg-[#0E1B3D] text-white dark:border-[#E8833A] dark:bg-[#E8833A] dark:text-slate-950'
                          : 'border-[#E6D9C3] dark:border-slate-700 bg-[#FAF6EE] dark:bg-slate-800 text-[#0E1B3D] dark:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold">{isEn ? rec.nameEn : rec.nameAr}</span>
                        <span className="text-[11px] font-bold tabular-nums opacity-90">
                          {bd.trueCostPercent}% {isEn ? 'Cost' : 'تكلفة'}
                        </span>
                      </div>
                      <div className="text-[11px] opacity-80 mt-1 tabular-nums">
                        {isEn ? 'True Cost:' : 'التكلفة الحقيقية:'} {bd.trueProductCost} {currency} / {rec.sellingPrice} {currency}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={handleCreateRecipe}
              className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? '+ New Recipe Cost Sheet' : '+ إنشاء بطاقة تكلفة وصفة جديدة'}
              </div>
              <input
                type="text"
                value={newRecNameAr}
                onChange={(e) => setNewRecNameAr(e.target.value)}
                placeholder={isEn ? 'Dish Name' : 'اسم الصنف (يطابق المنيو)'}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">
                    {isEn ? 'Selling Price' : 'سعر البيع'}
                  </label>
                  <input
                    type="number"
                    value={newRecPrice}
                    onChange={(e) => setNewRecPrice(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">
                    {isEn ? 'Prep Labor/Unit' : 'عمالة تحضير'}
                  </label>
                  <input
                    type="number"
                    value={newRecPrepLabor}
                    onChange={(e) => setNewRecPrepLabor(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">
                    {isEn ? 'Packaging' : 'تغليف'}
                  </label>
                  <input
                    type="number"
                    value={newRecPack}
                    onChange={(e) => setNewRecPack(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">
                    {isEn ? 'Overhead Share' : 'حصة التشغيل'}
                  </label>
                  <input
                    type="number"
                    value={newRecOverhead}
                    onChange={(e) => setNewRecOverhead(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#0EA5E9] text-white text-xs font-extrabold hover:opacity-90"
              >
                {isEn ? 'Create Recipe Sheet' : 'إنشاء وحساب التكلفة الحقيقية'}
              </button>
            </form>
          </div>

          {/* Right: True Product Cost Breakdown & Ingredients Editor */}
          {selectedRecipe && selectedRecipeBreakdown && (
            <div className="xl:col-span-8 space-y-5">
              <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-extrabold text-[#0EA5E9] uppercase">
                      {isEn ? 'True Product Cost Equation' : 'معادلة التكلفة الحقيقية للوجبة (True Product Cost)'}
                    </div>
                    <h3 className="text-lg font-extrabold text-[#0E1B3D] dark:text-white">
                      {isEn ? selectedRecipe.nameEn : selectedRecipe.nameAr}
                    </h3>
                  </div>
                  <div className="text-end">
                    <div className="text-xs font-bold text-slate-500">
                      {isEn ? 'Gross Cash Margin' : 'صافي هامش الربح للطلب'}
                    </div>
                    <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      +{selectedRecipeBreakdown.grossMargin} {currency} ({(100 - selectedRecipeBreakdown.trueCostPercent).toFixed(1)}%)
                    </div>
                  </div>
                </div>

                {/* 5-bucket cost formula bar */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                  <div className="rounded-xl bg-[#FAF6EE] dark:bg-slate-800 p-3">
                    <div className="text-[10px] font-bold text-slate-500">
                      {isEn ? 'Raw Ingredients' : 'تكلفة الخامات'}
                    </div>
                    <div className="font-extrabold text-[#0E1B3D] dark:text-white tabular-nums mt-0.5">
                      {selectedRecipeBreakdown.ingredientCostPerServing} {currency}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FAF6EE] dark:bg-slate-800 p-3">
                    <div className="text-[10px] font-bold text-slate-500">
                      {isEn ? '+ Waste Adjusted' : 'شامل هدر التحضير'}
                    </div>
                    <div className="font-extrabold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
                      {selectedRecipeBreakdown.wasteAdjustedIngredientCost} {currency}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FAF6EE] dark:bg-slate-800 p-3">
                    <div className="text-[10px] font-bold text-slate-500">
                      {isEn ? '+ Direct Labor' : '+ عمالة التحضير'}
                    </div>
                    <div className="font-extrabold text-[#0E1B3D] dark:text-white tabular-nums mt-0.5">
                      {selectedRecipeBreakdown.prepLaborPerServing} {currency}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FAF6EE] dark:bg-slate-800 p-3">
                    <div className="text-[10px] font-bold text-slate-500">
                      {isEn ? '+ Pack & Utilities' : '+ التغليف والمرافق'}
                    </div>
                    <div className="font-extrabold text-[#0E1B3D] dark:text-white tabular-nums mt-0.5">
                      {(selectedRecipeBreakdown.packagingPerServing + selectedRecipeBreakdown.overheadPerServing).toFixed(2)} {currency}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0E1B3D] text-white p-3">
                    <div className="text-[10px] font-bold text-[#FDBA74]">
                      {isEn ? '= True Unit Cost' : '= التكلفة الشاملة'}
                    </div>
                    <div className="font-extrabold tabular-nums mt-0.5">
                      {selectedRecipeBreakdown.trueProductCost} {currency}
                    </div>
                  </div>
                </div>

                {/* Add / Update Ingredient inside BOM */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn ? 'Recipe Ingredients (BOM)' : 'مكونات الوصفة المعيارية بالأوزان'}
                  </div>
                  <div className="space-y-2">
                    {selectedRecipe.ingredients.map((ing) => {
                      const inv = inventoryItems.find((i) => i.id === ing.inventoryItemId);
                      if (!inv) return null;
                      const baseQ = convertUnitQuantity(ing.quantity, ing.unit, inv.baseUnit);
                      const lineCost = baseQ * inv.weightedAvgCost * (1 + ing.wastePercent / 100);
                      return (
                        <div
                          key={ing.inventoryItemId}
                          className="px-3 py-2 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="font-bold text-[#0E1B3D] dark:text-white">
                            {isEn ? inv.nameEn : inv.nameAr}
                          </div>
                          <div className="flex items-center gap-4 tabular-nums">
                            <span className="font-semibold text-slate-600 dark:text-slate-300">
                              {ing.quantity} {ing.unit}
                            </span>
                            <span className="text-amber-600 font-bold">
                              {isEn ? `Waste ${ing.wastePercent}%` : `هدر ${ing.wastePercent}%`}
                            </span>
                            <span className="font-extrabold text-[#0E1B3D] dark:text-[#FDBA74]">
                              {lineCost.toFixed(2)} {currency}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
                    <select
                      value={newRecIngId}
                      onChange={(e) => setNewRecIngId(e.target.value)}
                      className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                    >
                      {inventoryItems.map((i) => (
                        <option key={i.id} value={i.id}>
                          {isEn ? i.nameEn : i.nameAr}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="1"
                      value={newRecIngQty}
                      onChange={(e) => setNewRecIngQty(Number(e.target.value) || 0)}
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                    />
                    <select
                      value={newRecIngUnit}
                      onChange={(e) => setNewRecIngUnit(e.target.value as MeasureUnit)}
                      className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                    >
                      {MEASURE_UNITS_META.map((u) => (
                        <option key={u.unit} value={u.unit}>
                          {u.unit}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleAddIngredientToSelectedRecipe}
                      className="px-3 py-2 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold hover:opacity-90"
                    >
                      {isEn ? '+ Add / Save' : '+ إضافة للوصفة'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Recipe Version History */}
              {selectedRecipe.versions.length > 0 && (
                <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
                  <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn ? 'Recipe Cost Version History' : 'سجل إصدارات وتغير تكلفة الوصفة'}
                  </div>
                  <div className="space-y-1.5">
                    {selectedRecipe.versions.map((v) => (
                      <div
                        key={v.version}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl bg-[#FAF6EE] dark:bg-slate-800"
                      >
                        <span className="font-extrabold text-[#0E1B3D] dark:text-white">
                          v{v.version} · {v.notes}
                        </span>
                        <span className="tabular-nums font-bold text-slate-600 dark:text-slate-300">
                          {v.trueUnitCost} {currency} ({v.foodCostPercent}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: THEORETICAL VS ACTUAL VARIANCE & WASTE LOG */}
      {subTab === 'variance' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
              <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Theoretical Recipe Usage vs Actual Stock Depletion' : 'مقارنة الاستهلاك النظري للوصفات مقابل السحب الفعلي من المخزن'}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-[#FAF6EE] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-extrabold">
                  <tr>
                    <th className="px-4 py-3 text-start">{isEn ? 'Material' : 'الخامة'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Theoretical' : 'النظري'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Actual' : 'الفعلي'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Variance Qty' : 'فرق الكمية'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Cost Leakage' : 'التسرب المالي'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Detected Root Cause' : 'السبب المرجّح'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {varianceRows.map((r) => (
                    <tr key={r.itemId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-extrabold text-[#0E1B3D] dark:text-white">
                        {isEn ? r.itemNameEn : r.itemNameAr}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {r.theoreticalUsed} {r.unit}
                      </td>
                      <td className="px-4 py-3 tabular-nums font-bold">
                        {r.actualUsed} {r.unit}
                      </td>
                      <td className="px-4 py-3 tabular-nums font-extrabold text-rose-600 dark:text-rose-400">
                        +{r.varianceQty} {r.unit}
                      </td>
                      <td className="px-4 py-3 tabular-nums font-extrabold text-rose-600 dark:text-rose-400">
                        -{r.varianceCost.toLocaleString()} {currency}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {isEn ? r.topCauseEn : r.topCauseAr}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleRecordWaste}
              className="lg:col-span-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                <Trash2 className="w-4 h-4 text-rose-600" />
                <span>{isEn ? 'Record Waste / Spoilage (Auto Posts to Hesabaty)' : 'تسجيل هدر وتوالف (ينزل قيده في حساباتي تلقائياً)'}</span>
              </div>
              <select
                value={wasteItemId}
                onChange={(e) => setWasteItemId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
              >
                {inventoryItems.map((i) => (
                  <option key={i.id} value={i.id}>
                    {isEn ? i.nameEn : i.nameAr} ({i.baseUnit})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  step="0.1"
                  value={wasteQty}
                  onChange={(e) => setWasteQty(Number(e.target.value) || 0)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                />
                <select
                  value={wasteReason}
                  onChange={(e) => setWasteReason(e.target.value as TygosWasteLog['reason'])}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                >
                  <option value="prep_trim">{isEn ? 'Prep Trim' : 'تشذيب وتجهيز'}</option>
                  <option value="over_portion">{isEn ? 'Over Portion' : 'زيادة جرامات / سكب'}</option>
                  <option value="spoilage">{isEn ? 'Spoilage' : 'تلف تبريد'}</option>
                  <option value="kitchen_mistake">{isEn ? 'Kitchen Mistake' : 'خطأ تحضير بالمطبخ'}</option>
                  <option value="expired">{isEn ? 'Expired' : 'انتهاء صلاحية'}</option>
                </select>
              </div>
              <input
                type="text"
                value={wasteNote}
                onChange={(e) => setWasteNote(e.target.value)}
                placeholder={isEn ? 'Notes & root cause...' : 'ملاحظات السبب...'}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold hover:opacity-90"
              >
                {isEn ? 'Deduct Stock & Log Waste' : 'خصم المخزون وإثبات قيد الهدر'}
              </button>
            </form>

            <div className="lg:col-span-7 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Recent Waste Log Ledger' : 'سجل التوالف والهدر الأخير'}
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {wasteLogs.map((w) => (
                  <div
                    key={w.id}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-extrabold text-[#0E1B3D] dark:text-white">
                        {w.itemName} — {w.quantity} {w.unit}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {w.notes} · {w.recordedBy}
                      </div>
                    </div>
                    <div className="font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
                      -{w.estimatedValue.toLocaleString()} {currency}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: WHAT-IF COST & PROFIT SIMULATOR */}
      {subTab === 'simulator' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-6 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn ? 'Interactive Price, Inflation & Waste Simulator' : 'محاكي تعديل الأسعار وتضخم الخامات والهدر (What-If)'}
            </div>
            {[
              {
                key: 'sellingPriceDeltaPct' as const,
                ar: 'تعديل أسعار بيع المنيو (%)',
                en: 'Menu Price Adjustment (%)',
                min: -15,
                max: 25,
                step: 1,
              },
              {
                key: 'rawMaterialInflationPct' as const,
                ar: 'تضخم أسعار الموردين المتوقع (%)',
                en: 'Supplier Inflation (%)',
                min: -10,
                max: 30,
                step: 1,
              },
              {
                key: 'wasteReductionPct' as const,
                ar: 'هدف خفض الهدر (%)',
                en: 'Waste Reduction Target (%)',
                min: 0,
                max: 80,
                step: 5,
              },
              {
                key: 'laborChangePct' as const,
                ar: 'تغير تكلفة العمالة (%)',
                en: 'Labor Cost Delta (%)',
                min: -15,
                max: 25,
                step: 1,
              },
              {
                key: 'monthlyVolumeOrders' as const,
                ar: 'عدد الطلبات الشهري المتوقع',
                en: 'Projected Monthly Orders',
                min: 600,
                max: 3500,
                step: 50,
              },
            ].map((ctrl) => (
              <div key={ctrl.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-700 dark:text-slate-200">{isEn ? ctrl.en : ctrl.ar}</span>
                  <span className="tabular-nums font-extrabold text-[#0E1B3D] dark:text-[#FDBA74]">
                    {scenario[ctrl.key]}
                    {ctrl.key === 'monthlyVolumeOrders' ? '' : '%'}
                  </span>
                </div>
                <input
                  type="range"
                  min={ctrl.min}
                  max={ctrl.max}
                  step={ctrl.step}
                  value={scenario[ctrl.key]}
                  onChange={(e) =>
                    setScenario((prev) => ({ ...prev, [ctrl.key]: Number(e.target.value) }))
                  }
                  className="w-full accent-[#0EA5E9]"
                />
              </div>
            ))}
          </div>

          <div className="xl:col-span-6 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 p-5 space-y-4">
            <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn ? 'Simulated Monthly Financial Impact' : 'الأثر المالي المتوقع شهرياً قبل التطبيق الفعلي'}
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-white dark:bg-slate-800 p-4 border border-[#E6D9C3] dark:border-slate-700">
                <div className="text-slate-500 font-bold">{isEn ? 'Projected Revenue' : 'الإيراد المتوقع'}</div>
                <div className="text-lg font-extrabold text-[#0E1B3D] dark:text-white tabular-nums mt-1">
                  {Math.round(simResult.projectedRevenue).toLocaleString()} {currency}
                </div>
              </div>
              <div className="rounded-xl bg-white dark:bg-slate-800 p-4 border border-[#E6D9C3] dark:border-slate-700">
                <div className="text-slate-500 font-bold">{isEn ? 'Projected COGS' : 'تكلفة الخامات المتوقعة'}</div>
                <div className="text-lg font-extrabold text-[#0EA5E9] tabular-nums mt-1">
                  {Math.round(simResult.projectedCogs).toLocaleString()} {currency} ({simResult.projectedFoodCostPct}%)
                </div>
              </div>
              <div className="rounded-xl bg-white dark:bg-slate-800 p-4 border border-[#E6D9C3] dark:border-slate-700">
                <div className="text-slate-500 font-bold">{isEn ? 'Projected Net Profit' : 'صافي الربح المتوقع'}</div>
                <div className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
                  {Math.round(simResult.projectedNetProfit).toLocaleString()} {currency} ({simResult.projectedNetMarginPct}%)
                </div>
              </div>
              <div className="rounded-xl bg-[#0E1B3D] text-white p-4">
                <div className="text-[#FDBA74] font-bold">{isEn ? 'Profit Variance vs Now' : 'الفرق عن الوضع الحالي'}</div>
                <div className="text-lg font-extrabold tabular-nums mt-1">
                  {simResult.profitDelta >= 0 ? '+' : ''}
                  {Math.round(simResult.profitDelta).toLocaleString()} {currency}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
