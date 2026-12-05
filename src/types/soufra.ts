import type {
  SalatyUiStyle,
  TigoKnowledgeEntry,
  TygosCmsConfig,
  TygosUnitId,
} from './tygos';

export type AppLang = 'ar' | 'en';

export type BuiltinThemeId =
  | 'theme-1'
  | 'theme-2'
  | 'theme-3'
  | 'theme-4'
  | 'theme-5'
  | 'theme-6'
  | 'theme-7'
  | 'theme-8'
  | 'theme-9'
  | 'theme-10'
  | 'theme-11'
  | 'theme-12'
  | 'theme-13'
  | 'theme-14'
  | 'theme-15'
  | 'theme-16'
  | 'theme-17'
  | 'theme-18'
  | 'theme-19'
  | 'theme-20'
  | 'theme-21'
  | 'theme-22'
  | 'theme-23'
  | 'theme-24'
  | 'theme-25'
  | 'theme-26'
  | 'theme-27'
  | 'theme-28'
  | 'theme-29'
  | 'theme-30'
  | 'theme-31'
  | 'theme-32'
  | 'theme-33'
  | 'theme-34'
  | 'theme-35'
  | 'theme-36'
  | 'theme-37'
  | 'theme-38'
  | 'theme-39'
  | 'theme-40'
  | 'theme-41'
  | 'theme-42'
  | 'theme-43'
  | 'theme-44'
  | 'theme-45';

export type ThemeId = BuiltinThemeId | string;

export type ThemeCategory =
  | 'drawer-navigation'
  | 'interactive-3d'
  | 'editorial-classic'
  | 'visual-cards'
  | 'compact-express';

export type ThemeDisplayMode = 'static' | 'animated' | '3d-flip';
export type ThemeSurfaceStyle = 'bordered' | 'elevated' | 'flat' | 'glass';
export type ThemeImageShape = 'default' | 'square' | 'circle' | 'tall';
export type ThemeDensityMode = 'compact' | 'comfortable' | 'spacious';

export interface HappyHourConfig {
  enabled: boolean;
  startTime: string;
  endTime: string;
  discountPercent: number;
  labelAr: string;
  labelEn: string;
}

export type CustomThemeArchetype =
  | 'bento_spotlight'
  | 'luxury_atelier'
  | 'editorial_magazine'
  | 'neon_bistro'
  | 'cafe_minimal'
  | 'kiosk_split';

export interface CustomThemeLayoutConfig {
  archetype: CustomThemeArchetype;
  badgeAr: string;
  badgeEn: string;
  bgHex: string;
  cardHex: string;
  accentHex: string;
  textHex: string;
  mutedTextHex?: string;
  borderHex?: string;
  isDark: boolean;
  cardRadius: 'sharp' | 'rounded' | 'pill';
  categoryStyle: 'tabs' | 'pills' | 'side_rail' | 'minimal_underline';
  heroStyle: 'spotlight_banner' | 'crest_header' | 'compact_strip' | 'split_feature';
  showCalories?: boolean;
  showDescription?: boolean;
  showSearch?: boolean;
}

export interface CustomThemeRecord {
  id: string; // e.g. 'custom_<uuid>'
  dbId?: string;
  number: number; // e.g. 12, 13, ...
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  layoutConfig: CustomThemeLayoutConfig;
  cssCode?: string;
  htmlCode?: string;
  isActive: boolean;
  createdAt?: string;
}

export interface ThemeMetaOverride {
  nameAr?: string;
  nameEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  recommendedColor?: string;
  isDark?: boolean;
}

export type MenuColorMode = 'auto' | 'light' | 'dark';
export type OrderType = 'dine_in' | 'delivery' | 'pickup';
export type OrderStatus = 'pending' | 'preparing' | 'completed' | 'cancelled';
export type ItemPrepState = 'pending' | 'preparing' | 'ready' | 'served';
export type PaymentMethod = 'cash' | 'visa' | 'split';

export type StaffRole =
  | 'owner'
  | 'general_manager'
  | 'manager'
  | 'branch_manager'
  | 'accountant'
  | 'hall_manager'
  | 'cashier'
  | 'host'
  | 'kitchen'
  | 'bar'
  | 'pastry'
  | 'captain'
  | 'station_staff';

