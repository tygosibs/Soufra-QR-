import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  Ban,
  Banknote,
  Calculator,
  CheckCircle2,
  ChefHat,
  ClipboardCheck,
  CreditCard,
  FileDown,
  History,
  Layers,
  Link2,
  PackagePlus,
  Plus,
  Printer,
  Scale,
  ShoppingCart,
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
  computeWasteYieldFactor,
  convertUnitQuantity,
  evaluatePurchasePriceVariance,
  evaluateTheoreticalVsActual,
  runCostSimulation,
} from '../../services/tygosEngines';
import type {
  CostSimulationScenario,
  MeasureUnit,
  StockMovementType,
  TygosRecipe,
  TygosWasteLog,
} from '../../types/tygos';

type TaklefySubTab = 'inventory' | 'purchasing' | 'recipes' | 'prep' | 'auto86' | 'variance' | 'simulator';

interface DraftPoLine {
  id: string;
  inventoryItemId: string;
  quantity: number;
  unit: MeasureUnit;
  unitCost: number;
  vatRate: number;
}

const MOVEMENT_META: Record<StockMovementType, { ar: string; en: string; cls: string }> = {
  opening: {
    ar: 'رصيد افتتاحي',
    en: 'Opening',
    cls: 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800',
  },
  po_receipt: {
    ar: 'استلام مشتريات',
    en: 'PO Receipt',
    cls: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50',
  },
  transfer_out: {
    ar: 'تحويل صادر',
    en: 'Transfer Out',
    cls: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50',
  },
  transfer_in: {
    ar: 'تحويل وارد',
    en: 'Transfer In',
    cls: 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50',
  },
  pos_sale: {
    ar: 'خصم مبيعات POS',
    en: 'POS Depletion',
    cls: 'text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50',
  },
  waste_out: {
    ar: 'هدر وتوالف',
    en: 'Waste Out',
    cls: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50',
  },
  stocktake_adj: {
    ar: 'تسوية جرد فعلي',
    en: 'Stocktake Adj',
    cls: 'text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/50',
  },
  production_out: {
    ar: 'صرف لأمر إنتاج',
    en: 'Production Out',
    cls: 'text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/50',
  },
  production_in: {
    ar: 'إضافة منتج مصنّع',
    en: 'Production In',
    cls: 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50',
  },
  req_dispatch: {
    ar: 'صرف طلبية قسم',
    en: 'Req Dispatch',
    cls: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50',
  },
  req_receipt: {
    ar: 'استلام طلبية قسم',
    en: 'Req Receipt',
    cls: 'text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/50',
  },
  order_reserve: {
    ar: 'حجز أوردر (Auto 86)',
    en: 'Order Reserve',
    cls: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50',
  },
};

