import { isSupabaseConfigured, supabase } from './supabaseClient';
import type {
  MeasureUnit,
  TreasuryTierKind,
  TygosAccount,
  TygosAggregatorChannel,
  TygosAssetRecord,
  TygosAuditLog,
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
  TygosStockMovement,
  TygosStockTransfer,
  TygosSubRecipe,
  TygosSupplier,
  TygosTreasury,
  TygosTreasuryTransfer,
  TygosWarehouse,
  TygosWasteLog,
} from '../types/tygos';
import type { StaffRole } from '../types/soufra';

export interface TygosCloudSnapshot {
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
  // Batch 18 Blueprint V2 optional slices
  operatingBlueprint?: TygosOperatingBlueprint;
  stockMovements?: TygosStockMovement[];
  physicalCounts?: TygosPhysicalCount[];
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

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRealTenantUuid(restId: string): boolean {
  return UUID_REGEX.test((restId || '').trim());
}

let demoSessionWriteBlocked = false;

export function setTygosDemoWriteBlocked(blocked: boolean): void {
  demoSessionWriteBlocked = blocked;
}

export function isTygosDemoWriteBlocked(): boolean {
  return demoSessionWriteBlocked;
}

function isMissingRelationError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

export async function hydrateTygosTenantFromSupabase(
  restId: string,
): Promise<Partial<TygosCloudSnapshot> | null> {
  if (!isSupabaseConfigured || !supabase || !isRealTenantUuid(restId)) return null;

  try {
    const [
      whRes,
      invRes,
      trfRes,
      wstRes,
      recRes,
      supRes,
      poRes,
      accRes,
      trsRes,
      jeRes,
      hrRes,
      payRes,
      crmRes,
    ] = await Promise.all([
      supabase.from('tygos_warehouses').select('*').eq('restaurant_id', restId),
      supabase.from('tygos_inventory_items').select('*').eq('restaurant_id', restId),
      supabase.from('tygos_stock_transfers').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(80),
      supabase.from('tygos_waste_logs').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(80),
      supabase.from('tygos_recipes').select('*').eq('restaurant_id', restId),
      supabase.from('tygos_suppliers').select('*').eq('restaurant_id', restId),
      supabase.from('tygos_purchase_orders').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(80),
      supabase.from('tygos_accounts').select('*').eq('restaurant_id', restId),
      supabase.from('tygos_treasuries').select('*').eq('restaurant_id', restId),
      supabase.from('tygos_journal_entries').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(80),
      supabase.from('tygos_hr_profiles').select('*').eq('restaurant_id', restId),
      supabase.from('tygos_payroll_runs').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(40),
      supabase.from('tygos_crm_campaigns').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(40),
    ]);

    if (
      isMissingRelationError(whRes.error) ||
      isMissingRelationError(invRes.error) ||
      isMissingRelationError(accRes.error)
    ) {
      return null;
    }

    const patch: Partial<TygosCloudSnapshot> = {};

    if (!whRes.error && whRes.data && whRes.data.length > 0) {
      patch.warehouses = whRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        nameAr: r.name_ar,
        nameEn: r.name_en || r.name_ar,
        branchId: r.branch_id || undefined,
        type: (r.warehouse_type || 'central') as TygosWarehouse['type'],
      }));
    }
    if (!invRes.error && invRes.data && invRes.data.length > 0) {
      patch.inventoryItems = invRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        sku: r.sku || '',
        nameAr: r.name_ar,
        nameEn: r.name_en || r.name_ar,
        category: r.category || 'عام',
        baseUnit: (r.base_unit || 'kg') as MeasureUnit,
        warehouseId: r.warehouse_id,
        currentStock: Number(r.current_stock ?? 0),
        minStockAlert: Number(r.min_stock_alert ?? 0),
        weightedAvgCost: Number(r.weighted_avg_cost ?? 0),
        lastPurchaseCost: Number(r.last_purchase_cost ?? 0),
        wastePercentDefault: Number(r.waste_percent_default ?? 3),
        updatedAt: r.updated_at || new Date().toISOString(),
      }));
    }
    if (!trfRes.error && trfRes.data && trfRes.data.length > 0) {
      patch.transfers = trfRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        fromWarehouseId: r.from_warehouse_id,
        toWarehouseId: r.to_warehouse_id,
        itemId: r.item_id,
        itemName: r.item_name,
        quantity: Number(r.quantity ?? 0),
        unit: (r.unit || 'kg') as MeasureUnit,
        notes: r.notes || '',
        createdAt: r.created_at,
      }));
    }
    if (!wstRes.error && wstRes.data && wstRes.data.length > 0) {
      patch.wasteLogs = wstRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        itemId: r.item_id,
        itemName: r.item_name,
        warehouseId: r.warehouse_id || '',
        quantity: Number(r.quantity ?? 0),
        unit: (r.unit || 'kg') as MeasureUnit,
        estimatedValue: Number(r.estimated_value ?? 0),
        reason: (r.reason || 'spoilage') as TygosWasteLog['reason'],
        notes: r.notes || '',
        recordedBy: r.recorded_by || '',
        createdAt: r.created_at,
      }));
    }
    if (!recRes.error && recRes.data && recRes.data.length > 0) {
      patch.recipes = recRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        menuItemId: r.menu_item_id || undefined,
        nameAr: r.name_ar,
        nameEn: r.name_en || r.name_ar,
        yieldServings: Number(r.yield_servings ?? 1),
        sellingPrice: Number(r.selling_price ?? 0),
        prepLaborPerUnit: Number(r.prep_labor_per_unit ?? 0),
        packagingPerUnit: Number(r.packaging_per_unit ?? 0),
        overheadPerUnit: Number(r.overhead_per_unit ?? 0),
        ingredients: Array.isArray(r.ingredients) ? r.ingredients : [],
        versions: Array.isArray(r.versions) ? r.versions : [],
      }));
    }
    if (!supRes.error && supRes.data && supRes.data.length > 0) {
      patch.suppliers = supRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        nameAr: r.name_ar,
        nameEn: r.name_en || r.name_ar,
        category: r.category || 'عام',
        phone: r.phone || '',
        paymentTermsDays: Number(r.payment_terms_days ?? 14),
        balancePayable: Number(r.balance_payable ?? 0),
        rating: Number(r.rating ?? 4.5),
      }));
    }
    if (!poRes.error && poRes.data && poRes.data.length > 0) {
      patch.purchaseOrders = poRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        poNumber: r.po_number,
        supplierId: r.supplier_id,
        supplierName: r.supplier_name,
        warehouseId: r.warehouse_id,
        status: (r.status || 'ordered') as TygosPurchaseOrder['status'],
        lines: Array.isArray(r.lines) ? r.lines : [],
        subtotal: Number(r.subtotal ?? 0),
        inputVat: Number(r.input_vat ?? 0),
        totalAmount: Number(r.total_amount ?? 0),
        createdAt: r.created_at,
        receivedAt: r.received_at || undefined,
      }));
    }
    if (!accRes.error && accRes.data && accRes.data.length > 0) {
      patch.accounts = accRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        code: r.code,
        nameAr: r.name_ar,
        nameEn: r.name_en || r.name_ar,
        type: (r.account_type || 'asset') as TygosAccount['type'],
        balance: Number(r.balance ?? 0),
      }));
    }
    if (!trsRes.error && trsRes.data && trsRes.data.length > 0) {
      patch.treasuries = trsRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        nameAr: r.name_ar,
        nameEn: r.name_en || r.name_ar,
        kind: (r.kind || 'cash_safe') as TygosTreasury['kind'],
        balance: Number(r.balance ?? 0),
      }));
    }
    if (!jeRes.error && jeRes.data && jeRes.data.length > 0) {
      patch.journals = jeRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        entryNumber: r.entry_number,
        sourceModule: (r.source_module || 'manual') as TygosJournalEntry['sourceModule'],
        referenceId: r.reference_id || undefined,
        descriptionAr: r.description_ar,
        descriptionEn: r.description_en || r.description_ar,
        lines: Array.isArray(r.lines) ? r.lines : [],
        totalAmount: Number(r.total_amount ?? 0),
        outputVatAmount: Number(r.output_vat_amount ?? 0),
        inputVatAmount: Number(r.input_vat_amount ?? 0),
        createdAt: r.created_at,
      }));
    }
    if (!hrRes.error && hrRes.data && hrRes.data.length > 0) {
      patch.hrProfiles = hrRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        staffId: r.staff_id || undefined,
        fullName: r.full_name,
        role: (r.role || 'station_staff') as StaffRole,
        department: (r.department || 'kitchen') as TygosHrProfile['department'],
        laborClass: (r.labor_class || 'direct') as TygosHrProfile['laborClass'],
        baseMonthlySalary: Number(r.base_monthly_salary ?? 0),
        hourlyRate: Number(r.hourly_rate ?? 0),
        scheduledHoursMonth: Number(r.scheduled_hours_month ?? 208),
        actualHoursMonth: Number(r.actual_hours_month ?? 208),
        advancesAmount: Number(r.advances_amount ?? 0),
        serviceChargeShare: Number(r.service_charge_share ?? 0),
        allowances: Number(r.allowances ?? 0),
        attendanceRate: Number(r.attendance_rate ?? 100),
        status: (r.status || 'active') as TygosHrProfile['status'],
      }));
    }
    if (!payRes.error && payRes.data && payRes.data.length > 0) {
      patch.payrollRuns = payRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        monthLabel: r.month_label,
        totalGross: Number(r.total_gross ?? 0),
        totalAdvances: Number(r.total_advances ?? 0),
        totalNetPaid: Number(r.total_net_paid ?? 0),
        directLaborTotal: Number(r.direct_labor_total ?? 0),
        indirectLaborTotal: Number(r.indirect_labor_total ?? 0),
        postedToFinance: Boolean(r.posted_to_finance),
        createdAt: r.created_at,
      }));
    }
    if (!crmRes.error && crmRes.data && crmRes.data.length > 0) {
      patch.crmCampaigns = crmRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        nameAr: r.name_ar,
        nameEn: r.name_en || r.name_ar,
        channel: (r.channel || 'whatsapp') as TygosCrmCampaign['channel'],
        targetTier: (r.target_tier || 'all') as TygosCrmCampaign['targetTier'],
        discountPercent: Number(r.discount_percent ?? 10),
        sentCount: Number(r.sent_count ?? 0),
        redeemedCount: Number(r.redeemed_count ?? 0),
        status: (r.status || 'active') as TygosCrmCampaign['status'],
        createdAt: r.created_at,
      }));
    }

    // Batch 18: Blueprint V2 enterprise tables (best-effort parallel hydrate)
    const [
      bpRes,
      mvRes,
      pcRes,
      srRes,
      poOrdRes,
      reqRes,
      ovRes,
      trTrRes,
      rcRes,
      audRes,
      rmRes,
      catRes,
      aggRes,
      haccpRes,
      astRes,
    ] = await Promise.all([
      supabase.from('tygos_operating_blueprints').select('*').eq('restaurant_id', restId).maybeSingle(),
      supabase.from('tygos_stock_movements').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(200),
      supabase.from('tygos_physical_counts').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(100),
      supabase.from('tygos_sub_recipes').select('*').eq('restaurant_id', restId),
      supabase.from('tygos_production_orders').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(100),
      supabase.from('tygos_requisitions').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(100),
      supabase.from('tygos_auto86_overrides').select('*').eq('restaurant_id', restId),
      supabase.from('tygos_treasury_transfers').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(100),
      supabase.from('tygos_reason_codes').select('*').eq('restaurant_id', restId),
      supabase.from('tygos_audit_logs').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(200),
      supabase.from('tygos_hotel_rooms').select('*').eq('restaurant_id', restId),
      supabase.from('tygos_catering_events').select('*').eq('restaurant_id', restId).order('event_date', { ascending: false }).limit(80),
      supabase.from('tygos_aggregator_channels').select('*').eq('restaurant_id', restId),
      supabase.from('tygos_haccp_logs').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(120),
      supabase.from('tygos_assets').select('*').eq('restaurant_id', restId),
    ]);

    if (!bpRes.error && bpRes.data?.blueprint_json && typeof bpRes.data.blueprint_json === 'object') {
      const json = bpRes.data.blueprint_json as Partial<TygosOperatingBlueprint>;
      if (json.scalePreset) {
        patch.operatingBlueprint = json as TygosOperatingBlueprint;
      }
    }
    if (!mvRes.error && mvRes.data && mvRes.data.length > 0) {
      patch.stockMovements = mvRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        itemId: r.item_id,
        itemName: r.item_name,
        warehouseId: r.warehouse_id,
        type: r.movement_type as TygosStockMovement['type'],
        quantityDelta: Number(r.quantity_delta ?? 0),
        unit: (r.unit || 'kg') as MeasureUnit,
        unitCost: Number(r.unit_cost ?? 0),
        totalValue: Number(r.total_value ?? 0),
        reference: r.reference || '',
        notes: r.notes || '',
        createdAt: r.created_at,
      }));
    }
    if (!pcRes.error && pcRes.data && pcRes.data.length > 0) {
      patch.physicalCounts = pcRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        itemId: r.item_id,
        itemName: r.item_name,
        systemQty: Number(r.system_qty ?? 0),
        countedQty: Number(r.counted_qty ?? 0),
        varianceQty: Number(r.variance_qty ?? 0),
        varianceValue: Number(r.variance_value ?? 0),
        unit: (r.unit || 'kg') as MeasureUnit,
        notes: r.notes || '',
        recordedBy: r.recorded_by || '',
        createdAt: r.created_at,
      }));
    }
    if (!srRes.error && srRes.data && srRes.data.length > 0) {
      patch.subRecipes = srRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        nameAr: r.name_ar,
        nameEn: r.name_en || r.name_ar,
        outputItemId: r.output_item_id,
        outputQty: Number(r.output_qty ?? 1),
        outputUnit: (r.output_unit || 'kg') as MeasureUnit,
        yieldPercent: Number(r.yield_percent ?? 100),
        mode: (r.mode || 'production_orders') as TygosSubRecipe['mode'],
        ingredients: Array.isArray(r.ingredients_json) ? r.ingredients_json : [],
        updatedAt: r.updated_at,
      }));
    }
    if (!poOrdRes.error && poOrdRes.data && poOrdRes.data.length > 0) {
      patch.productionOrders = poOrdRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        orderNumber: r.order_number,
        subRecipeId: r.sub_recipe_id,
        subRecipeName: r.sub_recipe_name,
        plannedQty: Number(r.planned_qty ?? 0),
        actualQty: Number(r.actual_qty ?? 0),
        unit: (r.unit || 'kg') as MeasureUnit,
        sourceWarehouseId: r.source_warehouse_id,
        destWarehouseId: r.dest_warehouse_id,
        totalRawCost: Number(r.total_raw_cost ?? 0),
        unitCostProduced: Number(r.unit_cost_produced ?? 0),
        status: 'completed' as const,
        createdBy: r.created_by || '',
        createdAt: r.created_at,
      }));
    }
    if (!reqRes.error && reqRes.data && reqRes.data.length > 0) {
      patch.requisitions = reqRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        reqNumber: r.req_number,
        departmentKey: r.department_key as TygosRequisition['departmentKey'],
        departmentLabelAr: r.department_label_ar,
        departmentLabelEn: r.department_label_en,
        fromWarehouseId: r.from_warehouse_id,
        toWarehouseId: r.to_warehouse_id,
        status: r.status as TygosRequisition['status'],
        isAutoGenerated: Boolean(r.is_auto_generated),
        lines: Array.isArray(r.lines_json) ? r.lines_json : [],
        notes: r.notes || '',
        requestedBy: r.requested_by || '',
        submittedAt: r.submitted_at || undefined,
        dispatchedAt: r.dispatched_at || undefined,
        dispatchedBy: r.dispatched_by || undefined,
        receivedAt: r.received_at || undefined,
        receivedBy: r.received_by || undefined,
        createdAt: r.created_at,
      }));
    }
    if (!ovRes.error && ovRes.data && ovRes.data.length > 0) {
      const ovMap: Record<string, TygosAuto86Override> = {};
      for (const r of ovRes.data) {
        ovMap[r.menu_item_id] = {
          menuItemId: r.menu_item_id,
          remainingOrders: Number(r.remaining_orders ?? 0),
          approvedBy: r.approved_by || '',
          approvedAt: r.approved_at,
        };
      }
      patch.auto86Overrides = ovMap;
    }
    if (!trTrRes.error && trTrRes.data && trTrRes.data.length > 0) {
      patch.treasuryTransfers = trTrRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        fromTier: r.from_tier as TreasuryTierKind,
        toTier: r.to_tier as TreasuryTierKind,
        branchId: r.branch_id || undefined,
        amount: Number(r.amount ?? 0),
        note: r.note || '',
        createdBy: r.created_by || '',
        createdAt: r.created_at,
      }));
    }
    if (!rcRes.error && rcRes.data && rcRes.data.length > 0) {
      patch.reasonCodes = rcRes.data.map((r) => ({
        id: r.id,
        code: r.code,
        category: r.category as TygosReasonCode['category'],
        labelAr: r.label_ar,
        labelEn: r.label_en,
        isSystem: Boolean(r.is_system),
      }));
    }
    if (!audRes.error && audRes.data && audRes.data.length > 0) {
      patch.auditLogs = audRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        actorName: r.actor_name,
        actorRole: r.actor_role,
        module: r.module,
        action: r.action,
        summaryAr: r.summary_ar,
        summaryEn: r.summary_en,
        financialImpact: Number(r.financial_impact ?? 0),
        createdAt: r.created_at,
      }));
    }
    if (!rmRes.error && rmRes.data && rmRes.data.length > 0) {
      patch.hotelRooms = rmRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        roomNumber: r.room_number,
        floor: r.floor || '1',
        guestName: r.guest_name || undefined,
        status: (r.status || 'vacant_clean') as TygosHotelRoom['status'],
        folioBalance: Number(r.folio_balance ?? 0),
        checkInDate: r.check_in_date || undefined,
        charges: Array.isArray(r.charges_json) ? r.charges_json : [],
      }));
    }
    if (!catRes.error && catRes.data && catRes.data.length > 0) {
      patch.cateringEvents = catRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        titleAr: r.title_ar,
        titleEn: r.title_en,
        eventDate: r.event_date,
        paxCount: Number(r.pax_count ?? 1),
        pricePerPax: Number(r.price_per_pax ?? 0),
        estimatedCostPerPax: Number(r.estimated_cost_per_pax ?? 0),
        status: (r.status || 'confirmed') as TygosCateringEvent['status'],
        notes: r.notes || '',
      }));
    }
    if (!aggRes.error && aggRes.data && aggRes.data.length > 0) {
      patch.aggregatorChannels = aggRes.data.map((r) => ({
        id: r.id,
        name: r.name,
        commissionPct: Number(r.commission_pct ?? 0),
        packagingFeePerOrder: Number(r.packaging_fee_per_order ?? 0),
        markupPct: Number(r.markup_pct ?? 0),
        monthlyOrders: Number(r.monthly_orders ?? 0),
        avgBaseOrderValue: Number(r.avg_base_order_value ?? 0),
        active: Boolean(r.active),
      }));
    }
    if (!haccpRes.error && haccpRes.data && haccpRes.data.length > 0) {
      patch.haccpLogs = haccpRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        checkType: r.check_type as TygosHaccpLog['checkType'],
        zoneName: r.zone_name,
        readingValue: r.reading_value,
        passed: Boolean(r.passed),
        notes: r.notes || '',
        recordedBy: r.recorded_by || '',
        createdAt: r.created_at,
      }));
    }
    if (!astRes.error && astRes.data && astRes.data.length > 0) {
      patch.assets = astRes.data.map((r) => ({
        id: r.id,
        restaurantId: r.restaurant_id,
        nameAr: r.name_ar,
        nameEn: r.name_en,
        category: r.category,
        location: r.location,
        status: (r.status || 'operational') as TygosAssetRecord['status'],
        nextMaintenanceDate: r.next_maintenance_date || '',
        lastRepairCost: Number(r.last_repair_cost ?? 0),
        notes: r.notes || '',
      }));
    }

    return Object.keys(patch).length > 0 ? patch : null;
  } catch {
    return null;
  }
}

