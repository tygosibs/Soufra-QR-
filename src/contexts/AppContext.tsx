import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { isRecoveryHandoffActive } from '../lib/recoveryHandoff';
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
import {
  isDelegatedSuperAdminEmail,
  isPermissionDeniedError,
  isPrimarySuperAdminEmail,
  isSupabaseConfigured,
  isSuperAdminEmail,
  supabase,
  type PlatformAdminPermissionKey,
  type PlatformAdminRecord,
  type PlatformAdminRole,
} from '../lib/supabaseClient';
import { isRealTenantUuid, isTygosDemoWriteBlocked } from '../lib/tygosCloudSync';
import { dispatchTelegramEvent } from '../lib/telegramClient';
import {
  buildWhatsAppReceiptText,
  buildWhatsAppShareUrl,
  PrinterTransport,
} from '../lib/thermalPrinter';
import { MENU_THEMES } from '../data/themes';
import {
  OfflineSyncOperation,
  broadcastStateSync,
  enqueueSyncOperation,
  getSyncOutbox,
  loadLocalSnapshot,
  saveLocalSnapshot,
  setSyncOutbox,
  subscribeStateSync,
} from '../lib/offlineSync';
import {
  AppLang,
  BuiltinThemeId,
  Category,
  CustomThemeLayoutConfig,
  CustomThemeRecord,
  CustomerOrderItemSnapshot,
  CustomerProfile,
  DailyHallAssignment,
  DishMediaEntry,
  DrawerExpense,
  FacilityPrefix,
  FacilityType,
  GadaanaMenuConfig,
  Hall,
  HeroMediaConfig,
  ItemAddon,
  ItemPrepState,
  LandingCustomSection,
  LandingOfferBanner,
  LandingSplashPromoConfig,
  LandingStudioConfig,
  MediaAspectPreset,
  MenuColorMode,
  MenuItem,
  MenuOffer,
  MenuStudioConfig,
  OperationalNotification,
  Order,
  OrderAuditEntry,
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
  SanforKnowledgeItem,
  ServiceCall,
  EffectivePermissions,
  StaffMember,
  StaffRole,
  ThemeColorSet,
  ThemeId,
  ThemeMeta,
  ThemeMetaOverride,
  ThermalPrintJob,
  TypographyConfig,
  WhatsAppConfig,
  WhatsAppMessage,
  WhatsAppMessageType,
  WorkShiftConfig,
  WorkShiftRecord,
} from '../types/soufra';
import { DEFAULT_LANDING_STUDIO } from '../data/landingSkins';
import { DEFAULT_MENU_TYPOGRAPHY, DEFAULT_SOUFRA_TYPOGRAPHY, normalizeTypographyConfig } from '../data/typographyCatalog';
import { createDefaultTygosCms, INITIAL_TIGO_KNOWLEDGE } from '../data/tygosUnits';
import type { SalatyUiStyle, TigoKnowledgeEntry, TygosCmsConfig, TygosUnitId } from '../types/tygos';

const LEGACY_PLACEHOLDER_LOGO = '/assets/aistudio/soufra_QR_logo_3920b39d.png';
const BRAND_LOGO_URL = '/assets/aistudio/soufra_QR_logo_218efa08.png';
const PLATFORM_BRAND_LOGO_URL = '/assets/aistudio/Tygos_program_logo_5b286131.png';

function normalizeLogoUrl(url?: string | null): string {
  const clean = (url || '').trim();
  if (!clean || clean === LEGACY_PLACEHOLDER_LOGO) return BRAND_LOGO_URL;
  return clean;
}

function normalizePlatformLogoUrl(url?: string | null): string {
  const clean = (url || '').trim();
  if (!clean || clean === LEGACY_PLACEHOLDER_LOGO || clean === BRAND_LOGO_URL) {
    return PLATFORM_BRAND_LOGO_URL;
  }
  return clean;
}

const SOUFRA_MEDIA_ADDON_TAG = '__SOUFRA_MEDIA__';
const SOUFRA_ITEM_OFFER_TAG = '__SOUFRA_ITEM_OFFER__';
const OFFER_META_REGEX = /<!--SOUFRA_OFFER_META:([\s\S]*?)-->/;

export const DEFAULT_MENU_STUDIO: MenuStudioConfig = {
  motionStyle: 'smooth-up',
  tilt3D: true,
  shineEffect: true,
  cardRadiusPx: 18,
  displayMode: 'animated',
  surfaceStyle: 'bordered',
  imageShape: 'default',
  densityMode: 'comfortable',
  happyHour: {
    enabled: false,
    startTime: '14:00',
    endTime: '17:00',
    discountPercent: 15,
    labelAr: 'ساعة السعادة — خصم فوري',
    labelEn: 'Happy Hour — Instant Off',
  },
};

interface DishOfferMeta {
  originalPrice?: number;
  offerKind?: MenuItem['offerKind'];
  offerLabelAr?: string;
  offerLabelEn?: string;
  dailyDealActive?: boolean;
}

function encodeAddonsWithMedia(
  addons: ItemAddon[] = [],
  mediaGallery?: DishMediaEntry[],
  offerMeta?: DishOfferMeta,
): Array<Record<string, unknown>> {
  const cleanAddons = addons.filter(
    (a) => a && a.nameAr !== SOUFRA_MEDIA_ADDON_TAG && a.nameAr !== SOUFRA_ITEM_OFFER_TAG,
  );
  const result: Array<Record<string, unknown>> = cleanAddons.map((a) => ({
    nameAr: a.nameAr,
    nameEn: a.nameEn,
    price: Number(a.price || 0),
  }));
  const cleanMedia = (mediaGallery || []).filter((m) => m && m.url?.trim());
  if (cleanMedia.length > 0) {
    result.push({
      nameAr: SOUFRA_MEDIA_ADDON_TAG,
      nameEn: JSON.stringify(cleanMedia),
      price: 0,
    });
  }
  const hasOfferMeta =
    offerMeta &&
    ((typeof offerMeta.originalPrice === 'number' && offerMeta.originalPrice > 0) ||
      (offerMeta.offerKind && offerMeta.offerKind !== 'none') ||
      Boolean(offerMeta.offerLabelAr?.trim()) ||
      Boolean(offerMeta.offerLabelEn?.trim()) ||
      Boolean(offerMeta.dailyDealActive));
  if (hasOfferMeta && offerMeta) {
    result.push({
      nameAr: SOUFRA_ITEM_OFFER_TAG,
      nameEn: JSON.stringify({
        op: offerMeta.originalPrice,
        ok: offerMeta.offerKind || 'none',
        la: offerMeta.offerLabelAr || '',
        le: offerMeta.offerLabelEn || '',
        dd: Boolean(offerMeta.dailyDealActive),
      }),
      price: 0,
    });
  }
  return result;
}

function decodeAddonsAndMedia(
  rawAddons: unknown,
  rawMediaCol?: unknown,
): { addons: ItemAddon[]; mediaGallery: DishMediaEntry[]; offerMeta: DishOfferMeta } {
  const addons: ItemAddon[] = [];
  let mediaGallery: DishMediaEntry[] = Array.isArray(rawMediaCol)
    ? (rawMediaCol as DishMediaEntry[])
    : [];
  let offerMeta: DishOfferMeta = {};

  if (Array.isArray(rawAddons)) {
    for (const entry of rawAddons) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      if (obj.nameAr === SOUFRA_MEDIA_ADDON_TAG && typeof obj.nameEn === 'string') {
        try {
          const parsed = JSON.parse(obj.nameEn);
          if (Array.isArray(parsed) && mediaGallery.length === 0) {
            mediaGallery = parsed as DishMediaEntry[];
          }
        } catch {
          // ignore invalid tag
        }
        continue;
      }
      if (obj.nameAr === SOUFRA_ITEM_OFFER_TAG && typeof obj.nameEn === 'string') {
        try {
          const parsed = JSON.parse(obj.nameEn) as Record<string, any>;
          if (parsed && typeof parsed === 'object') {
            offerMeta = {
              originalPrice:
                typeof parsed.op === 'number' && parsed.op > 0 ? parsed.op : undefined,
              offerKind: parsed.ok || 'none',
              offerLabelAr: parsed.la || undefined,
              offerLabelEn: parsed.le || undefined,
              dailyDealActive: Boolean(parsed.dd),
            };
          }
        } catch {
          // ignore invalid offer tag
        }
        continue;
      }
      addons.push({
        nameAr: String(obj.nameAr || ''),
        nameEn: String(obj.nameEn || obj.nameAr || ''),
        price: Number(obj.price || 0),
      });
    }
  }
  return { addons, mediaGallery, offerMeta };
}

function mapDbMenuItem(m: Record<string, any>, stationKey: string): MenuItem {
  const { addons, mediaGallery, offerMeta } = decodeAddonsAndMedia(m.addons, m.media_gallery);
  return {
    id: m.id,
    restaurantId: m.restaurant_id,
    categoryId: m.category_id,
    nameAr: m.name,
    nameEn: m.name_en || m.name,
    descriptionAr: m.description || '',
    descriptionEn: m.description_en || '',
    basePrice: Number(m.base_price ?? 0),
    originalPrice: offerMeta.originalPrice,
    offerKind: offerMeta.offerKind,
    offerLabelAr: offerMeta.offerLabelAr,
    offerLabelEn: offerMeta.offerLabelEn,
    dailyDealActive: offerMeta.dailyDealActive,
    imageUrl: m.image_url || '/src/assets/images/dish_wagyu_steak_1795708400681.jpg',
    mediaGallery,
    calories: m.calories ?? undefined,
    isSpicy: Boolean(m.is_spicy),
    isAvailable: m.is_available ?? true,
    isHidden: Boolean(m.is_hidden),
    disabledBranchIds: Array.isArray(m.disabled_branch_ids) ? m.disabled_branch_ids : [],
    ordersCount: Number(m.orders_count ?? 0),
    sizes: Array.isArray(m.sizes) ? m.sizes : [],
    addons,
    badge: m.badge === 'trending_week' ? 'best_seller' : m.badge || 'none',
    stationKey,
    sortOrder: Number(m.sort_order ?? 0),
  };
}

function toDbOfferPlacement(
  placement: MenuOffer['placement'],
): 'top' | 'above_grid' | 'below_grid' | 'floating' | 'popup_welcome' {
  if (placement === 'fullscreen_splash') return 'popup_welcome';
  if (placement === 'in_feed') return 'above_grid';
  return placement;
}

function encodeOfferSubtitleMeta(subtitleEn: string, offer: MenuOffer): string {
  const cleanSub = (subtitleEn || '').replace(OFFER_META_REGEX, '').trim();
  const hasExtended =
    offer.placement === 'fullscreen_splash' ||
    offer.placement === 'in_feed' ||
    Boolean(offer.backgroundImageUrl) ||
    typeof offer.backgroundOpacity === 'number' ||
    Boolean(offer.videoUrl) ||
    Boolean(offer.aspectPreset) ||
    Boolean(offer.ctaLabelAr) ||
    Boolean(offer.ctaLabelEn) ||
    (offer.marqueeDirection && offer.marqueeDirection !== 'auto') ||
    Boolean(offer.requireSignupCopyFlow);
  if (!hasExtended) return cleanSub;
  const meta: Record<string, unknown> = {
    pl: offer.placement,
    bgImg: offer.backgroundImageUrl || '',
    bgOp: offer.backgroundOpacity ?? 25,
    vid: offer.videoUrl || '',
    asp: offer.aspectPreset || 'auto',
    cAr: offer.ctaLabelAr || '',
    cEn: offer.ctaLabelEn || '',
    dir: offer.marqueeDirection || 'auto',
    regCopy: Boolean(offer.requireSignupCopyFlow),
  };
  return `${cleanSub} <!--SOUFRA_OFFER_META:${JSON.stringify(meta)}-->`.trim();
}

function mapDbMenuOffer(o: Record<string, any>): MenuOffer {
  const rawSubEn = String(o.subtitle_en || o.subtitle || '');
  const match = rawSubEn.match(OFFER_META_REGEX);
  let meta: Record<string, any> = {};
  if (match && match[1]) {
    try {
      meta = JSON.parse(match[1]) || {};
    } catch {
      meta = {};
    }
  }
  const cleanSubEn = rawSubEn.replace(OFFER_META_REGEX, '').trim();
  return {
    id: o.id,
    restaurantId: o.restaurant_id,
    titleAr: o.title,
    titleEn: o.title_en || o.title,
    subtitleAr: o.subtitle || '',
    subtitleEn: cleanSubEn,
    placement: (meta.pl || o.placement || 'top') as MenuOffer['placement'],
    animation: (o.animation || 'marquee') as MenuOffer['animation'],
    marqueeDirection: (meta.dir || 'auto') as MenuOffer['marqueeDirection'],
    requireSignupCopyFlow: Boolean(meta.regCopy),
    bgColor: o.bg_color || '#B45309',
    textColor: o.text_color || '#FFFFFF',
    promoCode: o.promo_code || '',
    discountPercent: Number(o.discount_percent || 0),
    targetPhone: o.target_phone || undefined,
    packagePricePerPerson: o.package_price_per_person ? Number(o.package_price_per_person) : undefined,
    askPreferredDate: Boolean(o.ask_preferred_date),
    backgroundImageUrl: meta.bgImg || o.background_image_url || undefined,
    backgroundOpacity:
      typeof meta.bgOp === 'number'
        ? meta.bgOp
        : typeof o.background_opacity === 'number'
          ? o.background_opacity
          : undefined,
    videoUrl: meta.vid || o.video_url || undefined,
    aspectPreset: (meta.asp || o.aspect_preset || 'auto') as MediaAspectPreset,
    ctaLabelAr: meta.cAr || undefined,
    ctaLabelEn: meta.cEn || undefined,
    isActive: o.is_active ?? true,
    sortOrder: Number(o.sort_order ?? 0),
  };
}

const DUAL_COLORS_STORAGE_KEY = 'soufra_dual_colors_v1';

interface DualColorEntry {
  lightThemeColors?: Partial<ThemeColorSet>;
  darkThemeColors?: Partial<ThemeColorSet>;
  menuTypography?: TypographyConfig;
  menuStudio?: MenuStudioConfig;
  gadaanaMenu?: GadaanaMenuConfig;
  subscribedUnits?: TygosUnitId[];
  salatyUiStyle?: SalatyUiStyle;
}

