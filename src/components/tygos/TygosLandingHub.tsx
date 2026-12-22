import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  Calculator,
  Check,
  ChefHat,
  ClipboardCheck,
  Coffee,
  CreditCard,
  FileUp,
  Flame,
  Hotel,
  Landmark,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Moon,
  Play,
  QrCode,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Store,
  Sun,
  TrendingUp,
  Truck,
  UserCheck,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import heroDiningImg from '../../assets/images/tygos_hero_hospitality_1797975611845.jpg';
import prepKitchenImg from '../../assets/images/tygos_prep_kitchen_1797975613454.jpg';
import qrDiningTableImg from '../../assets/images/tygos_qr_dining_table_1797975613333.jpg';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import { DEFAULT_LANDING_STUDIO } from '../../data/landingSkins';
import { buildBilingualFontCssVars } from '../../data/typographyCatalog';
import { createDefaultTygosCms, TYGOS_UNITS_CATALOG } from '../../data/tygosUnits';
import { calculateRecipeTrueCost } from '../../services/tygosEngines';
import { TygosUnitId } from '../../types/tygos';
import type { DashboardTab } from '../dashboard/RestaurantDashboard';
import { TygosBrandLogo } from './TygosBrandLogo';
import { UnitPreviewCard } from './UnitPreviewCard';

interface TygosLandingHubProps {
  drawerOpen: boolean;
  desktopSidebarOpen: boolean;
  onToggleDesktopSidebar: () => void;
  onCloseDrawer: () => void;
  onOpenUnit: (unitId: TygosUnitId) => void;
  onOpenSoufraShowcase: () => void;
  onEnterDemoWorkspace: (tab?: DashboardTab, targetRoute?: 'admin' | 'kds') => void;
  onOpenGlobalSearch: () => void;
  onOpenCostSimulator: () => void;
  onOpenAuditLog: () => void;
  onOpenAuth: (mode: 'signin' | 'register_restaurant' | 'staff_portal', initialUnits?: TygosUnitId[]) => void;
  onOpenWorkspace?: (route: 'admin' | 'superadmin') => void;
}

type HubExplorerMode =
  | 'salaty_floor'
  | 'taklefy_bom'
  | 'hesabaty_vat'
  | 'hospitality_suite'
  | 'alqayed_kpi';

type VenueBlueprintPreset = 'cafe' | 'restaurant' | 'central_kitchen' | 'hotel_pms';

const SAMPLE_FLOOR_TABLES = [
  { id: '1', zone: 'indoor', captainAr: 'أحمد', captainEn: 'Ahmed', status: 'free' as const, seats: 4, check: 0 },
  { id: '2', zone: 'indoor', captainAr: 'أحمد', captainEn: 'Ahmed', status: 'occupied' as const, seats: 4, check: 845 },
  { id: '3', zone: 'indoor', captainAr: 'أحمد', captainEn: 'Ahmed', status: 'reserved' as const, seats: 4, check: 0 },
  { id: '4', zone: 'indoor', captainAr: 'أحمد', captainEn: 'Ahmed', status: 'free' as const, seats: 2, check: 0 },
  { id: '5', zone: 'indoor', captainAr: 'أحمد', captainEn: 'Ahmed', status: 'occupied' as const, seats: 4, check: 1320 },
  { id: '6', zone: 'indoor', captainAr: 'أحمد', captainEn: 'Ahmed', status: 'free' as const, seats: 6, check: 0 },
  { id: '7', zone: 'outdoor', captainAr: 'كريم', captainEn: 'Karim', status: 'occupied' as const, seats: 2, check: 562 },
  { id: '8', zone: 'outdoor', captainAr: 'كريم', captainEn: 'Karim', status: 'reserved' as const, seats: 2, check: 0 },
  { id: '9', zone: 'outdoor', captainAr: 'كريم', captainEn: 'Karim', status: 'occupied' as const, seats: 4, check: 987.5 },
  { id: '10', zone: 'outdoor', captainAr: 'كريم', captainEn: 'Karim', status: 'free' as const, seats: 4, check: 0 },
  { id: '11', zone: 'vip', captainAr: 'سامح', captainEn: 'Sameh', status: 'occupied' as const, seats: 6, check: 2140 },
  { id: '12', zone: 'vip', captainAr: 'سامح', captainEn: 'Sameh', status: 'reserved' as const, seats: 6, check: 0 },
];

const HOURLY_BARS = [
  { labelAr: '١٠ ص', labelEn: '10 AM', val: 420 },
  { labelAr: '١٢ م', labelEn: '12 PM', val: 980 },
  { labelAr: '٢ م', labelEn: '2 PM', val: 1320, peak: true },
  { labelAr: '٤ م', labelEn: '4 PM', val: 860 },
  { labelAr: '٦ م', labelEn: '6 PM', val: 1120 },
  { labelAr: '٨ م', labelEn: '8 PM', val: 1580, peak: true },
  { labelAr: '١٠ م', labelEn: '10 PM', val: 1290 },
  { labelAr: '١٢ ص', labelEn: '12 AM', val: 640 },
];

const UNIT_SIDEBAR_ICONS: Record<TygosUnitId, typeof QrCode> = {
  soufra: QrCode,
  salaty: CreditCard,
  taklefy: Calculator,
  hesabaty: Landmark,
  fareeqy: Users,
  amelai: Sparkles,
  kayan: Layers,
  alqayed: TrendingUp,
};

const PRESET_CONFIGS: Record<
  VenueBlueprintPreset,
  {
    labelAr: string;
    labelEn: string;
    storesAr: string[];
    storesEn: string[];
    screensAr: string[];
    screensEn: string[];
    recipeModeAr: string;
    recipeModeEn: string;
    treasuryAr: string;
    treasuryEn: string;
    extrasAr: string;
    extrasEn: string;
    icon: typeof Coffee;
  }
