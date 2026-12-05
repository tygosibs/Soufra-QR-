import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from './AppContext';
import {
  createSeedAccounts,
  createSeedCrmCampaigns,
  createSeedHrProfiles,
  createSeedInventoryItems,
  createSeedJournalEntries,
  createSeedPurchaseOrders,
  createSeedRecipes,
  createSeedSuppliers,
  createSeedTreasuries,
  createSeedWarehouses,
  createSeedWasteLogs,
} from '../data/tygosUnits';
import { computeNewWeightedAverageCost, convertUnitQuantity } from '../services/tygosEngines';
import {
  hydrateTygosTenantFromSupabase,
  isRealTenantUuid,
  syncTygosTenantSnapshotToSupabase,
  type TygosCloudSnapshot,
} from '../lib/tygosCloudSync';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { dispatchTelegramEvent } from '../lib/telegramClient';
import type {
  MeasureUnit,
  SalatyUiStyle,
  TygosAccount,
  TygosCrmCampaign,
  TygosHrProfile,
  TygosInventoryItem,
  TygosJournalEntry,
  TygosPayrollRun,
  TygosPurchaseOrder,
  TygosRecipe,
  TygosStockTransfer,
  TygosSupplier,
  TygosTreasury,
  TygosUnitId,
  TygosWarehouse,
  TygosWasteLog,
} from '../types/tygos';

interface TenantTygosState {
  warehouses: TygosWarehouse[];
  inventoryItems: TygosInventoryItem[];
  transfers: TygosStockTransfer[];
  wasteLogs: TygosWasteLog[];
  recipes: TygosRecipe[];
  suppliers: TygosSupplier[];
  purchaseOrders: TygosPurchaseOrder[];
  accounts: TygosAccount[];
  treasuries: TygosTreasury[];
  journals: TygosJournalEntry[];
  hrProfiles: TygosHrProfile[];
  payrollRuns: TygosPayrollRun[];
  crmCampaigns: TygosCrmCampaign[];
  syncedOrderIds: string[];
}

const STORAGE_KEY = 'tygos_erp_store_v1';

function buildInitialTenantState(restaurantId: string): TenantTygosState {
  return {
    warehouses: createSeedWarehouses(restaurantId),
    inventoryItems: createSeedInventoryItems(restaurantId),
    transfers: [],
    wasteLogs: createSeedWasteLogs(restaurantId),
    recipes: createSeedRecipes(restaurantId),
    suppliers: createSeedSuppliers(restaurantId),
    purchaseOrders: createSeedPurchaseOrders(restaurantId),
    accounts: createSeedAccounts(restaurantId),
    treasuries: createSeedTreasuries(restaurantId),
    journals: createSeedJournalEntries(restaurantId),
    hrProfiles: createSeedHrProfiles(restaurantId),
    payrollRuns: [],
    crmCampaigns: createSeedCrmCampaigns(restaurantId),
    syncedOrderIds: ['ord_s_1040'],
  };
}

function loadStoreMap(): Record<string, TenantTygosState> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, TenantTygosState>) : {};
  } catch {
    return {};
  }
}

interface TygosContextValue {
  subscribedUnits: TygosUnitId[];
  salatyUiStyle: SalatyUiStyle;
  setSalatyUiStyle: (style: SalatyUiStyle) => void;
  toggleRestaurantUnit: (unitId: TygosUnitId, restaurantId?: string) => void;
  setRestaurantUnits: (units: TygosUnitId[], restaurantId?: string) => void;
  hasUnitAccess: (unitId: TygosUnitId) => boolean;

  warehouses: TygosWarehouse[];
  inventoryItems: TygosInventoryItem[];
  transfers: TygosStockTransfer[];
  wasteLogs: TygosWasteLog[];
  recipes: TygosRecipe[];
  suppliers: TygosSupplier[];
  purchaseOrders: TygosPurchaseOrder[];
  accounts: TygosAccount[];
  treasuries: TygosTreasury[];
  journals: TygosJournalEntry[];
  hrProfiles: TygosHrProfile[];
  payrollRuns: TygosPayrollRun[];
  crmCampaigns: TygosCrmCampaign[];

  // Live financial aggregates combining Soufra/Salaty + Taklefy + Hesabaty + Fareeqy
  financialSummary: {
    revenue: number;
    cogs: number;
    grossProfit: number;
    laborTotal: number;
    directLabor: number;
    indirectLabor: number;
    wasteTotal: number;
    overheadTotal: number;
    netProfit: number;
    foodCostPct: number;
    laborCostPct: number;
    outputVat: number;
    inputVat: number;
    netVat: number;
    lowStockCount: number;
  };

