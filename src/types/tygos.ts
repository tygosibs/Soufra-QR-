import type { AppLang, StaffRole } from './soufra';

export type TygosUnitId =
  | 'soufra'
  | 'salaty'
  | 'taklefy'
  | 'hesabaty'
  | 'fareeqy'
  | 'amelai'
  | 'kayan'
  | 'alqayed';

export type SalatyUiStyle = 'navy_cream' | 'obsidian_dark' | 'classic_express';

export type UnitTierCategory = 'guest' | 'operations' | 'finance' | 'enterprise';

export interface TygosUnitSpec {
  id: TygosUnitId;
  order: number;
  slug: string;
  code: string;
  category: UnitTierCategory;
  nameAr: string;
  nameEn: string;
  subtitleAr: string;
  subtitleEn: string;
  taglineAr: string;
  taglineEn: string;
  descriptionAr: string;
  descriptionEn: string;
  monthlyPriceUsd: number;
  basePriceEgp: number;
  monthlyLabelAr: string;
  monthlyLabelEn: string;
  accentHex: string;
  featuresAr: string[];
  featuresEn: string[];
  sidebarSections: Array<{
    id: string;
    labelAr: string;
    labelEn: string;
    summaryAr: string;
    summaryEn: string;
  }>;
  connectedUnitIds: TygosUnitId[];
  primaryTargetTab: string;
  highlightsAr: string[];
  highlightsEn: string[];
}

export interface TygosUnitPageCms {
  unitId: TygosUnitId;
  visible: boolean;
  kickerAr: string;
  kickerEn: string;
  titleAr?: string;
  titleEn?: string;
  headlineAr: string;
  headlineEn: string;
  subtitleAr: string;
  subtitleEn: string;
  ctaLabelAr: string;
  ctaLabelEn: string;
  mediaUrl: string;
  mediaKind?: 'image' | 'video';
  heroMediaType?: 'none' | 'image' | 'video';
  heroMediaUrl?: string;
  heroBgImageUrl?: string;
  heroBgOpacity?: number;
  monthlyPriceUsd?: number;
  sidebarSections?: TygosUnitSpec['sidebarSections'];
}

export interface TygosHubSectionCms {
  id:
    | 'hero'
    | 'story'
    | 'units_grid'
    | 'live_preview'
    | 'package_builder'
    | 'interconnection'
    | 'single_account'
    | 'kayan_executive';
  labelAr: string;
  labelEn: string;
  subtitleAr: string;
  subtitleEn: string;
  visible: boolean;
  backgroundImageUrl?: string;
  backgroundOpacity?: number;
}

export interface TygosCmsConfig {
  heroTitleAr?: string;
  heroTitleEn?: string;
  heroSubtitleAr?: string;
  heroSubtitleEn?: string;
  heroCtaAr?: string;
  heroCtaEn?: string;
  heroBgImageUrl?: string;
  heroBgOpacity?: number;
  heroMediaType?: 'none' | 'image' | 'video';
  heroMediaUrl?: string;
  freeLaunchMode?: boolean;
  freeBadgeAr?: string;
  freeBadgeEn?: string;
  storyTitleAr?: string;
  storyTitleEn?: string;
  storySubtitleAr?: string;
  storySubtitleEn?: string;
  unitOrder?: TygosUnitId[];
  showModularBuilder?: boolean;
  showCrossModuleEquation?: boolean;
  bundleDiscounts?: {
    twoUnits: number;
    threePlusUnits: number;
    allUnits: number;
  };
  hubHeadlineAr: string;
  hubHeadlineEn: string;
  hubSubtitleAr: string;
  hubSubtitleEn: string;
  hubKickerAr: string;
  hubKickerEn: string;
  hubCtaAr: string;
  hubCtaEn: string;
  hubMediaUrl: string;
  hubMediaKind?: 'image' | 'video';
  supportPhone?: string;
  bundleDiscountTwoUnitsPct: number;
  bundleDiscountThreePlusPct: number;
  sections: TygosHubSectionCms[];
  unitPages: Record<TygosUnitId, TygosUnitPageCms>;
}

export interface TigoKnowledgeEntry {
  id: string;
  questionAr: string;
  questionEn: string;
  keywords: string[];
  answerAr: string;
  answerEn: string;
  scope: 'all' | 'landing' | 'operations' | 'finance' | 'owners';
  isActive: boolean;
}