> = {
  cafe: {
    labelAr: 'كافيه أو منفذ سريع',
    labelEn: 'Cafe or Express',
    storesAr: ['مخزن رئيسي واحد', 'مخزن بار التشغيل'],
    storesEn: ['Single Main Store', 'Bar Operating Store'],
    screensAr: ['الكاشير', 'تحضير المشروبات', 'المنيو الرقمي'],
    screensEn: ['Cashier', 'Barista Station', 'Digital Menu'],
    recipeModeAr: 'تفكيك تلقائي عند البيع',
    recipeModeEn: 'Automatic Backflushing on Sale',
    treasuryAr: 'خزينة درج الكاشير فقط',
    treasuryEn: 'Cashier Drawer Only',
    extrasAr: 'خصم لحظي للخامات مع إخفاء تلقائي للصنف النافد',
    extrasEn: 'Live ingredient deduction with automatic sold-out hiding',
    icon: Coffee,
  },
  restaurant: {
    labelAr: 'مطعم متعدد المحطات',
    labelEn: 'Multi-Station Restaurant',
    storesAr: ['المخزن الرئيسي', 'مخزن المطبخ', 'مخزن المشروبات'],
    storesEn: ['Main Store', 'Kitchen Store', 'Beverage Store'],
    screensAr: ['الكاشير', 'المطبخ', 'الشواية', 'المشروبات', 'الكابتن'],
    screensEn: ['Cashier', 'Kitchen', 'Grill', 'Bar', 'Captain'],
    recipeModeAr: 'وصفات فرعية وتفكيك تلقائي أو أمر إنتاج',
    recipeModeEn: 'Sub-Recipes with Backflush or Batch Production',
    treasuryAr: 'درج الكاشير ثم الخزينة الفرعية',
    treasuryEn: 'Cashier Drawer to Branch Safe',
    extrasAr: 'نطاق طاولات مستقل لكل كابتن مع جرس خدمة الطاولة',
    extrasEn: 'Strict table ranges per captain with guest service bell',
    icon: UtensilsCrossed,
  },
  central_kitchen: {
    labelAr: 'مطبخ تجهيزات وفروع',
    labelEn: 'Prep Kitchen & Branches',
    storesAr: ['المخزن الرئيسي', 'مخزن فرعي', 'مطبخ التجهيزات', 'مخازن التشغيل'],
    storesEn: ['Main Store', 'Sub-Store', 'Prep Kitchen', 'Station Stores'],
    screensAr: ['كافة المحطات', 'بوابة الفروع', 'أوامر التصنيع', 'المشتريات'],
    screensEn: ['All Stations', 'Branch Portal', 'Production Orders', 'Procurement'],
    recipeModeAr: 'أوامر تصنيع يومية بمعامل تصافي',
    recipeModeEn: 'Daily Batch Production Orders with Yield',
    treasuryAr: 'درج ثم خزينة فرعية ثم خزينة رئيسية',
    treasuryEn: 'Drawer to Branch Safe to Main Safe',
    extrasAr: 'طلبيات الإدارات وجرد أعمى ومقارنة النظري بالفعلي',
    extrasEn: 'Department requisitions, blind count, and variance audit',
    icon: Building2,
  },
  hotel_pms: {
    labelAr: 'فندق أو قرية سياحية',
    labelEn: 'Hotel or Resort',
    storesAr: ['المخزن المركزي', 'المطبخ المركزي', 'المطاعم والمقاهي'],
    storesEn: ['Hotel Central Store', 'Main Kitchen', 'Outlets and Cafes'],
    screensAr: ['نقطة البيع الفندقية', 'خدمة الغرف', 'القاعات والفعاليات', 'سلامة الغذاء'],
    screensEn: ['Hotel Cashier', 'Room Service', 'Banquets', 'Food Safety'],
    recipeModeAr: 'وصفات متعددة المستويات وتسعير الفعاليات بالفرد',
    recipeModeEn: 'Multi-Level Recipes and Per-Guest Event Pricing',
    treasuryAr: 'ثلاث خزائن مع ترحيل مباشر على رقم الغرفة',
    treasuryEn: 'Three-Tier Treasury with Direct Room Charge',
    extrasAr: 'تقارير ضيافة قياسية وتتبع الأصول والصيانة الدورية',
    extrasEn: 'Standard hospitality reports, asset tracking, and maintenance',
    icon: Hotel,
  },
};

