import { isUuid, supabase } from './supabaseClient';
import type { CustomerProfile, MenuItem, Order, OrderType, Restaurant } from '../types/soufra';

export type MenuTelemetryEventType =
  | 'qr_scan'
  | 'menu_view'
  | 'category_click'
  | 'item_click'
  | 'add_to_cart'
  | 'order_placed';

export type MenuEntrySource = 'qr' | 'direct';

export const AGE_GROUP_OPTIONS = ['<25', '25-34', '35-44', '45+'] as const;
export type AgeGroupOption = (typeof AGE_GROUP_OPTIONS)[number];

interface LocalTelemetryRecord {
  id: string;
  restaurantId: string;
  branchId?: string;
  visitorId: string;
  eventType: MenuTelemetryEventType;
  source: MenuEntrySource;
  categoryId?: string;
  categoryName?: string;
  menuItemId?: string;
  itemName?: string;
  orderType?: OrderType | '';
  gender?: 'male' | 'female' | '';
  ageGroup?: string;
  createdAt: string;
}

export interface RestaurantCustomerAnalytics {
  days: number;
  dailyVisitors: number;
  menuViews: number;
  totalClicks: number;
  qrScans: number;
  directLinks: number;
  orderChannels: {
    dine_in: number;
    pickup: number;
    delivery: number;
  };
  genderCounts: {
    male: number;
    female: number;
    unknown: number;
  };
  ageGroups: {
    '<25': number;
    '25-34': number;
    '35-44': number;
    '45+': number;
    unknown: number;
  };
  dailySeries: Array<{
    date: string;
    visitors: number;
    views: number;
    clicks: number;
    orders: number;
  }>;
  topCategories: Array<{
    categoryId: string;
    name: string;
    clicks: number;
  }>;
  topClickedDishes: Array<{
    menuItemId: string;
    name: string;
    clicks: number;
    addToCarts: number;
  }>;
  topOrderedDishes: Array<{
    menuItemId: string;
    name: string;
    quantity: number;
    revenue: number;
    orderCount: number;
  }>;
  totalOrders: number;
  totalRevenue: number;
  uniqueCustomers: number;
}

export interface SuperAdminEstablishmentRow {
  restaurantId: string;
  nameAr: string;
  nameEn: string;
  slug: string;
  facilityCode: string;
  isOpen: boolean;
  isSuspended: boolean;
  menuViews: number;
  totalClicks: number;
  qrScans: number;
  directLinks: number;
  ordersCount: number;
  revenue: number;
  customersCount: number;
  topDishName: string;
  lastOrderAt?: string;
  diagnostics: string[];
}

const LOCAL_TELEMETRY_PREFIX = 'soufra_menu_telemetry_v1_';
const MAX_LOCAL_EVENTS = 400;

export function detectMenuEntrySource(): MenuEntrySource {
  if (typeof window === 'undefined') return 'direct';
  try {
    const params = new URLSearchParams(window.location.search);
    if (
      params.has('table') ||
      params.has('hall') ||
      params.get('src')?.toLowerCase() === 'qr' ||
      params.get('qr') === '1'
    ) {
      return 'qr';
    }
  } catch {
    // ignore URL parse error
  }
  return 'direct';
}