export function TaklefyWorkspace({ onOpenRequisitions }: { onOpenRequisitions?: () => void } = {}) {
  const { lang, activeRestaurant, activeStaffUser, menuItems, orders } = useApp();
  const {
    warehouses,
    inventoryItems,
    transfers,
    wasteLogs,
    stockMovements,
    physicalCounts,
    recipes,
    suppliers,
    purchaseOrders,
    financialSummary,
    addInventoryItem,
    transferStock,
    logWaste,
    recordPhysicalStockCount,
    saveRecipe,
    addSupplier,
    createAndReceivePo,
    markPoReceived,
    payPurchaseOrder,
    operatingBlueprint,
    subRecipes,
    productionOrders,
    auto86Alerts,
    saveSubRecipe,
    executeProductionOrder,
    grantAuto86Override,
    clearAuto86Override,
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
  const [newWasteDefault, setNewWasteDefault] = useState(3);

  // Stock Transfer form
  const [trItemId, setTrItemId] = useState(inventoryItems[0]?.id || '');
  const [trFromWh, setTrFromWh] = useState(warehouses[0]?.id || '');
  const [trToWh, setTrToWh] = useState(warehouses[1]?.id || warehouses[0]?.id || '');
  const [trQty, setTrQty] = useState(5);
  const [trUnit, setTrUnit] = useState<MeasureUnit>(inventoryItems[0]?.baseUnit || 'kg');
  const [trNotes, setTrNotes] = useState('');
  const [transferMsg, setTransferMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Movement Ledger filter
  const [movementFilter, setMovementFilter] = useState<'all' | StockMovementType>('all');

  // Purchasing / Supplier state (Multi-Line PO Builder)
  const [supName, setSupName] = useState('');
  const [supCategory, setSupCategory] = useState('أغذية طازجة');
  const [supPhone, setSupPhone] = useState('');
  const [poSupId, setPoSupId] = useState(suppliers[0]?.id || '');
  const [poWhId, setPoWhId] = useState(warehouses[0]?.id || '');
  const [poItemId, setPoItemId] = useState(inventoryItems[0]?.id || '');
  const [poQty, setPoQty] = useState(10);
  const [poUnit, setPoUnit] = useState<MeasureUnit>(inventoryItems[0]?.baseUnit || 'kg');
  const [poCost, setPoCost] = useState(inventoryItems[0]?.weightedAvgCost || 100);
  const [poVatRate, setPoVatRate] = useState(14);
  const [poDraftLines, setPoDraftLines] = useState<DraftPoLine[]>([]);
  const [poReceiveNow, setPoReceiveNow] = useState(true);
  const [poFeedback, setPoFeedback] = useState<string | null>(null);

  // Recipe BOM Builder
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(recipes[0]?.id || '');
  const [newRecNameAr, setNewRecNameAr] = useState('');
  const [newRecMenuItemId, setNewRecMenuItemId] = useState('');
  const [newRecYield, setNewRecYield] = useState(1);
  const [newRecPrice, setNewRecPrice] = useState(185);
  const [newRecTargetPct, setNewRecTargetPct] = useState(30);
  const [newRecPrepLabor, setNewRecPrepLabor] = useState(14);
  const [newRecPack, setNewRecPack] = useState(7);
  const [newRecOverhead, setNewRecOverhead] = useState(11);
  const [newRecIngId, setNewRecIngId] = useState(inventoryItems[0]?.id || '');
  const [newRecIngQty, setNewRecIngQty] = useState(200);
  const [newRecIngUnit, setNewRecIngUnit] = useState<MeasureUnit>('g');
  const [newRecIngWaste, setNewRecIngWaste] = useState(4);
  const [recipeMsg, setRecipeMsg] = useState<string | null>(null);

  // Waste Log
  const [wasteItemId, setWasteItemId] = useState(inventoryItems[0]?.id || '');
  const [wasteQty, setWasteQty] = useState(1.2);
  const [wasteUnit, setWasteUnit] = useState<MeasureUnit>(inventoryItems[0]?.baseUnit || 'kg');
  const [wasteReason, setWasteReason] = useState<TygosWasteLog['reason']>('prep_trim');
  const [wasteNote, setWasteNote] = useState('');

  // Physical Stocktake
  const [countInputs, setCountInputs] = useState<Record<string, string>>({});
  const [countNotes, setCountNotes] = useState('');
  const [stocktakeMsg, setStocktakeMsg] = useState<string | null>(null);

  // What-If Simulator
  const [scenario, setScenario] = useState<CostSimulationScenario>(DEFAULT_COST_SIMULATION);

  // Sub-Recipes & Production Orders state
  const [srName, setSrName] = useState('');
  const [srOutItemId, setSrOutItemId] = useState(inventoryItems[0]?.id || '');
  const [srOutQty, setSrOutQty] = useState(5);
  const [srOutUnit, setSrOutUnit] = useState<MeasureUnit>('kg');
  const [srYieldPct, setSrYieldPct] = useState(92);
  const [srIngId, setSrIngId] = useState(inventoryItems[1]?.id || inventoryItems[0]?.id || '');
  const [srIngQty, setSrIngQty] = useState(500);
  const [srIngUnit, setSrIngUnit] = useState<MeasureUnit>('g');
  const [srMode, setSrMode] = useState<'backflushing' | 'production_orders'>(
    operatingBlueprint.recipeMode,
  );
  const [prodMultiplier, setProdMultiplier] = useState(1);
  const [prodSrcWh, setProdSrcWh] = useState(warehouses[0]?.id || '');
  const [prodDestWh, setProdDestWh] = useState(warehouses[1]?.id || warehouses[0]?.id || '');
  const [prepMsg, setPrepMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Auto 86 override inputs
  const [overrideQtyMap, setOverrideQtyMap] = useState<Record<string, number>>({});

  const completedOrders = useMemo(
    () => orders.filter((o) => o.status === 'completed'),
    [orders],
  );

  const selectedRecipe = useMemo(
    () => recipes.find((r) => r.id === selectedRecipeId) || recipes[0],
    [recipes, selectedRecipeId],
  );

  const selectedRecipeBreakdown = useMemo(
    () => (selectedRecipe ? calculateRecipeTrueCost(selectedRecipe, inventoryItems) : null),
    [selectedRecipe, inventoryItems],
  );

  const unlinkedMenuItems = useMemo(() => {
    return menuItems.filter(
      (m) =>
        !recipes.some(
          (r) =>
            (r.menuItemId && r.menuItemId === m.id) ||
            r.nameAr.trim().toLowerCase() === m.nameAr.trim().toLowerCase(),
        ),
    );
  }, [menuItems, recipes]);

  const varianceRows = useMemo(
    () =>
      evaluateTheoreticalVsActual(inventoryItems, financialSummary.wasteTotal, {
        recipes,
        completedOrders,
        wasteLogs,
        physicalCounts,
      }),
    [inventoryItems, financialSummary.wasteTotal, recipes, completedOrders, wasteLogs, physicalCounts],
  );

  const totalUnexplainedVarianceValue = useMemo(
    () =>
      varianceRows.reduce(
        (sum, r) =>
          sum +
          r.unexplainedVarianceQty *
            (inventoryItems.find((i) => i.id === r.itemId)?.weightedAvgCost || 0),
        0,
      ),
    [varianceRows, inventoryItems],
  );

  const filteredMovements = useMemo(() => {
    if (movementFilter === 'all') return stockMovements;
    return stockMovements.filter((m) => m.type === movementFilter);
  }, [stockMovements, movementFilter]);

  const poPreviewItem = useMemo(
    () => inventoryItems.find((i) => i.id === poItemId),
    [inventoryItems, poItemId],
  );

  const poLinePreviewVariance = useMemo(() => {
    if (!poPreviewItem || poPreviewItem.weightedAvgCost <= 0 || poCost <= 0) return 0;
    const normalizedCost =
      poUnit === poPreviewItem.baseUnit
        ? poCost
        : poCost / Math.max(0.0001, convertUnitQuantity(1, poUnit, poPreviewItem.baseUnit));
    return Number(
      (((normalizedCost - poPreviewItem.weightedAvgCost) / poPreviewItem.weightedAvgCost) * 100).toFixed(1),
    );
  }, [poPreviewItem, poCost, poUnit]);

  const poDraftTotals = useMemo(() => {
    const subtotal = poDraftLines.reduce((s, l) => s + l.quantity * l.unitCost, 0);
    const vat = poDraftLines.reduce((s, l) => s + l.quantity * l.unitCost * (l.vatRate / 100), 0);
    return {
      subtotal: Number(subtotal.toFixed(2)),
      vat: Number(vat.toFixed(2)),
      total: Number((subtotal + vat).toFixed(2)),
    };
  }, [poDraftLines]);

  const poStageCounts = useMemo(() => {
    const ordered = purchaseOrders.filter((p) => p.status === 'ordered').length;
    const received = purchaseOrders.filter((p) => p.status === 'received').length;
    const paid = purchaseOrders.filter((p) => p.status === 'paid').length;
    return {
      requisition: financialSummary.lowStockCount,
      approved: ordered + received + paid,
      ordered,
      received,
      invoiced: received + paid,
      paid,
    };
  }, [purchaseOrders, financialSummary.lowStockCount]);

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

  const posDepletionCount = useMemo(
    () => stockMovements.filter((m) => m.type === 'pos_sale').length,
    [stockMovements],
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
      wastePercentDefault: Number(newWasteDefault) || 0,
    });
    setNewSku('');
    setNewNameAr('');
  };

  const handleTransferStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trItemId || !trFromWh || !trToWh) return;
    const res = transferStock({
      fromWarehouseId: trFromWh,
      toWarehouseId: trToWh,
      itemId: trItemId,
      quantity: Number(trQty),
      unit: trUnit,
      notes: trNotes,
    });
    if (!res.ok) {
      setTransferMsg({
        ok: false,
        text: isEn ? res.errorEn || 'Transfer failed.' : res.errorAr || 'تعذر تنفيذ التحويل.',
      });
      return;
    }
    setTransferMsg({
      ok: true,
      text: isEn
        ? `Transferred ${trQty} ${trUnit} successfully with WAC preserved.`
        : `تم تحويل ${trQty} ${trUnit} بنجاح وفصل الرصيد مع الحفاظ على متوسط التكلفة.`,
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

  const handleAddPoLineToCart = () => {
    if (!poItemId || poQty <= 0 || poCost <= 0) return;
    setPoDraftLines((prev) => [
      ...prev,
      {
        id: `line_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        inventoryItemId: poItemId,
        quantity: Number(poQty),
        unit: poUnit,
        unitCost: Number(poCost),
        vatRate: Number(poVatRate) || 14,
      },
    ]);
    setPoFeedback(null);
  };

  const handleCreatePo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!poSupId) return;
    const linesToSubmit =
      poDraftLines.length > 0
        ? poDraftLines.map(({ inventoryItemId, quantity, unit, unitCost, vatRate }) => ({
            inventoryItemId,
            quantity,
            unit,
            unitCost,
            vatRate,
          }))
        : poItemId && poQty > 0
          ? [
              {
                inventoryItemId: poItemId,
                quantity: Number(poQty),
                unit: poUnit,
                unitCost: Number(poCost),
                vatRate: Number(poVatRate) || 14,
              },
            ]
          : [];
    if (linesToSubmit.length === 0) return;
    createAndReceivePo({
      supplierId: poSupId,
      warehouseId: poWhId || warehouses[0]?.id || '',
      lines: linesToSubmit,
      receiveNow: poReceiveNow,
    });
    setPoDraftLines([]);
    setPoFeedback(
      poReceiveNow
        ? isEn
          ? `PO (${linesToSubmit.length} line(s)) received, WAC updated & Hesabaty journal posted.`
          : `تم استلام أمر الشراء (${linesToSubmit.length} صنف)، تحديث المتوسط المرجح، وقيد ضريبة 14% ورصيد المورد.`
        : isEn
          ? `PO (${linesToSubmit.length} line(s)) saved as Ordered.`
          : `تم تسجيل أمر الشراء (${linesToSubmit.length} صنف) بحالة "مطلوب" لحين الاستلام.`,
    );
  };

  const pushRecipeVersion = (draft: TygosRecipe, noteAr: string, noteEn: string) => {
    const breakdown = calculateRecipeTrueCost(draft, inventoryItems);
    const nextVersionNumber = (draft.versions?.length || 0) + 1;
    saveRecipe({
      ...draft,
      versions: [
        {
          version: nextVersionNumber,
          createdAt: new Date().toISOString(),
          trueUnitCost: breakdown.trueProductCost,
          sellingPrice: draft.sellingPrice,
          foodCostPercent: breakdown.foodCostPercent,
          notes: isEn ? noteEn : noteAr,
        },
        ...(draft.versions || []),
      ],
    });
    setRecipeMsg(isEn ? `Saved v${nextVersionNumber} (${breakdown.trueProductCost} ${currency})` : `تم حفظ الإصدار v${nextVersionNumber} (${breakdown.trueProductCost} ${currency})`);
  };

  const handleAddIngredientToSelectedRecipe = () => {
    if (!selectedRecipe || !newRecIngId || newRecIngQty <= 0) return;
    const updatedIngredients = [
      ...selectedRecipe.ingredients.filter((i) => i.inventoryItemId !== newRecIngId),
      {
        inventoryItemId: newRecIngId,
        quantity: Number(newRecIngQty),
        unit: newRecIngUnit,
        wastePercent: Math.min(90, Math.max(0, Number(newRecIngWaste) || 0)),
      },
    ];
    pushRecipeVersion(
      { ...selectedRecipe, ingredients: updatedIngredients },
      'تحديث مكونات ونسبة هدر الوصفة',
      'BOM ingredient & yield update',
    );
  };

  const handleRemoveIngredient = (itemId: string) => {
    if (!selectedRecipe) return;
    const updatedIngredients = selectedRecipe.ingredients.filter((i) => i.inventoryItemId !== itemId);
    pushRecipeVersion(
      { ...selectedRecipe, ingredients: updatedIngredients },
      'حذف مكوّن من الوصفة المعيارية',
      'Removed ingredient from BOM',
    );
  };

  const handleUpdateSelectedRecipeField = (patch: Partial<TygosRecipe>) => {
    if (!selectedRecipe) return;
    saveRecipe({ ...selectedRecipe, ...patch });
  };

  const handleSnapshotSelectedRecipe = () => {
    if (!selectedRecipe) return;
    pushRecipeVersion(selectedRecipe, 'تحديث بيانات التسعير والإنتاج للوصفة', 'Updated recipe pricing & yield parameters');
  };

  const handleCreateRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRecNameAr.trim()) return;
    const matchedMenu =
      menuItems.find((m) => m.id === newRecMenuItemId) ||
      menuItems.find((m) => m.nameAr.trim().toLowerCase() === newRecNameAr.trim().toLowerCase());
    const newRecipe: TygosRecipe = {
      id: `rec_${Date.now()}`,
      restaurantId: activeRestaurant.id,
      menuItemId: matchedMenu?.id,
      nameAr: newRecNameAr.trim(),
      nameEn: matchedMenu?.nameEn || newRecNameAr.trim(),
      yieldServings: Math.max(1, Number(newRecYield) || 1),
      sellingPrice: Number(newRecPrice) || 100,
      targetFoodCostPercent: Math.min(80, Math.max(10, Number(newRecTargetPct) || 30)),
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
    setNewRecMenuItemId('');
    setRecipeMsg(isEn ? 'Created new recipe linked to inventory.' : 'تم إنشاء الوصفة وربطها بالمخزون.');
  };

  const handleQuickCreateFromMenu = (menuItem: (typeof menuItems)[number]) => {
    setNewRecNameAr(menuItem.nameAr);
    setNewRecMenuItemId(menuItem.id);
    setNewRecPrice(menuItem.basePrice);
    setNewRecYield(1);
    setRecipeMsg(
      isEn
        ? `Ready to create BOM for "${menuItem.nameEn}" — complete ingredients and click Create.`
        : `تم تجهيز نموذج الوصفة لـ "${menuItem.nameAr}" — اضغط إنشاء ثم أضف مكوناتها بالجرامات.`,
    );
  };

  const handleRecordWaste = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wasteItemId || wasteQty <= 0) return;
    logWaste({
      itemId: wasteItemId,
      quantity: Number(wasteQty),
      unit: wasteUnit,
      reason: wasteReason,
      notes: wasteNote.trim() || (isEn ? 'Logged from Taklefy lab' : 'مسجل من وحدة تكاليفي'),
      recordedBy: activeStaffUser?.name || (isEn ? 'Operations Manager' : 'مدير التشغيل'),
    });
    setWasteNote('');
  };

  const handleCommitPhysicalCount = () => {
    const entries = inventoryItems
      .filter((item) => countInputs[item.id] !== undefined && countInputs[item.id] !== '')
      .map((item) => ({
        itemId: item.id,
        countedQty: Math.max(0, Number(countInputs[item.id]) || 0),
      }));
    if (entries.length === 0) {
      setStocktakeMsg(
        isEn
          ? 'Enter at least one counted quantity first.'
          : 'أدخل كمية فعلية واحدة على الأقل قبل الاعتماد.',
      );
      return;
    }
    const res = recordPhysicalStockCount({
      counts: entries,
      notes: countNotes.trim() || (isEn ? 'Periodic physical stocktake' : 'جرد فعلي دوري للمخزن'),
      recordedBy: activeStaffUser?.name || (isEn ? 'Store Keeper' : 'أمين المخزن'),
    });
    if (res.adjustedCount === 0) {
      setStocktakeMsg(
        isEn
          ? 'Count matches system balances — zero adjustments needed.'
          : 'الكميات الفعلية مطابقة لرصيد النظام — لا توجد فروقات.',
      );
    } else {
      setStocktakeMsg(
        isEn
          ? `Adjusted ${res.adjustedCount} item(s). Net variance value: ${res.netVarianceValue.toLocaleString()} ${currency}. Journal posted.`
          : `تمت تسوية ${res.adjustedCount} صنف وترحيل قيد الجرد. صافي الفرق: ${res.netVarianceValue.toLocaleString()} ${currency}.`,
      );
    }
    setCountInputs({});
    setCountNotes('');
  };

  const subTabs: Array<{
    id: TaklefySubTab;
    step: number;
    labelAr: string;
    labelEn: string;
    icon: typeof Warehouse;
  }> = [
    { id: 'inventory', step: 1, labelAr: '١. المخازن والحركة', labelEn: '1. Stock & Ledger', icon: Warehouse },
    { id: 'purchasing', step: 2, labelAr: '٢. المشتريات والموردون', labelEn: '2. PO & Suppliers', icon: Truck },
    { id: 'recipes', step: 3, labelAr: '٣. الوصفات BOM والتسعير', labelEn: '3. True Cost BOM', icon: ChefHat },
    { id: 'prep', step: 4, labelAr: '٤. التحضيرات والإنتاج', labelEn: '4. Sub-Recipes & Prep', icon: Layers },
    { id: 'auto86', step: 5, labelAr: `٥. Auto 86 (${auto86Alerts.length})`, labelEn: `5. Auto 86 (${auto86Alerts.length})`, icon: Ban },
    { id: 'variance', step: 6, labelAr: '٦. الجرد والانحراف والهدر', labelEn: '6. Count & Variance', icon: Scale },
    { id: 'simulator', step: 7, labelAr: '٧. محاكي التسعير والربح', labelEn: '7. Cost Simulator', icon: Sliders },
  ];

  const pipelineStages: Array<{
    id: string;
    target: TaklefySubTab;
    labelAr: string;
    labelEn: string;
    metric: string;
  }> = [
    {
      id: 'po',
      target: 'purchasing',
      labelAr: '١. استلام مشتريات',
      labelEn: '1. Goods Receipt',
      metric: `${purchaseOrders.length} PO`,
    },
    {
      id: 'wac',
      target: 'inventory',
      labelAr: '٢. مخزن وWAC',
      labelEn: '2. Stock & WAC',
      metric: `${inventoryItems.length} SKU`,
    },
    {
      id: 'tr',
      target: 'inventory',
      labelAr: '٣. تحويلات داخلية',
      labelEn: '3. Transfers',
      metric: `${transfers.length}`,
    },
    {
      id: 'bom',
      target: 'recipes',
      labelAr: '٤. وصفات BOM',
      labelEn: '4. Recipe BOMs',
      metric: `${recipes.length}/${menuItems.length}`,
    },
    {
      id: 'pos',
      target: 'variance',
      labelAr: '٥. خصم مبيعات POS',
      labelEn: '5. POS Depletion',
      metric: `${posDepletionCount || completedOrders.length}`,
    },
    {
      id: 'stk',
      target: 'variance',
      labelAr: '٦. جرد وهدر وقيود',
      labelEn: '6. Count & Ledger',
      metric: `${physicalCounts.length + wasteLogs.length}`,
    },
  ];

  return (
    <div className="space-y-6 overflow-x-clip">
      {/* Header Summary Strip */}
      <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-extrabold text-[#0EA5E9]">
              {isEn ? 'Taklefy · Unit 03 Inventory & Cost Control' : 'تكاليفي · دورة التكاليف الكاملة من دخول البضاعة لخروج الطبق'}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0E1B3D] dark:text-white mt-1">
              {isEn ? 'True Cost Control, Recipe BOM & Variance Audit' : 'مخازنك ومشترياتك وتكلفة كل طبق لحظة بلحظة'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              {isEn
                ? 'End-to-end connected flow: Multi-line POs → WAC valuation → warehouse splits → yield-adjusted BOMs → idempotent POS depletion → physical counts & Hesabaty journals.'
                : 'سلسلة مترابطة بالكامل: استلام مشتريات متعدد الأصناف ← متوسط تكلفة مرجح ← تحويل مخزني مجزأ ← وصفات بنسبة تصافي فعلية ← خصم تلقائي غير مكرر ← جرد فعلي وقيود حساباتي.'}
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

        {/* 6-Stage End-to-End Live Cost Pipeline Strip */}
        <div className="mt-4 pt-4 border-t border-[#E6D9C3] dark:border-slate-800">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {pipelineStages.map((stage, idx) => (
              <button
                key={stage.id}
                type="button"
                onClick={() => setSubTab(stage.target)}
                className="group relative rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-[#0EA5E9] px-3 py-2 text-start transition-colors"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 truncate">
                    {isEn ? stage.labelEn : stage.labelAr}
                  </span>
                  {idx < pipelineStages.length - 1 && (
                    <ArrowRight className="w-3 h-3 text-slate-300 dark:text-slate-600 hidden lg:block shrink-0 rtl:rotate-180" />
                  )}
                </div>
                <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-[#FDBA74] tabular-nums mt-0.5">
                  {stage.metric}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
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

      {/* TAB 1: INVENTORY, UNIT CONVERTER, TRANSFERS & MOVEMENT LEDGER */}
      {subTab === 'inventory' && (
        <div className="space-y-6">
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
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Packaging chain: 1 box = 10 packs = 120 pcs · 1 kg = 1000 g · 1 L = 1000 ml'
                  : 'سلسلة التعبئة: ١ كرتونة = ١٠ عبوات = ١٢٠ قطعة · ١ كجم = ١٠٠٠ جم · ١ لتر = ١٠٠٠ مل'}
              </div>

              {/* Warehouse Inter-Store Transfer (with split validation & unit) */}
              <form onSubmit={handleTransferStock} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                  <ArrowRightLeft className="w-4 h-4 text-[#E8833A]" />
                  <span>{isEn ? 'Split Transfer Between Warehouses' : 'تحويل مجزأ بين المخازن (فصل الأرصدة تلقائياً)'}</span>
                </div>
                <select
                  value={trItemId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setTrItemId(nextId);
                    const found = inventoryItems.find((i) => i.id === nextId);
                    if (found) {
                      setTrFromWh(found.warehouseId);
                      setTrUnit(found.baseUnit);
                    }
                    setTransferMsg(null);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                >
                  {inventoryItems.map((i) => {
                    const whName = warehouses.find((w) => w.id === i.warehouseId);
                    return (
                      <option key={i.id} value={i.id}>
                        {isEn ? i.nameEn : i.nameAr} — {i.currentStock} {i.baseUnit} ({whName ? (isEn ? whName.nameEn : whName.nameAr) : '-'})
                      </option>
                    );
                  })}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={trFromWh}
                    onChange={(e) => setTrFromWh(e.target.value)}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-[#0E1B3D] dark:text-white"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {isEn ? `From: ${w.nameEn}` : `من: ${w.nameAr}`}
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
                        {isEn ? `To: ${w.nameEn}` : `إلى: ${w.nameAr}`}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={trQty}
                    onChange={(e) => setTrQty(Number(e.target.value) || 0)}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                  />
                  <select
                    value={trUnit}
                    onChange={(e) => setTrUnit(e.target.value as MeasureUnit)}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                  >
                    {MEASURE_UNITS_META.map((u) => (
                      <option key={u.unit} value={u.unit}>
                        {isEn ? u.en : u.ar}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={trNotes}
                  onChange={(e) => setTrNotes(e.target.value)}
                  placeholder={isEn ? 'Transfer note (optional)' : 'ملاحظات التحويل (اختياري)'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#0E1B3D] dark:text-white"
                />
                {transferMsg && (
                  <div
                    className={`rounded-xl px-3 py-2 text-xs font-bold ${
                      transferMsg.ok
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                    }`}
                  >
                    {transferMsg.text}
                  </div>
                )}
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
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {isEn ? 'Default Trim Waste %' : 'نسبة هدر افتراضية %'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="70"
                    step="0.5"
                    value={newWasteDefault}
                    onChange={(e) => setNewWasteDefault(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {isEn ? 'Opening Qty' : 'الرصيد الافتتاحي'}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={newStock}
                    onChange={(e) => setNewStock(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {isEn ? 'Min Reorder Alert' : 'حد الطلب الأدنى'}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={newMinAlert}
                    onChange={(e) => setNewMinAlert(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    {isEn ? 'Unit Cost' : 'متوسط السعر المرجح'}
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={newAvgCost}
                    onChange={(e) => setNewAvgCost(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn
                    ? 'Weighted average cost & opening movement ledger record automatically.'
                    : 'يتم تسجيل حركة الرصيد الافتتاحي وتحديث متوسط التكلفة المرجح تلقائياً مع كل إذن استلام.'}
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
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                {isEn
                  ? `${warehouses.length} Warehouses · ${transfers.length} Transfers`
                  : `${warehouses.length} مخازن · ${transfers.length} تحويلات منفذة`}
              </div>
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
                          <div className="text-[11px] text-slate-500 font-normal">
                            {item.category}
                            {item.wastePercentDefault > 0
                              ? ` · ${isEn ? `Trim ${item.wastePercentDefault}%` : `هدر افتراضي ${item.wastePercentDefault}%`}`
                              : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {wh ? (isEn ? wh.nameEn : wh.nameAr) : '-'}
                        </td>
                        <td className="px-4 py-3 font-extrabold tabular-nums text-[#0E1B3D] dark:text-white">
                          {Number(item.currentStock.toFixed(3))} {item.baseUnit}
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

          {/* Full Stock Movement Audit Ledger */}
          <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                <History className="w-4 h-4 text-[#0EA5E9]" />
                <span>{isEn ? 'Stock Movement Audit Ledger' : 'سجل حركة المخزون الكامل (Audit Trail)'}</span>
              </div>
              <select
                value={movementFilter}
                onChange={(e) => setMovementFilter(e.target.value as 'all' | StockMovementType)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
              >
                <option value="all">{isEn ? `All Movements (${stockMovements.length})` : `كل الحركات (${stockMovements.length})`}</option>
                {(Object.keys(MOVEMENT_META) as StockMovementType[]).map((mType) => (
                  <option key={mType} value={mType}>
                    {isEn ? MOVEMENT_META[mType].en : MOVEMENT_META[mType].ar}
                  </option>
                ))}
              </select>
            </div>
            {filteredMovements.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Movements appear automatically as you receive POs, transfer stock, complete POS orders, log waste, or run stocktakes.'
                  : 'تظهر حركات المخزون تلقائياً مع كل استلام مشتريات أو تحويل مخزني أو إقفال أوردر أو هدر أو جرد فعلي.'}
              </div>
            ) : (
              <div className="overflow-x-auto max-h-80">
                <table className="w-full text-xs text-start">
                  <thead className="bg-[#FAF6EE] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-extrabold sticky top-0">
                    <tr>
                      <th className="px-4 py-2.5 text-start">{isEn ? 'Type' : 'نوع الحركة'}</th>
                      <th className="px-4 py-2.5 text-start">{isEn ? 'Material' : 'الخامة'}</th>
                      <th className="px-4 py-2.5 text-start">{isEn ? 'Qty Delta' : 'الكمية'}</th>
                      <th className="px-4 py-2.5 text-start">{isEn ? 'Unit Cost' : 'سعر الوحدة'}</th>
                      <th className="px-4 py-2.5 text-start">{isEn ? 'Value' : 'القيمة'}</th>
                      <th className="px-4 py-2.5 text-start">{isEn ? 'Reference' : 'المرجع'}</th>
                      <th className="px-4 py-2.5 text-start">{isEn ? 'Notes' : 'البيان'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredMovements.slice(0, 60).map((mv) => {
                      const meta = MOVEMENT_META[mv.type];
                      return (
                        <tr key={mv.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-2.5">
                            <span className={`inline-block px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${meta.cls}`}>
                              {isEn ? meta.en : meta.ar}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 font-bold text-[#0E1B3D] dark:text-white">{mv.itemName}</td>
                          <td
                            className={`px-4 py-2.5 font-extrabold tabular-nums ${
                              mv.quantityDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {mv.quantityDelta >= 0 ? '+' : ''}
                            {Number(mv.quantityDelta.toFixed(3))} {mv.unit}
                          </td>
                          <td className="px-4 py-2.5 tabular-nums text-slate-600 dark:text-slate-300">
                            {mv.unitCost.toLocaleString()} {currency}
                          </td>
                          <td className="px-4 py-2.5 tabular-nums font-bold text-[#0E1B3D] dark:text-white">
                            {mv.totalValue.toLocaleString()} {currency}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">{mv.reference}</td>
                          <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{mv.notes}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SUPPLIERS, 6-STEP PROCUREMENT & MULTI-LINE PURCHASE ORDERS */}
      {subTab === 'purchasing' && (
        <div className="space-y-6">
          {/* 6-Step Procurement Lifecycle Bar */}
          <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 mb-3">
              {isEn ? '6-Step Procurement & Payable Lifecycle' : 'دورة المشتريات وسداد الموردين (6 مراحل مترابطة)'}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {[
                { ar: '١. طلب احتياج', en: '1. Requisition', val: poStageCounts.requisition, cls: 'text-amber-600 dark:text-amber-400' },
                { ar: '٢. اعتماد الطلب', en: '2. Approved', val: poStageCounts.approved, cls: 'text-[#0E1B3D] dark:text-white' },
                { ar: '٣. إرسال للمورد', en: '3. Ordered', val: poStageCounts.ordered, cls: 'text-sky-600 dark:text-sky-400' },
                { ar: '٤. استلام فعلي', en: '4. Received', val: poStageCounts.received, cls: 'text-indigo-600 dark:text-indigo-400' },
                { ar: '٥. فاتورة وضريبة', en: '5. Invoiced', val: poStageCounts.invoiced, cls: 'text-purple-600 dark:text-purple-400' },
                { ar: '٦. سداد المورد', en: '6. Paid', val: poStageCounts.paid, cls: 'text-emerald-600 dark:text-emerald-400' },
              ].map((st) => (
                <div
                  key={st.en}
                  className="rounded-xl bg-[#FAF6EE] dark:bg-slate-800 border border-[#E6D9C3] dark:border-slate-700 px-3 py-2 text-center"
                >
                  <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    {isEn ? st.en : st.ar}
                  </div>
                  <div className={`text-base font-extrabold tabular-nums mt-0.5 ${st.cls}`}>{st.val}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Multi-Line PO Builder */}
            <form
              onSubmit={handleCreatePo}
              className="lg:col-span-7 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                  <ShoppingCart className="w-4 h-4 text-[#0EA5E9]" />
                  <span>
                    {isEn
                      ? 'Multi-Line Purchase Order (Unit Conversion + Pre-Receipt Variance)'
                      : 'إصدار أمر شراء متعدد الأصناف (دعم وحدات العبوة/الكرتونة والضريبة)'}
                  </span>
                </div>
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
              </div>

              {/* Add Line Sub-Box */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#FAF6EE] dark:bg-slate-800/50 p-3.5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                  <div className="sm:col-span-4">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      {isEn ? 'Raw Material' : 'المادة الخام'}
                    </label>
                    <select
                      value={poItemId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setPoItemId(nextId);
                        const found = inventoryItems.find((i) => i.id === nextId);
                        if (found) {
                          setPoUnit(found.baseUnit);
                          setPoCost(found.weightedAvgCost);
                        }
                      }}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                    >
                      {inventoryItems.map((i) => (
                        <option key={i.id} value={i.id}>
                          {isEn ? i.nameEn : i.nameAr} ({i.baseUnit})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      {isEn ? 'Qty' : 'الكمية'}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={poQty}
                      onChange={(e) => setPoQty(Number(e.target.value) || 0)}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      {isEn ? 'Buy Unit' : 'وحدة الشراء'}
                    </label>
                    <select
                      value={poUnit}
                      onChange={(e) => setPoUnit(e.target.value as MeasureUnit)}
                      className="w-full px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                    >
                      {MEASURE_UNITS_META.map((u) => (
                        <option key={u.unit} value={u.unit}>
                          {isEn ? u.en : u.ar}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      {isEn ? 'Price/Unit' : 'سعر الوحدة'}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={poCost}
                      onChange={(e) => setPoCost(Number(e.target.value) || 0)}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">VAT %</label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      max="30"
                      value={poVatRate}
                      onChange={(e) => setPoVatRate(Number(e.target.value) || 0)}
                      className="w-full px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                    {isEn ? 'Live variance vs current WAC:' : 'انحراف السعر عن المتوسط الحالي:'}{' '}
                    <span
                      className={
                        poLinePreviewVariance >= 8
                          ? 'text-rose-600 dark:text-rose-400 font-extrabold'
                          : poLinePreviewVariance >= 3
                            ? 'text-amber-600 font-extrabold'
                            : 'text-emerald-600 dark:text-emerald-400 font-extrabold'
                      }
                    >
                      {poLinePreviewVariance > 0 ? `+${poLinePreviewVariance}%` : `${poLinePreviewVariance}%`}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleAddPoLineToCart}
                    className="px-3 py-1.5 rounded-lg bg-[#0EA5E9] text-white text-[11px] font-extrabold inline-flex items-center gap-1 hover:opacity-90"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Add Line to PO' : 'إضافة الصنف للسلة'}</span>
                  </button>
                </div>
              </div>

              {/* Draft PO Lines Cart */}
              {poDraftLines.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn ? `PO Cart (${poDraftLines.length} lines)` : `أصناف أمر الشراء المجمّع (${poDraftLines.length})`}
                  </div>
                  {poDraftLines.map((line) => {
                    const inv = inventoryItems.find((i) => i.id === line.inventoryItemId);
                    return (
                      <div
                        key={line.id}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="font-bold text-[#0E1B3D] dark:text-white">
                          {inv ? (isEn ? inv.nameEn : inv.nameAr) : line.inventoryItemId} — {line.quantity} {line.unit} × {line.unitCost}
                        </div>
                        <div className="flex items-center gap-3 tabular-nums">
                          <span className="font-extrabold text-slate-700 dark:text-slate-200">
                            {(line.quantity * line.unitCost).toLocaleString()} {currency}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPoDraftLines((prev) => prev.filter((l) => l.id !== line.id))}
                            className="text-rose-500 hover:text-rose-700"
                            aria-label={isEn ? 'Remove line' : 'حذف الصنف'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs font-extrabold text-[#0E1B3D] dark:text-[#FDBA74] tabular-nums">
                    <span>
                      {isEn ? 'Subtotal:' : 'قبل الضريبة:'} {poDraftTotals.subtotal.toLocaleString()} · VAT: {poDraftTotals.vat.toLocaleString()}
                    </span>
                    <span>
                      {isEn ? 'Grand Total:' : 'الإجمالي:'} {poDraftTotals.total.toLocaleString()} {currency}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={poReceiveNow}
                    onChange={(e) => setPoReceiveNow(e.target.checked)}
                    className="rounded accent-[#0EA5E9]"
                  />
                  <span>
                    {isEn ? 'Receive now & post Hesabaty journal' : 'استلام فوري + قيد ضريبة المدخلات وحساب المورد'}
                  </span>
                </label>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold hover:opacity-90"
                >
                  {poDraftLines.length > 0
                    ? isEn
                      ? `Submit PO (${poDraftLines.length} lines)`
                      : `اعتماد أمر الشراء (${poDraftLines.length} أصناف)`
                    : isEn
                      ? 'Submit Purchase Order'
                      : 'اعتماد أمر الشراء'}
                </button>
              </div>
              {poFeedback && (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  {poFeedback}
                </div>
              )}
            </form>

            {/* Add Supplier & AP Balance */}
            <form
              onSubmit={handleCreateSupplier}
              className="lg:col-span-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Suppliers Directory & Live AP Balance' : 'دليل الموردين والأرصدة الآجلة (مربوطة مع 2010)'}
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
              <div className="space-y-2 pt-2 max-h-56 overflow-y-auto">
                {suppliers.map((sup) => (
                  <div
                    key={sup.id}
                    className="px-3 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-800/60 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-extrabold text-[#0E1B3D] dark:text-white">
                        {isEn ? sup.nameEn : sup.nameAr}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {sup.category} · {sup.phone}
                      </div>
                    </div>
                    <div className="text-end">
                      <div className="text-[10px] text-slate-400 font-bold">
                        {isEn ? 'Payable' : 'مستحق'}
                      </div>
                      <div className="font-extrabold tabular-nums text-[#0E1B3D] dark:text-[#FDBA74]">
                        {sup.balancePayable.toLocaleString()} {currency}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </form>
          </div>

          {/* PO Ledger & Price Variance Alerts & Settlement */}
          <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn ? 'Purchase Orders, Pre-Receipt Variance & Settlement' : 'سجل أوامر الشراء، انحراف السعر قبل الاستلام، والسداد'}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-[#FAF6EE] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-extrabold">
                  <tr>
                    <th className="px-4 py-3 text-start">PO #</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Supplier' : 'المورد'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Items' : 'الأصناف'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Pre-Receipt Variance' : 'انحراف السعر'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Input VAT' : 'ضريبة مدخلات'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Total' : 'الإجمالي'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Action / Status' : 'الإجراء / الحالة'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {purchaseOrders.map((po) => {
                    const lineVars = po.lines.map((l) => {
                      const inv = inventoryItems.find((i) => i.id === l.inventoryItemId);
                      return inv ? evaluatePurchasePriceVariance(inv, po) : null;
                    });
                    const topVar =
                      lineVars.reduce<(typeof lineVars)[number]>(
                        (worst, cur) =>
                          cur && (!worst || Math.abs(cur.variancePercent) > Math.abs(worst.variancePercent))
                            ? cur
                            : worst,
                        null,
                      ) || { variancePercent: 0, status: 'normal' as const, referenceCost: 0 };
                    return (
                      <tr key={po.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-mono font-bold text-[#0E1B3D] dark:text-white">
                          {po.poNumber}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-700 dark:text-slate-200">
                          {po.supplierName}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300 max-w-xs">
                          <div className="space-y-0.5">
                            {po.lines.map((l, idx) => (
                              <div key={`${l.inventoryItemId}-${idx}`}>
                                {l.itemName} ({l.quantity} {l.unit} × {l.unitCost})
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 tabular-nums font-bold">
                          <span
                            className={
                              topVar.status === 'spike'
                                ? 'text-rose-600 dark:text-rose-400'
                                : topVar.status === 'warning'
                                  ? 'text-amber-600'
                                  : 'text-emerald-600 dark:text-emerald-400'
                            }
                          >
                            {topVar.variancePercent > 0 ? `+${topVar.variancePercent}%` : `${topVar.variancePercent}%`}
                          </span>
                          {topVar.referenceCost > 0 && (
                            <div className="text-[10px] font-normal text-slate-400">
                              {isEn ? `Ref: ${topVar.referenceCost}` : `مرجع: ${topVar.referenceCost}`}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-slate-600 dark:text-slate-300">
                          {po.inputVat.toLocaleString()} {currency}
                        </td>
                        <td className="px-4 py-3 tabular-nums font-extrabold text-[#0E1B3D] dark:text-white">
                          {po.totalAmount.toLocaleString()} {currency}
                        </td>
                        <td className="px-4 py-3">
                          {po.status === 'ordered' && (
                            <button
                              type="button"
                              onClick={() => markPoReceived(po.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#0EA5E9] text-white text-[11px] font-extrabold hover:opacity-90"
                            >
                              {isEn ? 'Mark Received' : 'تأكيد الاستلام'}
                            </button>
                          )}
                          {po.status === 'received' && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => payPurchaseOrder(po.id, 'cash')}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[10px] font-extrabold inline-flex items-center gap-1 hover:opacity-90"
                              >
                                <Banknote className="w-3 h-3" />
                                <span>{isEn ? 'Pay Cash' : 'سداد كاش'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => payPurchaseOrder(po.id, 'bank')}
                                className="px-2.5 py-1.5 rounded-lg bg-[#0E1B3D] dark:bg-[#E8833A] text-white dark:text-slate-950 text-[10px] font-extrabold inline-flex items-center gap-1 hover:opacity-90"
                              >
                                <CreditCard className="w-3 h-3" />
                                <span>{isEn ? 'Pay Bank' : 'سداد بنكي'}</span>
                              </button>
                            </div>
                          )}
                          {po.status === 'paid' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {isEn ? 'Paid & Settled' : 'مدفوع ومسدد'}
                            </span>
                          )}
                          {po.status === 'draft' && (
                            <span className="text-[11px] font-bold text-slate-500">
                              {isEn ? 'Draft' : 'مسودة'}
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

      {/* TAB 3: RECIPE BOM, UNLINKED MENU ALERT & TRUE PRODUCT COST */}
      {subTab === 'recipes' && (
        <div className="space-y-5">
          {/* Unlinked Menu Items Warning Banner */}
          {unlinkedMenuItems.length > 0 && (
            <div className="rounded-2xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/90 dark:bg-amber-950/30 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    {isEn
                      ? `${unlinkedMenuItems.length} menu item(s) have NO linked recipe BOM yet — orders fall back to an estimated 28% COGS.`
                      : `يوجد ${unlinkedMenuItems.length} صنف بالمنيو غير مربوط بوصفة تكلفة (BOM) — يُحسب لها تقديراً 28% بدون خصم فعلي من المخزن!`}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {unlinkedMenuItems.slice(0, 8).map((mi) => (
                  <button
                    key={mi.id}
                    type="button"
                    onClick={() => handleQuickCreateFromMenu(mi)}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-[11px] font-extrabold text-[#0E1B3D] dark:text-white hover:border-[#0EA5E9] inline-flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3 text-[#0EA5E9]" />
                    <span>{isEn ? `Create BOM: ${mi.nameEn}` : `إنشاء وصفة: ${mi.nameAr}`}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Left: Recipe Selector & Create New */}
            <div className="xl:col-span-4 space-y-4">
              <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
                <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn ? 'Standardized BOM Recipes' : 'الوصفات المعيارية للمنيو'} ({recipes.length})
                </div>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {recipes.map((rec) => {
                    const bd = calculateRecipeTrueCost(rec, inventoryItems);
                    const isSel = selectedRecipe?.id === rec.id;
                    const linked = menuItems.find(
                      (m) =>
                        (rec.menuItemId && m.id === rec.menuItemId) ||
                        m.nameAr.trim().toLowerCase() === rec.nameAr.trim().toLowerCase(),
                    );
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => {
                          setSelectedRecipeId(rec.id);
                          setRecipeMsg(null);
                        }}
                        className={`w-full text-start p-3 rounded-xl border transition-colors ${
                          isSel
                            ? 'border-[#0E1B3D] bg-[#0E1B3D] text-white dark:border-[#E8833A] dark:bg-[#E8833A] dark:text-slate-950'
                            : 'border-[#E6D9C3] dark:border-slate-700 bg-[#FAF6EE] dark:bg-slate-800 text-[#0E1B3D] dark:text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold">{isEn ? rec.nameEn : rec.nameAr}</span>
                          <span className="text-[11px] font-bold tabular-nums opacity-90">
                            {bd.foodCostPercent}% FC
                          </span>
                        </div>
                        <div className="text-[11px] opacity-80 mt-1 tabular-nums flex items-center justify-between gap-2">
                          <span>
                            {bd.trueProductCost} / {rec.sellingPrice} {currency}
                          </span>
                          <span className="text-[10px]">
                            {linked ? (isEn ? 'Linked' : 'مربوط بالمنيو') : isEn ? 'Unlinked' : 'غير مربوط'}
                          </span>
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
                <select
                  value={newRecMenuItemId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setNewRecMenuItemId(id);
                    const found = menuItems.find((m) => m.id === id);
                    if (found) {
                      setNewRecNameAr(found.nameAr);
                      setNewRecPrice(found.basePrice);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                >
                  <option value="">{isEn ? 'Optional: Link to Menu Item...' : 'اختياري: اربط بصنف من المنيو...'}</option>
                  {menuItems.map((m) => (
                    <option key={m.id} value={m.id}>
                      {isEn ? m.nameEn : m.nameAr} ({m.basePrice} {currency})
                    </option>
                  ))}
                </select>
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
                      {isEn ? 'Yield Servings' : 'عدد الحصص'}
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={newRecYield}
                      onChange={(e) => setNewRecYield(Number(e.target.value) || 1)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">
                      {isEn ? 'Target Food Cost %' : 'هدف خامات %'}
                    </label>
                    <input
                      type="number"
                      min="10"
                      max="80"
                      value={newRecTargetPct}
                      onChange={(e) => setNewRecTargetPct(Number(e.target.value) || 30)}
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
                        {isEn ? 'True Product Cost Equation (Edible-Portion Yield)' : 'معادلة التكلفة الحقيقية للوجبة (حساب التصافي والهدر الفعلي)'}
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

                  {/* Link & Editable Yield / Pricing / Cost Parameters */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#FAF6EE] dark:bg-slate-800/50 p-3.5 space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                      <div className="col-span-2 sm:col-span-2">
                        <label className="flex items-center gap-1 text-[10px] font-bold text-slate-500 mb-1">
                          <Link2 className="w-3 h-3" />
                          <span>{isEn ? 'Linked Menu Item' : 'ربط بصنف المنيو'}</span>
                        </label>
                        <select
                          value={selectedRecipe.menuItemId || ''}
                          onChange={(e) =>
                            handleUpdateSelectedRecipeField({ menuItemId: e.target.value || undefined })
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                        >
                          <option value="">{isEn ? 'Not Linked' : 'غير مربوط'}</option>
                          {menuItems.map((m) => (
                            <option key={m.id} value={m.id}>
                              {isEn ? m.nameEn : m.nameAr}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          {isEn ? 'Yield (Serv.)' : 'الحصص'}
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={selectedRecipe.yieldServings}
                          onChange={(e) =>
                            handleUpdateSelectedRecipeField({
                              yieldServings: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          {isEn ? 'Sell Price' : 'سعر البيع'}
                        </label>
                        <input
                          type="number"
                          value={selectedRecipe.sellingPrice}
                          onChange={(e) =>
                            handleUpdateSelectedRecipeField({
                              sellingPrice: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          {isEn ? 'Target FC %' : 'هدف خامات %'}
                        </label>
                        <input
                          type="number"
                          min="10"
                          max="80"
                          value={selectedRecipe.targetFoodCostPercent || 30}
                          onChange={(e) =>
                            handleUpdateSelectedRecipeField({
                              targetFoodCostPercent: Math.min(80, Math.max(10, Number(e.target.value) || 30)),
                            })
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          {isEn ? 'Prep Labor' : 'عمالة/طبق'}
                        </label>
                        <input
                          type="number"
                          value={selectedRecipe.prepLaborPerUnit}
                          onChange={(e) =>
                            handleUpdateSelectedRecipeField({
                              prepLaborPerUnit: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          {isEn ? 'Packaging' : 'التغليف'}
                        </label>
                        <input
                          type="number"
                          value={selectedRecipe.packagingPerUnit}
                          onChange={(e) =>
                            handleUpdateSelectedRecipeField({
                              packagingPerUnit: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          {isEn ? 'Overhead' : 'التشغيل'}
                        </label>
                        <input
                          type="number"
                          value={selectedRecipe.overheadPerUnit}
                          onChange={(e) =>
                            handleUpdateSelectedRecipeField({
                              overheadPerUnit: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                        />
                      </div>
                      <div className="col-span-2 flex flex-wrap items-center gap-2 text-[11px] font-bold">
                        <span className="text-slate-600 dark:text-slate-300">
                          {isEn ? 'Suggested Price:' : 'السعر المقترح:'}{' '}
                          <strong className="text-[#0EA5E9] tabular-nums">
                            {selectedRecipeBreakdown.suggestedSellingPrice} {currency}
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateSelectedRecipeField({
                              sellingPrice: selectedRecipeBreakdown.suggestedSellingPrice,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg border border-[#0EA5E9] text-[#0EA5E9] text-[10px] font-extrabold hover:bg-[#0EA5E9] hover:text-white transition-colors"
                        >
                          {isEn ? 'Apply Suggested' : 'تطبيق السعر المقترح'}
                        </button>
                      </div>
                      <div className="col-span-2 text-end">
                        <button
                          type="button"
                          onClick={handleSnapshotSelectedRecipe}
                          className="px-3 py-1.5 rounded-lg bg-[#0E1B3D] dark:bg-[#E8833A] text-white dark:text-slate-950 text-[11px] font-extrabold hover:opacity-90"
                        >
                          {isEn ? 'Save New Version Snapshot' : 'حفظ إصدار جديد بالتكلفة'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {recipeMsg && (
                    <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      {recipeMsg}
                    </div>
                  )}

                  {/* 5-bucket cost formula bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                    <div className="rounded-xl bg-[#FAF6EE] dark:bg-slate-800 p-3">
                      <div className="text-[10px] font-bold text-slate-500">
                        {isEn ? 'Net Ingredients' : 'صافي الخامات/حصة'}
                      </div>
                      <div className="font-extrabold text-[#0E1B3D] dark:text-white tabular-nums mt-0.5">
                        {selectedRecipeBreakdown.ingredientCostPerServing} {currency}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FAF6EE] dark:bg-slate-800 p-3">
                      <div className="text-[10px] font-bold text-slate-500">
                        {isEn ? '+ Yield Loss Buffer' : '+ فرق التصافي والهدر'}
                      </div>
                      <div className="font-extrabold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
                        +{selectedRecipeBreakdown.wasteLossBuffer} {currency}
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
                      <div className="text-[10px] opacity-80 tabular-nums">
                        FC: {selectedRecipeBreakdown.foodCostPercent}% (
                        {selectedRecipeBreakdown.varianceFromTargetPct > 0
                          ? `+${selectedRecipeBreakdown.varianceFromTargetPct}%`
                          : `${selectedRecipeBreakdown.varianceFromTargetPct}%`}
                        )
                      </div>
                    </div>
                  </div>

                  {/* Ingredients BOM List */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                      {isEn
                        ? `Recipe Ingredients (BOM) — Divided by ${selectedRecipe.yieldServings} serving(s)`
                        : `مكونات الوصفة المعيارية (مقسمة على ${selectedRecipe.yieldServings} حصة)`}
                    </div>
                    <div className="space-y-2">
                      {selectedRecipe.ingredients.map((ing) => {
                        const inv = inventoryItems.find((i) => i.id === ing.inventoryItemId);
                        if (!inv) return null;
                        const baseQ = convertUnitQuantity(ing.quantity, ing.unit, inv.baseUnit);
                        const yieldFactor = computeWasteYieldFactor(ing.wastePercent);
                        const yieldDiv = Math.max(1, selectedRecipe.yieldServings || 1);
                        const lineCostPerServing = (baseQ * inv.weightedAvgCost * yieldFactor) / yieldDiv;
                        return (
                          <div
                            key={ing.inventoryItemId}
                            className="px-3 py-2 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="font-bold text-[#0E1B3D] dark:text-white">
                              {isEn ? inv.nameEn : inv.nameAr}
                            </div>
                            <div className="flex items-center gap-3 tabular-nums">
                              <span className="font-semibold text-slate-600 dark:text-slate-300">
                                {ing.quantity} {ing.unit}
                              </span>
                              <span className="text-amber-600 font-bold">
                                {isEn
                                  ? `Trim ${ing.wastePercent}% (×${yieldFactor.toFixed(2)})`
                                  : `هدر ${ing.wastePercent}% (×${yieldFactor.toFixed(2)})`}
                              </span>
                              <span className="font-extrabold text-[#0E1B3D] dark:text-[#FDBA74]">
                                {lineCostPerServing.toFixed(2)} {currency}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveIngredient(ing.inventoryItemId)}
                                className="text-rose-500 hover:text-rose-700 p-1"
                                aria-label={isEn ? 'Remove ingredient' : 'حذف المكوّن'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Add / Update Ingredient with Waste % */}
                    <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 pt-2 items-end">
                      <div className="col-span-2 sm:col-span-4">
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          {isEn ? 'Ingredient' : 'المادة الخام'}
                        </label>
                        <select
                          value={newRecIngId}
                          onChange={(e) => setNewRecIngId(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                        >
                          {inventoryItems.map((i) => (
                            <option key={i.id} value={i.id}>
                              {isEn ? i.nameEn : i.nameAr}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          {isEn ? 'Qty' : 'الكمية'}
                        </label>
                        <input
                          type="number"
                          step="1"
                          value={newRecIngQty}
                          onChange={(e) => setNewRecIngQty(Number(e.target.value) || 0)}
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          {isEn ? 'Unit' : 'الوحدة'}
                        </label>
                        <select
                          value={newRecIngUnit}
                          onChange={(e) => setNewRecIngUnit(e.target.value as MeasureUnit)}
                          className="w-full px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                        >
                          {MEASURE_UNITS_META.map((u) => (
                            <option key={u.unit} value={u.unit}>
                              {u.unit}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          {isEn ? 'Trim %' : 'هدر %'}
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="90"
                          step="0.5"
                          value={newRecIngWaste}
                          onChange={(e) => setNewRecIngWaste(Number(e.target.value) || 0)}
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleAddIngredientToSelectedRecipe}
                        className="col-span-2 sm:col-span-2 px-3 py-2 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold hover:opacity-90"
                      >
                        {isEn ? '+ Save' : '+ إضافة'}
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
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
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
        </div>
      )}

      {/* TAB 4: REAL THEORETICAL VS ACTUAL VARIANCE, PHYSICAL STOCKTAKE & WASTE LOG */}
      {subTab === 'variance' && (
        <div className="space-y-6">
          {/* Variance Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5">
              <div className="text-[11px] font-bold text-slate-500">
                {isEn ? 'Settled Orders Audited' : 'الأوردرات المكتملة المحسوبة'}
              </div>
              <div className="text-lg font-extrabold text-[#0E1B3D] dark:text-white tabular-nums mt-0.5">
                {completedOrders.length}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5">
              <div className="text-[11px] font-bold text-slate-500">
                {isEn ? 'Recorded Waste Value' : 'قيمة الهدر المسجّل'}
              </div>
              <div className="text-lg font-extrabold text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
                {Math.round(financialSummary.wasteTotal).toLocaleString()} {currency}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5">
              <div className="text-[11px] font-bold text-slate-500">
                {isEn ? 'Unexplained Leakage' : 'تسرب غير مفسر'}
              </div>
              <div className="text-lg font-extrabold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
                {Math.round(totalUnexplainedVarianceValue).toLocaleString()} {currency}
              </div>
            </div>
            <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5">
              <div className="text-[11px] font-bold text-slate-500">
                {isEn ? 'Physical Counts Logged' : 'سجلات الجرد الفعلي'}
              </div>
              <div className="text-lg font-extrabold text-[#0EA5E9] tabular-nums mt-0.5">
                {physicalCounts.length}
              </div>
            </div>
          </div>

          {/* Real Theoretical vs Actual Table */}
          <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
              <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn
                  ? 'Real Theoretical (Orders × BOM) vs Actual Consumption & Root-Cause Scoring'
                  : 'مقارنة الاستهلاك النظري الفعلي (الأوردرات × الوصفات) مقابل المسحوب مع تحليل الأسباب المرجّحة'}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-[#FAF6EE] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-extrabold">
                  <tr>
                    <th className="px-4 py-3 text-start">{isEn ? 'Material' : 'الخامة'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Theoretical' : 'النظري'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Waste' : 'هدر مسجّل'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Unexplained' : 'فرق غير مفسر'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Cost Impact' : 'الأثر المالي'}</th>
                    <th className="px-4 py-3 text-start">{isEn ? 'Root Causes & Action' : 'الأسباب المرجّحة والإجراء'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {varianceRows.map((r) => (
                    <tr key={r.itemId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 align-top">
                      <td className="px-4 py-3 font-extrabold text-[#0E1B3D] dark:text-white">
                        {isEn ? r.itemNameEn : r.itemNameAr}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {r.theoreticalUsed} {r.unit}
                      </td>
                      <td className="px-4 py-3 tabular-nums font-bold text-amber-600 dark:text-amber-400">
                        {r.recordedWasteQty} {r.unit}
                      </td>
                      <td
                        className={`px-4 py-3 tabular-nums font-extrabold ${
                          r.unexplainedVarianceQty > 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {r.unexplainedVarianceQty > 0 ? `+${r.unexplainedVarianceQty}` : '0'} {r.unit}
                      </td>
                      <td
                        className={`px-4 py-3 tabular-nums font-extrabold ${
                          r.varianceCost > 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {r.varianceCost > 0 ? `-${r.varianceCost.toLocaleString()}` : '0'} {currency}
                      </td>
                      <td className="px-4 py-3 space-y-1 max-w-sm">
                        <div className="space-y-1">
                          {r.potentialCauses.slice(0, 2).map((c, ci) => (
                            <div key={`${c.cause}-${ci}`} className="flex items-center gap-2 text-[11px]">
                              <span className="font-extrabold tabular-nums text-[#0EA5E9] shrink-0">
                                {c.probabilityScore}%
                              </span>
                              <span className="text-slate-700 dark:text-slate-200 font-semibold">
                                {isEn ? c.noteEn : c.noteAr}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {isEn ? r.recommendedActionEn : r.recommendedActionAr}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Interactive Physical Stocktake Panel */}
          <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                <ClipboardCheck className="w-4 h-4 text-[#0EA5E9]" />
                <span>{isEn ? 'Physical Stocktake & Auto Journal Adjustment' : 'الجرد الفعلي للمخزن واعتماد فروقات التسوية (6020 / 1200)'}</span>
              </div>
              <span className="text-[11px] font-bold text-slate-500">
                {isEn
                  ? 'Leave blank for items not counted yet.'
                  : 'اترك الحقل فارغاً للأصناف التي لم تُجرد بعد.'}
              </span>
            </div>
            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-xs text-start">
                <thead className="bg-[#FAF6EE] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-extrabold sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-start">{isEn ? 'Material' : 'المادة الخام'}</th>
                    <th className="px-3 py-2 text-start">{isEn ? 'System Qty' : 'رصيد النظام'}</th>
                    <th className="px-3 py-2 text-start">{isEn ? 'Counted Qty' : 'الكمية الفعلية'}</th>
                    <th className="px-3 py-2 text-start">{isEn ? 'Live Diff' : 'الفرق'}</th>
                    <th className="px-3 py-2 text-start">{isEn ? 'Diff Value' : 'قيمة الفرق'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {inventoryItems.map((item) => {
                    const rawVal = countInputs[item.id];
                    const hasVal = rawVal !== undefined && rawVal !== '';
                    const counted = hasVal ? Number(rawVal) || 0 : item.currentStock;
                    const diff = hasVal ? Number((counted - item.currentStock).toFixed(3)) : 0;
                    const diffVal = hasVal ? Number((diff * item.weightedAvgCost).toFixed(2)) : 0;
                    return (
                      <tr key={item.id}>
                        <td className="px-3 py-2 font-bold text-[#0E1B3D] dark:text-white">
                          {isEn ? item.nameEn : item.nameAr}
                        </td>
                        <td className="px-3 py-2 tabular-nums text-slate-600 dark:text-slate-300">
                          {Number(item.currentStock.toFixed(3))} {item.baseUnit}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            value={rawVal ?? ''}
                            placeholder={String(item.currentStock)}
                            onChange={(e) =>
                              setCountInputs((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                          />
                        </td>
                        <td
                          className={`px-3 py-2 tabular-nums font-extrabold ${
                            !hasVal || diff === 0
                              ? 'text-slate-400'
                              : diff < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {hasVal ? `${diff > 0 ? '+' : ''}${diff} ${item.baseUnit}` : '-'}
                        </td>
                        <td
                          className={`px-3 py-2 tabular-nums font-bold ${
                            !hasVal || diffVal === 0
                              ? 'text-slate-400'
                              : diffVal < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {hasVal ? `${diffVal > 0 ? '+' : ''}${diffVal.toLocaleString()} ${currency}` : '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={countNotes}
                onChange={(e) => setCountNotes(e.target.value)}
                placeholder={isEn ? 'Stocktake notes (e.g. End-of-week shift count)...' : 'ملاحظات الجرد (مثال: جرد نهاية الأسبوع)...'}
                className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#0E1B3D] dark:text-white"
              />
              <button
                type="button"
                onClick={handleCommitPhysicalCount}
                className="px-4 py-2.5 rounded-xl bg-[#0E1B3D] dark:bg-[#E8833A] text-white dark:text-slate-950 text-xs font-extrabold hover:opacity-90"
              >
                {isEn ? 'Approve Count & Post Journal' : 'اعتماد فروقات الجرد وترحيل القيد'}
              </button>
            </div>
            {stocktakeMsg && (
              <div className="rounded-xl bg-sky-50 dark:bg-sky-950/50 px-3 py-2 text-xs font-bold text-sky-800 dark:text-sky-300">
                {stocktakeMsg}
              </div>
            )}
          </div>

          {/* Waste Form & Ledgers */}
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
                onChange={(e) => {
                  const id = e.target.value;
                  setWasteItemId(id);
                  const found = inventoryItems.find((i) => i.id === id);
                  if (found) setWasteUnit(found.baseUnit);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
              >
                {inventoryItems.map((i) => (
                  <option key={i.id} value={i.id}>
                    {isEn ? i.nameEn : i.nameAr} ({i.baseUnit})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={wasteQty}
                  onChange={(e) => setWasteQty(Number(e.target.value) || 0)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                />
                <select
                  value={wasteUnit}
                  onChange={(e) => setWasteUnit(e.target.value as MeasureUnit)}
                  className="px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                >
                  {MEASURE_UNITS_META.map((u) => (
                    <option key={u.unit} value={u.unit}>
                      {isEn ? u.en : u.ar}
                    </option>
                  ))}
                </select>
                <select
                  value={wasteReason}
                  onChange={(e) => setWasteReason(e.target.value as TygosWasteLog['reason'])}
                  className="px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-bold text-[#0E1B3D] dark:text-white"
                >
                  <option value="prep_trim">{isEn ? 'Prep Trim' : 'تشذيب'}</option>
                  <option value="over_portion">{isEn ? 'Over Portion' : 'زيادة جرامات'}</option>
                  <option value="spoilage">{isEn ? 'Spoilage' : 'تلف تبريد'}</option>
                  <option value="kitchen_mistake">{isEn ? 'Mistake' : 'خطأ تحضير'}</option>
                  <option value="expired">{isEn ? 'Expired' : 'صلاحية'}</option>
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

            <div className="lg:col-span-7 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="space-y-2">
                <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn ? 'Recent Waste Log Ledger' : 'سجل التوالف والهدر الأخير'}
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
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

              {physicalCounts.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn ? 'Recent Physical Count Adjustments' : 'آخر تسويات الجرد الفعلي'}
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {physicalCounts.slice(0, 15).map((pc) => (
                      <div
                        key={pc.id}
                        className="px-3 py-2 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-[#0E1B3D] dark:text-white">{pc.itemName}</span>
                          <span className="text-[11px] text-slate-500 ms-2 tabular-nums">
                            ({pc.systemQty} → {pc.countedQty} {pc.unit})
                          </span>
                        </div>
                        <span
                          className={`font-extrabold tabular-nums ${
                            pc.varianceValue < 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {pc.varianceValue > 0 ? '+' : ''}
                          {pc.varianceValue.toLocaleString()} {currency}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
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

      {/* TAB: MULTI-LEVEL SUB-RECIPES & PRODUCTION ORDERS */}
      {subTab === 'prep' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!srName.trim() || !srOutItemId) return;
              saveSubRecipe({
                id: `sr_${Date.now()}`,
                restaurantId: activeRestaurant.id,
                nameAr: srName.trim(),
                nameEn: srName.trim(),
                outputItemId: srOutItemId,
                outputQty: Math.max(0.1, Number(srOutQty) || 1),
                outputUnit: srOutUnit,
                yieldPercent: Math.min(100, Math.max(10, Number(srYieldPct) || 90)),
                mode: srMode,
                ingredients: srIngId
                  ? [
                      {
                        inventoryItemId: srIngId,
                        quantity: Math.max(1, Number(srIngQty) || 100),
                        unit: srIngUnit,
                        wastePercent: Math.max(0, 100 - (Number(srYieldPct) || 90)),
                      },
                    ]
                  : [],
                updatedAt: new Date().toISOString(),
              });
              setSrName('');
              setPrepMsg({
                ok: true,
                text: isEn ? 'Sub-recipe saved and ready for batch production.' : 'تم حفظ الوصفة الفرعية (Sub-Recipe) بنجاح.',
              });
            }}
            className="xl:col-span-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Create Sub-Recipe (Marinade / Sauce / Dough)' : 'إنشاء وصفة فرعية (مارينيه / صوص / عجينة)'}
              </h3>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-[#0EA5E9]/15 text-[#0EA5E9]">
                {operatingBlueprint.recipeMode === 'production_orders'
                  ? (isEn ? 'Production Orders' : 'أوامر إنتاج')
                  : (isEn ? 'Backflushing' : 'تفكيك تلقائي')}
              </span>
            </div>
            <input
              type="text"
              value={srName}
              onChange={(e) => setSrName(e.target.value)}
              placeholder={isEn ? 'e.g. Garlic Herb Marinade' : 'مثال: تتبيلة الشاورما / صوص الجبنة'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500">{isEn ? 'Output Stock Card' : 'صنف الرصيد الناتج'}</span>
                <select
                  value={srOutItemId}
                  onChange={(e) => setSrOutItemId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                >
                  {inventoryItems.map((i) => (
                    <option key={i.id} value={i.id}>
                      {isEn ? i.nameEn : i.nameAr}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500">{isEn ? 'Deduction Mode' : 'أسلوب الخصم'}</span>
                <select
                  value={srMode}
                  onChange={(e) => setSrMode(e.target.value as 'backflushing' | 'production_orders')}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-[#0E1B3D] dark:text-white"
                >
                  <option value="production_orders">{isEn ? 'Production Orders' : 'أمر إنتاج داخلي'}</option>
                  <option value="backflushing">{isEn ? 'Backflushing' : 'تفكيك تلقائي'}</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={srOutQty}
                onChange={(e) => setSrOutQty(Number(e.target.value) || 1)}
                className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
              />
              <select
                value={srOutUnit}
                onChange={(e) => setSrOutUnit(e.target.value as MeasureUnit)}
                className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
              >
                {MEASURE_UNITS_META.map((u) => (
                  <option key={u.unit} value={u.unit}>{isEn ? u.en : u.ar}</option>
                ))}
              </select>
              <input
                type="number"
                min="10"
                max="100"
                value={srYieldPct}
                onChange={(e) => setSrYieldPct(Number(e.target.value) || 90)}
                placeholder="Yield %"
                className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
              />
            </div>
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="text-[11px] font-bold text-slate-500">
                {isEn ? 'Primary Raw Ingredient' : 'المكوّن الخام الأساسي للتصنيع'}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={srIngId}
                  onChange={(e) => setSrIngId(e.target.value)}
                  className="col-span-1 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-[#0E1B3D] dark:text-white"
                >
                  {inventoryItems.map((i) => (
                    <option key={i.id} value={i.id}>{isEn ? i.nameEn : i.nameAr}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  value={srIngQty}
                  onChange={(e) => setSrIngQty(Number(e.target.value) || 100)}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums text-[#0E1B3D] dark:text-white"
                />
                <select
                  value={srIngUnit}
                  onChange={(e) => setSrIngUnit(e.target.value as MeasureUnit)}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white"
                >
                  {MEASURE_UNITS_META.map((u) => (
                    <option key={u.unit} value={u.unit}>{isEn ? u.en : u.ar}</option>
                  ))}
                </select>
              </div>
            </div>
            {prepMsg && (
              <div className={`rounded-xl px-3 py-2 text-xs font-bold ${prepMsg.ok ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'}`}>
                {prepMsg.text}
              </div>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{isEn ? 'Save Sub-Recipe' : 'حفظ الوصفة الفرعية'}</span>
            </button>
          </form>

          <div className="xl:col-span-7 space-y-4">
            <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn ? `Saved Sub-Recipes (${subRecipes.length})` : `الوصفات الفرعية المسجلة (${subRecipes.length})`}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={prodSrcWh}
                    onChange={(e) => setProdSrcWh(e.target.value)}
                    className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold"
                  >
                    {warehouses.map((w) => <option key={w.id} value={w.id}>{isEn ? `From: ${w.nameEn}` : `من: ${w.nameAr}`}</option>)}
                  </select>
                  <select
                    value={prodDestWh}
                    onChange={(e) => setProdDestWh(e.target.value)}
                    className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold"
                  >
                    {warehouses.map((w) => <option key={w.id} value={w.id}>{isEn ? `To: ${w.nameEn}` : `إلى: ${w.nameAr}`}</option>)}
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={prodMultiplier}
                    onChange={(e) => setProdMultiplier(Math.max(1, Number(e.target.value) || 1))}
                    className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-bold tabular-nums"
                  />
                </div>
              </div>

              {subRecipes.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-[#D8CBB4] dark:border-slate-700 text-center text-xs text-slate-500">
                  {isEn
                    ? 'Add a marinade, sauce, or dough sub-recipe on the left to execute tracked production batches.'
                    : 'أضف أول تتبيلة أو صوص أو عجينة على اليمين عشان تصدر أوامر إنتاج داخلي من مطبخ التجهيزات.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {subRecipes.map((sr) => (
                    <div
                      key={sr.id}
                      className="p-3.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#FAF6EE] dark:bg-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-extrabold text-[#0E1B3D] dark:text-white">
                          {isEn ? sr.nameEn : sr.nameAr}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {sr.outputQty} {sr.outputUnit} · {isEn ? 'Yield' : 'التصافي'} {sr.yieldPercent}% · {sr.mode === 'production_orders' ? (isEn ? 'Batch Order' : 'أمر إنتاج') : (isEn ? 'Backflush' : 'تفكيك تلقائي')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const res = executeProductionOrder({
                            subRecipeId: sr.id,
                            multiplier: prodMultiplier,
                            sourceWarehouseId: prodSrcWh || warehouses[0]?.id || '',
                            destWarehouseId: prodDestWh || warehouses[0]?.id || '',
                            createdBy: activeStaffUser?.name || (isEn ? 'Prep Chef' : 'شيف التجهيزات'),
                          });
                          setPrepMsg({
                            ok: res.ok,
                            text: res.ok
                              ? isEn
                                ? `Executed ×${prodMultiplier} batch for ${sr.nameEn}`
                                : `تم تنفيذ أمر إنتاج (${prodMultiplier} دفعة) لـ ${sr.nameAr}`
                              : isEn
                                ? res.errorEn || 'Production failed'
                                : res.errorAr || 'تعذر تنفيذ أمر الإنتاج',
                          });
                        }}
                        className="px-3.5 py-2 rounded-xl bg-[#0EA5E9] text-white text-xs font-extrabold hover:opacity-90"
                      >
                        {isEn ? `Run Batch ×${prodMultiplier}` : `إصدار أمر إنتاج ×${prodMultiplier}`}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {productionOrders.length > 0 && (
              <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
                <h4 className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn ? 'Production Order History' : 'سجل أوامر الإنتاج الداخلي'}
                </h4>
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {productionOrders.map((po) => (
                    <div
                      key={po.id}
                      className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-mono font-extrabold text-[#0EA5E9]">{po.orderNumber}</span>
                        <span className="font-bold text-[#0E1B3D] dark:text-white ms-2">{po.subRecipeName}</span>
                        <span className="text-[11px] text-slate-500 ms-2">
                          {po.actualQty} {po.unit} · {po.createdBy}
                        </span>
                      </div>
                      <span className="font-extrabold tabular-nums text-[#0E1B3D] dark:text-[#FDBA74]">
                        {po.totalRawCost.toLocaleString()} {currency}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: AUTO 86 — INSTANT OUT-OF-STOCK & CHEF/BARMAN OVERRIDE */}
      {subTab === 'auto86' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white flex items-center gap-2">
                <Ban className="w-4 h-4 text-rose-500" />
                <span>
                  {isEn
                    ? 'Auto 86 Live Monitor (Reserves on Order Dispatch)'
                    : 'مراقبة Auto 86 — الإخفاء التلقائي لحظة إرسال الأوردر للمطبخ'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {isEn
                  ? 'Ingredients are reserved when tickets hit KDS (not on check close). Chefs/Barmen can approve controlled extra orders when physical prep remains.'
                  : 'يتم حجز الخامات لحظة إرسال الطلب للمطبخ (وليس إغلاق الشيك). يقدر الشيف أو البارمان يوافق على تشغيل عدد محدد من الأوردرات الإضافية لو عنده رصيد فعلي.'}
              </p>
            </div>
            {onOpenRequisitions && (
              <button
                type="button"
                onClick={onOpenRequisitions}
                className="px-4 py-2 rounded-xl bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold"
              >
                {isEn ? 'Request Replenishment' : 'افتح طلبيات الإدارات للصرف'}
              </button>
            )}
          </div>

          {auto86Alerts.length === 0 ? (
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 p-8 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <div className="text-sm font-extrabold text-emerald-800 dark:text-emerald-300">
                {isEn ? 'All linked menu dishes have sufficient operational stock!' : 'كل أصناف المنيو المرتبطة بالوصفات عندها رصيد تشغيلي كافٍ الآن'}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {auto86Alerts.map((al) => {
                const extraCount = overrideQtyMap[al.menuItemId] ?? 2;
                return (
                  <div
                    key={al.menuItemId}
                    className={`rounded-2xl border p-4 space-y-3 ${
                      al.status === 'override_active'
                        ? 'border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/20'
                        : 'border-rose-300 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                          {isEn ? al.menuItemNameEn : al.menuItemNameAr}
                        </div>
                        <div className="text-xs text-rose-700 dark:text-rose-300 font-semibold mt-0.5">
                          {isEn ? 'Blocking raw item:' : 'المكوّن الموقوف:'} {isEn ? al.blockingItemNameEn : al.blockingItemNameAr}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-1 rounded-lg ${
                          al.status === 'override_active'
                            ? 'bg-amber-200/80 text-amber-900'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {al.status === 'override_active'
                          ? (isEn ? `Override (${al.overrideRemaining} left)` : `تشغيل استثنائي (${al.overrideRemaining})`)
                          : (isEn ? 'Auto 86 Blocked' : 'موقوف تلقائياً')}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px] bg-white/80 dark:bg-slate-900/70 rounded-xl p-2.5">
                      <div>
                        <span className="text-slate-500 block">{isEn ? 'On Hand' : 'الرصيد'}</span>
                        <span className="font-extrabold tabular-nums">{al.currentStock} {al.unit}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">{isEn ? 'Reserved' : 'محجوز'}</span>
                        <span className="font-extrabold tabular-nums text-amber-600">{al.reservedQty} {al.unit}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">{isEn ? 'Available' : 'المتاح'}</span>
                        <span className="font-extrabold tabular-nums text-rose-600">{al.availableAfterReserve} {al.unit}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        max="50"
                        value={extraCount}
                        onChange={(e) =>
                          setOverrideQtyMap((p) => ({
                            ...p,
                            [al.menuItemId]: Math.max(1, Number(e.target.value) || 1),
                          }))
                        }
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-extrabold tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          grantAuto86Override(
                            al.menuItemId,
                            extraCount,
                            activeStaffUser?.name || (isEn ? 'Head Chef' : 'الشيف المسؤول'),
                          )
                        }
                        className="flex-1 py-1.5 px-3 rounded-lg bg-[#0E1B3D] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold"
                      >
                        {isEn ? `Approve +${extraCount} Orders` : `موافق / تشغيل ${extraCount} أوردر`}
                      </button>
                      {al.status === 'override_active' && (
                        <button
                          type="button"
                          onClick={() => clearAuto86Override(al.menuItemId)}
                          className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-600 text-xs font-bold"
                        >
                          {isEn ? 'Block Now' : 'إيقاف'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
