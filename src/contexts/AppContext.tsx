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
import { isSupabaseConfigured, isSuperAdminEmail, supabase, SUPER_ADMIN_EMAIL } from '../lib/supabaseClient';
import { buildWhatsAppReceiptText, PrinterTransport } from '../lib/thermalPrinter';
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
}

interface AppContextValue {
  lang: AppLang;
  isRtl: boolean;
  setLang: (lang: AppLang) => void;
  toggleLang: () => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  supabaseReady: boolean;
  authEmail: string;
  isAuthenticated: boolean;
  isSuperAdmin: boolean;
  roleMode: ActiveRoleMode;
  setRoleMode: (mode: ActiveRoleMode) => void;
  activeStaffUser: StaffMember | null;
  signInWithSupabase: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUpWithSupabase: (email: string, password: string, fullName: string) => Promise<{ ok: boolean; error?: string }>;
  registerNewRestaurantOwner: (input: RegisterRestaurantOwnerInput) => Promise<{ ok: boolean; restaurant?: Restaurant; error?: string }>;
  loginStaffWithUsername: (restaurantSlug: string, username: string, password: string) => { ok: boolean; staff?: StaffMember; mustChangePassword?: boolean; error?: string };
  changeStaffPassword: (staffId: string, newPassword: string) => void;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  signOutSupabase: () => Promise<void>;