export const TygosLandingHub: React.FC<TygosLandingHubProps> = ({
  drawerOpen,
  desktopSidebarOpen,
  onToggleDesktopSidebar,
  onCloseDrawer,
  onOpenUnit,
  onOpenSoufraShowcase,
  onEnterDemoWorkspace,
  onOpenGlobalSearch,
  onOpenCostSimulator,
  onOpenAuditLog,
  onOpenAuth,
  onOpenWorkspace,
}) => {
  const {
    lang,
    darkMode,
    toggleLang,
    toggleDarkMode,
    platformConfig,
    isAuthenticated,
    isSuperAdmin,
    authEmail,
    activeRestaurant,
    allThemes,
    signOutSupabase,
  } = useApp();
  const { recipes, inventoryItems, financialSummary } = useTygos();
  const isEn = lang === 'en';
  const ArrowIcon = isEn ? ArrowRight : ArrowLeft;
  const currency = isEn ? activeRestaurant.currency || 'EGP' : 'ج.م';

  const [accountGearOpen, setAccountGearOpen] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<VenueBlueprintPreset>('restaurant');
  const [explorerTab, setExplorerTab] = useState<HubExplorerMode>('salaty_floor');
  const [floorZoneFilter, setFloorZoneFilter] = useState<'all' | 'indoor' | 'outdoor' | 'vip'>('all');
  const [selectedTableId, setSelectedTableId] = useState<string>('2');

  const [auto86StockRemaining, setAuto86StockRemaining] = useState<number>(2);
  const [auto86ChefOverrideCount, setAuto86ChefOverrideCount] = useState<number>(0);

  const [aggBasePrice, setAggBasePrice] = useState<number>(180);
  const [aggCommissionPct, setAggCommissionPct] = useState<number>(22);
  const [aggPackagingCost, setAggPackagingCost] = useState<number>(14);

  const studio = platformConfig.landingStudio || DEFAULT_LANDING_STUDIO;
  const typographyVars = useMemo(
    () => buildBilingualFontCssVars(studio.typography, lang) as React.CSSProperties,
    [studio.typography, lang],
  );
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const defaultCms = useMemo(() => createDefaultTygosCms(), []);
  const cms = useMemo(
    () => ({
      ...defaultCms,
      ...(platformConfig.tygosCms || {}),
    }),
    [defaultCms, platformConfig.tygosCms],
  );

  useEffect(() => {
    const root = canvasRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>('.rouh-reveal'));
    if (targets.length === 0) return;
    if (studio.motionStyle === 'none' || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' },
    );
    targets.forEach((el) => observer.observe(el));
    const timer = window.setTimeout(() => targets.forEach((el) => el.classList.add('is-visible')), 650);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [studio.motionStyle, studio.skinId]);

  const disabledUnits = platformConfig.disabledTygosUnits || [];
  const orderedUnits = useMemo(() => {
    const order = cms.unitOrder?.length
      ? cms.unitOrder
      : (TYGOS_UNITS_CATALOG.map((u) => u.id) as TygosUnitId[]);
    const map = new Map(TYGOS_UNITS_CATALOG.map((u) => [u.id, u]));
    const sorted: typeof TYGOS_UNITS_CATALOG = [];
    for (const id of order) {
      const item = map.get(id);
      if (item && !disabledUnits.includes(item.id)) sorted.push(item);
    }
    for (const u of TYGOS_UNITS_CATALOG) {
      if (!sorted.some((x) => x.id === u.id) && !disabledUnits.includes(u.id)) {
        sorted.push(u);
      }
    }
    return sorted;
  }, [cms.unitOrder, disabledUnits]);

  const activeThemeCount = useMemo(
    () => allThemes.filter((t) => !(platformConfig.disabledThemes || []).includes(t.id)).length || allThemes.length,
    [allThemes, platformConfig.disabledThemes],
  );

  const sampleRecipe = useMemo(() => {
    const first = recipes[0];
    if (!first) return null;
    const cost = calculateRecipeTrueCost(first, inventoryItems);
    return { recipe: first, cost };
  }, [recipes, inventoryItems]);

  const activePreset = PRESET_CONFIGS[selectedPreset];
  const visibleFloorTables = useMemo(
    () =>
      floorZoneFilter === 'all'
        ? SAMPLE_FLOOR_TABLES
        : SAMPLE_FLOOR_TABLES.filter((t) => t.zone === floorZoneFilter),
    [floorZoneFilter],
  );
  const selectedTable =
    SAMPLE_FLOOR_TABLES.find((t) => t.id === selectedTableId) || SAMPLE_FLOOR_TABLES[1];

  const isDishAuto86Blocked = auto86StockRemaining <= 0 && auto86ChefOverrideCount <= 0;
  const recommendedAggPrice = useMemo(() => {
    const netTarget = aggBasePrice + aggPackagingCost;
    const divisor = Math.max(0.25, 1 - aggCommissionPct / 100);
    return Math.ceil(netTarget / divisor);
  }, [aggBasePrice, aggCommissionPct, aggPackagingCost]);

  const scrollToSection = (sectionId: string) => {
    onCloseDrawer();
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const renderSidebarNav = (isDrawer: boolean) => (
    <div className="flex flex-col h-full justify-between gap-4 rounded-2xl bg-[#0F2354] text-[#F5EDE0] p-3.5 border border-[#254185] shadow-xl">
      <div className="space-y-3">
        <div className="p-3 rounded-xl bg-[#081536] border border-[#254185] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <TygosBrandLogo variant="icon" className="w-7 h-7" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#F5EDE0] truncate">
                {isEn ? 'TYGOS Hub' : 'منصة تايجوس'}
              </div>
              <div className="text-[10px] text-[#C9BDA8] truncate">
                {isEn ? 'Hospitality System' : 'منظومة الضيافة الشاملة'}
              </div>
            </div>
          </div>
          {isDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label={isEn ? 'Close Menu' : 'إغلاق القائمة'}
              className="p-1.5 rounded-lg border border-[#254185] text-[#F5EDE0] hover:bg-[#152E6B]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <nav className="space-y-1">
          <div className="px-2.5 pb-1 text-[10px] font-bold text-[#F97316]">
            {isEn ? 'Sections' : 'الأقسام الرئيسية'}
          </div>
          {[
            { id: 'tygos-hero', ar: 'نظرة عامة', en: 'Overview', Icon: Store },
            { id: 'tygos-adaptive', ar: 'التكيّف على مقاس المكان', en: 'Adaptive Setup', Icon: Sliders },
            { id: 'tygos-explorer', ar: 'استكشاف تفاعلي حي', en: 'Live Explorer', Icon: LayoutDashboard },
            { id: 'tygos-units', ar: 'الوحدات الثماني المترابطة', en: 'Eight Connected Units', Icon: Layers },
            { id: 'tygos-onboarding', ar: 'تجهيز المنشأة الكامل', en: 'Turnkey Launch', Icon: FileUp },
          ].map(({ id, ar, en, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => scrollToSection(id)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#EDE3D2] hover:bg-[#152E6B] hover:text-[#F5EDE0] transition-colors text-start"
            >
              <Icon className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
              <span className="truncate">{isEn ? en : ar}</span>
            </button>
          ))}

          <div className="px-2.5 pt-3 pb-1 text-[10px] font-bold text-[#F97316]">
            {isEn ? 'Modules' : 'الوحدات'}
          </div>
          <div className="space-y-0.5 max-h-52 overflow-y-auto pe-0.5">
            {orderedUnits.map((unit) => {
              const Icon = UNIT_SIDEBAR_ICONS[unit.id] || Layers;
              return (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() => {
                    onCloseDrawer();
                    onOpenUnit(unit.id);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-[#D5C9B5] hover:bg-[#152E6B] hover:text-[#F5EDE0] transition-colors text-start"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Icon className="w-3.5 h-3.5 text-[#C9BDA8] shrink-0" />
                    <span className="truncate">{isEn ? unit.nameEn : unit.nameAr}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Sidebar Bottom Controls + Account Gear */}
      <div className="space-y-2 pt-2 border-t border-[#254185]">
        <button
          type="button"
          onClick={() => {
            onCloseDrawer();
            onEnterDemoWorkspace('analytics');
          }}
          className="w-full py-2 px-3 rounded-xl bg-[#F97316] text-[#081536] text-xs font-extrabold flex items-center justify-center gap-2 hover:opacity-95 transition-opacity"
        >
          <Play className="w-3.5 h-3.5 shrink-0" />
          <span>{isEn ? 'Open Live Demo' : 'جرّب النظام مباشرة'}</span>
        </button>

        <div className="rounded-xl bg-[#081536] border border-[#254185] overflow-hidden">
          <button
            type="button"
            onClick={() => setAccountGearOpen((v) => !v)}
            className="w-full p-2.5 flex items-center justify-between gap-2 text-start hover:bg-[#152E6B]/60 transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#F97316]/15 border border-[#F97316]/35 flex items-center justify-center shrink-0">
                <Settings className="w-3.5 h-3.5 text-[#F97316]" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#F5EDE0] truncate">
                  {isAuthenticated
                    ? isEn
                      ? 'My Account & Settings'
                      : 'حسابي والإعدادات'
                    : isEn
                      ? 'Account & Preferences'
                      : 'دخول الحساب والإعدادات'}
                </div>
                <div className="text-[10px] text-[#C9BDA8] truncate" dir="ltr">
                  {authEmail || (isEn ? 'Guest Mode' : 'وضع الزائر')}
                </div>
              </div>
            </div>
          </button>

          {accountGearOpen && (
            <div className="p-2 pt-1 space-y-1.5 border-t border-[#254185]">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={toggleLang}
                  className="py-1.5 px-2 rounded-lg bg-[#152E6B] hover:bg-[#1E3A85] text-[11px] font-bold text-[#F5EDE0]"
                >
                  {isEn ? 'العربية' : 'English'}
                </button>
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="py-1.5 px-2 rounded-lg bg-[#152E6B] hover:bg-[#1E3A85] text-[11px] font-bold text-[#F5EDE0] inline-flex items-center justify-center gap-1"
                >
                  {darkMode ? <Sun className="w-3 h-3 text-[#F97316]" /> : <Moon className="w-3 h-3" />}
                  <span>{darkMode ? (isEn ? 'Light' : 'نهاري') : isEn ? 'Dark' : 'ليلي'}</span>
                </button>
              </div>
              {isAuthenticated && onOpenWorkspace && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseDrawer();
                    onOpenWorkspace(isSuperAdmin ? 'superadmin' : 'admin');
                  }}
                  className="w-full py-1.5 px-2.5 rounded-lg bg-[#152E6B] hover:bg-[#1E3A85] text-[11px] font-bold text-[#F5EDE0] text-start"
                >
                  {isSuperAdmin
                    ? isEn
                      ? 'Super Admin Console'
                      : 'لوحة السوبر أدمن'
                    : isEn
                      ? 'Restaurant Dashboard'
                      : 'لوحة إدارة المطعم'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onCloseDrawer();
                  onOpenGlobalSearch();
                }}
                className="w-full py-1.5 px-2.5 rounded-lg bg-[#152E6B] hover:bg-[#1E3A85] text-[11px] font-semibold text-[#EDE3D2] flex items-center gap-2 text-start"
              >
                <Search className="w-3 h-3 text-[#F97316]" />
                <span>{isEn ? 'Global Search' : 'البحث الشامل'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onCloseDrawer();
                  onOpenCostSimulator();
                }}
                className="w-full py-1.5 px-2.5 rounded-lg bg-[#152E6B] hover:bg-[#1E3A85] text-[11px] font-semibold text-[#EDE3D2] flex items-center gap-2 text-start"
              >
                <Calculator className="w-3 h-3 text-[#F97316]" />
                <span>{isEn ? 'Price & Margin Simulator' : 'محاكي التكلفة والسعر'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onCloseDrawer();
                  onOpenAuditLog();
                }}
                className="w-full py-1.5 px-2.5 rounded-lg bg-[#152E6B] hover:bg-[#1E3A85] text-[11px] font-semibold text-[#EDE3D2] flex items-center gap-2 text-start"
              >
                <ShieldCheck className="w-3 h-3 text-[#F97316]" />
                <span>{isEn ? 'Audit & Security Log' : 'سجل التدقيق والأمان'}</span>
              </button>
            </div>
          )}
        </div>

        {isAuthenticated ? (
          <button
            type="button"
            onClick={() => {
              onCloseDrawer();
              void signOutSupabase();
            }}
            className="w-full py-2 px-3 rounded-xl border border-rose-400/35 bg-rose-500/15 text-rose-100 hover:bg-rose-500/25 text-xs font-bold flex items-center justify-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isEn ? 'Sign Out' : 'تسجيل الخروج'}</span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onCloseDrawer();
                onOpenAuth('signin');
              }}
              className="py-2 px-2 rounded-xl border border-[#254185] bg-[#152E6B] hover:bg-[#1E3A85] text-[#F5EDE0] text-[11px] font-bold flex items-center justify-center gap-1"
            >
              <LogIn className="w-3 h-3" />
              <span>{isEn ? 'Sign In' : 'دخول'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCloseDrawer();
                onOpenAuth('staff_portal');
              }}
              className="py-2 px-2 rounded-xl border border-[#254185] bg-[#081536] hover:bg-[#152E6B] text-[#EDE3D2] text-[11px] font-bold flex items-center justify-center gap-1"
            >
              <UserCheck className="w-3 h-3 text-[#F97316]" />
              <span>{isEn ? 'Staff' : 'الموظفين'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div
      ref={canvasRef}
      style={typographyVars}
      className="min-h-screen bg-[#F5EEE1] text-[#0B1E4B] dark:bg-[#081536] dark:text-[#F5EDE0] transition-colors overflow-x-clip"
    >
      {/* Mobile Slide-Over Sidebar Drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-[#081536]/65 backdrop-blur-sm" onClick={onCloseDrawer} />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full overflow-y-auto bg-[#0F2354] p-3 shadow-2xl">
            {renderSidebarNav(true)}
          </aside>
        </div>
      )}

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 sm:py-6 flex gap-6 items-start">
        {/* Desktop Collapsible Sidebar */}
        {desktopSidebarOpen && (
          <aside className="hidden lg:block w-68 shrink-0">
            <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl">
              {renderSidebarNav(false)}
            </div>
          </aside>
        )}

        {/* Main Content Canvas */}
        <main className="flex-1 min-w-0 space-y-10 sm:space-y-12">
          {/* ═══════════════════ 1. CALM EDITORIAL HERO ═══════════════════ */}
          <section
            id="tygos-hero"
            className="rouh-reveal rounded-3xl overflow-hidden border border-[#DDD0B8] dark:border-[#254185] bg-[#0F2354] text-[#F5EDE0] shadow-lg relative"
          >
            <img
              src={heroDiningImg}
              alt={isEn ? 'Modern hospitality dining hall and open kitchen' : 'قاعة ضيافة ومطبخ مفتوح بتصميم تايجوس'}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center opacity-32 dark:opacity-28 pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#081536] via-[#0F2354]/86 to-[#0F2354]/72 pointer-events-none" />

            <div className="relative z-10 p-6 sm:p-8 lg:p-9 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#C9BDA8]">
                  <span className="text-[#F97316] font-extrabold">{isEn ? 'TYGOS' : 'تايجوس'}</span>
                  <span>·</span>
                  <span>{isEn ? 'Restaurants' : 'مطاعم'}</span>
                  <span>·</span>
                  <span>{isEn ? 'Cafes' : 'كافيهات'}</span>
                  <span>·</span>
                  <span>{isEn ? 'Hotels' : 'فنادق'}</span>
                  <span>·</span>
                  <span>{isEn ? 'Resorts' : 'قرى سياحية'}</span>
                </div>

                <h1 className="text-lg sm:text-xl lg:text-[1.45rem] font-extrabold leading-[1.42] text-[#F5EDE0] [text-wrap:balance]">
                  {isEn
                    ? 'A unified cloud hospitality system designed to fit every venue — from a single cafe to a hotel chain.'
                    : 'منظومة ضيافة سحابية متكاملة بتتكيّف على مقاس منشأتك — من كافيه فرع واحد إلى سلسلة فنادق.'}
                </h1>

                <p className="text-xs sm:text-[13px] text-[#EDE3D2]/90 leading-relaxed max-w-xl">
                  {isEn
                    ? 'Digital menus, point of sale, captain and kitchen screens, prep sub-recipes, automatic sold-out hiding, three-tier treasury, tax journals, staff payroll, loyalty, and hotel room billing — connected on one shared core.'
                    : 'منيو رقمي أنيق، نقطة بيع وصالة، شاشات الكابتن والمطبخ، كروت تحضير وتصنيع، إخفاء تلقائي للأصناف النافدة، ثلاث خزائن متدرجة، قيود وضرائب، موارد بشرية وولاء عملاء، وترحيل حسابات الغرف الفندقية في نواة واحدة مترابطة.'}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onEnterDemoWorkspace('analytics')}
                    className="px-4 py-2.5 rounded-xl bg-[#F97316] text-[#081536] text-xs font-extrabold hover:opacity-95 transition-opacity inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Explore Live Sandbox' : 'جرّب النظام الحي'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenAuth('register_restaurant')}
                    className="px-4 py-2.5 rounded-xl border border-[#F5EDE0]/30 bg-[#081536]/60 hover:bg-[#152E6B] text-[#F5EDE0] text-xs font-bold transition-colors whitespace-nowrap"
                  >
                    {isEn ? 'Register Venue' : 'سجّل منشأتك'}
                  </button>

                  <button
                    type="button"
                    onClick={onOpenSoufraShowcase}
                    className="px-2.5 py-2 text-xs font-semibold text-[#C9BDA8] hover:text-[#F97316] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <span>
                      {isEn
                        ? `${activeThemeCount}+ Menu Themes`
                        : `استعرض أكثر من ${activeThemeCount} تصميم منيو`}
                    </span>
                    <ArrowIcon className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Quiet balanced summary strip */}
                <div className="pt-3.5 border-t border-[#F5EDE0]/15 grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    { val: '8', labelAr: 'وحدات مترابطة', labelEn: 'Connected Units' },
                    { val: `${activeThemeCount}+`, labelAr: 'تصميم منيو', labelEn: 'Menu Themes' },
                    { val: '18', labelAr: 'دفعة قاعدة بيانات', labelEn: 'Database Batches' },
                    { val: '13', labelAr: 'دوراً بصلاحيات دقيقة', labelEn: 'Access Roles' },
                  ].map((stat) => (
                    <div key={stat.labelEn} className="space-y-0.5">
                      <div className="text-base sm:text-lg font-extrabold font-mono tabular-nums text-[#F5EDE0]">
                        {stat.val}
                      </div>
                      <div className="text-[11px] text-[#C9BDA8]">
                        {isEn ? stat.labelEn : stat.labelAr}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Interactive Quick Fit Preview Card */}
              <div className="lg:col-span-5 rounded-2xl border border-[#254185] bg-[#081536]/88 backdrop-blur-md p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#254185]">
                  <span className="text-xs font-extrabold text-[#F5EDE0]">
                    {isEn ? 'Choose your venue size' : 'اختر حجم منشأتك'}
                  </span>
                  <span className="text-[10px] font-semibold text-[#F97316]">
                    {isEn ? 'Adapts Instantly' : 'يتكيّف تلقائياً'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(PRESET_CONFIGS) as VenueBlueprintPreset[]).map((key) => {
                    const p = PRESET_CONFIGS[key];
                    const Icon = p.icon;
                    const active = selectedPreset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedPreset(key)}
                        className={`p-2.5 rounded-xl border text-start transition-colors flex items-center gap-2 ${
                          active
                            ? 'border-[#F97316] bg-[#F97316]/15 text-[#F5EDE0]'
                            : 'border-[#254185] bg-[#0F2354]/70 text-[#C9BDA8] hover:border-[#F97316]/50'
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#F97316]' : 'text-[#C9BDA8]'}`} />
                        <span className="text-[11px] font-bold leading-tight">
                          {isEn ? p.labelEn : p.labelAr}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2 text-[11px] pt-1">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[#C9BDA8] shrink-0">{isEn ? 'Stores:' : 'المخازن:'}</span>
                    <span className="text-[#F5EDE0] font-semibold text-end">
                      {(isEn ? activePreset.storesEn : activePreset.storesAr).join(' · ')}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[#C9BDA8] shrink-0">{isEn ? 'Screens:' : 'الشاشات:'}</span>
                    <span className="text-[#F5EDE0] font-semibold text-end">
                      {(isEn ? activePreset.screensEn : activePreset.screensAr).join(' · ')}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[#C9BDA8] shrink-0">{isEn ? 'Recipes:' : 'الوصفات:'}</span>
                    <span className="text-[#F97316] font-bold text-end">
                      {isEn ? activePreset.recipeModeEn : activePreset.recipeModeAr}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[#C9BDA8] shrink-0">{isEn ? 'Treasury:' : 'الخزينة:'}</span>
                    <span className="text-[#EDE3D2] font-semibold text-end">
                      {isEn ? activePreset.treasuryEn : activePreset.treasuryAr}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#254185] flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#C9BDA8] leading-snug">
                    {isEn ? activePreset.extrasEn : activePreset.extrasAr}
                  </span>
                  <button
                    type="button"
                    onClick={() => scrollToSection('tygos-adaptive')}
                    className="text-[#F97316] font-bold shrink-0 hover:underline whitespace-nowrap"
                  >
                    {isEn ? 'Details' : 'التفاصيل'}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* ═══════════════════ 2. ADAPTIVE ARCHITECTURE ═══════════════════ */}
          <section id="tygos-adaptive" className="rouh-reveal space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#DDD0B8] dark:border-[#254185] pb-2.5">
              <div className="space-y-0.5">
                <div className="text-[11px] font-bold text-[#EA6A10] dark:text-[#F97316]">
                  {isEn ? 'ADAPTIVE SETUP WIZARD' : 'معالج التكيّف الذكي'}
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                  {isEn
                    ? 'Simple for small venues, complete for multi-branch chains'
                    : 'بسيط للمكان الصغير ومتكامل للسلاسل والفنادق الكبرى'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onEnterDemoWorkspace('adaptive_setup')}
                className="text-xs font-extrabold text-[#0F2354] dark:text-[#F97316] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>{isEn ? 'Open Setup Wizard' : 'جرّب معالج التكيّف'}</span>
                <ArrowIcon className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                {
                  num: '01',
                  Icon: ChefHat,
                  titleAr: 'هيكل المطابخ والمحطات',
                  titleEn: 'Kitchen & Station Topology',
                  descAr: 'مطبخ واحد أو مطبخ تجهيزات وتشغيل أو مطبخ مركزي، مع توجيه الطلبات لشاشة كل محطة بوضوح.',
                  descEn: 'Single kitchen, prep and line, or central commissary with clear ticket routing per station.',
                },
                {
                  num: '02',
                  Icon: Layers,
                  titleAr: 'سلسلة المخازن المتدرجة',
                  titleEn: 'Hierarchical Stores',
                  descAr: 'من المورد للمخزن الرئيسي ثم الفرعي ثم التجهيزات ثم مخزن التشغيل بدون خصم عشوائي.',
                  descEn: 'Supplier to main store to sub-store to prep kitchen to operating station stores.',
                },
                {
                  num: '03',
                  Icon: Flame,
                  titleAr: 'كروت تصنيع أو تفكيك تلقائي',
                  titleEn: 'Batch Orders or Backflushing',
                  descAr: 'أوامر تصنيع يومية للصوصات والتتبيلات بمعامل تصافي، أو تفكيك تلقائي لحظي عند البيع.',
                  descEn: 'Daily production orders with yield percentages or automatic deduction on every sale.',
                },
                {
                  num: '04',
                  Icon: Landmark,
                  titleAr: 'ثلاث خزائن وذمم مستقلة',
                  titleEn: 'Three-Tier Treasury',
                  descAr: 'درج الكاشير بجرد أعمى ثم الخزينة الفرعية ثم الخزينة الرئيسية مع عزل ذمة كل فرع.',
                  descEn: 'Cashier drawer with blind close, branch safe, and headquarters treasury with isolated balances.',
                },
              ].map((item) => (
                <div
                  key={item.num}
                  className="p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <item.Icon className="w-4 h-4 text-[#EA6A10] dark:text-[#F97316]" />
                    <span className="font-mono text-[11px] font-bold text-[#626B80] dark:text-[#B9AC96]">
                      {item.num}
                    </span>
                  </div>
                  <h3 className="text-xs sm:text-[13px] font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                    {isEn ? item.titleEn : item.titleAr}
                  </h3>
                  <p className="text-[11px] text-[#4A556E] dark:text-[#C9BDA8] leading-relaxed">
                    {isEn ? item.descEn : item.descAr}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* ═══════════════════ 3. INTERACTIVE 5-TAB LIVE EXPLORER ═══════════════════ */}
          <section
            id="tygos-explorer"
            className="rouh-reveal rounded-3xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] overflow-hidden shadow-sm"
          >
            <div className="px-5 py-3.5 border-b border-[#DDD0B8] dark:border-[#254185] bg-[#EFE5D4]/60 dark:bg-[#081536]/70 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                  {isEn ? 'Interactive System Explorer' : 'استكشف شاشات المنظومة مباشرة'}
                </h2>
                <p className="text-[11px] text-[#4A556E] dark:text-[#C9BDA8]">
                  {isEn
                    ? 'Switch tabs to test captain floor ranges, automatic sold-out override, treasury, hotel suite, and reports.'
                    : 'بدّل بين التبويبات لتجربة تقسيم الكباتن، الإخفاء التلقائي للنواقص، الخزائن، الفنادق والتقارير.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'salaty_floor' as const, ar: 'الصالة وتوزيع الكباتن', en: 'Floor & Captains' },
                  { id: 'taklefy_bom' as const, ar: 'التحضيرات والنواقص', en: 'Prep & Sold-Out' },
                  { id: 'hesabaty_vat' as const, ar: 'الخزائن والضرائب', en: 'Treasury & Tax' },
                  { id: 'hospitality_suite' as const, ar: 'الفنادق والتوصيل', en: 'Hotels & Delivery' },
                  { id: 'alqayed_kpi' as const, ar: 'التقارير والربحية', en: 'Analytics' },
                ].map((tab) => {
                  const active = explorerTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setExplorerTab(tab.id)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536]'
                          : 'text-[#4A556E] dark:text-[#D5C9B5] hover:bg-[#DDD0B8]/50 dark:hover:bg-[#152E6B]'
                      }`}
                    >
                      {isEn ? tab.en : tab.ar}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-5 sm:p-6">
              {explorerTab === 'salaty_floor' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-8 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0]">
                        {isEn
                          ? 'Strict table-range scoping for captains inside every hall'
                          : 'تقسيم صارم لنطاق طاولات الكباتن داخل كل صالة'}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[
                          { id: 'all' as const, ar: 'الكل', en: 'All' },
                          { id: 'indoor' as const, ar: 'داخلي · أحمد (١–٦)', en: 'Indoor · Ahmed (1–6)' },
                          { id: 'outdoor' as const, ar: 'خارجي · كريم (٧–١٠)', en: 'Outdoor · Karim (7–10)' },
                          { id: 'vip' as const, ar: 'كبار الشخصيات · سامح', en: 'Private Lounge · Sameh' },
                        ].map((z) => (
                          <button
                            key={z.id}
                            type="button"
                            onClick={() => setFloorZoneFilter(z.id)}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                              floorZoneFilter === z.id
                                ? 'border-[#EA6A10] bg-[#EA6A10] text-white dark:border-[#F97316] dark:bg-[#F97316] dark:text-[#081536]'
                                : 'border-[#DDD0B8] dark:border-[#254185] text-[#4A556E] dark:text-[#D5C9B5]'
                            }`}
                          >
                            {isEn ? z.en : z.ar}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                      {visibleFloorTables.map((t) => {
                        const isSelected = selectedTable.id === t.id;
                        const statusStyle =
                          t.status === 'occupied'
                            ? 'border-[#EA6A10]/60 bg-[#EA6A10]/10 dark:border-[#F97316]/60 dark:bg-[#F97316]/15'
                            : t.status === 'reserved'
                              ? 'border-[#0F2354]/40 bg-[#0F2354]/8 dark:border-[#5D82D6]/50 dark:bg-[#152E6B]'
                              : 'border-[#DDD0B8] dark:border-[#254185] bg-white/70 dark:bg-[#081536]/60';
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setSelectedTableId(t.id)}
                            className={`p-3 rounded-xl border text-start transition-all ${statusStyle} ${
                              isSelected ? 'ring-2 ring-[#EA6A10] dark:ring-[#F97316]' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-extrabold text-xs text-[#0B1E4B] dark:text-[#F5EDE0]">
                                {isEn ? `Table ${t.id}` : `طاولة ${t.id}`}
                              </span>
                              <span className="text-[10px] text-[#4A556E] dark:text-[#C9BDA8]">
                                {t.seats} {isEn ? 'seats' : 'مقاعد'}
                              </span>
                            </div>
                            <div className="mt-1 text-[10px] font-semibold text-[#626B80] dark:text-[#B9AC96]">
                              {isEn ? t.captainEn : t.captainAr} ·{' '}
                              {t.status === 'occupied'
                                ? isEn
                                  ? 'Open'
                                  : 'مفتوحة'
                                : t.status === 'reserved'
                                  ? isEn
                                    ? 'Reserved'
                                    : 'محجوزة'
                                  : isEn
                                    ? 'Available'
                                    : 'متاحة'}
                            </div>
                            {t.check > 0 && (
                              <div className="mt-1 font-mono text-xs font-extrabold text-[#0B1E4B] dark:text-[#F97316] tabular-nums">
                                {t.check.toLocaleString()} {currency}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#F5EEE1] dark:bg-[#081536] p-4 space-y-3">
                    <div className="flex items-center justify-between border-b border-[#DDD0B8] dark:border-[#254185] pb-2">
                      <span className="text-xs font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                        {isEn ? `Table ${selectedTable.id} Ticket Routing` : `توجيه طلبات طاولة ${selectedTable.id}`}
                      </span>
                      <span className="text-[11px] font-bold text-[#EA6A10] dark:text-[#F97316]">
                        {isEn ? selectedTable.captainEn : selectedTable.captainAr}
                      </span>
                    </div>
                    <div className="space-y-2 text-xs">
                      {[
                        { stAr: 'المطبخ الرئيسي', stEn: 'Main Kitchen', itemAr: 'مشويات مشكلة عائلية', itemEn: 'Family Mixed Grill', qty: 1 },
                        { stAr: 'قسم المشروبات', stEn: 'Beverage Station', itemAr: 'ليمون نعناع طازج', itemEn: 'Fresh Lemon Mint', qty: 2 },
                        { stAr: 'قسم الحلواني', stEn: 'Pastry Station', itemAr: 'تشيز كيك بالتوت', itemEn: 'Berry Cheesecake', qty: 1 },
                      ].map((row) => (
                        <div
                          key={row.stEn}
                          className="p-2.5 rounded-xl bg-[#FCF8F0] dark:bg-[#0F2354] border border-[#DDD0B8] dark:border-[#254185] flex items-center justify-between gap-2"
                        >
                          <div>
                            <div className="font-bold text-[#0B1E4B] dark:text-[#F5EDE0]">
                              {row.qty}× {isEn ? row.itemEn : row.itemAr}
                            </div>
                            <div className="text-[10px] text-[#626B80] dark:text-[#C9BDA8]">
                              {isEn ? `Sent directly to ${row.stEn}` : `يُوجّه مباشرة إلى ${row.stAr}`}
                            </div>
                          </div>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-[#4A556E] dark:text-[#C9BDA8] leading-relaxed">
                      {isEn
                        ? 'Guests can call their captain to order, ask for water and cutlery, request a printed menu, clean the table, or request the bill.'
                        : 'يقدر الضيف من المنيو يطلب كابتن للأوردر، أو مياه وأدوات مائدة، أو منيو ورقي، أو تنظيف الطاولة، أو الفاتورة نقداً أو بالبطاقة.'}
                    </p>
                  </div>
                </div>
              )}

              {explorerTab === 'taklefy_bom' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                  <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#DDD0B8] dark:border-[#254185] aspect-[4/3] relative">
                    <img
                      src={prepKitchenImg}
                      alt={isEn ? 'Prep kitchen station' : 'محطة تجهيزات ومطبخ تحضير'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#081536]/90 to-transparent p-4 text-[#F5EDE0]">
                      <div className="text-xs font-extrabold">
                        {isEn ? 'Sub-Recipes & Yield Control' : 'كارت التحضير ومعامل التصافي'}
                      </div>
                      <div className="text-[11px] text-[#C9BDA8]">
                        {isEn
                          ? 'Real-time station deduction the moment an order is sent.'
                          : 'خصم الخامات لحظة إرسال الطلب للمطبخ وليس عند إغلاق الفاتورة.'}
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-7 space-y-3.5">
                    <div className="p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#F5EEE1] dark:bg-[#081536] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                            {isEn ? 'Automatic Sold-Out Hiding & Chef Override' : 'محاكاة الإخفاء التلقائي للصنف النافد وموافقة الشيف'}
                          </div>
                          <div className="text-[11px] text-[#4A556E] dark:text-[#C9BDA8]">
                            {isEn
                              ? 'Deduct an order and watch availability update across the menu and cashier.'
                              : 'جرّب خصم طلب وشاهد كيف يختفي الصنف تلقائياً عند نفاد الرصيد.'}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                            isDishAuto86Blocked
                              ? 'bg-rose-600 text-white'
                              : auto86ChefOverrideCount > 0 && auto86StockRemaining === 0
                                ? 'bg-[#F97316] text-[#081536]'
                                : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {isDishAuto86Blocked
                            ? isEn
                              ? 'SOLD OUT · HIDDEN'
                              : 'موقوف تلقائياً من المنيو'
                            : auto86ChefOverrideCount > 0 && auto86StockRemaining === 0
                              ? isEn
                                ? `CHEF OVERRIDE (+${auto86ChefOverrideCount})`
                                : `تشغيل استثنائي (${auto86ChefOverrideCount}+)`
                              : isEn
                                ? `AVAILABLE (${auto86StockRemaining})`
                                : `متاح (${auto86StockRemaining} طلبات)`}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (auto86StockRemaining > 0) {
                              setAuto86StockRemaining((v) => v - 1);
                            } else if (auto86ChefOverrideCount > 0) {
                              setAuto86ChefOverrideCount((v) => v - 1);
                            }
                          }}
                          disabled={isDishAuto86Blocked}
                          className="px-3.5 py-2 rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] text-xs font-extrabold disabled:opacity-40"
                        >
                          {isEn ? 'Send Order to Kitchen (-1)' : 'إرسال طلب للمطبخ (-1)'}
                        </button>

                        {auto86StockRemaining === 0 && (
                          <button
                            type="button"
                            onClick={() => setAuto86ChefOverrideCount((v) => v + 2)}
                            className="px-3.5 py-2 rounded-xl border border-[#EA6A10] text-[#EA6A10] dark:border-[#F97316] dark:text-[#F97316] text-xs font-extrabold hover:bg-[#F97316]/10"
                          >
                            {isEn ? 'Chef Override: Allow 2 More' : 'قرار الشيف: اسمح بطلبين إضافيين'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setAuto86StockRemaining(2);
                            setAuto86ChefOverrideCount(0);
                          }}
                          className="px-3 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#254185] text-xs font-semibold text-[#4A556E] dark:text-[#C9BDA8]"
                        >
                          {isEn ? 'Restock (2)' : 'إعادة توريد (2)'}
                        </button>
                      </div>
                    </div>

                    {sampleRecipe && (
                      <div className="p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-white/80 dark:bg-[#081536]/70 flex flex-wrap items-center justify-between gap-4 text-xs">
                        <div>
                          <div className="text-[#626B80] dark:text-[#C9BDA8] text-[11px]">
                            {isEn ? 'Sample Recipe Card' : 'عينة حية من كارت وصفة داخل النظام'}
                          </div>
                          <div className="font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0] text-sm">
                            {isEn ? sampleRecipe.recipe.nameEn : sampleRecipe.recipe.nameAr}
                          </div>
                        </div>
                        <div className="flex items-center gap-5 font-mono tabular-nums">
                          <div>
                            <div className="text-[10px] text-[#626B80] dark:text-[#C9BDA8]">{isEn ? 'Cost' : 'التكلفة'}</div>
                            <div className="font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                              {sampleRecipe.cost.trueProductCost.toFixed(1)} {currency}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#626B80] dark:text-[#C9BDA8]">{isEn ? 'Price' : 'سعر البيع'}</div>
                            <div className="font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                              {sampleRecipe.recipe.sellingPrice.toFixed(1)} {currency}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#626B80] dark:text-[#C9BDA8]">{isEn ? 'Food Cost' : 'نسبة التكلفة'}</div>
                            <div className="font-extrabold text-[#EA6A10] dark:text-[#F97316]">
                              {sampleRecipe.cost.foodCostPercent.toFixed(1)}%
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {explorerTab === 'hesabaty_vat' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    {
                      stepAr: 'المستوى الأول',
                      stepEn: 'First Tier',
                      titleAr: 'خزينة درج الكاشير',
                      titleEn: 'Cashier Drawer',
                      descAr: 'تستقبل مقبوضات الوردية وتُقفل بجرد أعمى مع تسجيل مصاريف الدرج والفروقات.',
                      descEn: 'Collects shift tenders, enforces blind close counting, and records drawer expenses.',
                    },
                    {
                      stepAr: 'المستوى الثاني',
                      stepEn: 'Second Tier',
                      titleAr: 'الخزينة الفرعية للفرع',
                      titleEn: 'Branch Safe',
                      descAr: 'تستلم التوريدات من كل وردية كاشير داخل الفرع مع فصل حسابات كل فرع.',
                      descEn: 'Receives cashier shift drops per branch with isolated payables and reconciliation.',
                    },
                    {
                      stepAr: 'المستوى الثالث',
                      stepEn: 'Third Tier',
                      titleAr: 'الخزينة الرئيسية',
                      titleEn: 'Main Treasury',
                      descAr: 'تجمع الإيداعات والضرائب وفواتير الموردين والرواتب تلقائياً في دليل الحسابات.',
                      descEn: 'Consolidates branch deposits, taxes, supplier invoices, and payroll automatically.',
                    },
                  ].map((t) => (
                    <div
                      key={t.stepEn}
                      className="p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#F5EEE1] dark:bg-[#081536] space-y-1.5"
                    >
                      <div className="text-[11px] font-bold text-[#EA6A10] dark:text-[#F97316]">
                        {isEn ? t.stepEn : t.stepAr}
                      </div>
                      <div className="text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                        {isEn ? t.titleEn : t.titleAr}
                      </div>
                      <p className="text-xs text-[#4A556E] dark:text-[#C9BDA8] leading-relaxed">
                        {isEn ? t.descEn : t.descAr}
                      </p>
                    </div>
                  ))}
                  <div className="md:col-span-3 p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-white/80 dark:bg-[#081536]/80 flex flex-wrap items-center justify-between gap-4 text-xs">
                    <span className="font-bold text-[#0B1E4B] dark:text-[#F5EDE0]">
                      {isEn ? 'Live Sample Ledger Summary' : 'لقطة حية من القيود المالية التلقائية'}
                    </span>
                    <div className="flex flex-wrap gap-6 font-mono tabular-nums">
                      <span>
                        <span className="text-[#626B80] dark:text-[#C9BDA8]">{isEn ? 'Revenue: ' : 'الإيرادات: '}</span>
                        <strong className="text-[#0B1E4B] dark:text-[#F5EDE0]">
                          {financialSummary.revenue.toLocaleString()} {currency}
                        </strong>
                      </span>
                      <span>
                        <span className="text-[#626B80] dark:text-[#C9BDA8]">{isEn ? 'Net Tax: ' : 'صافي الضريبة: '}</span>
                        <strong className="text-[#EA6A10] dark:text-[#F97316]">
                          {financialSummary.netVat.toLocaleString()} {currency}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {explorerTab === 'hospitality_suite' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {[
                      {
                        Icon: Hotel,
                        titleAr: 'إدارة الفنادق والغرف',
                        titleEn: 'Hotel Rooms & Billing',
                        descAr: 'ترحيل مباشر لفواتير المطعم والمقاهي على رقم الغرفة مع تسجيل الدخول والمغادرة.',
                        descEn: 'Post restaurant and outlet checks directly onto guest room folios at checkout.',
                      },
                      {
                        Icon: UtensilsCrossed,
                        titleAr: 'القاعات والبوفيهات والفعاليات',
                        titleEn: 'Catering & Banquets',
                        descAr: 'تسعير الحفلات بعدد الأفراد وخصم خاماتها بشكل مستقل عن طلبات الصالة.',
                        descEn: 'Per-guest event menus with isolated inventory deduction separate from dine-in.',
                      },
                      {
                        Icon: ClipboardCheck,
                        titleAr: 'الأمان الغذائي وتتبع الصلاحية',
                        titleEn: 'Food Safety & Rotation',
                        descAr: 'متابعة حرارة الثلاجات وتواريخ الصلاحية لضمان خروج الدفعات الأقدم أولاً.',
                        descEn: 'Daily fridge temperatures, expiry dates, and first-in-first-out batch rotation.',
                      },
                      {
                        Icon: TrendingUp,
                        titleAr: 'تقارير الضيافة القياسية',
                        titleEn: 'Standard Hospitality Reports',
                        descAr: 'فصل تكلفة الطعام عن المشروبات وحساب التكلفة الأساسية ورسوم الخدمة.',
                        descEn: 'Separate food and beverage costs with prime cost and service charge breakdowns.',
                      },
                    ].map((card) => (
                      <div
                        key={card.titleEn}
                        className="p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#F5EEE1] dark:bg-[#081536] space-y-1.5"
                      >
                        <card.Icon className="w-4 h-4 text-[#EA6A10] dark:text-[#F97316]" />
                        <div className="text-xs font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                          {isEn ? card.titleEn : card.titleAr}
                        </div>
                        <p className="text-[11px] text-[#4A556E] dark:text-[#C9BDA8] leading-relaxed">
                          {isEn ? card.descEn : card.descAr}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Interactive Delivery Pricing Calculator */}
                  <div className="lg:col-span-5 p-4 sm:p-5 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#F5EEE1] dark:bg-[#081536] space-y-3">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                      <Truck className="w-4 h-4 text-[#EA6A10] dark:text-[#F97316]" />
                      <span>
                        {isEn ? 'Delivery App Pricing Calculator' : 'حاسبة تسعير منصات التوصيل'}
                      </span>
                    </div>
                    <div className="space-y-2.5 text-xs">
                      <label className="block space-y-1">
                        <span className="text-[#4A556E] dark:text-[#C9BDA8]">
                          {isEn ? 'Dine-in Price' : 'سعر الصالة الأساسي'}:{' '}
                          <strong className="font-mono text-[#0B1E4B] dark:text-[#F5EDE0]">{aggBasePrice} {currency}</strong>
                        </span>
                        <input
                          type="range"
                          min={50}
                          max={600}
                          value={aggBasePrice}
                          onChange={(e) => setAggBasePrice(Number(e.target.value))}
                          className="w-full accent-[#F97316]"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[#4A556E] dark:text-[#C9BDA8]">
                          {isEn ? 'Platform Commission' : 'عمولة المنصة'}:{' '}
                          <strong className="font-mono text-[#0B1E4B] dark:text-[#F5EDE0]">{aggCommissionPct}%</strong>
                        </span>
                        <input
                          type="range"
                          min={10}
                          max={35}
                          value={aggCommissionPct}
                          onChange={(e) => setAggCommissionPct(Number(e.target.value))}
                          className="w-full accent-[#F97316]"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[#4A556E] dark:text-[#C9BDA8]">
                          {isEn ? 'Packaging Cost' : 'تكلفة التغليف'}:{' '}
                          <strong className="font-mono text-[#0B1E4B] dark:text-[#F5EDE0]">{aggPackagingCost} {currency}</strong>
                        </span>
                        <input
                          type="range"
                          min={5}
                          max={50}
                          value={aggPackagingCost}
                          onChange={(e) => setAggPackagingCost(Number(e.target.value))}
                          className="w-full accent-[#F97316]"
                        />
                      </label>
                    </div>
                    <div className="p-3 rounded-xl bg-[#0F2354] text-[#F5EDE0] flex items-center justify-between">
                      <span className="text-xs font-semibold">
                        {isEn ? 'Suggested App Price' : 'السعر المقترح على المنصة'}
                      </span>
                      <span className="font-mono text-sm font-extrabold text-[#F97316] tabular-nums">
                        {recommendedAggPrice} {currency}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {explorerTab === 'alqayed_kpi' && (
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                        {isEn ? 'Hourly Sales Peak Curve' : 'منحنى ذروة المبيعات بالساعة'}
                      </div>
                      <p className="text-[11px] text-[#4A556E] dark:text-[#C9BDA8]">
                        {isEn
                          ? 'Real-time branch comparisons, ingredient and labor ratios, and executive assistant insights.'
                          : 'مقارنة فروع فورية ومراقبة نسبة الخامات والعمالة واستفسارات المساعد التنفيذي تيجو.'}
                      </p>
                    </div>
                    <div className="text-xs text-[#EA6A10] dark:text-[#F97316] font-bold">
                      {isEn ? 'Prime Cost: 54.2% · Target under 60%' : 'التكلفة الأساسية: 54.2% · المستهدف أقل من 60%'}
                    </div>
                  </div>
                  <div className="grid grid-cols-8 gap-2 sm:gap-3 items-end h-40 pt-4 px-2 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#F5EEE1] dark:bg-[#081536]">
                    {HOURLY_BARS.map((bar) => {
                      const pct = Math.round((bar.val / 1600) * 100);
                      return (
                        <div key={bar.labelEn} className="flex flex-col items-center gap-1 h-full justify-end">
                          <span className="text-[10px] font-mono text-[#626B80] dark:text-[#C9BDA8] tabular-nums">
                            {bar.val}
                          </span>
                          <div
                            style={{ height: `${pct}%` }}
                            className={`w-full rounded-t-lg transition-all ${
                              bar.peak ? 'bg-[#F97316]' : 'bg-[#0F2354] dark:bg-[#3A5BB0]'
                            }`}
                          />
                          <span className="text-[10px] font-bold text-[#0B1E4B] dark:text-[#EDE3D2] pb-2 whitespace-nowrap">
                            {isEn ? bar.labelEn : bar.labelAr}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* ═══════════════════ 4. 8 CONNECTED UNITS GRID ═══════════════════ */}
          <section id="tygos-units" className="rouh-reveal space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#DDD0B8] dark:border-[#254185] pb-2.5">
              <div className="space-y-0.5">
                <div className="text-[11px] font-bold text-[#EA6A10] dark:text-[#F97316]">
                  {isEn ? 'UNIFIED ECOSYSTEM' : 'ثماني وحدات مترابطة على نواة واحدة'}
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                  {isEn ? 'Start with one module, expand without rebuilding' : 'ابدأ بوحدة واحدة وتوسّع بدون إعادة بناء'}
                </h2>
              </div>
              <span className="text-[11px] text-[#4A556E] dark:text-[#C9BDA8]">
                {isEn
                  ? 'Soufra · Salaty · Taklefy · Hesabaty · Fareeqy · Amelai · Kayan · Al Qayed'
                  : 'سفرة · صالتي · تكاليفي · حساباتي · فريقي · عملائي · كيان · القائد'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {orderedUnits.map((unit) => (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() => onOpenUnit(unit.id)}
                  className="text-start rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] p-4 space-y-2.5 hover:border-[#F97316] transition-colors group"
                >
                  <UnitPreviewCard unitId={unit.id} lang={lang} accentHex="#F97316" />
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs sm:text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0] group-hover:text-[#EA6A10] dark:group-hover:text-[#F97316] transition-colors">
                        {isEn ? unit.nameEn : unit.nameAr}
                      </h3>
                      <ArrowIcon className="w-3.5 h-3.5 text-[#626B80] dark:text-[#C9BDA8] group-hover:text-[#F97316] shrink-0" />
                    </div>
                    <p className="text-[11px] text-[#4A556E] dark:text-[#C9BDA8] leading-relaxed line-clamp-2">
                      {isEn ? unit.taglineEn : unit.taglineAr}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* ═══════════════════ 5. TURNKEY ONBOARDING BAND ═══════════════════ */}
          <section
            id="tygos-onboarding"
            className="rouh-reveal rounded-3xl overflow-hidden border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] grid grid-cols-1 lg:grid-cols-12 items-stretch"
          >
            <div className="lg:col-span-5 relative min-h-[210px]">
              <img
                src={qrDiningTableImg}
                alt={isEn ? 'Guest dining table prepared with digital menu' : 'طاولة ضيافة مجهزة بالمنيو الرقمي'}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
            </div>

            <div className="lg:col-span-7 p-6 sm:p-7 space-y-3 flex flex-col justify-center">
              <div className="flex items-center gap-2 text-[11px] font-extrabold text-[#EA6A10] dark:text-[#F97316]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isEn ? 'FAST TURNKEY LAUNCH' : 'التجهيز الكامل من ملف المنيو'}</span>
              </div>

              <h2 className="text-base sm:text-lg font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0] [text-wrap:balance]">
                {isEn
                  ? 'Provide an owner email and menu file — launch a fully configured venue in minutes.'
                  : 'استلم حساب المالك والمنيو الرقمي والطاولات وشاشات المحطات وكروت الوصفات جاهزة في دقائق.'}
              </h2>

              <p className="text-xs text-[#4A556E] dark:text-[#C9BDA8] leading-relaxed">
                {isEn
                  ? 'Upload any restaurant menu file, specify indoor, outdoor, and private lounge tables plus stations, and prepare global-standard sub-recipes, recipe cards, and login credentials ready to share.'
                  : 'ارفع ملف المنيو مع تحديد عدد الطاولات الداخلية والخارجية والمحطات المطلوبة، فيجهّز النظام الأصناف وكروت التحضير والوصفات القياسية وبطاقة تسليم بيانات الدخول للمالك مباشرة.'}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register_restaurant')}
                  className="px-4 py-2.5 rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] text-xs font-extrabold hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  {isEn ? 'Start Your Setup' : 'ابدأ تجهيز منشأتك'}
                </button>
                <button
                  type="button"
                  onClick={() => onEnterDemoWorkspace('smart_guide')}
                  className="px-4 py-2.5 rounded-xl border border-[#DDD0B8] dark:border-[#254185] text-xs font-bold text-[#0B1E4B] dark:text-[#EDE3D2] hover:bg-[#ECE2D0] dark:hover:bg-[#152E6B] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#EA6A10] dark:text-[#F97316]" />
                  <span>{isEn ? 'Smart User Guide' : 'دليل الاستخدام الذكي'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Quiet Governance Trust Line */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 pb-4 border-t border-[#DDD0B8] dark:border-[#254185] text-[11px] text-[#626B80] dark:text-[#B9AC96]">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ShieldAlert className="w-3.5 h-3.5 text-[#EA6A10] dark:text-[#F97316]" />
              {isEn
                ? 'Human approval required for financial and recipe changes · Full audit history'
                : 'اعتماد بشري لكل تعديل مالي أو وصفي · سجل تدقيق كامل لكل حركة'}
            </span>
            <button
              type="button"
              onClick={onToggleDesktopSidebar}
              className="hidden lg:inline-flex items-center gap-1 font-bold text-[#0F2354] dark:text-[#F97316] hover:underline"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>
                {desktopSidebarOpen
                  ? isEn
                    ? 'Hide Sidebar'
                    : 'إخفاء القائمة الجانبية'
                  : isEn
                    ? 'Show Sidebar'
                    : 'إظهار القائمة الجانبية'}
              </span>
            </button>
          </div>
        </main>
      </div>
    </div>
  );
};