export function getOrCreateDailyVisitorId(): string {
  const dayKey = new Date().toISOString().slice(0, 10);
  const storageKey = `tygos_vid_${dayKey}`;
  if (typeof window === 'undefined') return `v_${dayKey}_srv`;
  try {
    const existing = localStorage.getItem(storageKey);
    if (existing) return existing;
    const created = `v_${dayKey}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(storageKey, created);
    return created;
  } catch {
    return `v_${dayKey}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

export function readLocalTelemetry(restaurantId: string): LocalTelemetryRecord[] {
  if (typeof window === 'undefined' || !restaurantId) return [];
  try {
    const raw = localStorage.getItem(`${LOCAL_TELEMETRY_PREFIX}${restaurantId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function appendLocalTelemetry(record: LocalTelemetryRecord) {
  if (typeof window === 'undefined' || !record.restaurantId) return;
  try {
    const existing = readLocalTelemetry(record.restaurantId);
    const next = [record, ...existing].slice(0, MAX_LOCAL_EVENTS);
    localStorage.setItem(`${LOCAL_TELEMETRY_PREFIX}${record.restaurantId}`, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}

export function trackMenuEvent(input: {
  restaurantId: string;
  branchId?: string;
  eventType: MenuTelemetryEventType;
  source?: MenuEntrySource;
  categoryId?: string;
  categoryName?: string;
  menuItemId?: string;
  itemName?: string;
  orderType?: OrderType | '';
  gender?: 'male' | 'female' | '';
  ageGroup?: string;
}): void {
  if (!input.restaurantId || input.restaurantId === 'empty_placeholder') return;
  const source = input.source || detectMenuEntrySource();
  const visitorId = getOrCreateDailyVisitorId();
  const record: LocalTelemetryRecord = {
    id: `tel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    restaurantId: input.restaurantId,
    branchId: input.branchId || '',
    visitorId,
    eventType: input.eventType,
    source,
    categoryId: input.categoryId || '',
    categoryName: input.categoryName || '',
    menuItemId: input.menuItemId || '',
    itemName: input.itemName || '',
    orderType: input.orderType || '',
    gender: input.gender || '',
    ageGroup: input.ageGroup || '',
    createdAt: new Date().toISOString(),
  };

  appendLocalTelemetry(record);

  if (supabase && isUuid(input.restaurantId)) {
    void Promise.resolve(
      supabase.rpc('track_menu_telemetry_event', {
        p_rest_id: input.restaurantId,
        p_branch_id: input.branchId || '',
        p_visitor_id: visitorId,
        p_event_type: input.eventType,
        p_source: source,
        p_category_id: input.categoryId || '',
        p_category_name: input.categoryName || '',
        p_menu_item_id: input.menuItemId || '',
        p_item_name: input.itemName || '',
        p_order_type: input.orderType || '',
        p_gender: input.gender || '',
        p_age_group: input.ageGroup || '',
      }),
    ).catch(() => {});
  }
}

export function normalizeAgeGroupBucket(raw?: string): '<25' | '25-34' | '35-44' | '45+' | 'unknown' {
  const clean = (raw || '').trim();
  if (clean === '<25' || clean === '25-34' || clean === '35-44' || clean === '45+') return clean;
  return 'unknown';
}

export function deriveAgeGroupFromBirthDate(birthDate?: string): '<25' | '25-34' | '35-44' | '45+' | 'unknown' {
  if (!birthDate) return 'unknown';
  const yr = Number(birthDate.slice(0, 4));
  if (!yr || Number.isNaN(yr)) return 'unknown';
  const age = new Date().getFullYear() - yr;
  if (age < 10 || age > 105) return 'unknown';
  if (age < 25) return '<25';
  if (age <= 34) return '25-34';
  if (age <= 44) return '35-44';
  return '45+';
}

export function computeLocalRestaurantAnalytics(
  restaurantId: string,
  days: number,
  orders: Order[],
  customers: CustomerProfile[],
): RestaurantCustomerAnalytics {
  const cutoffMs = Date.now() - days * 86400 * 1000;
  const localEvents = readLocalTelemetry(restaurantId).filter(
    (e) => new Date(e.createdAt).getTime() >= cutoffMs,
  );
  const restOrders = orders.filter(
    (o) =>
      o.restaurantId === restaurantId &&
      o.status !== 'cancelled' &&
      new Date(o.createdAt).getTime() >= cutoffMs,
  );
  const restCustomers = customers.filter((c) => c.restaurantId === restaurantId);

  const visitorSet = new Set<string>();
  const dayMap = new Map<
    string,
    { visitors: Set<string>; views: number; clicks: number; orders: number }
  >();

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 86400 * 1000).toISOString().slice(0, 10);
    dayMap.set(d, { visitors: new Set(), views: 0, clicks: 0, orders: 0 });
  }

  let menuViews = 0;
  let totalClicks = 0;
  let qrScans = 0;
  let directLinks = 0;

  const catCounts = new Map<string, { categoryId: string; name: string; clicks: number }>();
  const itemClickCounts = new Map<
    string,
    { menuItemId: string; name: string; clicks: number; addToCarts: number }
  >();

  for (const ev of localEvents) {
    const dayKey = ev.createdAt.slice(0, 10);
    const dayEntry = dayMap.get(dayKey) || {
      visitors: new Set<string>(),
      views: 0,
      clicks: 0,
      orders: 0,
    };
    visitorSet.add(ev.visitorId);
    dayEntry.visitors.add(ev.visitorId);

    if (ev.eventType === 'qr_scan') {
      qrScans += 1;
    } else if (ev.eventType === 'menu_view') {
      menuViews += 1;
      dayEntry.views += 1;
      if (ev.source === 'direct') directLinks += 1;
      else qrScans += 1;
    } else if (
      ev.eventType === 'category_click' ||
      ev.eventType === 'item_click' ||
      ev.eventType === 'add_to_cart'
    ) {
      totalClicks += 1;
      dayEntry.clicks += 1;
      if (ev.eventType === 'category_click' && (ev.categoryName || ev.categoryId)) {
        const key = ev.categoryId || ev.categoryName || '';
        const prev = catCounts.get(key) || {
          categoryId: ev.categoryId || key,
          name: ev.categoryName || key,
          clicks: 0,
        };
        prev.clicks += 1;
        catCounts.set(key, prev);
      }
      if ((ev.eventType === 'item_click' || ev.eventType === 'add_to_cart') && (ev.itemName || ev.menuItemId)) {
        const key = ev.menuItemId || ev.itemName || '';
        const prev = itemClickCounts.get(key) || {
          menuItemId: ev.menuItemId || key,
          name: ev.itemName || key,
          clicks: 0,
          addToCarts: 0,
        };
        if (ev.eventType === 'item_click') prev.clicks += 1;
        else prev.addToCarts += 1;
        itemClickCounts.set(key, prev);
      }
    }
    dayMap.set(dayKey, dayEntry);
  }

  const orderChannels = { dine_in: 0, pickup: 0, delivery: 0 };
  const orderedDishMap = new Map<
    string,
    { menuItemId: string; name: string; quantity: number; revenue: number; orderIds: Set<string> }
  >();
  let totalRevenue = 0;

  for (const o of restOrders) {
    totalRevenue += Number(o.total || 0);
    if (o.orderType === 'delivery') orderChannels.delivery += 1;
    else if (o.orderType === 'pickup') orderChannels.pickup += 1;
    else orderChannels.dine_in += 1;

    const dayKey = (o.createdAt || '').slice(0, 10);
    const dayEntry = dayMap.get(dayKey);
    if (dayEntry) dayEntry.orders += 1;

    for (const item of o.items || []) {
      const key = item.menuItemId || item.nameAr || item.nameEn;
      if (!key) continue;
      const prev = orderedDishMap.get(key) || {
        menuItemId: item.menuItemId || key,
        name: item.nameAr || item.nameEn || key,
        quantity: 0,
        revenue: 0,
        orderIds: new Set<string>(),
      };
      prev.quantity += Number(item.quantity || 1);
      prev.revenue += Number(item.lineTotal || 0);
      prev.orderIds.add(o.id);
      orderedDishMap.set(key, prev);
    }
  }

  const genderCounts = { male: 0, female: 0, unknown: 0 };
  const ageGroups = { '<25': 0, '25-34': 0, '35-44': 0, '45+': 0, unknown: 0 };

  for (const c of restCustomers) {
    if (c.gender === 'male') genderCounts.male += 1;
    else if (c.gender === 'female') genderCounts.female += 1;
    else genderCounts.unknown += 1;

    const ageBucket =
      c.ageGroup ? normalizeAgeGroupBucket(c.ageGroup) : deriveAgeGroupFromBirthDate(c.birthDate);
    ageGroups[ageBucket] += 1;
  }

  const todayKey = new Date().toISOString().slice(0, 10);
  const dailyVisitorsToday = dayMap.get(todayKey)?.visitors.size || visitorSet.size;

  const dailySeries = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, info]) => ({
      date: date.slice(5),
      visitors: info.visitors.size,
      views: info.views,
      clicks: info.clicks,
      orders: info.orders,
    }));

  return {
    days,
    dailyVisitors: dailyVisitorsToday,
    menuViews,
    totalClicks,
    qrScans,
    directLinks,
    orderChannels,
    genderCounts,
    ageGroups,
    dailySeries,
    topCategories: Array.from(catCounts.values())
      .sort((a, b) => b.clicks - a.clicks)
      .slice(0, 8),
    topClickedDishes: Array.from(itemClickCounts.values())
      .sort((a, b) => b.clicks + b.addToCarts - (a.clicks + a.addToCarts))
      .slice(0, 10),
    topOrderedDishes: Array.from(orderedDishMap.values())
      .map((d) => ({
        menuItemId: d.menuItemId,
        name: d.name,
        quantity: d.quantity,
        revenue: Number(d.revenue.toFixed(2)),
        orderCount: d.orderIds.size,
      }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10),
    totalOrders: restOrders.length,
    totalRevenue: Number(totalRevenue.toFixed(2)),
    uniqueCustomers: restCustomers.length,
  };
}