  // Actions across Taklefy, Hesabaty, Fareeqy & Amelai
  addInventoryItem: (input: {
    sku: string;
    nameAr: string;
    nameEn: string;
    category: string;
    baseUnit: MeasureUnit;
    warehouseId: string;
    currentStock: number;
    minStockAlert: number;
    weightedAvgCost: number;
  }) => void;
  transferStock: (input: {
    fromWarehouseId: string;
    toWarehouseId: string;
    itemId: string;
    quantity: number;
    notes?: string;
  }) => void;
  logWaste: (input: {
    itemId: string;
    quantity: number;
    reason: TygosWasteLog['reason'];
    notes: string;
    recordedBy: string;
  }) => void;
  saveRecipe: (recipe: TygosRecipe) => void;
  addSupplier: (input: {
    nameAr: string;
    nameEn: string;
    category: string;
    phone: string;
    paymentTermsDays: number;
  }) => void;
  createAndReceivePo: (input: {
    supplierId: string;
    warehouseId: string;
    inventoryItemId: string;
    quantity: number;
    unitCost: number;
    receiveNow: boolean;
  }) => void;
  markPoReceived: (poId: string) => void;
  postManualJournal: (input: {
    debitAccountCode: string;
    creditAccountCode: string;
    amount: number;
    descriptionAr: string;
    descriptionEn: string;
    costCenter?: string;
  }) => void;
  addHrProfile: (input: Omit<TygosHrProfile, 'id' | 'restaurantId'>) => void;
  updateHrAdvance: (hrId: string, delta: number) => void;
  runMonthlyPayroll: (monthLabel: string) => TygosPayrollRun;
  addCrmCampaign: (input: Omit<TygosCrmCampaign, 'id' | 'restaurantId' | 'sentCount' | 'redeemedCount' | 'createdAt'>) => void;
  toggleCrmCampaign: (campaignId: string) => void;
}

const TygosContext = createContext<TygosContextValue | null>(null);

const ALL_EIGHT_UNITS: TygosUnitId[] = [
  'soufra',
  'salaty',
  'taklefy',
  'hesabaty',
  'fareeqy',
  'amelai',
  'kayan',
  'alqayed',
];