// ---------- TAKLEFY: Inventory, Warehouses, Suppliers, Recipes & Costing ----------
export type MeasureUnit = 'kg' | 'g' | 'l' | 'ml' | 'pcs' | 'pack' | 'box';

export interface TygosWarehouse {
  id: string;
  restaurantId: string;
  nameAr: string;
  nameEn: string;
  branchId?: string;
  type:
    | 'central'
    | 'sub_store'
    | 'prep_kitchen'
    | 'kitchen'
    | 'bar'
    | 'pastry'
    | 'floor'
    | 'branch';
}

export interface TygosInventoryItem {
  id: string;
  restaurantId: string;
  sku: string;
  nameAr: string;
  nameEn: string;
  category: string;
  baseUnit: MeasureUnit;
  warehouseId: string;
  currentStock: number;
  minStockAlert: number;
  weightedAvgCost: number;
  lastPurchaseCost: number;
  wastePercentDefault: number;
  updatedAt: string;
}

export interface TygosStockTransfer {
  id: string;
  restaurantId: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  itemId: string;
  itemName: string;
  quantity: number;
  unit: MeasureUnit;
  notes: string;
  createdAt: string;
}

export interface TygosWasteLog {
  id: string;
  restaurantId: string;
  itemId: string;
  itemName: string;
  warehouseId: string;
  quantity: number;
  unit: MeasureUnit;
  estimatedValue: number;
  reason: 'spoilage' | 'over_portion' | 'prep_trim' | 'kitchen_mistake' | 'expired';
  notes: string;
  recordedBy: string;
  createdAt: string;
}

export interface TygosRecipeIngredient {
  inventoryItemId: string;
  quantity: number;
  unit: MeasureUnit;
  wastePercent: number;
}

export interface TygosRecipeVersion {
  version: number;
  createdAt: string;
  trueUnitCost: number;
  sellingPrice: number;
  foodCostPercent: number;
  notes: string;
}

export interface TygosRecipe {
  id: string;
  restaurantId: string;
  menuItemId?: string;
  nameAr: string;
  nameEn: string;
  yieldServings: number;
  sellingPrice: number;
  targetFoodCostPercent?: number;
  prepLaborPerUnit: number;
  packagingPerUnit: number;
  overheadPerUnit: number;
  ingredients: TygosRecipeIngredient[];
  versions: TygosRecipeVersion[];
}

export type StockMovementType =
  | 'opening'
  | 'po_receipt'
  | 'transfer_out'
  | 'transfer_in'
  | 'production_out'
  | 'production_in'
  | 'req_dispatch'
  | 'req_receipt'
  | 'order_reserve'
  | 'pos_sale'
  | 'waste_out'
  | 'stocktake_adj';

export interface TygosStockMovement {
  id: string;
  restaurantId: string;
  itemId: string;
  itemName: string;
  warehouseId: string;
  type: StockMovementType;
  quantityDelta: number;
  unit: MeasureUnit;
  unitCost: number;
  totalValue: number;
  reference: string;
  notes: string;
  createdAt: string;
}

export interface TygosPhysicalCount {
  id: string;
  restaurantId: string;
  itemId: string;
  itemName: string;
  systemQty: number;
  countedQty: number;
  varianceQty: number;
  varianceValue: number;
  unit: MeasureUnit;
  notes: string;
  recordedBy: string;
  createdAt: string;
}

export interface TygosSupplier {
  id: string;
  restaurantId: string;
  nameAr: string;
  nameEn: string;
  category: string;
  phone: string;
  paymentTermsDays: number;
  balancePayable: number;
  rating: number;
}

export interface TygosPurchaseOrderLine {
  inventoryItemId: string;
  itemName: string;
  quantity: number;
  unit: MeasureUnit;
  unitCost: number;
  previousUnitCost?: number;
  vatRate: number;
}

export interface TygosPurchaseOrder {
  id: string;
  restaurantId: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  warehouseId: string;
  status: 'draft' | 'ordered' | 'received' | 'paid';
  lines: TygosPurchaseOrderLine[];
  subtotal: number;
  inputVat: number;
  totalAmount: number;
  createdAt: string;
  receivedAt?: string;
  paidAt?: string;
}

