import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  FULL_PERMISSIONS,
  INITIAL_CATEGORIES,
  INITIAL_HALLS,
  INITIAL_MENU_ITEMS,
  INITIAL_ORDERS,
  INITIAL_PLATFORM_CONFIG,
  INITIAL_PLATFORM_PROMOS,
  INITIAL_PRINT_JOBS,
  INITIAL_RESTAURANTS,
  INITIAL_SERVICE_CALLS,
  INITIAL_STAFF,
  INITIAL_STATIONS,
  INITIAL_TABLES,
  INITIAL_WHATSAPP_MESSAGES,
} from '../data/seedStore';
import { isSupabaseConfigured, isSuperAdminEmail, supabase } from '../lib/supabaseClient';
import {
  buildWhatsAppReceiptText,
  buildWhatsAppShareUrl,
  PrinterTransport,
} from '../lib/thermalPrinter';
import {
  AppLang,
  BuiltinThemeId,
  Category,
  Hall,
  ItemPrepState,
  MenuColorMode,
  MenuItem,
  Order,
  OrderItem,
  OrderType,
  PaymentMethod,
  PlatformLayoutConfig,
  PlatformPromo,
  PrepStation,
  QrStyleConfig,
  Restaurant,
  RestaurantTable,
  ServiceCall,
  StaffMember,
  ThermalPrintJob,
  WhatsAppConfig,
  WhatsAppMessage,
  WhatsAppMessageType,
} from '../types/soufra';

export type ActiveRoleMode = 'superadmin' | 'owner' | 'manager' | 'cashier' | 'captain' | 'station_staff';

interface SubmitOrderInput {
  restaurantId: string;
  customerName: string;
  customerPhone: string;
  orderType: OrderType;
  hallName?: string;
  tableNumber?: string;
  deliveryAddress?: string;
  notes?: string;
  items: Array<{
    menuItem: MenuItem;
    quantity: number;
    sizeName?: string;
    addonNames: string[];
    unitPrice: number;
    notes?: string;
  }>;
}

interface CreateRestaurantInput {
  nameAr: string;
  nameEn: string;
  slug: string;
  ownerEmail: string;
  whatsappNumber: string;
  activeTheme: BuiltinThemeId;
  initialDishNameAr?: string;
  initialDishNameEn?: string;
  initialDishPrice?: number;
}

interface RegisterRestaurantOwnerInput {
  ownerName: string;
  email: string;
  password: string;
  nameAr: string;
  nameEn: string;
  slug: string;
  whatsappNumber: string;
  activeTheme: BuiltinThemeId;
  useExistingSession?: boolean;
  authMode?: 'signup' | 'signin';
}

interface AppContextValue {
  lang: AppLang;
  isRtl: boolean;
  setLang: (lang: AppLang) => void;
  toggleLang: () => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  supabaseReady: boolean;
  authUserId: string | null;
  authEmail: string;
  authError: string;
  clearAuthError: () => void;
  isAuthenticated: boolean;
  isSuperAdmin: boolean;
  roleMode: ActiveRoleMode;
  setRoleMode: (mode: ActiveRoleMode) => void;
  activeStaffUser: StaffMember | null;
  signInWithSupabase: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUpWithSupabase: (
    email: string,
    password: string,
    fullName: string,
    phone?: string,
  ) => Promise<{ ok: boolean; needsEmailConfirm?: boolean; error?: string }>;
  registerNewRestaurantOwner: (
    input: RegisterRestaurantOwnerInput,
  ) => Promise<{ ok: boolean; needsEmailConfirm?: boolean; restaurant?: Restaurant; error?: string }>;
  loginStaffWithUsername: (restaurantSlug: string, username: string, password: string) => { ok: boolean; staff?: StaffMember; mustChangePassword?: boolean; error?: string };
  changeStaffPassword: (staffId: string, newPassword: string) => void;
  getGoogleOAuthUrl: () => Promise<{ url?: string; error?: string }>;
  signInWithGoogle: () => Promise<{ ok: boolean; authUrl?: string; error?: string }>;
  signInWithGoogleIdToken: (idToken: string, nonce?: string) => Promise<{ ok: boolean; email?: string; error?: string }>;
  signOutSupabase: () => Promise<void>;

  platformConfig: PlatformLayoutConfig;
  updatePlatformConfig: (patch: Partial<PlatformLayoutConfig>) => void;

  demoZeroed: boolean;
  toggleZeroDemoData: (zeroOut: boolean) => void;

  restaurants: Restaurant[];
  activeRestaurantId: string;
  setActiveRestaurantId: (id: string) => void;
  activeRestaurant: Restaurant;

  stations: PrepStation[];
  halls: Hall[];
  tables: RestaurantTable[];
  staff: StaffMember[];
  categories: Category[];
  menuItems: MenuItem[];
  orders: Order[];
  whatsappMessages: WhatsAppMessage[];
  printJobs: ThermalPrintJob[];
  serviceCalls: ServiceCall[];
  platformPromos: PlatformPromo[];

  updateRestaurant: (id: string, patch: Partial<Restaurant>) => void;
  createRestaurant: (input: CreateRestaurantInput) => Restaurant;
  updateThemeSettings: (theme: BuiltinThemeId, primaryColor: string, colorMode: MenuColorMode, menuColumns: 1 | 2 | 3) => void;
  updateWhatsappConfig: (config: Partial<WhatsAppConfig>) => void;

  // Dynamic Kitchen Screens / Stations
  addPrepStation: (station: Omit<PrepStation, 'id' | 'restaurantId' | 'sortOrder'>) => PrepStation;
  updatePrepStation: (stationId: string, patch: Partial<PrepStation>) => void;
  deletePrepStation: (stationId: string) => void;

  // Menu & Routing
  addCategory: (cat: Omit<Category, 'id' | 'restaurantId'>) => void;
  addMenuItem: (item: Omit<MenuItem, 'id' | 'restaurantId' | 'ordersCount'>) => void;
  toggleItemAvailability: (itemId: string) => void;
  updateItemStation: (itemId: string, stationKey: string) => void;

  // Tables & QR
  addTable: (input: { hallId: string; tableNumber: string; seats: number }) => void;
  updateTableQrStyle: (tableId: string, style: QrStyleConfig) => void;
  updateTableStatus: (tableId: string, status: RestaurantTable['status']) => void;

  // Staff & RBAC
  addStaffMember: (member: Omit<StaffMember, 'id' | 'restaurantId' | 'lastLoginAt'>) => StaffMember;
  toggleStaffPermission: (staffId: string, key: keyof StaffMember['permissions']) => void;
  toggleStaffScreen: (staffId: string, screenKey: string) => void;
  toggleStaffSuspension: (staffId: string) => void;

  // Orders, Kitchen Routing, Printing & WhatsApp
  submitOrder: (input: SubmitOrderInput) => Promise<Order>;
  advanceOrderItemPrepState: (orderId: string, orderItemId: string, nextState: ItemPrepState, actorName: string) => void;
  settleOrder: (orderId: string, method: PaymentMethod) => void;
  unlockClosedOrderAsSuperAdmin: (orderId: string) => void;
  sendWhatsAppMessage: (params: {
    restaurantId?: string;
    order?: Order;
    phone: string;
    recipientName: string;
    messageType: WhatsAppMessageType;
    body: string;
    status?: WhatsAppMessage['status'];
  }) => Promise<WhatsAppMessage>;
  enqueueThermalPrintJob: (order: Order, stationKey: string, transport?: PrinterTransport, paperWidth?: 58 | 80) => ThermalPrintJob;
  markPrintJobPrinted: (jobId: string) => void;
  createServiceCall: (call: Omit<ServiceCall, 'id' | 'status' | 'createdAt'>) => void;
  resolveServiceCall: (callId: string) => void;
  togglePlatformPromo: (promoId: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (val: string) => UUID_REGEX.test(val);

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function translateAuthError(message: string, lang: AppLang): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return lang === 'en'
      ? 'Incorrect email or password, or account not created yet.'
      : 'البريد الإلكتروني أو كلمة المرور غير صحيحة، أو لم يتم إنشاء الحساب بعد.';
  }
  if (lower.includes('email not confirmed')) {
    return lang === 'en'
      ? 'Please confirm your email via the link sent to your inbox before signing in (or disable Confirm Email in Supabase Auth).'
      : 'يرجى تأكيد بريدك الإلكتروني عبر الرابط المرسل إلى بريدك قبل تسجيل الدخول (أو إيقاف خيار Confirm Email في لوحة Supabase).';
  }
  if (lower.includes('already registered') || lower.includes('already exists')) {
    return lang === 'en'
      ? 'This email is already registered. Please sign in instead.'
      : 'هذا البريد الإلكتروني مسجل بالفعل. يرجى تسجيل الدخول بدلاً من ذلك.';
  }
  if (lower.includes('provider is not enabled')) {
    return lang === 'en'
      ? 'Google login is not enabled in Supabase Providers yet. Enable Google and save Client ID + Client Secret.'
      : 'تسجيل الدخول بجوجل غير مفعّل في إعدادات Providers بلوحة Supabase. فعّل Google وأضف Client ID و Client Secret.';
  }
  return message;
}

const DEMO_RESTAURANT_IDS = new Set(INITIAL_RESTAURANTS.map((r) => r.id));

