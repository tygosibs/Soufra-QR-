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
import {
  DEFAULT_STANDARD_REASON_CODES,
  SCALE_PRESET_CONFIGS,
  computeAuto86Alerts,
  computeNewWeightedAverageCost,
  computeWasteYieldFactor,
  convertUnitQuantity,
} from '../services/tygosEngines';
import {
  hydrateTygosTenantFromSupabase,
  isRealTenantUuid,
  isTygosDemoWriteBlocked,
  syncTygosTenantSnapshotToSupabase,
  type TygosCloudSnapshot,
} from '../lib/tygosCloudSync';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { dispatchTelegramEvent } from '../lib/telegramClient';
import type {
  MeasureUnit,
  SalatyUiStyle,
  TreasuryTierKind,
  TygosAccount,
  TygosAggregatorChannel,
  TygosAssetRecord,
  TygosAuditLog,
  TygosAuto86Alert,
  TygosAuto86Override,
  TygosCateringEvent,
  TygosCrmCampaign,
  TygosHaccpLog,
  TygosHotelRoom,
  TygosHrProfile,
  TygosInventoryItem,
  TygosJournalEntry,
  TygosOperatingBlueprint,
  TygosPayrollRun,
  TygosPhysicalCount,
  TygosProductionOrder,
  TygosPurchaseOrder,
  TygosReasonCode,
  TygosRecipe,
  TygosRequisition,
  TygosRequisitionLine,
  TygosScalePreset,
  TygosStockMovement,
  TygosStockTransfer,
  TygosSubRecipe,
  TygosSupplier,
  TygosTreasury,
  TygosTreasuryTransfer,
  TygosUnitId,
  TygosWarehouse,
  TygosWasteLog,
} from '../types/tygos';

interface TenantTygosState {
  warehouses: TygosWarehouse[];
  inventoryItems: TygosInventoryItem[];
  transfers: TygosStockTransfer[];
  wasteLogs: TygosWasteLog[];
  stockMovements?: TygosStockMovement[];
  physicalCounts?: TygosPhysicalCount[];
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
  // Master Blueprint V2 optional slices (backward-compatible with existing localStorage)
  operatingBlueprint?: TygosOperatingBlueprint;
  subRecipes?: TygosSubRecipe[];
  productionOrders?: TygosProductionOrder[];
  requisitions?: TygosRequisition[];
  auto86Overrides?: Record<string, TygosAuto86Override>;
  treasuryTransfers?: TygosTreasuryTransfer[];
  reasonCodes?: TygosReasonCode[];
  auditLogs?: TygosAuditLog[];
  hotelRooms?: TygosHotelRoom[];
  cateringEvents?: TygosCateringEvent[];
  aggregatorChannels?: TygosAggregatorChannel[];
  haccpLogs?: TygosHaccpLog[];
  assets?: TygosAssetRecord[];
}

const STORAGE_KEY = 'tygos_erp_store_v1';

function buildDefaultBlueprint(): TygosOperatingBlueprint {
  return {
    ...SCALE_PRESET_CONFIGS.single_restaurant.blueprint,
    operationalOwnerName: 'المالك التشغيلي',
  };
}

function buildSeedHotelRooms(restaurantId: string): TygosHotelRoom[] {
  return [
    { id: `rm_${restaurantId}_101`, restaurantId, roomNumber: '101', floor: '1', guestName: 'أحمد محمود', status: 'occupied', folioBalance: 1450, checkInDate: new Date().toISOString().slice(0, 10), charges: [{ id: 'chg_1', desc: 'Room Service Dinner', amount: 1450, createdAt: new Date().toISOString() }] },
    { id: `rm_${restaurantId}_102`, restaurantId, roomNumber: '102', floor: '1', status: 'vacant_clean', folioBalance: 0, charges: [] },
    { id: `rm_${restaurantId}_201`, restaurantId, roomNumber: '201', floor: '2', guestName: 'سارة علي', status: 'occupied', folioBalance: 680, checkInDate: new Date().toISOString().slice(0, 10), charges: [{ id: 'chg_2', desc: 'Pool Bar & Coffee', amount: 680, createdAt: new Date().toISOString() }] },
    { id: `rm_${restaurantId}_202`, restaurantId, roomNumber: '202', floor: '2', status: 'dirty', folioBalance: 0, charges: [] },
  ];
}

function buildSeedAggregators(): TygosAggregatorChannel[] {
  return [
    { id: 'agg_talabat', name: 'Talabat', commissionPct: 24, packagingFeePerOrder: 12, markupPct: 15, monthlyOrders: 240, avgBaseOrderValue: 260, active: true },
    { id: 'agg_elmenus', name: 'elmenus', commissionPct: 20, packagingFeePerOrder: 12, markupPct: 10, monthlyOrders: 130, avgBaseOrderValue: 240, active: true },
    { id: 'agg_direct', name: 'Soufra QR Direct', commissionPct: 0, packagingFeePerOrder: 10, markupPct: 0, monthlyOrders: 380, avgBaseOrderValue: 280, active: true },
  ];
}

