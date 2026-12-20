import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  Check,
  ChefHat,
  Copy,
  CreditCard,
  Gift,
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
  Shield,
  ShieldCheck,
  Sliders,
  Sparkles,
  Store,
  Sun,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import { DEFAULT_HUB_HERO_BACKDROP } from '../../data/landingBackdrops';
import { DEFAULT_LANDING_STUDIO } from '../../data/landingSkins';
import { buildBilingualFontCssVars } from '../../data/typographyCatalog';
import { createDefaultTygosCms, TYGOS_UNITS_CATALOG } from '../../data/tygosUnits';
import { resolvePolaritySafeThemeColors } from '../../lib/contrastGuard';
import { calculateRecipeTrueCost } from '../../services/tygosEngines';
import { TygosHubSectionCms, TygosUnitId } from '../../types/tygos';
import type { DashboardTab } from '../dashboard/RestaurantDashboard';
import { SmartMediaFrame } from '../SmartMediaFrame';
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

type HubExplorerMode = 'salaty_floor' | 'alqayed_kpi' | 'taklefy_bom' | 'hesabaty_vat';

const SAMPLE_FLOOR_TABLES = [
  { id: 'T1', status: 'free' as const, seats: 4, duration: '', check: 0, guests: 0 },
  { id: 'T2', status: 'occupied' as const, seats: 4, duration: '00:42', check: 845, guests: 2 },
  { id: 'T3', status: 'reserved' as const, seats: 4, duration: '18:30', check: 0, guests: 4 },
  { id: 'T4', status: 'free' as const, seats: 2, duration: '', check: 0, guests: 0 },
  { id: 'T5', status: 'occupied' as const, seats: 4, duration: '01:12', check: 1320, guests: 4 },
  { id: 'T6', status: 'free' as const, seats: 6, duration: '', check: 0, guests: 0 },
  { id: 'T7', status: 'occupied' as const, seats: 2, duration: '00:23', check: 562, guests: 2 },
  { id: 'T8', status: 'reserved' as const, seats: 2, duration: '19:00', check: 0, guests: 2 },
  { id: 'T9', status: 'free' as const, seats: 4, duration: '', check: 0, guests: 0 },
  { id: 'T10', status: 'occupied' as const, seats: 4, duration: '00:55', check: 987.5, guests: 3 },
  { id: 'T11', status: 'free' as const, seats: 4, duration: '', check: 0, guests: 0 },
  { id: 'T12', status: 'reserved' as const, seats: 6, duration: '18:45', check: 0, guests: 6 },
  { id: 'T13', status: 'free' as const, seats: 2, duration: '', check: 0, guests: 0 },
  { id: 'T14', status: 'occupied' as const, seats: 4, duration: '01:06', check: 1128, guests: 4 },
  { id: 'T15', status: 'free' as const, seats: 4, duration: '', check: 0, guests: 0 },
  { id: 'T16', status: 'occupied' as const, seats: 2, duration: '00:31', check: 643, guests: 2 },
];