const EMPTY_RESTAURANT_PLACEHOLDER: Restaurant = {
  id: 'empty_placeholder',
  ownerId: '',
  ownerEmail: '',
  slug: 'new-restaurant',
  nameAr: 'لم يتم إضافة مطعم بعد',
  nameEn: 'No Restaurant Yet',
  taglineAr: 'سجّل مطعمك الأول للبدء',
  taglineEn: 'Register your first restaurant to begin',
  whatsappNumber: '',
  logoUrl: '/assets/aistudio/soufra_QR_logo_3920b39d.png',
  activeTheme: 'theme-5',
  primaryColor: '#D4AF37',
  colorMode: 'auto',
  menuColumns: 2,
  taxRate: 14,
  serviceCharge: 12,
  currency: 'EGP',
  isOpen: true,
  isSuspended: false,
  whatsappConfig: {
    provider: 'wa_link',
    sharePhone: '',
    includeOrderLink: true,
    includeItemDetails: true,
  },
};

function readInitialDemoZeroed(): boolean {
  try {
    return typeof window !== 'undefined' && localStorage.getItem('soufra_zero_demo_mode') === '1';
  } catch {
    return false;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const initialZeroed = useMemo(() => readInitialDemoZeroed(), []);
  const [lang, setLangState] = useState<AppLang>('ar');
  const [darkMode, setDarkMode] = useState<boolean>(true);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState<string>('');
  const [authError, setAuthError] = useState<string>('');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [roleMode, setRoleMode] = useState<ActiveRoleMode>('owner');
  const [activeStaffUserId, setActiveStaffUserId] = useState<string | null>(null);
  const [platformConfig, setPlatformConfig] = useState<PlatformLayoutConfig>(INITIAL_PLATFORM_CONFIG);
  const [demoZeroed, setDemoZeroed] = useState<boolean>(initialZeroed);

  const [restaurants, setRestaurants] = useState<Restaurant[]>(initialZeroed ? [] : INITIAL_RESTAURANTS);
  const [activeRestaurantId, setActiveRestaurantId] = useState<string>(
    initialZeroed ? '' : INITIAL_RESTAURANTS[0].id,
  );
  const [allStations, setAllStations] = useState<PrepStation[]>(initialZeroed ? [] : INITIAL_STATIONS);
  const [allHalls, setAllHalls] = useState<Hall[]>(initialZeroed ? [] : INITIAL_HALLS);
  const [allTables, setAllTables] = useState<RestaurantTable[]>(initialZeroed ? [] : INITIAL_TABLES);
  const [allStaff, setAllStaff] = useState<StaffMember[]>(initialZeroed ? [] : INITIAL_STAFF);
  const [allCategories, setAllCategories] = useState<Category[]>(initialZeroed ? [] : INITIAL_CATEGORIES);
  const [allMenuItems, setAllMenuItems] = useState<MenuItem[]>(initialZeroed ? [] : INITIAL_MENU_ITEMS);
  const [allOrders, setAllOrders] = useState<Order[]>(initialZeroed ? [] : INITIAL_ORDERS);
  const [allWhatsappMessages, setAllWhatsappMessages] = useState<WhatsAppMessage[]>(
    initialZeroed ? [] : INITIAL_WHATSAPP_MESSAGES,
  );
  const [allPrintJobs, setAllPrintJobs] = useState<ThermalPrintJob[]>(initialZeroed ? [] : INITIAL_PRINT_JOBS);
  const [allServiceCalls, setAllServiceCalls] = useState<ServiceCall[]>(initialZeroed ? [] : INITIAL_SERVICE_CALLS);
  const [platformPromos, setPlatformPromos] = useState<PlatformPromo[]>(INITIAL_PLATFORM_PROMOS);

  const isRtl = lang === 'ar';
  const isSuperAdmin = (isSuperAdminEmail(authEmail) || roleMode === 'superadmin') && !activeStaffUserId;

  const activeStaffUser = useMemo(
    () => (activeStaffUserId ? allStaff.find((s) => s.id === activeStaffUserId) || null : null),
    [activeStaffUserId, allStaff],
  );

  const clearAuthError = useCallback(() => setAuthError(''), []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const loadRestaurantsFromSupabase = useCallback(async (userId?: string | null) => {
    if (!supabase) return;
    try {
      const { data: restRows, error: restErr } = await supabase
        .from('restaurants')
        .select('*')
        .order('created_at', { ascending: false });

      if (restErr || !restRows || restRows.length === 0) return;

      const mappedRestaurants: Restaurant[] = restRows.map((r: Record<string, any>) => ({
        id: r.id,
        ownerId: r.owner_id,
        ownerEmail: r.owner_email || '',
        slug: r.slug,
        nameAr: r.name,
        nameEn: r.name_en || r.name,
        taglineAr: r.tagline || 'تجربة طعام رقمية متكاملة',
        taglineEn: r.tagline_en || 'Signature Digital Dining Experience',
        whatsappNumber: r.whatsapp_number || '',
        logoUrl: r.logo_url || '/assets/aistudio/soufra_QR_logo_3920b39d.png',
        activeTheme: (r.active_theme as BuiltinThemeId) || 'theme-5',
        primaryColor: r.primary_color || '#D4AF37',
        colorMode: (r.color_mode as MenuColorMode) || 'auto',
        menuColumns: ([1, 2, 3].includes(Number(r.menu_columns)) ? Number(r.menu_columns) : 2) as 1 | 2 | 3,
        taxRate: Number(r.tax_rate ?? 14),
        serviceCharge: Number(r.service_charge ?? 12),
        currency: r.currency || 'EGP',
        isOpen: r.is_open ?? true,
        isSuspended: r.is_suspended ?? false,
        whatsappConfig: {
          provider: 'wa_link',
          sharePhone: r.whatsapp_config?.sharePhone || r.whatsapp_number || '',
          includeOrderLink: r.whatsapp_config?.includeOrderLink ?? true,
          includeItemDetails: r.whatsapp_config?.includeItemDetails ?? true,
        },
      }));

      const dbIds = mappedRestaurants.map((r) => r.id);
      const dbSlugs = new Set(mappedRestaurants.map((r) => r.slug.toLowerCase()));
      const isZeroed = readInitialDemoZeroed();

      setRestaurants([
        ...mappedRestaurants,
        ...(isZeroed ? [] : INITIAL_RESTAURANTS.filter((r) => !dbSlugs.has(r.slug.toLowerCase()))),
      ]);

      if (userId) {
        const owned = mappedRestaurants.find((r) => r.ownerId === userId);
        if (owned) {
          setActiveRestaurantId(owned.id);
        } else if (mappedRestaurants.length > 0) {
          setActiveRestaurantId(mappedRestaurants[0].id);
        }
      } else if (mappedRestaurants.length > 0) {
        setActiveRestaurantId((prev) => prev || mappedRestaurants[0].id);
      }

      const [stRes, hallRes, tblRes, catRes, itemRes, stfRes] = await Promise.all([
        supabase.from('prep_stations').select('*').in('restaurant_id', dbIds),
        supabase.from('halls').select('*').in('restaurant_id', dbIds),
        supabase.from('restaurant_tables').select('*').in('restaurant_id', dbIds),
        supabase.from('menu_categories').select('*').in('restaurant_id', dbIds),
        supabase.from('menu_items').select('*').in('restaurant_id', dbIds),
        userId
          ? supabase.from('staff_members').select('*').in('restaurant_id', dbIds)
          : Promise.resolve({ data: null }),
      ]);

      const stationIdToKey = new Map<string, string>();
      const mappedStations: PrepStation[] = (stRes.data || []).map((s: Record<string, any>) => {
        stationIdToKey.set(s.id, s.station_key);
        return {
          id: s.id,
          restaurantId: s.restaurant_id,
          stationKey: s.station_key,
          nameAr: s.name,
          nameEn: s.name_en || s.name,
          color: s.color || '#0F766E',
          screenType: s.screen_type === 'captain' ? 'captain' : 'prep',
          isActive: s.is_active ?? true,
          showPrices: Boolean(s.show_prices),
          thermalPrintMode: s.thermal_print_mode || 'auto',
          paperWidth: s.printer_profile?.paperWidth === 58 ? 58 : 80,
          overdueAlertMinutes: Number(s.overdue_alert_minutes ?? 15),
          sortOrder: Number(s.sort_order ?? 0),
        };
      });

      if (mappedStations.length > 0) {
        setAllStations([
          ...mappedStations,
          ...INITIAL_STATIONS.filter((s) => !dbIds.includes(s.restaurantId)),
        ]);
      }

      const hallMap = new Map<string, { nameAr: string; nameEn: string }>();
      const mappedHalls: Hall[] = (hallRes.data || []).map((h: Record<string, any>) => {
        hallMap.set(h.id, { nameAr: h.name, nameEn: h.name_en || h.name });
        return {
          id: h.id,
          restaurantId: h.restaurant_id,
          nameAr: h.name,
          nameEn: h.name_en || h.name,
          hallType: h.hall_type || 'indoor',
          sortOrder: Number(h.sort_order ?? 0),
        };
      });
      if (mappedHalls.length > 0) {
        setAllHalls([
          ...mappedHalls,
          ...INITIAL_HALLS.filter((h) => !dbIds.includes(h.restaurantId)),
        ]);
      }

      const mappedTables: RestaurantTable[] = (tblRes.data || []).map((t: Record<string, any>) => {
        const hInfo = hallMap.get(t.hall_id || '');
        return {
          id: t.id,
          restaurantId: t.restaurant_id,
          hallId: t.hall_id || '',
          hallNameAr: hInfo?.nameAr || 'الصالة الرئيسية',
          hallNameEn: hInfo?.nameEn || 'Main Dining',
          tableNumber: t.table_number,
          seats: Number(t.seats ?? 4),
          status: t.status || 'empty',
          qrStyle: t.qr_style_config || {
            dotStyle: 'rounded',
            cornerStyle: 'extra-rounded',
            fgColor: '#0F172A',
            bgColor: '#FFFFFF',
            includeLogo: true,
          },
        };
      });
      if (mappedTables.length > 0) {
        setAllTables([
          ...mappedTables,
          ...INITIAL_TABLES.filter((t) => !dbIds.includes(t.restaurantId)),
        ]);
      }

      const mappedCategories: Category[] = (catRes.data || []).map((c: Record<string, any>) => ({
        id: c.id,
        restaurantId: c.restaurant_id,
        nameAr: c.name,
        nameEn: c.name_en || c.name,
        stationKey: stationIdToKey.get(c.station_id || '') || 'kitchen',
        sortOrder: Number(c.sort_order ?? 0),
      }));
      if (mappedCategories.length > 0) {
        setAllCategories([
          ...mappedCategories,
          ...INITIAL_CATEGORIES.filter((c) => !dbIds.includes(c.restaurantId)),
        ]);
      }

      const mappedItems: MenuItem[] = (itemRes.data || []).map((m: Record<string, any>) => ({
        id: m.id,
        restaurantId: m.restaurant_id,
        categoryId: m.category_id,
        nameAr: m.name,
        nameEn: m.name_en || m.name,
        descriptionAr: m.description || '',
        descriptionEn: m.description_en || '',
        basePrice: Number(m.base_price ?? 0),
        imageUrl: m.image_url || '/src/assets/images/dish_wagyu_steak_1795708400681.jpg',
        calories: m.calories ?? undefined,
        isSpicy: Boolean(m.is_spicy),
        isAvailable: m.is_available ?? true,
        ordersCount: Number(m.orders_count ?? 0),
        sizes: Array.isArray(m.sizes) ? m.sizes : [],
        addons: Array.isArray(m.addons) ? m.addons : [],
        badge: m.badge === 'trending_week' ? 'best_seller' : m.badge || 'none',
        stationKey: stationIdToKey.get(m.station_id || '') || 'kitchen',
        sortOrder: Number(m.sort_order ?? 0),
      }));
      if (mappedItems.length > 0) {
        setAllMenuItems([
          ...mappedItems,
          ...INITIAL_MENU_ITEMS.filter((m) => !dbIds.includes(m.restaurantId)),
        ]);
      }

      const mappedStaff: StaffMember[] = (stfRes.data || []).map((s: Record<string, any>) => ({
        id: s.id,
        restaurantId: s.restaurant_id,
        name: s.name,
        username: s.username || s.email?.split('@')[0] || 'staff',
        email: s.email || '',
        phone: s.phone || '',
        role: s.role === 'custom' ? 'station_staff' : s.role || 'station_staff',
        jobTitleAr: s.job_title_name || 'موظف',
        jobTitleEn: s.job_title_name || 'Staff',
        allowedStations: Array.isArray(s.allowed_stations) ? s.allowed_stations : [],
        allowedScreens: Array.isArray(s.allowed_screens) ? s.allowed_screens : [],
        permissions: { ...FULL_PERMISSIONS, ...(s.effective_permissions || {}) },
        hallId: s.hall_id || undefined,
        inviteCode: s.invite_code || undefined,
        mustChangePassword: Boolean(s.must_change_password),
        isActive: s.is_active ?? true,
        suspendedType: s.suspended_type || '',
        suspendedReason: s.suspended_reason || undefined,
        lastLoginAt: s.last_login_at || new Date().toISOString(),
      }));
      if (mappedStaff.length > 0) {
        setAllStaff([
          ...mappedStaff,
          ...INITIAL_STAFF.filter((s) => !dbIds.includes(s.restaurantId)),
        ]);
      }
    } catch {
      // Keep local seed fallback smoothly if tables are empty or network hiccups
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const hashStr = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : '';
      const hashParams = new URLSearchParams(hashStr);
      const errDesc =
        searchParams.get('error_description') ||
        hashParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error');
      if (errDesc) {
        setAuthError(errDesc);
        searchParams.delete('error');
        searchParams.delete('error_description');
        searchParams.delete('error_code');
        const cleanQuery = searchParams.toString();
        const cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}`;
        window.history.replaceState({}, '', cleanUrl);
      }
    }

    if (!supabase) return;

    const syncSession = async () => {
      const { data } = await supabase!.auth.getSession();
      const user = data.session?.user;
      if (user?.email) {
        setAuthUserId(user.id);
        setAuthEmail(user.email);
        setIsAuthenticated(true);
        setRoleMode(isSuperAdminEmail(user.email) ? 'superadmin' : 'owner');
        void loadRestaurantsFromSupabase(user.id);
      } else {
        void loadRestaurantsFromSupabase(null);
      }
    };

    void syncSession();

    // Load global platform layout settings from Supabase if available
    supabase
      .from('platform_settings')
      .select('*')
      .eq('id', 'global')
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setPlatformConfig((prev) => ({
          ...prev,
          heroTitleAr: data.hero_title_ar || prev.heroTitleAr,
          heroTitleEn: data.hero_title_en || prev.heroTitleEn,
          heroSubtitleAr: data.hero_subtitle_ar || prev.heroSubtitleAr,
          heroSubtitleEn: data.hero_subtitle_en || prev.heroSubtitleEn,
          navItems: Array.isArray(data.nav_items) && data.nav_items.length > 0 ? data.nav_items : prev.navItems,
          dashboardTabs:
            Array.isArray(data.dashboard_tabs) && data.dashboard_tabs.length > 0
              ? data.dashboard_tabs
              : prev.dashboardTabs,
          landingSections:
            Array.isArray(data.landing_sections) && data.landing_sections.length > 0
              ? data.landing_sections
              : prev.landingSections,
          themeOrder:
            Array.isArray(data.theme_order) && data.theme_order.length > 0
              ? data.theme_order
              : prev.themeOrder,
        }));
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_evt, session) => {
      const user = session?.user;
      if (user?.email) {
        setAuthUserId(user.id);
        setAuthEmail(user.email);
        setIsAuthenticated(true);
        setAuthError('');
        setRoleMode(isSuperAdminEmail(user.email) ? 'superadmin' : 'owner');
        void loadRestaurantsFromSupabase(user.id);
      } else {
        setAuthUserId(null);
        setIsAuthenticated(false);
        setAuthEmail('');
      }
    });

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void supabase?.auth.getSession().then(({ data }) => {
          const user = data.session?.user;
          if (user?.email) {
            setAuthUserId(user.id);
            setAuthEmail(user.email);
            setIsAuthenticated(true);
            setRoleMode(isSuperAdminEmail(user.email) ? 'superadmin' : 'owner');
            void loadRestaurantsFromSupabase(user.id);
          }
        });
      }
    };

    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    window.addEventListener('storage', onVisibilityOrFocus);

    return () => {
      listener.subscription.unsubscribe();
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      window.removeEventListener('storage', onVisibilityOrFocus);
    };
  }, [loadRestaurantsFromSupabase]);

  const setLang = useCallback((next: AppLang) => setLangState(next), []);
  const toggleLang = useCallback(() => setLangState((prev) => (prev === 'ar' ? 'en' : 'ar')), []);
  const toggleDarkMode = useCallback(() => setDarkMode((prev) => !prev), []);

  const updatePlatformConfig = useCallback((patch: Partial<PlatformLayoutConfig>) => {
    setPlatformConfig((prev) => {
      const next = { ...prev, ...patch };
      if (supabase) {
        supabase
          .from('platform_settings')
          .upsert({
            id: 'global',
            hero_title_ar: next.heroTitleAr,
            hero_title_en: next.heroTitleEn,
            hero_subtitle_ar: next.heroSubtitleAr,
            hero_subtitle_en: next.heroSubtitleEn,
            nav_items: next.navItems,
            dashboard_tabs: next.dashboardTabs,
            landing_sections: next.landingSections,
            theme_order: next.themeOrder,
          })
          .then(() => {});
      }
      return next;
    });
  }, []);

  const signInWithSupabase = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim();
      setActiveStaffUserId(null);
      if (!supabase) {
        setAuthEmail(cleanEmail);
        setIsAuthenticated(true);
        setRoleMode(isSuperAdminEmail(cleanEmail) ? 'superadmin' : 'owner');
        return { ok: true };
      }
      const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (error) return { ok: false, error: translateAuthError(error.message, lang) };
      const signedEmail = data.user?.email || cleanEmail;
      setAuthUserId(data.user?.id || null);
      setAuthEmail(signedEmail);
      setIsAuthenticated(true);
      setAuthError('');
      setRoleMode(isSuperAdminEmail(signedEmail) ? 'superadmin' : 'owner');
      if (data.user?.id) {
        void loadRestaurantsFromSupabase(data.user.id);
      }
      return { ok: true };
    },
    [lang, loadRestaurantsFromSupabase],
  );

  const signUpWithSupabase = useCallback(
    async (email: string, password: string, fullName: string, phone?: string) => {
      const cleanEmail = email.trim();
      setActiveStaffUserId(null);
      if (!supabase) {
        setAuthEmail(cleanEmail);
        setIsAuthenticated(true);
        setRoleMode(isSuperAdminEmail(cleanEmail) ? 'superadmin' : 'owner');
        return { ok: true };
      }
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            display_name: fullName.trim() || cleanEmail.split('@')[0],
            full_name: fullName.trim(),
            phone: phone?.trim() || '',
          },
          emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
        },
      });
      if (error) return { ok: false, error: translateAuthError(error.message, lang) };
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return {
          ok: false,
          error:
            lang === 'en'
              ? 'This email is already registered. Please switch to Sign In.'
              : 'هذا البريد الإلكتروني مسجل بالفعل. يرجى التبديل إلى تسجيل الدخول.',
        };
      }
      if (!data.session) {
        return { ok: true, needsEmailConfirm: true };
      }
      const signedEmail = data.user?.email || cleanEmail;
      setAuthUserId(data.user?.id || null);
      setAuthEmail(signedEmail);
      setIsAuthenticated(true);
      setAuthError('');
      setRoleMode(isSuperAdminEmail(signedEmail) ? 'superadmin' : 'owner');
      return { ok: true };
    },
    [lang],
  );

  const getGoogleOAuthUrl = useCallback(async () => {
    if (!supabase) {
      return {
        error:
          lang === 'en'
            ? 'Supabase is not connected yet (missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).'
            : 'لم يتم ربط مفاتيح Supabase بعد.',
      };
    }
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        skipBrowserRedirect: true,
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) return { error: translateAuthError(error.message, lang) };
    return { url: data?.url };
  }, [lang]);

  const signInWithGoogle = useCallback(async () => {
    setActiveStaffUserId(null);
    if (!supabase) {
      return {
        ok: false,
        error:
          lang === 'en'
            ? 'Supabase is not connected yet (missing VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY).'
            : 'لم يتم ربط مفاتيح Supabase بعد (VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY).',
      };
    }
    const inIframe = typeof window !== 'undefined' && window.self !== window.top;
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        skipBrowserRedirect: inIframe,
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) return { ok: false, error: translateAuthError(error.message, lang) };
    if (inIframe && data?.url) {
      return { ok: true, authUrl: data.url };
    }
    return { ok: true };
  }, [lang]);

  const signInWithGoogleIdToken = useCallback(
    async (idToken: string, nonce?: string) => {
      setActiveStaffUserId(null);
      if (!supabase) {
        return {
          ok: false,
          error:
            lang === 'en'
              ? 'Supabase is not connected yet (missing VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY).'
              : 'لم يتم ربط مفاتيح Supabase بعد (VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY).',
        };
      }
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
        nonce,
      });
      if (error) {
        return { ok: false, error: translateAuthError(error.message, lang) };
      }
      const signedEmail = data.user?.email || '';
      setAuthUserId(data.user?.id || null);
      setAuthEmail(signedEmail);
      setIsAuthenticated(true);
      setAuthError('');
      setRoleMode(isSuperAdminEmail(signedEmail) ? 'superadmin' : 'owner');
      if (data.user?.id) {
        void loadRestaurantsFromSupabase(data.user.id);
      }
      return { ok: true, email: signedEmail };
    },
    [lang, loadRestaurantsFromSupabase],
  );

  const signOutSupabase = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    setActiveStaffUserId(null);
    setAuthUserId(null);
    setAuthEmail('');
    setIsAuthenticated(false);
    setAuthError('');
    setRoleMode('owner');
  }, []);

  const toggleZeroDemoData = useCallback((zeroOut: boolean) => {
    setDemoZeroed(zeroOut);
    try {
      localStorage.setItem('soufra_zero_demo_mode', zeroOut ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    if (zeroOut) {
      setRestaurants((prev) => {
        const realOnly = prev.filter((r) => !DEMO_RESTAURANT_IDS.has(r.id));
        setActiveRestaurantId(realOnly[0]?.id || '');
        return realOnly;
      });
      setAllStations((prev) => prev.filter((s) => !DEMO_RESTAURANT_IDS.has(s.restaurantId)));
      setAllHalls((prev) => prev.filter((h) => !DEMO_RESTAURANT_IDS.has(h.restaurantId)));
      setAllTables((prev) => prev.filter((t) => !DEMO_RESTAURANT_IDS.has(t.restaurantId)));
      setAllStaff((prev) => prev.filter((s) => !DEMO_RESTAURANT_IDS.has(s.restaurantId)));
      setAllCategories((prev) => prev.filter((c) => !DEMO_RESTAURANT_IDS.has(c.restaurantId)));
      setAllMenuItems((prev) => prev.filter((m) => !DEMO_RESTAURANT_IDS.has(m.restaurantId)));
      setAllOrders((prev) => prev.filter((o) => !DEMO_RESTAURANT_IDS.has(o.restaurantId)));
      setAllWhatsappMessages((prev) => prev.filter((w) => !DEMO_RESTAURANT_IDS.has(w.restaurantId)));
      setAllPrintJobs((prev) => prev.filter((p) => !DEMO_RESTAURANT_IDS.has(p.restaurantId)));
      setAllServiceCalls((prev) => prev.filter((c) => !DEMO_RESTAURANT_IDS.has(c.restaurantId)));
    } else {
      setRestaurants((prev) => {
        const existingSlugs = new Set(prev.map((r) => r.slug.toLowerCase()));
        const next = [...prev, ...INITIAL_RESTAURANTS.filter((r) => !existingSlugs.has(r.slug.toLowerCase()))];
        setActiveRestaurantId((curr) => curr || next[0]?.id || '');
        return next;
      });
      setAllStations((prev) => [...prev.filter((s) => !DEMO_RESTAURANT_IDS.has(s.restaurantId)), ...INITIAL_STATIONS]);
      setAllHalls((prev) => [...prev.filter((h) => !DEMO_RESTAURANT_IDS.has(h.restaurantId)), ...INITIAL_HALLS]);
      setAllTables((prev) => [...prev.filter((t) => !DEMO_RESTAURANT_IDS.has(t.restaurantId)), ...INITIAL_TABLES]);
      setAllStaff((prev) => [...prev.filter((s) => !DEMO_RESTAURANT_IDS.has(s.restaurantId)), ...INITIAL_STAFF]);
      setAllCategories((prev) => [...prev.filter((c) => !DEMO_RESTAURANT_IDS.has(c.restaurantId)), ...INITIAL_CATEGORIES]);
      setAllMenuItems((prev) => [...prev.filter((m) => !DEMO_RESTAURANT_IDS.has(m.restaurantId)), ...INITIAL_MENU_ITEMS]);
      setAllOrders((prev) => [...prev.filter((o) => !DEMO_RESTAURANT_IDS.has(o.restaurantId)), ...INITIAL_ORDERS]);
      setAllWhatsappMessages((prev) => [
        ...prev.filter((w) => !DEMO_RESTAURANT_IDS.has(w.restaurantId)),
        ...INITIAL_WHATSAPP_MESSAGES,
      ]);
      setAllPrintJobs((prev) => [...prev.filter((p) => !DEMO_RESTAURANT_IDS.has(p.restaurantId)), ...INITIAL_PRINT_JOBS]);
      setAllServiceCalls((prev) => [...prev.filter((c) => !DEMO_RESTAURANT_IDS.has(c.restaurantId)), ...INITIAL_SERVICE_CALLS]);
    }
  }, []);

  const activeRestaurant = useMemo(
    () => restaurants.find((r) => r.id === activeRestaurantId) || restaurants[0] || EMPTY_RESTAURANT_PLACEHOLDER,
    [restaurants, activeRestaurantId],
  );

  const stations = useMemo(
    () =>
      allStations
        .filter((s) => s.restaurantId === activeRestaurant.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [allStations, activeRestaurant.id],
  );
  const halls = useMemo(
    () => allHalls.filter((h) => h.restaurantId === activeRestaurant.id),
    [allHalls, activeRestaurant.id],
  );
  const tables = useMemo(
    () => allTables.filter((t) => t.restaurantId === activeRestaurant.id),
    [allTables, activeRestaurant.id],
  );
  const staff = useMemo(
    () => allStaff.filter((s) => s.restaurantId === activeRestaurant.id),
    [allStaff, activeRestaurant.id],
  );
  const categories = useMemo(
    () =>
      allCategories
        .filter((c) => c.restaurantId === activeRestaurant.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [allCategories, activeRestaurant.id],
  );
  const menuItems = useMemo(
    () =>
      allMenuItems
        .filter((m) => m.restaurantId === activeRestaurant.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [allMenuItems, activeRestaurant.id],
  );
  const orders = useMemo(
    () => allOrders.filter((o) => o.restaurantId === activeRestaurant.id),
    [allOrders, activeRestaurant.id],
  );
  const whatsappMessages = useMemo(
    () => allWhatsappMessages.filter((w) => w.restaurantId === activeRestaurant.id),
    [allWhatsappMessages, activeRestaurant.id],
  );
  const printJobs = useMemo(
    () => allPrintJobs.filter((p) => p.restaurantId === activeRestaurant.id),
    [allPrintJobs, activeRestaurant.id],
  );
  const serviceCalls = useMemo(
    () => allServiceCalls.filter((c) => c.restaurantId === activeRestaurant.id),
    [allServiceCalls, activeRestaurant.id],
  );

  const updateRestaurant = useCallback((id: string, patch: Partial<Restaurant>) => {
    setRestaurants((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    if (supabase && isUuid(id)) {
      const dbPatch: Record<string, any> = {};
      if (patch.nameAr !== undefined) dbPatch.name = patch.nameAr;
      if (patch.nameEn !== undefined) dbPatch.name_en = patch.nameEn;
      if (patch.taglineAr !== undefined) dbPatch.tagline = patch.taglineAr;
      if (patch.taglineEn !== undefined) dbPatch.tagline_en = patch.taglineEn;
      if (patch.whatsappNumber !== undefined) dbPatch.whatsapp_number = patch.whatsappNumber;
      if (patch.activeTheme !== undefined) dbPatch.active_theme = patch.activeTheme;
      if (patch.primaryColor !== undefined) dbPatch.primary_color = patch.primaryColor;
      if (patch.colorMode !== undefined) dbPatch.color_mode = patch.colorMode;
      if (patch.menuColumns !== undefined) dbPatch.menu_columns = patch.menuColumns;
      if (patch.taxRate !== undefined) dbPatch.tax_rate = patch.taxRate;
      if (patch.serviceCharge !== undefined) dbPatch.service_charge = patch.serviceCharge;
      if (patch.isOpen !== undefined) dbPatch.is_open = patch.isOpen;
      if (patch.isSuspended !== undefined) dbPatch.is_suspended = patch.isSuspended;
      if (patch.whatsappConfig !== undefined) dbPatch.whatsapp_config = patch.whatsappConfig;
      if (Object.keys(dbPatch).length > 0) {
        supabase.from('restaurants').update(dbPatch).eq('id', id).then(() => {});
      }
    }
  }, []);

  const persistRestaurantBootstrap = useCallback(
    async (
      ownerUid: string,
      created: Restaurant,
      stationsToSave: PrepStation[],
      hallToSave: Hall,
      tableToSave: RestaurantTable,
      ownerStaffToSave: StaffMember,
      categoryToSave: Category,
      itemToSave: MenuItem | null,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!supabase) return { ok: true };

      const { error: restErr } = await supabase.from('restaurants').insert({
        id: created.id,
        owner_id: ownerUid,
        owner_email: created.ownerEmail,
        slug: created.slug,
        name: created.nameAr,
        name_en: created.nameEn,
        tagline: created.taglineAr,
        tagline_en: created.taglineEn,
        whatsapp_number: created.whatsappNumber,
        logo_url: created.logoUrl,
        active_theme: created.activeTheme,
        primary_color: created.primaryColor,
        color_mode: created.colorMode,
        menu_columns: created.menuColumns,
        tax_rate: created.taxRate,
        service_charge: created.serviceCharge,
        currency: created.currency,
        is_open: created.isOpen,
        is_suspended: created.isSuspended,
        whatsapp_config: created.whatsappConfig,
      });

      if (restErr) {
        const msg = restErr.message || '';
        if (restErr.code === '23505' || msg.toLowerCase().includes('duplicate')) {
          return {
            ok: false,
            error:
              lang === 'en'
                ? 'This restaurant slug is already taken. Please choose a different slug.'
                : 'هذا الرابط (Slug) مستخدم لمطعم آخر بالفعل. يرجى اختيار رابط مختلف.',
          };
        }
        return { ok: false, error: restErr.message };
      }

      const kitchenSt = stationsToSave.find((s) => s.stationKey === 'kitchen') || stationsToSave[0];

      await supabase.from('prep_stations').insert(
        stationsToSave.map((st) => ({
          id: st.id,
          restaurant_id: created.id,
          station_key: st.stationKey,
          name: st.nameAr,
          name_en: st.nameEn,
          color: st.color,
          screen_type: st.screenType,
          is_active: st.isActive,
          is_default_fallback: st.stationKey === 'kitchen',
          show_prices: st.showPrices,
          thermal_print_mode: st.thermalPrintMode,
          printer_profile: { transport: 'browser', paperWidth: st.paperWidth },
          overdue_alert_minutes: st.overdueAlertMinutes,
          sort_order: st.sortOrder,
        })),
      );

      await supabase.from('halls').insert({
        id: hallToSave.id,
        restaurant_id: created.id,
        name: hallToSave.nameAr,
        name_en: hallToSave.nameEn,
        hall_type: hallToSave.hallType,
        sort_order: hallToSave.sortOrder,
      });

      await supabase.from('restaurant_tables').insert({
        id: tableToSave.id,
        restaurant_id: created.id,
        hall_id: hallToSave.id,
        table_number: tableToSave.tableNumber,
        seats: tableToSave.seats,
        status: tableToSave.status,
        qr_style_config: tableToSave.qrStyle,
      });

      await supabase.from('staff_members').insert({
        id: ownerStaffToSave.id,
        user_id: ownerUid,
        restaurant_id: created.id,
        owner_id: ownerUid,
        name: ownerStaffToSave.name,
        username: ownerStaffToSave.username,
        phone: ownerStaffToSave.phone,
        email: ownerStaffToSave.email,
        role: 'owner',
        job_title_name: ownerStaffToSave.jobTitleAr,
        allowed_screens: ownerStaffToSave.allowedScreens,
        allowed_stations: ownerStaffToSave.allowedStations,
        effective_permissions: ownerStaffToSave.permissions,
        is_active: true,
        must_change_password: false,
      });

      await supabase.from('menu_categories').insert({
        id: categoryToSave.id,
        restaurant_id: created.id,
        name: categoryToSave.nameAr,
        name_en: categoryToSave.nameEn,
        station_id: kitchenSt?.id || null,
        sort_order: categoryToSave.sortOrder,
      });

      if (itemToSave) {
        await supabase.from('menu_items').insert({
          id: itemToSave.id,
          restaurant_id: created.id,
          category_id: categoryToSave.id,
          name: itemToSave.nameAr,
          name_en: itemToSave.nameEn,
          description: itemToSave.descriptionAr,
          description_en: itemToSave.descriptionEn,
          base_price: itemToSave.basePrice,
          image_url: itemToSave.imageUrl,
          is_spicy: itemToSave.isSpicy,
          is_available: itemToSave.isAvailable,
          orders_count: 0,
          sizes: itemToSave.sizes,
          addons: itemToSave.addons,
          badge: itemToSave.badge,
          station_id: kitchenSt?.id || null,
          sort_order: itemToSave.sortOrder,
        });
      }

      return { ok: true };
    },
    [lang],
  );

  const buildRestaurantBootstrap = useCallback(
    (input: CreateRestaurantInput, ownerUid: string) => {
      const restId = generateUuid();
      const rawSlug = input.slug
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '');
      const cleanSlug = rawSlug || `rest-${Date.now().toString().slice(-5)}`;

      const created: Restaurant = {
        id: restId,
        ownerId: ownerUid,
        ownerEmail: input.ownerEmail,
        slug: cleanSlug,
        nameAr: input.nameAr,
        nameEn: input.nameEn,
        taglineAr: 'تجربة طعام رقمية متكاملة',
        taglineEn: 'Signature Digital Dining Experience',
        whatsappNumber: input.whatsappNumber,
        logoUrl: '/assets/aistudio/soufra_QR_logo_3920b39d.png',
        activeTheme: input.activeTheme,
        primaryColor: '#D4AF37',
        colorMode: 'auto',
        menuColumns: 2,
        taxRate: 14,
        serviceCharge: 12,
        currency: 'EGP',
        isOpen: true,
        isSuspended: false,
        whatsappConfig: {
          provider: 'wa_link',
          sharePhone: input.whatsappNumber,
          includeOrderLink: true,
          includeItemDetails: true,
        },
      };

      const stationsToSave: PrepStation[] = [
        {
          id: generateUuid(),
          restaurantId: restId,
          stationKey: 'kitchen',
          nameAr: 'المطبخ الرئيسي',
          nameEn: 'Main Kitchen',
          color: '#0F766E',
          screenType: 'prep',
          isActive: true,
          showPrices: false,
          thermalPrintMode: 'auto',
          paperWidth: 80,
          overdueAlertMinutes: 15,
          sortOrder: 1,
        },
        {
          id: generateUuid(),
          restaurantId: restId,
          stationKey: 'bar',
          nameAr: 'البار والمشروبات',
          nameEn: 'Drinks Bar',
          color: '#1D4ED8',
          screenType: 'prep',
          isActive: true,
          showPrices: true,
          thermalPrintMode: 'auto',
          paperWidth: 58,
          overdueAlertMinutes: 8,
          sortOrder: 2,
        },
      ];

      const hallId = generateUuid();
      const hallToSave: Hall = {
        id: hallId,
        restaurantId: restId,
        nameAr: 'الصالة الرئيسية',
        nameEn: 'Main Hall',
        hallType: 'indoor',
        sortOrder: 1,
      };

      const tableToSave: RestaurantTable = {
        id: generateUuid(),
        restaurantId: restId,
        hallId,
        hallNameAr: 'الصالة الرئيسية',
        hallNameEn: 'Main Hall',
        tableNumber: 'T-01',
        seats: 4,
        status: 'empty',
        qrStyle: { dotStyle: 'rounded', cornerStyle: 'extra-rounded', fgColor: '#14285A', bgColor: '#FFFFFF', includeLogo: true },
      };

      const ownerStaffToSave: StaffMember = {
        id: generateUuid(),
        restaurantId: restId,
        name: input.ownerEmail.split('@')[0] || 'Owner',
        username: input.ownerEmail.split('@')[0] || 'owner',
        email: input.ownerEmail,
        phone: input.whatsappNumber,
        role: 'owner',
        jobTitleAr: 'مالك المطعم (صلاحيات كاملة)',
        jobTitleEn: 'Restaurant Owner (Full Access)',
        allowedStations: ['kitchen', 'bar'],
        allowedScreens: ['cashier', 'hall_manager', 'kitchen', 'staff_management', 'menu_editor', 'shift_reports'],
        permissions: { ...FULL_PERMISSIONS },
        isActive: true,
        suspendedType: '',
        lastLoginAt: new Date().toISOString(),
      };

      const catId = generateUuid();
      const categoryToSave: Category = {
        id: catId,
        restaurantId: restId,
        nameAr: 'الأطباق المميزة',
        nameEn: 'Signature Dishes',
        stationKey: 'kitchen',
        sortOrder: 1,
      };

      const itemToSave: MenuItem | null =
        input.initialDishNameAr || input.initialDishNameEn
          ? {
              id: generateUuid(),
              restaurantId: restId,
              categoryId: catId,
              nameAr: input.initialDishNameAr || input.initialDishNameEn || 'طبق مميز',
              nameEn: input.initialDishNameEn || input.initialDishNameAr || 'Signature Dish',
              descriptionAr: 'معد طازجاً حسب طلبك.',
              descriptionEn: 'Prepared fresh to order.',
              basePrice: input.initialDishPrice || 250,
              imageUrl: '/src/assets/images/dish_wagyu_steak_1795708400681.jpg',
              isSpicy: false,
              isAvailable: true,
              ordersCount: 0,
              sizes: [],
              addons: [],
              badge: 'chef_choice',
              stationKey: 'kitchen',
              sortOrder: 1,
            }
          : null;

      return {
        created,
        stationsToSave,
        hallToSave,
        tableToSave,
        ownerStaffToSave,
        categoryToSave,
        itemToSave,
      };
    },
    [],
  );

  const applyBootstrapToState = useCallback(
    (bundle: ReturnType<typeof buildRestaurantBootstrap>) => {
      setRestaurants((prev) => [bundle.created, ...prev]);
      setAllStations((prev) => [...prev, ...bundle.stationsToSave]);
      setAllHalls((prev) => [...prev, bundle.hallToSave]);
      setAllTables((prev) => [...prev, bundle.tableToSave]);
      setAllStaff((prev) => [...prev, bundle.ownerStaffToSave]);
      setAllCategories((prev) => [...prev, bundle.categoryToSave]);
      if (bundle.itemToSave) {
        setAllMenuItems((prev) => [...prev, bundle.itemToSave!]);
      }
    },
    [],
  );

  const createRestaurant = useCallback(
    (input: CreateRestaurantInput) => {
      const uid = authUserId || generateUuid();
      const bundle = buildRestaurantBootstrap(input, uid);
      applyBootstrapToState(bundle);
      if (supabase && authUserId) {
        void persistRestaurantBootstrap(
          authUserId,
          bundle.created,
          bundle.stationsToSave,
          bundle.hallToSave,
          bundle.tableToSave,
          bundle.ownerStaffToSave,
          bundle.categoryToSave,
          bundle.itemToSave,
        );
      }
      return bundle.created;
    },
    [applyBootstrapToState, authUserId, buildRestaurantBootstrap, persistRestaurantBootstrap],
  );

  const registerNewRestaurantOwner = useCallback(
    async (input: RegisterRestaurantOwnerInput) => {
      let resolvedEmail = input.email.trim();
      let resolvedUid = authUserId;

      if (supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        const existingUser = sessionData.session?.user;

        if ((input.useExistingSession || existingUser) && existingUser) {
          resolvedUid = existingUser.id;
          resolvedEmail = existingUser.email || resolvedEmail;
        } else if (input.authMode === 'signin') {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: resolvedEmail,
            password: input.password,
          });
          if (error) return { ok: false, error: translateAuthError(error.message, lang) };
          resolvedUid = data.user?.id || null;
          resolvedEmail = data.user?.email || resolvedEmail;
        } else {
          const { data, error } = await supabase.auth.signUp({
            email: resolvedEmail,
            password: input.password,
            options: {
              data: { display_name: input.ownerName || resolvedEmail.split('@')[0], full_name: input.ownerName },
              emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
            },
          });

          if (error) {
            const msgLower = error.message.toLowerCase();
            if (msgLower.includes('already registered') || msgLower.includes('already exists')) {
              const signInTry = await supabase.auth.signInWithPassword({
                email: resolvedEmail,
                password: input.password,
              });
              if (signInTry.error) {
                return {
                  ok: false,
                  error:
                    lang === 'en'
                      ? 'This email is already registered, and the password did not match. Sign in or use a different email.'
                      : 'هذا البريد مسجل بالفعل وكلمة المرور غير مطابقة. سجّل الدخول بحسابك أو استخدم بريداً آخر.',
                };
              }
              resolvedUid = signInTry.data.user?.id || null;
              resolvedEmail = signInTry.data.user?.email || resolvedEmail;
            } else {
              return { ok: false, error: translateAuthError(error.message, lang) };
            }
          } else if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
            const signInTry = await supabase.auth.signInWithPassword({
              email: resolvedEmail,
              password: input.password,
            });
            if (signInTry.error) {
              return {
                ok: false,
                error:
                  lang === 'en'
                    ? 'This email is already registered. Please enter the correct password or sign in via Google.'
                    : 'هذا البريد مسجل بالفعل. أدخل كلمة المرور الصحيحة أو سجّل الدخول بجوجل.',
              };
            }
            resolvedUid = signInTry.data.user?.id || null;
            resolvedEmail = signInTry.data.user?.email || resolvedEmail;
          } else if (!data.session) {
            try {
              localStorage.setItem(
                'soufra_pending_restaurant_draft',
                JSON.stringify({
                  nameAr: input.nameAr,
                  nameEn: input.nameEn,
                  slug: input.slug,
                  whatsappNumber: input.whatsappNumber,
                  activeTheme: input.activeTheme,
                }),
              );
            } catch {
              // ignore storage errors
            }
            return {
              ok: false,
              needsEmailConfirm: true,
              error:
                lang === 'en'
                  ? 'Account created! Please open the confirmation email sent to your inbox, verify it, then sign in to finish creating your restaurant.'
                  : 'تم إنشاء حسابك وإرسال رسالة تأكيد على بريدك الإلكتروني. اضغط رابط التأكيد في البريد ثم سجّل دخولك لاستكمال إنشاء المطعم.',
            };
          } else {
            resolvedUid = data.user?.id || null;
            resolvedEmail = data.user?.email || resolvedEmail;
          }
        }
      }

      const finalUid = resolvedUid || generateUuid();
      const bundle = buildRestaurantBootstrap(
        {
          nameAr: input.nameAr,
          nameEn: input.nameEn || input.nameAr,
          slug: input.slug,
          ownerEmail: resolvedEmail,
          whatsappNumber: input.whatsappNumber,
          activeTheme: input.activeTheme,
          initialDishNameAr: 'طبق افتتاحي مميز',
          initialDishNameEn: 'House Signature Dish',
          initialDishPrice: 220,
        },
        finalUid,
      );

      if (supabase && resolvedUid) {
        const dbRes = await persistRestaurantBootstrap(
          resolvedUid,
          bundle.created,
          bundle.stationsToSave,
          bundle.hallToSave,
          bundle.tableToSave,
          bundle.ownerStaffToSave,
          bundle.categoryToSave,
          bundle.itemToSave,
        );
        if (!dbRes.ok) {
          return { ok: false, error: dbRes.error || 'Could not save restaurant to database.' };
        }
      }

      applyBootstrapToState(bundle);
      setActiveStaffUserId(null);
      setAuthUserId(resolvedUid || null);
      setAuthEmail(resolvedEmail);
      setIsAuthenticated(true);
      setAuthError('');
      setRoleMode(isSuperAdminEmail(resolvedEmail) ? 'superadmin' : 'owner');
      setActiveRestaurantId(bundle.created.id);

      try {
        localStorage.removeItem('soufra_pending_restaurant_draft');
        localStorage.removeItem('soufra_oauth_intent');
      } catch {
        // ignore storage errors
      }

      return { ok: true, restaurant: bundle.created };
    },
    [applyBootstrapToState, authUserId, buildRestaurantBootstrap, lang, persistRestaurantBootstrap],
  );

  const loginStaffWithUsername = useCallback(
    (restaurantSlug: string, username: string, password: string) => {
      const targetRest =
        restaurants.find((r) => r.slug.toLowerCase() === restaurantSlug.trim().toLowerCase()) ||
        activeRestaurant;
      const member = allStaff.find(
        (s) =>
          s.restaurantId === targetRest.id &&
          s.username.toLowerCase() === username.trim().toLowerCase(),
      );
      if (!member) {
        return {
          ok: false,
          error: lang === 'en' ? 'Username not found in this restaurant.' : 'اسم المستخدم غير موجود في هذا المطعم.',
        };
      }
      if (!member.isActive) {
        return {
          ok: false,
          error: lang === 'en' ? 'This staff account is suspended.' : 'تم إيقاف هذا الحساب من قبل إدارة المطعم.',
        };
      }
      const expectedPassword = member.tempPassword || '123456';
      if (password !== expectedPassword) {
        return {
          ok: false,
          error: lang === 'en' ? 'Incorrect password.' : 'كلمة المرور غير صحيحة.',
        };
      }

      setActiveRestaurantId(targetRest.id);
      setActiveStaffUserId(member.id);
      setAuthEmail(member.email || `${member.username}@${targetRest.slug}`);
      setIsAuthenticated(true);
      setRoleMode(
        member.role === 'manager'
          ? 'manager'
          : member.role === 'cashier'
            ? 'cashier'
            : member.role === 'captain'
              ? 'captain'
              : 'station_staff',
      );
      return {
        ok: true,
        staff: member,
        mustChangePassword: Boolean(member.mustChangePassword),
      };
    },
    [activeRestaurant, allStaff, lang, restaurants],
  );

  const changeStaffPassword = useCallback((staffId: string, newPassword: string) => {
    setAllStaff((prev) =>
      prev.map((s) =>
        s.id === staffId ? { ...s, tempPassword: newPassword, mustChangePassword: false } : s,
      ),
    );
  }, []);

  const updateThemeSettings = useCallback(
    (theme: BuiltinThemeId, primaryColor: string, colorMode: MenuColorMode, menuColumns: 1 | 2 | 3) => {
      updateRestaurant(activeRestaurant.id, { activeTheme: theme, primaryColor, colorMode, menuColumns });
    },
    [activeRestaurant.id, updateRestaurant],
  );

  const updateWhatsappConfig = useCallback(
    (patch: Partial<WhatsAppConfig>) => {
      updateRestaurant(activeRestaurant.id, {
        whatsappConfig: { ...activeRestaurant.whatsappConfig, ...patch },
      });
    },
    [activeRestaurant.id, activeRestaurant.whatsappConfig, updateRestaurant],
  );

  // Dynamic Prep Stations (Screens) CRUD
  const addPrepStation = useCallback(
    (station: Omit<PrepStation, 'id' | 'restaurantId' | 'sortOrder'>) => {
      const created: PrepStation = {
        ...station,
        id: isUuid(activeRestaurant.id) ? generateUuid() : `st_${Date.now()}`,
        restaurantId: activeRestaurant.id,
        sortOrder: stations.length + 1,
      };
      setAllStations((prev) => [...prev, created]);
      if (supabase && isUuid(activeRestaurant.id)) {
        supabase
          .from('prep_stations')
          .insert({
            id: created.id,
            restaurant_id: activeRestaurant.id,
            station_key: created.stationKey,
            name: created.nameAr,
            name_en: created.nameEn,
            color: created.color,
            screen_type: created.screenType,
            is_active: created.isActive,
            show_prices: created.showPrices,
            thermal_print_mode: created.thermalPrintMode,
            printer_profile: { transport: 'browser', paperWidth: created.paperWidth },
            overdue_alert_minutes: created.overdueAlertMinutes,
            sort_order: created.sortOrder,
          })
          .then(() => {});
      }
      return created;
    },
    [activeRestaurant.id, stations.length],
  );

  const updatePrepStation = useCallback((stationId: string, patch: Partial<PrepStation>) => {
    setAllStations((prev) => prev.map((s) => (s.id === stationId ? { ...s, ...patch } : s)));
    if (supabase && isUuid(stationId)) {
      const dbPatch: Record<string, any> = {};
      if (patch.nameAr !== undefined) dbPatch.name = patch.nameAr;
      if (patch.nameEn !== undefined) dbPatch.name_en = patch.nameEn;
      if (patch.color !== undefined) dbPatch.color = patch.color;
      if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;
      if (patch.showPrices !== undefined) dbPatch.show_prices = patch.showPrices;
      if (patch.thermalPrintMode !== undefined) dbPatch.thermal_print_mode = patch.thermalPrintMode;
      if (patch.overdueAlertMinutes !== undefined) dbPatch.overdue_alert_minutes = patch.overdueAlertMinutes;
      if (Object.keys(dbPatch).length > 0) {
        supabase.from('prep_stations').update(dbPatch).eq('id', stationId).then(() => {});
      }
    }
  }, []);

  const deletePrepStation = useCallback((stationId: string) => {
    setAllStations((prev) => prev.filter((s) => s.id !== stationId));
    if (supabase && isUuid(stationId)) {
      supabase.from('prep_stations').delete().eq('id', stationId).then(() => {});
    }
  }, []);

  const addCategory = useCallback(
    (cat: Omit<Category, 'id' | 'restaurantId'>) => {
      const id = isUuid(activeRestaurant.id) ? generateUuid() : `cat_${Date.now()}`;
      setAllCategories((prev) => [...prev, { ...cat, id, restaurantId: activeRestaurant.id }]);
      if (supabase && isUuid(activeRestaurant.id)) {
        const st = stations.find((s) => s.stationKey === cat.stationKey);
        supabase
          .from('menu_categories')
          .insert({
            id,
            restaurant_id: activeRestaurant.id,
            name: cat.nameAr,
            name_en: cat.nameEn,
            station_id: st && isUuid(st.id) ? st.id : null,
            sort_order: cat.sortOrder,
          })
          .then(() => {});
      }
    },
    [activeRestaurant.id, stations],
  );

  const addMenuItem = useCallback(
    (item: Omit<MenuItem, 'id' | 'restaurantId' | 'ordersCount'>) => {
      const id = isUuid(activeRestaurant.id) ? generateUuid() : `item_${Date.now()}`;
      setAllMenuItems((prev) => [
        ...prev,
        { ...item, id, restaurantId: activeRestaurant.id, ordersCount: 0 },
      ]);
      if (supabase && isUuid(activeRestaurant.id) && isUuid(item.categoryId)) {
        const st = stations.find((s) => s.stationKey === item.stationKey);
        supabase
          .from('menu_items')
          .insert({
            id,
            restaurant_id: activeRestaurant.id,
            category_id: item.categoryId,
            name: item.nameAr,
            name_en: item.nameEn,
            description: item.descriptionAr,
            description_en: item.descriptionEn,
            base_price: item.basePrice,
            image_url: item.imageUrl,
            is_spicy: item.isSpicy,
            is_available: item.isAvailable,
            orders_count: 0,
            sizes: item.sizes,
            addons: item.addons,
            badge: item.badge,
            station_id: st && isUuid(st.id) ? st.id : null,
            sort_order: item.sortOrder,
          })
          .then(() => {});
      }
    },
    [activeRestaurant.id, stations],
  );

  const toggleItemAvailability = useCallback((itemId: string) => {
    setAllMenuItems((prev) =>
      prev.map((m) => {
        if (m.id !== itemId) return m;
        const nextAvail = !m.isAvailable;
        if (supabase && isUuid(itemId)) {
          supabase.from('menu_items').update({ is_available: nextAvail }).eq('id', itemId).then(() => {});
        }
        return { ...m, isAvailable: nextAvail };
      }),
    );
  }, []);

  const updateItemStation = useCallback(
    (itemId: string, stationKey: string) => {
      setAllMenuItems((prev) =>
        prev.map((m) => (m.id === itemId ? { ...m, stationKey } : m)),
      );
      if (supabase && isUuid(itemId)) {
        const st = stations.find((s) => s.stationKey === stationKey);
        if (st && isUuid(st.id)) {
          supabase.from('menu_items').update({ station_id: st.id }).eq('id', itemId).then(() => {});
        }
      }
    },
    [stations],
  );

  const addTable = useCallback(
    (input: { hallId: string; tableNumber: string; seats: number }) => {
      const hall = allHalls.find((h) => h.id === input.hallId) || halls[0];
      const id = isUuid(activeRestaurant.id) ? generateUuid() : `tbl_${Date.now()}`;
      const qrStyle: QrStyleConfig = {
        dotStyle: 'rounded',
        cornerStyle: 'extra-rounded',
        fgColor: '#0F172A',
        bgColor: '#FFFFFF',
        includeLogo: true,
      };
      setAllTables((prev) => [
        ...prev,
        {
          id,
          restaurantId: activeRestaurant.id,
          hallId: hall?.id || 'hall_default',
          hallNameAr: hall?.nameAr || 'الصالة الرئيسية',
          hallNameEn: hall?.nameEn || 'Main Dining',
          tableNumber: input.tableNumber,
          seats: input.seats,
          status: 'empty',
          qrStyle,
        },
      ]);
      if (supabase && isUuid(activeRestaurant.id)) {
        supabase
          .from('restaurant_tables')
          .insert({
            id,
            restaurant_id: activeRestaurant.id,
            hall_id: hall && isUuid(hall.id) ? hall.id : null,
            table_number: input.tableNumber,
            seats: input.seats,
            status: 'empty',
            qr_style_config: qrStyle,
          })
          .then(() => {});
      }
    },
    [activeRestaurant.id, allHalls, halls],
  );

  const updateTableQrStyle = useCallback((tableId: string, style: QrStyleConfig) => {
    setAllTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, qrStyle: style } : t)));
    if (supabase && isUuid(tableId)) {
      supabase.from('restaurant_tables').update({ qr_style_config: style }).eq('id', tableId).then(() => {});
    }
  }, []);

  const updateTableStatus = useCallback((tableId: string, status: RestaurantTable['status']) => {
    setAllTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, status } : t)));
  }, []);

  const addStaffMember = useCallback(
    (member: Omit<StaffMember, 'id' | 'restaurantId' | 'lastLoginAt'>) => {
      const isOwnerRole = member.role === 'owner';
      const created: StaffMember = {
        ...member,
        permissions: isOwnerRole ? { ...FULL_PERMISSIONS } : member.permissions,
        inviteCode: member.inviteCode || `INV-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        mustChangePassword: member.mustChangePassword ?? true,
        id: `stf_${Date.now()}`,
        restaurantId: activeRestaurant.id,
        lastLoginAt: new Date().toISOString(),
      };
      setAllStaff((prev) => [...prev, created]);
      return created;
    },
    [activeRestaurant.id],
  );

  // Owner can customize permissions for ALL staff INCLUDING General Manager! Only Owner itself stays full access.
  const toggleStaffPermission = useCallback(
    (staffId: string, key: keyof StaffMember['permissions']) => {
      setAllStaff((prev) =>
        prev.map((s) => {
          if (s.id !== staffId) return s;
          if (s.role === 'owner') return s;
          return { ...s, permissions: { ...s.permissions, [key]: !s.permissions[key] } };
        }),
      );
    },
    [],
  );

  const toggleStaffScreen = useCallback((staffId: string, screenKey: string) => {
    setAllStaff((prev) =>
      prev.map((s) => {
        if (s.id !== staffId) return s;
        if (s.role === 'owner') return s;
        const exists = s.allowedScreens.includes(screenKey);
        const nextScreens = exists
          ? s.allowedScreens.filter((k) => k !== screenKey)
          : [...s.allowedScreens, screenKey];
        const stationName = screenKey.startsWith('station:') ? screenKey.replace('station:', '') : '';
        const nextStations = stationName
          ? exists
            ? s.allowedStations.filter((st) => st !== stationName)
            : Array.from(new Set([...s.allowedStations, stationName]))
          : s.allowedStations;
        return { ...s, allowedScreens: nextScreens, allowedStations: nextStations };
      }),
    );
  }, []);

  const toggleStaffSuspension = useCallback((staffId: string) => {
    setAllStaff((prev) =>
      prev.map((s) =>
        s.id === staffId
          ? {
              ...s,
              isActive: !s.isActive,
              suspendedType: s.isActive ? 'indefinite' : '',
            }
          : s,
      ),
    );
  }, []);

  const sendWhatsAppMessage = useCallback(
    async (params: {
      restaurantId?: string;
      order?: Order;
      phone: string;
      recipientName: string;
      messageType: WhatsAppMessageType;
      body: string;
      status?: WhatsAppMessage['status'];
    }) => {
      const targetRestId = params.restaurantId || activeRestaurant.id;
      const shareUrl = buildWhatsAppShareUrl(params.phone, params.body);

      const newMsg: WhatsAppMessage = {
        id: `wa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        restaurantId: targetRestId,
        orderId: params.order?.id,
        orderNumber: params.order?.orderNumber,
        provider: 'wa_link',
        direction: 'outbound',
        messageType: params.messageType,
        recipientPhone: params.phone,
        recipientName: params.recipientName,
        body: params.body,
        shareUrl,
        status: params.status || 'opened',
        sentAt: new Date().toISOString(),
      };
      setAllWhatsappMessages((prev) => [newMsg, ...prev]);
      return newMsg;
    },
    [activeRestaurant.id],
  );

  const enqueueThermalPrintJob = useCallback(
    (
      order: Order,
      stationKey: string,
      transport: PrinterTransport = 'browser',
      paperWidth: 58 | 80 = 80,
    ) => {
      const st = allStations.find(
        (s) => s.restaurantId === order.restaurantId && s.stationKey === stationKey,
      );
      const job: ThermalPrintJob = {
        id: `pj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        restaurantId: order.restaurantId,
        orderId: order.id,
        orderNumber: order.orderNumber,
        stationKey,
        stationNameAr: stationKey === 'cashier' ? 'شيك الكاشير' : st?.nameAr || stationKey,
        stationNameEn: stationKey === 'cashier' ? 'Cashier Receipt' : st?.nameEn || stationKey,
        transport,
        paperWidth,
        status: 'queued',
        createdAt: new Date().toISOString(),
      };
      setAllPrintJobs((prev) => [job, ...prev]);
      return job;
    },
    [allStations],
  );

  const markPrintJobPrinted = useCallback((jobId: string) => {
    setAllPrintJobs((prev) =>
      prev.map((j) =>
        j.id === jobId ? { ...j, status: 'printed', printedAt: new Date().toISOString() } : j,
      ),
    );
  }, []);

  const submitOrder = useCallback(
    async (input: SubmitOrderInput) => {
      const rest = restaurants.find((r) => r.id === input.restaurantId) || activeRestaurant;
      const restStations = allStations.filter((s) => s.restaurantId === rest.id);
      const orderId = `ord_${Date.now()}`;
      const orderNumber = `SF-${Math.floor(1050 + Math.random() * 8900)}`;

      const orderItems: OrderItem[] = input.items.map((entry, idx) => {
        const st = restStations.find((s) => s.stationKey === entry.menuItem.stationKey);
        return {
          id: `oi_${Date.now()}_${idx}`,
          orderId,
          menuItemId: entry.menuItem.id,
          nameAr: entry.menuItem.nameAr,
          nameEn: entry.menuItem.nameEn,
          sizeName: entry.sizeName,
          addonNames: entry.addonNames,
          quantity: entry.quantity,
          unitPrice: entry.unitPrice,
          lineTotal: entry.unitPrice * entry.quantity,
          notes: entry.notes,
          stationKey: entry.menuItem.stationKey,
          stationNameAr: st?.nameAr || 'المطبخ الرئيسي',
          stationNameEn: st?.nameEn || 'Main Kitchen',
          prepState: 'pending',
        };
      });

      const subtotal = orderItems.reduce((sum, i) => sum + i.lineTotal, 0);
      const serviceCharge =
        input.orderType === 'dine_in' ? Number(((subtotal * rest.serviceCharge) / 100).toFixed(2)) : 0;
      const taxAmount = Number(((subtotal * rest.taxRate) / 100).toFixed(2));
      const total = Number((subtotal + serviceCharge + taxAmount).toFixed(2));

      const newOrder: Order = {
        id: orderId,
        restaurantId: rest.id,
        orderNumber,
        customerName: input.customerName || (lang === 'ar' ? 'ضيف الطاولة' : 'Table Guest'),
        customerPhone: input.customerPhone || rest.whatsappNumber,
        orderType: input.orderType,
        hallName: input.hallName,
        tableNumber: input.tableNumber,
        deliveryAddress: input.deliveryAddress,
        notes: input.notes,
        items: orderItems,
        subtotal,
        serviceCharge,
        taxAmount,
        discountAmount: 0,
        total,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      setAllOrders((prev) => [newOrder, ...prev]);

      const uniqueStations = Array.from(new Set(orderItems.map((i) => i.stationKey)));
      for (const sk of uniqueStations) {
        const st = restStations.find((s) => s.stationKey === sk);
        if (!st || st.thermalPrintMode !== 'off') {
          enqueueThermalPrintJob(newOrder, sk, 'browser', st?.paperWidth || 80);
        }
      }

      const targetPhone = rest.whatsappConfig.sharePhone || rest.whatsappNumber || newOrder.customerPhone;
      if (targetPhone) {
        const body = buildWhatsAppReceiptText(rest, newOrder, lang);
        await sendWhatsAppMessage({
          restaurantId: rest.id,
          order: newOrder,
          phone: targetPhone,
          recipientName: newOrder.customerName,
          messageType: 'order_share',
          body,
          status: 'prepared',
        });
      }

      return newOrder;
    },
    [activeRestaurant, allStations, enqueueThermalPrintJob, lang, restaurants, sendWhatsAppMessage],
  );

  const advanceOrderItemPrepState = useCallback(
    (orderId: string, orderItemId: string, nextState: ItemPrepState, actorName: string) => {
      setAllOrders((prev) =>
        prev.map((order) => {
          if (order.id !== orderId) return order;
          const updatedItems = order.items.map((item) =>
            item.id === orderItemId ? { ...item, prepState: nextState, updatedByName: actorName } : item,
          );
          const anyPreparing = updatedItems.some((i) => i.prepState === 'preparing');
          const nextOrderStatus =
            order.status === 'completed' || order.status === 'cancelled'
              ? order.status
              : anyPreparing || updatedItems.some((i) => i.prepState === 'ready')
                ? 'preparing'
                : 'pending';
          return { ...order, items: updatedItems, status: nextOrderStatus };
        }),
      );
    },
    [],
  );

  const settleOrder = useCallback((orderId: string, method: PaymentMethod) => {
    setAllOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: 'completed',
              paymentMethod: method,
              items: o.items.map((i) => ({ ...i, prepState: 'served' })),
            }
          : o,
      ),
    );
  }, []);

  const unlockClosedOrderAsSuperAdmin = useCallback(
    (orderId: string) => {
      if (!isSuperAdmin) return;
      setAllOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status: 'preparing', superAdminUnlocked: true } : o,
        ),
      );
    },
    [isSuperAdmin],
  );

  const createServiceCall = useCallback(
    (call: Omit<ServiceCall, 'id' | 'status' | 'createdAt'>) => {
      setAllServiceCalls((prev) => [
        {
          ...call,
          id: `sc_${Date.now()}`,
          status: 'pending',
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    },
    [],
  );

  const resolveServiceCall = useCallback((callId: string) => {
    setAllServiceCalls((prev) =>
      prev.map((c) => (c.id === callId ? { ...c, status: 'resolved' } : c)),
    );
  }, []);

  const togglePlatformPromo = useCallback((promoId: string) => {
    setPlatformPromos((prev) =>
      prev.map((p) => (p.id === promoId ? { ...p, isActive: !p.isActive } : p)),
    );
  }, []);

  const value: AppContextValue = {
    lang,
    isRtl,
    setLang,
    toggleLang,
    darkMode,
    toggleDarkMode,
    supabaseReady: isSupabaseConfigured,
    authUserId,
    authEmail,
    authError,
    clearAuthError,
    isAuthenticated,
    isSuperAdmin,
    roleMode,
    setRoleMode,
    activeStaffUser,
    signInWithSupabase,
    signUpWithSupabase,
    registerNewRestaurantOwner,
    loginStaffWithUsername,
    changeStaffPassword,
    getGoogleOAuthUrl,
    signInWithGoogle,
    signInWithGoogleIdToken,
    signOutSupabase,
    platformConfig,
    updatePlatformConfig,
    demoZeroed,
    toggleZeroDemoData,
    restaurants,
    activeRestaurantId,
    setActiveRestaurantId,
    activeRestaurant,
    stations,
    halls,
    tables,
    staff,
    categories,
    menuItems,
    orders,
    whatsappMessages,
    printJobs,
    serviceCalls,
    platformPromos,
    updateRestaurant,
    createRestaurant,
    updateThemeSettings,
    updateWhatsappConfig,
    addPrepStation,
    updatePrepStation,
    deletePrepStation,
    addCategory,
    addMenuItem,
    toggleItemAvailability,
    updateItemStation,
    addTable,
    updateTableQrStyle,
    updateTableStatus,
    addStaffMember,
    toggleStaffPermission,
    toggleStaffScreen,
    toggleStaffSuspension,
    submitOrder,
    advanceOrderItemPrepState,
    settleOrder,
    unlockClosedOrderAsSuperAdmin,
    sendWhatsAppMessage,
    enqueueThermalPrintJob,
    markPrintJobPrinted,
    createServiceCall,
    resolveServiceCall,
    togglePlatformPromo,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