export async function fetchRestaurantCustomerAnalytics(
  restaurantId: string,
  days: number,
  orders: Order[],
  customers: CustomerProfile[],
): Promise<RestaurantCustomerAnalytics> {
  const localFallback = computeLocalRestaurantAnalytics(restaurantId, days, orders, customers);
  if (!supabase || !isUuid(restaurantId)) return localFallback;

  try {
    const { data, error } = await supabase.rpc('get_restaurant_customer_analytics', {
      p_rest_id: restaurantId,
      p_days: days,
    });
    if (error || !data || typeof data !== 'object') return localFallback;
    const d = data as Record<string, any>;

    const remoteChannels = d.order_channels || {};
    const remoteGender = d.gender_counts || {};
    const remoteAge = d.age_groups || {};

    return {
      days,
      dailyVisitors: Math.max(Number(d.daily_visitors || 0), localFallback.dailyVisitors),
      menuViews: Math.max(Number(d.menu_views || 0), localFallback.menuViews),
      totalClicks: Math.max(Number(d.total_clicks || 0), localFallback.totalClicks),
      qrScans: Math.max(Number(d.qr_scans || 0), localFallback.qrScans),
      directLinks: Math.max(Number(d.direct_links || 0), localFallback.directLinks),
      orderChannels: {
        dine_in: Math.max(Number(remoteChannels.dine_in || 0), localFallback.orderChannels.dine_in),
        pickup: Math.max(Number(remoteChannels.pickup || 0), localFallback.orderChannels.pickup),
        delivery: Math.max(Number(remoteChannels.delivery || 0), localFallback.orderChannels.delivery),
      },
      genderCounts: {
        male: Math.max(Number(remoteGender.male || 0), localFallback.genderCounts.male),
        female: Math.max(Number(remoteGender.female || 0), localFallback.genderCounts.female),
        unknown: Math.max(Number(remoteGender.unknown || 0), localFallback.genderCounts.unknown),
      },
      ageGroups: {
        '<25': Math.max(Number(remoteAge['<25'] || 0), localFallback.ageGroups['<25']),
        '25-34': Math.max(Number(remoteAge['25-34'] || 0), localFallback.ageGroups['25-34']),
        '35-44': Math.max(Number(remoteAge['35-44'] || 0), localFallback.ageGroups['35-44']),
        '45+': Math.max(Number(remoteAge['45+'] || 0), localFallback.ageGroups['45+']),
        unknown: Math.max(Number(remoteAge.unknown || 0), localFallback.ageGroups.unknown),
      },
      dailySeries:
        Array.isArray(d.daily_series) && d.daily_series.length > 0
          ? d.daily_series.map((row: Record<string, any>) => ({
              date: String(row.date || '').slice(5) || String(row.date || ''),
              visitors: Number(row.visitors || 0),
              views: Number(row.views || 0),
              clicks: Number(row.clicks || 0),
              orders: Number(row.orders || 0),
            }))
          : localFallback.dailySeries,
      topCategories:
        Array.isArray(d.top_categories) && d.top_categories.length > 0
          ? d.top_categories.map((c: Record<string, any>) => ({
              categoryId: String(c.category_id || ''),
              name: String(c.name || ''),
              clicks: Number(c.clicks || 0),
            }))
          : localFallback.topCategories,
      topClickedDishes:
        Array.isArray(d.top_clicked_dishes) && d.top_clicked_dishes.length > 0
          ? d.top_clicked_dishes.map((item: Record<string, any>) => ({
              menuItemId: String(item.menu_item_id || ''),
              name: String(item.name || ''),
              clicks: Number(item.clicks || 0),
              addToCarts: Number(item.add_to_carts || 0),
            }))
          : localFallback.topClickedDishes,
      topOrderedDishes:
        Array.isArray(d.top_ordered_dishes) && d.top_ordered_dishes.length > 0
          ? d.top_ordered_dishes.map((item: Record<string, any>) => ({
              menuItemId: String(item.menu_item_id || ''),
              name: String(item.name || ''),
              quantity: Number(item.quantity || 0),
              revenue: Number(item.revenue || 0),
              orderCount: Number(item.order_count || 0),
            }))
          : localFallback.topOrderedDishes,
      totalOrders: Math.max(Number(d.total_orders || 0), localFallback.totalOrders),
      totalRevenue: Math.max(Number(d.total_revenue || 0), localFallback.totalRevenue),
      uniqueCustomers: Math.max(Number(d.unique_customers || 0), localFallback.uniqueCustomers),
    };
  } catch {
    return localFallback;
  }
}

