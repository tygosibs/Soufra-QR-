import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  FULL_PERMISSIONS,
  INITIAL_CATEGORIES,
  INITIAL_CUSTOMERS,
  INITIAL_DRAWER_EXPENSES,
  INITIAL_HALLS,
  INITIAL_MENU_ITEMS,
  INITIAL_MENU_OFFERS,
  INITIAL_ORDERS,
  INITIAL_PLATFORM_CONFIG,
  INITIAL_PLATFORM_PROMOS,
  INITIAL_PRINT_JOBS,
  INITIAL_RESTAURANTS,
  INITIAL_RESTAURANT_PROMOS,
  INITIAL_SERVICE_CALLS,
  INITIAL_SHIFTS,
  INITIAL_STAFF,
  INITIAL_STATIONS,
  INITIAL_TABLES,
  INITIAL_WHATSAPP_MESSAGES,
} from '../data/seedStore';
import { isPermissionDeniedError, isSupabaseConfigured, isSuperAdminEmail, supabase } from '../lib/supabaseClient';
import {
  buildWhatsAppReceiptText,
  buildWhatsAppShareUrl,
  PrinterTransport,
} from '../lib/thermalPrinter';
import { MENU_THEMES } from '../data/themes';
import {
  AppLang,
  BuiltinThemeId,
  Category,
  CustomerOrderItemSnapshot,
  CustomerProfile,
  DrawerExpense,
  FacilityPrefix,
  FacilityType,
  Hall,
  ItemPrepState,
  MenuColorMode,
  MenuItem,
  MenuOffer,
  Order,
  OrderItem,
  OrderType,
  PaymentMethod,
  PlatformLayoutConfig,
  PlatformPromo,
  PrepStation,
  QrStyleConfig,
  Restaurant,
  RestaurantBranch,
  RestaurantPromoCode,
  RestaurantTable,
  ServiceCall,
  StaffMember,
  ThermalPrintJob,
  WhatsAppConfig,
  WhatsAppMessage,
  WhatsAppMessageType,
  WorkShiftConfig,
  WorkShiftRecord,
} from '../types/soufra';

export type ActiveRoleMode = 'superadmin' | 'owner' | 'manager' | 'cashier' | 'captain' | 'station_staff';

interface SubmitOrderInput {
  restaurantId: string;
  customerName: string;
  customerPhone: string;
  orderType: OrderType;
  branchId?: string;
  branchName?: string;
  hallName?: string;
  tableNumber?: string;
  deliveryAddress?: string;
  notes?: string;
  discountAmount?: number;
  promoCode?: string;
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
  facilityType?: FacilityType;
  mainBranchNameAr?: string;
  mainBranchNameEn?: string;
  mainBranchAddress?: string;
  initialShifts?: WorkShiftConfig[];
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
  facilityType?: FacilityType;
  mainBranchNameAr?: string;
  mainBranchNameEn?: string;
  mainBranchAddress?: string;
  initialShifts?: WorkShiftConfig[];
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
  dbPermissionError: string;
  clearDbPermissionError: () => void;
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
  verifyFacilityByCode: (
    prefix: FacilityPrefix,
    serial: number,
  ) => Promise<{
    ok: boolean;
    restaurant?: Restaurant;
    previewInfo?: {
      id: string;
      slug: string;
      facilityCode: string;
      facilityPrefix: FacilityPrefix;
      facilitySerial: number;
      nameAr: string;
      nameEn: string;
      logoUrl: string;
      branches?: Array<{
        id: string;
        nameAr: string;
        nameEn: string;
        menuSlug?: string;
        isMain: boolean;
        isActive: boolean;
      }>;
    };
    error?: string;
  }>;
  loginStaffWithUsername: (
    restaurantPortalOrSlug: string,
    username: string,
    password: string,
    selectedBranchId?: string,
  ) => Promise<{ ok: boolean; staff?: StaffMember; mustChangePassword?: boolean; error?: string }>;
  changeStaffPassword: (staffId: string, newPassword: string, oldPassword?: string) => void;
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
  customers: CustomerProfile[];
  menuOffers: MenuOffer[];
  restaurantPromos: RestaurantPromoCode[];
  shifts: WorkShiftRecord[];
  drawerExpenses: DrawerExpense[];

  updateRestaurant: (id: string, patch: Partial<Restaurant>) => void;
  createRestaurant: (input: CreateRestaurantInput) => Restaurant;
  addRestaurantBranch: (input: {
    nameAr: string;
    nameEn?: string;
    phone?: string;
    address?: string;
    shifts?: WorkShiftConfig[];
  }) => Promise<RestaurantBranch | null>;
  toggleRestaurantBranch: (branchId: string) => void;
  setActiveBranchId: (branchId: string) => void;
  updateBranchShifts: (branchId: string, shifts: WorkShiftConfig[]) => void;
  checkMenuSlugAvailability: (
    rawSlug: string,
    excludeBranchId?: string,
    excludeRestaurantId?: string,
  ) => Promise<{ available: boolean; normalized: string; reason?: string }>;
  updateRestaurantMenuSlug: (
    restaurantId: string,
    newSlug: string,
  ) => Promise<{ ok: boolean; slug?: string; error?: string }>;
  updateBranchMenuSlug: (
    branchId: string,
    newSlug: string,
  ) => Promise<{ ok: boolean; slug?: string; error?: string }>;
  resolveMenuBySlug: (slug: string) => Promise<{ restaurantId: string; branchId?: string } | null>;
  clearPublicMenuOverride: () => void;
  resetRestaurantTestData: (
    restaurantId: string,
    options?: { clearMenuAndLayout?: boolean },
  ) => Promise<{ ok: boolean; error?: string }>;
  updateThemeSettings: (theme: BuiltinThemeId, primaryColor: string, colorMode: MenuColorMode, menuColumns: 1 | 2 | 3) => void;
  updateWhatsappConfig: (config: Partial<WhatsAppConfig>) => void;

  // Dynamic Kitchen Screens / Stations
  addPrepStation: (station: Omit<PrepStation, 'id' | 'restaurantId' | 'sortOrder'>) => PrepStation;
  updatePrepStation: (stationId: string, patch: Partial<PrepStation>) => void;
  deletePrepStation: (stationId: string) => void;

  // Menu & Routing
  addCategory: (cat: Omit<Category, 'id' | 'restaurantId'>) => void;
  addMenuItem: (item: Omit<MenuItem, 'id' | 'restaurantId' | 'ordersCount'>) => void;
  updateMenuItem: (itemId: string, patch: Partial<MenuItem>) => void;
  toggleItemAvailability: (itemId: string) => void;
  toggleItemBranchAvailability: (itemId: string, branchId: string) => void;
  updateItemStation: (itemId: string, stationKey: string) => void;

  // Halls, Tables & QR
  addHall: (input: { nameAr: string; nameEn?: string; hallType: Hall['hallType']; assignedCaptainName?: string }) => Hall;
  assignHallCaptain: (hallId: string, captainName: string) => void;
  addTable: (input: { hallId: string; tableNumber: string; seats: number }) => void;
  addTablesBatch: (input: {
    hallId: string;
    prefix: string;
    fromNum: number;
    toNum: number;
    skipNumbers?: number[];
    seats: number;
  }) => number;
  updateTableQrStyle: (tableId: string, style: QrStyleConfig) => void;
  updateTableStatus: (tableId: string, status: RestaurantTable['status']) => void;

  // Staff & RBAC
  addStaffMember: (member: Omit<StaffMember, 'id' | 'restaurantId' | 'lastLoginAt'>) => StaffMember;
  toggleStaffPermission: (staffId: string, key: keyof StaffMember['permissions']) => void;
  toggleStaffScreen: (staffId: string, screenKey: string) => void;
  updateStaffBranch: (staffId: string, branchId: string, branchName: string) => void;
  toggleStaffSuspension: (staffId: string) => void;

  // Guest CRM, Offers & Promos
  registerGuestCustomer: (input: {
    restaurantId: string;
    fullName: string;
    phone: string;
    preferredOrderType: OrderType;
    address?: string;
    branchId?: string;
    branchName?: string;
  }) => Promise<CustomerProfile | null>;
  lookupGuestByPhone: (restaurantId: string, phone: string) => Promise<CustomerProfile | null>;
  toggleGuestFavorite: (restaurantId: string, phone: string, itemId: string) => Promise<string[]>;
  addMenuOffer: (offer: Omit<MenuOffer, 'id' | 'restaurantId' | 'sortOrder'>) => MenuOffer;
  toggleMenuOffer: (offerId: string) => void;
  deleteMenuOffer: (offerId: string) => void;
  addRestaurantPromo: (promo: Omit<RestaurantPromoCode, 'id' | 'restaurantId' | 'createdAt'>) => RestaurantPromoCode;
  toggleRestaurantPromo: (promoId: string) => void;
  deleteRestaurantPromo: (promoId: string) => void;

  // Cashier Shifts & Drawer Expenses
  openShift: (input: { cashierName: string; slotName: string; openingFloat: number }) => WorkShiftRecord;
  closeShift: (shiftId: string, actualCash: number) => void;
  addDrawerExpense: (input: { shiftId: string; cashierName: string; amount: number; description: string; note?: string }) => DrawerExpense | null;

  // Orders, Kitchen Routing, Printing & WhatsApp
  submitOrder: (input: SubmitOrderInput) => Promise<Order>;
  advanceOrderItemPrepState: (orderId: string, orderItemId: string, nextState: ItemPrepState, actorName: string) => void;
  settleOrder: (
    orderId: string,
    method: PaymentMethod,
    splitDetails?: { cashAmount?: number; visaAmount?: number },
  ) => void;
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

function withTimeout<T>(promise: PromiseLike<T>, ms: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, ms);
    Promise.resolve(promise).then(
      (res) => {
        window.clearTimeout(timer);
        resolve(res);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      },
    );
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

export function createDefaultWorkShifts(count: 1 | 2 | 3 = 3): WorkShiftConfig[] {
  const presets: WorkShiftConfig[] = [
    { id: 'shift_1', nameAr: 'الوردية الصباحية', nameEn: 'Morning Shift', startTime: '08:00', endTime: '16:00' },
    { id: 'shift_2', nameAr: 'الوردية المسائية', nameEn: 'Evening Shift', startTime: '16:00', endTime: '00:00' },
    { id: 'shift_3', nameAr: 'الوردية الليلية', nameEn: 'Night Shift', startTime: '00:00', endTime: '08:00' },
  ];
  return presets.slice(0, count);
}

function getFacilityPrefix(facilityType: FacilityType): FacilityPrefix {
  if (facilityType === 'cafe') return 'CO';
  if (facilityType === 'restaurant_cafe') return 'RC';
  return 'RE';
}

const RESERVED_MENU_SLUGS = new Set(['api', 'assets', 'm', 'admin', 'kds', 'superadmin', 'login', 'staff']);

export function normalizeMenuSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
}

