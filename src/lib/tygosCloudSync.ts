import { isSupabaseConfigured, supabase } from './supabaseClient';
import type {
  MeasureUnit,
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
}

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRealTenantUuid(restId: string): boolean {
  return UUID_REGEX.test((restId || '').trim());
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

    return Object.keys(patch).length > 0 ? patch : null;
  } catch {
    return null;
  }
}

export async function syncTygosTenantSnapshotToSupabase(
  restId: string,
  snap: TygosCloudSnapshot,
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !isRealTenantUuid(restId)) return;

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