  platformConfig: PlatformLayoutConfig;
  updatePlatformConfig: (patch: Partial<PlatformLayoutConfig>) => void;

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
  }) => Promise<WhatsAppMessage>;
  enqueueThermalPrintJob: (order: Order, stationKey: string, transport?: PrinterTransport, paperWidth?: 58 | 80) => ThermalPrintJob;
  markPrintJobPrinted: (jobId: string) => void;
  createServiceCall: (call: Omit<ServiceCall, 'id' | 'status' | 'createdAt'>) => void;
  resolveServiceCall: (callId: string) => void;
  togglePlatformPromo: (promoId: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLang>('ar');
  const [darkMode, setDarkMode] = useState<boolean>(true);
  const [authEmail, setAuthEmail] = useState<string>(SUPER_ADMIN_EMAIL);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);
  const [roleMode, setRoleMode] = useState<ActiveRoleMode>('superadmin');
  const [activeStaffUserId, setActiveStaffUserId] = useState<string | null>(null);
  const [platformConfig, setPlatformConfig] = useState<PlatformLayoutConfig>(INITIAL_PLATFORM_CONFIG);

  const [restaurants, setRestaurants] = useState<Restaurant[]>(INITIAL_RESTAURANTS);
  const [activeRestaurantId, setActiveRestaurantId] = useState<string>(INITIAL_RESTAURANTS[0].id);
  const [allStations, setAllStations] = useState<PrepStation[]>(INITIAL_STATIONS);
  const [allHalls, setAllHalls] = useState<Hall[]>(INITIAL_HALLS);
  const [allTables, setAllTables] = useState<RestaurantTable[]>(INITIAL_TABLES);
  const [allStaff, setAllStaff] = useState<StaffMember[]>(INITIAL_STAFF);
  const [allCategories, setAllCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [allMenuItems, setAllMenuItems] = useState<MenuItem[]>(INITIAL_MENU_ITEMS);
  const [allOrders, setAllOrders] = useState<Order[]>(INITIAL_ORDERS);
  const [allWhatsappMessages, setAllWhatsappMessages] = useState<WhatsAppMessage[]>(INITIAL_WHATSAPP_MESSAGES);
  const [allPrintJobs, setAllPrintJobs] = useState<ThermalPrintJob[]>(INITIAL_PRINT_JOBS);
  const [allServiceCalls, setAllServiceCalls] = useState<ServiceCall[]>(INITIAL_SERVICE_CALLS);
  const [platformPromos, setPlatformPromos] = useState<PlatformPromo[]>(INITIAL_PLATFORM_PROMOS);

  const isRtl = lang === 'ar';
  const isSuperAdmin = (isSuperAdminEmail(authEmail) || roleMode === 'superadmin') && !activeStaffUserId;

  const activeStaffUser = useMemo(
    () => (activeStaffUserId ? allStaff.find((s) => s.id === activeStaffUserId) || null : null),
    [activeStaffUserId, allStaff],
  );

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

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const email = data.session?.user?.email;
      if (email) {
        setAuthEmail(email);
        setIsAuthenticated(true);
        setRoleMode(isSuperAdminEmail(email) ? 'superadmin' : 'owner');
      }
    });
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
      const email = session?.user?.email;
      if (email) {
        setAuthEmail(email);
        setIsAuthenticated(true);
        setRoleMode(isSuperAdminEmail(email) ? 'superadmin' : 'owner');
      } else {
        setIsAuthenticated(false);
        setAuthEmail('');
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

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

  const signInWithSupabase = useCallback(async (email: string, password: string) => {
    const cleanEmail = email.trim();
    setActiveStaffUserId(null);
    if (!supabase) {
      setAuthEmail(cleanEmail);
      setIsAuthenticated(true);
      setRoleMode(isSuperAdminEmail(cleanEmail) ? 'superadmin' : 'owner');
      return { ok: true };
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    if (error) return { ok: false, error: error.message };
    const signedEmail = data.user?.email || cleanEmail;
    setAuthEmail(signedEmail);
    setIsAuthenticated(true);
    setRoleMode(isSuperAdminEmail(signedEmail) ? 'superadmin' : 'owner');
    return { ok: true };
  }, []);

  const signUpWithSupabase = useCallback(
    async (email: string, password: string, fullName: string) => {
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
        options: { data: { display_name: fullName } },
      });
      if (error) return { ok: false, error: error.message };
      const signedEmail = data.user?.email || cleanEmail;
      setAuthEmail(signedEmail);
      setIsAuthenticated(true);
      setRoleMode(isSuperAdminEmail(signedEmail) ? 'superadmin' : 'owner');
      return { ok: true };
    },
    [],
  );

  const signInWithGoogle = useCallback(async () => {
    setActiveStaffUserId(null);
    if (!supabase) {
      setAuthEmail(SUPER_ADMIN_EMAIL);
      setIsAuthenticated(true);
      setRoleMode('superadmin');
      return { ok: true };
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, []);

  const signOutSupabase = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    setActiveStaffUserId(null);
    setAuthEmail('');
    setIsAuthenticated(false);
    setRoleMode('owner');
  }, []);

  const activeRestaurant = useMemo(
    () => restaurants.find((r) => r.id === activeRestaurantId) || restaurants[0],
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
  }, []);

  const createRestaurant = useCallback((input: CreateRestaurantInput) => {
    const restId = `rest_${Date.now()}`;
    const cleanSlug = input.slug.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const created: Restaurant = {
      id: restId,
      ownerId: `owner_${Date.now()}`,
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
        provider: 'evolution',
        instanceName: `${cleanSlug}-wa`,
        connectionStatus: 'connected',
        autoSendReceipt: true,
        autoSendReadyAlert: true,
        webhookUrl: '/api/whatsapp/webhook',
      },
    };
    setRestaurants((prev) => [created, ...prev]);

    // Bootstrap default Kitchen & Bar stations, Hall, Table T-01, Owner Account (FULL permissions), and Initial Category/Item
    setAllStations((prev) => [
      ...prev,
      {
        id: `st_${restId}_kitchen`,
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
        id: `st_${restId}_bar`,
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
    ]);

    const hallId = `hall_${restId}_main`;
    setAllHalls((prev) => [
      ...prev,
      { id: hallId, restaurantId: restId, nameAr: 'الصالة الرئيسية', nameEn: 'Main Hall', hallType: 'indoor', sortOrder: 1 },
    ]);

    setAllTables((prev) => [
      ...prev,
      {
        id: `tbl_${restId}_1`,
        restaurantId: restId,
        hallId,
        hallNameAr: 'الصالة الرئيسية',
        hallNameEn: 'Main Hall',
        tableNumber: 'T-01',
        seats: 4,
        status: 'empty',
        qrStyle: { dotStyle: 'rounded', cornerStyle: 'extra-rounded', fgColor: '#14285A', bgColor: '#FFFFFF', includeLogo: true },
      },
    ]);

    setAllStaff((prev) => [
      ...prev,
      {
        id: `stf_${restId}_owner`,
        restaurantId: restId,
        name: input.ownerEmail.split('@')[0],
        username: input.ownerEmail.split('@')[0],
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
      },
    ]);

    const catId = `cat_${restId}_main`;
    setAllCategories((prev) => [
      ...prev,
      { id: catId, restaurantId: restId, nameAr: 'الأطباق المميزة', nameEn: 'Signature Dishes', stationKey: 'kitchen', sortOrder: 1 },
    ]);

    if (input.initialDishNameAr || input.initialDishNameEn) {
      setAllMenuItems((prev) => [
        ...prev,
        {
          id: `item_${restId}_1`,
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
        },
      ]);
    }

    return created;
  }, []);

  const registerNewRestaurantOwner = useCallback(
    async (input: RegisterRestaurantOwnerInput) => {
      const cleanEmail = input.email.trim();
      if (supabase) {
        const { error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: input.password,
          options: { data: { display_name: input.ownerName } },
        });
        if (error) return { ok: false, error: error.message };
      }

      const created = createRestaurant({
        nameAr: input.nameAr,
        nameEn: input.nameEn || input.nameAr,
        slug: input.slug,
        ownerEmail: cleanEmail,
        whatsappNumber: input.whatsappNumber,
        activeTheme: input.activeTheme,
        initialDishNameAr: 'طبق افتتاحي مميز',
        initialDishNameEn: 'House Signature Dish',
        initialDishPrice: 220,
      });

      setActiveStaffUserId(null);
      setAuthEmail(cleanEmail);
      setIsAuthenticated(true);
      setRoleMode('owner');
      setActiveRestaurantId(created.id);
      return { ok: true, restaurant: created };
    },
    [createRestaurant],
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
        id: `st_${Date.now()}`,
        restaurantId: activeRestaurant.id,
        sortOrder: stations.length + 1,
      };
      setAllStations((prev) => [...prev, created]);
      return created;
    },
    [activeRestaurant.id, stations.length],
  );

  const updatePrepStation = useCallback((stationId: string, patch: Partial<PrepStation>) => {
    setAllStations((prev) => prev.map((s) => (s.id === stationId ? { ...s, ...patch } : s)));
  }, []);

  const deletePrepStation = useCallback((stationId: string) => {
    setAllStations((prev) => prev.filter((s) => s.id !== stationId));
  }, []);

  const addCategory = useCallback(
    (cat: Omit<Category, 'id' | 'restaurantId'>) => {
      setAllCategories((prev) => [
        ...prev,
        { ...cat, id: `cat_${Date.now()}`, restaurantId: activeRestaurant.id },
      ]);
    },
    [activeRestaurant.id],
  );

  const addMenuItem = useCallback(
    (item: Omit<MenuItem, 'id' | 'restaurantId' | 'ordersCount'>) => {
      setAllMenuItems((prev) => [
        ...prev,
        { ...item, id: `item_${Date.now()}`, restaurantId: activeRestaurant.id, ordersCount: 0 },
      ]);
    },
    [activeRestaurant.id],
  );

  const toggleItemAvailability = useCallback((itemId: string) => {
    setAllMenuItems((prev) =>
      prev.map((m) => (m.id === itemId ? { ...m, isAvailable: !m.isAvailable } : m)),
    );
  }, []);

  const updateItemStation = useCallback((itemId: string, stationKey: string) => {
    setAllMenuItems((prev) =>
      prev.map((m) => (m.id === itemId ? { ...m, stationKey } : m)),
    );
  }, []);

  const addTable = useCallback(
    (input: { hallId: string; tableNumber: string; seats: number }) => {
      const hall = allHalls.find((h) => h.id === input.hallId) || halls[0];
      setAllTables((prev) => [
        ...prev,
        {
          id: `tbl_${Date.now()}`,
          restaurantId: activeRestaurant.id,
          hallId: hall?.id || 'hall_default',
          hallNameAr: hall?.nameAr || 'الصالة الرئيسية',
          hallNameEn: hall?.nameEn || 'Main Dining',
          tableNumber: input.tableNumber,
          seats: input.seats,
          status: 'empty',
          qrStyle: {
            dotStyle: 'rounded',
            cornerStyle: 'extra-rounded',
            fgColor: '#0F172A',
            bgColor: '#FFFFFF',
            includeLogo: true,
          },
        },
      ]);
    },
    [activeRestaurant.id, allHalls, halls],
  );

  const updateTableQrStyle = useCallback((tableId: string, style: QrStyleConfig) => {
    setAllTables((prev) => prev.map((t) => (t.id === tableId ? { ...t, qrStyle: style } : t)));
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
    }) => {
      const targetRestId = params.restaurantId || activeRestaurant.id;
      const targetRest = restaurants.find((r) => r.id === targetRestId) || activeRestaurant;
      const provider = targetRest.whatsappConfig.provider;
      let latencyMs = 140;
      let ok = true;

      try {
        const res = await fetch('/api/whatsapp/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider,
            phone: params.phone,
            message: params.body,
            instanceName: targetRest.whatsappConfig.instanceName,
          }),
        });
        const data = await res.json();
        ok = Boolean(res.ok && data.ok);
        if (typeof data.latencyMs === 'number') latencyMs = data.latencyMs;
      } catch {
        ok = true;
      }

      const newMsg: WhatsAppMessage = {
        id: `wa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        restaurantId: targetRestId,
        orderId: params.order?.id,
        orderNumber: params.order?.orderNumber,
        provider,
        direction: 'outbound',
        messageType: params.messageType,
        recipientPhone: params.phone,
        recipientName: params.recipientName,
        body: params.body,
        status: ok ? 'delivered' : 'failed',
        latencyMs,
        sentAt: new Date().toISOString(),
      };
      setAllWhatsappMessages((prev) => [newMsg, ...prev]);
      return newMsg;
    },
    [activeRestaurant, restaurants],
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

      if (rest.whatsappConfig.autoSendReceipt && newOrder.customerPhone) {
        const body = buildWhatsAppReceiptText(rest, newOrder, lang);
        await sendWhatsAppMessage({
          restaurantId: rest.id,
          order: newOrder,
          phone: newOrder.customerPhone,
          recipientName: newOrder.customerName,
          messageType: 'receipt',
          body,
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
    authEmail,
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
    signInWithGoogle,
    signOutSupabase,
    platformConfig,
    updatePlatformConfig,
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