function buildInitialTenantState(restaurantId: string): TenantTygosState {
  return {
    warehouses: createSeedWarehouses(restaurantId),
    inventoryItems: createSeedInventoryItems(restaurantId),
    transfers: [],
    wasteLogs: createSeedWasteLogs(restaurantId),
    stockMovements: [],
    physicalCounts: [],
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
    operatingBlueprint: buildDefaultBlueprint(),
    subRecipes: [],
    productionOrders: [],
    requisitions: [],
    auto86Overrides: {},
    treasuryTransfers: [],
    reasonCodes: DEFAULT_STANDARD_REASON_CODES,
    auditLogs: [],
    hotelRooms: buildSeedHotelRooms(restaurantId),
    cateringEvents: [],
    aggregatorChannels: buildSeedAggregators(),
    haccpLogs: [],
    assets: [],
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
  stockMovements: TygosStockMovement[];
  physicalCounts: TygosPhysicalCount[];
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
    wastePercentDefault?: number;
  }) => void;
  transferStock: (input: {
    fromWarehouseId: string;
    toWarehouseId: string;
    itemId: string;
    quantity: number;
    unit?: MeasureUnit;
    notes?: string;
  }) => { ok: boolean; errorAr?: string; errorEn?: string };
  logWaste: (input: {
    itemId: string;
    quantity: number;
    unit?: MeasureUnit;
    reason: TygosWasteLog['reason'];
    notes: string;
    recordedBy: string;
  }) => void;
  recordPhysicalStockCount: (input: {
    counts: Array<{ itemId: string; countedQty: number }>;
    notes?: string;
    recordedBy: string;
  }) => { adjustedCount: number; netVarianceValue: number };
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
    inventoryItemId?: string;
    quantity?: number;
    unit?: MeasureUnit;
    unitCost?: number;
    lines?: Array<{
      inventoryItemId: string;
      quantity: number;
      unit: MeasureUnit;
      unitCost: number;
      vatRate?: number;
    }>;
    receiveNow: boolean;
  }) => void;
  markPoReceived: (poId: string) => void;
  payPurchaseOrder: (poId: string, method: 'cash' | 'bank') => void;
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

  // Master Blueprint V2 state & actions
  operatingBlueprint: TygosOperatingBlueprint;
  subRecipes: TygosSubRecipe[];
  productionOrders: TygosProductionOrder[];
  requisitions: TygosRequisition[];
  auto86Alerts: TygosAuto86Alert[];
  treasuryTransfers: TygosTreasuryTransfer[];
  reasonCodes: TygosReasonCode[];
  auditLogs: TygosAuditLog[];
  hotelRooms: TygosHotelRoom[];
  cateringEvents: TygosCateringEvent[];
  aggregatorChannels: TygosAggregatorChannel[];
  haccpLogs: TygosHaccpLog[];
  assets: TygosAssetRecord[];
  usaliSummary: {
    foodCostPct: number;
    beverageCostPct: number;
    primeCost: number;
    primeCostPct: number;
    serviceCharge12: number;
    tipsPoolEstimate: number;
  };
  saveOperatingBlueprint: (next: TygosOperatingBlueprint, actorName?: string) => void;
  applyScalePreset: (preset: TygosScalePreset, actorName?: string) => void;
  saveSubRecipe: (subRecipe: TygosSubRecipe) => void;
  seedTurnkeyCostingBundle: (
    targetRestaurantId: string,
    payload: {
      blueprint?: Partial<TygosOperatingBlueprint>;
      inventoryItems: TygosInventoryItem[];
      subRecipes: TygosSubRecipe[];
      recipes: TygosRecipe[];
    },
  ) => void;
  executeProductionOrder: (input: {
    subRecipeId: string;
    multiplier: number;
    sourceWarehouseId: string;
    destWarehouseId: string;
    createdBy: string;
  }) => { ok: boolean; errorAr?: string; errorEn?: string };
  generateAutoRequisition: (input: {
    departmentKey: TygosRequisition['departmentKey'];
    departmentLabelAr: string;
    departmentLabelEn: string;
    fromWarehouseId: string;
    toWarehouseId: string;
    requestedBy: string;
    autoSubmit?: boolean;
  }) => { ok: boolean; reqNumber?: string; linesCount: number };
  submitRequisition: (reqId: string, editedLines: TygosRequisitionLine[], notes?: string) => void;
  dispatchRequisition: (
    reqId: string,
    decisions: Array<{
      inventoryItemId: string;
      dispatchedQty: number;
      status: 'approved' | 'not_available' | 'partial';
      note?: string;
    }>,
    dispatchedBy: string,
  ) => void;
  confirmRequisitionReceipt: (
    reqId: string,
    receivedLines: Array<{ inventoryItemId: string; receivedQty: number }>,
    receivedBy: string,
  ) => void;
  grantAuto86Override: (menuItemId: string, extraOrders: number, approvedBy: string) => void;
  clearAuto86Override: (menuItemId: string) => void;
  transferTreasuryTier: (input: {
    fromTier: TreasuryTierKind;
    toTier: TreasuryTierKind;
    amount: number;
    note: string;
    createdBy: string;
  }) => void;
  addReasonCode: (input: {
    code: string;
    category: TygosReasonCode['category'];
    labelAr: string;
    labelEn: string;
    actorName: string;
  }) => void;
  addHotelRoom: (input: { roomNumber: string; floor: string }) => void;
  updateHotelRoomStatus: (
    roomId: string,
    status: TygosHotelRoom['status'],
    guestName?: string,
  ) => void;
  postRoomCharge: (roomId: string, desc: string, amount: number, actorName: string) => void;
  addCateringEvent: (input: Omit<TygosCateringEvent, 'id' | 'restaurantId'>) => void;
  updateAggregatorChannel: (channel: TygosAggregatorChannel) => void;
  addHaccpLog: (input: Omit<TygosHaccpLog, 'id' | 'restaurantId' | 'createdAt'>) => void;
  addAssetRecord: (input: Omit<TygosAssetRecord, 'id' | 'restaurantId'>) => void;
  updateAssetStatus: (assetId: string, status: TygosAssetRecord['status'], repairCost?: number) => void;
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
        if (!isTygosDemoWriteBlocked() && isAuthenticated && isRealTenantUuid(targetRestId)) {
          if (cloudSyncTimerRef.current) {
            window.clearTimeout(cloudSyncTimerRef.current);
          }
          cloudSyncTimerRef.current = window.setTimeout(() => {
            if (!isTygosDemoWriteBlocked()) {
              void syncTygosTenantSnapshotToSupabase(targetRestId, updated);
            }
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
    const existingAutoJournalIds = new Set(
      (currentState.journals || []).filter((j) => j.id.startsWith('je_auto_')).map((j) => j.id.replace('je_auto_', '')),
    );
    const pendingToSync = completedForRest.filter(
      (o) => !alreadySynced.has(o.id) && !existingAutoJournalIds.has(o.id),
    );
    if (pendingToSync.length === 0) return;

    commitTenantState((prev) => {
      let nextItems = [...prev.inventoryItems];
      const nextJournals = [...prev.journals];
      const nextAccounts = prev.accounts.map((a) => ({ ...a }));
      const nextTreasuries = prev.treasuries.map((t) => ({ ...t }));
      const nextSynced = [...(prev.syncedOrderIds || [])];
      const nextMovements = [...(prev.stockMovements || [])];
      const prevAutoIds = new Set(
        prev.journals.filter((j) => j.id.startsWith('je_auto_')).map((j) => j.id.replace('je_auto_', '')),
      );

      const bumpAcc = (code: string, delta: number) => {
        const acc = nextAccounts.find((a) => a.code === code);
        if (acc) acc.balance = Number((acc.balance + delta).toFixed(2));
      };

      for (const ord of pendingToSync) {
        // Double idempotency check inside updater
        if (nextSynced.includes(ord.id) || prevAutoIds.has(ord.id)) continue;
        nextSynced.push(ord.id);
        let cogsSum = 0;
        const nowIso = new Date().toISOString();

        for (const line of ord.items) {
          const matchedRecipe = prev.recipes.find(
            (r) =>
              (r.menuItemId && r.menuItemId === line.menuItemId) ||
              r.nameAr.trim().toLowerCase() === line.nameAr.trim().toLowerCase(),
          );
          if (matchedRecipe) {
            const yieldDiv = Math.max(1, matchedRecipe.yieldServings || 1);
            for (const ing of matchedRecipe.ingredients) {
              const invIdx = nextItems.findIndex((i) => i.id === ing.inventoryItemId);
              if (invIdx >= 0) {
                const inv = nextItems[invIdx];
                const rawBaseQty = convertUnitQuantity(
                  (ing.quantity * line.quantity) / yieldDiv,
                  ing.unit,
                  inv.baseUnit,
                );
                const qtyWithWaste = rawBaseQty * computeWasteYieldFactor(ing.wastePercent);
                const lineCogs = Number((qtyWithWaste * inv.weightedAvgCost).toFixed(2));
                cogsSum += lineCogs;
                nextItems[invIdx] = {
                  ...inv,
                  currentStock: Math.max(0, Number((inv.currentStock - qtyWithWaste).toFixed(3))),
                  updatedAt: nowIso,
                };
                nextMovements.unshift({
                  id: `mv_pos_${ord.id}_${inv.id}_${Math.random().toString(36).slice(2, 6)}`,
                  restaurantId: restId,
                  itemId: inv.id,
                  itemName: inv.nameAr,
                  warehouseId: inv.warehouseId,
                  type: 'pos_sale',
                  quantityDelta: -Number(qtyWithWaste.toFixed(3)),
                  unit: inv.baseUnit,
                  unitCost: inv.weightedAvgCost,
                  totalValue: -lineCogs,
                  reference: `#${ord.orderNumber}`,
                  notes: `${line.nameAr} × ${line.quantity}`,
                  createdAt: nowIso,
                });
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
        stockMovements: nextMovements.slice(0, 200),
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
              const yieldDiv = Math.max(1, matchedRecipe?.yieldServings || 1);
              const rawBaseQty = convertUnitQuantity(
                (ing.quantity * line.quantity) / yieldDiv,
                ing.unit,
                item.baseUnit,
              );
              deducted += rawBaseQty * computeWasteYieldFactor(ing.wastePercent);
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
    currentState.journals,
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
      const now = new Date().toISOString();
      const id = `inv_${Date.now()}`;
      const openingVal = Number((input.currentStock * input.weightedAvgCost).toFixed(2));
      commitTenantState((prev) => ({
        ...prev,
        inventoryItems: [
          {
            id,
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
            wastePercentDefault: input.wastePercentDefault ?? 3,
            updatedAt: now,
          },
          ...prev.inventoryItems,
        ],
        stockMovements: [
          {
            id: `mv_open_${Date.now()}`,
            restaurantId: restId,
            itemId: id,
            itemName: input.nameAr,
            warehouseId: input.warehouseId,
            type: 'opening' as const,
            quantityDelta: input.currentStock,
            unit: input.baseUnit,
            unitCost: input.weightedAvgCost,
            totalValue: openingVal,
            reference: input.sku,
            notes: 'رصيد افتتاحي',
            createdAt: now,
          },
          ...(prev.stockMovements || []),
        ].slice(0, 200),
      }));
    },
    [commitTenantState, restId],
  );

  const transferStock: TygosContextValue['transferStock'] = useCallback(
    (input) => {
      if (input.fromWarehouseId === input.toWarehouseId) {
        return {
          ok: false,
          errorAr: 'اختر مخزناً مختلفاً للتحويل إليه.',
          errorEn: 'Select a different destination warehouse.',
        };
      }
      const sourceItem = currentState.inventoryItems.find((i) => i.id === input.itemId);
      if (!sourceItem) {
        return { ok: false, errorAr: 'الصنف غير موجود.', errorEn: 'Material not found.' };
      }
      const baseQty = convertUnitQuantity(
        Number(input.quantity) || 0,
        input.unit || sourceItem.baseUnit,
        sourceItem.baseUnit,
      );
      if (baseQty <= 0) {
        return { ok: false, errorAr: 'أدخل كمية صحيحة أكبر من صفر.', errorEn: 'Enter a valid quantity.' };
      }
      if (baseQty > sourceItem.currentStock) {
        return {
          ok: false,
          errorAr: `الكمية المطلوبة (${baseQty.toFixed(2)} ${sourceItem.baseUnit}) أكبر من المتاح بالمخزن (${sourceItem.currentStock} ${sourceItem.baseUnit}).`,
          errorEn: `Requested qty (${baseQty.toFixed(2)} ${sourceItem.baseUnit}) exceeds available stock (${sourceItem.currentStock} ${sourceItem.baseUnit}).`,
        };
      }

      const now = new Date().toISOString();
      commitTenantState((prev) => {
        const src = prev.inventoryItems.find((i) => i.id === input.itemId);
        if (!src) return prev;
        const moveVal = Number((baseQty * src.weightedAvgCost).toFixed(2));
        // Look for same SKU item already living in destination warehouse
        const destExisting = prev.inventoryItems.find(
          (i) => i.id !== src.id && i.sku === src.sku && i.warehouseId === input.toWarehouseId,
        );

        let nextItems: TygosInventoryItem[];
        if (destExisting) {
          const nextDestAvg = computeNewWeightedAverageCost(
            destExisting.currentStock,
            destExisting.weightedAvgCost,
            baseQty,
            src.weightedAvgCost,
          );
          nextItems = prev.inventoryItems.map((i) => {
            if (i.id === src.id) {
              return {
                ...i,
                currentStock: Math.max(0, Number((i.currentStock - baseQty).toFixed(3))),
                updatedAt: now,
              };
            }
            if (i.id === destExisting.id) {
              return {
                ...i,
                currentStock: Number((i.currentStock + baseQty).toFixed(3)),
                weightedAvgCost: nextDestAvg,
                updatedAt: now,
              };
            }
            return i;
          });
        } else {
          // Split off a tracked card in the destination warehouse instead of wiping source stock
          const destId = `inv_trf_${Date.now()}`;
          nextItems = [
            ...prev.inventoryItems.map((i) =>
              i.id === src.id
                ? {
                    ...i,
                    currentStock: Math.max(0, Number((i.currentStock - baseQty).toFixed(3))),
                    updatedAt: now,
                  }
                : i,
            ),
            {
              ...src,
              id: destId,
              warehouseId: input.toWarehouseId,
              currentStock: Number(baseQty.toFixed(3)),
              updatedAt: now,
            },
          ];
        }

        const trfRef = `TRF-${Date.now().toString().slice(-4)}`;
        return {
          ...prev,
          inventoryItems: nextItems,
          transfers: [
            {
              id: `trf_${Date.now()}`,
              restaurantId: restId,
              fromWarehouseId: input.fromWarehouseId,
              toWarehouseId: input.toWarehouseId,
              itemId: src.id,
              itemName: src.nameAr,
              quantity: Number(baseQty.toFixed(3)),
              unit: src.baseUnit,
              notes: input.notes || '',
              createdAt: now,
            },
            ...prev.transfers,
          ],
          stockMovements: [
            {
              id: `mv_tin_${Date.now()}`,
              restaurantId: restId,
              itemId: destExisting?.id || src.id,
              itemName: src.nameAr,
              warehouseId: input.toWarehouseId,
              type: 'transfer_in' as const,
              quantityDelta: Number(baseQty.toFixed(3)),
              unit: src.baseUnit,
              unitCost: src.weightedAvgCost,
              totalValue: moveVal,
              reference: trfRef,
              notes: input.notes || 'تحويل وارد',
              createdAt: now,
            },
            {
              id: `mv_tout_${Date.now()}`,
              restaurantId: restId,
              itemId: src.id,
              itemName: src.nameAr,
              warehouseId: input.fromWarehouseId,
              type: 'transfer_out' as const,
              quantityDelta: -Number(baseQty.toFixed(3)),
              unit: src.baseUnit,
              unitCost: src.weightedAvgCost,
              totalValue: -moveVal,
              reference: trfRef,
              notes: input.notes || 'تحويل صادر',
              createdAt: now,
            },
            ...(prev.stockMovements || []),
          ].slice(0, 200),
        };
      });
      return { ok: true };
    },
    [commitTenantState, currentState.inventoryItems, restId],
  );

  const logWaste: TygosContextValue['logWaste'] = useCallback(
    (input) => {
      if ((Number(input.quantity) || 0) <= 0) return;
      commitTenantState((prev) => {
        const item = prev.inventoryItems.find((i) => i.id === input.itemId);
        if (!item) return prev;
        const baseQty = Number(
          convertUnitQuantity(input.quantity, input.unit || item.baseUnit, item.baseUnit).toFixed(3),
        );
        const val = Number((baseQty * item.weightedAvgCost).toFixed(2));
        const now = new Date().toISOString();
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
                  currentStock: Math.max(0, Number((i.currentStock - baseQty).toFixed(3))),
                  updatedAt: now,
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
              quantity: baseQty,
              unit: item.baseUnit,
              estimatedValue: val,
              reason: input.reason,
              notes: input.notes,
              recordedBy: input.recordedBy,
              createdAt: now,
            },
            ...prev.wasteLogs,
          ],
          stockMovements: [
            {
              id: `mv_wst_${Date.now()}`,
              restaurantId: restId,
              itemId: item.id,
              itemName: item.nameAr,
              warehouseId: item.warehouseId,
              type: 'waste_out' as const,
              quantityDelta: -baseQty,
              unit: item.baseUnit,
              unitCost: item.weightedAvgCost,
              totalValue: -val,
              reference: `WST-${Date.now().toString().slice(-4)}`,
              notes: `${input.reason}: ${input.notes}`,
              createdAt: now,
            },
            ...(prev.stockMovements || []),
          ].slice(0, 200),
          accounts: nextAccounts,
          journals: [
            {
              id: `je_wst_${Date.now()}`,
              restaurantId: restId,
              entryNumber: `JE-W-${Date.now().toString().slice(-4)}`,
              sourceModule: 'taklefy_waste',
              descriptionAr: `قيد إثبات هدر / توالف: ${item.nameAr} (${baseQty} ${item.baseUnit})`,
              descriptionEn: `Inventory Waste Write-Off: ${item.nameEn}`,
              lines: [
                { accountCode: '6020', accountNameAr: 'مصروف الهدر والتوالف', accountNameEn: 'Waste & Spoilage Loss', debit: val, credit: 0 },
                { accountCode: '1200', accountNameAr: 'مخزون الخامات والمستودعات', accountNameEn: 'Raw Materials Inventory', debit: 0, credit: val },
              ],
              totalAmount: val,
              createdAt: now,
            },
            ...prev.journals,
          ],
        };
      });
    },
    [commitTenantState, restId],
  );

  const recordPhysicalStockCount: TygosContextValue['recordPhysicalStockCount'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      let adjustedCount = 0;
      let netVarianceValue = 0;

      for (const entry of input.counts) {
        const item = currentState.inventoryItems.find((i) => i.id === entry.itemId);
        if (!item) continue;
        const counted = Math.max(0, Number(entry.countedQty.toFixed(3)));
        const varianceQty = Number((counted - item.currentStock).toFixed(3));
        if (Math.abs(varianceQty) < 0.001) continue;
        adjustedCount += 1;
        netVarianceValue += Number((varianceQty * item.weightedAvgCost).toFixed(2));
      }

      if (adjustedCount === 0) {
        return { adjustedCount: 0, netVarianceValue: 0 };
      }

      commitTenantState((prev) => {
        const nextCounts = [...(prev.physicalCounts || [])];
        const nextMovements = [...(prev.stockMovements || [])];
        const nextItems = [...prev.inventoryItems];
        const nextJournals = [...prev.journals];
        let shortageSum = 0;
        let surplusSum = 0;
        let localAdjusted = 0;

        for (const entry of input.counts) {
          const idx = nextItems.findIndex((i) => i.id === entry.itemId);
          if (idx < 0) continue;
          const item = nextItems[idx];
          const counted = Math.max(0, Number(entry.countedQty.toFixed(3)));
          const varianceQty = Number((counted - item.currentStock).toFixed(3));
          if (Math.abs(varianceQty) < 0.001) continue;
          const varianceVal = Number((varianceQty * item.weightedAvgCost).toFixed(2));
          localAdjusted += 1;
          if (varianceVal < 0) shortageSum += Math.abs(varianceVal);
          else surplusSum += varianceVal;

          nextCounts.unshift({
            id: `pc_${Date.now()}_${item.id}`,
            restaurantId: restId,
            itemId: item.id,
            itemName: item.nameAr,
            systemQty: item.currentStock,
            countedQty: counted,
            varianceQty,
            varianceValue: varianceVal,
            unit: item.baseUnit,
            notes: input.notes || 'جرد فعلي دوري',
            recordedBy: input.recordedBy,
            createdAt: now,
          });
          nextMovements.unshift({
            id: `mv_pc_${Date.now()}_${item.id}`,
            restaurantId: restId,
            itemId: item.id,
            itemName: item.nameAr,
            warehouseId: item.warehouseId,
            type: 'stocktake_adj',
            quantityDelta: varianceQty,
            unit: item.baseUnit,
            unitCost: item.weightedAvgCost,
            totalValue: varianceVal,
            reference: `STK-${Date.now().toString().slice(-4)}`,
            notes: input.notes || 'تسوية جرد فعلي',
            createdAt: now,
          });
          nextItems[idx] = { ...item, currentStock: counted, updatedAt: now };
        }

        const hasAdjustment = shortageSum > 0 || surplusSum > 0;
        const netLossAmount = Number((shortageSum - surplusSum).toFixed(2));
        const nextAccounts = prev.accounts.map((a) => {
          if (a.code === '6020' && hasAdjustment) {
            return { ...a, balance: Number((a.balance + netLossAmount).toFixed(2)) };
          }
          if (a.code === '1200' && hasAdjustment) {
            return { ...a, balance: Number((a.balance - netLossAmount).toFixed(2)) };
          }
          return a;
        });

        if (hasAdjustment && Math.abs(netLossAmount) > 0) {
          const isLoss = netLossAmount > 0;
          const absAdj = Math.abs(netLossAmount);
          nextJournals.unshift({
            id: `je_stk_${Date.now()}`,
            restaurantId: restId,
            entryNumber: `JE-STK-${Date.now().toString().slice(-4)}`,
            sourceModule: 'taklefy_waste',
            descriptionAr: isLoss
              ? `تسوية عجز جرد فعلي (${localAdjusted} صنف)`
              : `تسوية زيادة جرد فعلي (${localAdjusted} صنف)`,
            descriptionEn: isLoss
              ? `Physical Stocktake Shortage Adj (${localAdjusted} items)`
              : `Physical Stocktake Surplus Adj (${localAdjusted} items)`,
            lines: isLoss
              ? [
                  { accountCode: '6020', accountNameAr: 'مصروف الهدر وفروقات الجرد', accountNameEn: 'Waste & Stocktake Variance', debit: absAdj, credit: 0 },
                  { accountCode: '1200', accountNameAr: 'مخزون الخامات والمستودعات', accountNameEn: 'Raw Materials Inventory', debit: 0, credit: absAdj },
                ]
              : [
                  { accountCode: '1200', accountNameAr: 'مخزون الخامات والمستودعات', accountNameEn: 'Raw Materials Inventory', debit: absAdj, credit: 0 },
                  { accountCode: '6020', accountNameAr: 'مصروف الهدر وفروقات الجرد', accountNameEn: 'Waste & Stocktake Variance', debit: 0, credit: absAdj },
                ],
            totalAmount: absAdj,
            createdAt: now,
          });
        }

        return {
          ...prev,
          inventoryItems: nextItems,
          physicalCounts: nextCounts.slice(0, 100),
          stockMovements: nextMovements.slice(0, 200),
          accounts: nextAccounts,
          journals: nextJournals.slice(0, 80),
        };
      });

      return { adjustedCount, netVarianceValue: Number(netVarianceValue.toFixed(2)) };
    },
    [commitTenantState, currentState.inventoryItems, restId],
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
        if (!supplier) return prev;
        const rawLines =
          input.lines && input.lines.length > 0
            ? input.lines
            : input.inventoryItemId && input.quantity && input.unitCost !== undefined
              ? [
                  {
                    inventoryItemId: input.inventoryItemId,
                    quantity: input.quantity,
                    unit:
                      input.unit ||
                      prev.inventoryItems.find((i) => i.id === input.inventoryItemId)?.baseUnit ||
                      'kg',
                    unitCost: input.unitCost,
                    vatRate: 14,
                  },
                ]
              : [];
        if (rawLines.length === 0) return prev;

        const now = new Date().toISOString();
        const poNum = `PO-2026-${Math.floor(200 + Math.random() * 799)}`;
        const poLines = rawLines
          .map((rl) => {
            const item = prev.inventoryItems.find((i) => i.id === rl.inventoryItemId);
            if (!item || rl.quantity <= 0) return null;
            return {
              inventoryItemId: item.id,
              itemName: item.nameAr,
              quantity: Number(rl.quantity),
              unit: rl.unit || item.baseUnit,
              unitCost: Number(rl.unitCost),
              previousUnitCost: item.weightedAvgCost,
              vatRate: rl.vatRate ?? 14,
            };
          })
          .filter((l): l is NonNullable<typeof l> => Boolean(l));

        if (poLines.length === 0) return prev;

        const subtotal = Number(
          poLines.reduce((s, l) => s + l.quantity * l.unitCost, 0).toFixed(2),
        );
        const inputVat = Number(
          poLines.reduce((s, l) => s + l.quantity * l.unitCost * ((l.vatRate || 14) / 100), 0).toFixed(2),
        );
        const totalAmount = Number((subtotal + inputVat).toFixed(2));

        const newPo: TygosPurchaseOrder = {
          id: `po_${Date.now()}`,
          restaurantId: restId,
          poNumber: poNum,
          supplierId: supplier.id,
          supplierName: supplier.nameAr,
          warehouseId: input.warehouseId,
          status: input.receiveNow ? 'received' : 'ordered',
          lines: poLines,
          subtotal,
          inputVat,
          totalAmount,
          createdAt: now,
          receivedAt: input.receiveNow ? now : undefined,
        };

        if (!input.receiveNow) {
          return { ...prev, purchaseOrders: [newPo, ...prev.purchaseOrders] };
        }

        let nextItems = [...prev.inventoryItems];
        const nextMovements = [...(prev.stockMovements || [])];

        for (const line of poLines) {
          const idx = nextItems.findIndex((i) => i.id === line.inventoryItemId);
          if (idx < 0) continue;
          const item = nextItems[idx];
          const baseQty = convertUnitQuantity(line.quantity, line.unit, item.baseUnit);
          const lineTotal = Number((line.quantity * line.unitCost).toFixed(2));
          const baseUnitCost = baseQty > 0 ? Number((lineTotal / baseQty).toFixed(2)) : line.unitCost;
          const nextWeighted = computeNewWeightedAverageCost(
            item.currentStock,
            item.weightedAvgCost,
            baseQty,
            baseUnitCost,
          );
          nextItems[idx] = {
            ...item,
            currentStock: Number((item.currentStock + baseQty).toFixed(3)),
            weightedAvgCost: nextWeighted,
            lastPurchaseCost: baseUnitCost,
            updatedAt: now,
          };
          nextMovements.unshift({
            id: `mv_po_${Date.now()}_${item.id}`,
            restaurantId: restId,
            itemId: item.id,
            itemName: item.nameAr,
            warehouseId: input.warehouseId,
            type: 'po_receipt',
            quantityDelta: Number(baseQty.toFixed(3)),
            unit: item.baseUnit,
            unitCost: baseUnitCost,
            totalValue: lineTotal,
            reference: poNum,
            notes: `استلام من ${supplier.nameAr}`,
            createdAt: now,
          });
        }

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
          stockMovements: nextMovements.slice(0, 200),
          suppliers: nextSuppliers,
          accounts: nextAccounts,
          journals: [
            {
              id: `je_po_${Date.now()}`,
              restaurantId: restId,
              entryNumber: `JE-${poNum}`,
              sourceModule: 'taklefy_po',
              referenceId: poNum,
              descriptionAr: `قيد استلام مشتريات ${poNum} من ${supplier.nameAr} (${poLines.length} صنف + ضريبة مدخلات 14%)`,
              descriptionEn: `PO Receipt ${poNum} from ${supplier.nameEn} (${poLines.length} line(s) + Input VAT)`,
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
        const nextMovements = [...(prev.stockMovements || [])];
        const updatedLines = po.lines.map((line) => {
          const item = nextItems.find((i) => i.id === line.inventoryItemId);
          if (!item) return line;
          const prevCost = line.previousUnitCost ?? item.weightedAvgCost;
          const baseQty = convertUnitQuantity(line.quantity, line.unit, item.baseUnit);
          const lineTotal = Number((line.quantity * line.unitCost).toFixed(2));
          const baseUnitCost = baseQty > 0 ? Number((lineTotal / baseQty).toFixed(2)) : line.unitCost;
          nextItems = nextItems.map((i) =>
            i.id === item.id
              ? {
                  ...i,
                  currentStock: Number((i.currentStock + baseQty).toFixed(3)),
                  weightedAvgCost: computeNewWeightedAverageCost(
                    i.currentStock,
                    i.weightedAvgCost,
                    baseQty,
                    baseUnitCost,
                  ),
                  lastPurchaseCost: baseUnitCost,
                  updatedAt: now,
                }
              : i,
          );
          nextMovements.unshift({
            id: `mv_rcv_${Date.now()}_${item.id}`,
            restaurantId: restId,
            itemId: item.id,
            itemName: item.nameAr,
            warehouseId: po.warehouseId,
            type: 'po_receipt',
            quantityDelta: Number(baseQty.toFixed(3)),
            unit: item.baseUnit,
            unitCost: baseUnitCost,
            totalValue: lineTotal,
            reference: po.poNumber,
            notes: `تأكيد استلام من ${po.supplierName}`,
            createdAt: now,
          });
          return { ...line, previousUnitCost: prevCost };
        });

        // FIX: Also update supplier balancePayable to keep AP (2010) and Supplier Ledger 100% synced!
        const nextSuppliers = prev.suppliers.map((s) =>
          s.id === po.supplierId
            ? { ...s, balancePayable: Number((s.balancePayable + po.totalAmount).toFixed(2)) }
            : s,
        );
        const nextAccounts = prev.accounts.map((a) => {
          if (a.code === '1200') return { ...a, balance: Number((a.balance + po.subtotal).toFixed(2)) };
          if (a.code === '1150') return { ...a, balance: Number((a.balance + po.inputVat).toFixed(2)) };
          if (a.code === '2010') return { ...a, balance: Number((a.balance + po.totalAmount).toFixed(2)) };
          return a;
        });
        return {
          ...prev,
          purchaseOrders: prev.purchaseOrders.map((p) =>
            p.id === poId ? { ...p, status: 'received', receivedAt: now, lines: updatedLines } : p,
          ),
          inventoryItems: nextItems,
          stockMovements: nextMovements.slice(0, 200),
          suppliers: nextSuppliers,
          accounts: nextAccounts,
          journals: [
            {
              id: `je_rcv_${Date.now()}`,
              restaurantId: restId,
              entryNumber: `JE-${po.poNumber}`,
              sourceModule: 'taklefy_po',
              referenceId: po.poNumber,
              descriptionAr: `استلام فاتورة ${po.poNumber} من ${po.supplierName} وإثبات ضريبة المدخلات`,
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

  const payPurchaseOrder: TygosContextValue['payPurchaseOrder'] = useCallback(
    (poId, method) => {
      commitTenantState((prev) => {
        const po = prev.purchaseOrders.find((p) => p.id === poId);
        if (!po || po.status !== 'received') return prev;
        const now = new Date().toISOString();
        const isCash = method === 'cash';
        const creditCode = isCash ? '1010' : '1020';
        const nextSuppliers = prev.suppliers.map((s) =>
          s.id === po.supplierId
            ? { ...s, balancePayable: Math.max(0, Number((s.balancePayable - po.totalAmount).toFixed(2))) }
            : s,
        );
        const nextAccounts = prev.accounts.map((a) => {
          if (a.code === '2010') return { ...a, balance: Math.max(0, Number((a.balance - po.totalAmount).toFixed(2))) };
          if (a.code === creditCode) return { ...a, balance: Number((a.balance - po.totalAmount).toFixed(2)) };
          return a;
        });
        const nextTreasuries = prev.treasuries.map((t) =>
          t.kind === (isCash ? 'cash_safe' : 'bank')
            ? { ...t, balance: Number((t.balance - po.totalAmount).toFixed(2)) }
            : t,
        );
        return {
          ...prev,
          purchaseOrders: prev.purchaseOrders.map((p) =>
            p.id === poId ? { ...p, status: 'paid', paidAt: now } : p,
          ),
          suppliers: nextSuppliers,
          accounts: nextAccounts,
          treasuries: nextTreasuries,
          journals: [
            {
              id: `je_paypo_${Date.now()}`,
              restaurantId: restId,
              entryNumber: `JE-PAY-${po.poNumber}`,
              sourceModule: 'taklefy_po',
              referenceId: po.poNumber,
              descriptionAr: `سداد فاتورة مورد ${po.poNumber} (${po.supplierName}) ${isCash ? 'نقداً' : 'تحويل بنكي'}`,
              descriptionEn: `Supplier Settlement ${po.poNumber} (${isCash ? 'Cash' : 'Bank'})`,
              lines: [
                { accountCode: '2010', accountNameAr: 'الموردون والالتزامات', accountNameEn: 'Accounts Payable', debit: po.totalAmount, credit: 0 },
                {
                  accountCode: creditCode,
                  accountNameAr: isCash ? 'النقدية بالخزينة ودرج الكاشير' : 'البنك وتحصيلات الفيزا',
                  accountNameEn: isCash ? 'Cash Safe & POS Drawer' : 'Bank & Card Clearing',
                  debit: 0,
                  credit: po.totalAmount,
                },
              ],
              totalAmount: po.totalAmount,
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

  // ---------- MASTER BLUEPRINT V2 MEMOS & ACTIONS ----------
  const operatingBlueprint = useMemo<TygosOperatingBlueprint>(
    () => currentState.operatingBlueprint || buildDefaultBlueprint(),
    [currentState.operatingBlueprint],
  );

  const appendAudit = useCallback(
    (
      prev: TenantTygosState,
      actorName: string,
      actorRole: string,
      module: string,
      action: string,
      summaryAr: string,
      summaryEn: string,
      financialImpact = 0,
    ): TygosAuditLog[] => [
      {
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        restaurantId: restId,
        actorName,
        actorRole,
        module,
        action,
        summaryAr,
        summaryEn,
        financialImpact,
        createdAt: new Date().toISOString(),
      },
      ...(prev.auditLogs || []),
    ].slice(0, 150),
    [restId],
  );

  const saveOperatingBlueprint: TygosContextValue['saveOperatingBlueprint'] = useCallback(
    (next, actorName = 'المالك') => {
      commitTenantState((prev) => ({
        ...prev,
        operatingBlueprint: { ...next, setupCompletedAt: new Date().toISOString() },
        auditLogs: appendAudit(
          prev,
          actorName,
          'owner',
          'adaptive_setup',
          'update_blueprint',
          `تحديث إعدادات تكييف المنظومة (${next.scalePreset})`,
          `Updated operating blueprint (${next.scalePreset})`,
        ),
      }));
    },
    [appendAudit, commitTenantState],
  );

  const applyScalePreset: TygosContextValue['applyScalePreset'] = useCallback(
    (preset, actorName = 'المالك') => {
      const cfg = SCALE_PRESET_CONFIGS[preset].blueprint;
      commitTenantState((prev) => ({
        ...prev,
        operatingBlueprint: {
          ...cfg,
          operationalOwnerName: prev.operatingBlueprint?.operationalOwnerName || actorName,
          silentPartnersNote: prev.operatingBlueprint?.silentPartnersNote,
          setupCompletedAt: new Date().toISOString(),
        },
        auditLogs: appendAudit(
          prev,
          actorName,
          'owner',
          'adaptive_setup',
          'apply_preset',
          `تطبيق نمط تشغيل المنشأة: ${SCALE_PRESET_CONFIGS[preset].titleAr}`,
          `Applied scale preset: ${SCALE_PRESET_CONFIGS[preset].titleEn}`,
        ),
      }));
    },
    [appendAudit, commitTenantState],
  );

  const saveSubRecipe: TygosContextValue['saveSubRecipe'] = useCallback(
    (subRecipe) => {
      commitTenantState((prev) => {
        const list = prev.subRecipes || [];
        const exists = list.some((s) => s.id === subRecipe.id);
        return {
          ...prev,
          subRecipes: exists
            ? list.map((s) => (s.id === subRecipe.id ? subRecipe : s))
            : [subRecipe, ...list],
        };
      });
    },
    [commitTenantState],
  );

  const executeProductionOrder: TygosContextValue['executeProductionOrder'] = useCallback(
    (input) => {
      const sub = (currentState.subRecipes || []).find((s) => s.id === input.subRecipeId);
      if (!sub) return { ok: false, errorAr: 'بطاقة التحضير غير موجودة.', errorEn: 'Sub-recipe not found.' };
      const mult = Math.max(0.1, Number(input.multiplier) || 1);
      const now = new Date().toISOString();
      const poNumber = `PRD-${Date.now().toString().slice(-4)}`;

      commitTenantState((prev) => {
        const nextItems = [...prev.inventoryItems];
        const nextMovements = [...(prev.stockMovements || [])];
        let totalRawCost = 0;

        for (const ing of sub.ingredients) {
          const idx = nextItems.findIndex((i) => i.id === ing.inventoryItemId);
          if (idx < 0) continue;
          const item = nextItems[idx];
          const baseQty =
            convertUnitQuantity(ing.quantity * mult, ing.unit, item.baseUnit) *
            computeWasteYieldFactor(ing.wastePercent);
          const cost = Number((baseQty * item.weightedAvgCost).toFixed(2));
          totalRawCost += cost;
          nextItems[idx] = {
            ...item,
            currentStock: Number(Math.max(0, item.currentStock - baseQty).toFixed(3)),
            updatedAt: now,
          };
          nextMovements.unshift({
            id: `mv_pout_${Date.now()}_${item.id}`,
            restaurantId: restId,
            itemId: item.id,
            itemName: item.nameAr,
            warehouseId: input.sourceWarehouseId || item.warehouseId,
            type: 'production_out' as const,
            quantityDelta: -Number(baseQty.toFixed(3)),
            unit: item.baseUnit,
            unitCost: item.weightedAvgCost,
            totalValue: -cost,
            reference: poNumber,
            notes: `صرف لأمر إنتاج: ${sub.nameAr}`,
            createdAt: now,
          });
        }

        const actualQty = Number((sub.outputQty * mult * (Math.min(100, Math.max(10, sub.yieldPercent)) / 100)).toFixed(3));
        const unitCostProduced = actualQty > 0 ? Number((totalRawCost / actualQty).toFixed(2)) : 0;
        const outIdx = nextItems.findIndex((i) => i.id === sub.outputItemId);
        if (outIdx >= 0) {
          const outItem = nextItems[outIdx];
          const addBase = convertUnitQuantity(actualQty, sub.outputUnit, outItem.baseUnit);
          const newWac = computeNewWeightedAverageCost(outItem.currentStock, outItem.weightedAvgCost, addBase, unitCostProduced);
          nextItems[outIdx] = {
            ...outItem,
            currentStock: Number((outItem.currentStock + addBase).toFixed(3)),
            weightedAvgCost: newWac,
            updatedAt: now,
          };
          nextMovements.unshift({
            id: `mv_pin_${Date.now()}_${outItem.id}`,
            restaurantId: restId,
            itemId: outItem.id,
            itemName: outItem.nameAr,
            warehouseId: input.destWarehouseId || outItem.warehouseId,
            type: 'production_in' as const,
            quantityDelta: Number(addBase.toFixed(3)),
            unit: outItem.baseUnit,
            unitCost: unitCostProduced,
            totalValue: Number(totalRawCost.toFixed(2)),
            reference: poNumber,
            notes: `إنتاج جاهز: ${sub.nameAr}`,
            createdAt: now,
          });
        }

        const orderRec: TygosProductionOrder = {
          id: `prd_${Date.now()}`,
          restaurantId: restId,
          orderNumber: poNumber,
          subRecipeId: sub.id,
          subRecipeName: sub.nameAr,
          plannedQty: Number((sub.outputQty * mult).toFixed(3)),
          actualQty,
          unit: sub.outputUnit,
          sourceWarehouseId: input.sourceWarehouseId,
          destWarehouseId: input.destWarehouseId,
          totalRawCost: Number(totalRawCost.toFixed(2)),
          unitCostProduced,
          status: 'completed',
          createdBy: input.createdBy,
          createdAt: now,
        };

        return {
          ...prev,
          inventoryItems: nextItems,
          stockMovements: nextMovements.slice(0, 200),
          productionOrders: [orderRec, ...(prev.productionOrders || [])],
          auditLogs: appendAudit(
            prev,
            input.createdBy,
            'chef',
            'taklefy_production',
            'production_order',
            `أمر إنتاج داخلي ${poNumber}: ${actualQty} ${sub.outputUnit} من ${sub.nameAr}`,
            `Production Order ${poNumber}: ${actualQty} ${sub.outputUnit} of ${sub.nameEn}`,
            Number(totalRawCost.toFixed(2)),
          ),
        };
      });

      return { ok: true };
    },
    [appendAudit, commitTenantState, currentState.subRecipes, restId],
  );

  const generateAutoRequisition: TygosContextValue['generateAutoRequisition'] = useCallback(
    (input) => {
      const itemsNeedingRestock = currentState.inventoryItems.filter(
        (i) => i.currentStock <= i.minStockAlert * 1.5 || input.departmentKey === 'hall_floor',
      );
      const sourceItems = itemsNeedingRestock.length > 0 ? itemsNeedingRestock : currentState.inventoryItems.slice(0, 5);
      const lines: TygosRequisitionLine[] = sourceItems.map((item) => {
        const targetPar = Math.max(item.minStockAlert * 2, 10);
        const suggested = Math.max(1, Number((targetPar - item.currentStock).toFixed(2)));
        return {
          inventoryItemId: item.id,
          itemName: item.nameAr,
          unit: item.baseUnit,
          suggestedQty: suggested,
          requestedQty: suggested,
          dispatchedQty: 0,
          receivedQty: 0,
          status: 'pending',
        };
      });
      const reqNumber = `REQ-${Date.now().toString().slice(-4)}`;
      const now = new Date().toISOString();
      const newReq: TygosRequisition = {
        id: `req_${Date.now()}`,
        restaurantId: restId,
        reqNumber,
        departmentKey: input.departmentKey,
        departmentLabelAr: input.departmentLabelAr,
        departmentLabelEn: input.departmentLabelEn,
        fromWarehouseId: input.fromWarehouseId,
        toWarehouseId: input.toWarehouseId,
        status: input.autoSubmit ? 'submitted' : 'draft',
        isAutoGenerated: true,
        lines,
        notes: 'طلبية تلقائية محسوبة حسب حد الأمان',
        requestedBy: input.requestedBy,
        createdAt: now,
        submittedAt: input.autoSubmit ? now : undefined,
      };
      commitTenantState((prev) => ({
        ...prev,
        requisitions: [newReq, ...(prev.requisitions || [])],
      }));
      return { ok: true, reqNumber, linesCount: lines.length };
    },
    [commitTenantState, currentState.inventoryItems, restId],
  );

  const submitRequisition: TygosContextValue['submitRequisition'] = useCallback(
    (reqId, editedLines, notes) => {
      const now = new Date().toISOString();
      commitTenantState((prev) => ({
        ...prev,
        requisitions: (prev.requisitions || []).map((r) =>
          r.id === reqId
            ? {
                ...r,
                lines: editedLines,
                notes: notes ?? r.notes,
                status: 'submitted',
                submittedAt: now,
              }
            : r,
        ),
      }));
    },
    [commitTenantState],
  );

  const dispatchRequisition: TygosContextValue['dispatchRequisition'] = useCallback(
    (reqId, decisions, dispatchedBy) => {
      const now = new Date().toISOString();
      commitTenantState((prev) => {
        const target = (prev.requisitions || []).find((r) => r.id === reqId);
        if (!target) return prev;
        const nextItems = [...prev.inventoryItems];
        const nextMovements = [...(prev.stockMovements || [])];
        let unavailableCount = 0;

        const nextLines: TygosRequisitionLine[] = target.lines.map((line) => {
          const dec = decisions.find((d) => d.inventoryItemId === line.inventoryItemId);
          if (!dec) return line;
          const isNA = dec.status === 'not_available' || dec.dispatchedQty <= 0;
          if (isNA) {
            unavailableCount += 1;
            return { ...line, dispatchedQty: 0, status: 'not_available', note: dec.note || 'غير متوفر بالمخزن' };
          }
          const qty = Number(dec.dispatchedQty.toFixed(3));
          const invIdx = nextItems.findIndex((i) => i.id === line.inventoryItemId);
          if (invIdx >= 0) {
            const inv = nextItems[invIdx];
            nextMovements.unshift({
              id: `mv_reqd_${Date.now()}_${inv.id}`,
              restaurantId: restId,
              itemId: inv.id,
              itemName: inv.nameAr,
              warehouseId: target.fromWarehouseId,
              type: 'req_dispatch' as const,
              quantityDelta: -qty,
              unit: inv.baseUnit,
              unitCost: inv.weightedAvgCost,
              totalValue: -Number((qty * inv.weightedAvgCost).toFixed(2)),
              reference: target.reqNumber,
              notes: `صرف لطلبية قسم ${target.departmentLabelAr}`,
              createdAt: now,
            });
            nextItems[invIdx] = {
              ...inv,
              currentStock: Number(Math.max(0, inv.currentStock - qty).toFixed(3)),
              updatedAt: now,
            };
          }
          return {
            ...line,
            dispatchedQty: qty,
            status: qty < line.requestedQty ? 'partial' : 'approved',
            note: dec.note,
          };
        });

        return {
          ...prev,
          inventoryItems: nextItems,
          stockMovements: nextMovements.slice(0, 200),
          requisitions: (prev.requisitions || []).map((r) =>
            r.id === reqId
              ? { ...r, lines: nextLines, status: 'dispatched', dispatchedAt: now, dispatchedBy }
              : r,
          ),
          auditLogs: appendAudit(
            prev,
            dispatchedBy,
            'storekeeper',
            'requisitions',
            'dispatch',
            `صرف سند ${target.reqNumber} إلى ${target.departmentLabelAr}${unavailableCount > 0 ? ` (${unavailableCount} صنف غير متوفر)` : ''}`,
            `Dispatched ${target.reqNumber} to ${target.departmentLabelEn}${unavailableCount > 0 ? ` (${unavailableCount} N/A)` : ''}`,
          ),
        };
      });
    },
    [appendAudit, commitTenantState, restId],
  );

  const confirmRequisitionReceipt: TygosContextValue['confirmRequisitionReceipt'] = useCallback(
    (reqId, receivedLines, receivedBy) => {
      const now = new Date().toISOString();
      commitTenantState((prev) => {
        const target = (prev.requisitions || []).find((r) => r.id === reqId);
        if (!target) return prev;
        const nextMovements = [...(prev.stockMovements || [])];
        const nextLines = target.lines.map((line) => {
          const rec = receivedLines.find((rl) => rl.inventoryItemId === line.inventoryItemId);
          const receivedQty = rec ? Number(rec.receivedQty.toFixed(3)) : line.dispatchedQty;
          if (receivedQty > 0) {
            const inv = prev.inventoryItems.find((i) => i.id === line.inventoryItemId);
            nextMovements.unshift({
              id: `mv_reqr_${Date.now()}_${line.inventoryItemId}`,
              restaurantId: restId,
              itemId: line.inventoryItemId,
              itemName: line.itemName,
              warehouseId: target.toWarehouseId,
              type: 'req_receipt' as const,
              quantityDelta: receivedQty,
              unit: line.unit,
              unitCost: inv?.weightedAvgCost || 0,
              totalValue: Number((receivedQty * (inv?.weightedAvgCost || 0)).toFixed(2)),
              reference: target.reqNumber,
              notes: `تأكيد استلام قسم ${target.departmentLabelAr}`,
              createdAt: now,
            });
          }
          return { ...line, receivedQty };
        });

        return {
          ...prev,
          stockMovements: nextMovements.slice(0, 200),
          requisitions: (prev.requisitions || []).map((r) =>
            r.id === reqId
              ? { ...r, lines: nextLines, status: 'received', receivedAt: now, receivedBy }
              : r,
          ),
          auditLogs: appendAudit(
            prev,
            receivedBy,
            target.departmentKey,
            'requisitions',
            'confirm_receipt',
            `تأكيد استلام طلبية ${target.reqNumber} بواسطة ${target.departmentLabelAr}`,
            `Confirmed receipt of ${target.reqNumber} by ${target.departmentLabelEn}`,
          ),
        };
      });
    },
    [appendAudit, commitTenantState, restId],
  );

  const auto86Alerts = useMemo(
    () =>
      computeAuto86Alerts({
        recipes: currentState.recipes,
        inventoryItems: currentState.inventoryItems,
        openOrders: orders.filter((o) => o.restaurantId === restId),
        overrides: currentState.auto86Overrides || {},
      }),
    [currentState.auto86Overrides, currentState.inventoryItems, currentState.recipes, orders, restId],
  );

  const grantAuto86Override: TygosContextValue['grantAuto86Override'] = useCallback(
    (menuItemId, extraOrders, approvedBy) => {
      const qty = Math.max(1, Math.round(extraOrders));
      commitTenantState((prev) => ({
        ...prev,
        auto86Overrides: {
          ...(prev.auto86Overrides || {}),
          [menuItemId]: {
            menuItemId,
            remainingOrders: qty,
            approvedBy,
            approvedAt: new Date().toISOString(),
          },
        },
        auditLogs: appendAudit(
          prev,
          approvedBy,
          'chef',
          'auto86',
          'override',
          `تشغيل استثنائي لعدد ${qty} أوردر من صنف Auto 86`,
          `Auto 86 override granted for ${qty} extra orders`,
        ),
      }));
    },
    [appendAudit, commitTenantState],
  );

  const clearAuto86Override: TygosContextValue['clearAuto86Override'] = useCallback(
    (menuItemId) => {
      commitTenantState((prev) => {
        const next = { ...(prev.auto86Overrides || {}) };
        delete next[menuItemId];
        return { ...prev, auto86Overrides: next };
      });
    },
    [commitTenantState],
  );

  const transferTreasuryTier: TygosContextValue['transferTreasuryTier'] = useCallback(
    (input) => {
      if (input.fromTier === input.toTier || input.amount <= 0) return;
      const amt = Number(input.amount.toFixed(2));
      const now = new Date().toISOString();
      commitTenantState((prev) => ({
        ...prev,
        treasuryTransfers: [
          {
            id: `trt_${Date.now()}`,
            restaurantId: restId,
            fromTier: input.fromTier,
            toTier: input.toTier,
            amount: amt,
            note: input.note,
            createdBy: input.createdBy,
            createdAt: now,
          },
          ...(prev.treasuryTransfers || []),
        ].slice(0, 100),
        auditLogs: appendAudit(
          prev,
          input.createdBy,
          'accountant',
          'treasury',
          'tier_transfer',
          `توريد خزينة من ${input.fromTier} إلى ${input.toTier} بمبلغ ${amt}`,
          `Treasury transfer ${input.fromTier} → ${input.toTier}: ${amt}`,
          amt,
        ),
      }));
    },
    [appendAudit, commitTenantState, restId],
  );

  const addReasonCode: TygosContextValue['addReasonCode'] = useCallback(
    (input) => {
      commitTenantState((prev) => ({
        ...prev,
        reasonCodes: [
          ...(prev.reasonCodes || DEFAULT_STANDARD_REASON_CODES),
          {
            id: `rc_${Date.now()}`,
            code: input.code.toUpperCase().trim(),
            category: input.category,
            labelAr: input.labelAr.trim(),
            labelEn: input.labelEn.trim() || input.labelAr.trim(),
            isSystem: false,
          },
        ],
        auditLogs: appendAudit(
          prev,
          input.actorName,
          'owner',
          'governance',
          'add_reason_code',
          `إضافة كود سبب معتمد: ${input.code} (${input.labelAr})`,
          `Added standard reason code: ${input.code}`,
        ),
      }));
    },
    [appendAudit, commitTenantState],
  );

  const addHotelRoom: TygosContextValue['addHotelRoom'] = useCallback(
    (input) => {
      commitTenantState((prev) => ({
        ...prev,
        hotelRooms: [
          ...(prev.hotelRooms || []),
          {
            id: `rm_${Date.now()}`,
            restaurantId: restId,
            roomNumber: input.roomNumber.trim(),
            floor: input.floor.trim() || '1',
            status: 'vacant_clean',
            folioBalance: 0,
            charges: [],
          },
        ],
      }));
    },
    [commitTenantState, restId],
  );

  const updateHotelRoomStatus: TygosContextValue['updateHotelRoomStatus'] = useCallback(
    (roomId, status, guestName) => {
      commitTenantState((prev) => ({
        ...prev,
        hotelRooms: (prev.hotelRooms || []).map((rm) =>
          rm.id === roomId
            ? {
                ...rm,
                status,
                guestName: status === 'vacant_clean' ? undefined : guestName ?? rm.guestName,
                folioBalance: status === 'vacant_clean' ? 0 : rm.folioBalance,
                charges: status === 'vacant_clean' ? [] : rm.charges,
                checkInDate: status === 'occupied' ? new Date().toISOString().slice(0, 10) : rm.checkInDate,
              }
            : rm,
        ),
      }));
    },
    [commitTenantState],
  );

  const postRoomCharge: TygosContextValue['postRoomCharge'] = useCallback(
    (roomId, desc, amount, actorName) => {
      if (amount <= 0) return;
      const now = new Date().toISOString();
      commitTenantState((prev) => ({
        ...prev,
        hotelRooms: (prev.hotelRooms || []).map((rm) =>
          rm.id === roomId
            ? {
                ...rm,
                folioBalance: Number((rm.folioBalance + amount).toFixed(2)),
                charges: [
                  { id: `chg_${Date.now()}`, desc, amount: Number(amount.toFixed(2)), createdAt: now },
                  ...rm.charges,
                ],
              }
            : rm,
        ),
        auditLogs: appendAudit(
          prev,
          actorName,
          'cashier',
          'hotel_pms',
          'room_charge',
          `ترحيل فاتورة ${amount} على غرفة (${desc})`,
          `Posted room charge ${amount} (${desc})`,
          amount,
        ),
      }));
    },
    [appendAudit, commitTenantState],
  );

  const addCateringEvent: TygosContextValue['addCateringEvent'] = useCallback(
    (input) => {
      commitTenantState((prev) => ({
        ...prev,
        cateringEvents: [
          { ...input, id: `cat_${Date.now()}`, restaurantId: restId },
          ...(prev.cateringEvents || []),
        ],
      }));
    },
    [commitTenantState, restId],
  );

  const updateAggregatorChannel: TygosContextValue['updateAggregatorChannel'] = useCallback(
    (channel) => {
      commitTenantState((prev) => ({
        ...prev,
        aggregatorChannels: (prev.aggregatorChannels || buildSeedAggregators()).map((c) =>
          c.id === channel.id ? channel : c,
        ),
      }));
    },
    [commitTenantState],
  );

  const addHaccpLog: TygosContextValue['addHaccpLog'] = useCallback(
    (input) => {
      commitTenantState((prev) => ({
        ...prev,
        haccpLogs: [
          {
            ...input,
            id: `hcp_${Date.now()}`,
            restaurantId: restId,
            createdAt: new Date().toISOString(),
          },
          ...(prev.haccpLogs || []),
        ].slice(0, 100),
      }));
    },
    [commitTenantState, restId],
  );

  const addAssetRecord: TygosContextValue['addAssetRecord'] = useCallback(
    (input) => {
      commitTenantState((prev) => ({
        ...prev,
        assets: [
          { ...input, id: `ast_${Date.now()}`, restaurantId: restId },
          ...(prev.assets || []),
        ],
      }));
    },
    [commitTenantState, restId],
  );

  const updateAssetStatus: TygosContextValue['updateAssetStatus'] = useCallback(
    (assetId, status, repairCost) => {
      commitTenantState((prev) => ({
        ...prev,
        assets: (prev.assets || []).map((a) =>
          a.id === assetId
            ? { ...a, status, lastRepairCost: repairCost !== undefined ? repairCost : a.lastRepairCost }
            : a,
        ),
      }));
    },
    [commitTenantState],
  );

  const seedTurnkeyCostingBundle: TygosContextValue['seedTurnkeyCostingBundle'] = useCallback(
    (targetRestaurantId, payload) => {
      if (!targetRestaurantId) return;
      commitTenantState(
        (prev) => ({
          ...prev,
          operatingBlueprint: payload.blueprint
            ? {
                ...(prev.operatingBlueprint || {
                  ...SCALE_PRESET_CONFIGS.single_restaurant.blueprint,
                  operationalOwnerName: 'Owner',
                }),
                ...payload.blueprint,
                operationalOwnerName:
                  payload.blueprint.operationalOwnerName ||
                  prev.operatingBlueprint?.operationalOwnerName ||
                  'Owner',
                setupCompletedAt: new Date().toISOString(),
              }
            : prev.operatingBlueprint,
          inventoryItems:
            payload.inventoryItems.length > 0
              ? payload.inventoryItems
              : prev.inventoryItems,
          subRecipes:
            payload.subRecipes.length > 0
              ? payload.subRecipes
              : prev.subRecipes || [],
          recipes:
            payload.recipes.length > 0
              ? payload.recipes
              : prev.recipes,
        }),
        targetRestaurantId,
      );
    },
    [commitTenantState],
  );

  const usaliSummary = useMemo(() => {
    const rev = Math.max(1, financialSummary.revenue);
    const primeCost = Number((financialSummary.cogs + financialSummary.directLabor).toFixed(2));
    const serviceCharge12 = operatingBlueprint.enableServiceCharge12
      ? Number((financialSummary.revenue * 0.12).toFixed(2))
      : 0;
    return {
      foodCostPct: financialSummary.foodCostPct,
      beverageCostPct: Number(Math.max(0, financialSummary.foodCostPct * 0.68).toFixed(1)),
      primeCost,
      primeCostPct: Number(((primeCost / rev) * 100).toFixed(1)),
      serviceCharge12,
      tipsPoolEstimate: Number((financialSummary.revenue * 0.04).toFixed(2)),
    };
  }, [financialSummary, operatingBlueprint.enableServiceCharge12]);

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
      stockMovements: currentState.stockMovements || [],
      physicalCounts: currentState.physicalCounts || [],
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
      recordPhysicalStockCount,
      saveRecipe,
      addSupplier,
      createAndReceivePo,
      markPoReceived,
      payPurchaseOrder,
      postManualJournal,
      addHrProfile,
      updateHrAdvance,
      runMonthlyPayroll,
      addCrmCampaign,
      toggleCrmCampaign,
      operatingBlueprint,
      subRecipes: currentState.subRecipes || [],
      productionOrders: currentState.productionOrders || [],
      requisitions: currentState.requisitions || [],
      auto86Alerts,
      treasuryTransfers: currentState.treasuryTransfers || [],
      reasonCodes: currentState.reasonCodes || DEFAULT_STANDARD_REASON_CODES,
      auditLogs: currentState.auditLogs || [],
      hotelRooms: currentState.hotelRooms || [],
      cateringEvents: currentState.cateringEvents || [],
      aggregatorChannels: currentState.aggregatorChannels || [],
      haccpLogs: currentState.haccpLogs || [],
      assets: currentState.assets || [],
      usaliSummary,
      saveOperatingBlueprint,
      applyScalePreset,
      saveSubRecipe,
      seedTurnkeyCostingBundle,
      executeProductionOrder,
      generateAutoRequisition,
      submitRequisition,
      dispatchRequisition,
      confirmRequisitionReceipt,
      grantAuto86Override,
      clearAuto86Override,
      transferTreasuryTier,
      addReasonCode,
      addHotelRoom,
      updateHotelRoomStatus,
      postRoomCharge,
      addCateringEvent,
      updateAggregatorChannel,
      addHaccpLog,
      addAssetRecord,
      updateAssetStatus,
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
      recordPhysicalStockCount,
      saveRecipe,
      addSupplier,
      createAndReceivePo,
      markPoReceived,
      payPurchaseOrder,
      postManualJournal,
      addHrProfile,
      updateHrAdvance,
      runMonthlyPayroll,
      addCrmCampaign,
      toggleCrmCampaign,
      operatingBlueprint,
      auto86Alerts,
      usaliSummary,
      saveOperatingBlueprint,
      applyScalePreset,
      saveSubRecipe,
      seedTurnkeyCostingBundle,
      executeProductionOrder,
      generateAutoRequisition,
      submitRequisition,
      dispatchRequisition,
      confirmRequisitionReceipt,
      grantAuto86Override,
      clearAuto86Override,
      transferTreasuryTier,
      addReasonCode,
      addHotelRoom,
      updateHotelRoomStatus,
      postRoomCharge,
      addCateringEvent,
      updateAggregatorChannel,
      addHaccpLog,
      addAssetRecord,
      updateAssetStatus,
    ],
  );

  return <TygosContext.Provider value={value}>{children}</TygosContext.Provider>;
};

export function useTygos(): TygosContextValue {
  const ctx = useContext(TygosContext);
  if (!ctx) throw new Error('useTygos must be used inside TygosProvider');
  return ctx;
}