// ---------- HESABATY: Chart of Accounts, Journal Entries, Treasuries, Cost Centers ----------
export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'cogs' | 'expense';

export interface TygosAccount {
  id: string;
  restaurantId: string;
  code: string;
  nameAr: string;
  nameEn: string;
  type: AccountType;
  balance: number;
}

export interface JournalLine {
  accountCode: string;
  accountNameAr: string;
  accountNameEn: string;
  debit: number;
  credit: number;
  costCenter?: string;
}

export interface TygosJournalEntry {
  id: string;
  restaurantId: string;
  entryNumber: string;
  sourceModule: 'salaty_pos' | 'soufra_qr' | 'taklefy_po' | 'taklefy_waste' | 'fareeqy_payroll' | 'manual';
  referenceId?: string;
  descriptionAr: string;
  descriptionEn: string;
  lines: JournalLine[];
  totalAmount: number;
  outputVatAmount?: number;
  inputVatAmount?: number;
  createdAt: string;
}

export interface TygosTreasury {
  id: string;
  restaurantId: string;
  nameAr: string;
  nameEn: string;
  kind: 'cash_safe' | 'bank' | 'pos_clearing';
  balance: number;
}

// ---------- FAREEQY: HR Employees, Direct vs Indirect Labor, Rosters, Payroll ----------
export interface TygosHrProfile {
  id: string;
  restaurantId: string;
  staffId?: string;
  fullName: string;
  role: StaffRole;
  department: 'kitchen' | 'bar' | 'floor' | 'delivery' | 'management' | 'finance';
  laborClass: 'direct' | 'indirect';
  baseMonthlySalary: number;
  hourlyRate: number;
  scheduledHoursMonth: number;
  actualHoursMonth: number;
  advancesAmount: number;
  serviceChargeShare: number;
  allowances: number;
  attendanceRate: number;
  status: 'active' | 'on_leave';
}

export interface TygosPayrollRun {
  id: string;
  restaurantId: string;
  monthLabel: string;
  totalGross: number;
  totalAdvances: number;
  totalNetPaid: number;
  directLaborTotal: number;
  indirectLaborTotal: number;
  postedToFinance: boolean;
  createdAt: string;
}

// ---------- AMELAI: Loyalty, Coupons & Retention Campaigns ----------
export interface TygosCrmCampaign {
  id: string;
  restaurantId: string;
  nameAr: string;
  nameEn: string;
  channel: 'whatsapp' | 'qr_banner' | 'birthday';
  targetTier: 'all' | 'platinum' | 'gold' | 'silver' | 'dormant';
  discountPercent: number;
  sentCount: number;
  redeemedCount: number;
  status: 'active' | 'paused';
  createdAt: string;
}

// ---------- SECTION 12 & DIAGNOSTICS / SIMULATOR ----------
export type DiagnosticQueryId =
  | 'why_profit_decreased'
  | 'cost_vs_revenue'
  | 'higher_profit_item'
  | 'food_cost_rose'
  | 'which_cost_center_rose'
  | 'why_inventory_missing'
  | 'lowest_margin_item'
  | 'waste_impact_profit'
  | 'most_profitable_branch';

export interface DiagnosticResult {
  queryId: DiagnosticQueryId;
  questionAr: string;
  questionEn: string;
  summaryAr: string;
  summaryEn: string;
  headlineMetricLabelAr: string;
  headlineMetricLabelEn: string;
  headlineMetricValue: string;
  drivers: Array<{
    labelAr: string;
    labelEn: string;
    impactAmount: number;
    sharePercent: number;
    direction: 'negative' | 'positive';
  }>;
  actionLabelAr: string;
  actionLabelEn: string;
  targetTab: string;
}

export interface CostSimulationScenario {
  sellingPriceDeltaPct: number;
  rawMaterialInflationPct: number;
  wasteReductionPct: number;
  laborChangePct: number;
  utilityChangePct: number;
  monthlyVolumeOrders: number;
}

export interface CostSimulationResult {
  baselineRevenue: number;
  projectedRevenue: number;
  baselineCogs: number;
  projectedCogs: number;
  baselineOpex: number;
  projectedOpex: number;
  baselineNetProfit: number;
  projectedNetProfit: number;
  profitDelta: number;
  projectedFoodCostPct: number;
  projectedNetMarginPct: number;
}