const HOURLY_BARS = [
  { label: '9AM', val: 380 },
  { label: '10AM', val: 620 },
  { label: '11AM', val: 870 },
  { label: '12PM', val: 1320, peak: true },
  { label: '1PM', val: 1180 },
  { label: '2PM', val: 940 },
  { label: '3PM', val: 780 },
  { label: '4PM', val: 560 },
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
  const [accountGearOpen, setAccountGearOpen] = useState(false);
  const { recipes, inventoryItems, financialSummary, journals } = useTygos();
  const isEn = lang === 'en';
  const ArrowIcon = isEn ? ArrowRight : ArrowLeft;
  const currency = activeRestaurant.currency || (isEn ? 'EGP' : 'ج.م');

  const studio = platformConfig.landingStudio || DEFAULT_LANDING_STUDIO;
  const typographyVars = useMemo(
    () => buildBilingualFontCssVars(studio.typography, lang) as React.CSSProperties,
    [studio.typography, lang],
  );
  const customColors = useMemo(
    () => resolvePolaritySafeThemeColors(darkMode, studio.lightColors, studio.darkColors),
    [darkMode, studio.lightColors, studio.darkColors],
  );
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [heroTilt, setHeroTilt] = useState({ rx: 0, ry: 0 });
  const hero3DActive =
    studio.hero3DMode === '3d' || (studio.hero3DMode === 'auto' && studio.tilt3D);

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!hero3DActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setHeroTilt({ rx: -(y * 7), ry: x * 9 });
  };

  const defaultCms = useMemo(() => createDefaultTygosCms(), []);
  const cms = useMemo(
    () => ({
      ...defaultCms,
      ...(platformConfig.tygosCms || {}),
    }),
    [defaultCms, platformConfig.tygosCms],
  );

  // Resolve sections merging defaults seamlessly (so newly added CMS sections appear automatically)
  const resolvedSections = useMemo(() => {
    const map = new Map<string, TygosHubSectionCms>();
    for (const defSec of defaultCms.sections) {
      map.set(defSec.id, defSec);
    }
    for (const savedSec of cms.sections || []) {
      const def = map.get(savedSec.id);
      map.set(savedSec.id, { ...(def || {}), ...savedSec });
    }
    return {
      story: map.get('story'),
      units_grid: map.get('units_grid'),
      live_preview: map.get('live_preview'),
      interconnection: map.get('interconnection'),
      single_account: map.get('single_account'),
    };
  }, [cms.sections, defaultCms.sections]);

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
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' },
    );
    targets.forEach((el) => observer.observe(el));
    const timer = window.setTimeout(() => targets.forEach((el) => el.classList.add('is-visible')), 700);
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

  const [copiedUnitId, setCopiedUnitId] = useState<string>('');
  const [explorerMode, setExplorerMode] = useState<HubExplorerMode>('salaty_floor');
  const [floorFilter, setFloorFilter] = useState<'all' | 'free' | 'occupied' | 'reserved'>('all');
  const [selectedDemoTable, setSelectedDemoTable] = useState<string>('T7');
  const [selectedRecipeIdx, setSelectedRecipeIdx] = useState<number>(0);

  const filteredDemoTables = useMemo(
    () =>
      floorFilter === 'all'
        ? SAMPLE_FLOOR_TABLES
        : SAMPLE_FLOOR_TABLES.filter((t) => t.status === floorFilter),
    [floorFilter],
  );

  const activeDemoTableObj = useMemo(
    () => SAMPLE_FLOOR_TABLES.find((t) => t.id === selectedDemoTable) || SAMPLE_FLOOR_TABLES[6],
    [selectedDemoTable],
  );

  const activeRecipe = recipes[selectedRecipeIdx] || recipes[0];
  const recipeCostBreakdown = useMemo(
    () => (activeRecipe ? calculateRecipeTrueCost(activeRecipe, inventoryItems) : null),
    [activeRecipe, inventoryItems],
  );

  const handleCopyUnitLink = async (unitId: TygosUnitId) => {
    if (typeof window === 'undefined') return;
    const unitSlug = unitId === 'soufra' ? 'soufra-qr' : unitId;
    const url = `${window.location.origin}/u/${unitSlug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUnitId(unitId);
      window.setTimeout(() => setCopiedUnitId(''), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const scrollToSection = (sectionId: string) => {
    onCloseDrawer();
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const heroBgUrl = cms.heroBgImageUrl?.trim() ? cms.heroBgImageUrl : DEFAULT_HUB_HERO_BACKDROP;
  const heroBgOpacity = Math.min(70, Math.max(0, cms.heroBgOpacity ?? 18)) / 100;
  const isFreeOfferActive = cms.freeLaunchMode !== false;

  const renderSectionBackdrop = (sec?: TygosHubSectionCms) => {
    if (!sec?.backgroundImageUrl || !sec.backgroundImageUrl.trim()) return null;
    const op = Math.min(65, Math.max(0, sec.backgroundOpacity ?? 10)) / 100;
    if (op <= 0) return null;
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none rounded-2xl">
        <img
          src={sec.backgroundImageUrl}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          style={{ opacity: op }}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#FAF6EE]/75 via-[#FAF6EE]/60 to-[#FAF6EE]/85 dark:from-[#0F172A]/85 dark:via-[#0F172A]/75 dark:to-[#0F172A]/90" />
      </div>
    );
  };

  const renderSidebarInner = (isMobile: boolean) => (
    <div className="flex flex-col h-full justify-between gap-4 rounded-2xl bg-[#0E2356] text-[#FAF6EE] p-3.5 border border-[#1E3A7A] shadow-xl">
      <div className="space-y-4">
        <div className="p-3 rounded-xl bg-white/10 border border-white/15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/aistudio/Tygos_icon_9e90f87f.png"
              alt="TYGOS"
              referrerPolicy="no-referrer"
              className="w-8 h-8 object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-white truncate">TYGOS</div>
              <div className="text-[10px] text-[#FDBA74] truncate">
                {isEn ? 'Hospitality OS Explorer' : 'دليل المنظومة والباقات'}
              </div>
            </div>
          </div>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label={isEn ? 'Close Sidebar' : 'إغلاق القائمة'}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleDesktopSidebar}
              title={isEn ? 'Collapse Sidebar' : 'طي القائمة الجانبية'}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Live Workspaces */}
        <div className="space-y-1">
          <div className="px-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#FDBA74]">
            {isEn ? 'Test Screens Directly' : 'جرّب الشاشات مباشرة'}
          </div>

          <button
            type="button"
            onClick={() => {
              onCloseDrawer();
              onEnterDemoWorkspace('analytics', 'admin');
            }}
            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#F97316] text-slate-950 text-xs font-extrabold hover:opacity-95 transition-opacity text-start"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Play className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {isEn ? 'Open Live Venue Workspace' : 'فتح بيئة التجربة الكاملة'}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseDrawer();
              onEnterDemoWorkspace('cashier_pos', 'admin');
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#FAF6EE]/90 hover:bg-white/10 text-start transition-colors"
          >
            <CreditCard className="w-4 h-4 text-[#FDBA74] shrink-0" />
            <span className="truncate">
              {isEn ? 'Salaty POS & 16-Table Floor' : 'كاشير صالتي والطاولات'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseDrawer();
              onEnterDemoWorkspace(undefined, 'kds');
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#FAF6EE]/90 hover:bg-white/10 text-start transition-colors"
          >
            <ChefHat className="w-4 h-4 text-[#FDBA74] shrink-0" />
            <span className="truncate">
              {isEn ? 'Live Kitchen KDS Screens' : 'شاشات المطبخ الحية'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseDrawer();
              onOpenSoufraShowcase();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#FAF6EE]/90 hover:bg-white/10 text-start transition-colors"
          >
            <QrCode className="w-4 h-4 text-[#FDBA74] shrink-0" />
            <span className="truncate">
              {isEn ? `Soufra ${activeThemeCount}+ Menu Themes` : `منيوهات سفرة (${activeThemeCount}+ سمة)`}
            </span>
          </button>
        </div>

        {/* All 8 Independent Modules */}
        <div className="space-y-1 pt-2 border-t border-white/15">
          <div className="px-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#FDBA74]">
            {isEn ? '8 Free Packages (Details)' : 'الباقات الثمانية (اقرأ وجرّب)'}
          </div>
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
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#FAF6EE]/90 hover:bg-white/10 text-start transition-colors"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Icon className="w-4 h-4 shrink-0 text-[#F97316]" />
                  <span className="truncate">{isEn ? unit.nameEn : unit.nameAr}</span>
                </span>
                <ArrowIcon className="w-3.5 h-3.5 opacity-60 shrink-0" />
              </button>
            );
          })}
        </div>

        {/* Interactive Decision & Search Tools */}
        <div className="space-y-1 pt-2 border-t border-white/15">
          <div className="px-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#FDBA74]">
            {isEn ? 'Quick Tools' : 'أدوات سريعة'}
          </div>

          <button
            type="button"
            onClick={() => {
              onCloseDrawer();
              onOpenGlobalSearch();
            }}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#FAF6EE]/90 hover:bg-white/10 text-start transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="w-4 h-4 text-[#FDBA74] shrink-0" />
              <span>{isEn ? 'Global Search' : 'ابحث في النظام'}</span>
            </span>
            <span className="text-[10px] font-mono bg-white/10 px-1.5 py-0.5 rounded" dir="ltr">
              Ctrl+K
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseDrawer();
              onOpenCostSimulator();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#FAF6EE]/90 hover:bg-white/10 text-start transition-colors"
          >
            <Sliders className="w-4 h-4 text-[#FDBA74] shrink-0" />
            <span>{isEn ? 'Price & Profit Simulator' : 'احسب ربح وسعر الطبق'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseDrawer();
              onOpenAuditLog();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#FAF6EE]/90 hover:bg-white/10 text-start transition-colors"
          >
            <Shield className="w-4 h-4 text-[#FDBA74] shrink-0" />
            <span>{isEn ? 'Audit & Security Log' : 'سجل المراجعة والأمان'}</span>
          </button>
        </div>

        {/* Page Section Anchors */}
        <div className="space-y-1 pt-2 border-t border-white/15">
          <div className="px-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-300">
            {isEn ? 'Page Sections' : 'أقسام الصفحة'}
          </div>
          {[
            { id: 'tygos-story', ar: 'فكرة المنظومة والتكامل', en: 'How TYGOS Connects' },
            { id: 'tygos-units', ar: 'الباقات الثمانية المجانية', en: '8 Free Packages' },
            { id: 'tygos-live-preview', ar: 'معاينة حية للشاشات', en: 'Live Screen Preview' },
            { id: 'tygos-pipeline', ar: 'كيف تتدفق البيانات', en: 'Live Data Flow' },
          ].map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => scrollToSection(sec.id)}
              className="w-full px-3 py-1.5 rounded-lg text-[11px] font-medium text-slate-300 hover:text-white hover:bg-white/10 text-start transition-colors"
            >
              {isEn ? sec.en : sec.ar}
            </button>
          ))}
        </div>
      </div>

      {/* Sidebar Bottom Settings & Account Gear */}
      <div className="space-y-2 pt-3 border-t border-white/15">
        <div className="rounded-xl bg-[#071A3D] border border-white/15 overflow-hidden">
          <button
            type="button"
            onClick={() => setAccountGearOpen((v) => !v)}
            className="w-full p-2.5 flex items-center justify-between gap-2 text-start hover:bg-white/5 transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#F97316]/20 border border-[#F97316]/40 flex items-center justify-center shrink-0">
                <Settings className="w-3.5 h-3.5 text-[#F97316]" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-white truncate">
                  {isEn ? 'Account & Settings' : 'حسابي والإعدادات'}
                </div>
                <div className="text-[10px] text-[#FDBA74] truncate" dir="ltr">
                  {isAuthenticated
                    ? authEmail || (isSuperAdmin ? 'Super Admin' : 'Owner')
                    : isEn
                      ? 'Sign In / Preferences'
                      : 'دخول الحساب والتفضيلات'}
                </div>
              </div>
            </div>
            <ArrowIcon className="w-3.5 h-3.5 text-white/60 shrink-0" />
          </button>

          {accountGearOpen && (
            <div className="px-2 pb-2 pt-1.5 border-t border-white/10 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={toggleLang}
                className="py-1.5 px-2 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white"
              >
                {isEn ? 'العربية' : 'English'}
              </button>
              <button
                type="button"
                onClick={toggleDarkMode}
                className="py-1.5 px-2 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white inline-flex items-center justify-center gap-1"
              >
                {darkMode ? <Sun className="w-3 h-3 text-[#FDBA74]" /> : <Moon className="w-3 h-3" />}
                <span>{darkMode ? (isEn ? 'Light' : 'فاتح') : isEn ? 'Dark' : 'داكن'}</span>
              </button>
            </div>
          )}
        </div>

        {isAuthenticated ? (
          <>
            {onOpenWorkspace && (
              <button
                type="button"
                onClick={() => {
                  onCloseDrawer();
                  onOpenWorkspace(isSuperAdmin ? 'superadmin' : 'admin');
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-white text-[#0E2356] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 hover:opacity-90"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-[#F97316]" />
                <span>
                  {isSuperAdmin
                    ? isEn
                      ? 'Open Super Admin'
                      : 'فتح لوحة السوبر أدمن'
                    : isEn
                      ? 'Open My Dashboard'
                      : 'فتح لوحة مطعمي'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onCloseDrawer();
                void signOutSupabase();
              }}
              className="w-full py-2 px-3 rounded-xl border border-rose-400/40 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30 text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Sign Out' : 'تسجيل الخروج'}</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                onCloseDrawer();
                onOpenAuth('register_restaurant');
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-white text-[#0E2356] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 hover:opacity-90"
            >
              <Store className="w-3.5 h-3.5 text-[#F97316]" />
              <span>{isEn ? 'Try Free Account' : 'أنشئ حساب تجربة مجاني'}</span>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onCloseDrawer();
                  onOpenAuth('signin');
                }}
                className="py-2 px-2 rounded-xl border border-white/20 text-[11px] font-bold hover:bg-white/10 inline-flex items-center justify-center gap-1"
              >
                <LogIn className="w-3 h-3" />
                <span>{isEn ? 'Sign In' : 'دخول المالك'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onCloseDrawer();
                  onOpenAuth('staff_portal');
                }}
                className="py-2 px-2 rounded-xl border border-white/20 text-[11px] font-bold hover:bg-white/10 inline-flex items-center justify-center gap-1"
              >
                <UserCheck className="w-3 h-3 text-[#FDBA74]" />
                <span>{isEn ? 'Staff' : 'الموظفين'}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div
      ref={canvasRef}
      data-motion={studio.motionStyle}
      data-shine={studio.shineEffect ? 'on' : 'off'}
      data-tilt={studio.tilt3D ? 'on' : 'off'}
      data-engine={studio.layoutEngine}
      data-custom-colors={studio.useCustomColors ? 'on' : 'off'}
      data-custom-radius={studio.skinId !== 'soufra-original' || studio.cardRadiusPx !== 20 ? 'on' : 'off'}
      style={
        {
          ...typographyVars,
          '--landing-bg': customColors.bgHex,
          '--landing-card': customColors.cardHex,
          '--landing-heading': customColors.headingHex,
          '--landing-text': customColors.textHex,
          '--landing-accent': customColors.accentHex,
          '--landing-border': customColors.borderHex,
          '--landing-radius': `${studio.cardRadiusPx ?? 20}px`,
        } as React.CSSProperties
      }
      className="min-h-screen overflow-x-clip soufra-landing-canvas bg-[#F7F2E8] text-[#0E2356] dark:bg-[#090D16] dark:text-[#FAF6EE] transition-colors"
    >
      {/* Mobile Drawer Sidebar */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div className="fixed inset-0 bg-[#071A3D]/65 backdrop-blur-sm" onClick={onCloseDrawer} />
          <aside className="relative z-10 w-72 max-w-[86vw] h-full overflow-y-auto bg-[#0E2356] p-3 shadow-2xl">
            {renderSidebarInner(true)}
          </aside>
        </div>
      )}

      {/* Main Split Workspace Layout */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 flex flex-col lg:flex-row gap-6 items-start">
        {desktopSidebarOpen && (
          <aside className="hidden lg:block w-72 shrink-0 no-print">
            <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl">
              {renderSidebarInner(false)}
            </div>
          </aside>
        )}

        <div className="flex-1 min-w-0 space-y-8">
          {/* 1. HERO SECTION — Editorial Backdrop + Problem/Value Story + Clear Guided Navigation */}
          <section className="relative overflow-hidden rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FAF6EE] dark:bg-[#0B1120] p-6 sm:p-8 soufra-surface-card">
            {/* Translucent Editorial Photography Layer */}
            {heroBgUrl && heroBgOpacity > 0 && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none">
                <img
                  src={heroBgUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  style={{ opacity: heroBgOpacity }}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#FAF6EE]/80 via-[#FAF6EE]/65 to-[#FAF6EE]/92 dark:from-[#0B1120]/85 dark:via-[#0B1120]/75 dark:to-[#0B1120]/95" />
              </div>
            )}

            <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
              <div className="xl:col-span-7 space-y-4 animate-hero-fade-up">
                {isFreeOfferActive && (
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#F97316]/15 border border-[#F97316]/40 text-[#9A3412] dark:text-[#FDBA74] text-xs font-extrabold">
                    <Gift className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                    <span>
                      {isEn
                        ? cms.freeBadgeEn || 'Launch Offer · All 8 Packages Free for a Limited Time'
                        : cms.freeBadgeAr || 'عرض الإطلاق · جميع الباقات مجانية لفترة محدودة'}
                    </span>
                  </div>
                )}

                <h1
                  className="text-2xl sm:text-3xl lg:text-[2.15rem] font-extrabold tracking-tight leading-[1.25] text-[#0E2356] dark:text-white soufra-ink-heading"
                  style={{ textWrap: 'balance' }}
                >
                  {isEn ? cms.heroTitleEn || cms.hubHeadlineEn : cms.heroTitleAr || cms.hubHeadlineAr}
                </h1>

                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed max-w-2xl soufra-ink-body">
                  {isEn ? cms.heroSubtitleEn || cms.hubSubtitleEn : cms.heroSubtitleAr || cms.hubSubtitleAr}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => scrollToSection('tygos-story')}
                    className="px-5 py-2.5 rounded-xl bg-[#0E2356] text-[#FAF6EE] dark:bg-[#F97316] dark:text-slate-950 text-xs font-extrabold inline-flex items-center gap-2 hover:opacity-95 transition-opacity soufra-accent-cta shadow"
                  >
                    <span>
                      {isEn
                        ? cms.heroCtaEn || 'See How Everything Connects'
                        : cms.heroCtaAr || 'افهم فكرة المنظومة والتكامل'}
                    </span>
                    <ArrowIcon className="w-3.5 h-3.5 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollToSection('tygos-units')}
                    className="px-4 py-2.5 rounded-xl bg-[#F97316]/15 border border-[#F97316]/45 text-[#9A3412] dark:text-[#FDBA74] text-xs font-extrabold inline-flex items-center gap-1.5 hover:bg-[#F97316]/25 transition-colors"
                  >
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isEn ? 'Browse All 8 Free Packages' : 'استكشف الباقات الثمانية (مجانية)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEnterDemoWorkspace('analytics', 'admin')}
                    className="px-4 py-2.5 rounded-xl border border-[#D8CBB4] dark:border-slate-700 bg-white/85 dark:bg-slate-900/85 text-[#0E2356] dark:text-slate-100 text-xs font-bold hover:border-[#F97316] transition-colors inline-flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                    <span>{isEn ? 'Live Interactive Demo' : 'جرّب الشاشات عملياً'}</span>
                  </button>

                  {isAuthenticated && activeRestaurant.id !== 'empty_placeholder' && (
                    <button
                      type="button"
                      onClick={() => onOpenAuth('signin')}
                      className="px-4 py-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                      <span>{isEn ? 'Open My Venue Dashboard' : 'دخول لوحة مطعمي'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right Column: Hero Media OR 4-Unit Guided Showcase Box */}
              <div
                className="xl:col-span-5"
                onMouseMove={handleHeroMouseMove}
                onMouseLeave={() => setHeroTilt({ rx: 0, ry: 0 })}
              >
                {cms.heroMediaType && cms.heroMediaType !== 'none' && cms.heroMediaUrl ? (
                  <div
                    className="rounded-2xl overflow-hidden border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg soufra-tilt-card"
                    style={
                      hero3DActive
                        ? {
                            transform: `perspective(1100px) rotateX(${heroTilt.rx}deg) rotateY(${heroTilt.ry}deg)`,
                            transition: 'transform 160ms ease-out',
                          }
                        : undefined
                    }
                  >
                    <SmartMediaFrame
                      url={cms.heroMediaUrl}
                      kindHint={cms.heroMediaType}
                      title={isEn ? cms.heroTitleEn : cms.heroTitleAr}
                    />
                  </div>
                ) : (
                  <div
                    className="rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 p-4 space-y-3 shadow-lg soufra-tilt-card soufra-surface-card"
                    style={
                      hero3DActive
                        ? {
                            transform: `perspective(1100px) rotateX(${heroTilt.rx}deg) rotateY(${heroTilt.ry}deg)`,
                            transition: 'transform 160ms ease-out',
                          }
                        : undefined
                    }
                  >
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E4D8C5] dark:border-slate-800">
                      <TygosBrandLogo
                        variant="compact"
                        showSubtitle
                        subtitle={
                          isEn ? 'Tap any package below to read & test' : 'افتح أي باقة لقراءة تفاصيلها وتجربتها'
                        }
                      />
                      <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-lg shrink-0">
                        {isEn ? 'Free Offer' : 'مجانية مؤقتاً'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {orderedUnits.slice(0, 8).map((unit) => {
                        const shortName = isEn
                          ? unit.nameEn.split('|')[0].trim()
                          : unit.nameAr.split('|')[0].trim();
                        return (
                          <button
                            key={unit.id}
                            type="button"
                            onClick={() => onOpenUnit(unit.id)}
                            className="text-start p-2.5 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-900 hover:border-[#F97316] transition-all space-y-1 min-w-0"
                          >
                            <div className="text-[11px] font-extrabold text-[#0E2356] dark:text-white flex items-center justify-between gap-1">
                              <span className="inline-flex items-center gap-1.5 min-w-0">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: unit.accentHex }}
                                />
                                <span className="truncate">{shortName}</span>
                              </span>
                              <ArrowIcon className="w-3 h-3 text-[#F97316] shrink-0" />
                            </div>
                            <p className="text-[10px] text-slate-600 dark:text-slate-400 line-clamp-1">
                              {isEn ? unit.subtitleEn : unit.subtitleAr}
                            </p>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => onEnterDemoWorkspace('analytics', 'admin')}
                        className="col-span-2 sm:col-span-1 text-start p-2.5 rounded-xl border border-[#F97316]/50 bg-[#0E2356] text-[#FAF6EE] hover:border-[#F97316] transition-all space-y-1 min-w-0"
                      >
                        <div className="text-[11px] font-extrabold text-[#FDBA74] flex items-center justify-between gap-1">
                          <span className="truncate">{isEn ? 'All-in-One OS' : 'المنظومة الكاملة'}</span>
                          <Play className="w-3 h-3 text-[#F97316] shrink-0" />
                        </div>
                        <p className="text-[10px] text-slate-300 line-clamp-1">
                          {isEn ? 'Try 8 in 1 Free' : 'جرّب الـ 8 مجاناً'}
                        </p>
                      </button>
                    </div>

                    <div className="p-3 rounded-xl bg-[#0E2356] text-[#FAF6EE] flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[11px] font-extrabold text-[#FDBA74] truncate">
                          {isEn ? 'Single Establishment Account' : 'حساب واحد يربط كل الأقسام ببعض'}
                        </div>
                        <div className="text-[11px] text-slate-300 truncate">
                          {isEn
                            ? 'Start with 1 package → expand anytime'
                            : 'ابدأ بباقة واحدة وأضف الباقي في أي وقت'}
                        </div>
                      </div>
                      <img
                        src="/assets/aistudio/Tygos_chat_icon_f27f2f19.png"
                        alt="Tigo"
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 object-contain shrink-0 tygos-mascot-contour"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 2. STORY & INTEGRATION EXPLANATION SECTION (SECTION 01) */}
          {(resolvedSections.story?.visible ?? true) && (
            <section
              id="tygos-story"
              className="relative overflow-hidden rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 sm:p-7 space-y-6 soufra-surface-card rouh-reveal"
            >
              {renderSectionBackdrop(resolvedSections.story)}
              <div className="relative z-10 space-y-6">
                <div className="max-w-3xl space-y-2">
                  <div className="text-xs font-extrabold text-[#F97316]">
                    {isEn
                      ? resolvedSections.story?.labelEn || '01 · Concept & Cross-Module Synergy'
                      : resolvedSections.story?.labelAr || '01 · فكرة المنظومة وكيف تتكامل أقسام مطعمك'}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-[#0E2356] dark:text-white soufra-ink-heading">
                    {isEn
                      ? cms.storyTitleEn || 'Why Choose Connected Hospitality Instead of Scattered Software?'
                      : cms.storyTitleAr || 'ليه تختار منظومة مترابطة بدل ما كل قسم شغال لوحده؟'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed soufra-ink-body">
                    {isEn
                      ? cms.storySubtitleEn ||
                        resolvedSections.story?.subtitleEn ||
                        'Every table order updates the kitchen, deducts exact recipe stock, posts accounting journals, and shows the owner net margin immediately — or use any single package independently.'
                      : cms.storySubtitleAr ||
                        resolvedSections.story?.subtitleAr ||
                        'في أغلب المطاعم الكاشير في ناحية والمخازن في ملف إكسيل والحسابات في حتة تانية؛ في TYGOS كل باقة قوية لوحدها وبتسمّع في باقي المنظومة لحظياً فور تشغيلها.'}
                  </p>
                </div>

                {/* 4 Clear Written Integration Pillars */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                  {[
                    {
                      step: '01',
                      unitId: 'soufra' as TygosUnitId,
                      titleAr: 'تجربة الضيف بالصالة والمنيو',
                      titleEn: 'Guest Experience (QR & Dining)',
                      bodyAr:
                        'العميل يمسح الباركود في الصالة، يتصفح منيو بصور احترافية (45+ سمة)، يطلب باسمه أو يفصل الشيك مع أصحابه على نفس الطاولة وينادي الكابتن.',
                      bodyEn:
                        'Guest scans table QR, browses 45+ interactive layouts, splits shared table checks cleanly, and calls staff or requests the check with zero fees.',
                    },
                    {
                      step: '02',
                      unitId: 'salaty' as TygosUnitId,
                      titleAr: 'الكاشير والمطبخ وإدارة الدور',
                      titleEn: 'POS, Kitchen KDS & Floor Ops',
                      bodyAr:
                        'الأوردر ينزل فورياً على الكاشير وشاشة الكابتن والمطبخ KDS متوزع حسب المحطة (جريل/بار/حلويات) مع عدّ درج النقدية وتقفيل الوردية بدقة.',
                      bodyEn:
                        'Orders route automatically across Touch POS, Captain Floor, Host table timers, and 4-column KDS stations with exact bill denomination drawer lock.',
                    },
                    {
                      step: '03',
                      unitId: 'taklefy' as TygosUnitId,
                      titleAr: 'المخزون والوصفات والتكلفة الفعلية',
                      titleEn: 'Inventory, Recipes & True Cost',
                      bodyAr:
                        'مع كل وجبة بتتباع، خاماتها بتتخصم أوتوماتيك من المخزن بالجرام والمللي، وتعرف نسبة Food Cost والهدر الفعلي vs النظري لكل طبق.',
                      bodyEn:
                        'Every plate sold automatically depletes exact BOM raw stock, tracks weighted purchase cost, and isolates kitchen waste from theoretical yield.',
                    },
                    {
                      step: '04',
                      unitId: 'hesabaty' as TygosUnitId,
                      titleAr: 'الحسابات والضرائب وقرارات المالك',
                      titleEn: 'Finance, Payroll & Owner Profit',
                      bodyAr:
                        'المبيعات والمشتريات والرواتب تتحول قيود يومية أوتوماتيك في حساباتي مع صافي ضريبة القيمة المضافة، ولوحة القائد تشخص لك أين الربح وأين التسريب.',
                      bodyEn:
                        'Sales, purchases & payroll generate balanced double-entry journals and Net VAT automatically while Al Qayed explains exact profit drivers.',
                    },
                  ].map((pillar) => (
                    <div
                      key={pillar.step}
                      className="p-4 rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE]/90 dark:bg-[#0B1120]/90 flex flex-col justify-between gap-3 soufra-tilt-card soufra-surface-card"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-lg bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950">
                            {pillar.step}
                          </span>
                          <span className="text-[11px] font-bold text-[#F97316]">
                            {isEn ? 'Connected Step' : 'حلقة متصلة'}
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold text-[#0E2356] dark:text-white soufra-ink-heading">
                          {isEn ? pillar.titleEn : pillar.titleAr}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed soufra-ink-body">
                          {isEn ? pillar.bodyEn : pillar.bodyAr}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenUnit(pillar.unitId)}
                        className="text-[11px] font-extrabold text-[#0E2356] dark:text-[#FDBA74] hover:underline inline-flex items-center gap-1 self-start pt-1"
                      >
                        <span>{isEn ? 'Explore this package →' : 'اقرأ عن الباقة المختصة'}</span>
                        <ArrowIcon className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* 3. THE 8 FREE PACKAGES CARDS (CLICK TO READ FULL LANDING PAGE /u/:unitId) */}
          {(resolvedSections.units_grid?.visible ?? true) && (
            <section
              id="tygos-units"
              className="relative overflow-hidden rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE]/60 dark:bg-[#0B1120]/60 p-5 sm:p-7 space-y-6 rouh-reveal"
            >
              {renderSectionBackdrop(resolvedSections.units_grid)}
              <div className="relative z-10 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="space-y-1.5 max-w-3xl">
                    <div className="text-xs font-extrabold text-[#F97316]">
                      {isEn
                        ? resolvedSections.units_grid?.labelEn || '02 · The 8 Packages — Free Limited-Time Launch'
                        : resolvedSections.units_grid?.labelAr || '02 · الباقات الثمانية (كلها مجانية لفترة محدودة)'}
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0E2356] dark:text-white soufra-ink-heading">
                      {isEn
                        ? 'Select Any Package to Read How It Works & Test Its Screens'
                        : 'اضغط على أي باقة لمعرفة تفاصيلها وتشغيلها مجاناً'}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 soufra-ink-body">
                      {isEn
                        ? resolvedSections.units_grid?.subtitleEn
                        : resolvedSections.units_grid?.subtitleAr}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
                  {orderedUnits.map((unit) => {
                    const pageOverride = cms.unitPages?.[unit.id];
                    const title = isEn
                      ? pageOverride?.titleEn || `${unit.nameEn}`
                      : pageOverride?.titleAr || `${unit.nameAr}`;
                    const tagline = isEn
                      ? pageOverride?.subtitleEn || unit.subtitleEn
                      : pageOverride?.subtitleAr || unit.subtitleAr;

                    return (
                      <article
                        key={unit.id}
                        className="rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 flex flex-col justify-between gap-4 hover:border-[#F97316]/80 transition-all soufra-surface-card soufra-tilt-card"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="text-base font-extrabold text-[#0E2356] dark:text-white soufra-ink-heading">
                                {title}
                              </h3>
                              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2 soufra-ink-body">
                                {tagline}
                              </p>
                            </div>
                            <span className="text-[10px] font-extrabold px-2 py-1 rounded-lg bg-emerald-500/12 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 shrink-0 whitespace-nowrap">
                              {isEn ? 'Free Offer' : 'مجانية مؤقتاً'}
                            </span>
                          </div>

                          <UnitPreviewCard
                            unitId={unit.id}
                            lang={lang}
                            accentHex={unit.accentHex}
                          />

                          <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                            {(isEn ? unit.highlightsEn : unit.highlightsAr).slice(0, 3).map((hl, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <Check className="w-3.5 h-3.5 text-[#F97316] shrink-0 mt-0.5" />
                                <span>{hl}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="pt-3 border-t border-[#E6D9C3]/70 dark:border-slate-800 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenUnit(unit.id)}
                            className="flex-1 py-2.5 px-3 rounded-xl bg-[#0E2356] text-[#FAF6EE] dark:bg-[#F97316] dark:text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 hover:opacity-90 whitespace-nowrap soufra-accent-cta"
                          >
                            <span>{isEn ? 'Read Details & Try Free' : 'اعرف التفاصيل وجرّبها'}</span>
                            <ArrowIcon className="w-3.5 h-3.5 shrink-0" />
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleCopyUnitLink(unit.id)}
                            title={isEn ? 'Copy unit link' : 'نسخ رابط الباقة'}
                            className="p-2.5 rounded-xl border border-[#E4D8C5] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#F97316] transition-colors shrink-0"
                          >
                            {copiedUnitId === unit.id ? (
                              <Check className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* 4. LIVE INTERACTIVE SYSTEM EXPLORER */}
          {(resolvedSections.live_preview?.visible ?? true) && (
            <section
              id="tygos-live-preview"
              className="relative overflow-hidden rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 sm:p-6 space-y-5 soufra-surface-card rouh-reveal"
            >
              {renderSectionBackdrop(resolvedSections.live_preview)}
              <div className="relative z-10 space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-[#E4D8C5] dark:border-slate-800">
                  <div>
                    <div className="text-xs font-bold text-[#F97316]">
                      {isEn
                        ? resolvedSections.live_preview?.labelEn || '03 · Live Interactive Preview'
                        : resolvedSections.live_preview?.labelAr || '03 · معاينة حية قبل التسجيل'}
                    </div>
                    <h2 className="text-lg sm:text-2xl font-extrabold text-[#0E2356] dark:text-white mt-0.5 soufra-ink-heading">
                      {isEn
                        ? 'Test Floor Plan, Hourly Sales, Dish Cost & Tax Ledger'
                        : 'تصفّح الطاولات، مبيعات اليوم، تكلفة الطبق، والضرائب مباشرة'}
                    </h2>
                  </div>

                  <div className="flex flex-wrap p-1 rounded-xl border border-[#E4D8C5] dark:border-slate-700 bg-[#FAF6EE] dark:bg-[#0B1120] gap-1">
                    {[
                      { id: 'salaty_floor' as const, ar: 'خريطة الطاولات 16', en: '16-Table Floor' },
                      { id: 'alqayed_kpi' as const, ar: 'مبيعات الساعات والأرباح', en: 'Hourly KPIs' },
                      { id: 'taklefy_bom' as const, ar: 'تكلفة الأطباق', en: 'Recipe Cost' },
                      { id: 'hesabaty_vat' as const, ar: 'القيود والضرائب 14%', en: 'Ledger & 14% VAT' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setExplorerMode(tab.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                          explorerMode === tab.id
                            ? 'bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950'
                            : 'text-slate-600 dark:text-slate-300 hover:text-[#0E2356] dark:hover:text-white'
                        }`}
                      >
                        {isEn ? tab.en : tab.ar}
                      </button>
                    ))}
                  </div>
                </div>

                {explorerMode === 'salaty_floor' && (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                    <div className="xl:col-span-8 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(
                            [
                              { id: 'all', ar: 'الكل (16)', en: 'All (16)' },
                              { id: 'free', ar: 'متاح (7)', en: 'Free (7)' },
                              { id: 'occupied', ar: 'مشغول (6)', en: 'Occupied (6)' },
                              { id: 'reserved', ar: 'محجوز (3)', en: 'Reserved (3)' },
                            ] as const
                          ).map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setFloorFilter(f.id)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                                floorFilter === f.id
                                  ? 'bg-[#0E2356] text-white border-[#0E2356] dark:bg-[#F97316] dark:text-slate-950 dark:border-[#F97316]'
                                  : 'bg-[#FAF6EE] dark:bg-slate-900 border-[#E4D8C5] dark:border-slate-700'
                              }`}
                            >
                              {isEn ? f.en : f.ar}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => onEnterDemoWorkspace('cashier_pos', 'admin')}
                          className="px-3.5 py-1.5 rounded-xl bg-[#F97316] text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 hover:opacity-90"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Open Full Salaty POS' : 'فتح شاشة الكاشير الكاملة'}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {filteredDemoTables.map((tb) => {
                          const isSelected = selectedDemoTable === tb.id;
                          const styleCls =
                            tb.status === 'occupied'
                              ? 'bg-[#0E2356] text-white border-[#0E2356]'
                              : tb.status === 'reserved'
                                ? 'bg-[#F97316] text-white border-[#F97316]'
                                : 'bg-[#FAF6EE] dark:bg-slate-900 text-[#0E2356] dark:text-slate-100 border-[#E4D8C5] dark:border-slate-700';

                          return (
                            <button
                              key={tb.id}
                              type="button"
                              onClick={() => setSelectedDemoTable(tb.id)}
                              className={`p-3.5 rounded-xl border text-start transition-transform ${styleCls} ${
                                isSelected ? 'ring-2 ring-[#F97316] ring-offset-2 dark:ring-offset-slate-900' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-black tabular-nums">{tb.id}</span>
                                <span className="text-[11px] font-bold opacity-90">
                                  {tb.status === 'occupied'
                                    ? isEn
                                      ? 'Occupied'
                                      : 'مشغولة'
                                    : tb.status === 'reserved'
                                      ? isEn
                                        ? 'Reserved'
                                        : 'محجوزة'
                                      : isEn
                                        ? 'Free'
                                        : 'متاحة'}
                                </span>
                              </div>
                              <div className="text-[11px] mt-2 font-mono tabular-nums opacity-90" dir="ltr">
                                {tb.status === 'occupied'
                                  ? `${tb.duration} · ${tb.check} ${currency} · ${tb.guests}g`
                                  : tb.status === 'reserved'
                                    ? `${tb.duration} · ${tb.guests} guests`
                                    : `Seats: ${tb.seats}`}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="xl:col-span-4 rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-[#0B1120] p-4 space-y-4">
                      <div className="flex items-center justify-between border-b border-[#E4D8C5] dark:border-slate-800 pb-3">
                        <div>
                          <div className="text-xs font-bold text-[#F97316]">
                            {isEn ? 'Selected Table Inspector' : 'تفاصيل الطاولة المحددة'}
                          </div>
                          <div className="text-lg font-black text-[#0E2356] dark:text-white">
                            {activeDemoTableObj.id} ·{' '}
                            {activeDemoTableObj.status === 'occupied'
                              ? isEn
                                ? 'Active Check'
                                : 'شيك مفتوح'
                              : activeDemoTableObj.status === 'reserved'
                                ? isEn
                                  ? 'Reserved'
                                  : 'حجز مؤكد'
                                : isEn
                                  ? 'Ready for Seating'
                                  : 'جاهزة لاستقبال الضيوف'}
                          </div>
                        </div>
                        <BookOpen className="w-5 h-5 text-[#F97316]" />
                      </div>

                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500">{isEn ? 'Seats Capacity' : 'عدد المقاعد'}</span>
                          <span className="font-mono font-bold tabular-nums">{activeDemoTableObj.seats}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">{isEn ? 'Current Open Total' : 'إجمالي الشيك الحالي'}</span>
                          <span className="font-mono font-black text-[#F97316] tabular-nums" dir="ltr">
                            {activeDemoTableObj.check} {currency}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">{isEn ? 'Split Checks & QR' : 'فصل الشيك وطلبات QR'}</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            {isEn ? 'Synced with Soufra' : 'مربوط مع سفرة QR'}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => onEnterDemoWorkspace('cashier_pos', 'admin')}
                          className="w-full py-2.5 px-3 rounded-xl bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950 text-xs font-extrabold hover:opacity-90"
                        >
                          {isEn ? 'Open Live POS & Settle Check' : 'فتح الكاشير وإدارة الشيكات'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenUnit('salaty')}
                          className="w-full py-2 px-3 rounded-xl border border-[#D8CBB4] dark:border-slate-700 text-xs font-bold hover:border-[#F97316]"
                        >
                          {isEn ? 'Read Full Salaty Unit Page (/u/salaty)' : 'استكشاف باقة صالتي الكاملة (/u/salaty)'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {explorerMode === 'alqayed_kpi' && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="p-4 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-900">
                        <div className="text-xs font-bold text-slate-500">{isEn ? 'Revenue' : 'المبيعات الحية'}</div>
                        <div className="text-2xl font-black font-mono mt-1.5 tabular-nums" dir="ltr">
                          {Math.round(financialSummary.revenue).toLocaleString()} {currency}
                        </div>
                      </div>
                      <div className="p-4 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-900">
                        <div className="text-xs font-bold text-slate-500">{isEn ? 'Food Cost %' : 'تكلفة الطعام %'}</div>
                        <div className="text-2xl font-black font-mono text-[#F97316] mt-1.5 tabular-nums" dir="ltr">
                          {financialSummary.foodCostPct.toFixed(1)}%
                        </div>
                      </div>
                      <div className="p-4 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-900">
                        <div className="text-xs font-bold text-slate-500">{isEn ? 'Labor Ratio %' : 'نسبة العمالة %'}</div>
                        <div className="text-2xl font-black font-mono mt-1.5 tabular-nums" dir="ltr">
                          {financialSummary.laborCostPct.toFixed(1)}%
                        </div>
                      </div>
                      <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10">
                        <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          {isEn ? 'Net Profit' : 'صافي الربح الفعلي'}
                        </div>
                        <div className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-300 mt-1.5 tabular-nums" dir="ltr">
                          {Math.round(financialSummary.netProfit).toLocaleString()} {currency}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end">
                      <div className="lg:col-span-8 p-4 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE]/60 dark:bg-slate-900 space-y-3">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span>{isEn ? 'Sales by Hour · Peak at 12PM' : 'توزيع المبيعات بالساعة · ذروة 12 ظهراً'}</span>
                          <span className="font-mono text-[#F97316] tabular-nums">1,320 {currency} Peak</span>
                        </div>
                        <div className="grid grid-cols-8 gap-2 h-36 items-end pt-3" dir="ltr">
                          {HOURLY_BARS.map((bar) => (
                            <div key={bar.label} className="flex flex-col items-center gap-1 h-full justify-end">
                              <div
                                className={`w-full rounded-t-lg transition-all ${
                                  bar.peak ? 'bg-[#F97316]' : 'bg-[#0E2356] dark:bg-sky-600'
                                }`}
                                style={{ height: `${Math.round((bar.val / 1320) * 100)}%` }}
                              />
                              <span className="text-[10px] font-mono text-slate-500">{bar.label}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="lg:col-span-4 space-y-2.5">
                        <button
                          type="button"
                          onClick={() => onOpenUnit('alqayed')}
                          className="w-full py-3 px-4 rounded-xl bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-2"
                        >
                          <BarChart3 className="w-4 h-4" />
                          <span>{isEn ? 'Open Al Qayed Unit Page' : 'صفحة باقة القائد BI'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={onOpenCostSimulator}
                          className="w-full py-2.5 px-4 rounded-xl border border-[#D8CBB4] dark:border-slate-700 text-xs font-bold inline-flex items-center justify-center gap-2 hover:border-[#F97316]"
                        >
                          <Sliders className="w-4 h-4 text-[#F97316]" />
                          <span>{isEn ? 'Launch Price & Margin Simulator' : 'تشغيل حاسبة الأسعار والأرباح'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {explorerMode === 'taklefy_bom' && activeRecipe && recipeCostBreakdown && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-5 space-y-2">
                      <div className="text-xs font-extrabold text-slate-500">
                        {isEn ? 'Select a Live Recipe (BOM):' : 'اختر وصفة طبق لحساب تكلفتها الحقيقية:'}
                      </div>
                      {recipes.map((rec, idx) => (
                        <button
                          key={rec.id}
                          type="button"
                          onClick={() => setSelectedRecipeIdx(idx)}
                          className={`w-full p-3 rounded-xl border text-start flex items-center justify-between text-xs transition-colors ${
                            idx === selectedRecipeIdx
                              ? 'border-[#F97316] bg-[#FAF6EE] dark:bg-slate-900 font-extrabold'
                              : 'border-[#E4D8C5] dark:border-slate-800 hover:border-slate-400'
                          }`}
                        >
                          <span>{isEn ? rec.nameEn : rec.nameAr}</span>
                          <span className="font-mono text-[#F97316] tabular-nums" dir="ltr">
                            {rec.sellingPrice} {currency}
                          </span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => onOpenUnit('taklefy')}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950 text-xs font-extrabold mt-2"
                      >
                        {isEn ? 'Open Full Taklefy Studio (/u/taklefy)' : 'فتح صفحة باقة تكاليفي (/u/taklefy)'}
                      </button>
                    </div>

                    <div className="lg:col-span-7 p-4 rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-[#0B1120] space-y-4">
                      <div className="flex items-center justify-between border-b border-[#E4D8C5] dark:border-slate-800 pb-3">
                        <div>
                          <h3 className="text-sm font-extrabold">{isEn ? activeRecipe.nameEn : activeRecipe.nameAr}</h3>
                          <p className="text-[11px] text-slate-500">
                            {isEn ? 'Weighted Average Cost + Waste + Direct Prep Labor' : 'حساب التكلفة بالمتوسط المرجح + الهدر + عمالة التحضير'}
                          </p>
                        </div>
                        <span className="text-sm font-mono font-black text-emerald-600 tabular-nums" dir="ltr">
                          {recipeCostBreakdown.foodCostPercent.toFixed(1)}% Food Cost
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E4D8C5] dark:border-slate-800">
                          <div className="text-[10px] text-slate-500">{isEn ? 'Ingredients Cost' : 'تكلفة الخامات'}</div>
                          <div className="text-base font-black font-mono mt-1 tabular-nums" dir="ltr">
                            {recipeCostBreakdown.ingredientCostPerServing.toFixed(1)} {currency}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E4D8C5] dark:border-slate-800">
                          <div className="text-[10px] text-slate-500">{isEn ? 'True Unit Cost' : 'التكلفة الحقيقية'}</div>
                          <div className="text-base font-black font-mono mt-1 tabular-nums text-[#F97316]" dir="ltr">
                            {recipeCostBreakdown.trueProductCost.toFixed(1)} {currency}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E4D8C5] dark:border-slate-800">
                          <div className="text-[10px] text-slate-500">{isEn ? 'Gross Profit / Dish' : 'ربح الطبق الصافي'}</div>
                          <div className="text-base font-black font-mono mt-1 tabular-nums text-emerald-600" dir="ltr">
                            {recipeCostBreakdown.grossMargin.toFixed(1)} {currency}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {explorerMode === 'hesabaty_vat' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="p-4 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-900">
                        <div className="text-xs text-slate-500">{isEn ? 'Output VAT (Sales 14%)' : 'ضريبة المخرجات (المبيعات 14%)'}</div>
                        <div className="text-xl font-black font-mono mt-1 tabular-nums" dir="ltr">
                          {financialSummary.outputVat.toFixed(2)} {currency}
                        </div>
                      </div>
                      <div className="p-4 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-slate-900">
                        <div className="text-xs text-slate-500">{isEn ? 'Input VAT (Purchases)' : 'ضريبة المدخلات (المشتريات)'}</div>
                        <div className="text-xl font-black font-mono text-emerald-600 mt-1 tabular-nums" dir="ltr">
                          {financialSummary.inputVat.toFixed(2)} {currency}
                        </div>
                      </div>
                      <div className="p-4 rounded-xl border border-[#F97316]/50 bg-[#F97316]/10">
                        <div className="text-xs font-bold text-[#F97316]">{isEn ? 'Net VAT Payable' : 'صافي الضريبة المستحقة'}</div>
                        <div className="text-xl font-black font-mono text-[#F97316] mt-1 tabular-nums" dir="ltr">
                          {financialSummary.netVat.toFixed(2)} {currency}
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-[#E4D8C5] dark:border-slate-800">
                      <table className="w-full text-start text-xs">
                        <thead className="bg-[#FAF6EE] dark:bg-[#0B1120] border-b border-[#E4D8C5] dark:border-slate-800 font-bold">
                          <tr>
                            <th className="py-2.5 px-3 text-start">{isEn ? 'Journal #' : 'رقم القيد'}</th>
                            <th className="py-2.5 px-3 text-start">{isEn ? 'Source' : 'المصدر'}</th>
                            <th className="py-2.5 px-3 text-start">{isEn ? 'Description' : 'البيان المحاسبي'}</th>
                            <th className="py-2.5 px-3 text-end">{isEn ? 'Amount' : 'الإجمالي'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E4D8C5] dark:divide-slate-800">
                          {journals.slice(0, 3).map((je) => (
                            <tr key={je.id}>
                              <td className="py-2.5 px-3 font-mono font-bold text-[#F97316]">{je.entryNumber}</td>
                              <td className="py-2.5 px-3 font-mono text-[11px]">{je.sourceModule}</td>
                              <td className="py-2.5 px-3">{isEn ? je.descriptionEn : je.descriptionAr}</td>
                              <td className="py-2.5 px-3 text-end font-mono font-bold tabular-nums" dir="ltr">
                                {je.totalAmount.toLocaleString()} {currency}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => onOpenUnit('hesabaty')}
                        className="px-4 py-2.5 rounded-xl bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950 text-xs font-extrabold"
                      >
                        {isEn ? 'Open Full Hesabaty Accounting (/u/hesabaty)' : 'فتح باقة حساباتي والقيود الكاملة (/u/hesabaty)'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 5. INTERCONNECTION & FREE SINGLE-ACCOUNT LAUNCH SECTION */}
          {(cms.showCrossModuleEquation !== false || (resolvedSections.interconnection?.visible ?? true)) && (
            <section id="tygos-pipeline" className="relative overflow-hidden rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-[#0E2356] text-[#FAF6EE] p-6 sm:p-8 rouh-reveal">
              {renderSectionBackdrop(resolvedSections.single_account || resolvedSections.interconnection)}
              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8 space-y-2.5">
                  <div className="text-xs font-bold text-[#F97316] inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {isEn
                        ? resolvedSections.single_account?.labelEn || 'Start With 1 Free Package & Expand Without Re-Entry'
                        : resolvedSections.single_account?.labelAr || 'ابدأ بباقة واحدة مجاناً وكبّر نظامك على نفس البيانات'}
                    </span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-extrabold">
                    {isEn
                      ? 'Guest Order → Kitchen & Cashier → Stock Deduction → Accounts → Owner Profit'
                      : 'طلب الزبون ← الكاشير والمطبخ ← سحب من المخزن ← الحسابات ← ربح المالك'}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-2xl">
                    {isEn
                      ? resolvedSections.single_account?.subtitleEn ||
                        'All 8 units run free for a limited launch time on one shared account. Pick one module today, explore it freely, and expand anytime.'
                      : resolvedSections.single_account?.subtitleAr ||
                        'جميع الباقات الثمانية متاحة الآن مجاناً لفترة محدودة على حساب منشأة واحد — جرّب أي باقة وافتح باقي الأقسام في أي وقت دون أي إعادة إدخال للبيانات.'}
                  </p>
                </div>

                <div className="lg:col-span-4 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register_restaurant')}
                    className="py-3 px-4 rounded-xl bg-[#F97316] text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity shadow"
                  >
                    <Store className="w-4 h-4 shrink-0" />
                    <span>
                      {isEn ? 'Create Free Establishment Account' : 'ابدأ حساب منشأتك مجاناً الآن'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEnterDemoWorkspace('kayan_erp', 'admin')}
                    className="py-2.5 px-4 rounded-xl border border-white/25 text-white text-xs font-bold hover:bg-white/10 transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#FDBA74] shrink-0" />
                    <span>{isEn ? 'See Live Kayan ERP Integration' : 'شاهد الترابط الكامل في تجربة كيان'}</span>
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