export type StaffPermissionKey =
  | 'canViewOrders'
  | 'canAddEditTableOrders'
  | 'canEditOpenOrders'
  | 'canApplyInstantDiscount'
  | 'canCancelOpenOrders'
  | 'canSettleChecks'
  | 'canEditClosedChecks'
  | 'canUpdatePrepProgress'
  | 'canManageServiceCalls'
  | 'canPauseItems'
  | 'canEditMenu'
  | 'canManageShifts'
  | 'canAddDrawerExpenses'
  | 'canEditDrawerFloat'
  | 'canViewShiftReports'
  | 'canManageHalls'
  | 'canManageHallAssignments'
  | 'canManageStations'
  | 'canManageCustomers'
  | 'canManageStaff'
  | 'canConfigureOperations';

export type EffectivePermissions = Record<StaffPermissionKey, boolean>;

export interface ThemeColorSet {
  bgHex: string;
  cardHex: string;
  headingHex: string;
  textHex: string;
  accentHex: string;
  borderHex: string;
}

export interface ThemeMeta {
  id: ThemeId;
  number: number;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  recommendedColor: string;
  bgPreview: string;
  cardPreview: string;
  textPreview: string;
  isDark: boolean;
  lightColors?: ThemeColorSet;
  darkColors?: ThemeColorSet;
  category?: ThemeCategory;
  layoutType?: string;
  previewImageKey?: string;
  isFlagship?: boolean;
  isCustom?: boolean;
  customTheme?: CustomThemeRecord;
}

export interface PrepStation {
  id: string;
  restaurantId: string;
  stationKey: string;
  nameAr: string;
  nameEn: string;
  color: string;
  screenType: 'prep' | 'captain' | 'cashier';
  isActive: boolean;
  showPrices: boolean;
  thermalPrintMode: 'auto' | 'manual' | 'off';
  paperWidth: 58 | 80;
  overdueAlertMinutes: number;
  sortOrder: number;
}

export interface DailyHallAssignment {
  id: string;
  date: string; // YYYY-MM-DD
  shiftSlot: string;
  hallId: string; // 'all' or specific Hall.id
  captainId?: string;
  captainName: string;
  branchId?: string;
  tableFrom?: string;
  tableTo?: string;
  tableNumbers?: string[];
  assignedByName?: string;
}

export interface Hall {
  id: string;
  restaurantId: string;
  nameAr: string;
  nameEn: string;
  hallType: 'indoor' | 'outdoor' | 'vip';
  assignedCaptainName?: string;
  sortOrder: number;
}

export interface QrStyleConfig {
  dotStyle: 'rounded' | 'dots' | 'classy-rounded' | 'square';
  cornerStyle: 'extra-rounded' | 'dot' | 'square';
  fgColor: string;
  bgColor: string;
  includeLogo: boolean;
}

export interface RestaurantTable {
  id: string;
  restaurantId: string;
  hallId: string;
  hallNameAr: string;
  hallNameEn: string;
  tableNumber: string;
  seats: number;
  status: 'empty' | 'occupied' | 'bill_requested' | 'overdue';
  occupiedSince?: string;
  assignedCaptainName?: string;
  qrStyle: QrStyleConfig;
}

export interface StaffMember {
  id: string;
  restaurantId: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  birthDate?: string;
  role: StaffRole;
  jobTitleAr: string;
  jobTitleEn: string;
  allowedStations: string[];
  allowedScreens: string[];
  permissions: EffectivePermissions;
  hallId?: string;
  branchId?: string;
  branchName?: string;
  tempPassword?: string;
  inviteCode?: string;
  mustChangePassword?: boolean;
  isActive: boolean;
  suspendedType: '' | 'timed' | 'indefinite';
  suspendedReason?: string;
  lastLoginAt: string;
}

export interface Category {
  id: string;
  restaurantId: string;
  nameAr: string;
  nameEn: string;
  imageUrl?: string;
  stationKey: string;
  sortOrder: number;
}

export interface ItemSize {
  nameAr: string;
  nameEn: string;
  price: number;
}

export interface ItemAddon {
  nameAr: string;
  nameEn: string;
  price: number;
}

export type MediaAspectPreset = 'auto' | '16:9' | '9:16' | '4:5' | '1:1';

export interface DishMediaEntry {
  id: string;
  type: 'image' | 'video';
  url: string;
  aspectPreset?: MediaAspectPreset;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  categoryId: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  basePrice: number;
  originalPrice?: number;
  offerKind?: 'none' | 'percent' | 'fixed' | 'bogo' | 'daily_special';
  offerLabelAr?: string;
  offerLabelEn?: string;
  dailyDealActive?: boolean;
  imageUrl: string;
  mediaGallery?: DishMediaEntry[];
  calories?: number;
  isSpicy: boolean;
  isAvailable: boolean;
  isHidden?: boolean;
  disabledBranchIds?: string[];
  ordersCount: number;
  sizes: ItemSize[];
  addons: ItemAddon[];
  badge: 'none' | 'best_seller' | 'chef_choice' | 'new' | 'bogo';
  stationKey: string;
  sortOrder: number;
}