export const TygosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeRestaurantId,
    activeRestaurant,
    restaurants,
    orders,
    updateRestaurant,
    isAuthenticated,
  } = useApp();

  const [storeMap, setStoreMap] = useState<Record<string, TenantTygosState>>(() => loadStoreMap());
  const storeMapRef = useRef(storeMap);
  storeMapRef.current = storeMap;
  const cloudSyncTimerRef = useRef<number | null>(null);
  const hydratedCloudTenantsRef = useRef<Set<string>>(new Set());
  const lastLocalCommitAtRef = useRef<number>(0);

  const restId =
    activeRestaurant?.id && activeRestaurant.id !== 'empty_placeholder'
      ? activeRestaurant.id
      : activeRestaurantId && activeRestaurantId !== 'empty_placeholder'
        ? activeRestaurantId
        : 'tygos_onboarding_draft';

  const currentState = useMemo<TenantTygosState>(() => {
    if (storeMap[restId]) return storeMap[restId];
    return buildInitialTenantState(restId);
  }, [storeMap, restId]);

  const applyCloudPatchToState = useCallback(
    (targetId: string, cloudPatch: Partial<TygosCloudSnapshot> | null) => {
      if (!cloudPatch) return;
      setStoreMap((prevMap) => {
        const base = prevMap[targetId] || buildInitialTenantState(targetId);
        const merged: TenantTygosState = {
          ...base,
          ...cloudPatch,
        };
        const nextMap = { ...prevMap, [targetId]: merged };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(nextMap));
        } catch {
          // ignore storage quota errors
        }
        return nextMap;
      });
    },
    [],
  );

  // Hydrate TYGOS ERP data from Supabase when opening an authenticated real UUID establishment
  useEffect(() => {
    if (!isAuthenticated || !isRealTenantUuid(restId)) return;
    if (hydratedCloudTenantsRef.current.has(restId)) return;
    hydratedCloudTenantsRef.current.add(restId);

    let cancelled = false;
    void hydrateTygosTenantFromSupabase(restId).then((cloudPatch) => {
      if (cancelled || !cloudPatch) return;
      applyCloudPatchToState(restId, cloudPatch);
    });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, restId, applyCloudPatchToState]);

  // Live Realtime subscription for TYGOS ERP inventory, POs, accounts & HR updates across devices
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !isAuthenticated || !isRealTenantUuid(restId)) return;

    let debounceTimer: number | null = null;
    const scheduleRefresh = () => {
      if (Date.now() - lastLocalCommitAtRef.current < 1500) return;
      if (debounceTimer) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        void hydrateTygosTenantFromSupabase(restId).then((patch) => {
          applyCloudPatchToState(restId, patch);
        });
      }, 300);
    };

    const channel = supabase
      .channel(`tygos_erp_live_${restId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tygos_inventory_items', filter: `restaurant_id=eq.${restId}` },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tygos_journal_entries', filter: `restaurant_id=eq.${restId}` },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tygos_purchase_orders', filter: `restaurant_id=eq.${restId}` },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tygos_warehouses', filter: `restaurant_id=eq.${restId}` },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tygos_accounts', filter: `restaurant_id=eq.${restId}` },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tygos_hr_profiles', filter: `restaurant_id=eq.${restId}` },
        scheduleRefresh,
      )
      .subscribe();

    return () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      void supabase?.removeChannel(channel);
    };
  }, [isAuthenticated, restId, applyCloudPatchToState]);

  const commitTenantState = useCallback(
    (updater: (prev: TenantTygosState) => TenantTygosState, targetRestId = restId) => {
      lastLocalCommitAtRef.current = Date.now();
      setStoreMap((prevMap) => {
        const base = prevMap[targetRestId] || buildInitialTenantState(targetRestId);
        const updated = updater(base);
        const nextMap = { ...prevMap, [targetRestId]: updated };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(nextMap));
        } catch {
          // ignore storage quota errors
        }
        if (isAuthenticated && isRealTenantUuid(targetRestId)) {
          if (cloudSyncTimerRef.current) {
            window.clearTimeout(cloudSyncTimerRef.current);
          }
          cloudSyncTimerRef.current = window.setTimeout(() => {
            void syncTygosTenantSnapshotToSupabase(targetRestId, updated);
          }, 650);
        }
        return nextMap;
      });
    },
    [restId, isAuthenticated],
  );

  // Automatic Cross-Module Pipeline:
  // When any Salaty/Soufra order completes, deduct Taklefy inventory & post Hesabaty journal automatically
  useEffect(() => {
    const completedForRest = orders.filter(
      (o) => o.restaurantId === restId && o.status === 'completed',
    );
    const alreadySynced = new Set(currentState.syncedOrderIds || []);
    const pendingToSync = completedForRest.filter((o) => !alreadySynced.has(o.id));
    if (pendingToSync.length === 0) return;

    commitTenantState((prev) => {
      let nextItems = [...prev.inventoryItems];
      const nextJournals = [...prev.journals];
      const nextAccounts = prev.accounts.map((a) => ({ ...a }));
      const nextTreasuries = prev.treasuries.map((t) => ({ ...t }));
      const nextSynced = [...(prev.syncedOrderIds || [])];

      const bumpAcc = (code: string, delta: number) => {
        const acc = nextAccounts.find((a) => a.code === code);
        if (acc) acc.balance = Number((acc.balance + delta).toFixed(2));
      };

      for (const ord of pendingToSync) {
        nextSynced.push(ord.id);
        let cogsSum = 0;

        for (const line of ord.items) {
          const matchedRecipe = prev.recipes.find(
            (r) =>
              r.menuItemId === line.menuItemId ||
              r.nameAr.toLowerCase() === line.nameAr.toLowerCase(),
          );
          if (matchedRecipe) {
            for (const ing of matchedRecipe.ingredients) {
              const invIdx = nextItems.findIndex((i) => i.id === ing.inventoryItemId);
              if (invIdx >= 0) {
                const inv = nextItems[invIdx];
                const rawBaseQty = convertUnitQuantity(
                  ing.quantity * line.quantity,
                  ing.unit,
                  inv.baseUnit,
                );
                const qtyWithWaste = rawBaseQty * (1 + (ing.wastePercent || 0) / 100);
                cogsSum += qtyWithWaste * inv.weightedAvgCost;
                nextItems[invIdx] = {
                  ...inv,
                  currentStock: Math.max(0, Number((inv.currentStock - qtyWithWaste).toFixed(3))),
                  updatedAt: new Date().toISOString(),
                };
              }
            }
          } else {
            cogsSum += line.lineTotal * 0.28;
          }
        }

        const cogsRounded = Number(cogsSum.toFixed(2));
        const netRev = Number(Math.max(0, ord.total - (ord.taxAmount || 0)).toFixed(2));
        const outVat = Number((ord.taxAmount || 0).toFixed(2));
        const isCash = ord.paymentMethod === 'cash';

        // Accounts & Treasuries updates
        bumpAcc(isCash ? '1010' : '1020', ord.total);
        bumpAcc('4010', netRev);
        bumpAcc('2210', outVat);
        bumpAcc('5010', cogsRounded);
        bumpAcc('1200', -cogsRounded);

        const tr = nextTreasuries.find((t) => t.kind === (isCash ? 'cash_safe' : 'bank'));
        if (tr) tr.balance = Number((tr.balance + ord.total).toFixed(2));

        nextJournals.unshift({
          id: `je_auto_${ord.id}`,
          restaurantId: restId,
          entryNumber: `JE-${ord.orderNumber}`,
          sourceModule: ord.tableNumber ? 'salaty_pos' : 'soufra_qr',
          referenceId: ord.orderNumber,
          descriptionAr: `قيد بيع تلقائي #${ord.orderNumber} (إيراد + ضريبة 14% + خصم تكلفة مخزون)`,
          descriptionEn: `Auto Sale Posting #${ord.orderNumber} (Revenue + Output VAT + COGS)`,
          lines: [
            {
              accountCode: isCash ? '1010' : '1020',
              accountNameAr: isCash ? 'النقدية بالخزينة ودرج الكاشير' : 'البنك وتحصيلات الفيزا',
              accountNameEn: isCash ? 'Cash Safe & POS Drawer' : 'Bank & Card Clearing',
              debit: ord.total,
              credit: 0,
              costCenter: ord.hallName || ord.orderType,
            },
            {
              accountCode: '4010',
              accountNameAr: 'إيرادات مبيعات المطعم',
              accountNameEn: 'F&B Sales Revenue',
              debit: 0,
              credit: netRev,
              costCenter: ord.hallName || ord.orderType,
            },
            {
              accountCode: '2210',
              accountNameAr: 'ضريبة مخرجات مستحقة (14%)',
              accountNameEn: 'Output VAT Payable (14%)',
              debit: 0,
              credit: outVat,
              costCenter: ord.hallName || ord.orderType,
            },
            {
              accountCode: '5010',
              accountNameAr: 'تكلفة المبيعات والخامات',
              accountNameEn: 'Cost of Goods Sold',
              debit: cogsRounded,
              credit: 0,
              costCenter: 'المطبخ',
            },
            {
              accountCode: '1200',
              accountNameAr: 'مخزون الخامات والمستودعات',
              accountNameEn: 'Raw Materials Inventory',
              debit: 0,
              credit: cogsRounded,
              costCenter: 'المطبخ',
            },
          ],
          totalAmount: ord.total,
          outputVatAmount: outVat,
          createdAt: new Date().toISOString(),
        });
      }

      return {
        ...prev,
        inventoryItems: nextItems,
        journals: nextJournals.slice(0, 80),
        accounts: nextAccounts,
        treasuries: nextTreasuries,
        syncedOrderIds: nextSynced,
      };
    });

    // Notify Telegram low-stock alert only for items that just dropped to/below minLevel on this sale
    if (isRealTenantUuid(restId)) {
      const crossedItems: TygosInventoryItem[] = [];
      for (const item of currentState.inventoryItems) {
        let deducted = 0;
        for (const ord of pendingToSync) {
          for (const line of ord.items) {
            const matchedRecipe = currentState.recipes.find(
              (r) =>
                r.menuItemId === line.menuItemId ||
                r.nameAr.toLowerCase() === line.nameAr.toLowerCase(),
            );
            const ing = matchedRecipe?.ingredients.find((g) => g.inventoryItemId === item.id);
            if (ing) {
              const rawBaseQty = convertUnitQuantity(
                ing.quantity * line.quantity,
                ing.unit,
                item.baseUnit,
              );
              deducted += rawBaseQty * (1 + (ing.wastePercent || 0) / 100);
            }
          }
        }
        const nextStock = Math.max(0, Number((item.currentStock - deducted).toFixed(3)));
        if (item.currentStock > item.minStockAlert && nextStock <= item.minStockAlert) {
          crossedItems.push({ ...item, currentStock: nextStock });
        }
      }
      if (crossedItems.length > 0) {
        const hourBucket = new Date().toISOString().slice(0, 13);
        void dispatchTelegramEvent({
          restaurantId: restId,
          eventType: 'low_stock',
          branchId: activeRestaurant?.activeBranchId || '',
          titleAr: `تنبيه نواقص مخزون (${crossedItems.length} أصناف وصلت لحد الأمان)`,
          bodyAr: 'يرجى مراجعة قسم المشتريات والمخزن (تكاليفي).',
          extraLines: crossedItems.slice(0, 6).map(
            (i) => `${i.nameAr}: المتاح ${i.currentStock} ${i.baseUnit} (الحد الأدنى ${i.minStockAlert})`,
          ),
          dedupeKey: `tg_low_stock_${restId}_${hourBucket}_${crossedItems.map((i) => i.id).join('_').slice(0, 40)}`,
        });
      }
    }
  }, [
    orders,
    restId,
    activeRestaurant?.activeBranchId,
    currentState.inventoryItems,
    currentState.recipes,
    currentState.syncedOrderIds,
    commitTenantState,
  ]);

  const subscribedUnits = useMemo<TygosUnitId[]>(() => {
    const raw = activeRestaurant?.subscribedUnits;
    if (Array.isArray(raw) && raw.length > 0) return raw;
    return ALL_EIGHT_UNITS;
  }, [activeRestaurant?.subscribedUnits]);

  const salatyUiStyle: SalatyUiStyle = activeRestaurant?.salatyUiStyle || 'navy_cream';

  const setSalatyUiStyle = useCallback(
    (style: SalatyUiStyle) => {
      if (activeRestaurant?.id && activeRestaurant.id !== 'empty_placeholder') {
        updateRestaurant(activeRestaurant.id, { salatyUiStyle: style });
      }
    },
    [activeRestaurant?.id, updateRestaurant],
  );

  const setRestaurantUnits = useCallback(
    (units: TygosUnitId[], targetRestId?: string) => {
      const idToUpdate = targetRestId || activeRestaurant?.id;
      if (!idToUpdate || idToUpdate === 'empty_placeholder') return;
      const expanded = new Set<TygosUnitId>(units.length > 0 ? units : ['soufra']);
      if (expanded.has('kayan')) {
        ['soufra', 'salaty', 'taklefy', 'hesabaty', 'fareeqy', 'amelai'].forEach((u) =>
          expanded.add(u as TygosUnitId),
        );
      }
      updateRestaurant(idToUpdate, { subscribedUnits: Array.from(expanded) });
    },
    [activeRestaurant?.id, updateRestaurant],
  );

  const toggleRestaurantUnit = useCallback(
    (unitId: TygosUnitId, targetRestId?: string) => {
      const idToUpdate = targetRestId || activeRestaurant?.id;
      if (!idToUpdate || idToUpdate === 'empty_placeholder') return;
      const targetRest = restaurants.find((r) => r.id === idToUpdate) || activeRestaurant;
      const current = new Set<TygosUnitId>(targetRest?.subscribedUnits || ALL_EIGHT_UNITS);
      if (current.has(unitId)) {
        if (current.size <= 1) return; // Always keep at least one unit active
        current.delete(unitId);
      } else {
        current.add(unitId);
        if (unitId === 'kayan') {
          ['soufra', 'salaty', 'taklefy', 'hesabaty', 'fareeqy', 'amelai'].forEach((u) =>
            current.add(u as TygosUnitId),
          );
        }
      }
      updateRestaurant(idToUpdate, { subscribedUnits: Array.from(current) });
    },
    [activeRestaurant, restaurants, updateRestaurant],
  );

  const hasUnitAccess = useCallback(
    (unitId: TygosUnitId) =>
      subscribedUnits.includes('kayan') || subscribedUnits.includes(unitId),
    [subscribedUnits],
  );

  const addInventoryItem: TygosContextValue['addInventoryItem'] = useCallback(
    (input) => {
      commitTenantState((prev) => ({
        ...prev,
        inventoryItems: [
          {
            id: `inv_${Date.now()}`,
            restaurantId: restId,
            sku: input.sku,
            nameAr: input.nameAr,
            nameEn: input.nameEn || input.nameAr,
            category: input.category,
            baseUnit: input.baseUnit,
            warehouseId: input.warehouseId,
            currentStock: input.currentStock,
            minStockAlert: input.minStockAlert,
            weightedAvgCost: input.weightedAvgCost,
            lastPurchaseCost: input.weightedAvgCost,
            wastePercentDefault: 3,
            updatedAt: new Date().toISOString(),
          },
          ...prev.inventoryItems,
        ],
      }));
    },
    [commitTenantState, restId],
  );

  const transferStock: TygosContextValue['transferStock'] = useCallback(
    (input) => {
      commitTenantState((prev) => {
        const item = prev.inventoryItems.find((i) => i.id === input.itemId);
        if (!item) return prev;
        return {
          ...prev,
          inventoryItems: prev.inventoryItems.map((i) =>
            i.id === input.itemId
              ? {
                  ...i,
                  warehouseId: input.toWarehouseId,
                  updatedAt: new Date().toISOString(),
                }
              : i,
          ),
          transfers: [
            {
              id: `trf_${Date.now()}`,
              restaurantId: restId,
              fromWarehouseId: input.fromWarehouseId,
              toWarehouseId: input.toWarehouseId,
              itemId: item.id,
              itemName: item.nameAr,
              quantity: input.quantity,
              unit: item.baseUnit,
              notes: input.notes || '',
              createdAt: new Date().toISOString(),
            },
            ...prev.transfers,
          ],
        };
      });
    },
    [commitTenantState, restId],
  );

  const logWaste: TygosContextValue['logWaste'] = useCallback(
    (input) => {
      commitTenantState((prev) => {
        const item = prev.inventoryItems.find((i) => i.id === input.itemId);
        if (!item) return prev;
        const val = Number((input.quantity * item.weightedAvgCost).toFixed(2));
        const nextAccounts = prev.accounts.map((a) => {
          if (a.code === '6020') return { ...a, balance: Number((a.balance + val).toFixed(2)) };
          if (a.code === '1200') return { ...a, balance: Number((a.balance - val).toFixed(2)) };
          return a;
        });
        return {
          ...prev,
          inventoryItems: prev.inventoryItems.map((i) =>
            i.id === input.itemId
              ? {
                  ...i,
                  currentStock: Math.max(0, Number((i.currentStock - input.quantity).toFixed(3))),
                  updatedAt: new Date().toISOString(),
                }
              : i,
          ),
          wasteLogs: [
            {
              id: `wst_${Date.now()}`,
              restaurantId: restId,
              itemId: item.id,
              itemName: item.nameAr,
              warehouseId: item.warehouseId,
              quantity: input.quantity,
              unit: item.baseUnit,
              estimatedValue: val,
              reason: input.reason,
              notes: input.notes,
              recordedBy: input.recordedBy,
              createdAt: new Date().toISOString(),
            },
            ...prev.wasteLogs,
          ],
          accounts: nextAccounts,
          journals: [
            {
              id: `je_wst_${Date.now()}`,
              restaurantId: restId,
              entryNumber: `JE-W-${Date.now().toString().slice(-4)}`,
              sourceModule: 'taklefy_waste',
              descriptionAr: `قيد إثبات هدر / توالف: ${item.nameAr} (${input.quantity} ${item.baseUnit})`,
              descriptionEn: `Inventory Waste Write-Off: ${item.nameEn}`,
              lines: [
                { accountCode: '6020', accountNameAr: 'مصروف الهدر والتوالف', accountNameEn: 'Waste & Spoilage Loss', debit: val, credit: 0 },
                { accountCode: '1200', accountNameAr: 'مخزون الخامات والمستودعات', accountNameEn: 'Raw Materials Inventory', debit: 0, credit: val },
              ],
              totalAmount: val,
              createdAt: new Date().toISOString(),
            },
            ...prev.journals,
          ],
        };
      });
    },
    [commitTenantState, restId],
  );

  const saveRecipe: TygosContextValue['saveRecipe'] = useCallback(
    (recipe) => {
      commitTenantState((prev) => {
        const exists = prev.recipes.some((r) => r.id === recipe.id);
        return {
          ...prev,
          recipes: exists
            ? prev.recipes.map((r) => (r.id === recipe.id ? recipe : r))
            : [recipe, ...prev.recipes],
        };
      });
    },
    [commitTenantState],
  );

  const addSupplier: TygosContextValue['addSupplier'] = useCallback(
    (input) => {
      commitTenantState((prev) => ({
        ...prev,
        suppliers: [
          {
            id: `sup_${Date.now()}`,
            restaurantId: restId,
            ...input,
            balancePayable: 0,
            rating: 4.7,
          },
          ...prev.suppliers,
        ],
      }));
    },
    [commitTenantState, restId],
  );

  const createAndReceivePo: TygosContextValue['createAndReceivePo'] = useCallback(
    (input) => {
      commitTenantState((prev) => {
        const supplier = prev.suppliers.find((s) => s.id === input.supplierId);
        const item = prev.inventoryItems.find((i) => i.id === input.inventoryItemId);
        if (!supplier || !item) return prev;
        const subtotal = Number((input.quantity * input.unitCost).toFixed(2));
        const inputVat = Number((subtotal * 0.14).toFixed(2));
        const totalAmount = Number((subtotal + inputVat).toFixed(2));
        const poNum = `PO-2026-${Math.floor(200 + Math.random() * 799)}`;
        const now = new Date().toISOString();

        const newPo: TygosPurchaseOrder = {
          id: `po_${Date.now()}`,
          restaurantId: restId,
          poNumber: poNum,
          supplierId: supplier.id,
          supplierName: supplier.nameAr,
          warehouseId: input.warehouseId,
          status: input.receiveNow ? 'received' : 'ordered',
          lines: [
            {
              inventoryItemId: item.id,
              itemName: item.nameAr,
              quantity: input.quantity,
              unit: item.baseUnit,
              unitCost: input.unitCost,
              vatRate: 14,
            },
          ],
          subtotal,
          inputVat,
          totalAmount,
          createdAt: now,
          receivedAt: input.receiveNow ? now : undefined,
        };

        if (!input.receiveNow) {
          return { ...prev, purchaseOrders: [newPo, ...prev.purchaseOrders] };
        }

        const nextWeighted = computeNewWeightedAverageCost(
          item.currentStock,
          item.weightedAvgCost,
          input.quantity,
          input.unitCost,
        );
        const nextItems = prev.inventoryItems.map((i) =>
          i.id === item.id
            ? {
                ...i,
                currentStock: Number((i.currentStock + input.quantity).toFixed(3)),
                weightedAvgCost: nextWeighted,
                lastPurchaseCost: input.unitCost,
                updatedAt: now,
              }
            : i,
        );
        const nextSuppliers = prev.suppliers.map((s) =>
          s.id === supplier.id
            ? { ...s, balancePayable: Number((s.balancePayable + totalAmount).toFixed(2)) }
            : s,
        );
        const nextAccounts = prev.accounts.map((a) => {
          if (a.code === '1200') return { ...a, balance: Number((a.balance + subtotal).toFixed(2)) };
          if (a.code === '1150') return { ...a, balance: Number((a.balance + inputVat).toFixed(2)) };
          if (a.code === '2010') return { ...a, balance: Number((a.balance + totalAmount).toFixed(2)) };
          return a;
        });

        return {
          ...prev,
          purchaseOrders: [newPo, ...prev.purchaseOrders],
          inventoryItems: nextItems,
          suppliers: nextSuppliers,
          accounts: nextAccounts,
          journals: [
            {
              id: `je_po_${Date.now()}`,
              restaurantId: restId,
              entryNumber: `JE-${poNum}`,
              sourceModule: 'taklefy_po',
              referenceId: poNum,
              descriptionAr: `قيد استلام مشتريات ${poNum} من ${supplier.nameAr} (مخزون + ضريبة مدخلات 14%)`,
              descriptionEn: `PO Receipt ${poNum} from ${supplier.nameEn} (Inventory + Input VAT)`,
              lines: [
                { accountCode: '1200', accountNameAr: 'مخزون الخامات والمستودعات', accountNameEn: 'Raw Materials Inventory', debit: subtotal, credit: 0 },
                { accountCode: '1150', accountNameAr: 'ضريبة مدخلات مشتريات', accountNameEn: 'Input VAT Recoverable', debit: inputVat, credit: 0 },
                { accountCode: '2010', accountNameAr: 'الموردون والالتزامات', accountNameEn: 'Accounts Payable', debit: 0, credit: totalAmount },
              ],
              totalAmount,
              inputVatAmount: inputVat,
              createdAt: now,
            },
            ...prev.journals,
          ],
        };
      });
    },
    [commitTenantState, restId],
  );

  const markPoReceived: TygosContextValue['markPoReceived'] = useCallback(
    (poId) => {
      commitTenantState((prev) => {
        const po = prev.purchaseOrders.find((p) => p.id === poId);
        if (!po || po.status === 'received' || po.status === 'paid') return prev;
        const now = new Date().toISOString();
        let nextItems = [...prev.inventoryItems];
        for (const line of po.lines) {
          nextItems = nextItems.map((i) =>
            i.id === line.inventoryItemId
              ? {
                  ...i,
                  currentStock: Number((i.currentStock + line.quantity).toFixed(3)),
                  weightedAvgCost: computeNewWeightedAverageCost(
                    i.currentStock,
                    i.weightedAvgCost,
                    line.quantity,
                    line.unitCost,
                  ),
                  lastPurchaseCost: line.unitCost,
                  updatedAt: now,
                }
              : i,
          );
        }
        const nextAccounts = prev.accounts.map((a) => {
          if (a.code === '1200') return { ...a, balance: Number((a.balance + po.subtotal).toFixed(2)) };
          if (a.code === '1150') return { ...a, balance: Number((a.balance + po.inputVat).toFixed(2)) };
          if (a.code === '2010') return { ...a, balance: Number((a.balance + po.totalAmount).toFixed(2)) };
          return a;
        });
        return {
          ...prev,
          purchaseOrders: prev.purchaseOrders.map((p) =>
            p.id === poId ? { ...p, status: 'received', receivedAt: now } : p,
          ),
          inventoryItems: nextItems,
          accounts: nextAccounts,
          journals: [
            {
              id: `je_rcv_${Date.now()}`,
              restaurantId: restId,
              entryNumber: `JE-${po.poNumber}`,
              sourceModule: 'taklefy_po',
              referenceId: po.poNumber,
              descriptionAr: `استلام فاتورة ${po.poNumber} وإثبات ضريبة المدخلات`,
              descriptionEn: `Goods Received ${po.poNumber} with Input VAT`,
              lines: [
                { accountCode: '1200', accountNameAr: 'مخزون الخامات والمستودعات', accountNameEn: 'Raw Materials Inventory', debit: po.subtotal, credit: 0 },
                { accountCode: '1150', accountNameAr: 'ضريبة مدخلات مشتريات', accountNameEn: 'Input VAT Recoverable', debit: po.inputVat, credit: 0 },
                { accountCode: '2010', accountNameAr: 'الموردون والالتزامات', accountNameEn: 'Accounts Payable', debit: 0, credit: po.totalAmount },
              ],
              totalAmount: po.totalAmount,
              inputVatAmount: po.inputVat,
              createdAt: now,
            },
            ...prev.journals,
          ],
        };
      });
    },
    [commitTenantState, restId],
  );

  const postManualJournal: TygosContextValue['postManualJournal'] = useCallback(
    (input) => {
      commitTenantState((prev) => {
        const debitAcc = prev.accounts.find((a) => a.code === input.debitAccountCode);
        const creditAcc = prev.accounts.find((a) => a.code === input.creditAccountCode);
        if (!debitAcc || !creditAcc || input.amount <= 0) return prev;
        const nextAccounts = prev.accounts.map((a) => {
          if (a.code === debitAcc.code) {
            const sign = a.type === 'asset' || a.type === 'cogs' || a.type === 'expense' ? 1 : -1;
            return { ...a, balance: Number((a.balance + sign * input.amount).toFixed(2)) };
          }
          if (a.code === creditAcc.code) {
            const sign = a.type === 'liability' || a.type === 'equity' || a.type === 'revenue' ? 1 : -1;
            return { ...a, balance: Number((a.balance + sign * input.amount).toFixed(2)) };
          }
          return a;
        });
        return {
          ...prev,
          accounts: nextAccounts,
          journals: [
            {
              id: `je_man_${Date.now()}`,
              restaurantId: restId,
              entryNumber: `JE-M-${Date.now().toString().slice(-4)}`,
              sourceModule: 'manual',
              descriptionAr: input.descriptionAr,
              descriptionEn: input.descriptionEn || input.descriptionAr,
              lines: [
                { accountCode: debitAcc.code, accountNameAr: debitAcc.nameAr, accountNameEn: debitAcc.nameEn, debit: input.amount, credit: 0, costCenter: input.costCenter },
                { accountCode: creditAcc.code, accountNameAr: creditAcc.nameAr, accountNameEn: creditAcc.nameEn, debit: 0, credit: input.amount, costCenter: input.costCenter },
              ],
              totalAmount: input.amount,
              createdAt: new Date().toISOString(),
            },
            ...prev.journals,
          ],
        };
      });
    },
    [commitTenantState, restId],
  );

  const addHrProfile: TygosContextValue['addHrProfile'] = useCallback(
    (input) => {
      commitTenantState((prev) => ({
        ...prev,
        hrProfiles: [
          {
            id: `hr_${Date.now()}`,
            restaurantId: restId,
            ...input,
          },
          ...prev.hrProfiles,
        ],
      }));
    },
    [commitTenantState, restId],
  );

  const updateHrAdvance: TygosContextValue['updateHrAdvance'] = useCallback(
    (hrId, delta) => {
      commitTenantState((prev) => ({
        ...prev,
        hrProfiles: prev.hrProfiles.map((p) =>
          p.id === hrId
            ? { ...p, advancesAmount: Math.max(0, Number((p.advancesAmount + delta).toFixed(2))) }
            : p,
        ),
      }));
    },
    [commitTenantState],
  );

  const runMonthlyPayroll: TygosContextValue['runMonthlyPayroll'] = useCallback(
    (monthLabel) => {
      const profiles = currentState.hrProfiles;
      const directLaborTotal = profiles
        .filter((p) => p.laborClass === 'direct')
        .reduce((s, p) => s + p.baseMonthlySalary + p.allowances + p.serviceChargeShare, 0);
      const indirectLaborTotal = profiles
        .filter((p) => p.laborClass === 'indirect')
        .reduce((s, p) => s + p.baseMonthlySalary + p.allowances + p.serviceChargeShare, 0);
      const totalGross = Number((directLaborTotal + indirectLaborTotal).toFixed(2));
      const totalAdvances = Number(
        profiles.reduce((s, p) => s + p.advancesAmount, 0).toFixed(2),
      );
      const totalNetPaid = Number(Math.max(0, totalGross - totalAdvances).toFixed(2));

      const run: TygosPayrollRun = {
        id: `pay_${Date.now()}`,
        restaurantId: restId,
        monthLabel,
        totalGross,
        totalAdvances,
        totalNetPaid,
        directLaborTotal: Number(directLaborTotal.toFixed(2)),
        indirectLaborTotal: Number(indirectLaborTotal.toFixed(2)),
        postedToFinance: true,
        createdAt: new Date().toISOString(),
      };

      commitTenantState((prev) => ({
        ...prev,
        payrollRuns: [run, ...prev.payrollRuns],
        accounts: prev.accounts.map((a) => {
          if (a.code === '6010') return { ...a, balance: Number((a.balance + totalNetPaid).toFixed(2)) };
          if (a.code === '1020') return { ...a, balance: Number((a.balance - totalNetPaid).toFixed(2)) };
          return a;
        }),
        journals: [
          {
            id: `je_pay_${Date.now()}`,
            restaurantId: restId,
            entryNumber: `JE-PAY-${Date.now().toString().slice(-4)}`,
            sourceModule: 'fareeqy_payroll',
            descriptionAr: `اعتماد وصرف مسير رواتب (${monthLabel}) — عمالة مباشرة وإدارية`,
            descriptionEn: `Monthly Payroll Run (${monthLabel}) — Direct & Indirect Labor`,
            lines: [
              { accountCode: '6010', accountNameAr: 'مصروف الرواتب والأجور', accountNameEn: 'Salaries & Payroll Expense', debit: totalNetPaid, credit: 0 },
              { accountCode: '1020', accountNameAr: 'البنك وتحصيلات الفيزا', accountNameEn: 'Bank & Card Clearing', debit: 0, credit: totalNetPaid },
            ],
            totalAmount: totalNetPaid,
            createdAt: new Date().toISOString(),
          },
          ...prev.journals,
        ],
      }));

      return run;
    },
    [commitTenantState, currentState.hrProfiles, restId],
  );

  const addCrmCampaign: TygosContextValue['addCrmCampaign'] = useCallback(
    (input) => {
      commitTenantState((prev) => ({
        ...prev,
        crmCampaigns: [
          {
            id: `cmp_${Date.now()}`,
            restaurantId: restId,
            ...input,
            sentCount: 24,
            redeemedCount: 0,
            createdAt: new Date().toISOString(),
          },
          ...prev.crmCampaigns,
        ],
      }));
    },
    [commitTenantState, restId],
  );

  const toggleCrmCampaign: TygosContextValue['toggleCrmCampaign'] = useCallback(
    (campaignId) => {
      commitTenantState((prev) => ({
        ...prev,
        crmCampaigns: prev.crmCampaigns.map((c) =>
          c.id === campaignId
            ? { ...c, status: c.status === 'active' ? 'paused' : 'active' }
            : c,
        ),
      }));
    },
    [commitTenantState],
  );

  const financialSummary = useMemo(() => {
    const revAcc = currentState.accounts.find((a) => a.code === '4010')?.balance || 0;
    const cogsAcc = currentState.accounts.find((a) => a.code === '5010')?.balance || 0;
    const outVatAcc = currentState.accounts.find((a) => a.code === '2210')?.balance || 0;
    const inVatAcc = currentState.accounts.find((a) => a.code === '1150')?.balance || 0;
    const overheadAcc = currentState.accounts.find((a) => a.code === '6030')?.balance || 0;

    const directLabor = currentState.hrProfiles
      .filter((p) => p.laborClass === 'direct')
      .reduce((s, p) => s + p.baseMonthlySalary + p.allowances + p.serviceChargeShare - p.advancesAmount, 0);
    const indirectLabor = currentState.hrProfiles
      .filter((p) => p.laborClass === 'indirect')
      .reduce((s, p) => s + p.baseMonthlySalary + p.allowances - p.advancesAmount, 0);
    const laborTotal = Number((directLabor + indirectLabor).toFixed(2));
    const wasteTotal = Number(
      currentState.wasteLogs.reduce((s, w) => s + w.estimatedValue, 0).toFixed(2),
    );
    const grossProfit = Number((revAcc - cogsAcc).toFixed(2));
    const netProfit = Number((grossProfit - laborTotal - wasteTotal - overheadAcc).toFixed(2));
    const foodCostPct = Number(((cogsAcc / Math.max(1, revAcc)) * 100).toFixed(1));
    const laborCostPct = Number(((laborTotal / Math.max(1, revAcc)) * 100).toFixed(1));
    const netVat = Number((outVatAcc - inVatAcc).toFixed(2));
    const lowStockCount = currentState.inventoryItems.filter(
      (i) => i.currentStock <= i.minStockAlert,
    ).length;

    return {
      revenue: revAcc,
      cogs: cogsAcc,
      grossProfit,
      laborTotal,
      directLabor: Number(directLabor.toFixed(2)),
      indirectLabor: Number(indirectLabor.toFixed(2)),
      wasteTotal,
      overheadTotal: overheadAcc,
      netProfit,
      foodCostPct,
      laborCostPct,
      outputVat: outVatAcc,
      inputVat: inVatAcc,
      netVat,
      lowStockCount,
    };
  }, [currentState.accounts, currentState.hrProfiles, currentState.inventoryItems, currentState.wasteLogs]);

  const value = useMemo<TygosContextValue>(
    () => ({
      subscribedUnits,
      salatyUiStyle,
      setSalatyUiStyle,
      toggleRestaurantUnit,
      setRestaurantUnits,
      hasUnitAccess,
      warehouses: currentState.warehouses,
      inventoryItems: currentState.inventoryItems,
      transfers: currentState.transfers,
      wasteLogs: currentState.wasteLogs,
      recipes: currentState.recipes,
      suppliers: currentState.suppliers,
      purchaseOrders: currentState.purchaseOrders,
      accounts: currentState.accounts,
      treasuries: currentState.treasuries,
      journals: currentState.journals,
      hrProfiles: currentState.hrProfiles,
      payrollRuns: currentState.payrollRuns,
      crmCampaigns: currentState.crmCampaigns,
      financialSummary,
      addInventoryItem,
      transferStock,
      logWaste,
      saveRecipe,
      addSupplier,
      createAndReceivePo,
      markPoReceived,
      postManualJournal,
      addHrProfile,
      updateHrAdvance,
      runMonthlyPayroll,
      addCrmCampaign,
      toggleCrmCampaign,
    }),
    [
      subscribedUnits,
      salatyUiStyle,
      setSalatyUiStyle,
      toggleRestaurantUnit,
      setRestaurantUnits,
      hasUnitAccess,
      currentState,
      financialSummary,
      addInventoryItem,
      transferStock,
      logWaste,
      saveRecipe,
      addSupplier,
      createAndReceivePo,
      markPoReceived,
      postManualJournal,
      addHrProfile,
      updateHrAdvance,
      runMonthlyPayroll,
      addCrmCampaign,
      toggleCrmCampaign,
    ],
  );

  return <TygosContext.Provider value={value}>{children}</TygosContext.Provider>;
};

export function useTygos(): TygosContextValue {
  const ctx = useContext(TygosContext);
  if (!ctx) throw new Error('useTygos must be used inside TygosProvider');
  return ctx;
}