function readDualColorsMap(): Record<string, DualColorEntry> {
  try {
    if (typeof window === 'undefined') return {};
    const raw = localStorage.getItem(DUAL_COLORS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeDualColorsForRest(restId: string, entry: DualColorEntry) {
  try {
    if (typeof window === 'undefined' || !restId) return;
    const all = readDualColorsMap();
    all[restId] = {
      lightThemeColors: entry.lightThemeColors ?? all[restId]?.lightThemeColors,
      darkThemeColors: entry.darkThemeColors ?? all[restId]?.darkThemeColors,
      menuTypography: entry.menuTypography ?? all[restId]?.menuTypography,
      menuStudio: entry.menuStudio ?? all[restId]?.menuStudio,
      gadaanaMenu: entry.gadaanaMenu ?? all[restId]?.gadaanaMenu,
      subscribedUnits: entry.subscribedUnits ?? all[restId]?.subscribedUnits,
      salatyUiStyle: entry.salatyUiStyle ?? all[restId]?.salatyUiStyle,
    };
    localStorage.setItem(DUAL_COLORS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
}

function extractMenuStyleFromWp(wp: unknown): DualColorEntry {
  if (!wp || typeof wp !== 'object') return {};
  const meta = (wp as Record<string, any>).__menuStyle;
  if (!meta || typeof meta !== 'object') return {};
  return {
    lightThemeColors:
      meta.lightThemeColors && typeof meta.lightThemeColors === 'object'
        ? (meta.lightThemeColors as Partial<ThemeColorSet>)
        : undefined,
    darkThemeColors:
      meta.darkThemeColors && typeof meta.darkThemeColors === 'object'
        ? (meta.darkThemeColors as Partial<ThemeColorSet>)
        : undefined,
    menuTypography:
      meta.menuTypography && typeof meta.menuTypography === 'object'
        ? normalizeTypographyConfig(meta.menuTypography as Partial<TypographyConfig>, DEFAULT_MENU_TYPOGRAPHY)
        : undefined,
    menuStudio:
      meta.menuStudio && typeof meta.menuStudio === 'object'
        ? ({
            ...DEFAULT_MENU_STUDIO,
            ...(meta.menuStudio as Partial<MenuStudioConfig>),
            happyHour: {
              ...DEFAULT_MENU_STUDIO.happyHour,
              ...((meta.menuStudio as Partial<MenuStudioConfig>).happyHour || {}),
            },
          } as MenuStudioConfig)
        : undefined,
    gadaanaMenu:
      meta.gadaanaMenu && typeof meta.gadaanaMenu === 'object'
        ? (meta.gadaanaMenu as GadaanaMenuConfig)
        : undefined,
    subscribedUnits: Array.isArray(meta.subscribedUnits)
      ? (meta.subscribedUnits as TygosUnitId[])
      : undefined,
    salatyUiStyle:
      typeof meta.salatyUiStyle === 'string'
        ? (meta.salatyUiStyle as SalatyUiStyle)
        : undefined,
  };
}

export type ActiveRoleMode =
  | 'superadmin'
  | 'owner'
  | 'manager'
  | 'accountant'
  | 'cashier'
  | 'captain'
  | 'host'
  | 'station_staff';

export const STAFF_ROLE_RANK: Record<StaffRole, number> = {
  owner: 100,
  general_manager: 90,
  manager: 80,
  branch_manager: 70,
  accountant: 65,
  hall_manager: 60,
  cashier: 40,
  captain: 35,
  host: 35,
  kitchen: 30,
  bar: 30,
  pastry: 30,
  station_staff: 25,
};

export function getStaffRoleRank(role?: StaffRole | null): number {
  if (!role) return 0;
  return STAFF_ROLE_RANK[role] ?? 20;
}

export function canActorManageStaff(
  actorRole: StaffRole | 'superadmin',
  targetRole: StaffRole,
): boolean {
  if (targetRole === 'owner') return false;
  if (actorRole === 'superadmin' || actorRole === 'owner') return true;
  return getStaffRoleRank(actorRole) > getStaffRoleRank(targetRole);
}

interface SubmitOrderInput {
  restaurantId: string;
  customerName: string;
  customerPhone: string;
  customerGender?: 'male' | 'female' | '';
  customerAgeGroup?: string;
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
    guestName?: string;
  }>;
}

interface CreateRestaurantInput {
  nameAr: string;
  nameEn: string;
  slug: string;
  ownerName?: string;
  ownerPhone?: string;
  ownerEmail: string;
  ownerBirthDate?: string;
  whatsappNumber: string;
  activeTheme: ThemeId;
  facilityType?: FacilityType;
  mainBranchNameAr?: string;
  mainBranchNameEn?: string;
  mainBranchAddress?: string;
  initialShifts?: WorkShiftConfig[];
  initialDishNameAr?: string;
  initialDishNameEn?: string;
  initialDishPrice?: number;
  subscribedUnits?: TygosUnitId[];
  salatyUiStyle?: SalatyUiStyle;
}

interface RegisterRestaurantOwnerInput {
  ownerName: string;
  ownerPhone: string;
  ownerBirthDate?: string;
  email: string;
  password: string;
  nameAr: string;
  nameEn: string;
  slug: string;
  whatsappNumber: string;
  activeTheme: ThemeId;
  facilityType?: FacilityType;
  mainBranchNameAr?: string;
  mainBranchNameEn?: string;
  mainBranchAddress?: string;
  initialShifts?: WorkShiftConfig[];
  useExistingSession?: boolean;
  authMode?: 'signup' | 'signin';
  subscribedUnits?: TygosUnitId[];
  salatyUiStyle?: SalatyUiStyle;
}

interface AppContextValue {
  lang: AppLang;
  isRtl: boolean;
  setLang: (lang: AppLang) => void;
  toggleLang: () => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  supabaseReady: boolean;
  isOnline: boolean;
  pendingSyncCount: number;
  forceSyncNow: () => Promise<void>;
  notifications: OperationalNotification[];
  emitNotification: (input: Omit<OperationalNotification, 'id' | 'createdAt' | 'dismissedByIds'>) => void;
  dismissNotification: (notificationId: string, actorKey: string) => void;
  clearAllNotificationsForActor: (actorKey: string) => void;
  authUserId: string | null;
  authEmail: string;
  authError: string;
  clearAuthError: () => void;
  dbPermissionError: string;
  clearDbPermissionError: () => void;
  isAuthenticated: boolean;
  isSuperAdmin: boolean;
  isPrimarySuperAdmin: boolean;
  isPlatformAdmin: boolean;
  platformAdminRole: PlatformAdminRole | null;
  platformAdminProfile: PlatformAdminRecord | null;
  hasPlatformPermission: (perm: PlatformAdminPermissionKey) => boolean;
  refreshPlatformAdminProfile: () => Promise<PlatformAdminRecord | null>;
  roleMode: ActiveRoleMode;
  setRoleMode: (mode: ActiveRoleMode) => void;
  activeStaffUser: StaffMember | null;
  staffPortalToken: string | null;
  signInWithSupabase: (
    email: string,
    password: string,
  ) => Promise<{ ok: boolean; isSuper?: boolean; hasOwnedRestaurant?: boolean; error?: string }>;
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
  signInWithGoogleIdToken: (
    idToken: string,
    nonce?: string,
  ) => Promise<{
    ok: boolean;
    email?: string;
    hasOwnedRestaurant?: boolean;
    isSuper?: boolean;
    error?: string;
  }>;
  signOutSupabase: () => Promise<void>;

  platformConfig: PlatformLayoutConfig;
  updatePlatformConfig: (patch: Partial<PlatformLayoutConfig>) => void;

  customThemes: CustomThemeRecord[];
  allThemes: ThemeMeta[];
  injectCustomTheme: (input: {
    number: number;
    nameAr: string;
    nameEn: string;
    descriptionAr: string;
    descriptionEn: string;
    layoutConfig: CustomThemeLayoutConfig;
    cssCode?: string;
    htmlCode?: string;
  }) => Promise<CustomThemeRecord | null>;
  updateCustomTheme: (
    themeId: string,
    patch: Partial<{
      number: number;
      nameAr: string;
      nameEn: string;
      descriptionAr: string;
      descriptionEn: string;
      layoutConfig: CustomThemeLayoutConfig;
      cssCode: string;
      htmlCode: string;
      isActive: boolean;
    }>,
  ) => Promise<boolean>;
  deleteCustomTheme: (themeId: string) => Promise<void>;
  updateThemeOverride: (themeId: ThemeId, override: ThemeMetaOverride) => void;

  demoZeroed: boolean;
  toggleZeroDemoData: (zeroOut: boolean) => void;

  restaurants: Restaurant[];
  activeRestaurantId: string;
  setActiveRestaurantId: (id: string) => void;
  hydrateRestaurantWorkspace: (restId: string) => Promise<void>;
  activeRestaurant: Restaurant;

  stations: PrepStation[];
  halls: Hall[];
  tables: RestaurantTable[];
  staff: StaffMember[];
  categories: Category[];
  menuItems: MenuItem[];
  publishedCategories: Category[];
  publishedMenuItems: MenuItem[];
  hasUnpublishedMenuChanges: boolean;
  publishMenuChanges: () => void;
  discardMenuDraft: () => void;
  orders: Order[];
  allBranchOrders: Order[];
  whatsappMessages: WhatsAppMessage[];
  printJobs: ThermalPrintJob[];
  serviceCalls: ServiceCall[];
  platformPromos: PlatformPromo[];
  customers: CustomerProfile[];
  menuOffers: MenuOffer[];
  restaurantPromos: RestaurantPromoCode[];
  shifts: WorkShiftRecord[];
  allBranchShifts: WorkShiftRecord[];
  drawerExpenses: DrawerExpense[];
  allBranchDrawerExpenses: DrawerExpense[];

  updateRestaurant: (id: string, patch: Partial<Restaurant>) => void;
  createRestaurant: (input: CreateRestaurantInput) => Restaurant;
  seedTurnkeyVenueAssets: (input: {
    restaurantId: string;
    stations: Array<{
      stationKey: string;
      nameAr: string;
      nameEn: string;
      color: string;
      screenType: 'prep' | 'captain' | 'cashier';
    }>;
    halls: Array<{
      nameAr: string;
      nameEn: string;
      hallType: Hall['hallType'];
      prefix: string;
      tableCount: number;
      seatsPerTable: number;
    }>;
    categories: Array<{
      key: string;
      nameAr: string;
      nameEn: string;
    }>;
    menuItems: Array<{
      nameAr: string;
      nameEn: string;
      descriptionAr?: string;
      descriptionEn?: string;
      categoryKey: string;
      basePrice: number;
      stationKey: string;
      sizes?: Array<{ nameAr: string; nameEn: string; price: number }>;
    }>;
  }) => { createdItems: Array<{ id: string; nameAr: string; nameEn: string; basePrice: number }> };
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
  updateThemeSettings: (
    theme: ThemeId,
    primaryColor: string,
    colorMode: MenuColorMode,
    menuColumns: 1 | 2 | 3,
    dualColors?: {
      lightThemeColors?: Partial<ThemeColorSet>;
      darkThemeColors?: Partial<ThemeColorSet>;
      menuTypography?: TypographyConfig;
      menuStudio?: MenuStudioConfig;
      gadaanaMenu?: GadaanaMenuConfig;
    },
  ) => void;
  updateWhatsappConfig: (config: Partial<WhatsAppConfig>) => void;

  // Dynamic Kitchen Screens / Stations
  addPrepStation: (station: Omit<PrepStation, 'id' | 'restaurantId' | 'sortOrder'>) => PrepStation;
  updatePrepStation: (stationId: string, patch: Partial<PrepStation>) => void;
  deletePrepStation: (stationId: string) => void;

  // Menu & Routing
  addCategory: (cat: Omit<Category, 'id' | 'restaurantId'>) => void;
  updateCategory: (categoryId: string, patch: Partial<Category>) => void;
  reorderCategories: (orderedCategoryIds: string[]) => void;
  addMenuItem: (item: Omit<MenuItem, 'id' | 'restaurantId' | 'ordersCount'>) => void;
  updateMenuItem: (itemId: string, patch: Partial<MenuItem>) => void;
  reorderMenuItems: (categoryId: string, orderedItemIds: string[]) => void;
  toggleItemAvailability: (itemId: string) => void;
  toggleItemHidden: (itemId: string) => void;
  toggleItemBranchAvailability: (itemId: string, branchId: string) => void;
  updateItemStation: (itemId: string, stationKey: string) => void;

  // Halls, Tables & QR
  addHall: (input: { nameAr: string; nameEn?: string; hallType: Hall['hallType'] }) => Hall;
  assignCaptainToHallForShift: (input: {
    hallId: string;
    shiftSlot: string;
    captainId: string;
    captainName: string;
    date?: string;
    tableFrom?: string;
    tableTo?: string;
    tableNumbers?: string[];
    assignedByName?: string;
  }) => void;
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
  addStaffMember: (member: Omit<StaffMember, 'id' | 'restaurantId' | 'lastLoginAt'>) => StaffMember | null;
  updateStaffMember: (staffId: string, patch: Partial<StaffMember>) => void;
  toggleStaffPermission: (staffId: string, key: keyof StaffMember['permissions']) => void;
  toggleStaffScreen: (staffId: string, screenKey: string) => void;
  updateStaffBranch: (staffId: string, branchId: string, branchName: string) => void;
  saveStaffAccessConfig: (
    staffId: string,
    patch: {
      permissions?: EffectivePermissions;
      allowedScreens?: string[];
      allowedStations?: string[];
      branchId?: string;
      branchName?: string;
      birthDate?: string;
      name?: string;
      phone?: string;
      jobTitleAr?: string;
      role?: StaffRole;
    },
  ) => void;
  toggleStaffSuspension: (staffId: string) => void;

  // Guest CRM, Offers & Promos
  registerGuestCustomer: (input: {
    restaurantId: string;
    fullName: string;
    phone: string;
    preferredOrderType: OrderType;
    gender?: 'male' | 'female' | '';
    ageGroup?: string;
    address?: string;
    birthDate?: string;
    branchId?: string;
    branchName?: string;
  }) => Promise<CustomerProfile | null>;
  lookupGuestByPhone: (restaurantId: string, phone: string, sessionToken?: string) => Promise<CustomerProfile | null>;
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
  updateShiftOpeningFloat: (shiftId: string, newFloat: number, actorName: string) => void;
  addDrawerExpense: (input: { shiftId: string; cashierName: string; amount: number; description: string; note?: string }) => DrawerExpense | null;

  // Orders, Kitchen Routing, Printing & WhatsApp
  submitOrder: (input: SubmitOrderInput) => Promise<Order>;
  addItemsToOpenOrder: (orderId: string, items: SubmitOrderInput['items'], actorName: string) => Promise<Order | null>;
  editOpenOrderWithReason: (
    orderId: string,
    patch: { items?: OrderItem[]; discountAmount?: number; cancelOrder?: boolean; reason: string; actorName: string },
  ) => boolean;
  advanceOrderItemPrepState: (orderId: string, orderItemId: string, nextState: ItemPrepState, actorName: string) => void;
  settleOrder: (
    orderId: string,
    method: PaymentMethod,
    splitDetails?: { cashAmount?: number; visaAmount?: number; cashReceived?: number; actorName?: string },
  ) => void;
  reopenClosedOrder: (orderId: string, reason: string, actorName: string) => boolean;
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
  logoUrl: BRAND_LOGO_URL,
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
  const [customThemes, setCustomThemes] = useState<CustomThemeRecord[]>(() => {
    try {
      const raw = typeof window !== 'undefined' ? localStorage.getItem('soufra_custom_themes_v1') : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as CustomThemeRecord[];
      }
    } catch {
      // ignore
    }
    return [];
  });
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
  const [allNotifications, setAllNotifications] = useState<OperationalNotification[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() => getSyncOutbox().length);

  // Draft -> Preview -> Publish snapshot state per restaurant
  const [publishedCategoriesByRest, setPublishedCategoriesByRest] = useState<Record<string, Category[]>>({});
  const [publishedMenuItemsByRest, setPublishedMenuItemsByRest] = useState<Record<string, MenuItem[]>>({});
  const [draftDirtyRestIds, setDraftDirtyRestIds] = useState<Record<string, boolean>>({});

  const loadingRestaurantsRef = useRef<boolean>(false);
  const lastLoadedAtRef = useRef<number>(0);
  const restaurantsRef = useRef<Restaurant[]>(restaurants);
  restaurantsRef.current = restaurants;
  const customThemesRef = useRef<CustomThemeRecord[]>(customThemes);
  customThemesRef.current = customThemes;
  const authEmailRef = useRef<string>(authEmail);
  authEmailRef.current = authEmail;
  const authUserIdRef = useRef<string | null>(authUserId);
  authUserIdRef.current = authUserId;
  const draftDirtyRef = useRef<Record<string, boolean>>(draftDirtyRestIds);
  draftDirtyRef.current = draftDirtyRestIds;
  const activeStaffUserIdRef = useRef<string | null>(activeStaffUserId);
  activeStaffUserIdRef.current = activeStaffUserId;
  // In-memory staff portal session token (never persisted in localStorage)
  const staffPortalTokenRef = useRef<string | null>(null);
  const [staffPortalToken, setStaffPortalToken] = useState<string | null>(null);
  const activeRestaurantIdRef = useRef<string>(activeRestaurantId);
  activeRestaurantIdRef.current = activeRestaurantId;
  const publicMenuRestIdRef = useRef<string | null>(publicMenuRestId);
  publicMenuRestIdRef.current = publicMenuRestId;
  const allOrdersRef = useRef<Order[]>(allOrders);
  allOrdersRef.current = allOrders;
  const allMenuItemsRef = useRef<MenuItem[]>(allMenuItems);
  allMenuItemsRef.current = allMenuItems;
  const allTablesRef = useRef<RestaurantTable[]>(allTables);
  allTablesRef.current = allTables;
  const allShiftsRef = useRef<WorkShiftRecord[]>(allShifts);
  allShiftsRef.current = allShifts;
  const allServiceCallsRef = useRef<ServiceCall[]>(allServiceCalls);
  allServiceCallsRef.current = allServiceCalls;
  const overdueAlertedRef = useRef<Set<string>>(new Set());
  const instanceIdRef = useRef<string>(
    `inst_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  );
  const liveChannelRef = useRef<ReturnType<NonNullable<typeof supabase>['channel']> | null>(null);
  const liveChannelRestIdRef = useRef<string>('');
  const liveChannelSubscribedRef = useRef<boolean>(false);
  const isFlushingOutboxRef = useRef<boolean>(false);
  const locallyEmittedIdsRef = useRef<Map<string, number>>(new Map());
  const dismissedNotifKeysRef = useRef<Map<string, Set<string>>>(new Map());
  const liveSnapshotCacheRef = useRef<
    Record<
      string,
      {
        initialized: boolean;
        orderIds: Set<string>;
        readyItemIds: Set<string>;
        pendingCallIds: Set<string>;
        tableStatuses: Map<string, RestaurantTable['status']>;
      }
    >
  >({});

  const [platformAdminProfile, setPlatformAdminProfile] = useState<PlatformAdminRecord | null>(null);
  const [platformAdminResolved, setPlatformAdminResolved] = useState<boolean>(false);
  const isRtl = lang === 'ar';

  const normalizedAuthEmail = authEmail.trim().toLowerCase();
  const isPrimarySuperAdmin =
    !activeStaffUserId &&
    (isPrimarySuperAdminEmail(normalizedAuthEmail) ||
      (platformAdminProfile?.email === normalizedAuthEmail &&
        platformAdminProfile.role === 'primary_super_admin' &&
        platformAdminProfile.isActive));

  const platformAdminRole: PlatformAdminRole | null = activeStaffUserId
    ? null
    : isPrimarySuperAdmin
      ? 'primary_super_admin'
      : platformAdminProfile?.email === normalizedAuthEmail && platformAdminProfile.isActive
        ? platformAdminProfile.role
        : platformAdminResolved
          ? null
          : isDelegatedSuperAdminEmail(normalizedAuthEmail)
            ? 'super_admin'
            : null;

  const isSuperAdmin =
    !activeStaffUserId &&
    (platformAdminRole === 'primary_super_admin' ||
      platformAdminRole === 'super_admin' ||
      (!platformAdminResolved && roleMode === 'superadmin'));

  const isPlatformAdmin = !activeStaffUserId && platformAdminRole !== null;

  const hasPlatformPermission = useCallback(
    (perm: PlatformAdminPermissionKey): boolean => {
      if (activeStaffUserId) return false;
      if (platformAdminRole === 'primary_super_admin' || platformAdminRole === 'super_admin') {
        return true;
      }
      if (
        platformAdminProfile &&
        platformAdminProfile.email === normalizedAuthEmail &&
        platformAdminProfile.isActive
      ) {
        return Boolean(platformAdminProfile.permissions?.[perm]);
      }
      return false;
    },
    [activeStaffUserId, normalizedAuthEmail, platformAdminProfile, platformAdminRole],
  );

  const refreshPlatformAdminProfile = useCallback(async (): Promise<PlatformAdminRecord | null> => {
    const email = authEmailRef.current.trim().toLowerCase();
    if (!email || activeStaffUserIdRef.current) {
      setPlatformAdminProfile(null);
      setPlatformAdminResolved(false);
      return null;
    }
    if (!supabase) {
      setPlatformAdminProfile(null);
      setPlatformAdminResolved(false);
      return null;
    }
    try {
      const { data, error } = await supabase.rpc('get_my_platform_admin_profile');
      if (error) {
        // Migration 20260105 may not be applied on live Supabase yet — keep safe email fallback
        if (error.code === 'PGRST202' || (error.message || '').includes('does not exist')) {
          setPlatformAdminProfile(null);
          setPlatformAdminResolved(false);
          return null;
        }
        return null;
      }
      if (data && typeof data === 'object' && (data as Record<string, unknown>).role) {
        const raw = data as Record<string, any>;
        const rec: PlatformAdminRecord = {
          id: String(raw.id || ''),
          email: String(raw.email || email).toLowerCase(),
          fullName: String(raw.fullName || ''),
          role: raw.role as PlatformAdminRole,
          isProtected: Boolean(raw.isProtected),
          isActive: Boolean(raw.isActive ?? true),
          permissions:
            raw.permissions && typeof raw.permissions === 'object'
              ? (raw.permissions as PlatformAdminRecord['permissions'])
              : {},
          notes: raw.notes ? String(raw.notes) : '',
          appointedByEmail: raw.appointedByEmail ? String(raw.appointedByEmail) : '',
          createdAt: raw.createdAt ? String(raw.createdAt) : undefined,
          updatedAt: raw.updatedAt ? String(raw.updatedAt) : undefined,
        };
        setPlatformAdminProfile(rec);
        setPlatformAdminResolved(true);
        if (rec.isActive && (rec.role === 'primary_super_admin' || rec.role === 'super_admin')) {
          setRoleMode('superadmin');
        } else if (!rec.isActive && !isPrimarySuperAdminEmail(email)) {
          setRoleMode('owner');
        }
        return rec;
      }
      // Explicitly not in platform_admins (or deactivated)
      setPlatformAdminProfile(null);
      setPlatformAdminResolved(true);
      if (!isPrimarySuperAdminEmail(email)) {
        setRoleMode((prev) => (prev === 'superadmin' ? 'owner' : prev));
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!supabase || !isAuthenticated || !authEmail || activeStaffUserId) {
      if (!isAuthenticated || activeStaffUserId) {
        setPlatformAdminProfile(null);
        setPlatformAdminResolved(false);
      }
      return;
    }
    void refreshPlatformAdminProfile();
  }, [activeStaffUserId, authEmail, isAuthenticated, refreshPlatformAdminProfile]);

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

  const loadRestaurantsFromSupabase = useCallback(async (userId?: string | null, force = false, userEmail?: string | null): Promise<{ hasOwnedRestaurant: boolean; isSuper: boolean }> => {
    const effectiveEmail = (userEmail || authEmailRef.current || '').trim().toLowerCase();
    let superAdminViewer = isPrimarySuperAdminEmail(effectiveEmail);
    if (!superAdminViewer && supabase && userId && !activeStaffUserIdRef.current) {
      try {
        const { data: paData, error: paErr } = await supabase.rpc('get_my_platform_admin_profile');
        if (!paErr) {
          if (paData && typeof paData === 'object' && (paData as Record<string, unknown>).role) {
            const raw = paData as Record<string, any>;
            const rec: PlatformAdminRecord = {
              id: String(raw.id || ''),
              email: String(raw.email || effectiveEmail).toLowerCase(),
              fullName: String(raw.fullName || ''),
              role: raw.role as PlatformAdminRole,
              isProtected: Boolean(raw.isProtected),
              isActive: Boolean(raw.isActive ?? true),
              permissions:
                raw.permissions && typeof raw.permissions === 'object'
                  ? (raw.permissions as PlatformAdminRecord['permissions'])
                  : {},
              notes: raw.notes ? String(raw.notes) : '',
              appointedByEmail: raw.appointedByEmail ? String(raw.appointedByEmail) : '',
              createdAt: raw.createdAt ? String(raw.createdAt) : undefined,
              updatedAt: raw.updatedAt ? String(raw.updatedAt) : undefined,
            };
            setPlatformAdminProfile(rec);
            setPlatformAdminResolved(true);
            superAdminViewer =
              rec.isActive &&
              (rec.role === 'primary_super_admin' ||
                rec.role === 'super_admin' ||
                rec.role === 'supervisor' ||
                rec.role === 'admin');
            if (rec.isActive && (rec.role === 'primary_super_admin' || rec.role === 'super_admin')) {
              setRoleMode('superadmin');
            }
          } else {
            setPlatformAdminProfile(null);
            setPlatformAdminResolved(true);
            superAdminViewer = false;
          }
        } else if (paErr.code === 'PGRST202' || (paErr.message || '').includes('does not exist')) {
          superAdminViewer = isSuperAdminEmail(effectiveEmail);
        }
      } catch {
        superAdminViewer = isSuperAdminEmail(effectiveEmail);
      }
    } else if (!superAdminViewer) {
      superAdminViewer = isSuperAdminEmail(effectiveEmail);
    }
    const staffRestId = !userId && activeStaffUserIdRef.current ? activeRestaurantIdRef.current : null;
    const currentRestaurants = restaurantsRef.current;
    if (!supabase || (!userId && !superAdminViewer && !staffRestId)) {
      const localOwned = currentRestaurants.some(
        (r) =>
          (userId && r.ownerId === userId) ||
          (effectiveEmail && r.ownerEmail.toLowerCase() === effectiveEmail.toLowerCase()),
      );
      return { hasOwnedRestaurant: localOwned, isSuper: superAdminViewer };
    }
    const now = Date.now();
    if (loadingRestaurantsRef.current && !force) {
      const localOwned = currentRestaurants.some(
        (r) =>
          (userId && r.ownerId === userId) ||
          (effectiveEmail && r.ownerEmail.toLowerCase() === effectiveEmail.toLowerCase()),
      );
      return { hasOwnedRestaurant: localOwned, isSuper: superAdminViewer };
    }
    if (!force && now - lastLoadedAtRef.current < 2500) {
      const localOwned = currentRestaurants.some(
        (r) =>
          (userId && r.ownerId === userId) ||
          (effectiveEmail && r.ownerEmail.toLowerCase() === effectiveEmail.toLowerCase()),
      );
      return { hasOwnedRestaurant: localOwned, isSuper: superAdminViewer };
    }

    loadingRestaurantsRef.current = true;
    lastLoadedAtRef.current = now;
    try {
      const query = supabase
        .from('restaurants')
        .select('*')
        .order('created_at', { ascending: false });

      const scopedQuery =
        userId && !superAdminViewer
          ? query.eq('owner_id', userId)
          : !userId && staffRestId
            ? query.eq('id', staffRestId)
            : query;

      const { data: restRows, error: restErr } = await withTimeout(
        scopedQuery,
        10000,
        'Supabase query timed out',
      );

      if (restErr) {
        if (isPermissionDeniedError(restErr.message, restErr.code)) {
          setDbPermissionError(restErr.message);
        }
        return { hasOwnedRestaurant: false, isSuper: superAdminViewer };
      }
      setDbPermissionError('');
      if (!restRows || restRows.length === 0) {
        if (userId && !superAdminViewer) {
          setRestaurants([]);
          setActiveRestaurantId('');
        }
        return { hasOwnedRestaurant: false, isSuper: superAdminViewer };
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
        const fSerial = r.facility_serial != null ? Number(r.facility_serial) : 0;
        const fCode = r.facility_code ? String(r.facility_code) : '';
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
          ownerName: r.owner_name || '',
          ownerPhone: r.owner_phone || r.whatsapp_number || '',
          ownerEmail: r.owner_email || '',
          ownerBirthDate: r.owner_birth_date || undefined,
          birthdayNotifyDaysBefore: Number(r.birthday_notify_days_before ?? 2),
          dailyHallAssignments: Array.isArray(r.daily_hall_assignments) ? r.daily_hall_assignments : [],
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
          logoUrl: normalizeLogoUrl(r.logo_url),
          activeTheme: (r.active_theme as BuiltinThemeId) || 'theme-5',
          primaryColor: r.primary_color || '#D4AF37',
          colorMode: (r.color_mode as MenuColorMode) || 'auto',
          menuColumns: ([1, 2, 3].includes(Number(r.menu_columns)) ? Number(r.menu_columns) : 2) as 1 | 2 | 3,
          taxRate: Number(r.tax_rate ?? 14),
          serviceCharge: Number(r.service_charge ?? 12),
          tableOverdueMinutes: Number(r.table_overdue_minutes ?? 120),
          currency: r.currency || 'EGP',
          isOpen: r.is_open ?? true,
          isSuspended: r.is_suspended ?? false,
          lightThemeColors: extractMenuStyleFromWp(r.whatsapp_config).lightThemeColors || readDualColorsMap()[r.id]?.lightThemeColors,
          darkThemeColors: extractMenuStyleFromWp(r.whatsapp_config).darkThemeColors || readDualColorsMap()[r.id]?.darkThemeColors,
          menuTypography: extractMenuStyleFromWp(r.whatsapp_config).menuTypography || readDualColorsMap()[r.id]?.menuTypography,
          menuStudio: extractMenuStyleFromWp(r.whatsapp_config).menuStudio || readDualColorsMap()[r.id]?.menuStudio,
          gadaanaMenu: extractMenuStyleFromWp(r.whatsapp_config).gadaanaMenu || readDualColorsMap()[r.id]?.gadaanaMenu,
          subscribedUnits:
            Array.isArray(r.subscribed_units)
              ? (r.subscribed_units as TygosUnitId[])
              : extractMenuStyleFromWp(r.whatsapp_config).subscribedUnits || [
                  'soufra',
                  'salaty',
                  'taklefy',
                  'hesabaty',
                  'fareeqy',
                  'amelai',
                  'kayan',
                  'alqayed',
                ],
          salatyUiStyle:
            extractMenuStyleFromWp(r.whatsapp_config).salatyUiStyle || 'navy_cream',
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
        const includeDemos = !isZeroed && superAdminViewer;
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
      } else if (staffRestId && mappedRestaurants.length > 0) {
        setActiveRestaurantId(staffRestId);
      }

      const [stRes, hallRes, tblRes, catRes, itemRes, stfRes, offRes, promoRes, custRes, shiftRes, expRes, ordRes, oiRes, scRes, ntfRes] = await Promise.all([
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
        userId
          ? supabase.from('operational_notifications').select('*').in('restaurant_id', dbIds).order('created_at', { ascending: false }).limit(50)
          : Promise.resolve({ data: null, error: null }),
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
          screenType:
            s.screen_type === 'captain' || s.screen_type === 'cashier' ? s.screen_type : 'prep',
          isActive: s.is_active ?? true,
          showPrices: s.screen_type === 'cashier' ? Boolean(s.show_prices) : false,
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
          occupiedSince: t.occupied_since || undefined,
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
        imageUrl: c.image_url || undefined,
        stationKey: stationIdToKey.get(c.station_id || '') || 'kitchen',
        sortOrder: Number(c.sort_order ?? 0),
      }));
      if (mappedCategories.length > 0) {
        setAllCategories([
          ...mappedCategories,
          ...INITIAL_CATEGORIES.filter((c) => !dbIds.includes(c.restaurantId)),
        ]);
        setPublishedCategoriesByRest((prev) => {
          const next = { ...prev };
          for (const rid of dbIds) {
            if (!draftDirtyRef.current[rid]) {
              next[rid] = mappedCategories.filter((c) => c.restaurantId === rid).sort((a, b) => a.sortOrder - b.sortOrder);
            }
          }
          return next;
        });
      }

      const mappedItems: MenuItem[] = (itemRes.data || []).map((m: Record<string, any>) =>
        mapDbMenuItem(m, stationIdToKey.get(m.station_id || '') || 'kitchen'),
      );
      if (mappedItems.length > 0) {
        setAllMenuItems([
          ...mappedItems,
          ...INITIAL_MENU_ITEMS.filter((m) => !dbIds.includes(m.restaurantId)),
        ]);
        setPublishedMenuItemsByRest((prev) => {
          const next = { ...prev };
          for (const rid of dbIds) {
            if (!draftDirtyRef.current[rid]) {
              next[rid] = mappedItems.filter((m) => m.restaurantId === rid).sort((a, b) => a.sortOrder - b.sortOrder);
            }
          }
          return next;
        });
      }

      const mappedStaff: StaffMember[] = (stfRes.data || []).map((s: Record<string, any>) => ({
        id: s.id,
        restaurantId: s.restaurant_id,
        name: s.name,
        username: s.username || s.email?.split('@')[0] || 'staff',
        email: s.email || '',
        phone: s.phone || '',
        birthDate: s.birth_date || undefined,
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

      const mappedOffers: MenuOffer[] = (offRes.data || []).map((o: Record<string, any>) =>
        mapDbMenuOffer(o),
      );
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
        gender: c.gender === 'male' || c.gender === 'female' ? c.gender : '',
        ageGroup: c.age_group || undefined,
        preferredOrderType: c.preferred_order_type || 'dine_in',
        branchId: c.branch_id || undefined,
        branchName: c.branch_name || undefined,
        address: c.address || '',
        birthDate: c.birth_date || undefined,
        totalOrders: Number(c.total_orders || 0),
        dineInCount: Number(c.dine_in_count || 0),
        pickupCount: Number(c.pickup_count || 0),
        deliveryCount: Number(c.delivery_count || 0),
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
        branchId: sh.branch_id || undefined,
        branchName: sh.branch_name || undefined,
        cashierName: sh.cashier_name,
        slotName: sh.slot_name || 'الوردية الحالية',
        openingFloat: Number(sh.opening_float || 0),
        cashSales: Number(sh.cash_sales || 0),
        visaSales: Number(sh.visa_sales || 0),
        expensesTotal: Number(sh.expenses_total || 0),
        drawerDiffTotal: Number(sh.drawer_diff_total || 0),
        expectedCash: Number(sh.expected_cash || 0),
        netCashToRemit: Number(
          sh.net_cash_to_remit ??
            Number(sh.opening_float || 0) + Number(sh.cash_sales || 0) - Number(sh.expenses_total || 0),
        ),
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
        branchId: ex.branch_id || undefined,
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
          guestName: oi.guest_name || undefined,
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
        cashReceived: o.cash_received !== null && o.cash_received !== undefined ? Number(o.cash_received) : undefined,
        changeGiven: o.change_given !== null && o.change_given !== undefined ? Number(o.change_given) : undefined,
        changeRoundingDiff: Number(o.change_rounding_diff || 0),
        closedAt: o.closed_at || undefined,
        reopenedBy: o.reopened_by || undefined,
        reopenReason: o.reopen_reason || undefined,
        auditLogs: Array.isArray(o.audit_logs) ? (o.audit_logs as OrderAuditEntry[]) : [],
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

      if (!ntfRes?.error && Array.isArray(ntfRes?.data) && ntfRes.data.length > 0) {
        const mappedNotifs: OperationalNotification[] = ntfRes.data.map((n: Record<string, any>) => ({
          id: String(n.id),
          restaurantId: String(n.restaurant_id || ''),
          category: (n.category || 'new_order') as OperationalNotification['category'],
          targetRoles: Array.isArray(n.target_roles) ? n.target_roles : ['owner'],
          targetStations: Array.isArray(n.target_stations) && n.target_stations.length > 0 ? n.target_stations : undefined,
          targetHallIds: Array.isArray(n.target_hall_ids) && n.target_hall_ids.length > 0 ? n.target_hall_ids : undefined,
          targetTableNumbers: Array.isArray(n.target_table_numbers) && n.target_table_numbers.length > 0 ? n.target_table_numbers : undefined,
          titleAr: String(n.title_ar || ''),
          titleEn: String(n.title_en || ''),
          bodyAr: String(n.body_ar || ''),
          bodyEn: String(n.body_en || ''),
          severity: (n.severity || 'urgent') as OperationalNotification['severity'],
          createdAt: String(n.created_at || new Date().toISOString()),
          dismissedByIds: Array.isArray(n.dismissed_by_ids) ? n.dismissed_by_ids : [],
        }));
        setAllNotifications((prev) => {
          const map = new Map(prev.map((p) => [p.id, p]));
          for (const n of mappedNotifs) {
            const existing = map.get(n.id);
            const dismissedSet = new Set<string>([
              ...(existing?.dismissedByIds || []),
              ...(n.dismissedByIds || []),
              ...(dismissedNotifKeysRef.current.get(n.id) || []),
            ]);
            map.set(n.id, { ...n, dismissedByIds: Array.from(dismissedSet) });
          }
          return Array.from(map.values())
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .slice(0, 80);
        });
      }

      const targetEmail = (userEmail || authEmailRef.current || '').toLowerCase();
      const hasOwnedRestaurant = mappedRestaurants.some(
        (r) =>
          (userId && r.ownerId === userId) ||
          (targetEmail && r.ownerEmail.toLowerCase() === targetEmail),
      );
      return { hasOwnedRestaurant, isSuper: superAdminViewer };
    } catch {
      return { hasOwnedRestaurant: false, isSuper: superAdminViewer };
    } finally {
      loadingRestaurantsRef.current = false;
    }
  }, []);

  const mergeNotificationsIntoState = useCallback((incoming: OperationalNotification[]) => {
    if (!incoming || incoming.length === 0) return;
    const cutoffMs = Date.now() - 24 * 60 * 60 * 1000;
    setAllNotifications((prev) => {
      const byId = new Map<string, OperationalNotification>();
      for (const n of prev) {
        const ts = Date.parse(n.createdAt || '');
        if (!Number.isFinite(ts) || ts >= cutoffMs) {
          const localDismiss = Array.from(dismissedNotifKeysRef.current.get(n.id) || []);
          byId.set(n.id, {
            ...n,
            dismissedByIds: Array.from(new Set([...(n.dismissedByIds || []), ...localDismiss])),
          });
        }
      }
      for (const n of incoming) {
        const ts = Date.parse(n.createdAt || '');
        if (Number.isFinite(ts) && ts < cutoffMs) continue;
        const existing = byId.get(n.id);
        const localDismiss = Array.from(dismissedNotifKeysRef.current.get(n.id) || []);
        byId.set(n.id, {
          ...n,
          dismissedByIds: Array.from(
            new Set([
              ...(existing?.dismissedByIds || []),
              ...(n.dismissedByIds || []),
              ...localDismiss,
            ]),
          ),
        });
      }
      return Array.from(byId.values())
        .sort((a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''))
        .slice(0, 60);
    });
  }, []);

  const emitNotification = useCallback(
    (
      input: Omit<OperationalNotification, 'id' | 'createdAt' | 'dismissedByIds'>,
      options?: { skipRemoteBroadcast?: boolean; id?: string; createdAt?: string },
    ) => {
      const genId =
        options?.id ||
        (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const notif: OperationalNotification = {
        ...input,
        id: genId,
        createdAt: options?.createdAt || new Date().toISOString(),
        dismissedByIds: [],
      };
      mergeNotificationsIntoState([notif]);

      if (
        !options?.skipRemoteBroadcast &&
        supabase &&
        isUuid(notif.restaurantId)
      ) {
        if (
          liveChannelRef.current &&
          liveChannelRestIdRef.current === notif.restaurantId &&
          liveChannelSubscribedRef.current
        ) {
          void liveChannelRef.current
            .send({
              type: 'broadcast',
              event: 'operational_alert',
              payload: {
                restId: notif.restaurantId,
                senderId: instanceIdRef.current,
                notif,
              },
            })
            .catch(() => {});
        }
        // Best-effort durable persistence in Supabase (no-op if Batch 12 is pending)
        void Promise.resolve(
          supabase.rpc('emit_operational_notification', {
            p_rest_id: notif.restaurantId,
            p_notif: notif,
          }),
        ).catch(() => {});
      }
    },
    [mergeNotificationsIntoState],
  );

  const dismissNotification = useCallback((notificationId: string, actorKey: string) => {
    const existingSet = dismissedNotifKeysRef.current.get(notificationId) || new Set<string>();
    existingSet.add(actorKey);
    dismissedNotifKeysRef.current.set(notificationId, existingSet);
    setAllNotifications((prev) =>
      prev.map((n) =>
        n.id === notificationId
          ? {
              ...n,
              dismissedByIds: Array.from(new Set([...(n.dismissedByIds || []), actorKey])),
            }
          : n,
      ),
    );
    const restId = activeRestaurantIdRef.current;
    if (supabase && isUuid(restId) && isUuid(notificationId)) {
      void Promise.resolve(
        supabase.rpc('staff_ack_notification', {
          p_rest_id: restId,
          p_notif_id: notificationId,
          p_actor_key: actorKey,
        }),
      ).catch(() => {});
    }
  }, []);

  const clearAllNotificationsForActor = useCallback((actorKey: string) => {
    setAllNotifications((prev) => {
      const restId = activeRestaurantIdRef.current;
      for (const n of prev) {
        const s = dismissedNotifKeysRef.current.get(n.id) || new Set<string>();
        s.add(actorKey);
        dismissedNotifKeysRef.current.set(n.id, s);
        if (supabase && isUuid(restId) && isUuid(n.id)) {
          void Promise.resolve(
            supabase.rpc('staff_ack_notification', {
              p_rest_id: restId,
              p_notif_id: n.id,
              p_actor_key: actorKey,
            }),
          ).catch(() => {});
        }
      }
      return prev.map((n) => ({
        ...n,
        dismissedByIds: Array.from(new Set([...(n.dismissedByIds || []), actorKey])),
      }));
    });
  }, []);

  const markLocallyEmitted = useCallback((key: string) => {
    const now = Date.now();
    locallyEmittedIdsRef.current.set(key, now);
    if (locallyEmittedIdsRef.current.size > 200) {
      for (const [k, ts] of locallyEmittedIdsRef.current.entries()) {
        if (now - ts > 15000) locallyEmittedIdsRef.current.delete(k);
      }
    }
  }, []);

  const wasLocallyEmitted = useCallback((key: string) => {
    const ts = locallyEmittedIdsRef.current.get(key);
    if (!ts) return false;
    if (Date.now() - ts > 15000) {
      locallyEmittedIdsRef.current.delete(key);
      return false;
    }
    return true;
  }, []);

  const broadcastCloudPulse = useCallback((restId: string, eventLabel: string) => {
    broadcastStateSync(instanceIdRef.current, restId);
    if (!supabase || !isUuid(restId)) return;
    if (
      liveChannelRef.current &&
      liveChannelRestIdRef.current === restId &&
      liveChannelSubscribedRef.current
    ) {
      void liveChannelRef.current
        .send({
          type: 'broadcast',
          event: 'workspace_pulse',
          payload: {
            restId,
            senderId: instanceIdRef.current,
            eventLabel,
            at: Date.now(),
          },
        })
        .catch(() => {});
    }
  }, []);

  const broadcastCatalogPulse = useCallback((restId: string, eventLabel: string) => {
    broadcastStateSync(instanceIdRef.current, restId);
    if (!supabase || !isUuid(restId)) return;
    if (
      liveChannelRef.current &&
      liveChannelRestIdRef.current === restId &&
      liveChannelSubscribedRef.current
    ) {
      void liveChannelRef.current
        .send({
          type: 'broadcast',
          event: 'catalog_pulse',
          payload: {
            restId,
            senderId: instanceIdRef.current,
            eventLabel,
            at: Date.now(),
          },
        })
        .catch(() => {});
    }
  }, []);

  const applyOperationalSnapshotWithAlerts = useCallback(
    (
      restId: string,
      snapshot: {
        halls?: Hall[];
        tables?: RestaurantTable[];
        shifts?: WorkShiftRecord[];
        expenses?: DrawerExpense[];
        orders?: Order[];
        serviceCalls?: ServiceCall[];
        notifications?: OperationalNotification[];
      },
    ) => {
      const pendingOps = getSyncOutbox().filter((op) => op.restaurantId === restId);
      const pendingOrderById = new Map<string, Order>();
      const pendingShiftById = new Map<string, WorkShiftRecord>();
      const pendingExpenseById = new Map<string, DrawerExpense>();
      const pendingTableById = new Map<string, { status: RestaurantTable['status']; occupiedSince?: string }>();
      const pendingCallIds = new Set<string>();

      for (const op of pendingOps) {
        if (op.type === 'upsert_order' || op.type === 'guest_submit_order') {
          const o = op.payload as Order;
          if (o?.id) pendingOrderById.set(o.id, o);
        } else if (op.type === 'manage_shift') {
          const p = op.payload as { shift?: WorkShiftRecord; expense?: DrawerExpense | null };
          if (p?.shift?.id) pendingShiftById.set(p.shift.id, p.shift);
          if (p?.expense?.id) pendingExpenseById.set(p.expense.id, p.expense);
        } else if (op.type === 'update_table_status') {
          const p = op.payload as { tableId: string; status: RestaurantTable['status']; occupiedSince?: string };
          if (p?.tableId) pendingTableById.set(p.tableId, { status: p.status, occupiedSince: p.occupiedSince });
        } else if (op.type === 'guest_service_call') {
          const p = op.payload as { id?: string };
          if (p?.id) pendingCallIds.add(p.id);
        }
      }

      if (snapshot.halls && snapshot.halls.length > 0) {
        setAllHalls((prev) => [...prev.filter((h) => h.restaurantId !== restId), ...snapshot.halls!]);
      }

      const mergedTables = snapshot.tables
        ? snapshot.tables.map((t) => {
            const pendingT = pendingTableById.get(t.id);
            return pendingT ? { ...t, status: pendingT.status, occupiedSince: pendingT.occupiedSince } : t;
          })
        : undefined;
      if (mergedTables && mergedTables.length > 0) {
        setAllTables((prev) => [...prev.filter((t) => t.restaurantId !== restId), ...mergedTables]);
      }

      if (snapshot.shifts) {
        const seenShIds = new Set(snapshot.shifts.map((s) => s.id));
        const mergedSh = snapshot.shifts.map((s) => pendingShiftById.get(s.id) || s);
        for (const [sid, ps] of pendingShiftById.entries()) {
          if (!seenShIds.has(sid)) mergedSh.unshift(ps);
        }
        setAllShifts((prev) => [...prev.filter((s) => s.restaurantId !== restId), ...mergedSh]);
      }

      if (snapshot.expenses) {
        const seenExIds = new Set(snapshot.expenses.map((e) => e.id));
        const mergedEx = [...snapshot.expenses];
        for (const [eid, pe] of pendingExpenseById.entries()) {
          if (!seenExIds.has(eid)) mergedEx.unshift(pe);
        }
        setAllDrawerExpenses((prev) => [...prev.filter((e) => e.restaurantId !== restId), ...mergedEx]);
      }

      const mergedOrders = snapshot.orders
        ? (() => {
            const seenOIds = new Set(snapshot.orders.map((o) => o.id));
            const base = snapshot.orders.map((o) => pendingOrderById.get(o.id) || o);
            for (const [oid, po] of pendingOrderById.entries()) {
              if (!seenOIds.has(oid)) base.unshift(po);
            }
            return base;
          })()
        : undefined;
      if (mergedOrders) {
        setAllOrders((prev) => [...prev.filter((o) => o.restaurantId !== restId), ...mergedOrders]);
      }

      const mergedCalls = snapshot.serviceCalls
        ? (() => {
            const localPendingCalls = allServiceCallsRef.current.filter(
              (c) => c.restaurantId === restId && pendingCallIds.has(c.id),
            );
            const seenCIds = new Set(snapshot.serviceCalls.map((c) => c.id));
            return [
              ...localPendingCalls.filter((c) => !seenCIds.has(c.id)),
              ...snapshot.serviceCalls,
            ];
          })()
        : undefined;
      if (mergedCalls) {
        setAllServiceCalls((prev) => [...prev.filter((s) => s.restaurantId !== restId), ...mergedCalls]);
      }

      if (snapshot.notifications && snapshot.notifications.length > 0) {
        mergeNotificationsIntoState(snapshot.notifications);
      }

      // Cross-device diff alerts (after first snapshot hydration for this restaurant)
      let cache = liveSnapshotCacheRef.current[restId];
      if (!cache) {
        cache = {
          initialized: false,
          orderIds: new Set<string>(),
          readyItemIds: new Set<string>(),
          pendingCallIds: new Set<string>(),
          tableStatuses: new Map<string, RestaurantTable['status']>(),
        };
        liveSnapshotCacheRef.current[restId] = cache;
      }

      // Only track active orders once their order_items are populated (prevents race-condition alert loss)
      const nextOrderIds = new Set(
        (mergedOrders || [])
          .filter((o) => o.items.length > 0 || o.status === 'completed' || o.status === 'cancelled')
          .map((o) => o.id),
      );
      const nextReadyIds = new Set<string>();
      for (const o of mergedOrders || []) {
        for (const item of o.items) {
          if (item.prepState === 'ready') nextReadyIds.add(item.id);
        }
      }
      const nextPendingCallIds = new Set(
        (mergedCalls || []).filter((c) => c.status === 'pending').map((c) => c.id),
      );
      const nextTableMap = new Map<string, RestaurantTable['status']>(
        (mergedTables || []).map((t) => [t.id, t.status]),
      );

      if (cache.initialized) {
        for (const o of mergedOrders || []) {
          if (
            !cache.orderIds.has(o.id) &&
            o.items.length > 0 &&
            o.status !== 'completed' &&
            o.status !== 'cancelled' &&
            !wasLocallyEmitted(`ord_${o.id}`)
          ) {
            const uniqueStations = Array.from(new Set(o.items.map((i) => i.stationKey)));
            emitNotification(
              {
                restaurantId: restId,
                category: 'new_order',
                targetRoles: ['kitchen', 'bar', 'pastry', 'station_staff', 'cashier', 'general_manager', 'manager', 'owner'],
                targetStations: uniqueStations.length > 0 ? uniqueStations : undefined,
                targetTableNumbers: o.tableNumber ? [o.tableNumber] : undefined,
                titleAr: `طلب جديد #${o.orderNumber}${o.tableNumber ? ` · طاولة ${o.tableNumber}` : ''}`,
                titleEn: `New Order #${o.orderNumber}${o.tableNumber ? ` · Table ${o.tableNumber}` : ''}`,
                bodyAr: `${o.items.length} أصناف · ${o.customerName}`,
                bodyEn: `${o.items.length} items · ${o.customerName}`,
                severity: 'urgent',
              },
              { skipRemoteBroadcast: true, id: `snap_ord_${o.id}` },
            );
          }
          for (const item of o.items) {
            if (
              item.prepState === 'ready' &&
              !cache.readyItemIds.has(item.id) &&
              !wasLocallyEmitted(`ready_${item.id}`)
            ) {
              emitNotification(
                {
                  restaurantId: restId,
                  category: 'dish_ready',
                  targetRoles: ['captain', 'hall_manager'],
                  targetTableNumbers: o.tableNumber ? [o.tableNumber] : undefined,
                  titleAr: `صنف جاهز للتقديم${o.tableNumber ? ` · طاولة ${o.tableNumber}` : ''}`,
                  titleEn: `Dish Ready${o.tableNumber ? ` · Table ${o.tableNumber}` : ''}`,
                  bodyAr: `${item.nameAr} (#${o.orderNumber}) جاهز الآن${item.updatedByName ? ` من ${item.updatedByName}` : ''}`,
                  bodyEn: `${item.nameEn} (#${o.orderNumber}) ready${item.updatedByName ? ` from ${item.updatedByName}` : ''}`,
                  severity: 'warning',
                },
                { skipRemoteBroadcast: true, id: `snap_rdy_${item.id}` },
              );
            }
          }
        }

        for (const sc of mergedCalls || []) {
          if (
            sc.status === 'pending' &&
            !cache.pendingCallIds.has(sc.id) &&
            !wasLocallyEmitted(`sc_${sc.id}`)
          ) {
            const isBill = sc.callType === 'request_bill_cash' || sc.callType === 'request_bill_card';
            emitNotification(
              {
                restaurantId: restId,
                category: isBill ? 'bill_requested' : 'service_call',
                targetRoles: isBill
                  ? ['cashier', 'general_manager', 'manager', 'owner']
                  : ['captain', 'hall_manager'],
                targetTableNumbers: sc.tableNumber ? [sc.tableNumber] : undefined,
                titleAr: isBill
                  ? `طلب شيك (${sc.callType === 'request_bill_card' ? 'فيزا' : 'كاش'}) · طاولة ${sc.tableNumber}`
                  : `نداء خدمة · طاولة ${sc.tableNumber}`,
                titleEn: isBill
                  ? `Check Requested (${sc.callType === 'request_bill_card' ? 'Card' : 'Cash'}) · Table ${sc.tableNumber}`
                  : `Service Call · Table ${sc.tableNumber}`,
                bodyAr: `${sc.guestName} (${sc.hallName})`,
                bodyEn: `${sc.guestName} (${sc.hallName})`,
                severity: 'urgent',
              },
              { skipRemoteBroadcast: true, id: `snap_sc_${sc.id}` },
            );
          }
        }

        for (const tbl of mergedTables || []) {
          const prevStatus = cache.tableStatuses.get(tbl.id);
          if (
            prevStatus &&
            prevStatus !== 'empty' &&
            tbl.status === 'empty' &&
            !wasLocallyEmitted(`tbl_empty_${tbl.id}`)
          ) {
            emitNotification(
              {
                restaurantId: restId,
                category: 'table_freed',
                targetRoles: ['host', 'hall_manager'],
                targetHallIds: tbl.hallId ? [tbl.hallId] : undefined,
                targetTableNumbers: [tbl.tableNumber],
                titleAr: `طاولة ${tbl.tableNumber} أصبحت متاحة`,
                titleEn: `Table ${tbl.tableNumber} Now Available`,
                bodyAr: `الطاولة جاهزة لاستقبال ضيوف جدد (${tbl.hallNameAr}).`,
                bodyEn: `Table ready for new guests (${tbl.hallNameEn}).`,
                severity: 'info',
              },
              { skipRemoteBroadcast: true, id: `snap_tbl_${tbl.id}_${tbl.status}` },
            );
          }
        }
      }

      if (mergedOrders) {
        cache.orderIds = nextOrderIds;
        cache.readyItemIds = nextReadyIds;
      }
      if (mergedCalls) cache.pendingCallIds = nextPendingCallIds;
      if (mergedTables) cache.tableStatuses = nextTableMap;
      cache.initialized = true;
    },
    [emitNotification, mergeNotificationsIntoState, wasLocallyEmitted],
  );

  const hydrateStaffWorkspaceRpc = useCallback(
    async (restId: string, staffId: string) => {
      if (!supabase || !isUuid(restId) || !isUuid(staffId)) return false;
      if (!staffPortalTokenRef.current) return false;
      try {
        const { data, error } = await supabase.rpc('staff_load_workspace_secure', {
          p_rest_id: restId,
          p_staff_id: staffId,
          p_portal_token: staffPortalTokenRef.current,
        });
        if (error || !data || typeof data !== 'object') return false;
        const payload = data as Record<string, any>;
        const hallMap = new Map<string, { nameAr: string; nameEn: string }>();
        let mappedH: Hall[] | undefined;
        if (Array.isArray(payload.halls)) {
          mappedH = payload.halls.map((h: Record<string, any>) => {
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
        }
        const mappedT: RestaurantTable[] | undefined = Array.isArray(payload.tables)
          ? payload.tables.map((t: Record<string, any>) => {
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
                occupiedSince: t.occupied_since || undefined,
                qrStyle: t.qr_style_config || {
                  dotStyle: 'rounded',
                  cornerStyle: 'extra-rounded',
                  fgColor: '#0F172A',
                  bgColor: '#FFFFFF',
                  includeLogo: true,
                },
              };
            })
          : undefined;

        const mappedSh: WorkShiftRecord[] | undefined = Array.isArray(payload.shifts)
          ? payload.shifts.map((sh: Record<string, any>) => ({
              id: sh.id,
              restaurantId: sh.restaurant_id,
              branchId: sh.branch_id || undefined,
              branchName: sh.branch_name || undefined,
              cashierName: sh.cashier_name,
              slotName: sh.slot_name || 'الوردية الحالية',
              openingFloat: Number(sh.opening_float || 0),
              cashSales: Number(sh.cash_sales || 0),
              visaSales: Number(sh.visa_sales || 0),
              expensesTotal: Number(sh.expenses_total || 0),
              drawerDiffTotal: Number(sh.drawer_diff_total || 0),
              expectedCash: Number(sh.expected_cash || 0),
              netCashToRemit: Number(
                sh.net_cash_to_remit ??
                  Number(sh.opening_float || 0) + Number(sh.cash_sales || 0) - Number(sh.expenses_total || 0),
              ),
              actualCash: sh.actual_cash !== null && sh.actual_cash !== undefined ? Number(sh.actual_cash) : undefined,
              variance: sh.variance !== null && sh.variance !== undefined ? Number(sh.variance) : undefined,
              status: sh.status === 'closed' ? 'closed' : 'open',
              startedAt: sh.started_at || sh.created_at,
              endedAt: sh.ended_at || undefined,
            }))
          : undefined;

        const mappedEx: DrawerExpense[] | undefined = Array.isArray(payload.expenses)
          ? payload.expenses.map((ex: Record<string, any>) => ({
              id: ex.id,
              restaurantId: ex.restaurant_id,
              branchId: ex.branch_id || undefined,
              shiftId: ex.shift_id,
              cashierName: ex.cashier_name,
              amount: Number(ex.amount || 0),
              description: ex.description,
              note: ex.note || '',
              createdAt: ex.created_at,
            }))
          : undefined;

        const mappedO: Order[] | undefined = Array.isArray(payload.orders)
          ? payload.orders.map((o: Record<string, any>) => ({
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
              items: Array.isArray(o.items)
                ? o.items.map((oi: Record<string, any>) => ({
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
                    guestName: oi.guest_name || undefined,
                    stationKey: oi.station_key || 'kitchen',
                    stationNameAr: oi.station_name || 'المطبخ',
                    stationNameEn: oi.station_name || 'Kitchen',
                    prepState: oi.prep_state || 'pending',
                    updatedByName: oi.updated_by_name || undefined,
                  }))
                : [],
              subtotal: Number(o.subtotal || 0),
              serviceCharge: Number(o.service_charge || 0),
              taxAmount: Number(o.tax_amount || 0),
              discountAmount: Number(o.discount_amount || 0),
              promoCode: o.promo_code || undefined,
              total: Number(o.total || 0),
              status: o.status || 'pending',
              shiftId: o.shift_id || undefined,
              paymentMethod: o.payment_method || undefined,
              cashPaidAmount:
                o.cash_paid_amount !== null && o.cash_paid_amount !== undefined ? Number(o.cash_paid_amount) : undefined,
              visaPaidAmount:
                o.visa_paid_amount !== null && o.visa_paid_amount !== undefined ? Number(o.visa_paid_amount) : undefined,
              cashReceived:
                o.cash_received !== null && o.cash_received !== undefined ? Number(o.cash_received) : undefined,
              changeGiven: o.change_given !== null && o.change_given !== undefined ? Number(o.change_given) : undefined,
              changeRoundingDiff: Number(o.change_rounding_diff || 0),
              closedAt: o.closed_at || undefined,
              reopenedBy: o.reopened_by || undefined,
              reopenReason: o.reopen_reason || undefined,
              auditLogs: Array.isArray(o.audit_logs) ? (o.audit_logs as OrderAuditEntry[]) : [],
              superAdminUnlocked: Boolean(o.super_admin_unlocked),
              createdAt: o.created_at,
            }))
          : undefined;

        const mappedSc: ServiceCall[] | undefined = Array.isArray(payload.serviceCalls)
          ? payload.serviceCalls.map((sc: Record<string, any>) => ({
              id: sc.id,
              restaurantId: sc.restaurant_id,
              hallName: sc.hall_name || '',
              tableNumber: sc.table_number,
              guestName: sc.guest_name || 'Guest',
              callType: sc.call_type || 'call_waiter',
              status: sc.status || 'pending',
              createdAt: sc.created_at,
            }))
          : undefined;

        const mappedNotifs: OperationalNotification[] | undefined = Array.isArray(payload.notifications)
          ? payload.notifications.map((n: Record<string, any>) => ({
              id: String(n.id),
              restaurantId: String(n.restaurant_id || restId),
              category: (n.category || 'new_order') as OperationalNotification['category'],
              targetRoles: Array.isArray(n.target_roles) ? n.target_roles : ['owner'],
              targetStations: Array.isArray(n.target_stations) && n.target_stations.length > 0 ? n.target_stations : undefined,
              targetHallIds: Array.isArray(n.target_hall_ids) && n.target_hall_ids.length > 0 ? n.target_hall_ids : undefined,
              targetTableNumbers: Array.isArray(n.target_table_numbers) && n.target_table_numbers.length > 0 ? n.target_table_numbers : undefined,
              titleAr: String(n.title_ar || ''),
              titleEn: String(n.title_en || ''),
              bodyAr: String(n.body_ar || ''),
              bodyEn: String(n.body_en || ''),
              severity: (n.severity || 'urgent') as OperationalNotification['severity'],
              createdAt: String(n.created_at || new Date().toISOString()),
              dismissedByIds: Array.isArray(n.dismissed_by_ids) ? n.dismissed_by_ids : [],
            }))
          : undefined;

        applyOperationalSnapshotWithAlerts(restId, {
          halls: mappedH,
          tables: mappedT,
          shifts: mappedSh,
          expenses: mappedEx,
          orders: mappedO,
          serviceCalls: mappedSc,
          notifications: mappedNotifs,
        });
        return true;
      } catch {
        return false;
      }
    },
    [applyOperationalSnapshotWithAlerts],
  );

  const refreshOwnerOperationalWorkspace = useCallback(
    async (restId: string) => {
      if (!supabase || !isUuid(restId) || !authUserIdRef.current) return false;
      try {
        const [hallRes, tblRes, shiftRes, expRes, openOrdRes, recentOrdRes, scRes, ntfRes] = await Promise.all([
          supabase.from('halls').select('*').eq('restaurant_id', restId),
          supabase.from('restaurant_tables').select('*').eq('restaurant_id', restId),
          supabase.from('shifts').select('*').eq('restaurant_id', restId).order('started_at', { ascending: false }).limit(80),
          supabase.from('drawer_expenses').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(120),
          supabase
            .from('orders')
            .select('*')
            .eq('restaurant_id', restId)
            .not('status', 'in', '(completed,cancelled)')
            .order('created_at', { ascending: false }),
          supabase.from('orders').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(200),
          supabase.from('service_calls').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(100),
          supabase.from('operational_notifications').select('*').eq('restaurant_id', restId).order('created_at', { ascending: false }).limit(45),
        ]);

        // Deduplicate open + latest 200 orders cleanly so active tickets are never dropped
        const rawOrderMap = new Map<string, Record<string, any>>();
        for (const o of openOrdRes.data || []) {
          rawOrderMap.set(o.id, o);
        }
        for (const o of recentOrdRes.data || []) {
          if (!rawOrderMap.has(o.id)) rawOrderMap.set(o.id, o);
        }
        const combinedOrders = Array.from(rawOrderMap.values());
        const orderIds = combinedOrders.map((o) => o.id).filter(Boolean);

        // Fetch order_items strictly scoped to loaded orders (avoids PostgREST 1000-row silent truncation)
        const orderItemRows: Record<string, any>[] = [];
        for (let i = 0; i < orderIds.length; i += 120) {
          const chunk = orderIds.slice(i, i + 120);
          const { data: chunkRows } = await supabase
            .from('order_items')
            .select('*')
            .in('order_id', chunk);
          if (Array.isArray(chunkRows)) {
            orderItemRows.push(...chunkRows);
          }
        }

        const hallMap = new Map<string, { nameAr: string; nameEn: string }>();
        const mappedH: Hall[] = (hallRes.data || []).map((h: Record<string, any>) => {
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
        const mappedT: RestaurantTable[] = (tblRes.data || []).map((t: Record<string, any>) => {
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
            occupiedSince: t.occupied_since || undefined,
            qrStyle: t.qr_style_config || {
              dotStyle: 'rounded',
              cornerStyle: 'extra-rounded',
              fgColor: '#0F172A',
              bgColor: '#FFFFFF',
              includeLogo: true,
            },
          };
        });
        const mappedSh: WorkShiftRecord[] = (shiftRes.data || []).map((sh: Record<string, any>) => ({
          id: sh.id,
          restaurantId: sh.restaurant_id,
          branchId: sh.branch_id || undefined,
          branchName: sh.branch_name || undefined,
          cashierName: sh.cashier_name,
          slotName: sh.slot_name || 'الوردية الحالية',
          openingFloat: Number(sh.opening_float || 0),
          cashSales: Number(sh.cash_sales || 0),
          visaSales: Number(sh.visa_sales || 0),
          expensesTotal: Number(sh.expenses_total || 0),
          drawerDiffTotal: Number(sh.drawer_diff_total || 0),
          expectedCash: Number(sh.expected_cash || 0),
          netCashToRemit: Number(
            sh.net_cash_to_remit ??
              Number(sh.opening_float || 0) + Number(sh.cash_sales || 0) - Number(sh.expenses_total || 0),
          ),
          actualCash: sh.actual_cash !== null && sh.actual_cash !== undefined ? Number(sh.actual_cash) : undefined,
          variance: sh.variance !== null && sh.variance !== undefined ? Number(sh.variance) : undefined,
          status: sh.status === 'closed' ? 'closed' : 'open',
          startedAt: sh.started_at || sh.created_at,
          endedAt: sh.ended_at || undefined,
        }));
        const mappedEx: DrawerExpense[] = (expRes.data || []).map((ex: Record<string, any>) => ({
          id: ex.id,
          restaurantId: ex.restaurant_id,
          branchId: ex.branch_id || undefined,
          shiftId: ex.shift_id,
          cashierName: ex.cashier_name,
          amount: Number(ex.amount || 0),
          description: ex.description,
          note: ex.note || '',
          createdAt: ex.created_at,
        }));
        const oiByOrder = new Map<string, OrderItem[]>();
        for (const oi of orderItemRows) {
          const list = oiByOrder.get(oi.order_id) || [];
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
            guestName: oi.guest_name || undefined,
            stationKey: oi.station_key || 'kitchen',
            stationNameAr: oi.station_name || 'المطبخ',
            stationNameEn: oi.station_name || 'Kitchen',
            prepState: oi.prep_state || 'pending',
            updatedByName: oi.updated_by_name || undefined,
          });
          oiByOrder.set(oi.order_id, list);
        }
        const mappedO: Order[] = combinedOrders.map((o: Record<string, any>) => ({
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
          items: oiByOrder.get(o.id) || [],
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
          cashReceived: o.cash_received !== null && o.cash_received !== undefined ? Number(o.cash_received) : undefined,
          changeGiven: o.change_given !== null && o.change_given !== undefined ? Number(o.change_given) : undefined,
          changeRoundingDiff: Number(o.change_rounding_diff || 0),
          closedAt: o.closed_at || undefined,
          reopenedBy: o.reopened_by || undefined,
          reopenReason: o.reopen_reason || undefined,
          auditLogs: Array.isArray(o.audit_logs) ? (o.audit_logs as OrderAuditEntry[]) : [],
          superAdminUnlocked: Boolean(o.super_admin_unlocked),
          createdAt: o.created_at,
        }));
        const mappedSc: ServiceCall[] = (scRes.data || []).map((sc: Record<string, any>) => ({
          id: sc.id,
          restaurantId: sc.restaurant_id,
          hallName: sc.hall_name || '',
          tableNumber: sc.table_number,
          guestName: sc.guest_name || 'Guest',
          callType: sc.call_type || 'call_waiter',
          status: sc.status || 'pending',
          createdAt: sc.created_at,
        }));
        const mappedNotifs: OperationalNotification[] | undefined =
          !ntfRes.error && Array.isArray(ntfRes.data)
            ? ntfRes.data.map((n: Record<string, any>) => ({
                id: String(n.id),
                restaurantId: String(n.restaurant_id || restId),
                category: (n.category || 'new_order') as OperationalNotification['category'],
                targetRoles: Array.isArray(n.target_roles) ? n.target_roles : ['owner'],
                targetStations: Array.isArray(n.target_stations) && n.target_stations.length > 0 ? n.target_stations : undefined,
                targetHallIds: Array.isArray(n.target_hall_ids) && n.target_hall_ids.length > 0 ? n.target_hall_ids : undefined,
                targetTableNumbers: Array.isArray(n.target_table_numbers) && n.target_table_numbers.length > 0 ? n.target_table_numbers : undefined,
                titleAr: String(n.title_ar || ''),
                titleEn: String(n.title_en || ''),
                bodyAr: String(n.body_ar || ''),
                bodyEn: String(n.body_en || ''),
                severity: (n.severity || 'urgent') as OperationalNotification['severity'],
                createdAt: String(n.created_at || new Date().toISOString()),
                dismissedByIds: Array.isArray(n.dismissed_by_ids) ? n.dismissed_by_ids : [],
              }))
            : undefined;

        applyOperationalSnapshotWithAlerts(restId, {
          halls: mappedH,
          tables: mappedT,
          shifts: mappedSh,
          expenses: mappedEx,
          orders: mappedO,
          serviceCalls: mappedSc,
          notifications: mappedNotifs,
        });
        return true;
      } catch {
        return false;
      }
    },
    [applyOperationalSnapshotWithAlerts],
  );

  const isPermanentSyncFailure = (errCode?: string, errMsg?: string): boolean => {
    const code = (errCode || '').trim();
    const msg = (errMsg || '').toLowerCase();
    if (
      msg.includes('failed to fetch') ||
      msg.includes('network') ||
      msg.includes('timeout') ||
      msg.includes('abort')
    ) {
      return false;
    }
    return code === '22P02' || code === '23505';
  };

  const executeSyncOperation = useCallback(
    async (op: OfflineSyncOperation): Promise<{ ok: boolean; permanent?: boolean; errorMsg?: string }> => {
      if (isTygosDemoWriteBlocked() || !supabase || !isUuid(op.restaurantId)) return { ok: true };
      const staffId = op.staffId || activeStaffUserIdRef.current;
      const hasAuth = Boolean(authUserIdRef.current);

      const retryDelaysMs = [500, 2000];
      const sleepMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

      try {
        if (op.type === 'guest_submit_order') {
          const order = op.payload as Order;
          if (!order || !isUuid(order.id)) return { ok: true };
          let lastErrorMsg = 'guest_submit_order failed';
          let isPerm = false;
          for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
            const rpcRes = await supabase.rpc('guest_submit_order', {
              p_rest_id: op.restaurantId,
              p_order: order,
              p_items: order.items || [],
            });
            if (!rpcRes.error && Boolean(rpcRes.data)) return { ok: true };
            lastErrorMsg = rpcRes.error?.message || 'guest_submit_order returned false';
            isPerm = Boolean(rpcRes.error && isPermanentSyncFailure(rpcRes.error.code, rpcRes.error.message));
            if (isPerm) break;
            if (attempt < retryDelaysMs.length) {
              await sleepMs(retryDelaysMs[attempt]);
            }
          }
          // Never fall back to direct client INSERT into orders/order_items; keep queued in outbox
          return {
            ok: false,
            permanent: isPerm,
            errorMsg: lastErrorMsg,
          };
        }

        if (op.type === 'guest_service_call') {
          const call = op.payload as {
            id: string;
            hallName: string;
            tableNumber: string;
            guestName: string;
            callType: string;
          };
          if (!call || !isUuid(call.id)) return { ok: true };
          let lastErrorMsg = 'guest_create_service_call failed';
          let isPerm = false;
          for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
            const rpcRes = await supabase.rpc('guest_create_service_call', {
              p_id: call.id,
              p_rest_id: op.restaurantId,
              p_hall_name: call.hallName || '',
              p_table_number: call.tableNumber || '',
              p_guest_name: call.guestName || 'Guest',
              p_call_type: call.callType || 'call_waiter',
            });
            if (!rpcRes.error && Boolean(rpcRes.data)) return { ok: true };
            lastErrorMsg = rpcRes.error?.message || 'guest_create_service_call returned false';
            isPerm = Boolean(rpcRes.error && isPermanentSyncFailure(rpcRes.error.code, rpcRes.error.message));
            if (isPerm) break;
            if (attempt < retryDelaysMs.length) {
              await sleepMs(retryDelaysMs[attempt]);
            }
          }
          // Never fall back to direct client INSERT into service_calls; keep queued in outbox
          return {
            ok: false,
            permanent: isPerm,
            errorMsg: lastErrorMsg,
          };
        }

        if (op.type === 'update_order_item_prep') {
          const { orderId, itemId, prepState, actorName, nextOrderStatus } = op.payload as {
            orderId: string;
            itemId: string;
            prepState: ItemPrepState;
            actorName: string;
            nextOrderStatus: Order['status'];
          };
          if (!isUuid(orderId) || !isUuid(itemId)) return { ok: true };
          if (staffId && isUuid(staffId) && !hasAuth) {
            const { data, error } = await supabase.rpc('staff_update_order_item_prep', {
              p_rest_id: op.restaurantId,
              p_staff_id: staffId,
              p_order_id: orderId,
              p_item_id: itemId,
              p_prep_state: prepState,
              p_actor_name: actorName || '',
            });
            if (!error && Boolean(data)) return { ok: true };
            // Fall back to full staff_upsert_order if new prep RPC is not installed yet
            const fullOrder = allOrdersRef.current.find((o) => o.id === orderId);
            if (fullOrder) {
              const fb = await supabase.rpc('staff_upsert_order', {
                p_rest_id: op.restaurantId,
                p_staff_id: staffId,
                p_order: fullOrder,
                p_items: fullOrder.items || [],
              });
              if (!fb.error && Boolean(fb.data)) return { ok: true };
            }
            return { ok: false, errorMsg: error?.message || 'staff_update_order_item_prep failed' };
          }
          if (!hasAuth) return { ok: true };
          const { error } = await supabase
            .from('order_items')
            .update({ prep_state: prepState, updated_by_name: actorName || '' })
            .eq('id', itemId);
          if (error) {
            return {
              ok: false,
              permanent: isPermanentSyncFailure(error.code, error.message),
              errorMsg: error.message,
            };
          }
          const ordUpd = await supabase.from('orders').update({ status: nextOrderStatus }).eq('id', orderId);
          if (ordUpd.error) {
            return {
              ok: false,
              permanent: isPermanentSyncFailure(ordUpd.error.code, ordUpd.error.message),
              errorMsg: ordUpd.error.message,
            };
          }
          return { ok: true };
        }

        if (op.type === 'upsert_order') {
          const order = op.payload as Order;
          if (!order || !isUuid(order.id)) return { ok: true };
          if (staffId && isUuid(staffId) && !hasAuth) {
            const { data, error } = await supabase.rpc('staff_upsert_order', {
              p_rest_id: op.restaurantId,
              p_staff_id: staffId,
              p_order: order,
              p_items: order.items || [],
            });
            if (!error && Boolean(data)) return { ok: true };
            return {
              ok: false,
              permanent: isPermanentSyncFailure(error?.code, error?.message),
              errorMsg: error?.message || 'staff_upsert_order returned false',
            };
          }
          if (!hasAuth) {
            // Anonymous guest fallback — never run admin upsert as anon
            const gRes = await supabase.rpc('guest_submit_order', {
              p_rest_id: op.restaurantId,
              p_order: order,
              p_items: order.items || [],
            });
            return { ok: !gRes.error && Boolean(gRes.data), errorMsg: gRes.error?.message };
          }
          const orderRow: Record<string, any> = {
            id: order.id,
            restaurant_id: op.restaurantId,
            order_number: order.orderNumber,
            customer_name: order.customerName,
            customer_phone: order.customerPhone,
            order_type: order.orderType,
            branch_id: order.branchId || '',
            branch_name: order.branchName || '',
            hall_name: order.hallName || '',
            table_number: order.tableNumber || '',
            delivery_address: order.deliveryAddress || '',
            notes: order.notes || '',
            subtotal: order.subtotal,
            service_charge: order.serviceCharge,
            tax_amount: order.taxAmount,
            discount_amount: order.discountAmount,
            promo_code: order.promoCode || '',
            total: order.total,
            status: order.status,
            shift_id: order.shiftId && isUuid(order.shiftId) ? order.shiftId : null,
            payment_method: order.paymentMethod || null,
            cash_paid_amount: order.cashPaidAmount ?? 0,
            visa_paid_amount: order.visaPaidAmount ?? 0,
            cash_received: order.cashReceived ?? null,
            change_given: order.changeGiven ?? null,
            change_rounding_diff: order.changeRoundingDiff ?? 0,
            closed_at: order.closedAt || null,
            reopened_by: order.reopenedBy || '',
            reopen_reason: order.reopenReason || '',
            audit_logs: order.auditLogs || [],
          };
          let { error } = await supabase.from('orders').upsert(orderRow);
          if (error?.code === '23503') {
            const retryRes = await supabase.from('orders').upsert({ ...orderRow, shift_id: null });
            error = retryRes.error;
          }
          if (error) {
            return {
              ok: false,
              permanent: isPermanentSyncFailure(error.code, error.message),
              errorMsg: error.message,
            };
          }
          if (Array.isArray(order.items) && order.items.length > 0) {
            const validUpsertItems = order.items
              .filter((oi) => isUuid(oi.id))
              .map((oi) => ({
                id: oi.id,
                order_id: order.id,
                restaurant_id: op.restaurantId,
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
                guest_name: oi.guestName || '',
                prep_state: oi.prepState,
                updated_by_name: oi.updatedByName || '',
              }));
            if (validUpsertItems.length > 0) {
              const itemsUpsert = await supabase
                .from('order_items')
                .upsert(validUpsertItems, { onConflict: 'id' });
              if (itemsUpsert.error) {
                return {
                  ok: false,
                  permanent: isPermanentSyncFailure(itemsUpsert.error.code, itemsUpsert.error.message),
                  errorMsg: itemsUpsert.error.message,
                };
              }
            }
          }
          return { ok: true };
        }

        if (op.type === 'update_table_status') {
          const { tableId, status, occupiedSince } = op.payload as {
            tableId: string;
            status: RestaurantTable['status'];
            occupiedSince?: string;
          };
          if (!isUuid(tableId)) return { ok: true };
          if (staffId && isUuid(staffId) && !hasAuth) {
            const { data, error } = await supabase.rpc('staff_update_table_status', {
              p_rest_id: op.restaurantId,
              p_staff_id: staffId,
              p_table_id: tableId,
              p_status: status,
              p_occupied_since: occupiedSince || null,
            });
            return {
              ok: !error && Boolean(data),
              permanent: isPermanentSyncFailure(error?.code, error?.message),
              errorMsg: error?.message,
            };
          }
          // Guests cannot directly mutate restaurant_tables via anon RLS; server RPCs handle it atomically
          if (!hasAuth) return { ok: true };
          const { error } = await supabase
            .from('restaurant_tables')
            .update({
              status,
              occupied_since: status === 'empty' ? null : occupiedSince || new Date().toISOString(),
            })
            .eq('id', tableId);
          return {
            ok: !error,
            permanent: isPermanentSyncFailure(error?.code, error?.message),
            errorMsg: error?.message,
          };
        }

        if (op.type === 'manage_shift') {
          const { shift, expense } = op.payload as { shift: WorkShiftRecord; expense?: DrawerExpense | null };
          if (!shift || !isUuid(shift.id)) return { ok: true };
          if (staffId && isUuid(staffId) && !hasAuth) {
            const { data, error } = await supabase.rpc('staff_manage_shift', {
              p_rest_id: op.restaurantId,
              p_staff_id: staffId,
              p_shift: shift,
              p_expense: expense || null,
            });
            return {
              ok: !error && Boolean(data),
              permanent: isPermanentSyncFailure(error?.code, error?.message),
              errorMsg: error?.message,
            };
          }
          if (!hasAuth) return { ok: true };
          const { error } = await supabase.from('shifts').upsert({
            id: shift.id,
            restaurant_id: op.restaurantId,
            branch_id: shift.branchId || '',
            branch_name: shift.branchName || '',
            cashier_name: shift.cashierName,
            slot_name: shift.slotName,
            opening_float: shift.openingFloat,
            cash_sales: shift.cashSales,
            visa_sales: shift.visaSales,
            expenses_total: shift.expensesTotal,
            drawer_diff_total: shift.drawerDiffTotal ?? 0,
            expected_cash: shift.expectedCash,
            net_cash_to_remit: shift.netCashToRemit ?? shift.expectedCash,
            actual_cash: shift.actualCash ?? null,
            variance: shift.variance ?? null,
            status: shift.status,
            started_at: shift.startedAt,
            ended_at: shift.endedAt || null,
          });
          if (error) {
            return {
              ok: false,
              permanent: isPermanentSyncFailure(error.code, error.message),
              errorMsg: error.message,
            };
          }
          if (expense && isUuid(expense.id)) {
            const expUpsert = await supabase.from('drawer_expenses').upsert({
              id: expense.id,
              restaurant_id: op.restaurantId,
              branch_id: expense.branchId || '',
              shift_id: shift.id,
              cashier_name: expense.cashierName,
              amount: expense.amount,
              description: expense.description,
              note: expense.note || '',
            });
            if (expUpsert.error) {
              return {
                ok: false,
                permanent: isPermanentSyncFailure(expUpsert.error.code, expUpsert.error.message),
                errorMsg: expUpsert.error.message,
              };
            }
          }
          return { ok: true };
        }

        if (op.type === 'resolve_service_call') {
          const { callId, status } = op.payload as { callId: string; status: ServiceCall['status'] };
          if (!isUuid(callId)) return { ok: true };
          if (staffId && isUuid(staffId) && !hasAuth) {
            const { data, error } = await supabase.rpc('staff_resolve_service_call', {
              p_rest_id: op.restaurantId,
              p_staff_id: staffId,
              p_call_id: callId,
              p_status: status,
            });
            return {
              ok: !error && Boolean(data),
              permanent: isPermanentSyncFailure(error?.code, error?.message),
              errorMsg: error?.message,
            };
          }
          if (!hasAuth) return { ok: true };
          const { error } = await supabase.from('service_calls').update({ status }).eq('id', callId);
          return {
            ok: !error,
            permanent: isPermanentSyncFailure(error?.code, error?.message),
            errorMsg: error?.message,
          };
        }

        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return { ok: false, errorMsg: msg };
      }
    },
    [],
  );

  const flushSyncOutbox = useCallback(async () => {
    if (isTygosDemoWriteBlocked() || isFlushingOutboxRef.current) return;
    const rawQueue = getSyncOutbox();
    // Clean up corrupted / stale ops without valid restaurant UUID or stuck guest table mutations
    const cleanedQueue = rawQueue.filter(
      (op) =>
        isUuid(op.restaurantId) &&
        !(op.type === 'update_table_status' && !op.staffId && !activeStaffUserIdRef.current && !authUserIdRef.current),
    );
    if (cleanedQueue.length !== rawQueue.length) {
      setSyncOutbox(cleanedQueue);
    }
    if (cleanedQueue.length === 0) {
      setPendingSyncCount(0);
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setPendingSyncCount(cleanedQueue.length);
      return;
    }

    const opPriority: Record<OfflineSyncOperation['type'], number> = {
      manage_shift: 1,
      update_table_status: 2,
      guest_submit_order: 3,
      upsert_order: 4,
      update_order_item_prep: 5,
      guest_service_call: 6,
      resolve_service_call: 7,
    };
    const sortedQueue = [...cleanedQueue].sort(
      (a, b) => (opPriority[a.type] ?? 9) - (opPriority[b.type] ?? 9),
    );

    isFlushingOutboxRef.current = true;
    const remaining: OfflineSyncOperation[] = [];
    const syncedRestaurants = new Set<string>();
    try {
      for (const op of sortedQueue) {
        const res = await executeSyncOperation(op);
        if (res.ok) {
          syncedRestaurants.add(op.restaurantId);
          continue;
        }
        const nextAttempts = (op.attempts || 0) + 1;
        const msgLower = (res.errorMsg || '').toLowerCase();
        const isTransientIssue =
          msgLower.includes('failed to fetch') ||
          msgLower.includes('network') ||
          msgLower.includes('timeout') ||
          msgLower.includes('abort') ||
          msgLower.includes('429') ||
          msgLower.includes('502') ||
          msgLower.includes('503') ||
          msgLower.includes('504') ||
          msgLower.includes('rate limit');
        const isAuthDenied = msgLower.includes('42501') || msgLower.includes('permission denied');
        // Drop only confirmed permanent SQL errors or after 8 retries (never drop live orders prematurely)
        if (res.permanent || isAuthDenied || (!isTransientIssue && nextAttempts >= 8)) {
          continue;
        }
        remaining.push({
          ...op,
          attempts: nextAttempts,
          lastError: res.errorMsg,
        });
      }
      setSyncOutbox(remaining);
      setPendingSyncCount(remaining.length);
      for (const rid of syncedRestaurants) {
        broadcastCloudPulse(rid, 'outbox_flushed');
      }
    } finally {
      isFlushingOutboxRef.current = false;
    }
  }, [broadcastCloudPulse, executeSyncOperation]);

  const queueAndSync = useCallback(
    (type: OfflineSyncOperation['type'], restaurantId: string, payload: unknown, entityKey?: string) => {
      broadcastStateSync(instanceIdRef.current, restaurantId);
      if (isTygosDemoWriteBlocked() || !supabase || !isUuid(restaurantId)) return;
      const op: OfflineSyncOperation = {
        id: `op_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type,
        restaurantId,
        staffId: activeStaffUserIdRef.current || undefined,
        entityKey,
        attempts: 0,
        payload,
        createdAt: new Date().toISOString(),
      };
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const next = enqueueSyncOperation(op);
        setPendingSyncCount(next.length);
        return;
      }
      broadcastCloudPulse(restaurantId, type);
      void executeSyncOperation(op).then((res) => {
        if (res.ok) {
          broadcastCloudPulse(restaurantId, `${type}_committed`);
          // Remove any older queued op for the same entity if it existed
          if (entityKey) {
            const current = getSyncOutbox();
            const pruned = current.filter(
              (item) => !(item.type === type && item.restaurantId === restaurantId && item.entityKey === entityKey),
            );
            if (pruned.length !== current.length) {
              setSyncOutbox(pruned);
              setPendingSyncCount(pruned.length);
            }
          }
        } else if (!res.permanent) {
          const next = enqueueSyncOperation({ ...op, attempts: 1, lastError: res.errorMsg });
          setPendingSyncCount(next.length);
        }
      });
    },
    [broadcastCloudPulse, executeSyncOperation],
  );

  // Hydrate offline snapshot immediately if cached for this browser & purge legacy invalid outbox items
  useEffect(() => {
    void flushSyncOutbox();
    const snap = loadLocalSnapshot();
    if (!snap) return;
    if (snap.restaurants && snap.restaurants.length > 0 && restaurantsRef.current.length === 0) {
      setRestaurants(snap.restaurants);
    }
    if (snap.orders && snap.orders.length > 0) {
      const cachedOrders = snap.orders;
      setAllOrders((prev) => {
        const map = new Map(prev.map((o) => [o.id, o]));
        for (const cachedOrder of cachedOrders) {
          if (!map.has(cachedOrder.id)) map.set(cachedOrder.id, cachedOrder);
        }
        return Array.from(map.values());
      });
    }
    if (snap.shifts && snap.shifts.length > 0) {
      const cachedShifts = snap.shifts;
      setAllShifts((prev) => {
        const map = new Map(prev.map((s) => [s.id, s]));
        for (const s of cachedShifts) {
          if (!map.has(s.id)) map.set(s.id, s);
        }
        return Array.from(map.values());
      });
    }
    if (snap.drawerExpenses && snap.drawerExpenses.length > 0) {
      const cachedExpenses = snap.drawerExpenses;
      setAllDrawerExpenses((prev) => {
        const map = new Map(prev.map((e) => [e.id, e]));
        for (const e of cachedExpenses) {
          if (!map.has(e.id)) map.set(e.id, e);
        }
        return Array.from(map.values());
      });
    }
  }, [flushSyncOutbox]);

  // Persist durable local snapshot + online/offline queue flush + cross-tab broadcast
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveLocalSnapshot({
        savedAt: new Date().toISOString(),
        restaurants,
        halls: allHalls,
        tables: allTables,
        orders: allOrders.slice(0, 250),
        shifts: allShifts.slice(0, 80),
        drawerExpenses: allDrawerExpenses.slice(0, 120),
        serviceCalls: allServiceCalls.slice(0, 100),
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [restaurants, allHalls, allTables, allOrders, allShifts, allDrawerExpenses, allServiceCalls]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      void flushSyncOutbox();
      if (activeStaffUserIdRef.current && activeRestaurantIdRef.current) {
        void hydrateStaffWorkspaceRpc(activeRestaurantIdRef.current, activeStaffUserIdRef.current);
      } else if (authUserIdRef.current && activeRestaurantIdRef.current) {
        void refreshOwnerOperationalWorkspace(activeRestaurantIdRef.current);
      }
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const interval = window.setInterval(() => {
      if (navigator.onLine) {
        void flushSyncOutbox();
      }
    }, 10000);

    const unsubBroadcast = subscribeStateSync((msg) => {
      if (msg.senderId === instanceIdRef.current) return;
      if (msg.restaurantId !== activeRestaurantIdRef.current) return;
      if (activeStaffUserIdRef.current) {
        void hydrateStaffWorkspaceRpc(msg.restaurantId, activeStaffUserIdRef.current);
      } else if (authUserIdRef.current) {
        void refreshOwnerOperationalWorkspace(msg.restaurantId);
      }
    });

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.clearInterval(interval);
      unsubBroadcast();
    };
  }, [flushSyncOutbox, hydrateStaffWorkspaceRpc, refreshOwnerOperationalWorkspace]);

  // Overdue table detector (runs every 30s against restaurant.tableOverdueMinutes, default 120m)
  useEffect(() => {
    const checkOverdue = () => {
      const now = Date.now();
      const restMap = new Map(restaurantsRef.current.map((r) => [r.id, r]));
      const ordersList = allOrdersRef.current;

      setAllTables((prev) => {
        let changed = false;
        const next = prev.map((tbl) => {
          if (tbl.status !== 'occupied') return tbl;
          const rest = restMap.get(tbl.restaurantId);
          const limitMin = Math.max(5, Number(rest?.tableOverdueMinutes ?? 120));
          const activeTableOrders = ordersList.filter(
            (o) =>
              o.restaurantId === tbl.restaurantId &&
              o.orderType === 'dine_in' &&
              o.status !== 'completed' &&
              o.status !== 'cancelled' &&
              (o.tableNumber || '').trim().toLowerCase() === tbl.tableNumber.trim().toLowerCase(),
          );
          const earliestMs = activeTableOrders.reduce((min, o) => {
            const ms = new Date(o.createdAt).getTime();
            return Number.isFinite(ms) ? Math.min(min, ms) : min;
          }, Number.POSITIVE_INFINITY);
          const startMs = tbl.occupiedSince
            ? new Date(tbl.occupiedSince).getTime()
            : Number.isFinite(earliestMs)
              ? earliestMs
              : now;
          const elapsedMin = Math.floor((now - startMs) / 60000);
          if (elapsedMin >= limitMin) {
            changed = true;
            if (!overdueAlertedRef.current.has(tbl.id)) {
              overdueAlertedRef.current.add(tbl.id);
              emitNotification({
                restaurantId: tbl.restaurantId,
                category: 'table_overdue',
                targetRoles: ['captain', 'hall_manager', 'host', 'general_manager', 'owner'],
                targetHallIds: tbl.hallId ? [tbl.hallId] : undefined,
                targetTableNumbers: [tbl.tableNumber],
                titleAr: `تأخير على طاولة ${tbl.tableNumber}`,
                titleEn: `Table ${tbl.tableNumber} Overdue`,
                bodyAr: `تجاوزت الطاولة ${elapsedMin} دقيقة (${tbl.hallNameAr}). يرجى المتابعة مع الضيوف.`,
                bodyEn: `Table exceeded ${elapsedMin} mins (${tbl.hallNameEn}). Please check on guests.`,
                severity: 'warning',
              });
            }
            return { ...tbl, status: 'overdue' as const };
          }
          return tbl;
        });
        return changed ? next : prev;
      });
    };

    const timer = window.setInterval(checkOverdue, 30000);
    return () => window.clearInterval(timer);
  }, [emitNotification]);

  useEffect(() => {
    if (typeof window !== 'undefined' && !isRecoveryHandoffActive()) {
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
        try {
          sessionStorage.removeItem('soufra_staff_session');
        } catch {
          // ignore
        }
        setActiveStaffUserId(null);
        setAuthUserId(user.id);
        setAuthEmail(user.email);
        setIsAuthenticated(true);
        setRoleMode(isSuperAdminEmail(user.email) ? 'superadmin' : 'owner');
        void loadRestaurantsFromSupabase(user.id, true, user.email);
      } else {
        // Restore active staff portal session cleanly if present
        let restoredStaff = false;
        try {
          const rawStaff = sessionStorage.getItem('soufra_staff_session');
          if (rawStaff) {
            const saved = JSON.parse(rawStaff) as {
              staffId?: string;
              restaurantId?: string;
              branchId?: string;
              slug?: string;
              memberSnapshot?: StaffMember;
            };
            if (saved?.staffId && saved?.restaurantId && saved?.memberSnapshot) {
              const snap = saved.memberSnapshot;
              activeRestaurantIdRef.current = saved.restaurantId;
              activeStaffUserIdRef.current = saved.staffId;
              setAllStaff((prev) =>
                prev.some((s) => s.id === snap.id) ? prev : [...prev, snap],
              );
              setActiveRestaurantId(saved.restaurantId);
              setActiveStaffUserId(saved.staffId);
              setAuthEmail(snap.email || `${snap.username}@${saved.slug || 'portal'}`);
              setIsAuthenticated(true);
              setRoleMode(
                ['general_manager', 'manager', 'branch_manager', 'hall_manager'].includes(snap.role)
                  ? 'manager'
                  : snap.role === 'accountant'
                    ? 'accountant'
                    : snap.role === 'cashier'
                      ? 'cashier'
                      : snap.role === 'captain'
                        ? 'captain'
                        : snap.role === 'host'
                          ? 'host'
                          : 'station_staff',
              );
              void loadRestaurantsFromSupabase(null, true, null);
              void hydrateStaffWorkspaceRpc(saved.restaurantId, saved.staffId);
            }
          }
        } catch {
          // ignore storage error
        }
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
          const rawLoaded =
            Array.isArray(data.dashboard_tabs) && data.dashboard_tabs.length > 0
              ? (data.dashboard_tabs as Array<{ id: string; labelAr: string; labelEn: string; visible: boolean }>)
              : prev.dashboardTabs;
          // Auto-migrate legacy 'pos_cashier' tab into separated Cashier, Captain, Host, Accountant tabs
          const migrated: PlatformLayoutConfig['dashboardTabs'] = [];
          for (const t of rawLoaded) {
            if (t.id === 'pos_cashier') {
              migrated.push(
                { id: 'cashier_pos', labelAr: 'الكاشير ودرج النقدية', labelEn: 'Cashier & Drawer', visible: t.visible },
                { id: 'captain_floor', labelAr: 'شاشة الكابتن', labelEn: 'Captain Floor', visible: t.visible },
                { id: 'host_floor', labelAr: 'شاشة الهوست والاستقبال', labelEn: 'Host & Reception', visible: t.visible },
                { id: 'accountant_audit', labelAr: 'المحاسب والمراجعة', labelEn: 'Accountant & Audit', visible: true },
              );
            } else {
              migrated.push(t as PlatformLayoutConfig['dashboardTabs'][number]);
            }
          }
          const existingIds = new Set(migrated.map((t) => t.id));
          const mergedTabs = [
            ...migrated,
            ...INITIAL_PLATFORM_CONFIG.dashboardTabs.filter((t) => !existingIds.has(t.id)),
          ];
          const resolvedPlatformLogo = normalizePlatformLogoUrl(
            data.platform_logo_url ||
              (typeof data.landing_config?.platformLogoUrl === 'string'
                ? data.landing_config.platformLogoUrl
                : '') ||
              prev.platformLogoUrl,
          );
          const loadedSectionsRaw =
            Array.isArray(data.landing_sections) && data.landing_sections.length > 0
              ? data.landing_sections
              : prev.landingSections;
          const loadedSecIds = new Set(loadedSectionsRaw.map((s: { id: string }) => s.id));
          const mergedLandingSections = [
            ...loadedSectionsRaw,
            ...INITIAL_PLATFORM_CONFIG.landingSections.filter((s) => !loadedSecIds.has(s.id)),
          ];

          return {
            ...prev,
            platformLogoUrl: resolvedPlatformLogo,
            heroTitleAr: data.hero_title_ar || prev.heroTitleAr,
            heroTitleEn: data.hero_title_en || prev.heroTitleEn,
            heroSubtitleAr: data.hero_subtitle_ar || prev.heroSubtitleAr,
            heroSubtitleEn: data.hero_subtitle_en || prev.heroSubtitleEn,
            ctaPrimaryAr:
              typeof data.landing_config?.ctaPrimaryAr === 'string' && data.landing_config.ctaPrimaryAr
                ? data.landing_config.ctaPrimaryAr
                : prev.ctaPrimaryAr,
            ctaPrimaryEn:
              typeof data.landing_config?.ctaPrimaryEn === 'string' && data.landing_config.ctaPrimaryEn
                ? data.landing_config.ctaPrimaryEn
                : prev.ctaPrimaryEn,
            heroMedia:
              data.landing_config?.heroMedia && typeof data.landing_config.heroMedia === 'object'
                ? ({
                    ...(prev.heroMedia || { mode: 'default_sanfor' }),
                    ...(data.landing_config.heroMedia as HeroMediaConfig),
                  } as HeroMediaConfig)
                : prev.heroMedia,
            heroBackgroundImageUrl:
              typeof data.landing_config?.heroBackgroundImageUrl === 'string'
                ? data.landing_config.heroBackgroundImageUrl
                : prev.heroBackgroundImageUrl || '',
            heroBackgroundOpacity:
              typeof data.landing_config?.heroBackgroundOpacity === 'number'
                ? data.landing_config.heroBackgroundOpacity
                : prev.heroBackgroundOpacity ?? 18,
            landingSplashOffer:
              data.landing_config?.landingSplashOffer &&
              typeof data.landing_config.landingSplashOffer === 'object'
                ? ({
                    ...(prev.landingSplashOffer || {}),
                    ...(data.landing_config.landingSplashOffer as LandingSplashPromoConfig),
                  } as LandingSplashPromoConfig)
                : prev.landingSplashOffer,
            showLandingOffers:
              typeof data.landing_config?.showLandingOffers === 'boolean'
                ? data.landing_config.showLandingOffers
                : prev.showLandingOffers ?? true,
            landingOffers: Array.isArray(data.landing_config?.landingOffers)
              ? (data.landing_config.landingOffers as LandingOfferBanner[])
              : prev.landingOffers || [],
            landingCustomSections: Array.isArray(data.landing_config?.landingCustomSections)
              ? (data.landing_config.landingCustomSections as LandingCustomSection[])
              : prev.landingCustomSections || [],
            landingStudio:
              data.landing_config?.landingStudio &&
              typeof data.landing_config.landingStudio === 'object'
                ? ({
                    ...DEFAULT_LANDING_STUDIO,
                    ...(prev.landingStudio || {}),
                    ...(data.landing_config.landingStudio as Partial<LandingStudioConfig>),
                    typography: normalizeTypographyConfig(
                      (data.landing_config.landingStudio as Partial<LandingStudioConfig>).typography,
                      DEFAULT_SOUFRA_TYPOGRAPHY,
                    ),
                  } as LandingStudioConfig)
                : prev.landingStudio || { ...DEFAULT_LANDING_STUDIO },
            navItems: Array.isArray(data.nav_items) && data.nav_items.length > 0 ? data.nav_items : prev.navItems,
            dashboardTabs: mergedTabs,
            landingSections: mergedLandingSections,
            themeOrder:
              Array.isArray(data.theme_order) && data.theme_order.length > 0
                ? (data.theme_order as ThemeId[])
                : prev.themeOrder,
            disabledThemes: Array.isArray(data.landing_config?.disabledThemes)
              ? (data.landing_config.disabledThemes as ThemeId[])
              : prev.disabledThemes,
            themeOverrides:
              data.landing_config?.themeOverrides &&
              typeof data.landing_config.themeOverrides === 'object'
                ? (data.landing_config.themeOverrides as Record<string, ThemeMetaOverride>)
                : prev.themeOverrides || {},
            sanforKnowledge: (() => {
              if (Array.isArray(data.landing_config?.sanforKnowledge)) {
                try {
                  localStorage.setItem(
                    'soufra_sanfor_kb_v1',
                    JSON.stringify(data.landing_config.sanforKnowledge),
                  );
                } catch {
                  // ignore storage errors
                }
                return data.landing_config.sanforKnowledge as SanforKnowledgeItem[];
              }
              try {
                const cached = localStorage.getItem('soufra_sanfor_kb_v1');
                if (cached) {
                  const parsed = JSON.parse(cached);
                  if (Array.isArray(parsed)) return parsed as SanforKnowledgeItem[];
                }
              } catch {
                // ignore
              }
              return prev.sanforKnowledge || [];
            })(),
            tygosCms:
              data.landing_config?.tygosCms && typeof data.landing_config.tygosCms === 'object'
                ? ({
                    ...createDefaultTygosCms(),
                    ...(prev.tygosCms || {}),
                    ...(data.landing_config.tygosCms as Partial<TygosCmsConfig>),
                  } as TygosCmsConfig)
                : prev.tygosCms || createDefaultTygosCms(),
            tigoKnowledge: Array.isArray(data.landing_config?.tigoKnowledge)
              ? (data.landing_config.tigoKnowledge as TigoKnowledgeEntry[])
              : prev.tigoKnowledge || INITIAL_TIGO_KNOWLEDGE,
            disabledTygosUnits: Array.isArray(data.landing_config?.disabledTygosUnits)
              ? (data.landing_config.disabledTygosUnits as TygosUnitId[])
              : prev.disabledTygosUnits || [],
            ownerBirthdayNotifyDaysBefore: Number(
              data.owner_birthday_notify_days_before ?? prev.ownerBirthdayNotifyDaysBefore ?? 2,
            ),
          };
        });
      });

    // Load globally injected custom themes from Supabase
    const parseCustomThemeRow = (row: Record<string, unknown>, fallbackIdx: number): CustomThemeRecord => {
      const rawHtml = String(row.html_code || '');
      let parsedBlueprint: Partial<CustomThemeLayoutConfig> & { themeNumber?: number } = {};
      const markerMatch = rawHtml.match(/<!--SOUFRA_BLUEPRINT:([\s\S]*?)-->/);
      if (markerMatch && markerMatch[1]) {
        try {
          parsedBlueprint = JSON.parse(markerMatch[1]);
        } catch {
          // ignore
        }
      }
      const dbLayout =
        row.layout_config && typeof row.layout_config === 'object'
          ? (row.layout_config as Partial<CustomThemeLayoutConfig>)
          : {};
      const mergedCfg: CustomThemeLayoutConfig = {
        archetype: (dbLayout.archetype || parsedBlueprint.archetype || 'bento_spotlight') as CustomThemeLayoutConfig['archetype'],
        badgeAr: String(dbLayout.badgeAr || parsedBlueprint.badgeAr || 'تصميم خاص'),
        badgeEn: String(dbLayout.badgeEn || parsedBlueprint.badgeEn || 'Custom Theme'),
        bgHex: String(dbLayout.bgHex || parsedBlueprint.bgHex || '#0B1120'),
        cardHex: String(dbLayout.cardHex || parsedBlueprint.cardHex || '#131C31'),
        accentHex: String(dbLayout.accentHex || parsedBlueprint.accentHex || '#D4AF37'),
        textHex: String(dbLayout.textHex || parsedBlueprint.textHex || '#F8FAFC'),
        mutedTextHex: String(dbLayout.mutedTextHex || parsedBlueprint.mutedTextHex || '#94A3B8'),
        borderHex: String(dbLayout.borderHex || parsedBlueprint.borderHex || 'rgba(255,255,255,0.12)'),
        isDark: typeof dbLayout.isDark === 'boolean' ? dbLayout.isDark : Boolean(parsedBlueprint.isDark ?? true),
        cardRadius: (dbLayout.cardRadius || parsedBlueprint.cardRadius || 'rounded') as CustomThemeLayoutConfig['cardRadius'],
        categoryStyle: (dbLayout.categoryStyle || parsedBlueprint.categoryStyle || 'pills') as CustomThemeLayoutConfig['categoryStyle'],
        heroStyle: (dbLayout.heroStyle || parsedBlueprint.heroStyle || 'spotlight_banner') as CustomThemeLayoutConfig['heroStyle'],
        showCalories: dbLayout.showCalories ?? parsedBlueprint.showCalories ?? true,
        showDescription: dbLayout.showDescription ?? parsedBlueprint.showDescription ?? true,
        showSearch: dbLayout.showSearch ?? parsedBlueprint.showSearch ?? true,
      };
      const dbId = String(row.id || '');
      const cleanHtml = rawHtml.replace(/<!--SOUFRA_BLUEPRINT:[\s\S]*?-->/g, '').trim();
      return {
        id: `custom_${dbId}`,
        dbId,
        number: Number(row.theme_number || parsedBlueprint.themeNumber || 12 + fallbackIdx),
        nameAr: String(row.name || `ثيم #${12 + fallbackIdx}`),
        nameEn: String(row.name_en || row.name || `Theme #${12 + fallbackIdx}`),
        descriptionAr: String(row.description || ''),
        descriptionEn: String(row.description_en || ''),
        layoutConfig: mergedCfg,
        cssCode: String(row.css_code || ''),
        htmlCode: cleanHtml,
        isActive: row.is_active !== false,
        createdAt: String(row.created_at || ''),
      };
    };

    const refreshGlobalThemesFromDb = () => {
      supabase
        ?.from('custom_themes')
        .select('*')
        .eq('is_global', true)
        .order('created_at', { ascending: true })
        .then(({ data }) => {
          if (!Array.isArray(data)) return;
          const mapped = data.map((row, idx) => parseCustomThemeRow(row as Record<string, unknown>, idx));
          setCustomThemes(mapped);
          try {
            localStorage.setItem('soufra_custom_themes_v1', JSON.stringify(mapped));
          } catch {
            // ignore
          }
          if (mapped.length > 0) {
            setPlatformConfig((prev) => {
              const existing = new Set(prev.themeOrder);
              const missingIds = mapped.map((t) => t.id).filter((id) => !existing.has(id));
              if (missingIds.length === 0) return prev;
              return { ...prev, themeOrder: [...prev.themeOrder, ...missingIds] };
            });
          }
        });
    };

    refreshGlobalThemesFromDb();

    const globalMetaChannel = supabase
      .channel('soufra_global_meta_live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'custom_themes' },
        () => {
          refreshGlobalThemesFromDb();
        },
      )
      .subscribe();

    const { data: listener } = supabase.auth.onAuthStateChange((_evt, session) => {
      const user = session?.user;
      if (user?.email) {
        try {
          sessionStorage.removeItem('soufra_staff_session');
        } catch {
          // ignore
        }
        setActiveStaffUserId(null);
        setAuthUserId(user.id);
        setAuthEmail(user.email);
        setIsAuthenticated(true);
        setAuthError('');
        setRoleMode(isSuperAdminEmail(user.email) ? 'superadmin' : 'owner');
        void loadRestaurantsFromSupabase(user.id, true, user.email);
      } else {
        let hasStaffSession = Boolean(activeStaffUserIdRef.current);
        if (!hasStaffSession) {
          try {
            hasStaffSession = Boolean(sessionStorage.getItem('soufra_staff_session'));
          } catch {
            // ignore
          }
        }
        if (!hasStaffSession) {
          setAuthUserId(null);
          setIsAuthenticated(false);
          setAuthEmail('');
        }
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
      void supabase?.removeChannel(globalMetaChannel);
    };
  }, [loadRestaurantsFromSupabase]);

  const setLang = useCallback((next: AppLang) => setLangState(next), []);
  const toggleLang = useCallback(() => setLangState((prev) => (prev === 'ar' ? 'en' : 'ar')), []);
  const toggleDarkMode = useCallback(() => setDarkMode((prev) => !prev), []);

  const updatePlatformConfig = useCallback((patch: Partial<PlatformLayoutConfig>) => {
    setPlatformConfig((prev) => {
      const next = { ...prev, ...patch };
      if (patch.sanforKnowledge !== undefined) {
        try {
          localStorage.setItem('soufra_sanfor_kb_v1', JSON.stringify(next.sanforKnowledge || []));
        } catch {
          // ignore storage errors
        }
      }
      if (supabase) {
        const landingConfigPayload = {
          platformLogoUrl: next.platformLogoUrl || '',
          ctaPrimaryAr: next.ctaPrimaryAr || '',
          ctaPrimaryEn: next.ctaPrimaryEn || '',
          heroMedia: next.heroMedia || { mode: 'default_sanfor' },
          heroBackgroundImageUrl: next.heroBackgroundImageUrl || '',
          heroBackgroundOpacity: next.heroBackgroundOpacity ?? 18,
          landingSplashOffer: next.landingSplashOffer || null,
          showLandingOffers: next.showLandingOffers ?? true,
          landingOffers: next.landingOffers || [],
          landingCustomSections: next.landingCustomSections || [],
          landingStudio: next.landingStudio || DEFAULT_LANDING_STUDIO,
          disabledThemes: next.disabledThemes || [],
          themeOverrides: next.themeOverrides || {},
          sanforKnowledge: next.sanforKnowledge || [],
          tygosCms: next.tygosCms || createDefaultTygosCms(),
          tigoKnowledge: next.tigoKnowledge || [],
          disabledTygosUnits: next.disabledTygosUnits || [],
        };
        const basePayload = {
          id: 'global',
          hero_title_ar: next.heroTitleAr,
          hero_title_en: next.heroTitleEn,
          hero_subtitle_ar: next.heroSubtitleAr,
          hero_subtitle_en: next.heroSubtitleEn,
          nav_items: next.navItems,
          dashboard_tabs: next.dashboardTabs,
          landing_sections: next.landingSections,
          theme_order: next.themeOrder,
          landing_config: landingConfigPayload,
        };
        supabase
          .from('platform_settings')
          .upsert({
            ...basePayload,
            platform_logo_url: next.platformLogoUrl || '',
            owner_birthday_notify_days_before: next.ownerBirthdayNotifyDaysBefore ?? 2,
          })
          .then(({ error }) => {
            if (
              error &&
              (error.code === 'PGRST204' ||
                error.code === '42703' ||
                (error.message || '').toLowerCase().includes('column'))
            ) {
              void supabase!.from('platform_settings').upsert(basePayload);
            }
          });
      }
      return next;
    });
  }, []);

  const injectCustomTheme = useCallback(
    async (input: {
      number: number;
      nameAr: string;
      nameEn: string;
      descriptionAr: string;
      descriptionEn: string;
      layoutConfig: CustomThemeLayoutConfig;
      cssCode?: string;
      htmlCode?: string;
    }): Promise<CustomThemeRecord | null> => {
      const dbId = generateUuid();
      const themeId = `custom_${dbId}`;
      const record: CustomThemeRecord = {
        id: themeId,
        dbId,
        number: input.number,
        nameAr: input.nameAr.trim() || `ثيم #${input.number}`,
        nameEn: input.nameEn.trim() || input.nameAr.trim() || `Theme #${input.number}`,
        descriptionAr: input.descriptionAr.trim(),
        descriptionEn: input.descriptionEn.trim() || input.descriptionAr.trim(),
        layoutConfig: input.layoutConfig,
        cssCode: input.cssCode || '',
        htmlCode: input.htmlCode || '',
        isActive: true,
        createdAt: new Date().toISOString(),
      };

      setCustomThemes((prev) => {
        const next = [...prev, record];
        try {
          localStorage.setItem('soufra_custom_themes_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setPlatformConfig((prev) => {
        const nextOrder = prev.themeOrder.includes(themeId)
          ? prev.themeOrder
          : [themeId, ...prev.themeOrder];
        return { ...prev, themeOrder: nextOrder };
      });

      if (supabase) {
        const blueprintMarker = `<!--SOUFRA_BLUEPRINT:${JSON.stringify({
          ...record.layoutConfig,
          themeNumber: record.number,
        })}-->`;
        const encodedHtml = `${blueprintMarker}${record.htmlCode || ''}`;
        const basePayload = {
          id: dbId,
          is_global: true,
          name: record.nameAr,
          name_en: record.nameEn,
          description: record.descriptionAr,
          description_en: record.descriptionEn,
          html_code: encodedHtml,
          css_code: record.cssCode || '',
          js_code: '',
          is_active: true,
          created_by: authUserIdRef.current || null,
        };
        const { error } = await supabase.from('custom_themes').insert({
          ...basePayload,
          theme_number: record.number,
          layout_config: record.layoutConfig,
        });
        if (
          error &&
          (error.code === 'PGRST204' ||
            error.code === '42703' ||
            (error.message || '').toLowerCase().includes('column'))
        ) {
          await supabase.from('custom_themes').insert(basePayload);
        }
        updatePlatformConfig({
          themeOrder: [themeId, ...platformConfig.themeOrder.filter((x) => x !== themeId)],
        });
      }

      return record;
    },
    [platformConfig.themeOrder, updatePlatformConfig],
  );

  const updateCustomTheme = useCallback(
    async (
      themeId: string,
      patch: Partial<{
        number: number;
        nameAr: string;
        nameEn: string;
        descriptionAr: string;
        descriptionEn: string;
        layoutConfig: CustomThemeLayoutConfig;
        cssCode: string;
        htmlCode: string;
        isActive: boolean;
      }>,
    ): Promise<boolean> => {
      const existing = customThemesRef.current.find((t) => t.id === themeId);
      if (!existing) return false;
      const updatedRecord: CustomThemeRecord = { ...existing, ...patch };
      setCustomThemes((prev) => {
        const next = prev.map((t) => (t.id === themeId ? updatedRecord : t));
        try {
          localStorage.setItem('soufra_custom_themes_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });

      const rawId = themeId.startsWith('custom_') ? themeId.slice(7) : themeId;
      if (supabase && isUuid(rawId)) {
        const rec: CustomThemeRecord = updatedRecord;
        const blueprintMarker = `<!--SOUFRA_BLUEPRINT:${JSON.stringify({
          ...rec.layoutConfig,
          themeNumber: rec.number,
        })}-->`;
        const basePatch = {
          name: rec.nameAr,
          name_en: rec.nameEn,
          description: rec.descriptionAr,
          description_en: rec.descriptionEn,
          html_code: `${blueprintMarker}${rec.htmlCode || ''}`,
          css_code: rec.cssCode || '',
          is_active: rec.isActive,
        };
        const { error } = await supabase
          .from('custom_themes')
          .update({
            ...basePatch,
            theme_number: rec.number,
            layout_config: rec.layoutConfig,
          })
          .eq('id', rawId);
        if (
          error &&
          (error.code === 'PGRST204' ||
            error.code === '42703' ||
            (error.message || '').toLowerCase().includes('column'))
        ) {
          await supabase.from('custom_themes').update(basePatch).eq('id', rawId);
        }
      }
      return true;
    },
    [],
  );

  const deleteCustomTheme = useCallback(
    async (themeId: string) => {
      setCustomThemes((prev) => {
        const next = prev.filter((t) => t.id !== themeId);
        try {
          localStorage.setItem('soufra_custom_themes_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      updatePlatformConfig({
        themeOrder: platformConfig.themeOrder.filter((id) => id !== themeId),
        disabledThemes: platformConfig.disabledThemes.filter((id) => id !== themeId),
      });
      const rawId = themeId.startsWith('custom_') ? themeId.slice(7) : themeId;
      if (supabase && isUuid(rawId)) {
        await supabase.from('custom_themes').delete().eq('id', rawId);
      }
    },
    [platformConfig.disabledThemes, platformConfig.themeOrder, updatePlatformConfig],
  );

  const updateThemeOverride = useCallback(
    (themeId: ThemeId, override: ThemeMetaOverride) => {
      if (themeId.startsWith('custom_')) {
        void updateCustomTheme(themeId, {
          ...(override.nameAr !== undefined ? { nameAr: override.nameAr } : {}),
          ...(override.nameEn !== undefined ? { nameEn: override.nameEn } : {}),
          ...(override.descriptionAr !== undefined ? { descriptionAr: override.descriptionAr } : {}),
          ...(override.descriptionEn !== undefined ? { descriptionEn: override.descriptionEn } : {}),
        });
        return;
      }
      const currentOverrides = platformConfig.themeOverrides || {};
      const nextOverrides: Record<string, ThemeMetaOverride> = {
        ...currentOverrides,
        [themeId]: {
          ...(currentOverrides[themeId] || {}),
          ...override,
        },
      };
      updatePlatformConfig({ themeOverrides: nextOverrides });
    },
    [platformConfig.themeOverrides, updateCustomTheme, updatePlatformConfig],
  );

  const signInWithSupabase = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim();
      setActiveStaffUserId(null);
      if (!supabase) {
        const isSuper = isSuperAdminEmail(cleanEmail);
        const hasOwnedRestaurant =
          !isSuper &&
          restaurants.some(
            (r) =>
              !DEMO_RESTAURANT_IDS.has(r.id) &&
              r.ownerEmail.trim().toLowerCase() === cleanEmail.toLowerCase(),
          );
        setAuthEmail(cleanEmail);
        setIsAuthenticated(true);
        setRoleMode(isSuper ? 'superadmin' : 'owner');
        return { ok: true, isSuper, hasOwnedRestaurant };
      }
      const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (error) return { ok: false, error: translateAuthError(error.message, lang) };
      const signedEmail = data.user?.email || cleanEmail;
      const isSuper = isSuperAdminEmail(signedEmail);
      setAuthUserId(data.user?.id || null);
      setAuthEmail(signedEmail);
      setIsAuthenticated(true);
      setAuthError('');
      setRoleMode(isSuper ? 'superadmin' : 'owner');
      let hasOwnedRestaurant = false;
      if (data.user?.id) {
        const res = await loadRestaurantsFromSupabase(data.user.id, true, signedEmail);
        hasOwnedRestaurant = res.hasOwnedRestaurant;
      }
      return { ok: true, isSuper, hasOwnedRestaurant };
    },
    [lang, loadRestaurantsFromSupabase, restaurants],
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
      const isSuper = isSuperAdminEmail(signedEmail);
      setAuthUserId(data.user?.id || null);
      setAuthEmail(signedEmail);
      setIsAuthenticated(true);
      setAuthError('');
      setRoleMode(isSuper ? 'superadmin' : 'owner');
      let hasOwnedRestaurant = false;
      if (data.user?.id) {
        const res = await loadRestaurantsFromSupabase(data.user.id, true, signedEmail);
        hasOwnedRestaurant = res.hasOwnedRestaurant;
      }
      return { ok: true, email: signedEmail, hasOwnedRestaurant, isSuper };
    },
    [lang, loadRestaurantsFromSupabase],
  );

  const signOutSupabase = useCallback(async () => {
    try {
      sessionStorage.removeItem('soufra_staff_session');
    } catch {
      // ignore
    }
    if (supabase) await supabase.auth.signOut();
    activeStaffUserIdRef.current = null;
    staffPortalTokenRef.current = null;
    setStaffPortalToken(null);
    setActiveStaffUserId(null);
    setAuthUserId(null);
    setAuthEmail('');
    setPlatformAdminProfile(null);
    setPlatformAdminResolved(false);
    setIsAuthenticated(false);
    setAuthError('');
    setRoleMode('owner');
    setPublicMenuRestId(null);
    setRestaurants(demoZeroed ? [] : INITIAL_RESTAURANTS);
    setActiveRestaurantId(demoZeroed ? '' : INITIAL_RESTAURANTS[0].id);
    setAllStations(demoZeroed ? [] : INITIAL_STATIONS);
    setAllHalls(demoZeroed ? [] : INITIAL_HALLS);
    setAllTables(demoZeroed ? [] : INITIAL_TABLES);
    setAllStaff(demoZeroed ? [] : INITIAL_STAFF);
    setAllCategories(demoZeroed ? [] : INITIAL_CATEGORIES);
    setAllMenuItems(demoZeroed ? [] : INITIAL_MENU_ITEMS);
    setAllOrders(demoZeroed ? [] : INITIAL_ORDERS);
    setAllWhatsappMessages(demoZeroed ? [] : INITIAL_WHATSAPP_MESSAGES);
    setAllPrintJobs(demoZeroed ? [] : INITIAL_PRINT_JOBS);
    setAllServiceCalls(demoZeroed ? [] : INITIAL_SERVICE_CALLS);
    setAllCustomers(demoZeroed ? [] : INITIAL_CUSTOMERS);
    setAllMenuOffers(demoZeroed ? [] : INITIAL_MENU_OFFERS);
    setAllRestaurantPromos(demoZeroed ? [] : INITIAL_RESTAURANT_PROMOS);
    setAllShifts(demoZeroed ? [] : INITIAL_SHIFTS);
    setAllDrawerExpenses(demoZeroed ? [] : INITIAL_DRAWER_EXPENSES);
  }, [demoZeroed]);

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
    if (!isAuthenticated) {
      const templatePool =
        restaurants.some((r) => DEMO_RESTAURANT_IDS.has(r.id))
          ? restaurants.filter(
              (r) =>
                DEMO_RESTAURANT_IDS.has(r.id) ||
                (Boolean(publicMenuRestId) && r.id === publicMenuRestId),
            )
          : [
              ...INITIAL_RESTAURANTS,
              ...(publicMenuRestId
                ? restaurants.filter((r) => r.id === publicMenuRestId && !DEMO_RESTAURANT_IDS.has(r.id))
                : []),
            ];
      return templatePool;
    }
    if (activeStaffUser) {
      return restaurants.filter(
        (r) =>
          r.id === activeStaffUser.restaurantId ||
          (Boolean(publicMenuRestId) && r.id === publicMenuRestId),
      );
    }
    if (!isSuperAdmin) {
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

  const activeRestaurant = useMemo(() => {
    const base =
      (publicMenuRestId ? restaurants.find((r) => r.id === publicMenuRestId) : undefined) ||
      scopedRestaurants.find((r) => r.id === activeRestaurantId) ||
      scopedRestaurants[0] || { ...EMPTY_RESTAURANT_PLACEHOLDER, ...placeholderOverride };
    const storedDual = readDualColorsMap()[base.id];
    const normalizedLogo = normalizeLogoUrl(base.logoUrl);
    if (
      normalizedLogo !== base.logoUrl ||
      (storedDual &&
        (!base.lightThemeColors ||
          !base.darkThemeColors ||
          !base.menuTypography ||
          !base.menuStudio ||
          !base.gadaanaMenu))
    ) {
      return {
        ...base,
        logoUrl: normalizedLogo,
        lightThemeColors: base.lightThemeColors || storedDual?.lightThemeColors,
        darkThemeColors: base.darkThemeColors || storedDual?.darkThemeColors,
        menuTypography: base.menuTypography || storedDual?.menuTypography,
        menuStudio: base.menuStudio || storedDual?.menuStudio,
        gadaanaMenu: base.gadaanaMenu || storedDual?.gadaanaMenu,
      };
    }
    return base;
  }, [publicMenuRestId, restaurants, scopedRestaurants, activeRestaurantId, placeholderOverride]);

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
  const publishedCategories = useMemo(
    () => publishedCategoriesByRest[activeRestaurant.id] || categories,
    [publishedCategoriesByRest, activeRestaurant.id, categories],
  );
  const publishedMenuItems = useMemo(
    () => publishedMenuItemsByRest[activeRestaurant.id] || menuItems,
    [publishedMenuItemsByRest, activeRestaurant.id, menuItems],
  );
  const hasUnpublishedMenuChanges = Boolean(draftDirtyRestIds[activeRestaurant.id]);

  const activeBranchFilterId =
    activeRestaurant.activeBranchId || activeRestaurant.branches?.[0]?.id || '';
  const mainBranchIdForRest =
    activeRestaurant.branches?.find((b) => b.isMain)?.id || activeRestaurant.branches?.[0]?.id || '';
  const matchesActiveBranch = useCallback(
    (itemBranchId?: string) => {
      if ((activeRestaurant.branches?.length || 0) <= 1) return true;
      if (!activeBranchFilterId) return true;
      if (itemBranchId) return itemBranchId === activeBranchFilterId;
      return !mainBranchIdForRest || activeBranchFilterId === mainBranchIdForRest;
    },
    [activeRestaurant.branches?.length, activeBranchFilterId, mainBranchIdForRest],
  );

  const allBranchOrders = useMemo(
    () => allOrders.filter((o) => o.restaurantId === activeRestaurant.id),
    [allOrders, activeRestaurant.id],
  );
  const orders = useMemo(
    () => allBranchOrders.filter((o) => matchesActiveBranch(o.branchId)),
    [allBranchOrders, matchesActiveBranch],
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
  const allBranchShifts = useMemo(
    () => allShifts.filter((s) => s.restaurantId === activeRestaurant.id),
    [allShifts, activeRestaurant.id],
  );
  const shifts = useMemo(
    () => allBranchShifts.filter((s) => matchesActiveBranch(s.branchId)),
    [allBranchShifts, matchesActiveBranch],
  );
  const allBranchDrawerExpenses = useMemo(
    () => allDrawerExpenses.filter((e) => e.restaurantId === activeRestaurant.id),
    [allDrawerExpenses, activeRestaurant.id],
  );
  const drawerExpenses = useMemo(
    () => allBranchDrawerExpenses.filter((e) => matchesActiveBranch(e.branchId)),
    [allBranchDrawerExpenses, matchesActiveBranch],
  );

  const ensurePublishedSnapshotBeforeDraft = useCallback(
    (restId: string) => {
      setPublishedCategoriesByRest((prev) => {
        if (prev[restId]) return prev;
        return {
          ...prev,
          [restId]: allCategories
            .filter((c) => c.restaurantId === restId)
            .sort((a, b) => a.sortOrder - b.sortOrder),
        };
      });
      setPublishedMenuItemsByRest((prev) => {
        if (prev[restId]) return prev;
        return {
          ...prev,
          [restId]: allMenuItems
            .filter((m) => m.restaurantId === restId)
            .sort((a, b) => a.sortOrder - b.sortOrder),
        };
      });
      setDraftDirtyRestIds((prev) => ({ ...prev, [restId]: true }));
    },
    [allCategories, allMenuItems],
  );

  const publishMenuChanges = useCallback(() => {
    const restId = activeRestaurant.id;
    const currentCats = allCategories
      .filter((c) => c.restaurantId === restId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const currentItems = allMenuItems
      .filter((m) => m.restaurantId === restId)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    setPublishedCategoriesByRest((prev) => ({ ...prev, [restId]: currentCats }));
    setPublishedMenuItemsByRest((prev) => ({ ...prev, [restId]: currentItems }));
    setDraftDirtyRestIds((prev) => ({ ...prev, [restId]: false }));

    if (supabase && isUuid(restId)) {
      for (const c of currentCats) {
        if (isUuid(c.id)) {
          void supabase
            .from('menu_categories')
            .update({
              sort_order: c.sortOrder,
              name: c.nameAr,
              name_en: c.nameEn,
              image_url: c.imageUrl || '',
            })
            .eq('id', c.id)
            .then(({ error }) => {
              if (
                error &&
                (error.code === 'PGRST204' ||
                  error.code === '42703' ||
                  (error.message || '').toLowerCase().includes('column'))
              ) {
                void supabase!
                  .from('menu_categories')
                  .update({ sort_order: c.sortOrder, name: c.nameAr, name_en: c.nameEn })
                  .eq('id', c.id);
              }
            });
        }
      }
      for (const m of currentItems) {
        if (isUuid(m.id)) {
          void supabase
            .from('menu_items')
            .update({ sort_order: m.sortOrder, is_available: m.isAvailable, is_hidden: Boolean(m.isHidden) })
            .eq('id', m.id)
            .then(({ error }) => {
              if (
                error &&
                (error.code === 'PGRST204' ||
                  error.code === '42703' ||
                  (error.message || '').toLowerCase().includes('column'))
              ) {
                void supabase!
                  .from('menu_items')
                  .update({ sort_order: m.sortOrder, is_available: m.isAvailable })
                  .eq('id', m.id);
              }
            });
        }
      }
      broadcastCatalogPulse(restId, 'publish_menu');
    }
  }, [activeRestaurant.id, allCategories, allMenuItems, broadcastCatalogPulse]);

  const discardMenuDraft = useCallback(() => {
    const restId = activeRestaurant.id;
    const pubCats = publishedCategoriesByRest[restId];
    const pubItems = publishedMenuItemsByRest[restId];
    if (pubCats) {
      setAllCategories((prev) => [
        ...prev.filter((c) => c.restaurantId !== restId),
        ...pubCats,
      ]);
    }
    if (pubItems) {
      setAllMenuItems((prev) => [
        ...prev.filter((m) => m.restaurantId !== restId),
        ...pubItems,
      ]);
    }
    setDraftDirtyRestIds((prev) => ({ ...prev, [restId]: false }));
  }, [activeRestaurant.id, publishedCategoriesByRest, publishedMenuItemsByRest]);

  const updateRestaurant = useCallback((id: string, patch: Partial<Restaurant>) => {
    if (id === 'empty_placeholder') {
      setPlaceholderOverride((prev) => ({ ...prev, ...patch }));
      return;
    }
    setRestaurants((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    if (supabase && isUuid(id)) {
      const basePatch: Record<string, any> = {};
      if (patch.nameAr !== undefined) basePatch.name = patch.nameAr;
      if (patch.nameEn !== undefined) basePatch.name_en = patch.nameEn;
      if (patch.taglineAr !== undefined) basePatch.tagline = patch.taglineAr;
      if (patch.taglineEn !== undefined) basePatch.tagline_en = patch.taglineEn;
      if (patch.slug !== undefined) basePatch.slug = patch.slug;
      if (patch.logoUrl !== undefined) basePatch.logo_url = patch.logoUrl;
      if (patch.whatsappNumber !== undefined) basePatch.whatsapp_number = patch.whatsappNumber;
      if (patch.activeTheme !== undefined) basePatch.active_theme = patch.activeTheme;
      if (patch.primaryColor !== undefined) basePatch.primary_color = patch.primaryColor;
      if (patch.colorMode !== undefined) basePatch.color_mode = patch.colorMode;
      if (patch.menuColumns !== undefined) basePatch.menu_columns = patch.menuColumns;
      if (patch.taxRate !== undefined) basePatch.tax_rate = patch.taxRate;
      if (patch.serviceCharge !== undefined) basePatch.service_charge = patch.serviceCharge;
      if (patch.currency !== undefined) basePatch.currency = patch.currency;
      if (patch.isOpen !== undefined) basePatch.is_open = patch.isOpen;
      if (patch.isSuspended !== undefined) basePatch.is_suspended = patch.isSuspended;
      if (patch.branches !== undefined) basePatch.branches = patch.branches;
      if (
        patch.whatsappConfig !== undefined ||
        patch.lightThemeColors !== undefined ||
        patch.darkThemeColors !== undefined ||
        patch.menuTypography !== undefined ||
        patch.menuStudio !== undefined ||
        patch.gadaanaMenu !== undefined ||
        patch.subscribedUnits !== undefined ||
        patch.salatyUiStyle !== undefined
      ) {
        const existingRest = restaurantsRef.current.find((x) => x.id === id);
        const mergedWp = patch.whatsappConfig ?? existingRest?.whatsappConfig;
        const mergedLight = patch.lightThemeColors ?? existingRest?.lightThemeColors;
        const mergedDark = patch.darkThemeColors ?? existingRest?.darkThemeColors;
        const mergedTypo = patch.menuTypography ?? existingRest?.menuTypography;
        const mergedStudio = patch.menuStudio ?? existingRest?.menuStudio;
        const mergedGadaana = patch.gadaanaMenu ?? existingRest?.gadaanaMenu;
        const mergedUnits = patch.subscribedUnits ?? existingRest?.subscribedUnits;
        const mergedSalaty = patch.salatyUiStyle ?? existingRest?.salatyUiStyle;
        writeDualColorsForRest(id, {
          lightThemeColors: mergedLight,
          darkThemeColors: mergedDark,
          menuTypography: mergedTypo,
          menuStudio: mergedStudio,
          gadaanaMenu: mergedGadaana,
          subscribedUnits: mergedUnits,
          salatyUiStyle: mergedSalaty,
        });
        basePatch.whatsapp_config = {
          ...(mergedWp || {
            provider: 'wa_link',
            sharePhone: existingRest?.whatsappNumber || '',
            includeOrderLink: true,
            includeItemDetails: true,
          }),
          __menuStyle: {
            ...(mergedLight ? { lightThemeColors: mergedLight } : {}),
            ...(mergedDark ? { darkThemeColors: mergedDark } : {}),
            ...(mergedTypo ? { menuTypography: mergedTypo } : {}),
            ...(mergedStudio ? { menuStudio: mergedStudio } : {}),
            ...(mergedGadaana ? { gadaanaMenu: mergedGadaana } : {}),
            ...(mergedUnits ? { subscribedUnits: mergedUnits } : {}),
            ...(mergedSalaty ? { salatyUiStyle: mergedSalaty } : {}),
          },
        };
      }

      const extPatch: Record<string, any> = { ...basePatch };
      if (patch.ownerName !== undefined) extPatch.owner_name = patch.ownerName;
      if (patch.ownerPhone !== undefined) extPatch.owner_phone = patch.ownerPhone;
      if (patch.ownerBirthDate !== undefined) extPatch.owner_birth_date = patch.ownerBirthDate;
      if (patch.birthdayNotifyDaysBefore !== undefined) extPatch.birthday_notify_days_before = patch.birthdayNotifyDaysBefore;
      if (patch.dailyHallAssignments !== undefined) extPatch.daily_hall_assignments = patch.dailyHallAssignments;
      if (patch.tableOverdueMinutes !== undefined) extPatch.table_overdue_minutes = patch.tableOverdueMinutes;
      if (patch.subscribedUnits !== undefined) extPatch.subscribed_units = patch.subscribedUnits;

      if (Object.keys(extPatch).length > 0) {
        supabase
          .from('restaurants')
          .update(extPatch)
          .eq('id', id)
          .then(({ error }) => {
            if (
              error &&
              (error.code === 'PGRST204' ||
                error.code === '42703' ||
                (error.message || '').toLowerCase().includes('column')) &&
              Object.keys(basePatch).length > 0
            ) {
              void supabase!.from('restaurants').update(basePatch).eq('id', id);
            } else if (!error) {
              broadcastCatalogPulse(id, 'restaurant_updated');
            }
          });
      }
    }
  }, [broadcastCatalogPulse]);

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
    ): Promise<{
      ok: boolean;
      error?: string;
      facilityPrefix?: FacilityPrefix;
      facilitySerial?: number;
      facilityCode?: string;
    }> => {
      if (isTygosDemoWriteBlocked() || !supabase) return { ok: true };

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
        whatsapp_config: {
          ...created.whatsappConfig,
          __menuStyle: {
            subscribedUnits: created.subscribedUnits || ['soufra'],
            salatyUiStyle: created.salatyUiStyle || 'navy_cream',
          },
        },
      };

      const fullRestRow = {
        ...baseRestRow,
        owner_name: created.ownerName || '',
        owner_phone: created.ownerPhone || created.whatsappNumber || '',
        facility_type: created.facilityType,
        branches: created.branches,
        owner_birth_date: created.ownerBirthDate || '',
        birthday_notify_days_before: created.birthdayNotifyDaysBefore ?? 2,
        daily_hall_assignments: created.dailyHallAssignments || [],
      };

      const isFacilityCodeUniqueErr = (err: { code?: string; message?: string; details?: string } | null) => {
        if (!err) return false;
        const msg = `${err.message || ''} ${err.details || ''}`.toLowerCase();
        return (
          (err.code === '23505' || msg.includes('duplicate') || msg.includes('unique')) &&
          (msg.includes('facility_code') || msg.includes('facility_serial'))
        );
      };

      let insertRes = await withTimeout(
        supabase
          .from('restaurants')
          .insert(fullRestRow)
          .select('facility_prefix, facility_serial, facility_code')
          .single(),
        12000,
        lang === 'en'
          ? 'Connection timed out while saving restaurant. Please try again.'
          : 'انتهت مهلة الاتصال أثناء حفظ المنشأة. يرجى المحاولة مرة أخرى.',
      );

      // Retry once if the DB trigger hit a concurrent unique conflict on facility_code / facility_serial
      if (isFacilityCodeUniqueErr(insertRes.error)) {
        insertRes = await withTimeout(
          supabase
            .from('restaurants')
            .insert(fullRestRow)
            .select('facility_prefix, facility_serial, facility_code')
            .single(),
          12000,
          lang === 'en'
            ? 'Connection timed out while retrying restaurant save. Please try again.'
            : 'انتهت مهلة الاتصال أثناء إعادة محاولة حفظ المنشأة. يرجى المحاولة مرة أخرى.',
        );
      }

      let restErr = insertRes.error;
      let insertedRow = insertRes.data as
        | { facility_prefix?: string | null; facility_serial?: number | null; facility_code?: string | null }
        | null;

      // Fallback if user has not yet run the latest SQL migration adding facility_* / branches columns
      if (
        restErr &&
        (restErr.code === 'PGRST204' ||
          restErr.code === '42703' ||
          (restErr.message || '').toLowerCase().includes('column'))
      ) {
        const retry = await withTimeout(
          supabase
            .from('restaurants')
            .insert(baseRestRow)
            .select('id')
            .single(),
          12000,
          lang === 'en'
            ? 'Connection timed out while saving restaurant.'
            : 'انتهت مهلة الاتصال أثناء حفظ المنشأة.',
        );
        restErr = retry.error;
        insertedRow = null;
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
        if (isFacilityCodeUniqueErr(restErr)) {
          return {
            ok: false,
            error:
              lang === 'en'
                ? `Could not assign a unique facility code due to a sequence conflict (${msg}). Please try again.`
                : `تعذّر توليد كود منشأة فريد بسبب تعارض في التسلسل (${msg}). يرجى المحاولة مرة أخرى.`,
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

      const assignedPrefix: FacilityPrefix | undefined =
        insertedRow?.facility_prefix === 'CO' ||
        insertedRow?.facility_prefix === 'RC' ||
        insertedRow?.facility_prefix === 'RE'
          ? insertedRow.facility_prefix
          : undefined;
      const assignedSerial: number | undefined =
        insertedRow?.facility_serial != null ? Number(insertedRow.facility_serial) : undefined;
      const assignedCode: string | undefined = insertedRow?.facility_code
        ? String(insertedRow.facility_code)
        : undefined;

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
          .insert(baseStaffRow)
          .then(async (staffRes) => {
            if (staffRes.error) {
              console.warn('[TYGOS Staff] Failed to create owner staff record:', staffRes.error.message);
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

      return {
        ok: true,
        facilityPrefix: assignedPrefix,
        facilitySerial: assignedSerial,
        facilityCode: assignedCode,
      };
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
      const builtinMeta = MENU_THEMES.find((t) => t.id === input.activeTheme);
      const customMeta = customThemesRef.current.find((t) => t.id === input.activeTheme);
      const themeRecommendedColor =
        builtinMeta?.recommendedColor || customMeta?.layoutConfig.accentHex || '#D4AF37';
      const themeIsDark =
        builtinMeta ? builtinMeta.isDark : customMeta ? customMeta.layoutConfig.isDark : undefined;
      const mainBranchId = generateUuid();
      const resolvedOwnerName =
        input.ownerName?.trim() || input.ownerEmail.split('@')[0] || 'Owner';
      const resolvedOwnerPhone = (input.ownerPhone || input.whatsappNumber || '').trim();
      const resolvedFacilityPhone = (input.whatsappNumber || resolvedOwnerPhone).trim();

      const mainBranch: RestaurantBranch = {
        id: mainBranchId,
        restaurantId: restId,
        nameAr: input.mainBranchNameAr?.trim() || 'الفرع الرئيسي',
        nameEn: input.mainBranchNameEn?.trim() || 'Main Branch',
        phone: resolvedFacilityPhone,
        address: input.mainBranchAddress?.trim() || '',
        menuSlug: cleanSlug,
        isMain: true,
        isActive: true,
        shifts: input.initialShifts?.length ? input.initialShifts : createDefaultWorkShifts(3),
      };

      const created: Restaurant = {
        id: restId,
        ownerId: ownerUid,
        ownerName: resolvedOwnerName,
        ownerPhone: resolvedOwnerPhone,
        ownerEmail: input.ownerEmail,
        ownerBirthDate: input.ownerBirthDate || undefined,
        birthdayNotifyDaysBefore: 2,
        dailyHallAssignments: [],
        slug: cleanSlug,
        facilityType,
        facilityPrefix,
        facilitySerial: 0,
        facilityCode: '',
        branches: [mainBranch],
        activeBranchId: mainBranchId,
        nameAr: input.nameAr,
        nameEn: input.nameEn,
        taglineAr: 'تجربة طعام رقمية متكاملة',
        taglineEn: 'Signature Digital Dining Experience',
        whatsappNumber: resolvedFacilityPhone,
        logoUrl: BRAND_LOGO_URL,
        activeTheme: input.activeTheme,
        primaryColor: themeRecommendedColor,
        colorMode: themeIsDark === undefined ? 'auto' : themeIsDark ? 'dark' : 'light',
        menuColumns: 2,
        taxRate: 14,
        serviceCharge: 12,
        currency: 'EGP',
        isOpen: true,
        isSuspended: false,
        subscribedUnits:
          input.subscribedUnits && input.subscribedUnits.length > 0
            ? input.subscribedUnits
            : ['soufra'],
        salatyUiStyle: input.salatyUiStyle || 'navy_cream',
        whatsappConfig: {
          provider: 'wa_link',
          sharePhone: resolvedFacilityPhone,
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
          showPrices: false,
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
        name: input.ownerName?.trim() || input.ownerEmail.split('@')[0] || 'Owner',
        username: input.ownerEmail.split('@')[0] || 'owner',
        email: input.ownerEmail,
        phone: (input.ownerPhone || input.whatsappNumber || '').trim(),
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
        ).then((dbRes) => {
          if (dbRes.ok && (dbRes.facilityCode || dbRes.facilitySerial != null || dbRes.facilityPrefix)) {
            setRestaurants((prev) =>
              prev.map((r) =>
                r.id === bundle.created.id
                  ? {
                      ...r,
                      ...(dbRes.facilityPrefix ? { facilityPrefix: dbRes.facilityPrefix } : {}),
                      ...(dbRes.facilitySerial != null ? { facilitySerial: dbRes.facilitySerial } : {}),
                      ...(dbRes.facilityCode ? { facilityCode: dbRes.facilityCode } : {}),
                    }
                  : r,
              ),
            );
          }
        });
      }
      return bundle.created;
    },
    [applyBootstrapToState, authUserId, buildRestaurantBootstrap, persistRestaurantBootstrap],
  );

  const seedTurnkeyVenueAssets = useCallback<AppContextValue['seedTurnkeyVenueAssets']>(
    (input) => {
      const restId = input.restaurantId;
      const nowSuffix = Date.now().toString().slice(-5);

      const createdStations: PrepStation[] = input.stations.map((st, idx) => ({
        id: `st_tk_${nowSuffix}_${idx}`,
        restaurantId: restId,
        stationKey: st.stationKey,
        nameAr: st.nameAr,
        nameEn: st.nameEn,
        color: st.color,
        screenType: st.screenType,
        isActive: true,
        showPrices: st.screenType === 'cashier',
        thermalPrintMode: 'auto',
        paperWidth: 80,
        overdueAlertMinutes: st.stationKey === 'shisha' ? 12 : 15,
        sortOrder: idx + 1,
      }));

      const createdHalls: Hall[] = [];
      const createdTables: RestaurantTable[] = [];
      input.halls.forEach((h, hIdx) => {
        if (h.tableCount <= 0) return;
        const hallId = `hall_tk_${nowSuffix}_${hIdx}`;
        createdHalls.push({
          id: hallId,
          restaurantId: restId,
          nameAr: h.nameAr,
          nameEn: h.nameEn,
          hallType: h.hallType,
          sortOrder: hIdx + 1,
        });
        for (let i = 1; i <= h.tableCount; i += 1) {
          createdTables.push({
            id: `tbl_tk_${nowSuffix}_${hIdx}_${i}`,
            restaurantId: restId,
            hallId,
            hallNameAr: h.nameAr,
            hallNameEn: h.nameEn,
            tableNumber: `${h.prefix}${i}`,
            seats: h.seatsPerTable || 4,
            status: 'empty',
            qrStyle: {
              dotStyle: 'rounded',
              cornerStyle: 'extra-rounded',
              fgColor: '#0F2354',
              bgColor: '#FCF8F0',
              includeLogo: true,
            },
          });
        }
      });

      const defaultPrepStation =
        createdStations.find((s) => s.screenType === 'prep')?.stationKey || 'kitchen';

      const catKeyToId = new Map<string, string>();
      const createdCategories: Category[] = input.categories.map((c, idx) => {
        const id = `cat_tk_${nowSuffix}_${idx}`;
        catKeyToId.set(c.key, id);
        return {
          id,
          restaurantId: restId,
          nameAr: c.nameAr,
          nameEn: c.nameEn,
          stationKey: defaultPrepStation,
          sortOrder: idx + 1,
        };
      });

      const createdMenuItems: MenuItem[] = input.menuItems.map((m, idx) => {
        const catId = catKeyToId.get(m.categoryKey) || createdCategories[0]?.id || `cat_tk_${nowSuffix}_0`;
        const validStation =
          createdStations.find((s) => s.stationKey === m.stationKey)?.stationKey ||
          defaultPrepStation;
        return {
          id: `item_tk_${nowSuffix}_${idx}`,
          restaurantId: restId,
          categoryId: catId,
          nameAr: m.nameAr,
          nameEn: m.nameEn,
          descriptionAr: m.descriptionAr || '',
          descriptionEn: m.descriptionEn || '',
          basePrice: Number(m.basePrice) || 0,
          imageUrl: '',
          stationKey: validStation,
          sizes: (m.sizes || []).map((sz, sIdx) => ({
            id: `sz_tk_${nowSuffix}_${idx}_${sIdx}`,
            nameAr: sz.nameAr,
            nameEn: sz.nameEn,
            price: Number(sz.price) || Number(m.basePrice) || 0,
          })),
          addons: [],
          isAvailable: true,
          isHidden: false,
          isFeatured: idx < 4,
          isSpicy: false,
          badge: idx < 2 ? 'chef_choice' : 'none',
          sortOrder: idx + 1,
          ordersCount: 0,
        };
      });

      setAllStations((prev) => [
        ...prev.filter((s) => s.restaurantId !== restId),
        ...createdStations,
      ]);
      if (createdHalls.length > 0) {
        setAllHalls((prev) => [
          ...prev.filter((h) => h.restaurantId !== restId),
          ...createdHalls,
        ]);
      }
      if (createdTables.length > 0) {
        setAllTables((prev) => [
          ...prev.filter((t) => t.restaurantId !== restId),
          ...createdTables,
        ]);
      }
      if (createdCategories.length > 0) {
        setAllCategories((prev) => [
          ...prev.filter((c) => c.restaurantId !== restId),
          ...createdCategories,
        ]);
      }
      if (createdMenuItems.length > 0) {
        setAllMenuItems((prev) => [
          ...prev.filter((m) => m.restaurantId !== restId),
          ...createdMenuItems,
        ]);
      }

      return {
        createdItems: createdMenuItems.map((m) => ({
          id: m.id,
          nameAr: m.nameAr,
          nameEn: m.nameEn,
          basePrice: m.basePrice,
        })),
      };
    },
    [],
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
            ownerName: input.ownerName?.trim(),
            ownerPhone: input.ownerPhone?.trim(),
            ownerEmail: resolvedEmail,
            ownerBirthDate: input.ownerBirthDate,
            whatsappNumber: (input.whatsappNumber || input.ownerPhone || '').trim(),
            activeTheme: input.activeTheme,
            facilityType: input.facilityType || 'restaurant',
            mainBranchNameAr: input.mainBranchNameAr,
            mainBranchNameEn: input.mainBranchNameEn,
            mainBranchAddress: input.mainBranchAddress,
            initialShifts: input.initialShifts,
            subscribedUnits: input.subscribedUnits,
            salatyUiStyle: input.salatyUiStyle,
            initialDishNameAr: 'طبق افتتاحي مميز',
            initialDishNameEn: 'House Signature Dish',
            initialDishPrice: 220,
          },
          finalUid,
        );

        let finalCreated: Restaurant = bundle.created;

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
          finalCreated = {
            ...bundle.created,
            ...(dbRes.facilityPrefix ? { facilityPrefix: dbRes.facilityPrefix } : {}),
            ...(dbRes.facilitySerial != null ? { facilitySerial: dbRes.facilitySerial } : {}),
            ...(dbRes.facilityCode ? { facilityCode: dbRes.facilityCode } : {}),
          };
          if (input.ownerName?.trim() || input.ownerPhone?.trim()) {
            void supabase
              .from('profiles')
              .update({
                ...(input.ownerName?.trim() ? { display_name: input.ownerName.trim() } : {}),
                ...(input.ownerPhone?.trim() ? { phone: input.ownerPhone.trim() } : {}),
              })
              .eq('id', resolvedUid);
          }
        }

        const finalBundle = { ...bundle, created: finalCreated };
        applyBootstrapToState(finalBundle);
        setActiveStaffUserId(null);
        setAuthUserId(resolvedUid || null);
        setAuthEmail(resolvedEmail);
        setIsAuthenticated(true);
        setAuthError('');
        setDbPermissionError('');
        setRoleMode(isSuperAdminEmail(resolvedEmail) ? 'superadmin' : 'owner');
        setActiveRestaurantId(finalCreated.id);

        try {
          localStorage.removeItem('soufra_pending_restaurant_draft');
          localStorage.removeItem('soufra_oauth_intent');
        } catch {
          // ignore storage errors
        }

        return { ok: true, restaurant: finalCreated };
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
                logoUrl: normalizeLogoUrl(row.logo_url),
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
      const matchedTargetRest =
        restaurants.find(
          (r) =>
            r.slug.toLowerCase() === needle ||
            (r.facilityCode || '').toLowerCase() === needle,
        ) || null;
      const targetRest = matchedTargetRest || activeRestaurant;

      let matchedMember: StaffMember | null = null;
      let resolvedRestId = targetRest.id;

      if (!supabase || !needle) {
        return {
          ok: false,
          error:
            lang === 'en'
              ? 'Server connection is required to sign in to the staff portal. Please sign in again.'
              : 'يتطلب دخول بوابة الموظفين اتصالاً مباشراً بالسيرفر. يرجى إعادة تسجيل الدخول.',
        };
      }

      // Always authenticate on the server and require a valid portal_token.
      try {
        const { data, error } = await supabase.rpc('verify_staff_portal_credentials', {
          p_portal: restaurantPortalOrSlug.trim(),
          p_username: username.trim(),
          p_password: password,
        });
        const row = Array.isArray(data) ? data[0] : data;
        if (!error && row?.staff_id) {
          const token = typeof row.portal_token === 'string' && row.portal_token ? row.portal_token : null;
          if (!token) {
            staffPortalTokenRef.current = null;
            setStaffPortalToken(null);
            return {
              ok: false,
              error:
                lang === 'en'
                  ? 'No session token was returned from the server. Please sign in again.'
                  : 'لم يتم استلام رمز الجلسة (portal_token) من السيرفر. يرجى إعادة تسجيل الدخول.',
            };
          }
          staffPortalTokenRef.current = token;
          setStaffPortalToken(token);
          resolvedRestId = row.restaurant_id;

          // Bind Supabase Anonymous Auth UID so auth.uid()-based RLS policies work for staff portal sessions.
          if (!authUserIdRef.current && supabase) {
            try {
              const anonRes = await supabase.auth.signInAnonymously();
              if (!anonRes.error && anonRes.data?.user?.id) {
                await supabase.rpc('bind_staff_portal_auth_user', {
                  p_rest_id: row.restaurant_id,
                  p_staff_id: row.staff_id,
                  p_portal_token: token,
                });
              } else if (anonRes.error) {
                console.warn(
                  '[TYGOS Auth] Anonymous Sign-In unavailable for staff portal RLS binding:',
                  anonRes.error.message,
                );
              }
            } catch (bindErr) {
              console.warn('[TYGOS Auth] Staff portal anonymous binding skipped:', bindErr);
            }
          }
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
        // Server verification failed — never fall back to local credentials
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

      // Hydrate restaurant + operational data on fresh browsers if not already loaded in local state
      let hydratedSlug = targetRest.slug;
      if (supabase && isUuid(resolvedRestId) && !restaurants.some((r) => r.id === resolvedRestId)) {
        try {
          const [restQ, brQ, stQ, hallQ, tblQ, catQ, itemQ, stfQ, offQ, promoQ, custQ, shiftQ, expQ, ordQ, oiQ, scQ] = await Promise.all([
            supabase.from('restaurants').select('*').eq('id', resolvedRestId).maybeSingle(),
            supabase.from('restaurant_branches').select('*').eq('restaurant_id', resolvedRestId),
            supabase.from('prep_stations').select('*').eq('restaurant_id', resolvedRestId),
            supabase.from('halls').select('*').eq('restaurant_id', resolvedRestId),
            supabase.from('restaurant_tables').select('*').eq('restaurant_id', resolvedRestId),
            supabase.from('menu_categories').select('*').eq('restaurant_id', resolvedRestId),
            supabase.from('menu_items').select('*').eq('restaurant_id', resolvedRestId),
            supabase.from('staff_members').select('*').eq('restaurant_id', resolvedRestId),
            supabase.from('menu_offers').select('*').eq('restaurant_id', resolvedRestId),
            supabase.from('restaurant_promo_codes').select('*').eq('restaurant_id', resolvedRestId),
            supabase.from('customers').select('*').eq('restaurant_id', resolvedRestId),
            supabase.from('shifts').select('*').eq('restaurant_id', resolvedRestId).order('started_at', { ascending: false }),
            supabase.from('drawer_expenses').select('*').eq('restaurant_id', resolvedRestId).order('created_at', { ascending: false }),
            supabase.from('orders').select('*').eq('restaurant_id', resolvedRestId).order('created_at', { ascending: false }).limit(200),
            supabase.from('order_items').select('*').eq('restaurant_id', resolvedRestId),
            supabase.from('service_calls').select('*').eq('restaurant_id', resolvedRestId).order('created_at', { ascending: false }),
          ]);

          const r = restQ.data;
          if (r) {
            hydratedSlug = r.slug;
            const fType: FacilityType =
              r.facility_type === 'cafe' || r.facility_type === 'restaurant_cafe' ? r.facility_type : 'restaurant';
            const fPrefix: FacilityPrefix =
              r.facility_prefix === 'CO' || r.facility_prefix === 'RC' || r.facility_prefix === 'RE'
                ? r.facility_prefix
                : getFacilityPrefix(fType);
            const rawJsonBranches: RestaurantBranch[] = Array.isArray(r.branches)
              ? r.branches.map((b: Record<string, any>, idx: number) => ({
                  id: b.id,
                  restaurantId: r.id,
                  nameAr: b.nameAr || 'الفرع الرئيسي',
                  nameEn: b.nameEn || b.nameAr || 'Main Branch',
                  phone: b.phone || r.whatsapp_number || '',
                  address: b.address || '',
                  menuSlug: normalizeMenuSlug(b.menuSlug || b.menu_slug || '') || (b.isMain || idx === 0 ? r.slug : `${r.slug}-${idx + 1}`),
                  isMain: Boolean(b.isMain),
                  isActive: b.isActive ?? true,
                  shifts: Array.isArray(b.shifts) && b.shifts.length > 0 ? b.shifts : createDefaultWorkShifts(3),
                }))
              : [];
            const tblBranches: RestaurantBranch[] = (brQ.data || []).map((b: Record<string, any>, idx: number) => {
              const jb = rawJsonBranches.find((item) => item.id === b.id || (item.isMain && b.is_main));
              return {
                id: b.id,
                restaurantId: r.id,
                nameAr: b.name_ar,
                nameEn: b.name_en || b.name_ar,
                phone: b.phone || '',
                address: b.address || '',
                menuSlug: normalizeMenuSlug(b.menu_slug || jb?.menuSlug || '') || (b.is_main || idx === 0 ? r.slug : `${r.slug}-${idx + 1}`),
                isMain: Boolean(b.is_main),
                isActive: b.is_active ?? true,
                shifts: jb?.shifts || createDefaultWorkShifts(3),
              };
            });
            const finalBranches = tblBranches.length > 0 ? tblBranches : rawJsonBranches;
            const hydratedRest: Restaurant = {
              id: r.id,
              ownerId: r.owner_id,
              ownerEmail: r.owner_email || '',
              ownerBirthDate: r.owner_birth_date || undefined,
              birthdayNotifyDaysBefore: Number(r.birthday_notify_days_before ?? 2),
              dailyHallAssignments: Array.isArray(r.daily_hall_assignments) ? r.daily_hall_assignments : [],
              slug: r.slug,
              facilityType: fType,
              facilityPrefix: fPrefix,
              facilitySerial: r.facility_serial != null ? Number(r.facility_serial) : 0,
              facilityCode: r.facility_code ? String(r.facility_code) : '',
              branches: finalBranches,
              activeBranchId: targetBranchId || finalBranches[0]?.id,
              nameAr: r.name,
              nameEn: r.name_en || r.name,
              taglineAr: r.tagline || 'تجربة طعام رقمية متكاملة',
              taglineEn: r.tagline_en || 'Signature Digital Dining Experience',
              whatsappNumber: r.whatsapp_number || '',
              logoUrl: normalizeLogoUrl(r.logo_url),
              activeTheme: (r.active_theme as BuiltinThemeId) || 'theme-5',
              primaryColor: r.primary_color || '#D4AF37',
              colorMode: (r.color_mode as MenuColorMode) || 'auto',
              menuColumns: ([1, 2, 3].includes(Number(r.menu_columns)) ? Number(r.menu_columns) : 2) as 1 | 2 | 3,
              taxRate: Number(r.tax_rate ?? 14),
              serviceCharge: Number(r.service_charge ?? 12),
              currency: r.currency || 'EGP',
              isOpen: r.is_open ?? true,
              isSuspended: r.is_suspended ?? false,
              lightThemeColors: extractMenuStyleFromWp(r.whatsapp_config).lightThemeColors || readDualColorsMap()[r.id]?.lightThemeColors,
              darkThemeColors: extractMenuStyleFromWp(r.whatsapp_config).darkThemeColors || readDualColorsMap()[r.id]?.darkThemeColors,
              menuTypography: extractMenuStyleFromWp(r.whatsapp_config).menuTypography || readDualColorsMap()[r.id]?.menuTypography,
              menuStudio: extractMenuStyleFromWp(r.whatsapp_config).menuStudio || readDualColorsMap()[r.id]?.menuStudio,
              gadaanaMenu: extractMenuStyleFromWp(r.whatsapp_config).gadaanaMenu || readDualColorsMap()[r.id]?.gadaanaMenu,
              subscribedUnits:
                Array.isArray(r.subscribed_units) && r.subscribed_units.length > 0
                  ? (r.subscribed_units as TygosUnitId[])
                  : extractMenuStyleFromWp(r.whatsapp_config).subscribedUnits || ['soufra', 'salaty', 'taklefy', 'hesabaty', 'fareeqy', 'amelai', 'kayan', 'alqayed'],
              salatyUiStyle: extractMenuStyleFromWp(r.whatsapp_config).salatyUiStyle || 'navy_cream',
              whatsappConfig: {
                provider: 'wa_link',
                sharePhone: r.whatsapp_config?.sharePhone || r.whatsapp_number || '',
                includeOrderLink: r.whatsapp_config?.includeOrderLink ?? true,
                includeItemDetails: r.whatsapp_config?.includeItemDetails ?? true,
              },
            };
            setRestaurants((prev) =>
              prev.some((x) => x.id === hydratedRest.id) ? prev : [hydratedRest, ...prev],
            );
          }

          const stMap = new Map<string, string>();
          if (stQ.data?.length) {
            const mappedSt: PrepStation[] = stQ.data.map((s: Record<string, any>) => {
              stMap.set(s.id, s.station_key);
              return {
                id: s.id,
                restaurantId: s.restaurant_id,
                stationKey: s.station_key,
                nameAr: s.name,
                nameEn: s.name_en || s.name,
                color: s.color || '#0F766E',
                screenType:
                  s.screen_type === 'captain' || s.screen_type === 'cashier' ? s.screen_type : 'prep',
                isActive: s.is_active ?? true,
                showPrices: s.screen_type === 'cashier' ? Boolean(s.show_prices) : false,
                thermalPrintMode: s.thermal_print_mode || 'auto',
                paperWidth: s.printer_profile?.paperWidth === 58 ? 58 : 80,
                overdueAlertMinutes: Number(s.overdue_alert_minutes ?? 15),
                sortOrder: Number(s.sort_order ?? 0),
              };
            });
            setAllStations((prev) => [...prev.filter((s) => s.restaurantId !== resolvedRestId), ...mappedSt]);
          }
          const hMap = new Map<string, { nameAr: string; nameEn: string }>();
          if (hallQ.data?.length) {
            const mappedH: Hall[] = hallQ.data.map((h: Record<string, any>) => {
              hMap.set(h.id, { nameAr: h.name, nameEn: h.name_en || h.name });
              return {
                id: h.id,
                restaurantId: h.restaurant_id,
                nameAr: h.name,
                nameEn: h.name_en || h.name,
                hallType: h.hall_type || 'indoor',
                sortOrder: Number(h.sort_order ?? 0),
              };
            });
            setAllHalls((prev) => [...prev.filter((h) => h.restaurantId !== resolvedRestId), ...mappedH]);
          }
          if (tblQ.data?.length) {
            const mappedT: RestaurantTable[] = tblQ.data.map((t: Record<string, any>) => {
              const hInfo = hMap.get(t.hall_id || '');
              return {
                id: t.id,
                restaurantId: t.restaurant_id,
                hallId: t.hall_id || '',
                hallNameAr: hInfo?.nameAr || 'الصالة الرئيسية',
                hallNameEn: hInfo?.nameEn || 'Main Dining',
                tableNumber: t.table_number,
                seats: Number(t.seats ?? 4),
                status: t.status || 'empty',
                qrStyle: t.qr_style_config || { dotStyle: 'rounded', cornerStyle: 'extra-rounded', fgColor: '#0F172A', bgColor: '#FFFFFF', includeLogo: true },
              };
            });
            setAllTables((prev) => [...prev.filter((t) => t.restaurantId !== resolvedRestId), ...mappedT]);
          }
          if (catQ.data?.length) {
            const mappedC: Category[] = catQ.data.map((c: Record<string, any>) => ({
              id: c.id,
              restaurantId: c.restaurant_id,
              nameAr: c.name,
              nameEn: c.name_en || c.name,
              imageUrl: c.image_url || undefined,
              stationKey: stMap.get(c.station_id || '') || 'kitchen',
              sortOrder: Number(c.sort_order ?? 0),
            }));
            setAllCategories((prev) => [...prev.filter((c) => c.restaurantId !== resolvedRestId), ...mappedC]);
          }
          if (itemQ.data?.length) {
            const mappedM: MenuItem[] = itemQ.data.map((m: Record<string, any>) =>
              mapDbMenuItem(m, stMap.get(m.station_id || '') || 'kitchen'),
            );
            setAllMenuItems((prev) => [...prev.filter((m) => m.restaurantId !== resolvedRestId), ...mappedM]);
          }
          if (stfQ.data?.length) {
            const mappedS: StaffMember[] = stfQ.data.map((s: Record<string, any>) => ({
              id: s.id,
              restaurantId: s.restaurant_id,
              name: s.name,
              username: s.username || s.email?.split('@')[0] || 'staff',
              email: s.email || '',
              phone: s.phone || '',
              birthDate: s.birth_date || undefined,
              role: (s.role === 'custom' ? 'station_staff' : s.role || 'station_staff') as StaffRole,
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
              suspendedType: (s.suspended_type || '') as StaffMember['suspendedType'],
              suspendedReason: s.suspended_reason || undefined,
              lastLoginAt: s.last_login_at || new Date().toISOString(),
            }));
            setAllStaff((prev) => [...prev.filter((s) => s.restaurantId !== resolvedRestId), ...mappedS]);
          }
          if (offQ.data?.length) {
            setAllMenuOffers((prev) => [
              ...prev.filter((o) => o.restaurantId !== resolvedRestId),
              ...offQ.data!.map((o: Record<string, any>) => mapDbMenuOffer(o)),
            ]);
          }
          if (promoQ.data?.length) {
            setAllRestaurantPromos((prev) => [
              ...prev.filter((p) => p.restaurantId !== resolvedRestId),
              ...promoQ.data!.map((p: Record<string, any>) => ({
                id: p.id,
                restaurantId: p.restaurant_id,
                code: p.code,
                promoType: p.promo_type || 'percent',
                value: Number(p.value || 0),
                minOrder: Number(p.min_order || 0),
                isActive: p.is_active ?? true,
                createdAt: p.created_at || new Date().toISOString(),
              })),
            ]);
          }
          if (custQ.data?.length) {
            setAllCustomers((prev) => [
              ...prev.filter((c) => c.restaurantId !== resolvedRestId),
              ...custQ.data!.map((c: Record<string, any>) => ({
                id: c.id,
                restaurantId: c.restaurant_id,
                fullName: c.full_name,
                phone: c.phone,
                preferredOrderType: c.preferred_order_type || 'dine_in',
                branchId: c.branch_id || undefined,
                branchName: c.branch_name || undefined,
                address: c.address || '',
                birthDate: c.birth_date || undefined,
                totalOrders: Number(c.total_orders || 0),
                dineInCount: Number(c.dine_in_count || 0),
                pickupCount: Number(c.pickup_count || 0),
                deliveryCount: Number(c.delivery_count || 0),
                firstOrderDiscountUsed: Boolean(c.first_order_discount_used),
                favoriteItemIds: Array.isArray(c.favorite_item_ids) ? c.favorite_item_ids : [],
                lastOrderItems: Array.isArray(c.last_order_items) ? c.last_order_items : [],
                lastVisitAt: c.last_visit_at || c.created_at || new Date().toISOString(),
                createdAt: c.created_at || new Date().toISOString(),
              })),
            ]);
          }
          if (shiftQ.data?.length) {
            setAllShifts((prev) => [
              ...prev.filter((sh) => sh.restaurantId !== resolvedRestId),
              ...shiftQ.data!.map((sh: Record<string, any>) => ({
                id: sh.id,
                restaurantId: sh.restaurant_id,
                branchId: sh.branch_id || undefined,
                branchName: sh.branch_name || undefined,
                cashierName: sh.cashier_name,
                slotName: sh.slot_name || 'الوردية الحالية',
                openingFloat: Number(sh.opening_float || 0),
                cashSales: Number(sh.cash_sales || 0),
                visaSales: Number(sh.visa_sales || 0),
                expensesTotal: Number(sh.expenses_total || 0),
                expectedCash: Number(sh.expected_cash || 0),
                actualCash: sh.actual_cash !== null && sh.actual_cash !== undefined ? Number(sh.actual_cash) : undefined,
                variance: sh.variance !== null && sh.variance !== undefined ? Number(sh.variance) : undefined,
                status: (sh.status === 'closed' ? 'closed' : 'open') as 'open' | 'closed',
                startedAt: sh.started_at || sh.created_at,
                endedAt: sh.ended_at || undefined,
              })),
            ]);
          }
          if (expQ.data?.length) {
            setAllDrawerExpenses((prev) => [
              ...prev.filter((ex) => ex.restaurantId !== resolvedRestId),
              ...expQ.data!.map((ex: Record<string, any>) => ({
                id: ex.id,
                restaurantId: ex.restaurant_id,
                branchId: ex.branch_id || undefined,
                shiftId: ex.shift_id,
                cashierName: ex.cashier_name,
                amount: Number(ex.amount || 0),
                description: ex.description,
                note: ex.note || '',
                createdAt: ex.created_at,
              })),
            ]);
          }
          if (ordQ.data?.length) {
            const oiMap = new Map<string, OrderItem[]>();
            for (const oi of oiQ.data || []) {
              const list = oiMap.get(oi.order_id) || [];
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
                guestName: oi.guest_name || undefined,
                stationKey: oi.station_key || 'kitchen',
                stationNameAr: oi.station_name || 'المطبخ',
                stationNameEn: oi.station_name || 'Kitchen',
                prepState: oi.prep_state || 'pending',
                updatedByName: oi.updated_by_name || undefined,
              });
              oiMap.set(oi.order_id, list);
            }
            setAllOrders((prev) => [
              ...prev.filter((o) => o.restaurantId !== resolvedRestId),
              ...ordQ.data!.map((o: Record<string, any>) => ({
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
                items: oiMap.get(o.id) || [],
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
              })),
            ]);
          }
          if (scQ.data?.length) {
            setAllServiceCalls((prev) => [
              ...prev.filter((sc) => sc.restaurantId !== resolvedRestId),
              ...scQ.data!.map((sc: Record<string, any>) => ({
                id: sc.id,
                restaurantId: sc.restaurant_id,
                hallName: sc.hall_name || '',
                tableNumber: sc.table_number,
                guestName: sc.guest_name || 'Guest',
                callType: sc.call_type || 'call_waiter',
                status: sc.status || 'pending',
                createdAt: sc.created_at,
              })),
            ]);
          }
        } catch {
          // Keep core staff session even if secondary tables fail
        }
      }

      if (supabase && isUuid(resolvedRestId)) {
        void hydrateStaffWorkspaceRpc(resolvedRestId, matchedMember.id);
      }

      try {
        sessionStorage.setItem(
          'soufra_staff_session',
          JSON.stringify({
            staffId: matchedMember.id,
            restaurantId: resolvedRestId,
            branchId: targetBranchId,
            slug: hydratedSlug,
            memberSnapshot: matchedMember,
          }),
        );
      } catch {
        // ignore storage errors
      }
      activeRestaurantIdRef.current = resolvedRestId;
      activeStaffUserIdRef.current = matchedMember.id;
      setPublicMenuRestId(null);
      setActiveRestaurantId(resolvedRestId);
      setActiveStaffUserId(matchedMember.id);
      setAuthEmail(matchedMember.email || `${matchedMember.username}@${hydratedSlug}`);
      setIsAuthenticated(true);
      setRoleMode(
        ['general_manager', 'manager', 'branch_manager', 'hall_manager'].includes(matchedMember.role)
          ? 'manager'
          : matchedMember.role === 'accountant'
            ? 'accountant'
            : matchedMember.role === 'cashier'
              ? 'cashier'
              : matchedMember.role === 'captain'
                ? 'captain'
                : matchedMember.role === 'host'
                  ? 'host'
                  : 'station_staff',
      );
      return {
        ok: true,
        staff: matchedMember,
        mustChangePassword: Boolean(matchedMember.mustChangePassword),
      };
    },
    [activeRestaurant, hydrateStaffWorkspaceRpc, lang, restaurants],
  );

  const changeStaffPassword = useCallback(
    (staffId: string, newPassword: string, oldPassword?: string) => {
      const existing = allStaff.find((s) => s.id === staffId);
      const prevPwd = oldPassword || existing?.tempPassword || '';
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

  const refreshPublicCatalogRef = useRef<((restId: string) => Promise<boolean>) | null>(null);

  const resolveMenuBySlug = useCallback(
    async (rawSlug: string): Promise<{ restaurantId: string; branchId?: string } | null> => {
      const clean = normalizeMenuSlug(rawSlug) || rawSlug.trim().toLowerCase();
      if (!clean) return null;

      // 1. Check currently loaded restaurants & branches via ref so callback identity stays stable
      const loadedList = restaurantsRef.current;
      for (const r of loadedList) {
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
          if (isUuid(r.id)) {
            void refreshPublicCatalogRef.current?.(r.id);
          }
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
          if (isUuid(r.id)) {
            void refreshPublicCatalogRef.current?.(r.id);
          }
          return { restaurantId: r.id, branchId: mainBr?.id };
        }
      }

      // 2. Query Supabase directly for uncached / fresh visitors with strict timeouts
      if (!supabase) return null;
      try {
        let restId: string | null = null;
        let resolvedBranchId: string | undefined;

        const { data: rpcData, error: rpcErr } = await withTimeout(
          supabase.rpc('lookup_public_menu_by_slug', { p_slug: clean }),
          8000,
          'Menu lookup timed out',
        );
        const rpcRow = Array.isArray(rpcData) ? rpcData[0] : rpcData;
        if (!rpcErr && rpcRow?.restaurant_id) {
          restId = rpcRow.restaurant_id;
          resolvedBranchId = rpcRow.branch_id || undefined;
        }

        if (!restId) {
          const { data: branchHit } = await withTimeout(
            supabase
              .from('restaurant_branches')
              .select('id, restaurant_id')
              .ilike('menu_slug', clean)
              .limit(1),
            6000,
            'Branch slug lookup timed out',
          );
          if (branchHit && branchHit[0]?.restaurant_id) {
            restId = branchHit[0].restaurant_id;
            resolvedBranchId = branchHit[0].id;
          }
        }

        if (!restId) {
          const { data: restHit } = await withTimeout(
            supabase
              .from('public_restaurants_view')
              .select('id')
              .ilike('slug', clean)
              .limit(1),
            6000,
            'Restaurant slug lookup timed out',
          );
          if (restHit && restHit[0]?.id) {
            restId = restHit[0].id;
          }
        }

        if (!restId) return null;

        const [rRes, brRes, stRes, catRes, itemRes, offRes, promoRes] = await withTimeout(
          Promise.all([
            supabase.from('public_restaurants_view').select('*').eq('id', restId).limit(1),
            supabase.from('restaurant_branches').select('*').eq('restaurant_id', restId),
            supabase.from('prep_stations').select('*').eq('restaurant_id', restId),
            supabase.from('menu_categories').select('*').eq('restaurant_id', restId),
            supabase.from('menu_items').select('*').eq('restaurant_id', restId),
            supabase.from('menu_offers').select('*').eq('restaurant_id', restId),
            supabase.from('restaurant_promo_codes').select('*').eq('restaurant_id', restId),
          ]),
          10000,
          'Menu data fetch timed out',
        );

        const r = rRes.data?.[0];
        if (!r) return null;

        const fType: FacilityType =
          r.facility_type === 'cafe' || r.facility_type === 'restaurant_cafe'
            ? r.facility_type
            : 'restaurant';
        const fPrefix: FacilityPrefix =
          r.facility_prefix === 'CO' || r.facility_prefix === 'RC' || r.facility_prefix === 'RE'
            ? r.facility_prefix
            : getFacilityPrefix(fType);
        const rawSerial = r.facility_serial ?? String(r.facility_code || '').split('-')[1];
        const fSerial = rawSerial != null && rawSerial !== '' ? Number(rawSerial) : 0;
        const fCode = r.facility_code ? String(r.facility_code) : '';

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
          ownerId: '',
          ownerEmail: '',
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
          logoUrl: normalizeLogoUrl(r.logo_url),
          activeTheme: (r.active_theme as BuiltinThemeId) || 'theme-5',
          primaryColor: r.primary_color || '#D4AF37',
          colorMode: (r.color_mode as MenuColorMode) || 'auto',
          menuColumns: ([1, 2, 3].includes(Number(r.menu_columns)) ? Number(r.menu_columns) : 2) as 1 | 2 | 3,
          taxRate: Number(r.tax_rate ?? 14),
          serviceCharge: Number(r.service_charge ?? 12),
          currency: r.currency || 'EGP',
          isOpen: r.is_open ?? true,
          isSuspended: false,
          lightThemeColors: extractMenuStyleFromWp(r.whatsapp_config).lightThemeColors || readDualColorsMap()[r.id]?.lightThemeColors,
          darkThemeColors: extractMenuStyleFromWp(r.whatsapp_config).darkThemeColors || readDualColorsMap()[r.id]?.darkThemeColors,
          menuTypography: extractMenuStyleFromWp(r.whatsapp_config).menuTypography || readDualColorsMap()[r.id]?.menuTypography,
          menuStudio: extractMenuStyleFromWp(r.whatsapp_config).menuStudio || readDualColorsMap()[r.id]?.menuStudio,
          gadaanaMenu: extractMenuStyleFromWp(r.whatsapp_config).gadaanaMenu || readDualColorsMap()[r.id]?.gadaanaMenu,
          subscribedUnits:
            Array.isArray(r.subscribed_units) && r.subscribed_units.length > 0
              ? (r.subscribed_units as TygosUnitId[])
              : extractMenuStyleFromWp(r.whatsapp_config).subscribedUnits || ['soufra', 'salaty', 'taklefy', 'hesabaty', 'fareeqy', 'amelai', 'kayan', 'alqayed'],
          salatyUiStyle: extractMenuStyleFromWp(r.whatsapp_config).salatyUiStyle || 'navy_cream',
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
            screenType:
              s.screen_type === 'captain' || s.screen_type === 'cashier' ? s.screen_type : 'prep',
            isActive: s.is_active ?? true,
            showPrices: s.screen_type === 'cashier' ? Boolean(s.show_prices) : false,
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
          imageUrl: c.image_url || undefined,
          stationKey: stationIdToKey.get(c.station_id || '') || 'kitchen',
          sortOrder: Number(c.sort_order ?? 0),
        }));

        const mappedItems: MenuItem[] = (itemRes.data || []).map((m: Record<string, any>) =>
          mapDbMenuItem(m, stationIdToKey.get(m.station_id || '') || 'kitchen'),
        );

        const mappedOffers: MenuOffer[] = (offRes.data || []).map((o: Record<string, any>) =>
          mapDbMenuOffer(o),
        );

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
        if (!stRes.error) {
          setAllStations((prev) => [
            ...prev.filter((s) => s.restaurantId !== loadedRest.id),
            ...mappedStations,
          ]);
        }
        if (!catRes.error) {
          setAllCategories((prev) => [
            ...prev.filter((c) => c.restaurantId !== loadedRest.id),
            ...mappedCategories,
          ]);
        }
        if (!itemRes.error) {
          setAllMenuItems((prev) => [
            ...prev.filter((m) => m.restaurantId !== loadedRest.id),
            ...mappedItems,
          ]);
        }
        if (!offRes.error) {
          setAllMenuOffers((prev) => [
            ...prev.filter((o) => o.restaurantId !== loadedRest.id),
            ...mappedOffers,
          ]);
        }
        if (!promoRes.error) {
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
    [],
  );

  const refreshPublicCatalogByRestId = useCallback(async (restId: string): Promise<boolean> => {
    if (!supabase || !isUuid(restId)) return false;
    try {
      const [rRes, brRes, stRes, catRes, itemRes, offRes, promoRes] = await Promise.all([
        supabase.from('public_restaurants_view').select('*').eq('id', restId).limit(1),
        supabase.from('restaurant_branches').select('*').eq('restaurant_id', restId),
        supabase.from('prep_stations').select('*').eq('restaurant_id', restId),
        supabase.from('menu_categories').select('*').eq('restaurant_id', restId),
        supabase.from('menu_items').select('*').eq('restaurant_id', restId),
        supabase.from('menu_offers').select('*').eq('restaurant_id', restId),
        supabase.from('restaurant_promo_codes').select('*').eq('restaurant_id', restId),
      ]);
      const r = rRes.data?.[0];
      if (!r) return false;

      const fType: FacilityType =
        r.facility_type === 'cafe' || r.facility_type === 'restaurant_cafe'
          ? r.facility_type
          : 'restaurant';
      const fPrefix: FacilityPrefix =
        r.facility_prefix === 'CO' || r.facility_prefix === 'RC' || r.facility_prefix === 'RE'
          ? r.facility_prefix
          : getFacilityPrefix(fType);
      const rawSerial = r.facility_serial ?? String(r.facility_code || '').split('-')[1];
      const fSerial = rawSerial != null && rawSerial !== '' ? Number(rawSerial) : 0;
      const fCode = r.facility_code ? String(r.facility_code) : '';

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
      const finalBranches =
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

      const wpMeta = extractMenuStyleFromWp(r.whatsapp_config);
      const localDual = readDualColorsMap()[r.id];
      setRestaurants((prev) =>
        prev.map((item) => {
          if (item.id !== r.id) return item;
          return {
            ...item,
            ownerId: '',
            ownerEmail: '',
            slug: r.slug,
            facilityType: fType,
            facilityPrefix: fPrefix,
            facilitySerial: fSerial,
            facilityCode: fCode,
            branches: finalBranches,
            nameAr: r.name,
            nameEn: r.name_en || r.name,
            taglineAr: r.tagline || item.taglineAr,
            taglineEn: r.tagline_en || item.taglineEn,
            whatsappNumber: r.whatsapp_number || '',
            logoUrl: normalizeLogoUrl(r.logo_url),
            activeTheme: (r.active_theme as BuiltinThemeId) || 'theme-5',
            primaryColor: r.primary_color || '#D4AF37',
            colorMode: (r.color_mode as MenuColorMode) || 'auto',
            menuColumns: ([1, 2, 3].includes(Number(r.menu_columns)) ? Number(r.menu_columns) : 2) as 1 | 2 | 3,
            taxRate: Number(r.tax_rate ?? 14),
            serviceCharge: Number(r.service_charge ?? 12),
            currency: r.currency || 'EGP',
            isOpen: r.is_open ?? true,
            lightThemeColors: wpMeta.lightThemeColors ?? item.lightThemeColors ?? localDual?.lightThemeColors,
            darkThemeColors: wpMeta.darkThemeColors ?? item.darkThemeColors ?? localDual?.darkThemeColors,
            menuTypography: wpMeta.menuTypography ?? item.menuTypography ?? localDual?.menuTypography,
            menuStudio: wpMeta.menuStudio ?? item.menuStudio ?? localDual?.menuStudio,
            gadaanaMenu: wpMeta.gadaanaMenu ?? item.gadaanaMenu ?? localDual?.gadaanaMenu,
            subscribedUnits:
              Array.isArray(r.subscribed_units) && r.subscribed_units.length > 0
                ? (r.subscribed_units as TygosUnitId[])
                : wpMeta.subscribedUnits || item.subscribedUnits,
            salatyUiStyle: wpMeta.salatyUiStyle || item.salatyUiStyle,
          };
        }),
      );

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
          screenType: s.screen_type === 'captain' || s.screen_type === 'cashier' ? s.screen_type : 'prep',
          isActive: s.is_active ?? true,
          showPrices: s.screen_type === 'cashier' ? Boolean(s.show_prices) : false,
          thermalPrintMode: s.thermal_print_mode || 'auto',
          paperWidth: s.printer_profile?.paperWidth === 58 ? 58 : 80,
          overdueAlertMinutes: Number(s.overdue_alert_minutes ?? 15),
          sortOrder: Number(s.sort_order ?? 0),
        };
      });

      if (!stRes.error) {
        setAllStations((prev) => [...prev.filter((s) => s.restaurantId !== restId), ...mappedStations]);
      }
      if (!catRes.error) {
        const mappedCategories: Category[] = (catRes.data || []).map((c: Record<string, any>) => ({
          id: c.id,
          restaurantId: c.restaurant_id,
          nameAr: c.name,
          nameEn: c.name_en || c.name,
          imageUrl: c.image_url || undefined,
          stationKey: stationIdToKey.get(c.station_id || '') || 'kitchen',
          sortOrder: Number(c.sort_order ?? 0),
        }));
        setAllCategories((prev) => [...prev.filter((c) => c.restaurantId !== restId), ...mappedCategories]);
        if (publicMenuRestIdRef.current === restId) {
          setPublishedCategoriesByRest((prev) => ({ ...prev, [restId]: mappedCategories }));
        }
      }
      if (!itemRes.error) {
        const mappedItems: MenuItem[] = (itemRes.data || []).map((m: Record<string, any>) =>
          mapDbMenuItem(m, stationIdToKey.get(m.station_id || '') || 'kitchen'),
        );
        setAllMenuItems((prev) => [...prev.filter((m) => m.restaurantId !== restId), ...mappedItems]);
        if (publicMenuRestIdRef.current === restId) {
          setPublishedMenuItemsByRest((prev) => ({ ...prev, [restId]: mappedItems }));
        }
      }
      if (!offRes.error) {
        const mappedOffers: MenuOffer[] = (offRes.data || []).map((o: Record<string, any>) =>
          mapDbMenuOffer(o),
        );
        setAllMenuOffers((prev) => [...prev.filter((o) => o.restaurantId !== restId), ...mappedOffers]);
      }
      if (!promoRes.error) {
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
        setAllRestaurantPromos((prev) => [...prev.filter((p) => p.restaurantId !== restId), ...mappedPromos]);
      }
      return true;
    } catch {
      return false;
    }
  }, []);

  refreshPublicCatalogRef.current = refreshPublicCatalogByRestId;

  const hydrateRestaurantWorkspace = useCallback(
    async (restId: string): Promise<void> => {
      if (!restId) return;
      setActiveRestaurantId(restId);
      if (!supabase || !isUuid(restId)) return;
      await Promise.all([
        refreshPublicCatalogByRestId(restId),
        activeStaffUserIdRef.current
          ? hydrateStaffWorkspaceRpc(restId, activeStaffUserIdRef.current)
          : refreshOwnerOperationalWorkspace(restId),
        supabase
          .from('customers')
          .select('*')
          .eq('restaurant_id', restId)
          .order('last_visit_at', { ascending: false })
          .then(({ data, error }) => {
            if (error || !Array.isArray(data)) return;
            const mapped: CustomerProfile[] = data.map((c: Record<string, any>) => ({
              id: c.id,
              restaurantId: c.restaurant_id,
              fullName: c.full_name,
              phone: c.phone,
              gender: c.gender === 'male' || c.gender === 'female' ? c.gender : '',
              ageGroup: c.age_group || undefined,
              preferredOrderType: c.preferred_order_type || 'dine_in',
              branchId: c.branch_id || undefined,
              branchName: c.branch_name || undefined,
              address: c.address || '',
              birthDate: c.birth_date || undefined,
              totalOrders: Number(c.total_orders || 0),
              dineInCount: Number(c.dine_in_count || 0),
              pickupCount: Number(c.pickup_count || 0),
              deliveryCount: Number(c.delivery_count || 0),
              firstOrderDiscountUsed: Boolean(c.first_order_discount_used),
              favoriteItemIds: Array.isArray(c.favorite_item_ids) ? c.favorite_item_ids : [],
              lastOrderItems: Array.isArray(c.last_order_items) ? c.last_order_items : [],
              lastVisitAt: c.last_visit_at || c.created_at || new Date().toISOString(),
              createdAt: c.created_at || new Date().toISOString(),
            }));
            setAllCustomers((prev) => [...prev.filter((c) => c.restaurantId !== restId), ...mapped]);
          }),
      ]);
    },
    [hydrateStaffWorkspaceRpc, refreshOwnerOperationalWorkspace, refreshPublicCatalogByRestId],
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
    (
      theme: ThemeId,
      primaryColor: string,
      colorMode: MenuColorMode,
      menuColumns: 1 | 2 | 3,
      dualColors?: {
        lightThemeColors?: Partial<ThemeColorSet>;
        darkThemeColors?: Partial<ThemeColorSet>;
        menuTypography?: TypographyConfig;
        menuStudio?: MenuStudioConfig;
        gadaanaMenu?: GadaanaMenuConfig;
      },
    ) => {
      if (dualColors) {
        writeDualColorsForRest(activeRestaurant.id, dualColors);
      }
      updateRestaurant(activeRestaurant.id, {
        activeTheme: theme,
        primaryColor,
        colorMode,
        menuColumns,
        ...(dualColors?.lightThemeColors ? { lightThemeColors: dualColors.lightThemeColors } : {}),
        ...(dualColors?.darkThemeColors ? { darkThemeColors: dualColors.darkThemeColors } : {}),
        ...(dualColors?.menuTypography ? { menuTypography: dualColors.menuTypography } : {}),
        ...(dualColors?.menuStudio ? { menuStudio: dualColors.menuStudio } : {}),
        ...(dualColors?.gadaanaMenu ? { gadaanaMenu: dualColors.gadaanaMenu } : {}),
      });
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
      const normalizedShowPrices = station.screenType === 'cashier' ? Boolean(station.showPrices) : false;
      const created: PrepStation = {
        ...station,
        showPrices: normalizedShowPrices,
        id: isUuid(activeRestaurant.id) ? generateUuid() : `st_${Date.now()}`,
        restaurantId: activeRestaurant.id,
        sortOrder: stations.length + 1,
      };
      setAllStations((prev) => [...prev, created]);
      if (supabase && isUuid(activeRestaurant.id)) {
        const baseInsert = {
          id: created.id,
          restaurant_id: activeRestaurant.id,
          station_key: created.stationKey,
          name: created.nameAr,
          name_en: created.nameEn,
          color: created.color,
          is_active: created.isActive,
          show_prices: normalizedShowPrices,
          thermal_print_mode: created.thermalPrintMode,
          printer_profile: { transport: 'browser', paperWidth: created.paperWidth },
          overdue_alert_minutes: created.overdueAlertMinutes,
          sort_order: created.sortOrder,
        };
        supabase
          .from('prep_stations')
          .insert({ ...baseInsert, screen_type: created.screenType })
          .then(({ error }) => {
            if (error && (error.message || '').toLowerCase().includes('screen_type')) {
              void supabase!.from('prep_stations').insert({
                ...baseInsert,
                screen_type: created.screenType === 'cashier' ? 'captain' : created.screenType,
              });
            }
          });
      }
      return created;
    },
    [activeRestaurant.id, stations.length],
  );

  const updatePrepStation = useCallback((stationId: string, patch: Partial<PrepStation>) => {
    setAllStations((prev) =>
      prev.map((s) => {
        if (s.id !== stationId) return s;
        const nextType = patch.screenType ?? s.screenType;
        const nextShowPrices =
          nextType === 'cashier' ? (patch.showPrices ?? s.showPrices) : false;
        return { ...s, ...patch, screenType: nextType, showPrices: nextShowPrices };
      }),
    );
    if (supabase && isUuid(stationId)) {
      const dbPatch: Record<string, any> = {};
      if (patch.nameAr !== undefined) dbPatch.name = patch.nameAr;
      if (patch.nameEn !== undefined) dbPatch.name_en = patch.nameEn;
      if (patch.color !== undefined) dbPatch.color = patch.color;
      if (patch.screenType !== undefined) dbPatch.screen_type = patch.screenType;
      if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;
      if (patch.screenType && patch.screenType !== 'cashier') {
        dbPatch.show_prices = false;
      } else if (patch.showPrices !== undefined) {
        dbPatch.show_prices = patch.showPrices;
      }
      if (patch.thermalPrintMode !== undefined) dbPatch.thermal_print_mode = patch.thermalPrintMode;
      if (patch.paperWidth !== undefined) {
        dbPatch.printer_profile = { transport: 'browser', paperWidth: patch.paperWidth };
      }
      if (patch.overdueAlertMinutes !== undefined) dbPatch.overdue_alert_minutes = patch.overdueAlertMinutes;
      if (Object.keys(dbPatch).length > 0) {
        supabase.from('prep_stations').update(dbPatch).eq('id', stationId).then(() => {
          broadcastCatalogPulse(activeRestaurantIdRef.current, 'station_updated');
        });
      }
    }
  }, [broadcastCatalogPulse]);

  const deletePrepStation = useCallback((stationId: string) => {
    setAllStations((prev) => prev.filter((s) => s.id !== stationId));
    if (supabase && isUuid(stationId)) {
      supabase.from('prep_stations').delete().eq('id', stationId).then(() => {
        broadcastCatalogPulse(activeRestaurantIdRef.current, 'station_deleted');
      });
    }
  }, [broadcastCatalogPulse]);

  const addCategory = useCallback(
    (cat: Omit<Category, 'id' | 'restaurantId'>) => {
      ensurePublishedSnapshotBeforeDraft(activeRestaurant.id);
      const id = isUuid(activeRestaurant.id) ? generateUuid() : `cat_${Date.now()}`;
      setAllCategories((prev) => [...prev, { ...cat, id, restaurantId: activeRestaurant.id }]);
      if (supabase && isUuid(activeRestaurant.id)) {
        const st = stations.find((s) => s.stationKey === cat.stationKey);
        const baseCatInsert = {
          id,
          restaurant_id: activeRestaurant.id,
          name: cat.nameAr,
          name_en: cat.nameEn,
          station_id: st && isUuid(st.id) ? st.id : null,
          sort_order: cat.sortOrder,
        };
        supabase
          .from('menu_categories')
          .insert({
            ...baseCatInsert,
            image_url: cat.imageUrl || '',
          })
          .then(({ error }) => {
            if (
              error &&
              (error.code === 'PGRST204' ||
                error.code === '42703' ||
                (error.message || '').toLowerCase().includes('column'))
            ) {
              void supabase!.from('menu_categories').insert(baseCatInsert);
            }
            broadcastCatalogPulse(activeRestaurant.id, 'category_added');
          });
      }
    },
    [activeRestaurant.id, broadcastCatalogPulse, ensurePublishedSnapshotBeforeDraft, stations],
  );

  const updateCategory = useCallback(
    (categoryId: string, patch: Partial<Category>) => {
      ensurePublishedSnapshotBeforeDraft(activeRestaurant.id);
      setAllCategories((prev) =>
        prev.map((c) => (c.id === categoryId ? { ...c, ...patch } : c)),
      );
      if (supabase && isUuid(categoryId)) {
        const basePatch: Record<string, any> = {};
        if (patch.nameAr !== undefined) basePatch.name = patch.nameAr;
        if (patch.nameEn !== undefined) basePatch.name_en = patch.nameEn;
        if (patch.sortOrder !== undefined) basePatch.sort_order = patch.sortOrder;
        if (patch.stationKey !== undefined) {
          const st = stations.find((s) => s.stationKey === patch.stationKey);
          if (st && isUuid(st.id)) basePatch.station_id = st.id;
        }
        const extPatch: Record<string, any> = { ...basePatch };
        if (patch.imageUrl !== undefined) extPatch.image_url = patch.imageUrl || '';
        if (Object.keys(extPatch).length > 0) {
          supabase
            .from('menu_categories')
            .update(extPatch)
            .eq('id', categoryId)
            .then(({ error }) => {
              if (
                error &&
                (error.code === 'PGRST204' ||
                  error.code === '42703' ||
                  (error.message || '').toLowerCase().includes('column')) &&
                Object.keys(basePatch).length > 0
              ) {
                void supabase!.from('menu_categories').update(basePatch).eq('id', categoryId);
              }
              broadcastCatalogPulse(activeRestaurant.id, 'category_updated');
            });
        }
      }
    },
    [activeRestaurant.id, broadcastCatalogPulse, ensurePublishedSnapshotBeforeDraft, stations],
  );

  const reorderCategories = useCallback(
    (orderedCategoryIds: string[]) => {
      const restId = activeRestaurant.id;
      ensurePublishedSnapshotBeforeDraft(restId);
      const orderMap = new Map(orderedCategoryIds.map((id, idx) => [id, idx + 1]));
      setAllCategories((prev) =>
        prev.map((c) => {
          if (c.restaurantId !== restId) return c;
          const nextOrder = orderMap.get(c.id);
          return nextOrder !== undefined ? { ...c, sortOrder: nextOrder } : c;
        }),
      );
      broadcastCatalogPulse(restId, 'categories_reordered');
    },
    [activeRestaurant.id, broadcastCatalogPulse, ensurePublishedSnapshotBeforeDraft],
  );

  const addMenuItem = useCallback(
    (item: Omit<MenuItem, 'id' | 'restaurantId' | 'ordersCount'>) => {
      ensurePublishedSnapshotBeforeDraft(activeRestaurant.id);
      const id = isUuid(activeRestaurant.id) ? generateUuid() : `item_${Date.now()}`;
      setAllMenuItems((prev) => [
        ...prev,
        {
          ...item,
          isHidden: Boolean(item.isHidden),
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
          addons: encodeAddonsWithMedia(item.addons, item.mediaGallery, {
            originalPrice: item.originalPrice,
            offerKind: item.offerKind,
            offerLabelAr: item.offerLabelAr,
            offerLabelEn: item.offerLabelEn,
            dailyDealActive: item.dailyDealActive,
          }),
          badge: item.badge,
          station_id: st && isUuid(st.id) ? st.id : null,
          sort_order: item.sortOrder,
        };
        void supabase
          .from('menu_items')
          .insert({
            ...baseInsert,
            disabled_branch_ids: item.disabledBranchIds || [],
            is_hidden: Boolean(item.isHidden),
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
            broadcastCatalogPulse(activeRestaurant.id, 'item_added');
          });
      }
    },
    [activeRestaurant.id, broadcastCatalogPulse, ensurePublishedSnapshotBeforeDraft, stations],
  );

  const updateMenuItem = useCallback(
    (itemId: string, patch: Partial<MenuItem>) => {
      ensurePublishedSnapshotBeforeDraft(activeRestaurant.id);
      const currentItem = allMenuItemsRef.current.find((m) => m.id === itemId);
      setAllMenuItems((prev) => prev.map((m) => (m.id === itemId ? { ...m, ...patch } : m)));
      if (supabase && isUuid(itemId)) {
        const dbPatch: Record<string, any> = {};
        if (patch.nameAr !== undefined) dbPatch.name = patch.nameAr;
        if (patch.nameEn !== undefined) dbPatch.name_en = patch.nameEn;
        if (patch.descriptionAr !== undefined) dbPatch.description = patch.descriptionAr;
        if (patch.descriptionEn !== undefined) dbPatch.description_en = patch.descriptionEn;
        if (patch.basePrice !== undefined) dbPatch.base_price = patch.basePrice;
        if (patch.imageUrl !== undefined) dbPatch.image_url = patch.imageUrl;
        if (patch.calories !== undefined) dbPatch.calories = patch.calories;
        if (patch.isSpicy !== undefined) dbPatch.is_spicy = patch.isSpicy;
        if (patch.isAvailable !== undefined) dbPatch.is_available = patch.isAvailable;
        if (patch.isHidden !== undefined) dbPatch.is_hidden = patch.isHidden;
        if (patch.disabledBranchIds !== undefined) dbPatch.disabled_branch_ids = patch.disabledBranchIds;
        if (patch.sizes !== undefined) dbPatch.sizes = patch.sizes;
        if (
          patch.addons !== undefined ||
          patch.mediaGallery !== undefined ||
          patch.originalPrice !== undefined ||
          patch.offerKind !== undefined ||
          patch.offerLabelAr !== undefined ||
          patch.offerLabelEn !== undefined ||
          patch.dailyDealActive !== undefined
        ) {
          const nextAddons = patch.addons !== undefined ? patch.addons : currentItem?.addons || [];
          const nextMedia =
            patch.mediaGallery !== undefined ? patch.mediaGallery : currentItem?.mediaGallery || [];
          dbPatch.addons = encodeAddonsWithMedia(nextAddons, nextMedia, {
            originalPrice:
              patch.originalPrice !== undefined ? patch.originalPrice : currentItem?.originalPrice,
            offerKind: patch.offerKind !== undefined ? patch.offerKind : currentItem?.offerKind,
            offerLabelAr:
              patch.offerLabelAr !== undefined ? patch.offerLabelAr : currentItem?.offerLabelAr,
            offerLabelEn:
              patch.offerLabelEn !== undefined ? patch.offerLabelEn : currentItem?.offerLabelEn,
            dailyDealActive:
              patch.dailyDealActive !== undefined
                ? patch.dailyDealActive
                : currentItem?.dailyDealActive,
          });
        }
        if (patch.badge !== undefined) dbPatch.badge = patch.badge;
        if (patch.sortOrder !== undefined) dbPatch.sort_order = patch.sortOrder;
        if (Object.keys(dbPatch).length > 0) {
          supabase.from('menu_items').update(dbPatch).eq('id', itemId).then(() => {
            broadcastCatalogPulse(activeRestaurant.id, 'item_updated');
          });
        }
      }
    },
    [activeRestaurant.id, broadcastCatalogPulse, ensurePublishedSnapshotBeforeDraft],
  );

  const reorderMenuItems = useCallback(
    (categoryId: string, orderedItemIds: string[]) => {
      const restId = activeRestaurant.id;
      ensurePublishedSnapshotBeforeDraft(restId);
      const orderMap = new Map(orderedItemIds.map((id, idx) => [id, idx + 1]));
      setAllMenuItems((prev) =>
        prev.map((m) => {
          if (m.restaurantId !== restId || m.categoryId !== categoryId) return m;
          const nextOrder = orderMap.get(m.id);
          return nextOrder !== undefined ? { ...m, sortOrder: nextOrder } : m;
        }),
      );
      broadcastCatalogPulse(restId, 'items_reordered');
    },
    [activeRestaurant.id, broadcastCatalogPulse, ensurePublishedSnapshotBeforeDraft],
  );

  const toggleItemAvailability = useCallback((itemId: string) => {
    setAllMenuItems((prev) =>
      prev.map((m) => {
        if (m.id !== itemId) return m;
        const nextAvail = !m.isAvailable;
        if (supabase && isUuid(itemId)) {
          supabase.from('menu_items').update({ is_available: nextAvail }).eq('id', itemId).then(() => {
            broadcastCatalogPulse(activeRestaurant.id, 'item_availability');
          });
        }
        return { ...m, isAvailable: nextAvail };
      }),
    );
    setPublishedMenuItemsByRest((prev) => {
      const restItems = prev[activeRestaurant.id];
      if (!restItems) return prev;
      return {
        ...prev,
        [activeRestaurant.id]: restItems.map((m) =>
          m.id === itemId ? { ...m, isAvailable: !m.isAvailable } : m,
        ),
      };
    });
  }, [activeRestaurant.id, broadcastCatalogPulse]);

  const toggleItemHidden = useCallback(
    (itemId: string) => {
      ensurePublishedSnapshotBeforeDraft(activeRestaurant.id);
      setAllMenuItems((prev) =>
        prev.map((m) => {
          if (m.id !== itemId) return m;
          const nextHidden = !m.isHidden;
          if (supabase && isUuid(itemId)) {
            supabase.from('menu_items').update({ is_hidden: nextHidden }).eq('id', itemId).then(() => {
              broadcastCatalogPulse(activeRestaurant.id, 'item_hidden');
            });
          }
          return { ...m, isHidden: nextHidden };
        }),
      );
    },
    [activeRestaurant.id, broadcastCatalogPulse, ensurePublishedSnapshotBeforeDraft],
  );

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
            .then(() => {
              broadcastCatalogPulse(activeRestaurantIdRef.current, 'item_branch_availability');
            });
        }
        return { ...m, disabledBranchIds: nextDisabled };
      }),
    );
  }, [broadcastCatalogPulse]);

  const updateItemStation = useCallback(
    (itemId: string, stationKey: string) => {
      ensurePublishedSnapshotBeforeDraft(activeRestaurant.id);
      setAllMenuItems((prev) =>
        prev.map((m) => (m.id === itemId ? { ...m, stationKey } : m)),
      );
      if (supabase && isUuid(itemId)) {
        const st = stations.find((s) => s.stationKey === stationKey);
        if (st && isUuid(st.id)) {
          supabase.from('menu_items').update({ station_id: st.id }).eq('id', itemId).then(() => {
            broadcastCatalogPulse(activeRestaurant.id, 'item_station');
          });
        }
      }
    },
    [activeRestaurant.id, broadcastCatalogPulse, ensurePublishedSnapshotBeforeDraft, stations],
  );

  const addHall = useCallback(
    (input: { nameAr: string; nameEn?: string; hallType: Hall['hallType'] }) => {
      const id = isUuid(activeRestaurant.id) ? generateUuid() : `hall_${Date.now()}`;
      const created: Hall = {
        id,
        restaurantId: activeRestaurant.id,
        nameAr: input.nameAr.trim(),
        nameEn: (input.nameEn || input.nameAr).trim(),
        hallType: input.hallType,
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

  const assignCaptainToHallForShift = useCallback(
    (input: {
      hallId: string;
      shiftSlot: string;
      captainId: string;
      captainName: string;
      date?: string;
      tableFrom?: string;
      tableTo?: string;
      tableNumbers?: string[];
      assignedByName?: string;
    }) => {
      const dateStr = input.date || new Date().toISOString().slice(0, 10);
      const current = activeRestaurant.dailyHallAssignments || [];
      const scopeKey = `${input.tableFrom || ''}..${input.tableTo || ''}`;
      const filtered = current.filter((a) => {
        if (a.hallId !== input.hallId || a.date !== dateStr || a.shiftSlot !== input.shiftSlot) return true;
        if (input.tableFrom || input.tableTo) {
          return `${a.tableFrom || ''}..${a.tableTo || ''}` !== scopeKey && a.captainId !== input.captainId;
        }
        return false;
      });
      const nextAssignments: DailyHallAssignment[] = input.captainName.trim()
        ? [
            ...filtered,
            {
              id: `dha_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              hallId: input.hallId,
              date: dateStr,
              shiftSlot: input.shiftSlot,
              captainId: input.captainId,
              captainName: input.captainName.trim(),
              tableFrom: input.tableFrom?.trim() || undefined,
              tableTo: input.tableTo?.trim() || undefined,
              tableNumbers: input.tableNumbers && input.tableNumbers.length > 0 ? input.tableNumbers : undefined,
              assignedByName: input.assignedByName,
            },
          ]
        : filtered;
      updateRestaurant(activeRestaurant.id, { dailyHallAssignments: nextAssignments });
    },
    [activeRestaurant.dailyHallAssignments, activeRestaurant.id, updateRestaurant],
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

  const updateTableStatus = useCallback(
    (tableId: string, status: RestaurantTable['status']) => {
      const nowIso = new Date().toISOString();
      const targetTable = allTablesRef.current.find((t) => t.id === tableId);
      const restIdForTable = targetTable?.restaurantId || activeRestaurant.id;
      const resolvedOccupiedSince: string | undefined =
        status === 'empty' ? undefined : targetTable?.occupiedSince || nowIso;
      if (status === 'empty') {
        overdueAlertedRef.current.delete(tableId);
        markLocallyEmitted(`tbl_empty_${tableId}`);
      }
      setAllTables((prev) =>
        prev.map((t) => (t.id === tableId ? { ...t, status, occupiedSince: resolvedOccupiedSince } : t)),
      );
      queueAndSync(
        'update_table_status',
        restIdForTable,
        {
          tableId,
          status,
          occupiedSince: resolvedOccupiedSince,
        },
        tableId,
      );
    },
    [activeRestaurant.id, markLocallyEmitted, queueAndSync],
  );

  const currentActorRole: StaffRole | 'superadmin' = isSuperAdmin
    ? 'superadmin'
    : activeStaffUser?.role || 'owner';

  const addStaffMember = useCallback(
    (member: Omit<StaffMember, 'id' | 'restaurantId' | 'lastLoginAt'>) => {
      if (!canActorManageStaff(currentActorRole, member.role)) {
        return null;
      }
      const isOwnerRole = member.role === 'owner';
      // Enforce subset of actor's own permissions if an employee is delegating
      const boundedPermissions = { ...member.permissions };
      if (!isSuperAdmin && activeStaffUser && activeStaffUser.role !== 'owner') {
        (Object.keys(boundedPermissions) as Array<keyof StaffMember['permissions']>).forEach((k) => {
          if (!activeStaffUser.permissions[k]) {
            boundedPermissions[k] = false;
          }
        });
      }
      const id = isUuid(activeRestaurant.id) ? generateUuid() : `stf_${Date.now()}`;
      const created: StaffMember = {
        ...member,
        permissions: isOwnerRole ? { ...FULL_PERMISSIONS } : boundedPermissions,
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
        // Hash password server-side via SECURITY DEFINER RPC; never write plaintext portal_password from client
        void supabase
          .rpc('create_staff_member_secure', {
            p_id: created.id,
            p_rest_id: activeRestaurant.id,
            p_name: created.name,
            p_username: created.username,
            p_phone: created.phone || '',
            p_email: created.email || '',
            p_role: created.role,
            p_job_title_name: created.jobTitleAr || '',
            p_allowed_screens: created.allowedScreens || [],
            p_allowed_stations: created.allowedStations || [],
            p_effective_permissions: created.permissions || {},
            p_invite_code: created.inviteCode || '',
            p_branch_id: created.branchId || '',
            p_branch_name: created.branchName || '',
            p_birth_date: created.birthDate || '',
            p_is_active: created.isActive,
            p_must_change_password: created.mustChangePassword,
            p_initial_password: created.tempPassword && created.tempPassword.trim().length >= 6 ? created.tempPassword.trim() : null,
          })
          .then(({ data, error }) => {
            if (!error) {
              const row = Array.isArray(data) ? data[0] : data;
              if (row?.temp_password) {
                setAllStaff((prev) =>
                  prev.map((s) =>
                    s.id === created.id ? { ...s, tempPassword: String(row.temp_password) } : s,
                  ),
                );
              }
              return;
            }
            if (error.code === 'PGRST202') {
              // Migration 20260102 not yet executed on live DB: insert row WITHOUT plaintext portal_password
              void supabase!.from('staff_members').insert({
                ...baseStaffInsert,
                branch_id: created.branchId || '',
                branch_name: created.branchName || '',
                birth_date: created.birthDate || '',
              });
            }
          });
      }
      return created;
    },
    [activeRestaurant.id, activeStaffUser, authUserId, currentActorRole, isSuperAdmin],
  );

  const updateStaffMember = useCallback(
    (staffId: string, patch: Partial<StaffMember>) => {
      setAllStaff((prev) =>
        prev.map((s) => {
          if (s.id !== staffId) return s;
          if (!canActorManageStaff(currentActorRole, s.role)) return s;
          if (patch.role && !canActorManageStaff(currentActorRole, patch.role)) return s;
          const next = { ...s, ...patch };
          if (supabase && isUuid(staffId)) {
            const basePatch: Record<string, any> = {};
            if (patch.name !== undefined) basePatch.name = patch.name;
            if (patch.phone !== undefined) basePatch.phone = patch.phone;
            if (patch.role !== undefined) basePatch.role = patch.role;
            if (patch.jobTitleAr !== undefined) basePatch.job_title_name = patch.jobTitleAr;
            const extPatch: Record<string, any> = { ...basePatch };
            if (patch.birthDate !== undefined) extPatch.birth_date = patch.birthDate;
            if (Object.keys(extPatch).length > 0) {
              supabase
                .from('staff_members')
                .update(extPatch)
                .eq('id', staffId)
                .then(({ error }) => {
                  if (
                    error &&
                    (error.code === 'PGRST204' ||
                      error.code === '42703' ||
                      (error.message || '').toLowerCase().includes('column')) &&
                    Object.keys(basePatch).length > 0
                  ) {
                    void supabase!.from('staff_members').update(basePatch).eq('id', staffId);
                  }
                });
            }
          }
          return next;
        }),
      );
    },
    [currentActorRole],
  );

  // Hierarchical delegation: actors can only customize strictly lower ranks and grant permissions they possess.
  const toggleStaffPermission = useCallback(
    (staffId: string, key: keyof StaffMember['permissions']) => {
      setAllStaff((prev) =>
        prev.map((s) => {
          if (s.id !== staffId) return s;
          if (!canActorManageStaff(currentActorRole, s.role)) return s;
          const willEnable = !s.permissions[key];
          if (
            willEnable &&
            !isSuperAdmin &&
            activeStaffUser &&
            activeStaffUser.role !== 'owner' &&
            !activeStaffUser.permissions[key]
          ) {
            return s;
          }
          const nextPerms = { ...s.permissions, [key]: willEnable };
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
    [activeStaffUser, currentActorRole, isSuperAdmin],
  );

  const toggleStaffScreen = useCallback(
    (staffId: string, screenKey: string) => {
      setAllStaff((prev) =>
        prev.map((s) => {
          if (s.id !== staffId) return s;
          if (!canActorManageStaff(currentActorRole, s.role)) return s;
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
    },
    [currentActorRole],
  );

  const updateStaffBranch = useCallback(
    (staffId: string, branchId: string, branchName: string) => {
      setAllStaff((prev) =>
        prev.map((s) => {
          if (s.id !== staffId) return s;
          if (!canActorManageStaff(currentActorRole, s.role)) return s;
          return { ...s, branchId: branchId || undefined, branchName: branchName || undefined };
        }),
      );
      if (supabase && isUuid(staffId)) {
        supabase
          .from('staff_members')
          .update({ branch_id: branchId || '', branch_name: branchName || '' })
          .eq('id', staffId)
          .then(() => {});
      }
    },
    [currentActorRole],
  );

  const saveStaffAccessConfig = useCallback(
    (
      staffId: string,
      patch: {
        permissions?: EffectivePermissions;
        allowedScreens?: string[];
        allowedStations?: string[];
        branchId?: string;
        branchName?: string;
        birthDate?: string;
        name?: string;
        phone?: string;
        jobTitleAr?: string;
        role?: StaffRole;
      },
    ) => {
      setAllStaff((prev) =>
        prev.map((s) => {
          if (s.id !== staffId) return s;
          if (!canActorManageStaff(currentActorRole, s.role)) return s;
          if (patch.role && !canActorManageStaff(currentActorRole, patch.role)) return s;

          const nextPerms: EffectivePermissions = patch.permissions
            ? { ...patch.permissions }
            : { ...s.permissions };
          if (!isSuperAdmin && activeStaffUser && activeStaffUser.role !== 'owner') {
            (Object.keys(nextPerms) as Array<keyof EffectivePermissions>).forEach((k) => {
              if (!activeStaffUser.permissions[k]) {
                nextPerms[k] = false;
              }
            });
          }

          const nextScreens = patch.allowedScreens ?? s.allowedScreens;
          const nextStations =
            patch.allowedStations ??
            Array.from(
              new Set(
                nextScreens
                  .filter((k) => k.startsWith('station:'))
                  .map((k) => k.replace('station:', '')),
              ),
            );

          const updated: StaffMember = {
            ...s,
            permissions: nextPerms,
            allowedScreens: nextScreens,
            allowedStations: nextStations,
            branchId: patch.branchId !== undefined ? patch.branchId || undefined : s.branchId,
            branchName: patch.branchName !== undefined ? patch.branchName || undefined : s.branchName,
            birthDate: patch.birthDate !== undefined ? patch.birthDate || undefined : s.birthDate,
            name: patch.name !== undefined ? patch.name : s.name,
            phone: patch.phone !== undefined ? patch.phone : s.phone,
            jobTitleAr: patch.jobTitleAr !== undefined ? patch.jobTitleAr : s.jobTitleAr,
            role: patch.role !== undefined ? patch.role : s.role,
          };

          if (supabase && isUuid(staffId)) {
            const basePatch: Record<string, any> = {
              effective_permissions: updated.permissions,
              allowed_screens: updated.allowedScreens,
              allowed_stations: updated.allowedStations,
              name: updated.name,
              phone: updated.phone,
              job_title_name: updated.jobTitleAr,
              role: updated.role,
            };
            const extPatch: Record<string, any> = {
              ...basePatch,
              branch_id: updated.branchId || '',
              branch_name: updated.branchName || '',
              birth_date: updated.birthDate || '',
            };
            supabase
              .from('staff_members')
              .update(extPatch)
              .eq('id', staffId)
              .then(({ error }) => {
                if (
                  error &&
                  (error.code === 'PGRST204' ||
                    error.code === '42703' ||
                    (error.message || '').toLowerCase().includes('column'))
                ) {
                  void supabase!.from('staff_members').update(basePatch).eq('id', staffId);
                }
              });
          }
          return updated;
        }),
      );
    },
    [activeStaffUser, currentActorRole, isSuperAdmin],
  );

  const toggleStaffSuspension = useCallback(
    (staffId: string) => {
      setAllStaff((prev) =>
        prev.map((s) => {
          if (s.id !== staffId) return s;
          if (!canActorManageStaff(currentActorRole, s.role)) return s;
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
    },
    [currentActorRole],
  );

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
      gender?: 'male' | 'female' | '';
      ageGroup?: string;
      address?: string;
      birthDate?: string;
      branchId?: string;
      branchName?: string;
    }): Promise<CustomerProfile | null> => {
      const cleanPhone = input.phone.trim();
      if (!cleanPhone) return null;

      let mapped: CustomerProfile | null = null;
      if (supabase && isUuid(input.restaurantId)) {
        try {
          let { data, error } = await supabase.rpc('upsert_guest_customer', {
            p_rest_id: input.restaurantId,
            p_full_name: input.fullName.trim(),
            p_phone: cleanPhone,
            p_preferred_order_type: input.preferredOrderType,
            p_address: input.address?.trim() || '',
            p_increment_orders: false,
            p_birth_date: input.birthDate || '',
            p_branch_id: input.branchId || '',
            p_branch_name: input.branchName || '',
            p_gender: input.gender || '',
            p_age_group: input.ageGroup || '',
          });
          if (error) {
            const retry11 = await supabase.rpc('upsert_guest_customer', {
              p_rest_id: input.restaurantId,
              p_full_name: input.fullName.trim(),
              p_phone: cleanPhone,
              p_preferred_order_type: input.preferredOrderType,
              p_address: input.address?.trim() || '',
              p_increment_orders: false,
              p_birth_date: input.birthDate || '',
              p_branch_id: input.branchId || '',
              p_branch_name: input.branchName || '',
            });
            if (retry11.error) {
              const retryBase = await supabase.rpc('upsert_guest_customer', {
                p_rest_id: input.restaurantId,
                p_full_name: input.fullName.trim(),
                p_phone: cleanPhone,
                p_preferred_order_type: input.preferredOrderType,
                p_address: input.address?.trim() || '',
                p_increment_orders: false,
              });
              data = retryBase.data;
            } else {
              data = retry11.data;
            }
          }
          const row = Array.isArray(data) ? data[0] : data;
          if (row?.id) {
            mapped = {
              id: row.id,
              restaurantId: row.restaurant_id,
              fullName: row.full_name,
              phone: row.phone,
              gender: (row.gender === 'male' || row.gender === 'female' ? row.gender : input.gender || '') as CustomerProfile['gender'],
              ageGroup: row.age_group || input.ageGroup || undefined,
              preferredOrderType: row.preferred_order_type || input.preferredOrderType,
              branchId: row.branch_id || input.branchId,
              branchName: row.branch_name || input.branchName,
              address: row.address || '',
              birthDate: row.birth_date || input.birthDate || undefined,
              totalOrders: Number(row.total_orders || 0),
              dineInCount: Number(row.dine_in_count || 0),
              pickupCount: Number(row.pickup_count || 0),
              deliveryCount: Number(row.delivery_count || 0),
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
              gender: input.gender || existing.gender || '',
              ageGroup: input.ageGroup || existing.ageGroup,
              branchId: input.branchId || existing.branchId,
              branchName: input.branchName || existing.branchName,
              address: input.address?.trim() || existing.address,
              birthDate: input.birthDate || existing.birthDate,
              lastVisitAt: new Date().toISOString(),
            }
          : {
              id: `cust_${Date.now()}`,
              restaurantId: input.restaurantId,
              fullName: input.fullName.trim(),
              phone: cleanPhone,
              gender: input.gender || '',
              ageGroup: input.ageGroup || undefined,
              preferredOrderType: input.preferredOrderType,
              branchId: input.branchId,
              branchName: input.branchName,
              address: input.address?.trim() || '',
              birthDate: input.birthDate || undefined,
              totalOrders: 0,
              dineInCount: 0,
              pickupCount: 0,
              deliveryCount: 0,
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
    async (
      restaurantId: string,
      phone: string,
      sessionToken?: string,
    ): Promise<CustomerProfile | null> => {
      const cleanPhone = phone.trim();
      if (!cleanPhone) return null;

      if (supabase && isUuid(restaurantId)) {
        if (!sessionToken) {
          return null;
        }
        try {
          const secured = await supabase.rpc('guest_lookup_profile', {
            p_rest_id: restaurantId,
            p_phone: cleanPhone,
            p_session_token: sessionToken,
          });
          const row = !secured.error
            ? ((Array.isArray(secured.data) ? secured.data[0] : secured.data) || null)
            : null;

          if (row && (row.id || row.full_name !== undefined)) {
            const profile: CustomerProfile = {
              id: row.id || `guest_${cleanPhone.replace(/\D/g, '')}`,
              restaurantId: row.restaurant_id || restaurantId,
              fullName: row.full_name || '',
              // guest_lookup_profile intentionally omits phone echo; keep locally entered value
              phone: row.phone || cleanPhone,
              gender: row.gender === 'male' || row.gender === 'female' ? row.gender : '',
              ageGroup: row.age_group || undefined,
              preferredOrderType: row.preferred_order_type || 'dine_in',
              branchId: row.branch_id || undefined,
              branchName: row.branch_name || undefined,
              address: row.address || '',
              birthDate: row.birth_date || undefined,
              totalOrders: Number(row.total_orders || 0),
              dineInCount: Number(row.dine_in_count || 0),
              pickupCount: Number(row.pickup_count || 0),
              deliveryCount: Number(row.delivery_count || 0),
              firstOrderDiscountUsed: Boolean(row.first_order_discount_used),
              favoriteItemIds: Array.isArray(row.favorite_item_ids) ? row.favorite_item_ids : [],
              lastOrderItems: Array.isArray(row.last_order_items) ? row.last_order_items : [],
              lastVisitAt: row.last_visit_at || new Date().toISOString(),
              createdAt: new Date().toISOString(),
            };
            if (row.id) {
              setAllCustomers((prev) => {
                const exists = prev.some((c) => c.id === profile.id);
                return exists ? prev.map((c) => (c.id === profile.id ? profile : c)) : [profile, ...prev];
              });
            }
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
        const baseInsert = {
          id: created.id,
          restaurant_id: activeRestaurant.id,
          title: created.titleAr,
          title_en: created.titleEn,
          subtitle: created.subtitleAr,
          subtitle_en: encodeOfferSubtitleMeta(created.subtitleEn, created),
          placement: toDbOfferPlacement(created.placement),
          animation: created.animation,
          bg_color: created.bgColor,
          text_color: created.textColor,
          promo_code: created.promoCode || '',
          discount_percent: created.discountPercent || 0,
          is_active: created.isActive,
          sort_order: created.sortOrder,
        };
        supabase
          .from('menu_offers')
          .insert({
            ...baseInsert,
            target_phone: created.targetPhone || '',
            package_price_per_person: created.packagePricePerPerson ?? null,
            ask_preferred_date: Boolean(created.askPreferredDate),
          })
          .then(({ error }) => {
            if (
              error &&
              (error.code === 'PGRST204' ||
                error.code === '42703' ||
                (error.message || '').toLowerCase().includes('column'))
            ) {
              void supabase!.from('menu_offers').insert(baseInsert);
            }
            broadcastCatalogPulse(activeRestaurant.id, 'offer_added');
          });
      }
      return created;
    },
    [activeRestaurant.id, broadcastCatalogPulse, menuOffers.length],
  );

  const toggleMenuOffer = useCallback((offerId: string) => {
    setAllMenuOffers((prev) =>
      prev.map((o) => {
        if (o.id !== offerId) return o;
        const next = !o.isActive;
        if (supabase && isUuid(offerId)) {
          supabase.from('menu_offers').update({ is_active: next }).eq('id', offerId).then(() => {
            broadcastCatalogPulse(activeRestaurantIdRef.current, 'offer_toggled');
          });
        }
        return { ...o, isActive: next };
      }),
    );
  }, [broadcastCatalogPulse]);

  const deleteMenuOffer = useCallback((offerId: string) => {
    setAllMenuOffers((prev) => prev.filter((o) => o.id !== offerId));
    if (supabase && isUuid(offerId)) {
      supabase.from('menu_offers').delete().eq('id', offerId).then(() => {
        broadcastCatalogPulse(activeRestaurantIdRef.current, 'offer_deleted');
      });
    }
  }, [broadcastCatalogPulse]);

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
      const currentBranch =
        activeRestaurant.branches?.find((b) => b.id === activeRestaurant.activeBranchId) ||
        activeRestaurant.branches?.[0];
      const created: WorkShiftRecord = {
        id,
        restaurantId: activeRestaurant.id,
        branchId: currentBranch?.id,
        branchName: currentBranch ? (lang === 'en' ? currentBranch.nameEn : currentBranch.nameAr) : undefined,
        cashierName: input.cashierName.trim() || 'كاشير',
        slotName: input.slotName.trim() || 'الوردية الحالية',
        openingFloat: opening,
        cashSales: 0,
        visaSales: 0,
        expensesTotal: 0,
        drawerDiffTotal: 0,
        expectedCash: opening,
        netCashToRemit: opening,
        status: 'open',
        startedAt: new Date().toISOString(),
      };
      allShiftsRef.current = [created, ...allShiftsRef.current];
      setAllShifts((prev) => [created, ...prev]);
      queueAndSync('manage_shift', activeRestaurant.id, { shift: created, expense: null }, created.id);
      return created;
    },
    [activeRestaurant.activeBranchId, activeRestaurant.branches, activeRestaurant.id, lang, queueAndSync],
  );

  const closeShift = useCallback(
    (shiftId: string, actualCash: number) => {
      const cleanActual = Math.max(0, Number(actualCash) || 0);
      const targetShift = allShiftsRef.current.find((sh) => sh.id === shiftId);
      if (!targetShift) return;
      const expected = Number((targetShift.openingFloat + targetShift.cashSales - targetShift.expensesTotal).toFixed(2));
      const variance = Number((cleanActual - expected).toFixed(2));
      const endedAt = new Date().toISOString();
      const updatedShift: WorkShiftRecord = {
        ...targetShift,
        expectedCash: expected,
        netCashToRemit: expected,
        actualCash: cleanActual,
        variance,
        status: 'closed',
        endedAt,
        lastCountedAt: endedAt,
      };
      allShiftsRef.current = allShiftsRef.current.map((sh) => (sh.id === shiftId ? updatedShift : sh));
      setAllShifts((prev) => prev.map((sh) => (sh.id === shiftId ? updatedShift : sh)));
      queueAndSync('manage_shift', updatedShift.restaurantId, { shift: updatedShift, expense: null }, updatedShift.id);

      const restCur =
        restaurants.find((r) => r.id === updatedShift.restaurantId)?.currency || activeRestaurant.currency || 'ج.م';
      void dispatchTelegramEvent({
        restaurantId: updatedShift.restaurantId,
        staffId: activeStaffUserIdRef.current,
        eventType: 'shift_closed_variance',
        branchId: updatedShift.branchId || '',
        refId: updatedShift.id,
        titleAr: `تقفيل وردية: ${updatedShift.slotName}`,
        bodyAr: `الكاشير: ${updatedShift.cashierName}`,
        extraLines: [
          `مبيعات الكاش: ${updatedShift.cashSales.toFixed(2)} ${restCur}`,
          `مبيعات الفيزا: ${updatedShift.visaSales.toFixed(2)} ${restCur}`,
          `المتوقع بالدرج: ${expected.toFixed(2)} ${restCur}`,
          `الفعلي المعدود: ${cleanActual.toFixed(2)} ${restCur}`,
          `الفارق (العجز/الزيادة): ${variance >= 0 ? '+' : ''}${variance.toFixed(2)} ${restCur}`,
        ],
        dedupeKey: `shift_close_${updatedShift.id}`,
      });
    },
    [activeRestaurant.currency, queueAndSync, restaurants],
  );

  const updateShiftOpeningFloat = useCallback(
    (shiftId: string, newFloat: number, _actorName: string) => {
      const cleanFloat = Math.max(0, Number(newFloat) || 0);
      const targetShift = allShiftsRef.current.find((sh) => sh.id === shiftId);
      if (!targetShift) return;
      const expected = Number((cleanFloat + targetShift.cashSales - targetShift.expensesTotal).toFixed(2));
      const updatedShift: WorkShiftRecord = {
        ...targetShift,
        openingFloat: cleanFloat,
        expectedCash: expected,
        netCashToRemit: expected,
      };
      allShiftsRef.current = allShiftsRef.current.map((sh) => (sh.id === shiftId ? updatedShift : sh));
      setAllShifts((prev) => prev.map((sh) => (sh.id === shiftId ? updatedShift : sh)));
      queueAndSync('manage_shift', updatedShift.restaurantId, { shift: updatedShift, expense: null }, updatedShift.id);
    },
    [queueAndSync],
  );

  const addDrawerExpense = useCallback(
    (input: { shiftId: string; cashierName: string; amount: number; description: string; note?: string }) => {
      const amount = Math.max(0, Number(input.amount) || 0);
      if (amount <= 0 || !input.description.trim()) return null;
      const id = isUuid(activeRestaurant.id) ? generateUuid() : `exp_${Date.now()}`;
      const shiftObj = allShiftsRef.current.find((s) => s.id === input.shiftId);
      const currentBranchId =
        shiftObj?.branchId ||
        activeRestaurant.activeBranchId ||
        activeRestaurant.branches?.[0]?.id;
      const created: DrawerExpense = {
        id,
        restaurantId: activeRestaurant.id,
        branchId: currentBranchId,
        shiftId: input.shiftId,
        cashierName: input.cashierName.trim() || 'كاشير',
        amount,
        description: input.description.trim(),
        note: input.note?.trim() || '',
        createdAt: new Date().toISOString(),
      };
      setAllDrawerExpenses((prev) => [created, ...prev]);
      if (shiftObj) {
        const nextExpenses = Number((shiftObj.expensesTotal + amount).toFixed(2));
        const nextExpected = Number((shiftObj.openingFloat + shiftObj.cashSales - nextExpenses).toFixed(2));
        const updatedShift: WorkShiftRecord = {
          ...shiftObj,
          expensesTotal: nextExpenses,
          expectedCash: nextExpected,
          netCashToRemit: nextExpected,
        };
        allShiftsRef.current = allShiftsRef.current.map((sh) => (sh.id === input.shiftId ? updatedShift : sh));
        setAllShifts((prev) => prev.map((sh) => (sh.id === input.shiftId ? updatedShift : sh)));
        queueAndSync(
          'manage_shift',
          activeRestaurant.id,
          { shift: updatedShift, expense: created },
          `${updatedShift.id}_${created.id}`,
        );
      }
      return created;
    },
    [activeRestaurant.activeBranchId, activeRestaurant.branches, activeRestaurant.id, queueAndSync],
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
          guestName: entry.guestName?.trim() || undefined,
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

      const resolvedBranch =
        (input.branchId
          ? rest.branches?.find((b) => b.id === input.branchId)
          : rest.branches?.find((b) => b.id === rest.activeBranchId)) || rest.branches?.[0];
      const resolvedBranchId = input.branchId || resolvedBranch?.id;
      const resolvedBranchName =
        input.branchName || (resolvedBranch ? (lang === 'en' ? resolvedBranch.nameEn : resolvedBranch.nameAr) : undefined);

      const openShiftForRest =
        allShifts.find(
          (sh) =>
            sh.restaurantId === rest.id &&
            sh.status === 'open' &&
            resolvedBranchId &&
            sh.branchId === resolvedBranchId,
        ) ||
        allShifts.find((sh) => sh.restaurantId === rest.id && sh.status === 'open' && !sh.branchId) ||
        allShifts.find((sh) => sh.restaurantId === rest.id && sh.status === 'open');

      const nowIso = new Date().toISOString();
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
        auditLogs: [],
        createdAt: nowIso,
      };

      markLocallyEmitted(`ord_${orderId}`);
      setAllOrders((prev) => [newOrder, ...prev]);

      const isStaffOrOwnerActor = Boolean(activeStaffUserIdRef.current || authUserIdRef.current);

      // Automatically turn matching table to Occupied (Orange)
      if (input.orderType === 'dine_in' && input.tableNumber) {
        const matchedTable = allTablesRef.current.find(
          (t) =>
            t.restaurantId === rest.id &&
            t.tableNumber.trim().toLowerCase() === input.tableNumber!.trim().toLowerCase(),
        );
        if (matchedTable && matchedTable.status === 'empty') {
          setAllTables((prev) =>
            prev.map((t) =>
              t.id === matchedTable.id ? { ...t, status: 'occupied', occupiedSince: nowIso } : t,
            ),
          );
          if (isStaffOrOwnerActor) {
            queueAndSync(
              'update_table_status',
              rest.id,
              {
                tableId: matchedTable.id,
                status: 'occupied',
                occupiedSince: nowIso,
              },
              matchedTable.id,
            );
          }
        }
      }

      // Emit station-scoped + cashier alerts
      const uniqueStations = Array.from(new Set(orderItems.map((i) => i.stationKey)));
      if (uniqueStations.length > 0) {
        emitNotification({
          restaurantId: rest.id,
          category: 'new_order',
          targetRoles: ['kitchen', 'bar', 'pastry', 'station_staff', 'cashier', 'general_manager', 'manager', 'owner'],
          targetStations: uniqueStations,
          targetTableNumbers: newOrder.tableNumber ? [newOrder.tableNumber] : undefined,
          titleAr: `طلب جديد #${newOrder.orderNumber}${newOrder.tableNumber ? ` · طاولة ${newOrder.tableNumber}` : ''}`,
          titleEn: `New Order #${newOrder.orderNumber}${newOrder.tableNumber ? ` · Table ${newOrder.tableNumber}` : ''}`,
          bodyAr: `${orderItems.length} أصناف · ${newOrder.customerName}`,
          bodyEn: `${orderItems.length} items · ${newOrder.customerName}`,
          severity: 'urgent',
        });
      }

      // Save customer snapshot & last order items for 1-click Reorder Last Order + per-channel counts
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
                    gender: input.customerGender || c.gender || '',
                    ageGroup: input.customerAgeGroup || c.ageGroup,
                    preferredOrderType: newOrder.orderType,
                    branchId: resolvedBranchId || c.branchId,
                    branchName: resolvedBranchName || c.branchName,
                    address: newOrder.deliveryAddress || c.address,
                    totalOrders: c.totalOrders + 1,
                    dineInCount: (c.dineInCount || 0) + (newOrder.orderType === 'dine_in' ? 1 : 0),
                    pickupCount: (c.pickupCount || 0) + (newOrder.orderType === 'pickup' ? 1 : 0),
                    deliveryCount: (c.deliveryCount || 0) + (newOrder.orderType === 'delivery' ? 1 : 0),
                    firstOrderDiscountUsed: true,
                    lastOrderItems: orderSnapshots,
                    lastVisitAt: nowIso,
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
              gender: input.customerGender || '',
              ageGroup: input.customerAgeGroup || undefined,
              preferredOrderType: newOrder.orderType,
              branchId: resolvedBranchId,
              branchName: resolvedBranchName,
              address: newOrder.deliveryAddress || '',
              totalOrders: 1,
              dineInCount: newOrder.orderType === 'dine_in' ? 1 : 0,
              pickupCount: newOrder.orderType === 'pickup' ? 1 : 0,
              deliveryCount: newOrder.orderType === 'delivery' ? 1 : 0,
              firstOrderDiscountUsed: true,
              favoriteItemIds: [],
              lastOrderItems: orderSnapshots,
              lastVisitAt: nowIso,
              createdAt: nowIso,
            },
            ...prev,
          ];
        });
      }

      if (supabase && isUuid(rest.id)) {
        queueAndSync(
          isStaffOrOwnerActor ? 'upsert_order' : 'guest_submit_order',
          rest.id,
          newOrder,
          newOrder.id,
        );
        if (!isStaffOrOwnerActor) {
          broadcastCloudPulse(rest.id, 'guest_order');
        }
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
              p_birth_date: '',
              p_branch_id: resolvedBranchId || '',
              p_branch_name: resolvedBranchName || '',
              p_gender: input.customerGender || '',
              p_age_group: input.customerAgeGroup || '',
            })
            .then(({ error }) => {
              if (error) {
                void supabase!.rpc('upsert_guest_customer', {
                  p_rest_id: rest.id,
                  p_full_name: newOrder.customerName,
                  p_phone: cleanCustPhone,
                  p_preferred_order_type: newOrder.orderType,
                  p_address: newOrder.deliveryAddress || '',
                  p_last_order_items: orderSnapshots,
                  p_increment_orders: true,
                });
              }
            });
        }
      }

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

      void dispatchTelegramEvent({
        restaurantId: rest.id,
        staffId: activeStaffUserIdRef.current,
        eventType: 'new_order',
        branchId: resolvedBranchId || '',
        refId: newOrder.id,
        titleAr: `طلب جديد #${newOrder.orderNumber}${newOrder.tableNumber ? ` · طاولة ${newOrder.tableNumber}` : ''}`,
        bodyAr: `${newOrder.customerName} · ${orderItems.length} أصناف · الإجمالي: ${newOrder.total.toFixed(2)} ${rest.currency}`,
        extraLines: newOrder.notes ? [`ملاحظات: ${newOrder.notes}`] : [],
        dedupeKey: `tg_new_order_${newOrder.id}`,
      });

      return newOrder;
    },
    [activeRestaurant, allShifts, allStations, broadcastCloudPulse, emitNotification, enqueueThermalPrintJob, lang, markLocallyEmitted, queueAndSync, restaurants, sendWhatsAppMessage],
  );

  const addItemsToOpenOrder = useCallback(
    async (orderId: string, newEntries: SubmitOrderInput['items'], actorName: string): Promise<Order | null> => {
      const targetOrder = allOrdersRef.current.find((o) => o.id === orderId);
      if (!targetOrder || targetOrder.status === 'completed' || targetOrder.status === 'cancelled' || newEntries.length === 0) {
        return null;
      }
      const rest = restaurants.find((r) => r.id === targetOrder.restaurantId) || activeRestaurant;
      const restStations = allStations.filter((s) => s.restaurantId === rest.id);
      const addedItems: OrderItem[] = newEntries.map((entry, idx) => {
        const st = restStations.find((s) => s.stationKey === entry.menuItem.stationKey);
        return {
          id: isUuid(rest.id) ? generateUuid() : `oi_add_${Date.now()}_${idx}`,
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
          guestName: entry.guestName?.trim() || targetOrder.customerName,
          stationKey: entry.menuItem.stationKey,
          stationNameAr: st?.nameAr || 'المطبخ الرئيسي',
          stationNameEn: st?.nameEn || 'Main Kitchen',
          prepState: 'pending',
          updatedByName: actorName,
        };
      });

      const mergedItems = [...targetOrder.items, ...addedItems];
      const subtotal = mergedItems.reduce((sum, i) => sum + i.lineTotal, 0);
      const discountAmount = Math.min(subtotal, targetOrder.discountAmount || 0);
      const discountedBase = Math.max(0, subtotal - discountAmount);
      const serviceCharge =
        targetOrder.orderType === 'dine_in'
          ? Number(((discountedBase * rest.serviceCharge) / 100).toFixed(2))
          : 0;
      const taxAmount = Number(((discountedBase * rest.taxRate) / 100).toFixed(2));
      const total = Number((discountedBase + serviceCharge + taxAmount).toFixed(2));
      const auditEntry: OrderAuditEntry = {
        at: new Date().toISOString(),
        actor: actorName,
        action: 'add_items',
        reason: `+${addedItems.length} items added`,
      };
      const updatedOrder: Order = {
        ...targetOrder,
        items: mergedItems,
        subtotal,
        serviceCharge,
        taxAmount,
        total,
        status: targetOrder.status === 'pending' ? 'preparing' : targetOrder.status,
        auditLogs: [...(targetOrder.auditLogs || []), auditEntry],
      };

      setAllOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
      queueAndSync('upsert_order', rest.id, updatedOrder, orderId);

      const addedStations = Array.from(new Set(addedItems.map((i) => i.stationKey)));
      emitNotification({
        restaurantId: rest.id,
        category: 'new_order',
        targetRoles: ['kitchen', 'bar', 'pastry', 'station_staff', 'cashier'],
        targetStations: addedStations,
        targetTableNumbers: updatedOrder.tableNumber ? [updatedOrder.tableNumber] : undefined,
        titleAr: `زيادة طلب #${updatedOrder.orderNumber}${updatedOrder.tableNumber ? ` · طاولة ${updatedOrder.tableNumber}` : ''}`,
        titleEn: `Added Items #${updatedOrder.orderNumber}${updatedOrder.tableNumber ? ` · Table ${updatedOrder.tableNumber}` : ''}`,
        bodyAr: `+${addedItems.length} أصناف بواسطة ${actorName}`,
        bodyEn: `+${addedItems.length} items added by ${actorName}`,
        severity: 'urgent',
      });

      return updatedOrder;
    },
    [activeRestaurant, allStations, emitNotification, queueAndSync, restaurants],
  );

  const editOpenOrderWithReason = useCallback(
    (
      orderId: string,
      patch: { items?: OrderItem[]; discountAmount?: number; cancelOrder?: boolean; reason: string; actorName: string },
    ): boolean => {
      const cleanReason = patch.reason.trim();
      if (!cleanReason) return false;
      const targetOrder = allOrdersRef.current.find((o) => o.id === orderId);
      if (!targetOrder || targetOrder.status === 'completed') return false;

      const rest = restaurants.find((r) => r.id === targetOrder.restaurantId) || activeRestaurant;
      const nextItems = patch.items ?? targetOrder.items;
      const subtotal = nextItems.reduce((sum, i) => sum + i.lineTotal, 0);
      const nextDiscount =
        patch.discountAmount !== undefined
          ? Math.min(subtotal, Math.max(0, Number(patch.discountAmount) || 0))
          : Math.min(subtotal, targetOrder.discountAmount || 0);
      const discountedBase = Math.max(0, subtotal - nextDiscount);
      const serviceCharge =
        targetOrder.orderType === 'dine_in'
          ? Number(((discountedBase * rest.serviceCharge) / 100).toFixed(2))
          : 0;
      const taxAmount = Number(((discountedBase * rest.taxRate) / 100).toFixed(2));
      const total = Number((discountedBase + serviceCharge + taxAmount).toFixed(2));

      const nextStatus = patch.cancelOrder || nextItems.length === 0 ? 'cancelled' : targetOrder.status;
      const auditEntry: OrderAuditEntry = {
        at: new Date().toISOString(),
        actor: patch.actorName,
        action: nextStatus === 'cancelled' ? 'cancel' : patch.discountAmount !== undefined ? 'discount' : 'edit',
        reason: cleanReason,
      };
      const updatedOrder: Order = {
        ...targetOrder,
        items: nextItems,
        subtotal,
        serviceCharge,
        taxAmount,
        discountAmount: nextDiscount,
        total,
        status: nextStatus,
        auditLogs: [...(targetOrder.auditLogs || []), auditEntry],
      };

      const remainingAfterUpdate = allOrdersRef.current.map((o) => (o.id === orderId ? updatedOrder : o));
      allOrdersRef.current = remainingAfterUpdate;
      setAllOrders(remainingAfterUpdate);
      queueAndSync('upsert_order', rest.id, updatedOrder, orderId);

      // Free table if order was cancelled and no other open dine-in orders remain on it
      if (nextStatus === 'cancelled' && targetOrder.orderType === 'dine_in' && targetOrder.tableNumber) {
        const stillHasOpen = remainingAfterUpdate.some(
          (o) =>
            o.restaurantId === targetOrder.restaurantId &&
            o.orderType === 'dine_in' &&
            o.status !== 'completed' &&
            o.status !== 'cancelled' &&
            (o.tableNumber || '').trim().toLowerCase() === targetOrder.tableNumber!.trim().toLowerCase(),
        );
        if (!stillHasOpen) {
          const tbl = allTablesRef.current.find(
            (t) =>
              t.restaurantId === targetOrder.restaurantId &&
              t.tableNumber.trim().toLowerCase() === targetOrder.tableNumber!.trim().toLowerCase(),
          );
          if (tbl) {
            updateTableStatus(tbl.id, 'empty');
          }
        }
      }

      emitNotification({
        restaurantId: rest.id,
        category: 'order_edited',
        targetRoles: ['owner', 'general_manager', 'accountant', 'cashier'],
        titleAr: `${nextStatus === 'cancelled' ? 'إلغاء' : 'تعديل'} شيك #${updatedOrder.orderNumber}`,
        titleEn: `Check #${updatedOrder.orderNumber} ${nextStatus === 'cancelled' ? 'Cancelled' : 'Edited'}`,
        bodyAr: `بواسطة ${patch.actorName} — السبب: ${cleanReason}`,
        bodyEn: `By ${patch.actorName} — Reason: ${cleanReason}`,
        severity: 'warning',
      });

      void dispatchTelegramEvent({
        restaurantId: rest.id,
        staffId: activeStaffUserIdRef.current,
        eventType: 'order_edited',
        branchId: updatedOrder.branchId || '',
        refId: updatedOrder.id,
        titleAr: `${nextStatus === 'cancelled' ? 'إلغاء' : 'تعديل'} شيك #${updatedOrder.orderNumber}`,
        bodyAr: `بواسطة: ${patch.actorName} · السبب: ${cleanReason}`,
        extraLines: [`الإجمالي بعد التعديل: ${updatedOrder.total.toFixed(2)} ${rest.currency}`],
        dedupeKey: `tg_edit_${updatedOrder.id}_${auditEntry.at}`,
      });

      return true;
    },
    [activeRestaurant, emitNotification, queueAndSync, restaurants, updateTableStatus],
  );

  const advanceOrderItemPrepState = useCallback(
    (orderId: string, orderItemId: string, nextState: ItemPrepState, actorName: string) => {
      const targetOrder = allOrdersRef.current.find((o) => o.id === orderId);
      if (!targetOrder) return;
      const targetItem = targetOrder.items.find((i) => i.id === orderItemId);
      if (!targetItem) return;

      const updatedItems = targetOrder.items.map((item) =>
        item.id === orderItemId ? { ...item, prepState: nextState, updatedByName: actorName } : item,
      );
      const anyPreparing = updatedItems.some((i) => i.prepState === 'preparing');
      const nextOrderStatus =
        targetOrder.status === 'completed' || targetOrder.status === 'cancelled'
          ? targetOrder.status
          : anyPreparing || updatedItems.some((i) => i.prepState === 'ready')
            ? 'preparing'
            : 'pending';

      const updatedOrder: Order = { ...targetOrder, items: updatedItems, status: nextOrderStatus };
      allOrdersRef.current = allOrdersRef.current.map((o) => (o.id === orderId ? updatedOrder : o));
      setAllOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));

      if (nextState === 'ready' && targetItem.prepState !== 'ready') {
        markLocallyEmitted(`ready_${orderItemId}`);
        emitNotification({
          restaurantId: targetOrder.restaurantId,
          category: 'dish_ready',
          targetRoles: ['captain', 'hall_manager'],
          targetTableNumbers: targetOrder.tableNumber ? [targetOrder.tableNumber] : undefined,
          titleAr: `صنف جاهز للتقديم${targetOrder.tableNumber ? ` · طاولة ${targetOrder.tableNumber}` : ''}`,
          titleEn: `Dish Ready${targetOrder.tableNumber ? ` · Table ${targetOrder.tableNumber}` : ''}`,
          bodyAr: `${targetItem.nameAr} (#${targetOrder.orderNumber}) جاهز الآن من ${actorName}`,
          bodyEn: `${targetItem.nameEn} (#${targetOrder.orderNumber}) ready from ${actorName}`,
          severity: 'warning',
        });
        void dispatchTelegramEvent({
          restaurantId: targetOrder.restaurantId,
          staffId: activeStaffUserIdRef.current,
          eventType: 'dish_ready',
          branchId: targetOrder.branchId || '',
          refId: orderItemId,
          titleAr: `صنف جاهز للتقديم${targetOrder.tableNumber ? ` · طاولة ${targetOrder.tableNumber}` : ''}`,
          bodyAr: `${targetItem.nameAr} (#${targetOrder.orderNumber}) — جاهز من ${actorName}`,
          dedupeKey: `tg_ready_${orderItemId}`,
        });
      }

      queueAndSync(
        'update_order_item_prep',
        targetOrder.restaurantId,
        {
          orderId,
          itemId: orderItemId,
          prepState: nextState,
          actorName,
          nextOrderStatus,
        },
        `${orderId}_${orderItemId}`,
      );
    },
    [emitNotification, markLocallyEmitted, queueAndSync],
  );

  const settleOrder = useCallback(
    (
      orderId: string,
      method: PaymentMethod,
      splitDetails?: { cashAmount?: number; visaAmount?: number; cashReceived?: number; actorName?: string },
    ) => {
      const targetOrder = allOrdersRef.current.find((o) => o.id === orderId);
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

      // 5-EGP Cash Change Rounding Logic (Cashier Drawer Accounting)
      let cashReceived: number | undefined;
      let changeGiven: number | undefined;
      let changeRoundingDiff = 0;
      if (cashPaid > 0 && splitDetails?.cashReceived !== undefined) {
        const tendered = Math.max(cashPaid, Number(splitDetails.cashReceived) || cashPaid);
        const rawChange = Math.max(0, Number((tendered - cashPaid).toFixed(2)));
        const rounded5 = Math.floor(rawChange / 5) * 5;
        cashReceived = tendered;
        changeGiven = rounded5;
        changeRoundingDiff = Number((rawChange - rounded5).toFixed(2));
      }

      const openShiftForRest =
        allShiftsRef.current.find((sh) => sh.id === targetOrder.shiftId && sh.status === 'open') ||
        (targetOrder.branchId
          ? allShiftsRef.current.find(
              (sh) =>
                sh.restaurantId === targetOrder.restaurantId &&
                sh.status === 'open' &&
                sh.branchId === targetOrder.branchId,
            )
          : undefined) ||
        allShiftsRef.current.find((sh) => sh.restaurantId === targetOrder.restaurantId && sh.status === 'open');

      const closedAt = new Date().toISOString();
      const updatedOrder: Order = {
        ...targetOrder,
        status: 'completed',
        paymentMethod: method,
        cashPaidAmount: cashPaid,
        visaPaidAmount: visaPaid,
        cashReceived,
        changeGiven,
        changeRoundingDiff,
        closedAt,
        shiftId: openShiftForRest?.id || targetOrder.shiftId,
        items: targetOrder.items.map((i) => ({ ...i, prepState: 'served' })),
      };

      const nextOrders = allOrdersRef.current.map((o) => (o.id === orderId ? updatedOrder : o));
      allOrdersRef.current = nextOrders;
      setAllOrders(nextOrders);
      queueAndSync('upsert_order', targetOrder.restaurantId, updatedOrder, orderId);

      // Update shift cash & drawer diff synchronously so React 18 batching never skips sync
      if (!wasCompleted && openShiftForRest) {
        const nextCash = Number((openShiftForRest.cashSales + cashPaid).toFixed(2));
        const nextVisa = Number((openShiftForRest.visaSales + visaPaid).toFixed(2));
        const nextDrawerDiff = Number(((openShiftForRest.drawerDiffTotal || 0) + changeRoundingDiff).toFixed(2));
        const nextExpected = Number((openShiftForRest.openingFloat + nextCash - openShiftForRest.expensesTotal).toFixed(2));
        const updatedShift: WorkShiftRecord = {
          ...openShiftForRest,
          cashSales: nextCash,
          visaSales: nextVisa,
          drawerDiffTotal: nextDrawerDiff,
          expectedCash: nextExpected,
          netCashToRemit: nextExpected,
        };
        allShiftsRef.current = allShiftsRef.current.map((sh) => (sh.id === updatedShift.id ? updatedShift : sh));
        setAllShifts((prev) => prev.map((sh) => (sh.id === updatedShift.id ? updatedShift : sh)));
        queueAndSync('manage_shift', targetOrder.restaurantId, { shift: updatedShift, expense: null }, updatedShift.id);
      }

      // Automatically reset table to Green (Empty) when all open dine-in checks for this table are settled
      if (targetOrder.orderType === 'dine_in' && targetOrder.tableNumber) {
        const stillOpenOnTable = nextOrders.some(
          (o) =>
            o.restaurantId === targetOrder.restaurantId &&
            o.orderType === 'dine_in' &&
            o.status !== 'completed' &&
            o.status !== 'cancelled' &&
            (o.tableNumber || '').trim().toLowerCase() === targetOrder.tableNumber!.trim().toLowerCase(),
        );
        if (!stillOpenOnTable) {
          const tbl = allTablesRef.current.find(
            (t) =>
              t.restaurantId === targetOrder.restaurantId &&
              t.tableNumber.trim().toLowerCase() === targetOrder.tableNumber!.trim().toLowerCase(),
          );
          if (tbl) {
            updateTableStatus(tbl.id, 'empty');
            emitNotification({
              restaurantId: targetOrder.restaurantId,
              category: 'table_freed',
              targetRoles: ['host', 'hall_manager'],
              targetHallIds: tbl.hallId ? [tbl.hallId] : undefined,
              targetTableNumbers: [tbl.tableNumber],
              titleAr: `طاولة ${tbl.tableNumber} أصبحت متاحة`,
              titleEn: `Table ${tbl.tableNumber} Now Available`,
              bodyAr: `تم تحصيل الشيك #${targetOrder.orderNumber} وإغلاق الطاولة (${tbl.hallNameAr}).`,
              bodyEn: `Check #${targetOrder.orderNumber} settled (${tbl.hallNameEn}). Ready for seating.`,
              severity: 'info',
            });
          }
        }
      }
    },
    [emitNotification, queueAndSync, updateTableStatus],
  );

  const reopenClosedOrder = useCallback(
    (orderId: string, reason: string, actorName: string): boolean => {
      const cleanReason = reason.trim();
      if (!cleanReason) return false;
      const actor = activeStaffUser;
      const canReopen =
        isSuperAdmin ||
        !actor ||
        actor.role === 'owner' ||
        actor.role === 'general_manager' ||
        actor.role === 'accountant' ||
        actor.permissions.canEditClosedChecks;
      if (!canReopen) return false;

      const targetOrder = allOrdersRef.current.find((o) => o.id === orderId);
      if (!targetOrder || targetOrder.status !== 'completed') return false;

      const auditEntry: OrderAuditEntry = {
        at: new Date().toISOString(),
        actor: actorName,
        action: 'reopen',
        reason: cleanReason,
      };
      const reopenedOrder: Order = {
        ...targetOrder,
        status: 'preparing',
        superAdminUnlocked: true,
        reopenedBy: actorName,
        reopenReason: cleanReason,
        auditLogs: [...(targetOrder.auditLogs || []), auditEntry],
      };

      allOrdersRef.current = allOrdersRef.current.map((o) => (o.id === orderId ? reopenedOrder : o));
      setAllOrders((prev) => prev.map((o) => (o.id === orderId ? reopenedOrder : o)));
      queueAndSync('upsert_order', targetOrder.restaurantId, reopenedOrder, orderId);

      // Reverse previously recorded shift cash, visa, and rounding diff
      if (targetOrder.shiftId) {
        const targetShift = allShiftsRef.current.find((sh) => sh.id === targetOrder.shiftId);
        if (targetShift) {
          const prevCash = Number(targetOrder.cashPaidAmount || 0);
          const prevVisa = Number(targetOrder.visaPaidAmount || 0);
          const prevDiff = Number(targetOrder.changeRoundingDiff || 0);
          const nextCash = Math.max(0, Number((targetShift.cashSales - prevCash).toFixed(2)));
          const nextVisa = Math.max(0, Number((targetShift.visaSales - prevVisa).toFixed(2)));
          const nextDiff = Math.max(0, Number(((targetShift.drawerDiffTotal || 0) - prevDiff).toFixed(2)));
          const nextExpected = Number((targetShift.openingFloat + nextCash - targetShift.expensesTotal).toFixed(2));
          const updatedShift: WorkShiftRecord = {
            ...targetShift,
            cashSales: nextCash,
            visaSales: nextVisa,
            drawerDiffTotal: nextDiff,
            expectedCash: nextExpected,
            netCashToRemit: nextExpected,
          };
          allShiftsRef.current = allShiftsRef.current.map((sh) => (sh.id === updatedShift.id ? updatedShift : sh));
          setAllShifts((prev) => prev.map((sh) => (sh.id === updatedShift.id ? updatedShift : sh)));
          queueAndSync('manage_shift', targetOrder.restaurantId, { shift: updatedShift, expense: null }, updatedShift.id);
        }
      }

      if (targetOrder.orderType === 'dine_in' && targetOrder.tableNumber) {
        const tbl = allTablesRef.current.find(
          (t) =>
            t.restaurantId === targetOrder.restaurantId &&
            t.tableNumber.trim().toLowerCase() === targetOrder.tableNumber!.trim().toLowerCase(),
        );
        if (tbl && tbl.status === 'empty') {
          updateTableStatus(tbl.id, 'occupied');
        }
      }

      emitNotification({
        restaurantId: targetOrder.restaurantId,
        category: 'check_reopened',
        targetRoles: ['owner', 'general_manager', 'accountant', 'cashier'],
        titleAr: `إعادة فتح شيك مغلق #${targetOrder.orderNumber}`,
        titleEn: `Closed Check #${targetOrder.orderNumber} Reopened`,
        bodyAr: `بواسطة ${actorName} — السبب: ${cleanReason}`,
        bodyEn: `By ${actorName} — Reason: ${cleanReason}`,
        severity: 'urgent',
      });

      void dispatchTelegramEvent({
        restaurantId: targetOrder.restaurantId,
        staffId: activeStaffUserIdRef.current,
        eventType: 'order_edited',
        branchId: targetOrder.branchId || '',
        refId: targetOrder.id,
        titleAr: `إعادة فتح شيك مغلق #${targetOrder.orderNumber}`,
        bodyAr: `بواسطة: ${actorName} · السبب: ${cleanReason}`,
        dedupeKey: `tg_reopen_${targetOrder.id}_${auditEntry.at}`,
      });

      return true;
    },
    [activeStaffUser, emitNotification, isSuperAdmin, queueAndSync, updateTableStatus],
  );

  const unlockClosedOrderAsSuperAdmin = useCallback(
    (orderId: string) => {
      if (!isSuperAdmin) return;
      void reopenClosedOrder(orderId, 'Super Admin Override', 'Super Admin');
    },
    [isSuperAdmin, reopenClosedOrder],
  );

  const createServiceCall = useCallback(
    (call: Omit<ServiceCall, 'id' | 'status' | 'createdAt'>) => {
      const id = isUuid(call.restaurantId) ? generateUuid() : `sc_${Date.now()}`;
      markLocallyEmitted(`sc_${id}`);
      const isStaffOrOwnerActor = Boolean(activeStaffUserIdRef.current || authUserIdRef.current);

      setAllServiceCalls((prev) => [
        {
          ...call,
          id,
          status: 'pending',
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);

      const isBillCall = call.callType === 'request_bill_cash' || call.callType === 'request_bill_card';
      if (isBillCall && call.tableNumber) {
        const tbl = allTablesRef.current.find(
          (t) =>
            t.restaurantId === call.restaurantId &&
            t.tableNumber.trim().toLowerCase() === call.tableNumber.trim().toLowerCase(),
        );
        if (tbl) {
          const nowIso = new Date().toISOString();
          setAllTables((prev) =>
            prev.map((t) =>
              t.id === tbl.id ? { ...t, status: 'bill_requested', occupiedSince: t.occupiedSince || nowIso } : t,
            ),
          );
          if (isStaffOrOwnerActor) {
            updateTableStatus(tbl.id, 'bill_requested');
          }
        }
        emitNotification({
          restaurantId: call.restaurantId,
          category: 'bill_requested',
          targetRoles: ['cashier', 'general_manager', 'manager', 'owner'],
          targetTableNumbers: [call.tableNumber],
          titleAr: `طلب شيك (${call.callType === 'request_bill_card' ? 'فيزا' : 'كاش'}) · طاولة ${call.tableNumber}`,
          titleEn: `Check Requested (${call.callType === 'request_bill_card' ? 'Card' : 'Cash'}) · Table ${call.tableNumber}`,
          bodyAr: `${call.guestName} (${call.hallName}) يطلب غلق الحساب وتحصيل الفاتورة.`,
          bodyEn: `${call.guestName} (${call.hallName}) requested the check.`,
          severity: 'urgent',
        });
        void dispatchTelegramEvent({
          restaurantId: call.restaurantId,
          staffId: activeStaffUserIdRef.current,
          eventType: 'bill_requested',
          refId: id,
          titleAr: `طلب شيك (${call.callType === 'request_bill_card' ? 'فيزا' : 'كاش'}) · طاولة ${call.tableNumber}`,
          bodyAr: `${call.guestName} (${call.hallName}) يطلب تحصيل الفاتورة.`,
          dedupeKey: `tg_bill_${id}`,
        });
      } else {
        emitNotification({
          restaurantId: call.restaurantId,
          category: 'service_call',
          targetRoles: ['captain', 'hall_manager'],
          targetTableNumbers: call.tableNumber ? [call.tableNumber] : undefined,
          titleAr: `نداء خدمة · طاولة ${call.tableNumber}`,
          titleEn: `Service Call · Table ${call.tableNumber}`,
          bodyAr: `${call.guestName} (${call.hallName}): ${call.callType}`,
          bodyEn: `${call.guestName} (${call.hallName}): ${call.callType}`,
          severity: 'urgent',
        });
        void dispatchTelegramEvent({
          restaurantId: call.restaurantId,
          staffId: activeStaffUserIdRef.current,
          eventType: 'service_call',
          refId: id,
          titleAr: `نداء خدمة · طاولة ${call.tableNumber}`,
          bodyAr: `${call.guestName} (${call.hallName}) — ${call.callType}`,
          dedupeKey: `tg_call_${id}`,
        });
      }

      if (supabase && isUuid(call.restaurantId)) {
        queueAndSync(
          'guest_service_call',
          call.restaurantId,
          {
            id,
            hallName: call.hallName,
            tableNumber: call.tableNumber,
            guestName: call.guestName,
            callType: call.callType,
          },
          id,
        );
      }
    },
    [emitNotification, markLocallyEmitted, queueAndSync, updateTableStatus],
  );

  const resolveServiceCall = useCallback(
    (callId: string) => {
      const targetCall = allServiceCallsRef.current.find((c) => c.id === callId);
      const restIdForCall = targetCall?.restaurantId || activeRestaurant.id;
      setAllServiceCalls((prev) =>
        prev.map((c) => (c.id === callId ? { ...c, status: 'resolved' } : c)),
      );
      queueAndSync('resolve_service_call', restIdForCall, { callId, status: 'resolved' }, callId);
    },
    [activeRestaurant.id, queueAndSync],
  );

  const togglePlatformPromo = useCallback((promoId: string) => {
    setPlatformPromos((prev) =>
      prev.map((p) => (p.id === promoId ? { ...p, isActive: !p.isActive } : p)),
    );
  }, []);

  // Live multi-device Supabase Realtime subscription (Broadcast + Postgres Changes + Catalog Sync + Wake/Focus)
  useEffect(() => {
    const restId = activeRestaurant.id;
    if (!supabase || !isUuid(restId)) return;

    let debounceTimer: number | null = null;
    let catalogTimer: number | null = null;
    const runWorkspaceRefreshNow = () => {
      if (activeStaffUserIdRef.current) {
        void hydrateStaffWorkspaceRpc(restId, activeStaffUserIdRef.current);
      } else if (authUserIdRef.current) {
        void refreshOwnerOperationalWorkspace(restId);
      }
      if (publicMenuRestIdRef.current === restId) {
        void refreshPublicCatalogByRestId(restId);
      }
    };
    const triggerWorkspaceRefresh = () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(runWorkspaceRefreshNow, 90);
    };
    const triggerCatalogRefresh = () => {
      if (catalogTimer) window.clearTimeout(catalogTimer);
      catalogTimer = window.setTimeout(() => {
        void refreshPublicCatalogByRestId(restId);
      }, 90);
    };

    const channel = supabase
      .channel(`soufra_live_${restId}`, {
        config: {
          broadcast: { self: false },
        },
      })
      .on('broadcast', { event: 'workspace_pulse' }, ({ payload }) => {
        if (payload && payload.senderId === instanceIdRef.current) return;
        triggerWorkspaceRefresh();
      })
      .on('broadcast', { event: 'catalog_pulse' }, ({ payload }) => {
        if (payload && payload.senderId === instanceIdRef.current) return;
        triggerCatalogRefresh();
      })
      .on('broadcast', { event: 'operational_alert' }, ({ payload }) => {
        if (!payload || payload.senderId === instanceIdRef.current) return;
        if (payload.restId === restId && payload.notif) {
          mergeNotificationsIntoState([payload.notif as OperationalNotification]);
        }
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${restId}` },
        triggerWorkspaceRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'order_items', filter: `restaurant_id=eq.${restId}` },
        triggerWorkspaceRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'restaurant_tables', filter: `restaurant_id=eq.${restId}` },
        triggerWorkspaceRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'service_calls', filter: `restaurant_id=eq.${restId}` },
        triggerWorkspaceRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shifts', filter: `restaurant_id=eq.${restId}` },
        triggerWorkspaceRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'drawer_expenses', filter: `restaurant_id=eq.${restId}` },
        triggerWorkspaceRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'operational_notifications', filter: `restaurant_id=eq.${restId}` },
        triggerWorkspaceRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'restaurants', filter: `id=eq.${restId}` },
        triggerCatalogRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'menu_categories', filter: `restaurant_id=eq.${restId}` },
        triggerCatalogRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'menu_items', filter: `restaurant_id=eq.${restId}` },
        triggerCatalogRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'menu_offers', filter: `restaurant_id=eq.${restId}` },
        triggerCatalogRefresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'prep_stations', filter: `restaurant_id=eq.${restId}` },
        triggerCatalogRefresh,
      )
      .subscribe((status) => {
        const subscribed = status === 'SUBSCRIBED';
        if (liveChannelRef.current === channel) {
          liveChannelSubscribedRef.current = subscribed;
        }
        if (subscribed) {
          runWorkspaceRefreshNow();
          void flushSyncOutbox();
        }
      });

    liveChannelRef.current = channel;
    liveChannelRestIdRef.current = restId;
    liveChannelSubscribedRef.current = false;

    const handleWakeSync = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      runWorkspaceRefreshNow();
      void flushSyncOutbox();
    };
    window.addEventListener('focus', handleWakeSync);
    window.addEventListener('online', handleWakeSync);
    document.addEventListener('visibilitychange', handleWakeSync);

    // 4-second visibility-aware background sync safety net for instant cross-screen reliability
    const fastSyncTimer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      runWorkspaceRefreshNow();
    }, 4000);

    // 10-second public guest menu safety net even if browser blocked Realtime socket
    const publicPollTimer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (publicMenuRestIdRef.current === restId) {
        void refreshPublicCatalogByRestId(restId);
      }
    }, 10000);

    return () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      if (catalogTimer) window.clearTimeout(catalogTimer);
      window.clearInterval(fastSyncTimer);
      window.clearInterval(publicPollTimer);
      window.removeEventListener('focus', handleWakeSync);
      window.removeEventListener('online', handleWakeSync);
      document.removeEventListener('visibilitychange', handleWakeSync);
      if (liveChannelRef.current === channel) {
        liveChannelRef.current = null;
        liveChannelRestIdRef.current = '';
        liveChannelSubscribedRef.current = false;
      }
      void supabase?.removeChannel(channel);
    };
  }, [
    activeRestaurant.id,
    flushSyncOutbox,
    hydrateStaffWorkspaceRpc,
    mergeNotificationsIntoState,
    refreshOwnerOperationalWorkspace,
    refreshPublicCatalogByRestId,
  ]);

  const notifications = useMemo(
    () => allNotifications.filter((n) => n.restaurantId === activeRestaurant.id),
    [allNotifications, activeRestaurant.id],
  );

  const allThemes = useMemo<ThemeMeta[]>(() => {
    const overrides = platformConfig.themeOverrides || {};
    const builtinMetas: ThemeMeta[] = MENU_THEMES.map((t) => {
      const ov = overrides[t.id];
      if (!ov) return t;
      return {
        ...t,
        nameAr: ov.nameAr?.trim() ? ov.nameAr : t.nameAr,
        nameEn: ov.nameEn?.trim() ? ov.nameEn : t.nameEn,
        descriptionAr: ov.descriptionAr !== undefined ? ov.descriptionAr : t.descriptionAr,
        descriptionEn: ov.descriptionEn !== undefined ? ov.descriptionEn : t.descriptionEn,
        recommendedColor: ov.recommendedColor || t.recommendedColor,
        isDark: ov.isDark !== undefined ? ov.isDark : t.isDark,
      };
    });

    const customMetas: ThemeMeta[] = customThemes
      .filter((ct) => ct.isActive !== false)
      .map((ct) => ({
        id: ct.id,
        number: ct.number,
        nameAr: ct.nameAr,
        nameEn: ct.nameEn,
        descriptionAr: ct.descriptionAr,
        descriptionEn: ct.descriptionEn,
        recommendedColor: ct.layoutConfig.accentHex,
        bgPreview: ct.layoutConfig.bgHex,
        cardPreview: ct.layoutConfig.cardHex,
        textPreview: ct.layoutConfig.textHex,
        isDark: ct.layoutConfig.isDark,
        isCustom: true,
        customTheme: ct,
      }));

    const byId = new Map<string, ThemeMeta>([
      ...builtinMetas.map((m) => [m.id, m] as const),
      ...customMetas.map((m) => [m.id, m] as const),
    ]);

    const ordered: ThemeMeta[] = [];
    const seen = new Set<string>();
    for (const id of platformConfig.themeOrder) {
      const m = byId.get(id);
      if (m && !seen.has(id)) {
        ordered.push(m);
        seen.add(id);
      }
    }
    for (const m of customMetas) {
      if (!seen.has(m.id)) {
        ordered.push(m);
        seen.add(m.id);
      }
    }
    for (const m of builtinMetas) {
      if (!seen.has(m.id)) {
        ordered.push(m);
        seen.add(m.id);
      }
    }
    return ordered;
  }, [customThemes, platformConfig.themeOrder, platformConfig.themeOverrides]);

  const value: AppContextValue = {
    lang,
    isRtl,
    setLang,
    toggleLang,
    darkMode,
    toggleDarkMode,
    supabaseReady: isSupabaseConfigured,
    isOnline,
    pendingSyncCount,
    forceSyncNow: flushSyncOutbox,
    notifications,
    emitNotification,
    dismissNotification,
    clearAllNotificationsForActor,
    authUserId,
    authEmail,
    authError,
    clearAuthError,
    dbPermissionError,
    clearDbPermissionError,
    isAuthenticated,
    isSuperAdmin,
    isPrimarySuperAdmin,
    isPlatformAdmin,
    platformAdminRole,
    platformAdminProfile,
    hasPlatformPermission,
    refreshPlatformAdminProfile,
    roleMode,
    setRoleMode,
    activeStaffUser,
    staffPortalToken,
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
    customThemes,
    allThemes,
    injectCustomTheme,
    updateCustomTheme,
    deleteCustomTheme,
    updateThemeOverride,
    demoZeroed,
    toggleZeroDemoData,
    restaurants: scopedRestaurants,
    activeRestaurantId,
    setActiveRestaurantId,
    hydrateRestaurantWorkspace,
    activeRestaurant,
    stations,
    halls,
    tables,
    staff,
    categories,
    menuItems,
    publishedCategories,
    publishedMenuItems,
    hasUnpublishedMenuChanges,
    publishMenuChanges,
    discardMenuDraft,
    orders,
    allBranchOrders,
    whatsappMessages,
    printJobs,
    serviceCalls,
    platformPromos,
    customers,
    menuOffers,
    restaurantPromos,
    shifts,
    allBranchShifts,
    drawerExpenses,
    allBranchDrawerExpenses,
    updateRestaurant,
    createRestaurant,
    seedTurnkeyVenueAssets,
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
    updateCategory,
    reorderCategories,
    addMenuItem,
    updateMenuItem,
    reorderMenuItems,
    toggleItemAvailability,
    toggleItemHidden,
    toggleItemBranchAvailability,
    updateItemStation,
    addHall,
    assignCaptainToHallForShift,
    addTable,
    addTablesBatch,
    updateTableQrStyle,
    updateTableStatus,
    addStaffMember,
    updateStaffMember,
    toggleStaffPermission,
    toggleStaffScreen,
    updateStaffBranch,
    saveStaffAccessConfig,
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
    updateShiftOpeningFloat,
    addDrawerExpense,
    submitOrder,
    addItemsToOpenOrder,
    editOpenOrderWithReason,
    advanceOrderItemPrepState,
    settleOrder,
    reopenClosedOrder,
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