export interface OrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  nameAr: string;
  nameEn: string;
  sizeName?: string;
  addonNames: string[];
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  notes?: string;
  guestName?: string;
  stationKey: string;
  stationNameAr: string;
  stationNameEn: string;
  prepState: ItemPrepState;
  updatedByName?: string;
}

export interface OrderAuditEntry {
  at: string;
  actor: string;
  action: 'edit' | 'cancel' | 'reopen' | 'discount' | 'add_items';
  reason: string;
}

export interface Order {
  id: string;
  restaurantId: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  orderType: OrderType;
  branchId?: string;
  branchName?: string;
  hallName?: string;
  tableNumber?: string;
  deliveryAddress?: string;
  notes?: string;
  items: OrderItem[];
  subtotal: number;
  serviceCharge: number;
  taxAmount: number;
  discountAmount: number;
  promoCode?: string;
  total: number;
  status: OrderStatus;
  shiftId?: string;
  paymentMethod?: PaymentMethod;
  cashPaidAmount?: number;
  visaPaidAmount?: number;
  cashReceived?: number;
  changeGiven?: number;
  changeRoundingDiff?: number;
  closedAt?: string;
  reopenedBy?: string;
  reopenReason?: string;
  auditLogs?: OrderAuditEntry[];
  superAdminUnlocked?: boolean;
  createdAt: string;
}

export interface CustomerOrderItemSnapshot {
  menuItemId: string;
  nameAr: string;
  nameEn: string;
  quantity: number;
  unitPrice: number;
  sizeName?: string;
  addonNames: string[];
}

export interface CustomerProfile {
  id: string;
  restaurantId: string;
  fullName: string;
  phone: string;
  gender?: 'male' | 'female' | '';
  ageGroup?: string;
  birthDate?: string;
  preferredOrderType: OrderType;
  branchId?: string;
  branchName?: string;
  address: string;
  totalOrders: number;
  dineInCount?: number;
  pickupCount?: number;
  deliveryCount?: number;
  firstOrderDiscountUsed: boolean;
  favoriteItemIds: string[];
  lastOrderItems: CustomerOrderItemSnapshot[];
  lastVisitAt: string;
  createdAt: string;
}

export interface MenuOffer {
  id: string;
  restaurantId: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  placement:
    | 'top'
    | 'above_grid'
    | 'below_grid'
    | 'floating'
    | 'popup_welcome'
    | 'fullscreen_splash'
    | 'in_feed';
  animation: 'static' | 'marquee' | 'orbit' | 'bounce' | 'fade';
  marqueeDirection?: 'auto' | 'rtl' | 'ltr';
  requireSignupCopyFlow?: boolean;
  bgColor: string;
  textColor: string;
  promoCode?: string;
  discountPercent?: number;
  targetPhone?: string;
  packagePricePerPerson?: number;
  askPreferredDate?: boolean;
  backgroundImageUrl?: string;
  backgroundOpacity?: number;
  videoUrl?: string;
  aspectPreset?: MediaAspectPreset;
  ctaLabelAr?: string;
  ctaLabelEn?: string;
  isActive: boolean;
  sortOrder: number;
}