export async function fetchSuperAdminPlatformAnalytics(
  days: number,
  restaurants: Restaurant[],
  orders: Order[],
  customers: CustomerProfile[],
  menuItems: MenuItem[],
): Promise<SuperAdminEstablishmentRow[]> {
  const remoteMap = new Map<string, Record<string, any>>();
  if (supabase) {
    try {
      const { data, error } = await supabase.rpc('get_superadmin_platform_analytics', {
        p_days: days,
      });
      if (!error && Array.isArray(data)) {
        for (const row of data) {
          if (row?.restaurant_id) {
            remoteMap.set(String(row.restaurant_id), row);
          }
        }
      }
    } catch {
      // fall back cleanly to local state synthesis
    }
  }

  return restaurants
    .filter((r) => r.id !== 'empty_placeholder')
    .map((r) => {
      const local = computeLocalRestaurantAnalytics(r.id, days, orders, customers);
      const remote = remoteMap.get(r.id);
      const restMenuCount = menuItems.filter((m) => m.restaurantId === r.id).length;

      const menuViews = Math.max(Number(remote?.menu_views || 0), local.menuViews);
      const totalClicks = Math.max(Number(remote?.total_clicks || 0), local.totalClicks);
      const qrScans = Math.max(Number(remote?.qr_scans || 0), local.qrScans);
      const directLinks = Math.max(Number(remote?.direct_links || 0), local.directLinks);
      const ordersCount = Math.max(Number(remote?.orders_count || 0), local.totalOrders);
      const revenue = Math.max(Number(remote?.revenue || 0), local.totalRevenue);
      const customersCount = Math.max(Number(remote?.customers_count || 0), local.uniqueCustomers);
      const topDishName =
        String(remote?.top_dish_name || '') || local.topOrderedDishes[0]?.name || '—';
      const lastOrderAt = remote?.last_order_at ? String(remote.last_order_at) : undefined;

      const diagnostics: string[] = [];
      if (r.isSuspended) diagnostics.push('suspended');
      if (!r.isOpen) diagnostics.push('closed');
      if (isUuid(r.id) && restMenuCount === 0 && ordersCount === 0) diagnostics.push('empty_menu');
      if (menuViews >= 15 && ordersCount === 0) diagnostics.push('traffic_no_orders');
      if (ordersCount === 0 && menuViews === 0) diagnostics.push('inactive');

      return {
        restaurantId: r.id,
        nameAr: r.nameAr,
        nameEn: r.nameEn,
        slug: r.slug,
        facilityCode: r.facilityCode,
        isOpen: r.isOpen,
        isSuspended: r.isSuspended,
        menuViews,
        totalClicks,
        qrScans,
        directLinks,
        ordersCount,
        revenue: Number(revenue.toFixed(2)),
        customersCount,
        topDishName,
        lastOrderAt,
        diagnostics,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.ordersCount - a.ordersCount || b.menuViews - a.menuViews);
}