const EMPTY_RESTAURANT_PLACEHOLDER: Restaurant = {
  id: 'empty_placeholder',
  ownerId: '',
  ownerEmail: '',
  slug: 'new-restaurant',
  facilityType: 'restaurant',
  facilityPrefix: 'RE',
  facilitySerial: 1000,
  facilityCode: 'RE-1000',
  branches: [
    {
      id: 'br_placeholder',
      restaurantId: 'empty_placeholder',
      nameAr: 'الفرع الرئيسي',
      nameEn: 'Main Branch',
      phone: '',
      address: '',
      isMain: true,
      isActive: true,
    },
  ],
  activeBranchId: 'br_placeholder',
  nameAr: 'لم يتم إضافة منشأة بعد',
  nameEn: 'No Establishment Yet',
  taglineAr: 'سجّل منشأتك الأولى للبدء مجاناً',
  taglineEn: 'Register your first establishment to begin',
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
  const [dbPermissionError, setDbPermissionError] = useState<string>('');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [roleMode, setRoleMode] = useState<ActiveRoleMode>('owner');
  const [activeStaffUserId, setActiveStaffUserId] = useState<string | null>(null);
  const [platformConfig, setPlatformConfig] = useState<PlatformLayoutConfig>(INITIAL_PLATFORM_CONFIG);
  const [demoZeroed, setDemoZeroed] = useState<boolean>(initialZeroed);

  const [restaurants, setRestaurants] = useState<Restaurant[]>(initialZeroed ? [] : INITIAL_RESTAURANTS);
  const [placeholderOverride, setPlaceholderOverride] = useState<Partial<Restaurant>>({});
  const [activeRestaurantId, setActiveRestaurantId] = useState<string>(
    initialZeroed ? '' : INITIAL_RESTAURANTS[0].id,
  );
  const [publicMenuRestId, setPublicMenuRestId] = useState<string | null>(null);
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
  const [allCustomers, setAllCustomers] = useState<CustomerProfile[]>(initialZeroed ? [] : INITIAL_CUSTOMERS);
  const [allMenuOffers, setAllMenuOffers] = useState<MenuOffer[]>(initialZeroed ? [] : INITIAL_MENU_OFFERS);
  const [allRestaurantPromos, setAllRestaurantPromos] = useState<RestaurantPromoCode[]>(
    initialZeroed ? [] : INITIAL_RESTAURANT_PROMOS,
  );
  const [allShifts, setAllShifts] = useState<WorkShiftRecord[]>(initialZeroed ? [] : INITIAL_SHIFTS);
  const [allDrawerExpenses, setAllDrawerExpenses] = useState<DrawerExpense[]>(
    initialZeroed ? [] : INITIAL_DRAWER_EXPENSES,
  );

  const loadingRestaurantsRef = useRef<boolean>(false);
  const lastLoadedAtRef = useRef<number>(0);

  const isRtl = lang === 'ar';
  const isSuperAdmin = (isSuperAdminEmail(authEmail) || roleMode === 'superadmin') && !activeStaffUserId;

  const activeStaffUser = useMemo(
    () => (activeStaffUserId ? allStaff.find((s) => s.id === activeStaffUserId) || null : null),
    [activeStaffUserId, allStaff],
  );

  const clearAuthError = useCallback(() => setAuthError(''), []);
  const clearDbPermissionError = useCallback(() => setDbPermissionError(''), []);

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

  const loadRestaurantsFromSupabase = useCallback(async (userId?: string | null, force = false, userEmail?: string | null) => {
    if (!supabase) return;
    const now = Date.now();
    if (loadingRestaurantsRef.current) return;
    if (!force && now - lastLoadedAtRef.current < 2500) return;

    loadingRestaurantsRef.current = true;
    lastLoadedAtRef.current = now;
    try {
      const superAdminViewer = isSuperAdminEmail(userEmail || authEmail);
      const query = supabase
        .from('restaurants')
        .select('*')
        .order('created_at', { ascending: false });

      const { data: restRows, error: restErr } = await withTimeout(
        userId && !superAdminViewer ? query.eq('owner_id', userId) : query,
        10000,
        'Supabase query timed out',
      );

      if (restErr) {
        if (isPermissionDeniedError(restErr.message, restErr.code)) {
          setDbPermissionError(restErr.message);
        }
        return;
      }
      setDbPermissionError('');
      if (!restRows || restRows.length === 0) {
        if (userId && !superAdminViewer) {
          setRestaurants([]);
          setActiveRestaurantId('');
        }
        return;
      }

      const mappedRestaurants: Restaurant[] = restRows.map((r: Record<string, any>, idx: number) => {
        const fType: FacilityType =
          r.facility_type === 'cafe' || r.facility_type === 'restaurant_cafe'
            ? r.facility_type
            : 'restaurant';
        const fPrefix: FacilityPrefix =
          r.facility_prefix === 'CO' || r.facility_prefix === 'RC' || r.facility_prefix === 'RE'
            ? r.facility_prefix
            : getFacilityPrefix(fType);
        const fSerial = Number(r.facility_serial || 1003 + idx);
        const fCode = r.facility_code || `${fPrefix}-${fSerial}`;
        const rawBranches: RestaurantBranch[] = Array.isArray(r.branches) && r.branches.length > 0
          ? r.branches.map((b: Record<string, any>, bIdx: number) => ({
              id: b.id,
              restaurantId: b.restaurantId || r.id,
              nameAr: b.nameAr || 'الفرع الرئيسي',
              nameEn: b.nameEn || b.nameAr || 'Main Branch',
              phone: b.phone || r.whatsapp_number || '',
              address: b.address || '',
              menuSlug:
                normalizeMenuSlug(b.menuSlug || b.menu_slug || '') ||
                (b.isMain || bIdx === 0 ? r.slug : `${r.slug}-${bIdx + 1}`),
              isMain: Boolean(b.isMain),
              isActive: b.isActive ?? true,
              shifts: Array.isArray(b.shifts) && b.shifts.length > 0 ? b.shifts : createDefaultWorkShifts(3),
            }))
          : [
              {
                id: `br_main_${r.id}`,
                restaurantId: r.id,
                nameAr: 'الفرع الرئيسي',
                nameEn: 'Main Branch',
                phone: r.whatsapp_number || '',
                address: '',
                menuSlug: r.slug,
                isMain: true,
                isActive: true,
                shifts: createDefaultWorkShifts(3),
              },
            ];
        return {
          id: r.id,
          ownerId: r.owner_id,
          ownerEmail: r.owner_email || '',
          slug: r.slug,
          facilityType: fType,
          facilityPrefix: fPrefix,
          facilitySerial: fSerial,
          facilityCode: fCode,
          branches: rawBranches,
          activeBranchId: rawBranches[0]?.id,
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
        };
      });

      const dbIds = mappedRestaurants.map((r) => r.id);
      const dbSlugs = new Set(mappedRestaurants.map((r) => r.slug.toLowerCase()));
      const isZeroed = readInitialDemoZeroed();

      // Load branches from restaurant_branches table if present and merge
      try {
        const { data: branchRows } = await supabase
          .from('restaurant_branches')
          .select('*')
          .in('restaurant_id', dbIds);
        if (branchRows && branchRows.length > 0) {
          for (const rest of mappedRestaurants) {
            const matched = branchRows
              .filter((b: Record<string, any>) => b.restaurant_id === rest.id)
              .map((b: Record<string, any>, bIdx: number) => {
                const jsonBranch = rest.branches.find((jb) => jb.id === b.id || (jb.isMain && b.is_main));
                return {
                  id: b.id,
                  restaurantId: b.restaurant_id,
                  nameAr: b.name_ar,
                  nameEn: b.name_en || b.name_ar,
                  phone: b.phone || '',
                  address: b.address || '',
                  menuSlug:
                    normalizeMenuSlug(b.menu_slug || jsonBranch?.menuSlug || '') ||
                    (b.is_main || bIdx === 0 ? rest.slug : `${rest.slug}-${bIdx + 1}`),
                  isMain: Boolean(b.is_main),
                  isActive: b.is_active ?? true,
                  shifts: jsonBranch?.shifts || createDefaultWorkShifts(3),
                };
              });
            if (matched.length > 0) {
              rest.branches = matched;
              rest.activeBranchId = matched[0].id;
            }
          }
        }
      } catch {
        // fallback to jsonb branches
      }

      setRestaurants((prev) => {
        // Preserve any unsaved local preview theme overrides if matching same restaurant
        const prevMap = new Map(prev.map((p) => [p.id, p]));
        const mergedDb = mappedRestaurants.map((m) => {
          const old = prevMap.get(m.id);
          return old?.activeBranchId ? { ...m, activeBranchId: old.activeBranchId } : m;
        });
        const includeDemos = !isZeroed && (!userId || superAdminViewer);
        return [
          ...mergedDb,
          ...(includeDemos ? INITIAL_RESTAURANTS.filter((r) => !dbSlugs.has(r.slug.toLowerCase())) : []),
        ];
      });

      if (userId) {
        const owned = mappedRestaurants.find((r) => r.ownerId === userId);
        setActiveRestaurantId((prev) => {
          if (prev && mappedRestaurants.some((r) => r.id === prev)) return prev;
          return owned?.id || mappedRestaurants[0]?.id || '';
        });
      } else if (mappedRestaurants.length > 0) {
        setActiveRestaurantId((prev) => prev || mappedRestaurants[0].id);
      }

      const [stRes, hallRes, tblRes, catRes, itemRes, stfRes, offRes, promoRes, custRes, shiftRes, expRes, ordRes, oiRes, scRes] = await Promise.all([
        supabase.from('prep_stations').select('*').in('restaurant_id', dbIds),
        supabase.from('halls').select('*').in('restaurant_id', dbIds),
        supabase.from('restaurant_tables').select('*').in('restaurant_id', dbIds),
        supabase.from('menu_categories').select('*').in('restaurant_id', dbIds),
        supabase.from('menu_items').select('*').in('restaurant_id', dbIds),
        userId
          ? supabase.from('staff_members').select('*').in('restaurant_id', dbIds)
          : Promise.resolve({ data: null }),
        supabase.from('menu_offers').select('*').in('restaurant_id', dbIds),
        supabase.from('restaurant_promo_codes').select('*').in('restaurant_id', dbIds),
        userId
          ? supabase.from('customers').select('*').in('restaurant_id', dbIds).order('last_visit_at', { ascending: false })
          : Promise.resolve({ data: null }),
        userId
          ? supabase.from('shifts').select('*').in('restaurant_id', dbIds).order('started_at', { ascending: false })
          : Promise.resolve({ data: null }),
        userId
          ? supabase.from('drawer_expenses').select('*').in('restaurant_id', dbIds).order('created_at', { ascending: false })
          : Promise.resolve({ data: null }),
        userId
          ? supabase.from('orders').select('*').in('restaurant_id', dbIds).order('created_at', { ascending: false }).limit(200)
          : Promise.resolve({ data: null }),
        userId
          ? supabase.from('order_items').select('*').in('restaurant_id', dbIds)
          : Promise.resolve({ data: null }),
        userId
          ? supabase.from('service_calls').select('*').in('restaurant_id', dbIds).order('created_at', { ascending: false })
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
        disabledBranchIds: Array.isArray(m.disabled_branch_ids) ? m.disabled_branch_ids : [],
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
        branchId: s.branch_id || undefined,
        branchName: s.branch_name || undefined,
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

      const mappedOffers: MenuOffer[] = (offRes.data || []).map((o: Record<string, any>) => ({
        id: o.id,
        restaurantId: o.restaurant_id,
        titleAr: o.title,
        titleEn: o.title_en || o.title,
        subtitleAr: o.subtitle || '',
        subtitleEn: o.subtitle_en || o.subtitle || '',
        placement: o.placement || 'top',
        animation: o.animation || 'marquee',
        bgColor: o.bg_color || '#B45309',
        textColor: o.text_color || '#FFFFFF',
        promoCode: o.promo_code || '',
        discountPercent: Number(o.discount_percent || 0),
        isActive: o.is_active ?? true,
        sortOrder: Number(o.sort_order ?? 0),
      }));
      if (mappedOffers.length > 0) {
        setAllMenuOffers([
          ...mappedOffers,
          ...INITIAL_MENU_OFFERS.filter((o) => !dbIds.includes(o.restaurantId)),
        ]);
      }

      const mappedPromos: RestaurantPromoCode[] = (promoRes.data || []).map((p: Record<string, any>) => ({
        id: p.id,
        restaurantId: p.restaurant_id,
        code: p.code,
        promoType: p.promo_type || 'percent',
        value: Number(p.value || 0),
        minOrder: Number(p.min_order || 0),
        isActive: p.is_active ?? true,
        createdAt: p.created_at || new Date().toISOString(),
      }));
      if (mappedPromos.length > 0) {
        setAllRestaurantPromos([
          ...mappedPromos,
          ...INITIAL_RESTAURANT_PROMOS.filter((p) => !dbIds.includes(p.restaurantId)),
        ]);
      }

      const mappedCustomers: CustomerProfile[] = (custRes.data || []).map((c: Record<string, any>) => ({
        id: c.id,
        restaurantId: c.restaurant_id,
        fullName: c.full_name,
        phone: c.phone,
        preferredOrderType: c.preferred_order_type || 'dine_in',
        branchId: c.branch_id || undefined,
        branchName: c.branch_name || undefined,
        address: c.address || '',
        totalOrders: Number(c.total_orders || 0),
        firstOrderDiscountUsed: Boolean(c.first_order_discount_used),
        favoriteItemIds: Array.isArray(c.favorite_item_ids) ? c.favorite_item_ids : [],
        lastOrderItems: Array.isArray(c.last_order_items) ? c.last_order_items : [],
        lastVisitAt: c.last_visit_at || c.created_at || new Date().toISOString(),
        createdAt: c.created_at || new Date().toISOString(),
      }));
      if (mappedCustomers.length > 0) {
        setAllCustomers([
          ...mappedCustomers,
          ...INITIAL_CUSTOMERS.filter((c) => !dbIds.includes(c.restaurantId)),
        ]);
      }

      const mappedShifts: WorkShiftRecord[] = (shiftRes.data || []).map((sh: Record<string, any>) => ({
        id: sh.id,
        restaurantId: sh.restaurant_id,
        cashierName: sh.cashier_name,
        slotName: sh.slot_name || 'الوردية الحالية',
        openingFloat: Number(sh.opening_float || 0),
        cashSales: Number(sh.cash_sales || 0),
        visaSales: Number(sh.visa_sales || 0),
        expensesTotal: Number(sh.expenses_total || 0),
        expectedCash: Number(sh.expected_cash || 0),
        actualCash: sh.actual_cash !== null && sh.actual_cash !== undefined ? Number(sh.actual_cash) : undefined,
        variance: sh.variance !== null && sh.variance !== undefined ? Number(sh.variance) : undefined,
        status: sh.status === 'closed' ? 'closed' : 'open',
        startedAt: sh.started_at || sh.created_at,
        endedAt: sh.ended_at || undefined,
      }));
      if (mappedShifts.length > 0) {
        setAllShifts([
          ...mappedShifts,
          ...INITIAL_SHIFTS.filter((sh) => !dbIds.includes(sh.restaurantId)),
        ]);
      }

      const mappedExpenses: DrawerExpense[] = (expRes.data || []).map((ex: Record<string, any>) => ({
        id: ex.id,
        restaurantId: ex.restaurant_id,
        shiftId: ex.shift_id,
        cashierName: ex.cashier_name,
        amount: Number(ex.amount || 0),
        description: ex.description,
        note: ex.note || '',
        createdAt: ex.created_at,
      }));
      if (mappedExpenses.length > 0) {
        setAllDrawerExpenses([
          ...mappedExpenses,
          ...INITIAL_DRAWER_EXPENSES.filter((ex) => !dbIds.includes(ex.restaurantId)),
        ]);
      }

      const mappedOrderItemsByOrder = new Map<string, OrderItem[]>();
      for (const oi of oiRes.data || []) {
        const list = mappedOrderItemsByOrder.get(oi.order_id) || [];
        list.push({
          id: oi.id,
          orderId: oi.order_id,
          menuItemId: oi.menu_item_id || '',
          nameAr: oi.item_name,
          nameEn: oi.item_name_en || oi.item_name,
          sizeName: oi.size_name || undefined,
          addonNames: Array.isArray(oi.addon_names) ? oi.addon_names : [],
          quantity: Number(oi.quantity || 1),
          unitPrice: Number(oi.unit_price || 0),
          lineTotal: Number(oi.line_total || 0),
          notes: oi.notes || undefined,
          stationKey: oi.station_key || 'kitchen',
          stationNameAr: oi.station_name || 'المطبخ',
          stationNameEn: oi.station_name || 'Kitchen',
          prepState: oi.prep_state || 'pending',
          updatedByName: oi.updated_by_name || undefined,
        });
        mappedOrderItemsByOrder.set(oi.order_id, list);
      }

      const mappedOrders: Order[] = (ordRes.data || []).map((o: Record<string, any>) => ({
        id: o.id,
        restaurantId: o.restaurant_id,
        orderNumber: o.order_number,
        customerName: o.customer_name || 'ضيف',
        customerPhone: o.customer_phone || '',
        orderType: o.order_type || 'dine_in',
        branchId: o.branch_id || undefined,
        branchName: o.branch_name || undefined,
        hallName: o.hall_name || undefined,
        tableNumber: o.table_number || undefined,
        deliveryAddress: o.delivery_address || undefined,
        notes: o.notes || undefined,
        items: mappedOrderItemsByOrder.get(o.id) || [],
        subtotal: Number(o.subtotal || 0),
        serviceCharge: Number(o.service_charge || 0),
        taxAmount: Number(o.tax_amount || 0),
        discountAmount: Number(o.discount_amount || 0),
        promoCode: o.promo_code || undefined,
        total: Number(o.total || 0),
        status: o.status || 'pending',
        shiftId: o.shift_id || undefined,
        paymentMethod: o.payment_method || undefined,
        cashPaidAmount: o.cash_paid_amount !== null && o.cash_paid_amount !== undefined ? Number(o.cash_paid_amount) : undefined,
        visaPaidAmount: o.visa_paid_amount !== null && o.visa_paid_amount !== undefined ? Number(o.visa_paid_amount) : undefined,
        superAdminUnlocked: Boolean(o.super_admin_unlocked),
        createdAt: o.created_at,
      }));
      if (mappedOrders.length > 0) {
        setAllOrders([
          ...mappedOrders,
          ...INITIAL_ORDERS.filter((o) => !dbIds.includes(o.restaurantId)),
        ]);
      }

      const mappedCalls: ServiceCall[] = (scRes.data || []).map((sc: Record<string, any>) => ({
        id: sc.id,
        restaurantId: sc.restaurant_id,
        hallName: sc.hall_name || '',
        tableNumber: sc.table_number,
        guestName: sc.guest_name || 'Guest',
        callType: sc.call_type || 'call_waiter',
        status: sc.status || 'pending',
        createdAt: sc.created_at,
      }));
      if (mappedCalls.length > 0) {
        setAllServiceCalls([
          ...mappedCalls,
          ...INITIAL_SERVICE_CALLS.filter((sc) => !dbIds.includes(sc.restaurantId)),
        ]);
      }
    } catch {
      // Keep local seed fallback smoothly if tables are empty or network hiccups
    } finally {
      loadingRestaurantsRef.current = false;
    }
  }, [authEmail]);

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
        void loadRestaurantsFromSupabase(user.id, true, user.email);
      } else {
        void loadRestaurantsFromSupabase(null, false, null);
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
        setPlatformConfig((prev) => {
          const loadedTabs =
            Array.isArray(data.dashboard_tabs) && data.dashboard_tabs.length > 0
              ? (data.dashboard_tabs as PlatformLayoutConfig['dashboardTabs'])
              : prev.dashboardTabs;
          const existingIds = new Set(loadedTabs.map((t) => t.id));
          const mergedTabs = [
            ...loadedTabs,
            ...INITIAL_PLATFORM_CONFIG.dashboardTabs.filter((t) => !existingIds.has(t.id)),
          ];
          return {
            ...prev,
            heroTitleAr: data.hero_title_ar || prev.heroTitleAr,
            heroTitleEn: data.hero_title_en || prev.heroTitleEn,
            heroSubtitleAr: data.hero_subtitle_ar || prev.heroSubtitleAr,
            heroSubtitleEn: data.hero_subtitle_en || prev.heroSubtitleEn,
            navItems: Array.isArray(data.nav_items) && data.nav_items.length > 0 ? data.nav_items : prev.navItems,
            dashboardTabs: mergedTabs,
            landingSections:
              Array.isArray(data.landing_sections) && data.landing_sections.length > 0
                ? data.landing_sections
                : prev.landingSections,
            themeOrder:
              Array.isArray(data.theme_order) && data.theme_order.length > 0
                ? data.theme_order
                : prev.themeOrder,
          };
        });
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_evt, session) => {
      const user = session?.user;
      if (user?.email) {
        setAuthUserId(user.id);
        setAuthEmail(user.email);
        setIsAuthenticated(true);
        setAuthError('');
        setRoleMode(isSuperAdminEmail(user.email) ? 'superadmin' : 'owner');
        void loadRestaurantsFromSupabase(user.id, true, user.email);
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
            setAuthUserId((prevUid) => {
              if (prevUid !== user.id) {
                void loadRestaurantsFromSupabase(user.id, true, user.email);
              }
              return user.id;
            });
            setAuthEmail(user.email);
            setIsAuthenticated(true);
            setRoleMode(isSuperAdminEmail(user.email) ? 'superadmin' : 'owner');
          }
        });
      }
    };

    document.addEventListener('visibilitychange', onVisibilityOrFocus);

    return () => {
      listener.subscription.unsubscribe();
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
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
      setAllCustomers((prev) => prev.filter((c) => !DEMO_RESTAURANT_IDS.has(c.restaurantId)));
      setAllMenuOffers((prev) => prev.filter((o) => !DEMO_RESTAURANT_IDS.has(o.restaurantId)));
      setAllRestaurantPromos((prev) => prev.filter((p) => !DEMO_RESTAURANT_IDS.has(p.restaurantId)));
      setAllShifts((prev) => prev.filter((s) => !DEMO_RESTAURANT_IDS.has(s.restaurantId)));
      setAllDrawerExpenses((prev) => prev.filter((e) => !DEMO_RESTAURANT_IDS.has(e.restaurantId)));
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
      setAllCustomers((prev) => [...prev.filter((c) => !DEMO_RESTAURANT_IDS.has(c.restaurantId)), ...INITIAL_CUSTOMERS]);
      setAllMenuOffers((prev) => [...prev.filter((o) => !DEMO_RESTAURANT_IDS.has(o.restaurantId)), ...INITIAL_MENU_OFFERS]);
      setAllRestaurantPromos((prev) => [...prev.filter((p) => !DEMO_RESTAURANT_IDS.has(p.restaurantId)), ...INITIAL_RESTAURANT_PROMOS]);
      setAllShifts((prev) => [...prev.filter((s) => !DEMO_RESTAURANT_IDS.has(s.restaurantId)), ...INITIAL_SHIFTS]);
      setAllDrawerExpenses((prev) => [...prev.filter((e) => !DEMO_RESTAURANT_IDS.has(e.restaurantId)), ...INITIAL_DRAWER_EXPENSES]);
    }
  }, []);

  const scopedRestaurants = useMemo(() => {
    if (isAuthenticated && !isSuperAdmin && !activeStaffUser) {
      return restaurants.filter(
        (r) =>
          (publicMenuRestId && r.id === publicMenuRestId) ||
          (!DEMO_RESTAURANT_IDS.has(r.id) &&
            ((authUserId && r.ownerId === authUserId) ||
              (authEmail && r.ownerEmail.toLowerCase() === authEmail.toLowerCase()))),
      );
    }
    return restaurants;
  }, [restaurants, isAuthenticated, isSuperAdmin, activeStaffUser, authUserId, authEmail, publicMenuRestId]);

  const activeRestaurant = useMemo(
    () =>
      (publicMenuRestId ? restaurants.find((r) => r.id === publicMenuRestId) : undefined) ||
      scopedRestaurants.find((r) => r.id === activeRestaurantId) ||
      scopedRestaurants[0] || { ...EMPTY_RESTAURANT_PLACEHOLDER, ...placeholderOverride },
    [publicMenuRestId, restaurants, scopedRestaurants, activeRestaurantId, placeholderOverride],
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
  const customers = useMemo(
    () => allCustomers.filter((c) => c.restaurantId === activeRestaurant.id),
    [allCustomers, activeRestaurant.id],
  );
  const menuOffers = useMemo(
    () =>
      allMenuOffers
        .filter((o) => o.restaurantId === activeRestaurant.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [allMenuOffers, activeRestaurant.id],
  );
  const restaurantPromos = useMemo(
    () => allRestaurantPromos.filter((p) => p.restaurantId === activeRestaurant.id),
    [allRestaurantPromos, activeRestaurant.id],
  );
  const shifts = useMemo(
    () => allShifts.filter((s) => s.restaurantId === activeRestaurant.id),
    [allShifts, activeRestaurant.id],
  );
  const drawerExpenses = useMemo(
    () => allDrawerExpenses.filter((e) => e.restaurantId === activeRestaurant.id),
    [allDrawerExpenses, activeRestaurant.id],
  );

  const updateRestaurant = useCallback((id: string, patch: Partial<Restaurant>) => {
    if (id === 'empty_placeholder') {
      setPlaceholderOverride((prev) => ({ ...prev, ...patch }));
      return;
    }
    setRestaurants((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    if (supabase && isUuid(id)) {
      const dbPatch: Record<string, any> = {};
      if (patch.nameAr !== undefined) dbPatch.name = patch.nameAr;
      if (patch.nameEn !== undefined) dbPatch.name_en = patch.nameEn;
      if (patch.taglineAr !== undefined) dbPatch.tagline = patch.taglineAr;
      if (patch.taglineEn !== undefined) dbPatch.tagline_en = patch.taglineEn;
      if (patch.slug !== undefined) dbPatch.slug = patch.slug;
      if (patch.logoUrl !== undefined) dbPatch.logo_url = patch.logoUrl;
      if (patch.whatsappNumber !== undefined) dbPatch.whatsapp_number = patch.whatsappNumber;
      if (patch.activeTheme !== undefined) dbPatch.active_theme = patch.activeTheme;
      if (patch.primaryColor !== undefined) dbPatch.primary_color = patch.primaryColor;
      if (patch.colorMode !== undefined) dbPatch.color_mode = patch.colorMode;
      if (patch.menuColumns !== undefined) dbPatch.menu_columns = patch.menuColumns;
      if (patch.taxRate !== undefined) dbPatch.tax_rate = patch.taxRate;
      if (patch.serviceCharge !== undefined) dbPatch.service_charge = patch.serviceCharge;
      if (patch.currency !== undefined) dbPatch.currency = patch.currency;
      if (patch.isOpen !== undefined) dbPatch.is_open = patch.isOpen;
      if (patch.isSuspended !== undefined) dbPatch.is_suspended = patch.isSuspended;
      if (patch.branches !== undefined) dbPatch.branches = patch.branches;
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

      const baseRestRow = {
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
        is_open: true,
        is_suspended: false,
        whatsapp_config: created.whatsappConfig,
      };

      let { error: restErr } = await withTimeout(
        supabase.from('restaurants').insert({
          ...baseRestRow,
          facility_type: created.facilityType,
          facility_prefix: created.facilityPrefix,
          facility_serial: created.facilitySerial,
          facility_code: created.facilityCode,
          branches: created.branches,
        }),
        12000,
        lang === 'en'
          ? 'Connection timed out while saving restaurant. Please try again.'
          : 'انتهت مهلة الاتصال أثناء حفظ المنشأة. يرجى المحاولة مرة أخرى.',
      );

      // Fallback if user has not yet run the latest SQL migration adding facility_* / branches columns
      if (
        restErr &&
        (restErr.code === 'PGRST204' ||
          restErr.code === '42703' ||
          (restErr.message || '').toLowerCase().includes('column'))
      ) {
        const retry = await withTimeout(
          supabase.from('restaurants').insert(baseRestRow),
          12000,
          lang === 'en'
            ? 'Connection timed out while saving restaurant.'
            : 'انتهت مهلة الاتصال أثناء حفظ المنشأة.',
        );
        restErr = retry.error;
      }

      if (restErr) {
        const msg = restErr.message || '';
        if (isPermissionDeniedError(msg, restErr.code)) {
          setDbPermissionError(msg);
          return {
            ok: false,
            error:
              lang === 'en'
                ? `Database permission denied for table restaurants (${restErr.message}). Copy & run the quick SQL GRANT fix in Supabase SQL Editor.`
                : `صلاحيات قاعدة البيانات مرفوضة لجدول المطاعم (${restErr.message}). انسخ كود إصلاح الصلاحيات بالأسفل وشغّله في Supabase SQL Editor ثم أعد المحاولة فوراً.`,
          };
        }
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

      setDbPermissionError('');
      const kitchenSt = stationsToSave.find((s) => s.stationKey === 'kitchen') || stationsToSave[0];
      const mainBr = created.branches[0];

      const baseStaffRow = {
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
      };

      // Phase 1 child records in parallel (stations, hall, main branch, owner staff, category)
      await Promise.allSettled([
        supabase.from('prep_stations').insert(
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
        ),
        supabase.from('halls').insert({
          id: hallToSave.id,
          restaurant_id: created.id,
          name: hallToSave.nameAr,
          name_en: hallToSave.nameEn,
          hall_type: hallToSave.hallType,
          sort_order: hallToSave.sortOrder,
        }),
        mainBr
          ? supabase
              .from('restaurant_branches')
              .insert({
                id: isUuid(mainBr.id) ? mainBr.id : generateUuid(),
                restaurant_id: created.id,
                name_ar: mainBr.nameAr,
                name_en: mainBr.nameEn,
                phone: mainBr.phone,
                address: mainBr.address,
                menu_slug: mainBr.menuSlug || created.slug,
                is_main: true,
                is_active: true,
              })
              .then(async (brRes) => {
                if (
                  brRes.error &&
                  (brRes.error.code === 'PGRST204' ||
                    brRes.error.code === '42703' ||
                    (brRes.error.message || '').toLowerCase().includes('column'))
                ) {
                  await supabase!.from('restaurant_branches').insert({
                    id: isUuid(mainBr.id) ? mainBr.id : generateUuid(),
                    restaurant_id: created.id,
                    name_ar: mainBr.nameAr,
                    name_en: mainBr.nameEn,
                    phone: mainBr.phone,
                    address: mainBr.address,
                    is_main: true,
                    is_active: true,
                  });
                }
              })
          : Promise.resolve(),
        supabase
          .from('staff_members')
          .insert({
            ...baseStaffRow,
            portal_password: ownerStaffToSave.tempPassword || '123456',
          })
          .then(async (staffRes) => {
            if (
              staffRes.error &&
              (staffRes.error.code === 'PGRST204' ||
                staffRes.error.code === '42703' ||
                (staffRes.error.message || '').toLowerCase().includes('column'))
            ) {
              await supabase!.from('staff_members').insert(baseStaffRow);
            }
          }),
        supabase.from('menu_categories').insert({
          id: categoryToSave.id,
          restaurant_id: created.id,
          name: categoryToSave.nameAr,
          name_en: categoryToSave.nameEn,
          station_id: kitchenSt?.id || null,
          sort_order: categoryToSave.sortOrder,
        }),
      ]);

      // Phase 2 child records in parallel (tables referencing hall, items referencing category, welcome offer & promo)
      const welcomePromoId = generateUuid();
      const welcomeOfferId = generateUuid();
      await Promise.allSettled([
        supabase.from('restaurant_tables').insert({
          id: tableToSave.id,
          restaurant_id: created.id,
          hall_id: hallToSave.id,
          table_number: tableToSave.tableNumber,
          seats: tableToSave.seats,
          status: tableToSave.status,
          qr_style_config: tableToSave.qrStyle,
        }),
        supabase.from('restaurant_promo_codes').insert({
          id: welcomePromoId,
          restaurant_id: created.id,
          code: 'WELCOME10',
          promo_type: 'percent',
          value: 10,
          min_order: 0,
          is_active: true,
        }),
        supabase.from('menu_offers').insert({
          id: welcomeOfferId,
          restaurant_id: created.id,
          title: 'سجّل الآن واحصل على خصم 10% على أول طلب بكود WELCOME10',
          title_en: 'Sign up now & get 10% OFF your first order with code WELCOME10',
          subtitle: 'يسري الخصم فوراً عند إدخال الكود في سلة الطلب',
          subtitle_en: 'Applies instantly at checkout in your cart',
          placement: 'top',
          animation: 'marquee',
          bg_color: created.primaryColor || '#B45309',
          text_color: '#FFFFFF',
          promo_code: 'WELCOME10',
          discount_percent: 10,
          is_active: true,
          sort_order: 1,
        }),
        itemToSave
          ? supabase.from('menu_items').insert({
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
            })
          : Promise.resolve(),
      ]);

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
      const facilityType: FacilityType = input.facilityType || 'restaurant';
      const facilityPrefix = getFacilityPrefix(facilityType);
      const maxExistingSerial = restaurants.reduce(
        (max, r) => Math.max(max, Number(r.facilitySerial || 1000)),
        1002,
      );
      const facilitySerial = maxExistingSerial + 1;
      const facilityCode = `${facilityPrefix}-${facilitySerial}`;
      const themeMeta = MENU_THEMES.find((t) => t.id === input.activeTheme);
      const mainBranchId = generateUuid();
      const mainBranch: RestaurantBranch = {
        id: mainBranchId,
        restaurantId: restId,
        nameAr: input.mainBranchNameAr?.trim() || 'الفرع الرئيسي',
        nameEn: input.mainBranchNameEn?.trim() || 'Main Branch',
        phone: input.whatsappNumber,
        address: input.mainBranchAddress?.trim() || '',
        menuSlug: cleanSlug,
        isMain: true,
        isActive: true,
        shifts: input.initialShifts?.length ? input.initialShifts : createDefaultWorkShifts(3),
      };

      const created: Restaurant = {
        id: restId,
        ownerId: ownerUid,
        ownerEmail: input.ownerEmail,
        slug: cleanSlug,
        facilityType,
        facilityPrefix,
        facilitySerial,
        facilityCode,
        branches: [mainBranch],
        activeBranchId: mainBranchId,
        nameAr: input.nameAr,
        nameEn: input.nameEn,
        taglineAr: 'تجربة طعام رقمية متكاملة',
        taglineEn: 'Signature Digital Dining Experience',
        whatsappNumber: input.whatsappNumber,
        logoUrl: '/assets/aistudio/soufra_QR_logo_3920b39d.png',
        activeTheme: input.activeTheme,
        primaryColor: themeMeta?.recommendedColor || '#D4AF37',
        colorMode: themeMeta ? (themeMeta.isDark ? 'dark' : 'light') : 'auto',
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
        {
          id: generateUuid(),
          restaurantId: restId,
          stationKey: 'captain',
          nameAr: 'شاشة الكابتن والصالة',
          nameEn: 'Hall Captain Screen',
          color: '#B45309',
          screenType: 'captain',
          isActive: true,
          showPrices: false,
          thermalPrintMode: 'manual',
          paperWidth: 80,
          overdueAlertMinutes: 10,
          sortOrder: 3,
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
        allowedStations: ['kitchen', 'bar', 'captain'],
        allowedScreens: ['cashier', 'captain', 'hall_manager', 'kitchen', 'staff_management', 'menu_editor', 'shift_reports'],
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
    [restaurants],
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
      setAllRestaurantPromos((prev) => [
        ...prev,
        {
          id: `rpc_boot_${Date.now()}`,
          restaurantId: bundle.created.id,
          code: 'WELCOME10',
          promoType: 'percent',
          value: 10,
          minOrder: 0,
          isActive: true,
          createdAt: new Date().toISOString(),
        },
      ]);
      setAllMenuOffers((prev) => [
        ...prev,
        {
          id: `off_boot_${Date.now()}`,
          restaurantId: bundle.created.id,
          titleAr: 'سجّل الآن واحصل على خصم 10% على أول طلب بكود WELCOME10',
          titleEn: 'Sign up now & get 10% OFF your first order with code WELCOME10',
          subtitleAr: 'يسري الخصم فوراً عند إدخال الكود في سلة الطلب',
          subtitleEn: 'Applies instantly at checkout in your cart',
          placement: 'top',
          animation: 'marquee',
          bgColor: bundle.created.primaryColor || '#B45309',
          textColor: '#FFFFFF',
          promoCode: 'WELCOME10',
          discountPercent: 10,
          isActive: true,
          sortOrder: 1,
        },
      ]);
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

      try {
        if (supabase) {
          let existingUser = null;
          try {
            const { data: sessionData } = await withTimeout(
              supabase.auth.getSession(),
              8000,
              'Session check timeout',
            );
            existingUser = sessionData.session?.user || null;
          } catch {
            // Fall back to current authUserId if auth lock timed out
          }

          if ((input.useExistingSession || existingUser) && existingUser) {
            resolvedUid = existingUser.id;
            resolvedEmail = existingUser.email || resolvedEmail;
          } else if (input.useExistingSession && resolvedUid && resolvedEmail) {
            // Already have valid user context in state
          } else if (input.authMode === 'signin') {
            const { data, error } = await withTimeout(
              supabase.auth.signInWithPassword({
                email: resolvedEmail,
                password: input.password,
              }),
              12000,
              lang === 'en' ? 'Sign-in timed out.' : 'انتهت مهلة تسجيل الدخول.',
            );
            if (error) return { ok: false, error: translateAuthError(error.message, lang) };
            resolvedUid = data.user?.id || null;
            resolvedEmail = data.user?.email || resolvedEmail;
          } else {
            const { data, error } = await withTimeout(
              supabase.auth.signUp({
                email: resolvedEmail,
                password: input.password,
                options: {
                  data: { display_name: input.ownerName || resolvedEmail.split('@')[0], full_name: input.ownerName },
                  emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
                },
              }),
              12000,
              lang === 'en' ? 'Sign-up timed out.' : 'انتهت مهلة إنشاء الحساب.',
            );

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

        // Enforce 1 establishment per account (owners add multiple branches inside their establishment)
        if (!isSuperAdminEmail(resolvedEmail)) {
          const localOwned = restaurants.find(
            (r) =>
              (resolvedUid && r.ownerId === resolvedUid) ||
              (resolvedEmail && r.ownerEmail.toLowerCase() === resolvedEmail.toLowerCase()),
          );
          if (localOwned) {
            setActiveRestaurantId(localOwned.id);
            return {
              ok: false,
              restaurant: localOwned,
              error:
                lang === 'en'
                  ? 'Each account registers one establishment and can manage multiple branches inside its dashboard.'
                  : 'كل حساب مسموح له بمنشأة واحدة فقط، ويمكنك إضافة وإدارة عدة فروع بحرية من داخل لوحة منشأتك.',
            };
          }
          if (supabase && resolvedUid) {
            const { data: existingOwned, error: checkErr } = await withTimeout(
              supabase
                .from('restaurants')
                .select('id')
                .eq('owner_id', resolvedUid)
                .limit(1),
              8000,
              'Timed out checking existing restaurant',
            );
            if (checkErr && isPermissionDeniedError(checkErr.message, checkErr.code)) {
              setDbPermissionError(checkErr.message);
              return {
                ok: false,
                error:
                  lang === 'en'
                    ? `Database permission denied for table restaurants (${checkErr.message}). Run the SQL GRANT fix in Supabase SQL Editor.`
                    : `صلاحيات قاعدة البيانات مرفوضة لجدول المطاعم (${checkErr.message}). انسخ كود إصلاح الصلاحيات بالأسفل وشغّله في Supabase SQL Editor ثم أعد المحاولة فوراً.`,
              };
            }
            if (existingOwned && existingOwned.length > 0) {
              await loadRestaurantsFromSupabase(resolvedUid, true);
              return {
                ok: false,
                error:
                  lang === 'en'
                    ? 'Your account already has an establishment. Open your dashboard to add branches.'
                    : 'حسابك مسجل عليه منشأة بالفعل. افتح لوحة المنشأة لإضافة الفروع الجديدة.',
              };
            }
          }
        }

        const bundle = buildRestaurantBootstrap(
          {
            nameAr: input.nameAr,
            nameEn: input.nameEn || input.nameAr,
            slug: input.slug,
            ownerEmail: resolvedEmail,
            whatsappNumber: input.whatsappNumber,
            activeTheme: input.activeTheme,
            facilityType: input.facilityType || 'restaurant',
            mainBranchNameAr: input.mainBranchNameAr,
            mainBranchNameEn: input.mainBranchNameEn,
            mainBranchAddress: input.mainBranchAddress,
            initialShifts: input.initialShifts,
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
        setDbPermissionError('');
        setRoleMode(isSuperAdminEmail(resolvedEmail) ? 'superadmin' : 'owner');
        setActiveRestaurantId(bundle.created.id);

        try {
          localStorage.removeItem('soufra_pending_restaurant_draft');
          localStorage.removeItem('soufra_oauth_intent');
        } catch {
          // ignore storage errors
        }

        return { ok: true, restaurant: bundle.created };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : lang === 'en'
                ? 'Unexpected error while activating establishment.'
                : 'حدث خطأ غير متوقع أثناء تفعيل المنشأة.',
        };
      }
    },
    [
      applyBootstrapToState,
      authUserId,
      buildRestaurantBootstrap,
      lang,
      loadRestaurantsFromSupabase,
      persistRestaurantBootstrap,
      restaurants,
    ],
  );

  const verifyFacilityByCode = useCallback(
    async (prefix: FacilityPrefix, serial: number) => {
      const normalizedPrefix = prefix.toUpperCase() as FacilityPrefix;
      const code = `${normalizedPrefix}-${serial}`;
      const localMatch = restaurants.find(
        (r) =>
          (r.facilityPrefix === normalizedPrefix && Number(r.facilitySerial) === Number(serial)) ||
          r.facilityCode.toUpperCase() === code,
      );
      if (localMatch) {
        return {
          ok: true,
          restaurant: localMatch,
          previewInfo: {
            id: localMatch.id,
            slug: localMatch.slug,
            facilityCode: localMatch.facilityCode,
            facilityPrefix: localMatch.facilityPrefix,
            facilitySerial: localMatch.facilitySerial,
            nameAr: localMatch.nameAr,
            nameEn: localMatch.nameEn,
            logoUrl: localMatch.logoUrl,
            branches: (localMatch.branches || []).map((b) => ({
              id: b.id,
              nameAr: b.nameAr,
              nameEn: b.nameEn,
              menuSlug: b.menuSlug,
              isMain: b.isMain,
              isActive: b.isActive,
            })),
          },
        };
      }

      if (supabase) {
        try {
          const { data, error } = await supabase.rpc('lookup_facility_by_code', {
            p_prefix: normalizedPrefix,
            p_serial: serial,
          });
          const row = Array.isArray(data) ? data[0] : data;
          if (!error && row?.restaurant_id) {
            let resolvedBranches: Array<{
              id: string;
              nameAr: string;
              nameEn: string;
              menuSlug?: string;
              isMain: boolean;
              isActive: boolean;
            }> = Array.isArray(row.branches)
              ? row.branches.map((b: Record<string, any>) => ({
                  id: String(b.id || ''),
                  nameAr: String(b.nameAr || b.name_ar || 'الفرع الرئيسي'),
                  nameEn: String(b.nameEn || b.name_en || b.nameAr || 'Main Branch'),
                  menuSlug: b.menuSlug || b.menu_slug || '',
                  isMain: Boolean(b.isMain ?? b.is_main),
                  isActive: b.isActive ?? b.is_active ?? true,
                }))
              : [];

            if (resolvedBranches.length === 0) {
              const { data: brRows } = await supabase
                .from('restaurant_branches')
                .select('id,name_ar,name_en,menu_slug,is_main,is_active')
                .eq('restaurant_id', row.restaurant_id);
              if (brRows && brRows.length > 0) {
                resolvedBranches = brRows.map((b: Record<string, any>) => ({
                  id: String(b.id),
                  nameAr: String(b.name_ar || 'الفرع الرئيسي'),
                  nameEn: String(b.name_en || b.name_ar || 'Main Branch'),
                  menuSlug: b.menu_slug || '',
                  isMain: Boolean(b.is_main),
                  isActive: b.is_active ?? true,
                }));
              }
            }

            return {
              ok: true,
              previewInfo: {
                id: row.restaurant_id,
                slug: row.slug,
                facilityCode: row.facility_code || code,
                facilityPrefix: (row.facility_prefix || normalizedPrefix) as FacilityPrefix,
                facilitySerial: Number(row.facility_serial || serial),
                nameAr: row.name_ar,
                nameEn: row.name_en || row.name_ar,
                logoUrl: row.logo_url || '/assets/aistudio/soufra_QR_logo_3920b39d.png',
                branches: resolvedBranches,
              },
            };
          }
        } catch {
          // ignore RPC errors and fall through
        }
      }

      return {
        ok: false,
        error:
          lang === 'en'
            ? `No establishment found with code ${code}. Check type & serial number.`
            : `لم يتم العثور على منشأة بالكود ${code}. تأكد من اختيار النوع والرقم السيريال الصحيح.`,
      };
    },
    [lang, restaurants],
  );

  const loginStaffWithUsername = useCallback(
    async (
      restaurantPortalOrSlug: string,
      username: string,
      password: string,
      selectedBranchId?: string,
    ) => {
      const needle = restaurantPortalOrSlug.trim().toLowerCase();
      const targetRest =
        restaurants.find(
          (r) =>
            r.slug.toLowerCase() === needle ||
            (r.facilityCode || '').toLowerCase() === needle,
        ) || activeRestaurant;

      const localMember = allStaff.find(
        (s) =>
          s.restaurantId === targetRest.id &&
          s.username.toLowerCase() === username.trim().toLowerCase(),
      );

      let matchedMember: StaffMember | null = null;
      let resolvedRestId = targetRest.id;

      if (localMember) {
        const expectedPassword = localMember.tempPassword || '123456';
        if (password !== expectedPassword) {
          return {
            ok: false,
            error: lang === 'en' ? 'Incorrect password.' : 'كلمة المرور غير صحيحة.',
          };
        }
        matchedMember = localMember;
      } else if (supabase && needle) {
        // Query Supabase RPC directly so fresh devices / uncached browsers can authenticate staff cleanly
        try {
          const { data, error } = await supabase.rpc('verify_staff_portal_credentials', {
            p_portal: restaurantPortalOrSlug.trim(),
            p_username: username.trim(),
            p_password: password,
          });
          const row = Array.isArray(data) ? data[0] : data;
          if (!error && row?.staff_id) {
            resolvedRestId = row.restaurant_id;
            matchedMember = {
              id: row.staff_id,
              restaurantId: row.restaurant_id,
              name: row.name,
              username: row.username,
              email: row.email || '',
              phone: row.phone || '',
              role: (row.role === 'custom' ? 'station_staff' : row.role || 'station_staff') as StaffMember['role'],
              jobTitleAr: row.job_title_name || 'موظف',
              jobTitleEn: row.job_title_name || 'Staff',
              allowedStations: Array.isArray(row.allowed_stations) ? row.allowed_stations : [],
              allowedScreens: Array.isArray(row.allowed_screens) ? row.allowed_screens : [],
              permissions: { ...FULL_PERMISSIONS, ...(row.effective_permissions || {}) },
              hallId: row.hall_id || undefined,
              branchId: row.branch_id || undefined,
              branchName: row.branch_name || undefined,
              tempPassword: password,
              mustChangePassword: Boolean(row.must_change_password),
              isActive: row.is_active ?? true,
              suspendedType: (row.suspended_type || '') as StaffMember['suspendedType'],
              lastLoginAt: new Date().toISOString(),
            };
            setAllStaff((prev) =>
              prev.some((s) => s.id === matchedMember!.id) ? prev : [...prev, matchedMember!],
            );
          }
        } catch {
          // ignore RPC fallback failure
        }
      }

      if (!matchedMember) {
        return {
          ok: false,
          error:
            lang === 'en'
              ? 'Invalid username or password for this establishment.'
              : 'اسم المستخدم أو كلمة المرور غير صحيحة لهذه المنشأة.',
        };
      }
      if (!matchedMember.isActive) {
        return {
          ok: false,
          error:
            lang === 'en'
              ? 'This staff account is suspended.'
              : 'تم إيقاف هذا الحساب من قبل إدارة المنشأة.',
        };
      }
      if (matchedMember.branchId && selectedBranchId && matchedMember.branchId !== selectedBranchId) {
        const assignedLabel = matchedMember.branchName || matchedMember.branchId;
        return {
          ok: false,
          error:
            lang === 'en'
              ? `This account is restricted to branch "${assignedLabel}". Please select that branch to sign in.`
              : `هذا الحساب مخصص لفرع "${assignedLabel}" فقط. يرجى اختيار الفرع الصحيح للدخول.`,
        };
      }

      const targetBranchId = selectedBranchId || matchedMember.branchId;
      if (targetBranchId) {
        setRestaurants((prev) =>
          prev.map((r) => (r.id === resolvedRestId ? { ...r, activeBranchId: targetBranchId } : r)),
        );
      }

      setPublicMenuRestId(null);
      setActiveRestaurantId(resolvedRestId);
      setActiveStaffUserId(matchedMember.id);
      setAuthEmail(matchedMember.email || `${matchedMember.username}@${targetRest.slug}`);
      setIsAuthenticated(true);
      setRoleMode(
        matchedMember.role === 'manager'
          ? 'manager'
          : matchedMember.role === 'cashier'
            ? 'cashier'
            : matchedMember.role === 'captain'
              ? 'captain'
              : 'station_staff',
      );
      return {
        ok: true,
        staff: matchedMember,
        mustChangePassword: Boolean(matchedMember.mustChangePassword),
      };
    },
    [activeRestaurant, allStaff, lang, restaurants],
  );

  const changeStaffPassword = useCallback(
    (staffId: string, newPassword: string, oldPassword?: string) => {
      const existing = allStaff.find((s) => s.id === staffId);
      const prevPwd = oldPassword || existing?.tempPassword || '123456';
      setAllStaff((prev) =>
        prev.map((s) =>
          s.id === staffId ? { ...s, tempPassword: newPassword, mustChangePassword: false } : s,
        ),
      );
      if (supabase && isUuid(staffId)) {
        void supabase
          .rpc('update_staff_portal_password', {
            p_staff_id: staffId,
            p_old_password: prevPwd,
            p_new_password: newPassword,
          })
          .then(() => {});
      }
    },
    [allStaff],
  );

  const addRestaurantBranch = useCallback(
    async (input: {
      nameAr: string;
      nameEn?: string;
      phone?: string;
      address?: string;
      shifts?: WorkShiftConfig[];
    }) => {
      if (!activeRestaurant || activeRestaurant.id === 'empty_placeholder') return null;
      const baseSlug = normalizeMenuSlug(input.nameEn || '') || normalizeMenuSlug(activeRestaurant.slug) || 'branch';
      const existingBranchSlugs = new Set(
        restaurants.flatMap((r) => [
          r.slug.toLowerCase(),
          ...(r.branches || []).map((b) => (b.menuSlug || '').toLowerCase()).filter(Boolean),
        ]),
      );
      let candidateSlug =
        activeRestaurant.branches.length === 0
          ? activeRestaurant.slug
          : normalizeMenuSlug(`${activeRestaurant.slug}-${activeRestaurant.branches.length + 1}`) || baseSlug;
      if (existingBranchSlugs.has(candidateSlug.toLowerCase())) {
        candidateSlug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
      }
      const newBranch: RestaurantBranch = {
        id: isUuid(activeRestaurant.id) ? generateUuid() : `br_${Date.now()}`,
        restaurantId: activeRestaurant.id,
        nameAr: input.nameAr.trim(),
        nameEn: (input.nameEn || input.nameAr).trim(),
        phone: (input.phone || activeRestaurant.whatsappNumber || '').trim(),
        address: (input.address || '').trim(),
        menuSlug: candidateSlug,
        isMain: activeRestaurant.branches.length === 0,
        isActive: true,
        shifts: input.shifts?.length ? input.shifts : createDefaultWorkShifts(3),
      };
      const nextBranches = [...activeRestaurant.branches, newBranch];
      updateRestaurant(activeRestaurant.id, {
        branches: nextBranches,
        activeBranchId: newBranch.id,
      });
      if (supabase && isUuid(activeRestaurant.id)) {
        const baseInsert = {
          id: newBranch.id,
          restaurant_id: activeRestaurant.id,
          name_ar: newBranch.nameAr,
          name_en: newBranch.nameEn,
          phone: newBranch.phone,
          address: newBranch.address,
          is_main: newBranch.isMain,
          is_active: true,
        };
        const { error: brErr } = await supabase.from('restaurant_branches').insert({
          ...baseInsert,
          menu_slug: candidateSlug,
        });
        if (
          brErr &&
          (brErr.code === 'PGRST204' ||
            brErr.code === '42703' ||
            (brErr.message || '').toLowerCase().includes('column'))
        ) {
          await supabase.from('restaurant_branches').insert(baseInsert);
        }
      }
      return newBranch;
    },
    [activeRestaurant, restaurants, updateRestaurant],
  );

  const toggleRestaurantBranch = useCallback(
    (branchId: string) => {
      if (!activeRestaurant || activeRestaurant.id === 'empty_placeholder') return;
      const nextBranches = activeRestaurant.branches.map((b) =>
        b.id === branchId ? { ...b, isActive: !b.isActive } : b,
      );
      updateRestaurant(activeRestaurant.id, { branches: nextBranches });
      const target = nextBranches.find((b) => b.id === branchId);
      if (supabase && isUuid(branchId) && target) {
        supabase
          .from('restaurant_branches')
          .update({ is_active: target.isActive })
          .eq('id', branchId)
          .then(() => {});
      }
    },
    [activeRestaurant, updateRestaurant],
  );

  const setActiveBranchId = useCallback(
    (branchId: string) => {
      if (!activeRestaurant || activeRestaurant.id === 'empty_placeholder') return;
      setRestaurants((prev) =>
        prev.map((r) => (r.id === activeRestaurant.id ? { ...r, activeBranchId: branchId } : r)),
      );
    },
    [activeRestaurant],
  );

  const updateBranchShifts = useCallback(
    (branchId: string, shifts: WorkShiftConfig[]) => {
      if (!activeRestaurant || activeRestaurant.id === 'empty_placeholder') return;
      const sanitized = shifts.slice(0, 3).map((s, idx) => ({
        ...s,
        id: s.id || `shift_${idx + 1}`,
        startTime: s.startTime || '08:00',
        endTime: s.endTime || '16:00',
      }));
      const nextBranches = activeRestaurant.branches.map((b) =>
        b.id === branchId ? { ...b, shifts: sanitized } : b,
      );
      updateRestaurant(activeRestaurant.id, { branches: nextBranches });
    },
    [activeRestaurant, updateRestaurant],
  );

  const checkMenuSlugAvailability = useCallback(
    async (rawSlug: string, excludeBranchId?: string, excludeRestaurantId?: string) => {
      const normalized = normalizeMenuSlug(rawSlug);
      if (normalized.length < 3) {
        return {
          available: false,
          normalized,
          reason:
            lang === 'en'
              ? 'Link name must be at least 3 English letters/numbers (e.g. shamsawy1).'
              : 'يجب أن يكون اسم الرابط 3 أحرف إنجليزية أو أرقام على الأقل (مثال: shamsawy1).',
        };
      }
      if (RESERVED_MENU_SLUGS.has(normalized)) {
        return {
          available: false,
          normalized,
          reason: lang === 'en' ? 'This word is reserved.' : 'هذه الكلمة محجوزة للنظام.',
        };
      }

      for (const r of restaurants) {
        if (r.id !== excludeRestaurantId && r.slug.toLowerCase() === normalized) {
          return {
            available: false,
            normalized,
            reason:
              lang === 'en'
                ? 'This link is already used by another menu.'
                : 'هذا الرابط مستخدم بالفعل في منيو آخر.',
          };
        }
        for (const b of r.branches || []) {
          if (b.id !== excludeBranchId && (b.menuSlug || '').toLowerCase() === normalized) {
            return {
              available: false,
              normalized,
              reason:
                lang === 'en'
                  ? 'This link is already assigned to another branch.'
                  : 'هذا الرابط مخصص لفرع آخر بالفعل.',
            };
          }
        }
      }

      if (supabase) {
        try {
          const { data } = await supabase.rpc('lookup_public_menu_by_slug', { p_slug: normalized });
          const row = Array.isArray(data) ? data[0] : data;
          if (row?.restaurant_id) {
            const isSameBranch = excludeBranchId && row.branch_id === excludeBranchId;
            const isSameRestRoot =
              excludeRestaurantId && row.restaurant_id === excludeRestaurantId && !row.branch_id;
            if (!isSameBranch && !isSameRestRoot) {
              return {
                available: false,
                normalized,
                reason:
                  lang === 'en'
                    ? 'This link is already taken on the platform.'
                    : 'هذا الرابط محجوز لمنشأة أو فرع آخر على المنصة.',
              };
            }
          }
        } catch {
          // ignore if RPC hasn't been deployed yet
        }
      }

      return { available: true, normalized };
    },
    [lang, restaurants],
  );

  const updateRestaurantMenuSlug = useCallback(
    async (restaurantId: string, newSlug: string) => {
      const check = await checkMenuSlugAvailability(newSlug, undefined, restaurantId);
      if (!check.available) {
        return { ok: false, error: check.reason };
      }
      const targetRest = restaurants.find((r) => r.id === restaurantId);
      const mainBr = targetRest?.branches?.find((b) => b.isMain);
      const updatedBranches = targetRest?.branches?.map((b) =>
        b.isMain && (!b.menuSlug || b.menuSlug === targetRest.slug)
          ? { ...b, menuSlug: check.normalized }
          : b,
      );

      if (supabase && isUuid(restaurantId)) {
        const { error } = await supabase
          .from('restaurants')
          .update({
            slug: check.normalized,
            ...(updatedBranches ? { branches: updatedBranches } : {}),
          })
          .eq('id', restaurantId);
        if (error) {
          if (error.code === '23505') {
            return {
              ok: false,
              error:
                lang === 'en'
                  ? 'This menu link is already in use.'
                  : 'هذا الرابط مستخدم بالفعل لمنشأة أخرى.',
            };
          }
          return { ok: false, error: error.message };
        }
        if (mainBr && isUuid(mainBr.id) && (!mainBr.menuSlug || mainBr.menuSlug === targetRest?.slug)) {
          await supabase
            .from('restaurant_branches')
            .update({ menu_slug: check.normalized })
            .eq('id', mainBr.id);
        }
      }

      setRestaurants((prev) =>
        prev.map((r) =>
          r.id === restaurantId
            ? {
                ...r,
                slug: check.normalized,
                branches: updatedBranches || r.branches,
              }
            : r,
        ),
      );
      return { ok: true, slug: check.normalized };
    },
    [checkMenuSlugAvailability, lang, restaurants],
  );

  const updateBranchMenuSlug = useCallback(
    async (branchId: string, newSlug: string) => {
      if (!activeRestaurant || activeRestaurant.id === 'empty_placeholder') {
        return { ok: false, error: lang === 'en' ? 'No active restaurant.' : 'لا توجد منشأة نشطة.' };
      }
      const check = await checkMenuSlugAvailability(newSlug, branchId, activeRestaurant.id);
      if (!check.available) {
        return { ok: false, error: check.reason };
      }

      const nextBranches = activeRestaurant.branches.map((b) =>
        b.id === branchId ? { ...b, menuSlug: check.normalized } : b,
      );

      if (supabase && isUuid(activeRestaurant.id)) {
        if (isUuid(branchId)) {
          const { error: brErr } = await supabase
            .from('restaurant_branches')
            .update({ menu_slug: check.normalized })
            .eq('id', branchId);
          if (brErr && brErr.code === '23505') {
            return {
              ok: false,
              error:
                lang === 'en'
                  ? 'This branch link is already used.'
                  : 'هذا الرابط مستخدم بالفعل لفرع آخر.',
            };
          }
        }
        await supabase
          .from('restaurants')
          .update({ branches: nextBranches })
          .eq('id', activeRestaurant.id);
      }

      setRestaurants((prev) =>
        prev.map((r) => (r.id === activeRestaurant.id ? { ...r, branches: nextBranches } : r)),
      );
      return { ok: true, slug: check.normalized };
    },
    [activeRestaurant, checkMenuSlugAvailability, lang],
  );

  const clearPublicMenuOverride = useCallback(() => {
    setPublicMenuRestId(null);
  }, []);

  const resolveMenuBySlug = useCallback(
    async (rawSlug: string): Promise<{ restaurantId: string; branchId?: string } | null> => {
      const clean = normalizeMenuSlug(rawSlug) || rawSlug.trim().toLowerCase();
      if (!clean) return null;

      // 1. Check currently loaded restaurants & branches
      for (const r of restaurants) {
        const matchedBranch = (r.branches || []).find(
          (b) => (b.menuSlug || '').toLowerCase() === clean,
        );
        if (matchedBranch) {
          setPublicMenuRestId(r.id);
          setActiveRestaurantId(r.id);
          setRestaurants((prev) =>
            prev.map((item) =>
              item.id === r.id ? { ...item, activeBranchId: matchedBranch.id } : item,
            ),
          );
          return { restaurantId: r.id, branchId: matchedBranch.id };
        }
        if (r.slug.toLowerCase() === clean) {
          const mainBr = r.branches?.find((b) => b.isMain) || r.branches?.[0];
          setPublicMenuRestId(r.id);
          setActiveRestaurantId(r.id);
          if (mainBr) {
            setRestaurants((prev) =>
              prev.map((item) =>
                item.id === r.id ? { ...item, activeBranchId: mainBr.id } : item,
              ),
            );
          }
          return { restaurantId: r.id, branchId: mainBr?.id };
        }
      }

      // 2. Query Supabase directly for uncached / fresh visitors
      if (!supabase) return null;
      try {
        let restId: string | null = null;
        let resolvedBranchId: string | undefined;

        const { data: rpcData, error: rpcErr } = await supabase.rpc('lookup_public_menu_by_slug', {
          p_slug: clean,
        });
        const rpcRow = Array.isArray(rpcData) ? rpcData[0] : rpcData;
        if (!rpcErr && rpcRow?.restaurant_id) {
          restId = rpcRow.restaurant_id;
          resolvedBranchId = rpcRow.branch_id || undefined;
        }

        if (!restId) {
          const { data: branchHit } = await supabase
            .from('restaurant_branches')
            .select('id, restaurant_id')
            .ilike('menu_slug', clean)
            .limit(1);
          if (branchHit && branchHit[0]?.restaurant_id) {
            restId = branchHit[0].restaurant_id;
            resolvedBranchId = branchHit[0].id;
          }
        }

        if (!restId) {
          const { data: restHit } = await supabase
            .from('restaurants')
            .select('id')
            .ilike('slug', clean)
            .eq('is_suspended', false)
            .limit(1);
          if (restHit && restHit[0]?.id) {
            restId = restHit[0].id;
          }
        }

        if (!restId) return null;

        const [rRes, brRes, stRes, catRes, itemRes, offRes, promoRes] = await Promise.all([
          supabase.from('restaurants').select('*').eq('id', restId).limit(1),
          supabase.from('restaurant_branches').select('*').eq('restaurant_id', restId),
          supabase.from('prep_stations').select('*').eq('restaurant_id', restId),
          supabase.from('menu_categories').select('*').eq('restaurant_id', restId),
          supabase.from('menu_items').select('*').eq('restaurant_id', restId),
          supabase.from('menu_offers').select('*').eq('restaurant_id', restId),
          supabase.from('restaurant_promo_codes').select('*').eq('restaurant_id', restId),
        ]);

        const r = rRes.data?.[0];
        if (!r || r.is_suspended) return null;

        const fType: FacilityType =
          r.facility_type === 'cafe' || r.facility_type === 'restaurant_cafe'
            ? r.facility_type
            : 'restaurant';
        const fPrefix: FacilityPrefix =
          r.facility_prefix === 'CO' || r.facility_prefix === 'RC' || r.facility_prefix === 'RE'
            ? r.facility_prefix
            : getFacilityPrefix(fType);
        const fSerial = Number(r.facility_serial || 1003);
        const fCode = r.facility_code || `${fPrefix}-${fSerial}`;

        const jsonBranches: RestaurantBranch[] = Array.isArray(r.branches)
          ? r.branches.map((b: Record<string, any>, bIdx: number) => ({
              id: b.id,
              restaurantId: b.restaurantId || r.id,
              nameAr: b.nameAr || 'الفرع الرئيسي',
              nameEn: b.nameEn || b.nameAr || 'Main Branch',
              phone: b.phone || r.whatsapp_number || '',
              address: b.address || '',
              menuSlug:
                normalizeMenuSlug(b.menuSlug || b.menu_slug || '') ||
                (b.isMain || bIdx === 0 ? r.slug : `${r.slug}-${bIdx + 1}`),
              isMain: Boolean(b.isMain),
              isActive: b.isActive ?? true,
              shifts: Array.isArray(b.shifts) && b.shifts.length > 0 ? b.shifts : createDefaultWorkShifts(3),
            }))
          : [];

        const tableBranches: RestaurantBranch[] = (brRes.data || []).map((b: Record<string, any>, bIdx: number) => {
          const jb = jsonBranches.find((item) => item.id === b.id || (item.isMain && b.is_main));
          return {
            id: b.id,
            restaurantId: b.restaurant_id,
            nameAr: b.name_ar,
            nameEn: b.name_en || b.name_ar,
            phone: b.phone || '',
            address: b.address || '',
            menuSlug:
              normalizeMenuSlug(b.menu_slug || jb?.menuSlug || '') ||
              (b.is_main || bIdx === 0 ? r.slug : `${r.slug}-${bIdx + 1}`),
            isMain: Boolean(b.is_main),
            isActive: b.is_active ?? true,
            shifts: jb?.shifts || createDefaultWorkShifts(3),
          };
        });

        const finalBranches: RestaurantBranch[] =
          tableBranches.length > 0
            ? tableBranches
            : jsonBranches.length > 0
              ? jsonBranches
              : [
                  {
                    id: `br_main_${r.id}`,
                    restaurantId: r.id,
                    nameAr: 'الفرع الرئيسي',
                    nameEn: 'Main Branch',
                    phone: r.whatsapp_number || '',
                    address: '',
                    menuSlug: r.slug,
                    isMain: true,
                    isActive: true,
                    shifts: createDefaultWorkShifts(3),
                  },
                ];

        const matchedBranch =
          (resolvedBranchId ? finalBranches.find((b) => b.id === resolvedBranchId) : undefined) ||
          finalBranches.find((b) => (b.menuSlug || '').toLowerCase() === clean) ||
          finalBranches.find((b) => b.isMain) ||
          finalBranches[0];

        const loadedRest: Restaurant = {
          id: r.id,
          ownerId: r.owner_id,
          ownerEmail: r.owner_email || '',
          slug: r.slug,
          facilityType: fType,
          facilityPrefix: fPrefix,
          facilitySerial: fSerial,
          facilityCode: fCode,
          branches: finalBranches,
          activeBranchId: matchedBranch?.id,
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
          isSuspended: false,
          whatsappConfig: {
            provider: 'wa_link',
            sharePhone: r.whatsapp_config?.sharePhone || r.whatsapp_number || '',
            includeOrderLink: r.whatsapp_config?.includeOrderLink ?? true,
            includeItemDetails: r.whatsapp_config?.includeItemDetails ?? true,
          },
        };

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

        const mappedCategories: Category[] = (catRes.data || []).map((c: Record<string, any>) => ({
          id: c.id,
          restaurantId: c.restaurant_id,
          nameAr: c.name,
          nameEn: c.name_en || c.name,
          stationKey: stationIdToKey.get(c.station_id || '') || 'kitchen',
          sortOrder: Number(c.sort_order ?? 0),
        }));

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
          disabledBranchIds: Array.isArray(m.disabled_branch_ids) ? m.disabled_branch_ids : [],
          ordersCount: Number(m.orders_count ?? 0),
          sizes: Array.isArray(m.sizes) ? m.sizes : [],
          addons: Array.isArray(m.addons) ? m.addons : [],
          badge: m.badge === 'trending_week' ? 'best_seller' : m.badge || 'none',
          stationKey: stationIdToKey.get(m.station_id || '') || 'kitchen',
          sortOrder: Number(m.sort_order ?? 0),
        }));

        const mappedOffers: MenuOffer[] = (offRes.data || []).map((o: Record<string, any>) => ({
          id: o.id,
          restaurantId: o.restaurant_id,
          titleAr: o.title,
          titleEn: o.title_en || o.title,
          subtitleAr: o.subtitle || '',
          subtitleEn: o.subtitle_en || o.subtitle || '',
          placement: o.placement || 'top',
          animation: o.animation || 'marquee',
          bgColor: o.bg_color || '#B45309',
          textColor: o.text_color || '#FFFFFF',
          promoCode: o.promo_code || '',
          discountPercent: Number(o.discount_percent || 0),
          isActive: o.is_active ?? true,
          sortOrder: Number(o.sort_order ?? 0),
        }));

        const mappedPromos: RestaurantPromoCode[] = (promoRes.data || []).map((p: Record<string, any>) => ({
          id: p.id,
          restaurantId: p.restaurant_id,
          code: p.code,
          promoType: p.promo_type || 'percent',
          value: Number(p.value || 0),
          minOrder: Number(p.min_order || 0),
          isActive: p.is_active ?? true,
          createdAt: p.created_at || new Date().toISOString(),
        }));

        setRestaurants((prev) =>
          prev.some((item) => item.id === loadedRest.id)
            ? prev.map((item) => (item.id === loadedRest.id ? loadedRest : item))
            : [loadedRest, ...prev],
        );
        if (mappedStations.length > 0) {
          setAllStations((prev) => [
            ...prev.filter((s) => s.restaurantId !== loadedRest.id),
            ...mappedStations,
          ]);
        }
        if (mappedCategories.length > 0) {
          setAllCategories((prev) => [
            ...prev.filter((c) => c.restaurantId !== loadedRest.id),
            ...mappedCategories,
          ]);
        }
        if (mappedItems.length > 0) {
          setAllMenuItems((prev) => [
            ...prev.filter((m) => m.restaurantId !== loadedRest.id),
            ...mappedItems,
          ]);
        }
        if (mappedOffers.length > 0) {
          setAllMenuOffers((prev) => [
            ...prev.filter((o) => o.restaurantId !== loadedRest.id),
            ...mappedOffers,
          ]);
        }
        if (mappedPromos.length > 0) {
          setAllRestaurantPromos((prev) => [
            ...prev.filter((p) => p.restaurantId !== loadedRest.id),
            ...mappedPromos,
          ]);
        }

        setPublicMenuRestId(loadedRest.id);
        setActiveRestaurantId(loadedRest.id);
        return { restaurantId: loadedRest.id, branchId: matchedBranch?.id };
      } catch {
        return null;
      }
    },
    [restaurants],
  );

  const resetRestaurantTestData = useCallback(
    async (restaurantId: string, options?: { clearMenuAndLayout?: boolean }) => {
      if (!restaurantId || restaurantId === 'empty_placeholder') {
        return { ok: false, error: lang === 'en' ? 'No active establishment.' : 'لا توجد منشأة نشطة.' };
      }
      const clearMenu = Boolean(options?.clearMenuAndLayout);
      setAllOrders((prev) => prev.filter((o) => o.restaurantId !== restaurantId));
      setAllWhatsappMessages((prev) => prev.filter((w) => w.restaurantId !== restaurantId));
      setAllPrintJobs((prev) => prev.filter((p) => p.restaurantId !== restaurantId));
      setAllServiceCalls((prev) => prev.filter((c) => c.restaurantId !== restaurantId));
      setAllShifts((prev) => prev.filter((s) => s.restaurantId !== restaurantId));
      setAllDrawerExpenses((prev) => prev.filter((e) => e.restaurantId !== restaurantId));
      setAllCustomers((prev) => prev.filter((c) => c.restaurantId !== restaurantId));
      setAllTables((prev) =>
        prev.map((t) => (t.restaurantId === restaurantId ? { ...t, status: 'empty' } : t)),
      );
      if (clearMenu) {
        setAllMenuItems((prev) => prev.filter((m) => m.restaurantId !== restaurantId));
        setAllCategories((prev) => prev.filter((c) => c.restaurantId !== restaurantId));
      }

      if (supabase && isUuid(restaurantId)) {
        try {
          await Promise.allSettled([
            supabase.from('order_items').delete().eq('restaurant_id', restaurantId),
            supabase.from('orders').delete().eq('restaurant_id', restaurantId),
            supabase.from('drawer_expenses').delete().eq('restaurant_id', restaurantId),
            supabase.from('shifts').delete().eq('restaurant_id', restaurantId),
            supabase.from('service_calls').delete().eq('restaurant_id', restaurantId),
            supabase.from('table_sessions').delete().eq('restaurant_id', restaurantId),
            supabase.from('whatsapp_messages').delete().eq('restaurant_id', restaurantId),
            supabase.from('thermal_print_jobs').delete().eq('restaurant_id', restaurantId),
            supabase.from('audit_logs').delete().eq('restaurant_id', restaurantId),
            supabase.from('customers').delete().eq('restaurant_id', restaurantId),
            supabase.from('restaurant_tables').update({ status: 'empty' }).eq('restaurant_id', restaurantId),
            supabase
              .from('restaurants')
              .update({
                treasury_state: { managerCustodyBalance: 0, ownerVaultCashBalance: 0, ownerVaultVisaTotal: 0 },
              })
              .eq('id', restaurantId),
            ...(clearMenu
              ? [
                  supabase.from('menu_items').delete().eq('restaurant_id', restaurantId),
                  supabase.from('menu_categories').delete().eq('restaurant_id', restaurantId),
                ]
              : []),
          ]);
        } catch {
          return {
            ok: false,
            error: lang === 'en' ? 'Partial error clearing cloud records.' : 'حدث خطأ جزئي أثناء مسح السجلات.',
          };
        }
      }
      return { ok: true };
    },
    [lang],
  );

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
        {
          ...item,
          disabledBranchIds: item.disabledBranchIds || [],
          id,
          restaurantId: activeRestaurant.id,
          ordersCount: 0,
        },
      ]);
      if (supabase && isUuid(activeRestaurant.id) && isUuid(item.categoryId)) {
        const st = stations.find((s) => s.stationKey === item.stationKey);
        const baseInsert = {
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
        };
        void supabase
          .from('menu_items')
          .insert({
            ...baseInsert,
            disabled_branch_ids: item.disabledBranchIds || [],
          })
          .then(({ error }) => {
            if (
              error &&
              (error.code === 'PGRST204' ||
                error.code === '42703' ||
                (error.message || '').toLowerCase().includes('column'))
            ) {
              void supabase!.from('menu_items').insert(baseInsert);
            }
          });
      }
    },
    [activeRestaurant.id, stations],
  );

  const updateMenuItem = useCallback((itemId: string, patch: Partial<MenuItem>) => {
    setAllMenuItems((prev) => prev.map((m) => (m.id === itemId ? { ...m, ...patch } : m)));
    if (supabase && isUuid(itemId)) {
      const dbPatch: Record<string, any> = {};
      if (patch.nameAr !== undefined) dbPatch.name = patch.nameAr;
      if (patch.nameEn !== undefined) dbPatch.name_en = patch.nameEn;
      if (patch.descriptionAr !== undefined) dbPatch.description = patch.descriptionAr;
      if (patch.descriptionEn !== undefined) dbPatch.description_en = patch.descriptionEn;
      if (patch.basePrice !== undefined) dbPatch.base_price = patch.basePrice;
      if (patch.calories !== undefined) dbPatch.calories = patch.calories;
      if (patch.isSpicy !== undefined) dbPatch.is_spicy = patch.isSpicy;
      if (patch.isAvailable !== undefined) dbPatch.is_available = patch.isAvailable;
      if (patch.disabledBranchIds !== undefined) dbPatch.disabled_branch_ids = patch.disabledBranchIds;
      if (patch.sizes !== undefined) dbPatch.sizes = patch.sizes;
      if (patch.addons !== undefined) dbPatch.addons = patch.addons;
      if (patch.badge !== undefined) dbPatch.badge = patch.badge;
      if (Object.keys(dbPatch).length > 0) {
        supabase.from('menu_items').update(dbPatch).eq('id', itemId).then(() => {});
      }
    }
  }, []);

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

  const toggleItemBranchAvailability = useCallback((itemId: string, branchId: string) => {
    if (!branchId) return;
    setAllMenuItems((prev) =>
      prev.map((m) => {
        if (m.id !== itemId) return m;
        const existing = Array.isArray(m.disabledBranchIds) ? m.disabledBranchIds : [];
        const isDisabled = existing.includes(branchId);
        const nextDisabled = isDisabled
          ? existing.filter((id) => id !== branchId)
          : [...existing, branchId];
        if (supabase && isUuid(itemId)) {
          supabase
            .from('menu_items')
            .update({ disabled_branch_ids: nextDisabled })
            .eq('id', itemId)
            .then(() => {});
        }
        return { ...m, disabledBranchIds: nextDisabled };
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

  const addHall = useCallback(
    (input: { nameAr: string; nameEn?: string; hallType: Hall['hallType']; assignedCaptainName?: string }) => {
      const id = isUuid(activeRestaurant.id) ? generateUuid() : `hall_${Date.now()}`;
      const created: Hall = {
        id,
        restaurantId: activeRestaurant.id,
        nameAr: input.nameAr.trim(),
        nameEn: (input.nameEn || input.nameAr).trim(),
        hallType: input.hallType,
        assignedCaptainName: input.assignedCaptainName?.trim() || undefined,
        sortOrder: halls.length + 1,
      };
      setAllHalls((prev) => [...prev, created]);
      if (supabase && isUuid(activeRestaurant.id)) {
        supabase
          .from('halls')
          .insert({
            id: created.id,
            restaurant_id: activeRestaurant.id,
            name: created.nameAr,
            name_en: created.nameEn,
            hall_type: created.hallType,
            sort_order: created.sortOrder,
          })
          .then(() => {});
      }
      return created;
    },
    [activeRestaurant.id, halls.length],
  );

  const assignHallCaptain = useCallback((hallId: string, captainName: string) => {
    setAllHalls((prev) =>
      prev.map((h) => (h.id === hallId ? { ...h, assignedCaptainName: captainName.trim() || undefined } : h)),
    );
    setAllTables((prev) =>
      prev.map((t) => (t.hallId === hallId ? { ...t, assignedCaptainName: captainName.trim() || undefined } : t)),
    );
  }, []);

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
          assignedCaptainName: hall?.assignedCaptainName,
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

  const addTablesBatch = useCallback(
    (input: {
      hallId: string;
      prefix: string;
      fromNum: number;
      toNum: number;
      skipNumbers?: number[];
      seats: number;
    }) => {
      const hall = allHalls.find((h) => h.id === input.hallId) || halls[0];
      const skipSet = new Set(input.skipNumbers || []);
      const existingNumbers = new Set(
        tables.map((t) => t.tableNumber.toLowerCase()),
      );
      const start = Math.max(1, Math.min(input.fromNum, input.toNum));
      const end = Math.min(start + 120, Math.max(input.fromNum, input.toNum));
      const cleanPrefix = input.prefix.trim();
      const createdTables: RestaurantTable[] = [];

      for (let n = start; n <= end; n++) {
        if (skipSet.has(n)) continue;
        const label = cleanPrefix ? `${cleanPrefix}${n}` : `${n}`;
        if (existingNumbers.has(label.toLowerCase())) continue;
        existingNumbers.add(label.toLowerCase());
        createdTables.push({
          id: isUuid(activeRestaurant.id) ? generateUuid() : `tbl_${Date.now()}_${n}`,
          restaurantId: activeRestaurant.id,
          hallId: hall?.id || 'hall_default',
          hallNameAr: hall?.nameAr || 'الصالة الرئيسية',
          hallNameEn: hall?.nameEn || 'Main Dining',
          tableNumber: label,
          seats: input.seats || 4,
          status: 'empty',
          assignedCaptainName: hall?.assignedCaptainName,
          qrStyle: {
            dotStyle: 'rounded',
            cornerStyle: 'extra-rounded',
            fgColor: '#0F172A',
            bgColor: '#FFFFFF',
            includeLogo: true,
          },
        });
      }

      if (createdTables.length === 0) return 0;
      setAllTables((prev) => [...prev, ...createdTables]);
      if (supabase && isUuid(activeRestaurant.id)) {
        supabase
          .from('restaurant_tables')
          .insert(
            createdTables.map((t) => ({
              id: t.id,
              restaurant_id: activeRestaurant.id,
              hall_id: hall && isUuid(hall.id) ? hall.id : null,
              table_number: t.tableNumber,
              seats: t.seats,
              status: 'empty',
              qr_style_config: t.qrStyle,
            })),
          )
          .then(() => {});
      }
      return createdTables.length;
    },
    [activeRestaurant.id, allHalls, halls, tables],
  );

  const updateTableQrStyle = useCallback((tableId: string, style: QrStyleConfig) => {
    setAllTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, qrStyle: style } : t)));
    if (supabase && isUuid(tableId)) {
      supabase.from('restaurant_tables').update({ qr_style_config: style }).eq('id', tableId).then(() => {});
    }
  }, []);

  const updateTableStatus = useCallback((tableId: string, status: RestaurantTable['status']) => {
    setAllTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, status } : t)));
    if (supabase && isUuid(tableId)) {
      supabase.from('restaurant_tables').update({ status }).eq('id', tableId).then(() => {});
    }
  }, []);

  const addStaffMember = useCallback(
    (member: Omit<StaffMember, 'id' | 'restaurantId' | 'lastLoginAt'>) => {
      const isOwnerRole = member.role === 'owner';
      const id = isUuid(activeRestaurant.id) ? generateUuid() : `stf_${Date.now()}`;
      const created: StaffMember = {
        ...member,
        permissions: isOwnerRole ? { ...FULL_PERMISSIONS } : member.permissions,
        inviteCode: member.inviteCode || `INV-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        mustChangePassword: member.mustChangePassword ?? true,
        id,
        restaurantId: activeRestaurant.id,
        lastLoginAt: new Date().toISOString(),
      };
      setAllStaff((prev) => [...prev, created]);
      if (supabase && isUuid(activeRestaurant.id) && authUserId) {
        const baseStaffInsert = {
          id: created.id,
          restaurant_id: activeRestaurant.id,
          owner_id: authUserId,
          name: created.name,
          username: created.username,
          phone: created.phone,
          email: created.email,
          role: created.role,
          job_title_name: created.jobTitleAr,
          allowed_screens: created.allowedScreens,
          allowed_stations: created.allowedStations,
          effective_permissions: created.permissions,
          invite_code: created.inviteCode,
          is_active: created.isActive,
          must_change_password: created.mustChangePassword,
        };
        void supabase
          .from('staff_members')
          .insert({
            ...baseStaffInsert,
            branch_id: created.branchId || '',
            branch_name: created.branchName || '',
            portal_password: created.tempPassword || '123456',
          })
          .then(({ error }) => {
            if (
              error &&
              (error.code === 'PGRST204' ||
                error.code === '42703' ||
                (error.message || '').toLowerCase().includes('column'))
            ) {
              void supabase!.from('staff_members').insert(baseStaffInsert);
            }
          });
      }
      return created;
    },
    [activeRestaurant.id, authUserId],
  );

  // Owner can customize permissions for ALL staff INCLUDING General Manager! Only Owner itself stays full access.
  const toggleStaffPermission = useCallback(
    (staffId: string, key: keyof StaffMember['permissions']) => {
      setAllStaff((prev) =>
        prev.map((s) => {
          if (s.id !== staffId) return s;
          if (s.role === 'owner') return s;
          const nextPerms = { ...s.permissions, [key]: !s.permissions[key] };
          if (supabase && isUuid(staffId)) {
            supabase
              .from('staff_members')
              .update({ effective_permissions: nextPerms })
              .eq('id', staffId)
              .then(() => {});
          }
          return { ...s, permissions: nextPerms };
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
        if (supabase && isUuid(staffId)) {
          supabase
            .from('staff_members')
            .update({ allowed_screens: nextScreens, allowed_stations: nextStations })
            .eq('id', staffId)
            .then(() => {});
        }
        return { ...s, allowedScreens: nextScreens, allowedStations: nextStations };
      }),
    );
  }, []);

  const updateStaffBranch = useCallback((staffId: string, branchId: string, branchName: string) => {
    setAllStaff((prev) =>
      prev.map((s) =>
        s.id === staffId
          ? { ...s, branchId: branchId || undefined, branchName: branchName || undefined }
          : s,
      ),
    );
    if (supabase && isUuid(staffId)) {
      supabase
        .from('staff_members')
        .update({ branch_id: branchId || '', branch_name: branchName || '' })
        .eq('id', staffId)
        .then(() => {});
    }
  }, []);

  const toggleStaffSuspension = useCallback((staffId: string) => {
    setAllStaff((prev) =>
      prev.map((s) => {
        if (s.id !== staffId) return s;
        const nextActive = !s.isActive;
        const nextType = nextActive ? '' : 'indefinite';
        if (supabase && isUuid(staffId)) {
          supabase
            .from('staff_members')
            .update({ is_active: nextActive, suspended_type: nextType })
            .eq('id', staffId)
            .then(() => {});
        }
        return {
          ...s,
          isActive: nextActive,
          suspendedType: nextType as StaffMember['suspendedType'],
        };
      }),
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

  const registerGuestCustomer = useCallback(
    async (input: {
      restaurantId: string;
      fullName: string;
      phone: string;
      preferredOrderType: OrderType;
      address?: string;
      branchId?: string;
      branchName?: string;
    }): Promise<CustomerProfile | null> => {
      const cleanPhone = input.phone.trim();
      if (!cleanPhone) return null;

      let mapped: CustomerProfile | null = null;
      if (supabase && isUuid(input.restaurantId)) {
        try {
          const { data } = await supabase.rpc('upsert_guest_customer', {
            p_rest_id: input.restaurantId,
            p_full_name: input.fullName.trim(),
            p_phone: cleanPhone,
            p_preferred_order_type: input.preferredOrderType,
            p_address: input.address?.trim() || '',
            p_increment_orders: false,
          });
          const row = Array.isArray(data) ? data[0] : data;
          if (row?.id) {
            mapped = {
              id: row.id,
              restaurantId: row.restaurant_id,
              fullName: row.full_name,
              phone: row.phone,
              preferredOrderType: row.preferred_order_type || input.preferredOrderType,
              branchId: input.branchId,
              branchName: input.branchName,
              address: row.address || '',
              totalOrders: Number(row.total_orders || 0),
              firstOrderDiscountUsed: Boolean(row.first_order_discount_used),
              favoriteItemIds: Array.isArray(row.favorite_item_ids) ? row.favorite_item_ids : [],
              lastOrderItems: Array.isArray(row.last_order_items) ? row.last_order_items : [],
              lastVisitAt: row.last_visit_at || new Date().toISOString(),
              createdAt: new Date().toISOString(),
            };
          }
        } catch {
          // fallback to local profile
        }
      }

      if (!mapped) {
        const existing = allCustomers.find(
          (c) => c.restaurantId === input.restaurantId && c.phone.trim() === cleanPhone,
        );
        mapped = existing
          ? {
              ...existing,
              fullName: input.fullName.trim() || existing.fullName,
              preferredOrderType: input.preferredOrderType,
              branchId: input.branchId || existing.branchId,
              branchName: input.branchName || existing.branchName,
              address: input.address?.trim() || existing.address,
              lastVisitAt: new Date().toISOString(),
            }
          : {
              id: `cust_${Date.now()}`,
              restaurantId: input.restaurantId,
              fullName: input.fullName.trim(),
              phone: cleanPhone,
              preferredOrderType: input.preferredOrderType,
              branchId: input.branchId,
              branchName: input.branchName,
              address: input.address?.trim() || '',
              totalOrders: 0,
              firstOrderDiscountUsed: false,
              favoriteItemIds: [],
              lastOrderItems: [],
              lastVisitAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
            };
      }

      setAllCustomers((prev) => {
        const idx = prev.findIndex(
          (c) => c.restaurantId === mapped!.restaurantId && c.phone.trim() === cleanPhone,
        );
        if (idx >= 0) {
          return prev.map((c, i) => (i === idx ? mapped! : c));
        }
        return [mapped!, ...prev];
      });
      return mapped;
    },
    [allCustomers],
  );

  const lookupGuestByPhone = useCallback(
    async (restaurantId: string, phone: string): Promise<CustomerProfile | null> => {
      const cleanPhone = phone.trim();
      if (!cleanPhone) return null;

      if (supabase && isUuid(restaurantId)) {
        try {
          const { data } = await supabase.rpc('lookup_guest_profile', {
            p_rest_id: restaurantId,
            p_phone: cleanPhone,
          });
          const row = Array.isArray(data) ? data[0] : data;
          if (row?.id) {
            const profile: CustomerProfile = {
              id: row.id,
              restaurantId: row.restaurant_id,
              fullName: row.full_name,
              phone: row.phone,
              preferredOrderType: row.preferred_order_type || 'dine_in',
              address: row.address || '',
              totalOrders: Number(row.total_orders || 0),
              firstOrderDiscountUsed: Boolean(row.first_order_discount_used),
              favoriteItemIds: Array.isArray(row.favorite_item_ids) ? row.favorite_item_ids : [],
              lastOrderItems: Array.isArray(row.last_order_items) ? row.last_order_items : [],
              lastVisitAt: row.last_visit_at || new Date().toISOString(),
              createdAt: new Date().toISOString(),
            };
            setAllCustomers((prev) => {
              const exists = prev.some((c) => c.id === profile.id);
              return exists ? prev.map((c) => (c.id === profile.id ? profile : c)) : [profile, ...prev];
            });
            return profile;
          }
        } catch {
          // fallback below
        }
      }

      return (
        allCustomers.find(
          (c) => c.restaurantId === restaurantId && c.phone.trim() === cleanPhone,
        ) || null
      );
    },
    [allCustomers],
  );

  const toggleGuestFavorite = useCallback(
    async (restaurantId: string, phone: string, itemId: string): Promise<string[]> => {
      const cleanPhone = phone.trim();
      const existing = allCustomers.find(
        (c) => c.restaurantId === restaurantId && c.phone.trim() === cleanPhone,
      );
      const currentFavs = existing?.favoriteItemIds || [];
      const nextFavs = currentFavs.includes(itemId)
        ? currentFavs.filter((id) => id !== itemId)
        : [...currentFavs, itemId];

      if (existing) {
        setAllCustomers((prev) =>
          prev.map((c) => (c.id === existing.id ? { ...c, favoriteItemIds: nextFavs } : c)),
        );
      }

      if (supabase && isUuid(restaurantId) && cleanPhone) {
        void supabase
          .rpc('upsert_guest_customer', {
            p_rest_id: restaurantId,
            p_full_name: existing?.fullName || 'Guest',
            p_phone: cleanPhone,
            p_preferred_order_type: existing?.preferredOrderType || 'dine_in',
            p_address: existing?.address || '',
            p_favorite_item_ids: nextFavs,
            p_increment_orders: false,
          })
          .then(() => {});
      }
      return nextFavs;
    },
    [allCustomers],
  );

  const addMenuOffer = useCallback(
    (offer: Omit<MenuOffer, 'id' | 'restaurantId' | 'sortOrder'>) => {
      const id = isUuid(activeRestaurant.id) ? generateUuid() : `off_${Date.now()}`;
      const created: MenuOffer = {
        ...offer,
        id,
        restaurantId: activeRestaurant.id,
        sortOrder: menuOffers.length + 1,
      };
      setAllMenuOffers((prev) => [created, ...prev]);
      if (supabase && isUuid(activeRestaurant.id)) {
        supabase
          .from('menu_offers')
          .insert({
            id: created.id,
            restaurant_id: activeRestaurant.id,
            title: created.titleAr,
            title_en: created.titleEn,
            subtitle: created.subtitleAr,
            subtitle_en: created.subtitleEn,
            placement: created.placement,
            animation: created.animation,
            bg_color: created.bgColor,
            text_color: created.textColor,
            promo_code: created.promoCode || '',
            discount_percent: created.discountPercent || 0,
            is_active: created.isActive,
            sort_order: created.sortOrder,
          })
          .then(() => {});
      }
      return created;
    },
    [activeRestaurant.id, menuOffers.length],
  );

  const toggleMenuOffer = useCallback((offerId: string) => {
    setAllMenuOffers((prev) =>
      prev.map((o) => {
        if (o.id !== offerId) return o;
        const next = !o.isActive;
        if (supabase && isUuid(offerId)) {
          supabase.from('menu_offers').update({ is_active: next }).eq('id', offerId).then(() => {});
        }
        return { ...o, isActive: next };
      }),
    );
  }, []);

  const deleteMenuOffer = useCallback((offerId: string) => {
    setAllMenuOffers((prev) => prev.filter((o) => o.id !== offerId));
    if (supabase && isUuid(offerId)) {
      supabase.from('menu_offers').delete().eq('id', offerId).then(() => {});
    }
  }, []);

  const addRestaurantPromo = useCallback(
    (promo: Omit<RestaurantPromoCode, 'id' | 'restaurantId' | 'createdAt'>) => {
      const id = isUuid(activeRestaurant.id) ? generateUuid() : `rpc_${Date.now()}`;
      const created: RestaurantPromoCode = {
        ...promo,
        code: promo.code.trim().toUpperCase(),
        id,
        restaurantId: activeRestaurant.id,
        createdAt: new Date().toISOString(),
      };
      setAllRestaurantPromos((prev) => [created, ...prev]);
      if (supabase && isUuid(activeRestaurant.id)) {
        supabase
          .from('restaurant_promo_codes')
          .insert({
            id: created.id,
            restaurant_id: activeRestaurant.id,
            code: created.code,
            promo_type: created.promoType,
            value: created.value,
            min_order: created.minOrder,
            is_active: created.isActive,
          })
          .then(() => {});
      }
      return created;
    },
    [activeRestaurant.id],
  );

  const toggleRestaurantPromo = useCallback((promoId: string) => {
    setAllRestaurantPromos((prev) =>
      prev.map((p) => {
        if (p.id !== promoId) return p;
        const next = !p.isActive;
        if (supabase && isUuid(promoId)) {
          supabase.from('restaurant_promo_codes').update({ is_active: next }).eq('id', promoId).then(() => {});
        }
        return { ...p, isActive: next };
      }),
    );
  }, []);

  const deleteRestaurantPromo = useCallback((promoId: string) => {
    setAllRestaurantPromos((prev) => prev.filter((p) => p.id !== promoId));
    if (supabase && isUuid(promoId)) {
      supabase.from('restaurant_promo_codes').delete().eq('id', promoId).then(() => {});
    }
  }, []);

  const openShift = useCallback(
    (input: { cashierName: string; slotName: string; openingFloat: number }) => {
      const id = isUuid(activeRestaurant.id) ? generateUuid() : `sh_${Date.now()}`;
      const opening = Math.max(0, Number(input.openingFloat) || 0);
      const created: WorkShiftRecord = {
        id,
        restaurantId: activeRestaurant.id,
        cashierName: input.cashierName.trim() || 'كاشير',
        slotName: input.slotName.trim() || 'الوردية الحالية',
        openingFloat: opening,
        cashSales: 0,
        visaSales: 0,
        expensesTotal: 0,
        expectedCash: opening,
        status: 'open',
        startedAt: new Date().toISOString(),
      };
      setAllShifts((prev) => [created, ...prev]);
      if (supabase && isUuid(activeRestaurant.id)) {
        supabase
          .from('shifts')
          .insert({
            id: created.id,
            restaurant_id: activeRestaurant.id,
            cashier_uid: authUserId || null,
            cashier_name: created.cashierName,
            slot_name: created.slotName,
            opening_float: created.openingFloat,
            cash_sales: 0,
            visa_sales: 0,
            expenses_total: 0,
            expected_cash: created.openingFloat,
            status: 'open',
          })
          .then(() => {});
      }
      return created;
    },
    [activeRestaurant.id, authUserId],
  );

  const closeShift = useCallback((shiftId: string, actualCash: number) => {
    const cleanActual = Math.max(0, Number(actualCash) || 0);
    setAllShifts((prev) =>
      prev.map((sh) => {
        if (sh.id !== shiftId) return sh;
        const expected = Number((sh.openingFloat + sh.cashSales - sh.expensesTotal).toFixed(2));
        const variance = Number((cleanActual - expected).toFixed(2));
        const endedAt = new Date().toISOString();
        if (supabase && isUuid(shiftId)) {
          supabase
            .from('shifts')
            .update({
              expected_cash: expected,
              actual_cash: cleanActual,
              variance,
              status: 'closed',
              ended_at: endedAt,
            })
            .eq('id', shiftId)
            .then(() => {});
        }
        return {
          ...sh,
          expectedCash: expected,
          actualCash: cleanActual,
          variance,
          status: 'closed',
          endedAt,
        };
      }),
    );
  }, []);

  const addDrawerExpense = useCallback(
    (input: { shiftId: string; cashierName: string; amount: number; description: string; note?: string }) => {
      const amount = Math.max(0, Number(input.amount) || 0);
      if (amount <= 0 || !input.description.trim()) return null;
      const id = isUuid(activeRestaurant.id) ? generateUuid() : `exp_${Date.now()}`;
      const created: DrawerExpense = {
        id,
        restaurantId: activeRestaurant.id,
        shiftId: input.shiftId,
        cashierName: input.cashierName.trim() || 'كاشير',
        amount,
        description: input.description.trim(),
        note: input.note?.trim() || '',
        createdAt: new Date().toISOString(),
      };
      setAllDrawerExpenses((prev) => [created, ...prev]);
      setAllShifts((prev) =>
        prev.map((sh) => {
          if (sh.id !== input.shiftId) return sh;
          const nextExpenses = Number((sh.expensesTotal + amount).toFixed(2));
          const nextExpected = Number((sh.openingFloat + sh.cashSales - nextExpenses).toFixed(2));
          if (supabase && isUuid(sh.id)) {
            supabase
              .from('shifts')
              .update({ expenses_total: nextExpenses, expected_cash: nextExpected })
              .eq('id', sh.id)
              .then(() => {});
          }
          return { ...sh, expensesTotal: nextExpenses, expectedCash: nextExpected };
        }),
      );
      if (supabase && isUuid(activeRestaurant.id) && isUuid(input.shiftId)) {
        supabase
          .from('drawer_expenses')
          .insert({
            id: created.id,
            restaurant_id: activeRestaurant.id,
            shift_id: input.shiftId,
            cashier_uid: authUserId || null,
            cashier_name: created.cashierName,
            amount: created.amount,
            description: created.description,
            note: created.note || '',
          })
          .then(() => {});
      }
      return created;
    },
    [activeRestaurant.id, authUserId],
  );

  const submitOrder = useCallback(
    async (input: SubmitOrderInput) => {
      const rest = restaurants.find((r) => r.id === input.restaurantId) || activeRestaurant;
      const restStations = allStations.filter((s) => s.restaurantId === rest.id);
      const orderId = isUuid(rest.id) ? generateUuid() : `ord_${Date.now()}`;
      const orderNumber = `SF-${Math.floor(1050 + Math.random() * 8900)}`;

      const orderItems: OrderItem[] = input.items.map((entry, idx) => {
        const st = restStations.find((s) => s.stationKey === entry.menuItem.stationKey);
        return {
          id: isUuid(rest.id) ? generateUuid() : `oi_${Date.now()}_${idx}`,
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
      const discountAmount = Math.min(subtotal, Math.max(0, Number(input.discountAmount || 0)));
      const discountedBase = Math.max(0, subtotal - discountAmount);
      const serviceCharge =
        input.orderType === 'dine_in' ? Number(((discountedBase * rest.serviceCharge) / 100).toFixed(2)) : 0;
      const taxAmount = Number(((discountedBase * rest.taxRate) / 100).toFixed(2));
      const total = Number((discountedBase + serviceCharge + taxAmount).toFixed(2));
      const openShiftForRest = allShifts.find((sh) => sh.restaurantId === rest.id && sh.status === 'open');

      const resolvedBranch =
        (input.branchId
          ? rest.branches?.find((b) => b.id === input.branchId)
          : rest.branches?.find((b) => b.id === rest.activeBranchId)) || rest.branches?.[0];
      const resolvedBranchId = input.branchId || resolvedBranch?.id;
      const resolvedBranchName =
        input.branchName || (resolvedBranch ? (lang === 'en' ? resolvedBranch.nameEn : resolvedBranch.nameAr) : undefined);

      const newOrder: Order = {
        id: orderId,
        restaurantId: rest.id,
        orderNumber,
        customerName: input.customerName || (lang === 'ar' ? 'ضيف الطاولة' : 'Table Guest'),
        customerPhone: input.customerPhone || rest.whatsappNumber,
        orderType: input.orderType,
        branchId: resolvedBranchId,
        branchName: resolvedBranchName,
        hallName: input.hallName,
        tableNumber: input.tableNumber,
        deliveryAddress: input.deliveryAddress,
        notes: input.notes,
        items: orderItems,
        subtotal,
        serviceCharge,
        taxAmount,
        discountAmount,
        promoCode: input.promoCode?.trim().toUpperCase() || undefined,
        total,
        status: 'pending',
        shiftId: openShiftForRest?.id,
        createdAt: new Date().toISOString(),
      };

      setAllOrders((prev) => [newOrder, ...prev]);

      // Save customer snapshot & last order items for 1-click Reorder Last Order
      const cleanCustPhone = (input.customerPhone || '').trim();
      const orderSnapshots: CustomerOrderItemSnapshot[] = orderItems.map((oi) => ({
        menuItemId: oi.menuItemId,
        nameAr: oi.nameAr,
        nameEn: oi.nameEn,
        quantity: oi.quantity,
        unitPrice: oi.unitPrice,
        sizeName: oi.sizeName,
        addonNames: oi.addonNames,
      }));
      if (cleanCustPhone && cleanCustPhone !== rest.whatsappNumber) {
        setAllCustomers((prev) => {
          const foundIdx = prev.findIndex(
            (c) => c.restaurantId === rest.id && c.phone.trim() === cleanCustPhone,
          );
          if (foundIdx >= 0) {
            return prev.map((c, idx) =>
              idx === foundIdx
                ? {
                    ...c,
                    fullName: newOrder.customerName,
                    preferredOrderType: newOrder.orderType,
                    branchId: resolvedBranchId || c.branchId,
                    branchName: resolvedBranchName || c.branchName,
                    address: newOrder.deliveryAddress || c.address,
                    totalOrders: c.totalOrders + 1,
                    firstOrderDiscountUsed: true,
                    lastOrderItems: orderSnapshots,
                    lastVisitAt: new Date().toISOString(),
                  }
                : c,
            );
          }
          return [
            {
              id: `cust_${Date.now()}`,
              restaurantId: rest.id,
              fullName: newOrder.customerName,
              phone: cleanCustPhone,
              preferredOrderType: newOrder.orderType,
              branchId: resolvedBranchId,
              branchName: resolvedBranchName,
              address: newOrder.deliveryAddress || '',
              totalOrders: 1,
              firstOrderDiscountUsed: true,
              favoriteItemIds: [],
              lastOrderItems: orderSnapshots,
              lastVisitAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
            },
            ...prev,
          ];
        });
      }

      if (supabase && isUuid(rest.id)) {
        const baseOrderInsert = {
          id: newOrder.id,
          restaurant_id: rest.id,
          order_number: newOrder.orderNumber,
          customer_name: newOrder.customerName,
          customer_phone: newOrder.customerPhone,
          order_type: newOrder.orderType,
          hall_name: newOrder.hallName || '',
          table_number: newOrder.tableNumber || '',
          delivery_address: newOrder.deliveryAddress || '',
          notes: newOrder.notes || '',
          subtotal: newOrder.subtotal,
          service_charge: newOrder.serviceCharge,
          discount_amount: newOrder.discountAmount,
          promo_code: newOrder.promoCode || '',
          tax_amount: newOrder.taxAmount,
          total: newOrder.total,
          status: 'pending',
          shift_id: openShiftForRest && isUuid(openShiftForRest.id) ? openShiftForRest.id : null,
        };
        const orderInsertPromise = supabase
          .from('orders')
          .insert({
            ...baseOrderInsert,
            branch_id: resolvedBranchId || '',
            branch_name: resolvedBranchName || '',
          })
          .then(async (firstRes) => {
            if (
              firstRes.error &&
              (firstRes.error.code === 'PGRST204' ||
                firstRes.error.code === '42703' ||
                (firstRes.error.message || '').toLowerCase().includes('column'))
            ) {
              return supabase!.from('orders').insert(baseOrderInsert);
            }
            return firstRes;
          });
        void orderInsertPromise.then(async ({ error }) => {
          if (!error && orderItems.length > 0) {
            await supabase!.from('order_items').insert(
              orderItems.map((oi) => ({
                id: oi.id,
                order_id: newOrder.id,
                restaurant_id: rest.id,
                menu_item_id: isUuid(oi.menuItemId) ? oi.menuItemId : null,
                station_key: oi.stationKey,
                station_name: oi.stationNameAr,
                item_name: oi.nameAr,
                item_name_en: oi.nameEn,
                size_name: oi.sizeName || '',
                addon_names: oi.addonNames,
                quantity: oi.quantity,
                unit_price: oi.unitPrice,
                line_total: oi.lineTotal,
                notes: oi.notes || '',
                prep_state: 'pending',
              })),
            );
          }
        });
        if (cleanCustPhone && cleanCustPhone !== rest.whatsappNumber) {
          void supabase
            .rpc('upsert_guest_customer', {
              p_rest_id: rest.id,
              p_full_name: newOrder.customerName,
              p_phone: cleanCustPhone,
              p_preferred_order_type: newOrder.orderType,
              p_address: newOrder.deliveryAddress || '',
              p_last_order_items: orderSnapshots,
              p_increment_orders: true,
            })
            .then(() => {});
        }
      }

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
    [activeRestaurant, allShifts, allStations, enqueueThermalPrintJob, lang, restaurants, sendWhatsAppMessage],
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
          if (supabase && isUuid(orderItemId)) {
            supabase
              .from('order_items')
              .update({ prep_state: nextState, updated_by_name: actorName })
              .eq('id', orderItemId)
              .then(() => {});
            supabase.from('orders').update({ status: nextOrderStatus }).eq('id', orderId).then(() => {});
          }
          return { ...order, items: updatedItems, status: nextOrderStatus };
        }),
      );
    },
    [],
  );

  const settleOrder = useCallback(
    (
      orderId: string,
      method: PaymentMethod,
      splitDetails?: { cashAmount?: number; visaAmount?: number },
    ) => {
      const targetOrder = allOrders.find((o) => o.id === orderId);
      if (!targetOrder) return;
      const wasCompleted = targetOrder.status === 'completed';

      let cashPaid = 0;
      let visaPaid = 0;
      if (method === 'cash') {
        cashPaid = targetOrder.total;
      } else if (method === 'visa') {
        visaPaid = targetOrder.total;
      } else {
        cashPaid = Math.min(targetOrder.total, Math.max(0, Number(splitDetails?.cashAmount ?? targetOrder.total / 2)));
        visaPaid = Number((targetOrder.total - cashPaid).toFixed(2));
      }

      const openShiftForRest =
        allShifts.find((sh) => sh.id === targetOrder.shiftId && sh.status === 'open') ||
        allShifts.find((sh) => sh.restaurantId === targetOrder.restaurantId && sh.status === 'open');

      setAllOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'completed',
                paymentMethod: method,
                cashPaidAmount: cashPaid,
                visaPaidAmount: visaPaid,
                shiftId: openShiftForRest?.id || o.shiftId,
                items: o.items.map((i) => ({ ...i, prepState: 'served' })),
              }
            : o,
        ),
      );

      if (supabase && isUuid(orderId)) {
        supabase
          .from('orders')
          .update({
            status: 'completed',
            payment_method: method,
            cash_paid_amount: cashPaid,
            visa_paid_amount: visaPaid,
            shift_id: openShiftForRest && isUuid(openShiftForRest.id) ? openShiftForRest.id : null,
            closed_at: new Date().toISOString(),
          })
          .eq('id', orderId)
          .then(() => {});
      }

      if (!wasCompleted && openShiftForRest) {
        setAllShifts((prev) =>
          prev.map((sh) => {
            if (sh.id !== openShiftForRest.id) return sh;
            const nextCash = Number((sh.cashSales + cashPaid).toFixed(2));
            const nextVisa = Number((sh.visaSales + visaPaid).toFixed(2));
            const nextExpected = Number((sh.openingFloat + nextCash - sh.expensesTotal).toFixed(2));
            if (supabase && isUuid(sh.id)) {
              supabase
                .from('shifts')
                .update({
                  cash_sales: nextCash,
                  visa_sales: nextVisa,
                  expected_cash: nextExpected,
                })
                .eq('id', sh.id)
                .then(() => {});
            }
            return {
              ...sh,
              cashSales: nextCash,
              visaSales: nextVisa,
              expectedCash: nextExpected,
            };
          }),
        );
      }
    },
    [allOrders, allShifts],
  );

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
      const id = isUuid(call.restaurantId) ? generateUuid() : `sc_${Date.now()}`;
      setAllServiceCalls((prev) => [
        {
          ...call,
          id,
          status: 'pending',
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      if (supabase && isUuid(call.restaurantId)) {
        supabase
          .from('service_calls')
          .insert({
            id,
            restaurant_id: call.restaurantId,
            hall_name: call.hallName,
            table_number: call.tableNumber,
            guest_name: call.guestName,
            call_type: call.callType,
            status: 'pending',
          })
          .then(() => {});
      }
    },
    [],
  );

  const resolveServiceCall = useCallback((callId: string) => {
    setAllServiceCalls((prev) =>
      prev.map((c) => (c.id === callId ? { ...c, status: 'resolved' } : c)),
    );
    if (supabase && isUuid(callId)) {
      supabase.from('service_calls').update({ status: 'resolved' }).eq('id', callId).then(() => {});
    }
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
    dbPermissionError,
    clearDbPermissionError,
    isAuthenticated,
    isSuperAdmin,
    roleMode,
    setRoleMode,
    activeStaffUser,
    signInWithSupabase,
    signUpWithSupabase,
    registerNewRestaurantOwner,
    verifyFacilityByCode,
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
    restaurants: scopedRestaurants,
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
    customers,
    menuOffers,
    restaurantPromos,
    shifts,
    drawerExpenses,
    updateRestaurant,
    createRestaurant,
    addRestaurantBranch,
    toggleRestaurantBranch,
    setActiveBranchId,
    updateBranchShifts,
    checkMenuSlugAvailability,
    updateRestaurantMenuSlug,
    updateBranchMenuSlug,
    resolveMenuBySlug,
    clearPublicMenuOverride,
    resetRestaurantTestData,
    updateThemeSettings,
    updateWhatsappConfig,
    addPrepStation,
    updatePrepStation,
    deletePrepStation,
    addCategory,
    addMenuItem,
    updateMenuItem,
    toggleItemAvailability,
    toggleItemBranchAvailability,
    updateItemStation,
    addHall,
    assignHallCaptain,
    addTable,
    addTablesBatch,
    updateTableQrStyle,
    updateTableStatus,
    addStaffMember,
    toggleStaffPermission,
    toggleStaffScreen,
    updateStaffBranch,
    toggleStaffSuspension,
    registerGuestCustomer,
    lookupGuestByPhone,
    toggleGuestFavorite,
    addMenuOffer,
    toggleMenuOffer,
    deleteMenuOffer,
    addRestaurantPromo,
    toggleRestaurantPromo,
    deleteRestaurantPromo,
    openShift,
    closeShift,
    addDrawerExpense,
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