export async function syncTygosTenantSnapshotToSupabase(
  restId: string,
  snap: TygosCloudSnapshot,
): Promise<void> {
  if (demoSessionWriteBlocked || !isSupabaseConfigured || !supabase || !isRealTenantUuid(restId)) return;

  try {
    const ops: Array<PromiseLike<unknown>> = [];

    if (snap.warehouses.length > 0) {
      ops.push(
        supabase.from('tygos_warehouses').upsert(
          snap.warehouses.map((w) => ({
            id: w.id,
            restaurant_id: restId,
            name_ar: w.nameAr,
            name_en: w.nameEn,
            branch_id: w.branchId || '',
            warehouse_type: w.type,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.inventoryItems.length > 0) {
      ops.push(
        supabase.from('tygos_inventory_items').upsert(
          snap.inventoryItems.map((i) => ({
            id: i.id,
            restaurant_id: restId,
            sku: i.sku,
            name_ar: i.nameAr,
            name_en: i.nameEn,
            category: i.category,
            base_unit: i.baseUnit,
            warehouse_id: i.warehouseId,
            current_stock: i.currentStock,
            min_stock_alert: i.minStockAlert,
            weighted_avg_cost: i.weightedAvgCost,
            last_purchase_cost: i.lastPurchaseCost,
            waste_percent_default: i.wastePercentDefault,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.transfers.length > 0) {
      ops.push(
        supabase.from('tygos_stock_transfers').upsert(
          snap.transfers.slice(0, 60).map((t) => ({
            id: t.id,
            restaurant_id: restId,
            from_warehouse_id: t.fromWarehouseId,
            to_warehouse_id: t.toWarehouseId,
            item_id: t.itemId,
            item_name: t.itemName,
            quantity: t.quantity,
            unit: t.unit,
            notes: t.notes,
            created_at: t.createdAt,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.wasteLogs.length > 0) {
      ops.push(
        supabase.from('tygos_waste_logs').upsert(
          snap.wasteLogs.slice(0, 60).map((w) => ({
            id: w.id,
            restaurant_id: restId,
            item_id: w.itemId,
            item_name: w.itemName,
            warehouse_id: w.warehouseId,
            quantity: w.quantity,
            unit: w.unit,
            estimated_value: w.estimatedValue,
            reason: w.reason,
            notes: w.notes,
            recorded_by: w.recordedBy,
            created_at: w.createdAt,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.recipes.length > 0) {
      ops.push(
        supabase.from('tygos_recipes').upsert(
          snap.recipes.map((r) => ({
            id: r.id,
            restaurant_id: restId,
            menu_item_id: r.menuItemId || '',
            name_ar: r.nameAr,
            name_en: r.nameEn,
            yield_servings: r.yieldServings,
            selling_price: r.sellingPrice,
            prep_labor_per_unit: r.prepLaborPerUnit,
            packaging_per_unit: r.packagingPerUnit,
            overhead_per_unit: r.overheadPerUnit,
            ingredients: r.ingredients,
            versions: r.versions,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.suppliers.length > 0) {
      ops.push(
        supabase.from('tygos_suppliers').upsert(
          snap.suppliers.map((s) => ({
            id: s.id,
            restaurant_id: restId,
            name_ar: s.nameAr,
            name_en: s.nameEn,
            category: s.category,
            phone: s.phone,
            payment_terms_days: s.paymentTermsDays,
            balance_payable: s.balancePayable,
            rating: s.rating,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.purchaseOrders.length > 0) {
      ops.push(
        supabase.from('tygos_purchase_orders').upsert(
          snap.purchaseOrders.slice(0, 60).map((p) => ({
            id: p.id,
            restaurant_id: restId,
            po_number: p.poNumber,
            supplier_id: p.supplierId,
            supplier_name: p.supplierName,
            warehouse_id: p.warehouseId,
            status: p.status,
            lines: p.lines,
            subtotal: p.subtotal,
            input_vat: p.inputVat,
            total_amount: p.totalAmount,
            received_at: p.receivedAt || null,
            created_at: p.createdAt,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.accounts.length > 0) {
      ops.push(
        supabase.from('tygos_accounts').upsert(
          snap.accounts.map((a) => ({
            id: a.id,
            restaurant_id: restId,
            code: a.code,
            name_ar: a.nameAr,
            name_en: a.nameEn,
            account_type: a.type,
            balance: a.balance,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.treasuries.length > 0) {
      ops.push(
        supabase.from('tygos_treasuries').upsert(
          snap.treasuries.map((t) => ({
            id: t.id,
            restaurant_id: restId,
            name_ar: t.nameAr,
            name_en: t.nameEn,
            kind: t.kind,
            balance: t.balance,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.journals.length > 0) {
      ops.push(
        supabase.from('tygos_journal_entries').upsert(
          snap.journals.slice(0, 60).map((j) => ({
            id: j.id,
            restaurant_id: restId,
            entry_number: j.entryNumber,
            source_module: j.sourceModule,
            reference_id: j.referenceId || '',
            description_ar: j.descriptionAr,
            description_en: j.descriptionEn,
            lines: j.lines,
            total_amount: j.totalAmount,
            output_vat_amount: j.outputVatAmount || 0,
            input_vat_amount: j.inputVatAmount || 0,
            created_at: j.createdAt,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.hrProfiles.length > 0) {
      ops.push(
        supabase.from('tygos_hr_profiles').upsert(
          snap.hrProfiles.map((h) => ({
            id: h.id,
            restaurant_id: restId,
            staff_id: h.staffId || '',
            full_name: h.fullName,
            role: h.role,
            department: h.department,
            labor_class: h.laborClass,
            base_monthly_salary: h.baseMonthlySalary,
            hourly_rate: h.hourlyRate,
            scheduled_hours_month: h.scheduledHoursMonth,
            actual_hours_month: h.actualHoursMonth,
            advances_amount: h.advancesAmount,
            service_charge_share: h.serviceChargeShare,
            allowances: h.allowances,
            attendance_rate: h.attendanceRate,
            status: h.status,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.payrollRuns.length > 0) {
      ops.push(
        supabase.from('tygos_payroll_runs').upsert(
          snap.payrollRuns.slice(0, 40).map((r) => ({
            id: r.id,
            restaurant_id: restId,
            month_label: r.monthLabel,
            total_gross: r.totalGross,
            total_advances: r.totalAdvances,
            total_net_paid: r.totalNetPaid,
            direct_labor_total: r.directLaborTotal,
            indirect_labor_total: r.indirectLaborTotal,
            posted_to_finance: r.postedToFinance,
            created_at: r.createdAt,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.crmCampaigns.length > 0) {
      ops.push(
        supabase.from('tygos_crm_campaigns').upsert(
          snap.crmCampaigns.slice(0, 40).map((c) => ({
            id: c.id,
            restaurant_id: restId,
            name_ar: c.nameAr,
            name_en: c.nameEn,
            channel: c.channel,
            target_tier: c.targetTier,
            discount_percent: c.discountPercent,
            sent_count: c.sentCount,
            redeemed_count: c.redeemedCount,
            status: c.status,
            created_at: c.createdAt,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    // Batch 18: Master Blueprint V2 upserts
    if (snap.operatingBlueprint) {
      const bp = snap.operatingBlueprint;
      ops.push(
        supabase.from('tygos_operating_blueprints').upsert(
          {
            restaurant_id: restId,
            scale_preset: bp.scalePreset,
            kitchen_mode: bp.kitchenMode,
            warehouse_mode: bp.warehouseMode,
            recipe_mode: bp.recipeMode,
            treasury_mode: bp.treasuryMode,
            blueprint_json: bp,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'restaurant_id' },
        ),
      );
    }

    if (snap.stockMovements && snap.stockMovements.length > 0) {
      ops.push(
        supabase.from('tygos_stock_movements').upsert(
          snap.stockMovements.slice(0, 120).map((m) => ({
            id: m.id,
            restaurant_id: restId,
            item_id: m.itemId,
            item_name: m.itemName,
            warehouse_id: m.warehouseId,
            movement_type: m.type,
            quantity_delta: m.quantityDelta,
            unit: m.unit,
            unit_cost: m.unitCost,
            total_value: m.totalValue,
            reference: m.reference,
            notes: m.notes,
            created_at: m.createdAt,
          })),
          { onConflict: 'id', ignoreDuplicates: true },
        ),
      );
    }

    if (snap.physicalCounts && snap.physicalCounts.length > 0) {
      ops.push(
        supabase.from('tygos_physical_counts').upsert(
          snap.physicalCounts.slice(0, 80).map((pc) => ({
            id: pc.id,
            restaurant_id: restId,
            item_id: pc.itemId,
            item_name: pc.itemName,
            system_qty: pc.systemQty,
            counted_qty: pc.countedQty,
            variance_qty: pc.varianceQty,
            variance_value: pc.varianceValue,
            unit: pc.unit,
            notes: pc.notes,
            recorded_by: pc.recordedBy,
            created_at: pc.createdAt,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.subRecipes && snap.subRecipes.length > 0) {
      ops.push(
        supabase.from('tygos_sub_recipes').upsert(
          snap.subRecipes.map((sr) => ({
            id: sr.id,
            restaurant_id: restId,
            name_ar: sr.nameAr,
            name_en: sr.nameEn,
            output_item_id: sr.outputItemId,
            output_qty: sr.outputQty,
            output_unit: sr.outputUnit,
            yield_percent: sr.yieldPercent,
            mode: sr.mode,
            ingredients_json: sr.ingredients,
            updated_at: sr.updatedAt,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.productionOrders && snap.productionOrders.length > 0) {
      ops.push(
        supabase.from('tygos_production_orders').upsert(
          snap.productionOrders.slice(0, 80).map((po) => ({
            id: po.id,
            restaurant_id: restId,
            order_number: po.orderNumber,
            sub_recipe_id: po.subRecipeId,
            sub_recipe_name: po.subRecipeName,
            planned_qty: po.plannedQty,
            actual_qty: po.actualQty,
            unit: po.unit,
            source_warehouse_id: po.sourceWarehouseId,
            dest_warehouse_id: po.destWarehouseId,
            total_raw_cost: po.totalRawCost,
            unit_cost_produced: po.unitCostProduced,
            status: po.status,
            created_by: po.createdBy,
            created_at: po.createdAt,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.requisitions && snap.requisitions.length > 0) {
      ops.push(
        supabase.from('tygos_requisitions').upsert(
          snap.requisitions.slice(0, 80).map((rq) => ({
            id: rq.id,
            restaurant_id: restId,
            req_number: rq.reqNumber,
            department_key: rq.departmentKey,
            department_label_ar: rq.departmentLabelAr,
            department_label_en: rq.departmentLabelEn,
            from_warehouse_id: rq.fromWarehouseId,
            to_warehouse_id: rq.toWarehouseId,
            status: rq.status,
            is_auto_generated: rq.isAutoGenerated,
            lines_json: rq.lines,
            notes: rq.notes,
            requested_by: rq.requestedBy,
            submitted_at: rq.submittedAt || null,
            dispatched_at: rq.dispatchedAt || null,
            dispatched_by: rq.dispatchedBy || null,
            received_at: rq.receivedAt || null,
            received_by: rq.receivedBy || null,
            created_at: rq.createdAt,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.auto86Overrides) {
      const rows = Object.values(snap.auto86Overrides).map((ov) => ({
        restaurant_id: restId,
        menu_item_id: ov.menuItemId,
        remaining_orders: ov.remainingOrders,
        approved_by: ov.approvedBy,
        approved_at: ov.approvedAt,
      }));
      if (rows.length > 0) {
        ops.push(
          supabase
            .from('tygos_auto86_overrides')
            .upsert(rows, { onConflict: 'restaurant_id,menu_item_id' }),
        );
      }
    }

    if (snap.treasuryTransfers && snap.treasuryTransfers.length > 0) {
      ops.push(
        supabase.from('tygos_treasury_transfers').upsert(
          snap.treasuryTransfers.slice(0, 80).map((tr) => ({
            id: tr.id,
            restaurant_id: restId,
            from_tier: tr.fromTier,
            to_tier: tr.toTier,
            branch_id: tr.branchId || null,
            amount: tr.amount,
            note: tr.note,
            created_by: tr.createdBy,
            created_at: tr.createdAt,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.reasonCodes && snap.reasonCodes.length > 0) {
      ops.push(
        supabase.from('tygos_reason_codes').upsert(
          snap.reasonCodes.map((rc) => ({
            id: `${restId}_${rc.id}`,
            restaurant_id: restId,
            code: rc.code,
            category: rc.category,
            label_ar: rc.labelAr,
            label_en: rc.labelEn,
            is_system: rc.isSystem,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.auditLogs && snap.auditLogs.length > 0) {
      ops.push(
        supabase.from('tygos_audit_logs').upsert(
          snap.auditLogs.slice(0, 120).map((al) => ({
            id: al.id,
            restaurant_id: restId,
            actor_name: al.actorName,
            actor_role: al.actorRole,
            module: al.module,
            action: al.action,
            summary_ar: al.summaryAr,
            summary_en: al.summaryEn,
            financial_impact: al.financialImpact,
            created_at: al.createdAt,
          })),
          { onConflict: 'id', ignoreDuplicates: true },
        ),
      );
    }

    if (snap.hotelRooms && snap.hotelRooms.length > 0) {
      ops.push(
        supabase.from('tygos_hotel_rooms').upsert(
          snap.hotelRooms.map((rm) => ({
            id: rm.id,
            restaurant_id: restId,
            room_number: rm.roomNumber,
            floor: rm.floor,
            guest_name: rm.guestName || null,
            status: rm.status,
            folio_balance: rm.folioBalance,
            check_in_date: rm.checkInDate || null,
            charges_json: rm.charges,
            updated_at: new Date().toISOString(),
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.cateringEvents && snap.cateringEvents.length > 0) {
      ops.push(
        supabase.from('tygos_catering_events').upsert(
          snap.cateringEvents.slice(0, 80).map((ev) => ({
            id: ev.id,
            restaurant_id: restId,
            title_ar: ev.titleAr,
            title_en: ev.titleEn,
            event_date: ev.eventDate,
            pax_count: ev.paxCount,
            price_per_pax: ev.pricePerPax,
            estimated_cost_per_pax: ev.estimatedCostPerPax,
            status: ev.status,
            notes: ev.notes,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.aggregatorChannels && snap.aggregatorChannels.length > 0) {
      ops.push(
        supabase.from('tygos_aggregator_channels').upsert(
          snap.aggregatorChannels.map((ch) => ({
            id: ch.id,
            restaurant_id: restId,
            name: ch.name,
            commission_pct: ch.commissionPct,
            packaging_fee_per_order: ch.packagingFeePerOrder,
            markup_pct: ch.markupPct,
            monthly_orders: ch.monthlyOrders,
            avg_base_order_value: ch.avgBaseOrderValue,
            active: ch.active,
          })),
          { onConflict: 'restaurant_id,id' },
        ),
      );
    }

    if (snap.haccpLogs && snap.haccpLogs.length > 0) {
      ops.push(
        supabase.from('tygos_haccp_logs').upsert(
          snap.haccpLogs.slice(0, 120).map((lg) => ({
            id: lg.id,
            restaurant_id: restId,
            check_type: lg.checkType,
            zone_name: lg.zoneName,
            reading_value: lg.readingValue,
            passed: lg.passed,
            notes: lg.notes,
            recorded_by: lg.recordedBy,
            created_at: lg.createdAt,
          })),
          { onConflict: 'id' },
        ),
      );
    }

    if (snap.assets && snap.assets.length > 0) {
      ops.push(
        supabase.from('tygos_assets').upsert(
          snap.assets.map((a) => ({
            id: a.id,
            restaurant_id: restId,
            name_ar: a.nameAr,
            name_en: a.nameEn,
            category: a.category,
            location: a.location,
            status: a.status,
            next_maintenance_date: a.nextMaintenanceDate || null,
            last_repair_cost: a.lastRepairCost,
            notes: a.notes,
            updated_at: new Date().toISOString(),
          })),
          { onConflict: 'id' },
        ),
      );
    }

    const results = await Promise.allSettled(ops);
    for (const r of results) {
      if (r.status === 'rejected') {
        console.warn('[TYGOS Sync] Snapshot upsert rejected:', r.reason);
      } else if (r.value && typeof r.value === 'object' && 'error' in r.value) {
        const err = (r.value as { error?: { code?: string; message?: string } | null }).error;
        if (err && !isMissingRelationError(err)) {
          console.warn('[TYGOS Sync] Table upsert warning:', err.code, err.message);
        }
      }
    }
  } catch (err) {
    console.warn('[TYGOS Sync] Snapshot sync failed:', err);
  }
}