export interface RestaurantPromoCode {
  id: string;
  restaurantId: string;
  code: string;
  promoType: 'percent' | 'fixed' | 'free_delivery' | 'waive_service' | 'bogo';
  value: number;
  minOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface WorkShiftRecord {
  id: string;
  restaurantId: string;
  branchId?: string;
  branchName?: string;
  cashierName: string;
  slotName: string;
  openingFloat: number;
  cashSales: number;
  visaSales: number;
  expensesTotal: number;
  drawerDiffTotal?: number;
  expectedCash: number;
  netCashToRemit?: number;
  actualCash?: number;
  variance?: number;
  status: 'open' | 'closed';
  startedAt: string;
  endedAt?: string;
  lastCountedAt?: string;
}

export interface DrawerExpense {
  id: string;
  restaurantId: string;
  branchId?: string;
  shiftId: string;
  cashierName: string;
  amount: number;
  description: string;
  note?: string;
  createdAt: string;
}

export type WhatsAppProvider = 'wa_link';
export type WhatsAppMessageStatus = 'prepared' | 'opened' | 'copied';
export type WhatsAppMessageType = 'receipt' | 'order_share' | 'menu_link' | 'staff_invite';

export interface WhatsAppConfig {
  provider: WhatsAppProvider;
  sharePhone: string;
  includeOrderLink: boolean;
  includeItemDetails: boolean;
}

export interface WhatsAppMessage {
  id: string;
  restaurantId: string;
  orderId?: string;
  orderNumber?: string;
  provider: WhatsAppProvider;
  direction: 'outbound';
  messageType: WhatsAppMessageType;
  recipientPhone: string;
  recipientName: string;
  body: string;
  shareUrl: string;
  status: WhatsAppMessageStatus;
  sentAt: string;
}

export interface ThermalPrintJob {
  id: string;
  restaurantId: string;
  orderId: string;
  orderNumber: string;
  stationKey: string;
  stationNameAr: string;
  stationNameEn: string;
  transport: 'bluetooth' | 'serial' | 'usb' | 'browser';
  paperWidth: 58 | 80;
  status: 'queued' | 'printed' | 'failed';
  createdAt: string;
  printedAt?: string;
}

export interface ServiceCall {
  id: string;
  restaurantId: string;
  hallName: string;
  tableNumber: string;
  guestName: string;
  callType:
    | 'call_waiter'
    | 'clean_table'
    | 'request_napkins'
    | 'request_bill_cash'
    | 'request_bill_card'
    | 'cutlery_water';
  status: 'pending' | 'acknowledged' | 'resolved';
  createdAt: string;
}

export type FacilityType = 'restaurant' | 'cafe' | 'restaurant_cafe';
export type FacilityPrefix = 'RE' | 'CO' | 'RC';

export interface WorkShiftConfig {
  id: string;
  nameAr: string;
  nameEn: string;
  startTime: string;
  endTime: string;
}

export interface RestaurantBranch {
  id: string;
  restaurantId: string;
  nameAr: string;
  nameEn: string;
  phone: string;
  address: string;
  menuSlug?: string;
  isMain: boolean;
  isActive: boolean;
  shifts?: WorkShiftConfig[];
}

export interface MenuStudioConfig {
  motionStyle: LandingMotionRevealStyle;
  tilt3D: boolean;
  shineEffect: boolean;
  cardRadiusPx: number;
  displayMode?: ThemeDisplayMode;
  surfaceStyle?: ThemeSurfaceStyle;
  imageShape?: ThemeImageShape;
  densityMode?: ThemeDensityMode;
  happyHour?: HappyHourConfig;
}

export interface GadaanaBookletPage {
  id: string;
  nameAr: string;
  nameEn: string;
  imageUrl: string;
  sortOrder: number;
}

export interface GadaanaMenuConfig {
  pages: GadaanaBookletPage[];
  contactPhones: string[];
  whatsappPhone?: string;
  addressAr?: string;
  addressEn?: string;
  bookletSubtitleAr?: string;
  bookletSubtitleEn?: string;
  showTableServiceButton?: boolean;
}

export interface Restaurant {
  id: string;
  ownerId: string;
  ownerName?: string;
  ownerPhone?: string;
  ownerEmail: string;
  ownerBirthDate?: string;
  birthdayNotifyDaysBefore?: number;
  dailyHallAssignments?: DailyHallAssignment[];
  slug: string;
  facilityType: FacilityType;
  facilityPrefix: FacilityPrefix;
  facilitySerial: number;
  facilityCode: string;
  branches: RestaurantBranch[];
  activeBranchId?: string;
  defaultShifts?: WorkShiftConfig[];
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  taglineEn: string;
  whatsappNumber: string;
  logoUrl: string;
  activeTheme: ThemeId;
  primaryColor: string;
  colorMode: MenuColorMode;
  lightThemeColors?: Partial<ThemeColorSet>;
  darkThemeColors?: Partial<ThemeColorSet>;
  menuTypography?: TypographyConfig;
  menuStudio?: MenuStudioConfig;
  gadaanaMenu?: GadaanaMenuConfig;
  menuColumns: 1 | 2 | 3;
  taxRate: number;
  serviceCharge: number;
  tableOverdueMinutes?: number;
  currency: string;
  isOpen: boolean;
  isSuspended: boolean;
  subscribedUnits?: TygosUnitId[];
  salatyUiStyle?: SalatyUiStyle;
  whatsappConfig: WhatsAppConfig;
}

export interface PlatformPromo {
  id: string;
  code: string;
  discountType: 'percent' | 'fixed' | 'free_month';
  discountValue: number;
  descriptionAr: string;
  descriptionEn: string;
  isActive: boolean;
}

export interface NavButtonConfig {
  id: 'landing' | 'admin' | 'kds' | 'menu' | 'superadmin';
  labelAr: string;
  labelEn: string;
  visible: boolean;
}

export interface DashboardTabConfig {
  id:
    | 'analytics'
    | 'cashier_pos'
    | 'captain_floor'
    | 'host_floor'
    | 'accountant_audit'
    | 'customers'
    | 'whatsapp'
    | 'printer'
    | 'stations'
    | 'menu'
    | 'tables_qr'
    | 'staff'
    | 'themes'
    | 'taklefy_cost'
    | 'hesabaty_finance'
    | 'fareeqy_hr'
    | 'amelai_crm'
    | 'kayan_erp'
    | 'alqayed_bi'
    | 'team_chat';
  labelAr: string;
  labelEn: string;
  visible: boolean;
}

export interface LandingSectionConfig {
  id: string;
  labelAr: string;
  labelEn: string;
  navGroup?: 'overview' | 'features' | 'growth';
  visible: boolean;
  backgroundImageUrl?: string;
  backgroundOpacity?: number;
}

export interface LandingOfferBanner {
  id: string;
  badgeAr: string;
  badgeEn: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  promoCode?: string;
  ctaAr: string;
  ctaEn: string;
  isActive: boolean;
}

export interface LandingCustomSection {
  id: string;
  navLabelAr: string;
  navLabelEn: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  highlightAr?: string;
  highlightEn?: string;
  ctaAr?: string;
  ctaEn?: string;
  targetAction?: 'register' | 'menu' | 'staff' | 'contact';
  visible: boolean;
  backgroundImageUrl?: string;
  backgroundOpacity?: number;
}

export interface HeroMediaConfig {
  mode: 'default_sanfor' | 'image' | 'video' | 'hidden';
  imageUrl?: string;
  videoUrl?: string;
  aspectPreset?: MediaAspectPreset;
  captionAr?: string;
  captionEn?: string;
}

export interface LandingSplashPromoConfig {
  enabled: boolean;
  badgeAr: string;
  badgeEn: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  promoCode?: string;
  ctaAr: string;
  ctaEn: string;
  targetAction: 'register' | 'menu' | 'contact';
  backgroundImageUrl?: string;
  backgroundOpacity?: number;
  videoUrl?: string;
  aspectPreset?: MediaAspectPreset;
}

export type SanforKnowledgeScope = 'all' | 'landing' | 'dashboard' | 'menu';

export interface SanforKnowledgeItem {
  id: string;
  questionAr: string;
  questionEn: string;
  keywords: string[];
  answerAr: string;
  answerEn: string;
  quickRepliesAr?: string[];
  quickRepliesEn?: string[];
  scope: SanforKnowledgeScope;
  isActive: boolean;
  createdAt: string;
}

export type TypographyPersonaId =
  | 'heritage'
  | 'luxury'
  | 'modern'
  | 'handmade'
  | 'artistic'
  | 'editorial'
  | 'minimal-tech'
  | 'gallery-classic';

export interface TypographyConfig {
  personaId?: TypographyPersonaId;
  arHeadingFont: string;
  arBodyFont: string;
  enHeadingFont: string;
  enBodyFont: string;
  headingWeight: number;
  bodyWeight: number;
  headingScale: number; // 80..140 percentage
  bodyScale: number; // 85..125 percentage
}

export type LandingLayoutEngine =
  | 'soufra-original'
  | 'lusion-3d'
  | 'spotlight-editorial'
  | 'snellenberg-motion'
  | 'cult-avant'
  | 'shadcn-saas'
  | 'cruip-video'
  | 'magic-bento'
  | 'vercel-saas'
  | 'apple-scroll'
  | 'aceternity-3d'
  | 'eldora-luxury'
  | 'ixartz-modular'
  | 'cairo-atelier'
  | 'noir-film'
  | 'swiss-grid'
  | 'bento-hub';

export type LandingMotionRevealStyle =
  | 'none'
  | 'smooth-up'
  | 'slide-sides'
  | 'zoom-in'
  | 'flip-3d';

export type Hero3DMode = 'auto' | '3d' | 'static';

export type LandingTopNavStyle =
  | 'classic-bar'
  | 'floating-glass'
  | 'centered-brand'
  | 'minimal-split'
  | 'bordered-editorial';

export interface LandingStudioConfig {
  skinId: string;
  layoutEngine: LandingLayoutEngine;
  topNavStyle: LandingTopNavStyle;
  hero3DMode: Hero3DMode;
  motionStyle: LandingMotionRevealStyle;
  tilt3D: boolean;
  shineEffect: boolean;
  smoothScroll: boolean;
  cardRadiusPx: number;
  useCustomColors: boolean;
  activePaletteId?: string;
  lightColors?: Partial<ThemeColorSet>;
  darkColors?: Partial<ThemeColorSet>;
  typography: TypographyConfig;
}

export interface PlatformLayoutConfig {
  platformLogoUrl?: string;
  heroTitleAr: string;
  heroTitleEn: string;
  heroSubtitleAr: string;
  heroSubtitleEn: string;
  ctaPrimaryAr: string;
  ctaPrimaryEn: string;
  heroMedia?: HeroMediaConfig;
  heroBackgroundImageUrl?: string;
  heroBackgroundOpacity?: number;
  landingSplashOffer?: LandingSplashPromoConfig;
  ownerBirthdayNotifyDaysBefore?: number;
  showLandingOffers?: boolean;
  landingOffers?: LandingOfferBanner[];
  landingCustomSections?: LandingCustomSection[];
  landingStudio?: LandingStudioConfig;
  navItems: NavButtonConfig[];
  dashboardTabs: DashboardTabConfig[];
  landingSections: LandingSectionConfig[];
  themeOrder: ThemeId[];
  disabledThemes: ThemeId[];
  themeOverrides?: Record<string, ThemeMetaOverride>;
  sanforKnowledge?: SanforKnowledgeItem[];
  tygosCms?: TygosCmsConfig;
  tigoKnowledge?: TigoKnowledgeEntry[];
  disabledTygosUnits?: TygosUnitId[];
}

export type OperationalNotificationCategory =
  | 'new_order'
  | 'dish_ready'
  | 'service_call'
  | 'bill_requested'
  | 'table_overdue'
  | 'table_freed'
  | 'order_edited'
  | 'check_reopened';

export interface OperationalNotification {
  id: string;
  restaurantId: string;
  category: OperationalNotificationCategory;
  targetRoles: StaffRole[];
  targetStations?: string[];
  targetHallIds?: string[];
  targetTableNumbers?: string[];
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  severity: 'info' | 'warning' | 'urgent';
  createdAt: string;
  dismissedByIds?: string[];
}

export type BranchChatThreadType = 'management' | 'branch_general' | 'direct';

export interface BranchChatThread {
  id: string;
  restaurantId: string;
  branchId: string;
  threadType: BranchChatThreadType;
  titleAr: string;
  titleEn: string;
  directPairKey?: string;
  participantKeys: string[];
  createdByKey: string;
  lastMessagePreview: string;
  lastMessageAt: string;
  createdAt: string;
}

export interface BranchChatMessage {
  id: string;
  threadId: string;
  restaurantId: string;
  branchId: string;
  senderKey: string;
  senderName: string;
  senderRole: string;
  content: string;
  attachmentUrl?: string;
  refLabel?: string;
  reactions: Record<string, string[]>;
  createdAt: string;
  expiresAt?: string;
}

export interface BranchColleague {
  key: string;
  name: string;
  role: string;
  jobTitleAr: string;
  branchId: string;
}

export interface TelegramOwnerAlertPrefs {
  shiftCloseVariance: boolean;
  cancellationsEdits: boolean;
  lowStock: boolean;
  overdueBills: boolean;
  newOrders: boolean;
}

export interface TelegramBindingSummary {
  id: string;
  actorKey: string;
  actorName: string;
  actorRole: string;
  branchId: string;
  telegramUsername: string;
  isVerified: boolean;
  pairingCode?: string | null;
  pairingExpiresAt?: string | null;
}

export interface TelegramBotStatusView {
  isConfigured: boolean;
  botUsername: string;
  maskedToken: string;
  isEnabled: boolean;
  ownerAlertPrefs: TelegramOwnerAlertPrefs;
  activeCashierAlerts: boolean;
  captainShiftAlerts: boolean;
  myBinding?: {
    isVerified: boolean;
    telegramUsername: string;
    pairingCode?: string | null;
    pairingExpiresAt?: string | null;
  } | null;
  bindings: TelegramBindingSummary[];
}