export interface SmartBusinessRecommendation {
  id: string;
  unitId: TygosUnitId;
  priority: 'high' | 'medium' | 'low';
  confidence: number;
  titleAr: string;
  titleEn: string;
  evidenceAr: string;
  evidenceEn: string;
  actionAr: string;
  actionEn: string;
  estimatedSavingsMonthly: number;
  targetTab: string;
}

export interface TigoActionLink {
  labelAr: string;
  labelEn: string;
  targetRoute: 'admin' | 'unit' | 'register';
  targetTab?: string;
  targetUnit?: TygosUnitId;
}

export interface TigoBrainContextInput {
  lang: AppLang;
  question: string;
  establishmentName: string;
  summary: {
    revenue: number;
    cogs: number;
    netProfit: number;
    foodCostPct: number;
    laborCostPct: number;
    outputVat: number;
    inputVat: number;
    netVat: number;
    wasteTotal: number;
  };
  lowStockCount: number;
  openOrdersCount: number;
  wasteLogsCount: number;
  staffCount: number;
  subscribedUnits: TygosUnitId[];
  scalePreset?: TygosScalePreset;
  pendingRequisitionsCount?: number;
  shortageLinesCount?: number;
  auto86Count?: number;
  subRecipesCount?: number;
  hotelOccupiedRooms?: number;
  hotelTotalRooms?: number;
  branchCount?: number;
}

export interface TigoAssistantReply {
  answer: string;
  actionLinks?: TigoActionLink[];
  suggestedFollowUps?: string[];
}

// =====================================================================
// MASTER BLUEPRINT V2 — ADAPTIVE SETUP, PREP, REQUISITIONS, AUTO 86,
// 3-TIER TREASURY, REASON CODES, AUDIT TRAIL & HOSPITALITY SUITE
// =====================================================================

export type TygosScalePreset = 'micro_kiosk' | 'single_restaurant' | 'multi_branch' | 'hotel_resort';
export type TygosKitchenMode = 'single_direct' | 'prep_and_line' | 'central_commissary';
export type TygosWarehouseMode = 'single_store' | 'hierarchical';
export type TygosRecipeMode = 'backflushing' | 'production_orders';
export type TygosTreasuryMode = 'cashier_only' | 'three_tier';

export interface TygosOperatingBlueprint {
  scalePreset: TygosScalePreset;
  kitchenMode: TygosKitchenMode;
  warehouseMode: TygosWarehouseMode;
  recipeMode: TygosRecipeMode;
  treasuryMode: TygosTreasuryMode;
  enableAuto86: boolean;
  enableDepartmentRequisitions: boolean;
  enableHotelPms: boolean;
  enableCatering: boolean;
  enableAggregators: boolean;
  enableHaccp: boolean;
  enableAssets: boolean;
  enableUsali: boolean;
  enableServiceCharge12: boolean;
  approvalLimits: {
    smallVarianceMax: number;
    mediumVarianceMax: number;
  };
  operationalOwnerName: string;
  silentPartnersNote?: string;
  setupCompletedAt?: string;
}

// Multi-Level Sub-Recipes & Production Orders
export interface TygosSubRecipe {
  id: string;
  restaurantId: string;
  nameAr: string;
  nameEn: string;
  outputItemId: string;
  outputQty: number;
  outputUnit: MeasureUnit;
  yieldPercent: number;
  mode: TygosRecipeMode;
  ingredients: TygosRecipeIngredient[];
  updatedAt: string;
}

export interface TygosProductionOrder {
  id: string;
  restaurantId: string;
  orderNumber: string;
  subRecipeId: string;
  subRecipeName: string;
  plannedQty: number;
  actualQty: number;
  unit: MeasureUnit;
  sourceWarehouseId: string;
  destWarehouseId: string;
  totalRawCost: number;
  unitCostProduced: number;
  status: 'completed';
  createdBy: string;
  createdAt: string;
}

// Automated Department Requisitions (Chef / Bar / Pastry / Hall Manager <-> Storekeeper)
export type TygosRequisitionStatus = 'draft' | 'submitted' | 'dispatched' | 'received' | 'cancelled';

export interface TygosRequisitionLine {
  inventoryItemId: string;
  itemName: string;
  unit: MeasureUnit;
  suggestedQty: number;
  requestedQty: number;
  dispatchedQty: number;
  receivedQty: number;
  status: 'pending' | 'approved' | 'not_available' | 'partial';
  note?: string;
}

export interface TygosRequisition {
  id: string;
  restaurantId: string;
  reqNumber: string;
  departmentKey: 'hot_kitchen' | 'bar' | 'pastry' | 'hall_floor' | 'prep_kitchen' | 'housekeeping';
  departmentLabelAr: string;
  departmentLabelEn: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  status: TygosRequisitionStatus;
  isAutoGenerated: boolean;
  lines: TygosRequisitionLine[];
  notes: string;
  requestedBy: string;
  createdAt: string;
  submittedAt?: string;
  dispatchedAt?: string;
  dispatchedBy?: string;
  receivedAt?: string;
  receivedBy?: string;
}

// Auto 86 — Instant Out-of-Stock + Chef/Barman Override
export interface TygosAuto86Override {
  menuItemId: string;
  remainingOrders: number;
  approvedBy: string;
  approvedAt: string;
}

export interface TygosAuto86Alert {
  menuItemId: string;
  menuItemNameAr: string;
  menuItemNameEn: string;
  blockingItemId: string;
  blockingItemNameAr: string;
  blockingItemNameEn: string;
  currentStock: number;
  reservedQty: number;
  availableAfterReserve: number;
  unit: MeasureUnit;
  status: 'blocked' | 'override_active';
  overrideRemaining?: number;
  approvedBy?: string;
}

// 3-Tier Treasury Hierarchy (Cashier Drawer -> Branch Sub-Safe -> HQ Main Safe)
export type TreasuryTierKind = 'cashier_drawer' | 'branch_subsafe' | 'hq_mainsafe';

export interface TygosTreasuryTransfer {
  id: string;
  restaurantId: string;
  fromTier: TreasuryTierKind;
  toTier: TreasuryTierKind;
  branchId?: string;
  amount: number;
  note: string;
  createdBy: string;
  createdAt: string;
}

// Governed Standard Reason Codes
export interface TygosReasonCode {
  id: string;
  code: string;
  category: 'waste' | 'variance' | 'discount' | 'void';
  labelAr: string;
  labelEn: string;
  isSystem: boolean;
}

// Immutable Audit Trail
export interface TygosAuditLog {
  id: string;
  restaurantId: string;
  actorName: string;
  actorRole: string;
  module: string;
  action: string;
  summaryAr: string;
  summaryEn: string;
  financialImpact: number;
  createdAt: string;
}

// Chapter 9: Hotel & Enterprise Expansion Suite
export interface TygosHotelRoom {
  id: string;
  restaurantId: string;
  roomNumber: string;
  floor: string;
  guestName?: string;
  status: 'vacant_clean' | 'occupied' | 'dirty' | 'maintenance';
  folioBalance: number;
  checkInDate?: string;
  charges: Array<{ id: string; desc: string; amount: number; createdAt: string }>;
}

export interface TygosCateringEvent {
  id: string;
  restaurantId: string;
  titleAr: string;
  titleEn: string;
  eventDate: string;
  paxCount: number;
  pricePerPax: number;
  estimatedCostPerPax: number;
  status: 'inquiry' | 'confirmed' | 'completed';
  notes: string;
}

export interface TygosAggregatorChannel {
  id: string;
  name: string;
  commissionPct: number;
  packagingFeePerOrder: number;
  markupPct: number;
  monthlyOrders: number;
  avgBaseOrderValue: number;
  active: boolean;
}

export interface TygosHaccpLog {
  id: string;
  restaurantId: string;
  checkType: 'fridge_temp' | 'freezer_temp' | 'expiry_fifo' | 'sanitation';
  zoneName: string;
  readingValue: string;
  passed: boolean;
  notes: string;
  recordedBy: string;
  createdAt: string;
}

export interface TygosAssetRecord {
  id: string;
  restaurantId: string;
  nameAr: string;
  nameEn: string;
  category: string;
  location: string;
  status: 'operational' | 'needs_service' | 'out_of_order';
  nextMaintenanceDate: string;
  lastRepairCost: number;
  notes: string;
}

