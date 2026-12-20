import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChefHat,
  Copy,
  Gift,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Moon,
  Play,
  QrCode,
  Search,
  Settings,
  Sliders,
  Sparkles,
  Store,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getDefaultUnitBackdrop } from '../../data/landingBackdrops';
import { DEFAULT_LANDING_STUDIO } from '../../data/landingSkins';
import { buildBilingualFontCssVars } from '../../data/typographyCatalog';
import { getTygosUnitSpec, TYGOS_UNITS_CATALOG } from '../../data/tygosUnits';
import { resolvePolaritySafeThemeColors } from '../../lib/contrastGuard';
import { TygosUnitId } from '../../types/tygos';
import type { DashboardTab } from '../dashboard/RestaurantDashboard';
import { SmartMediaFrame } from '../SmartMediaFrame';
import { TygosMiniFooter } from './TygosMiniFooter';
import { UnitPreviewCard } from './UnitPreviewCard';

const TaklefyWorkspace = lazy(() =>
  import('./TaklefyWorkspace').then((m) => ({ default: m.TaklefyWorkspace })),
);
const HesabatyWorkspace = lazy(() =>
  import('./HesabatyWorkspace').then((m) => ({ default: m.HesabatyWorkspace })),
);
const FareeqyWorkspace = lazy(() =>
  import('./FareeqyWorkspace').then((m) => ({ default: m.FareeqyWorkspace })),
);
const AmelaiWorkspace = lazy(() =>
  import('./AmelaiWorkspace').then((m) => ({ default: m.AmelaiWorkspace })),
);
const KayanWorkspace = lazy(() =>
  import('./KayanWorkspace').then((m) => ({ default: m.KayanWorkspace })),
);
const AlQayedWorkspace = lazy(() =>
  import('./AlQayedWorkspace').then((m) => ({ default: m.AlQayedWorkspace })),
);
const CashierPosScreen = lazy(() =>
  import('../dashboard/CashierPosScreen').then((m) => ({ default: m.CashierPosScreen })),
);
const CaptainFloorScreen = lazy(() =>
  import('../dashboard/CaptainFloorScreen').then((m) => ({ default: m.CaptainFloorScreen })),
);
const HostFloorScreen = lazy(() =>
  import('../dashboard/HostFloorScreen').then((m) => ({ default: m.HostFloorScreen })),
);
const ThemeCustomizerTab = lazy(() =>
  import('../dashboard/ThemeCustomizerTab').then((m) => ({ default: m.ThemeCustomizerTab })),
);
const TablesQrTab = lazy(() =>
  import('../dashboard/TablesQrTab').then((m) => ({ default: m.TablesQrTab })),
);

interface TygosUnitLandingPageProps {
  unitId: TygosUnitId;
  drawerOpen: boolean;
  desktopSidebarOpen: boolean;
  onToggleDesktopSidebar: () => void;
  onCloseDrawer: () => void;
  onBackToHub: () => void;
  onSelectUnit: (unitId: TygosUnitId) => void;
  onOpenSoufraShowcase: () => void;
  onOpenDemoMenu: () => void;
  onEnterDemoWorkspace: (tab?: DashboardTab, targetRoute?: 'admin' | 'kds') => void;
  onOpenGlobalSearch: () => void;
  onOpenCostSimulator: () => void;
  onOpenAuth: (mode: 'signin' | 'register_restaurant' | 'staff_portal', initialUnits?: TygosUnitId[]) => void;
  onOpenWorkspace?: (route: 'admin' | 'superadmin') => void;
}

const UNIT_DEFAULT_TAB: Record<TygosUnitId, DashboardTab> = {
  soufra: 'menu',
  salaty: 'cashier_pos',
  taklefy: 'taklefy_cost',
  hesabaty: 'hesabaty_finance',
  fareeqy: 'fareeqy_hr',
  amelai: 'amelai_crm',
  kayan: 'kayan_erp',
  alqayed: 'alqayed_bi',
};

export const TygosUnitLandingPage: React.FC<TygosUnitLandingPageProps> = ({
  unitId,
  drawerOpen,
  desktopSidebarOpen,
  onToggleDesktopSidebar,
  onCloseDrawer,
  onBackToHub,
  onSelectUnit,
  onOpenSoufraShowcase,
  onOpenDemoMenu,
  onEnterDemoWorkspace,
  onOpenGlobalSearch,
  onOpenCostSimulator,
  onOpenAuth,
  onOpenWorkspace,
}) => {
  const {
    lang,
    darkMode,
    toggleLang,
    toggleDarkMode,
    platformConfig,
    allThemes,
    isAuthenticated,
    isSuperAdmin,
    authEmail,
    signOutSupabase,
  } = useApp();
  const [accountGearOpen, setAccountGearOpen] = useState(false);
  const isEn = lang === 'en';
  const ArrowIcon = isEn ? ArrowRight : ArrowLeft;
  const BackIcon = isEn ? ArrowLeft : ArrowRight;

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

  const spec = useMemo(() => getTygosUnitSpec(unitId), [unitId]);
  const cmsOverride = platformConfig.tygosCms?.unitPages?.[unitId];
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);

  const [salatyScreen, setSalatyScreen] = useState<'pos' | 'captain' | 'host'>('pos');
  const [soufraScreen, setSoufraScreen] = useState<'studio' | 'tables_qr'>('studio');

  const activeThemeCount = useMemo(
    () => allThemes.filter((t) => !(platformConfig.disabledThemes || []).includes(t.id)).length || allThemes.length,
    [allThemes, platformConfig.disabledThemes],
  );

  useEffect(() => {
    setActiveSectionIdx(0);
    setSalatyScreen('pos');
    setSoufraScreen('studio');
  }, [unitId]);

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
  }, [studio.motionStyle, studio.skinId, unitId]);

  const title = isEn
    ? cmsOverride?.titleEn || spec.nameEn
    : cmsOverride?.titleAr || `${spec.nameAr} | ${spec.nameEn}`;
  const subtitle = isEn
    ? cmsOverride?.subtitleEn || spec.taglineEn
    : cmsOverride?.subtitleAr || spec.taglineAr;
  const heroKicker = isEn
    ? cmsOverride?.kickerEn || spec.subtitleEn
    : cmsOverride?.kickerAr || spec.subtitleAr;
  const heroBgUrl = cmsOverride?.heroBgImageUrl?.trim()
    ? cmsOverride.heroBgImageUrl
    : getDefaultUnitBackdrop(unitId);
  const heroBgOpacity = Math.min(70, Math.max(0, cmsOverride?.heroBgOpacity ?? 18)) / 100;

  const sections =
    cmsOverride?.sidebarSections && cmsOverride.sidebarSections.length > 0
      ? cmsOverride.sidebarSections
      : spec.sidebarSections;
  const mediaType = cmsOverride?.heroMediaType || 'none';
  const mediaUrl = cmsOverride?.heroMediaUrl || '';
  const unitDisabled = (platformConfig.disabledTygosUnits || []).includes(unitId);

  const companionUnits = TYGOS_UNITS_CATALOG.filter(
    (u) => u.id !== unitId && !(platformConfig.disabledTygosUnits || []).includes(u.id),
  );

  const handleCopyShareLink = async () => {
    if (typeof window === 'undefined') return;
    const unitSlug = unitId === 'soufra' ? 'soufra-qr' : unitId;
    const shareUrl = `${window.location.origin}/u/${unitSlug}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSidebarSectionClick = (idx: number) => {
    setActiveSectionIdx(idx);
    if (unitId === 'salaty') {
      if (idx === 1 || idx === 3) setSalatyScreen('captain');
      else if (idx === 2) setSalatyScreen('host');
      else setSalatyScreen('pos');
    } else if (unitId === 'soufra') {
      if (idx === 1 || idx === 2) setSoufraScreen('tables_qr');
      else setSoufraScreen('studio');
    }
    onCloseDrawer();
    document.getElementById('unit-live-workbench')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const renderWorkbench = () => {
    if (unitId === 'taklefy') return <TaklefyWorkspace />;
    if (unitId === 'hesabaty') return <HesabatyWorkspace />;
    if (unitId === 'fareeqy') return <FareeqyWorkspace />;
    if (unitId === 'amelai') return <AmelaiWorkspace />;
    if (unitId === 'kayan') {
      return (
        <KayanWorkspace
          onNavigateTab={(tabId) => onEnterDemoWorkspace(tabId as DashboardTab, 'admin')}
        />
      );
    }
    if (unitId === 'alqayed') {
      return (
        <AlQayedWorkspace
          onNavigateTab={(tabId) => onEnterDemoWorkspace(tabId as DashboardTab, 'admin')}
          onOpenTigoWithPrompt={(prompt) => {
            window.dispatchEvent(new CustomEvent('tygos:open-tigo', { detail: { prompt } }));
          }}
        />
      );
    }
    if (unitId === 'salaty') {
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-[#0B1120]">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'pos', ar: 'شاشة الكاشير ودرج النقدية', en: 'Cashier POS & Drawer' },
                  { id: 'captain', ar: 'شاشة الكابتن وطلبات الصالة', en: 'Captain Floor' },
                  { id: 'host', ar: 'شاشة الهوست والاستقبال', en: 'Host Reception' },
                ] as const
              ).map((scr) => (
                <button
                  key={scr.id}
                  type="button"
                  onClick={() => setSalatyScreen(scr.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    salatyScreen === scr.id
                      ? 'bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  {isEn ? scr.en : scr.ar}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onEnterDemoWorkspace(undefined, 'kds')}
              className="px-3 py-1.5 rounded-lg bg-[#F97316] text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <ChefHat className="w-3.5 h-3.5" />
              <span>{isEn ? 'Open Kitchen KDS' : 'شاشات المطبخ KDS'}</span>
            </button>
          </div>

          {salatyScreen === 'pos' && <CashierPosScreen />}
          {salatyScreen === 'captain' && <CaptainFloorScreen />}
          {salatyScreen === 'host' && <HostFloorScreen />}
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-[#0B1120]">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSoufraScreen('studio')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                soufraScreen === 'studio'
                  ? 'bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              {isEn ? `Menu Theme Studio (${activeThemeCount}+ Themes)` : `استوديو تصميم المنيو (${activeThemeCount}+ سمة)`}
            </button>
            <button
              type="button"
              onClick={() => setSoufraScreen('tables_qr')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                soufraScreen === 'tables_qr'
                  ? 'bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              {isEn ? 'Tables & Custom QR Generator' : 'الطاولات وتصميم أكواد QR'}
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenSoufraShowcase}
            className="px-3 py-1.5 rounded-lg bg-[#F97316] text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isEn ? 'Full Soufra Theme Showcase' : 'معرض سمات سفرة الكامل'}</span>
          </button>
        </div>

        {soufraScreen === 'studio' && <ThemeCustomizerTab onPreviewLive={onOpenDemoMenu} />}
        {soufraScreen === 'tables_qr' && (
          <TablesQrTab
            onOpenTableMenu={() => {
              onOpenDemoMenu();
            }}
          />
        )}
      </div>
    );
  };

  if (unitDisabled) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <h1 className="text-xl font-extrabold text-[#0E2356] dark:text-white">
          {isEn ? 'Module Temporarily Unavailable' : 'هذه الباقة غير مفعلة حالياً'}
        </h1>
        <button
          type="button"
          onClick={onBackToHub}
          className="px-4 py-2.5 rounded-xl bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950 text-xs font-bold"
        >
          {isEn ? 'Back to TYGOS Hub' : 'العودة إلى منصة TYGOS'}
        </button>
      </div>
    );
  }

  const renderSidebarBlock = (isMobile: boolean) => (
    <div className="rounded-2xl bg-[#0E2356] text-[#FAF6EE] p-4 space-y-4 border border-[#1E3A7A] shadow-xl">
      <button
        type="button"
        onClick={() => {
          onCloseDrawer();
          onBackToHub();
        }}
        className="w-full px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-extrabold text-[#FDBA74] flex items-center justify-between gap-2 transition-colors"
      >
        <span className="inline-flex items-center gap-1.5">
          <BackIcon className="w-3.5 h-3.5" />
          <span>{isEn ? 'Back to TYGOS Hub' : 'العودة لمنصة TYGOS'}</span>
        </span>
      </button>

      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/15">
        <div>
          <div className="text-xs font-extrabold text-white">
            {isEn ? spec.nameEn : spec.nameAr}
          </div>
          <div className="text-[10px] text-[#FDBA74] font-mono">TYGOS / {unitId}</div>
        </div>
        {isMobile ? (
          <button
            type="button"
            onClick={onCloseDrawer}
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

      <div>
        <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#FDBA74] mb-2">
          {isEn ? 'Inside This Package' : 'مكونات وأقسام الباقة'}
        </div>
        <div className="space-y-1">
          {sections.map((sec, idx) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => handleSidebarSectionClick(idx)}
              className={`w-full text-start px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                activeSectionIdx === idx
                  ? 'bg-[#F97316] text-slate-950'
                  : 'text-[#FAF6EE]/90 hover:bg-white/10'
              }`}
            >
              {isEn ? sec.labelEn : sec.labelAr}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-3 border-t border-white/15 space-y-1.5">
        <button
          type="button"
          onClick={() => {
            onCloseDrawer();
            onEnterDemoWorkspace(UNIT_DEFAULT_TAB[unitId], 'admin');
          }}
          className="w-full px-3 py-2.5 rounded-xl bg-white text-[#0E2356] text-xs font-extrabold flex items-center justify-center gap-1.5 hover:opacity-95"
        >
          <Play className="w-3.5 h-3.5 text-[#F97316]" />
          <span>{isEn ? 'Open in Full Sandbox' : 'تجربة في لوحة التشغيل الكاملة'}</span>
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              onCloseDrawer();
              onOpenGlobalSearch();
            }}
            className="px-2 py-2 rounded-xl border border-white/20 text-[11px] font-bold hover:bg-white/10 flex items-center justify-center gap-1"
          >
            <Search className="w-3 h-3 text-[#FDBA74]" />
            <span>{isEn ? 'Search' : 'بحث'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onCloseDrawer();
              onOpenCostSimulator();
            }}
            className="px-2 py-2 rounded-xl border border-white/20 text-[11px] font-bold hover:bg-white/10 flex items-center justify-center gap-1"
          >
            <Sliders className="w-3 h-3 text-[#FDBA74]" />
            <span>{isEn ? 'Simulator' : 'المحاكاة'}</span>
          </button>
        </div>
      </div>

      <div className="pt-3 border-t border-white/15">
        <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#FDBA74] mb-2">
          {isEn ? 'Explore Other Free Packages' : 'استكشف باقي الباقات'}
        </div>
        <div className="space-y-1">
          {companionUnits.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => {
                onCloseDrawer();
                onSelectUnit(u.id);
              }}
              className="w-full text-start px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#FAF6EE]/85 hover:bg-white/10 flex items-center justify-between"
            >
              <span className="truncate">{isEn ? u.nameEn : `${u.nameAr} · ${u.nameEn}`}</span>
              <ArrowIcon className="w-3 h-3 text-[#F97316] shrink-0" />
            </button>
          ))}
        </div>
      </div>
      {/* Bottom Settings & Account Gear */}
      <div className="pt-3 border-t border-white/15 space-y-2">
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
                className="w-full py-2 px-3 rounded-xl bg-white text-[#0E2356] text-xs font-extrabold flex items-center justify-center gap-1.5 hover:opacity-90"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-[#F97316]" />
                <span>
                  {isSuperAdmin
                    ? isEn
                      ? 'Open Super Admin'
                      : 'فتح السوبر أدمن'
                    : isEn
                      ? 'My Dashboard'
                      : 'لوحة مطعمي'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onCloseDrawer();
                void signOutSupabase();
              }}
              className="w-full py-2 px-3 rounded-xl border border-rose-400/40 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30 text-xs font-bold flex items-center justify-center gap-1.5"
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
                onOpenAuth('register_restaurant', [unitId]);
              }}
              className="w-full py-2 px-3 rounded-xl bg-[#F97316] text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 hover:opacity-95"
            >
              <Store className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Register Free' : 'سجّل مجاناً الآن'}</span>
            </button>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onCloseDrawer();
                  onOpenAuth('signin', [unitId]);
                }}
                className="py-1.5 px-2 rounded-xl border border-white/20 text-[11px] font-bold hover:bg-white/10 flex items-center justify-center gap-1"
              >
                <LogIn className="w-3 h-3" />
                <span>{isEn ? 'Sign In' : 'دخول'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onCloseDrawer();
                  onOpenAuth('staff_portal', [unitId]);
                }}
                className="py-1.5 px-2 rounded-xl border border-white/20 text-[11px] font-bold hover:bg-white/10 flex items-center justify-center gap-1"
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

  const workbenchSuspenseFallback = (
    <div className="p-8 rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-white dark:bg-[#0F172A] flex items-center justify-center gap-3 text-xs font-bold">
      <div className="w-5 h-5 rounded-full border-2 border-[#F97316] border-t-transparent animate-spin" />
      <span>{isEn ? 'Loading interactive module workspace...' : 'جاري تحميل مساحة العمل التفاعلية...'}</span>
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
      className="min-h-screen flex flex-col justify-between soufra-landing-canvas bg-[#F7F2E8] text-[#0E2356] dark:bg-[#090D16] dark:text-[#FAF6EE]"
    >
      <div>
        {/* Mobile Drawer */}
        {drawerOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex no-print">
            <div className="fixed inset-0 bg-[#071A3D]/65 backdrop-blur-sm" onClick={onCloseDrawer} />
            <aside className="relative z-10 w-72 max-w-[85vw] h-full overflow-y-auto bg-[#0E2356] p-3 shadow-2xl">
              {renderSidebarBlock(true)}
            </aside>
          </div>
        )}

        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {desktopSidebarOpen && (
            <aside className="hidden lg:block lg:col-span-3 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl">
              {renderSidebarBlock(false)}
            </aside>
          )}

          <main className={`${desktopSidebarOpen ? 'lg:col-span-9' : 'lg:col-span-12'} space-y-6 min-w-0`}>
            {/* Top Visible Return Bar so Visitors Never Feel Trapped */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={onBackToHub}
                className="px-3.5 py-2 rounded-xl border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-[#0F172A] text-xs font-extrabold text-[#0E2356] dark:text-slate-100 hover:border-[#F97316] inline-flex items-center gap-2 shadow-sm transition-colors"
              >
                <BackIcon className="w-4 h-4 text-[#F97316]" />
                <span>{isEn ? 'Back to All TYGOS Packages' : 'العودة لمنصة TYGOS وكل الباقات'}</span>
              </button>

              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
                <Gift className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300" />
                <span>
                  {isEn ? 'Free Limited-Time Offer · No Commitment' : 'مجانية لفترة محدودة · تجربة كاملة بدون التزام'}
                </span>
              </span>
            </div>

            {/* Unit Hero Overview Card with Translucent Hospitality Photography */}
            <section className="relative overflow-hidden rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 sm:p-7 soufra-surface-card">
              {heroBgUrl && heroBgOpacity > 0 && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none">
                  <img
                    src={heroBgUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    style={{ opacity: heroBgOpacity }}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-white/80 via-white/70 to-white/92 dark:from-[#0F172A]/85 dark:via-[#0F172A]/75 dark:to-[#0F172A]/95" />
                </div>
              )}

              <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                <div className="md:col-span-7 space-y-3">
                  <div className="text-xs font-extrabold text-[#F97316]">{heroKicker}</div>

                  <h1 className="text-xl sm:text-3xl font-extrabold text-[#0E2356] dark:text-white leading-tight soufra-ink-heading">
                    {title}
                  </h1>

                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed soufra-ink-body">
                    {subtitle}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        document.getElementById('unit-live-workbench')?.scrollIntoView({ behavior: 'smooth' })
                      }
                      className="px-4 py-2.5 rounded-xl bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 hover:opacity-90 soufra-accent-cta"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Test Live Screens Below' : 'جرّب شاشات الباقة بالأسفل'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenAuth('register_restaurant', [unitId])}
                      className="px-3.5 py-2.5 rounded-xl bg-[#F97316] text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 hover:opacity-90"
                    >
                      <Store className="w-3.5 h-3.5" />
                      <span>
                        {isEn
                          ? cmsOverride?.ctaLabelEn || 'Try Free Now'
                          : cmsOverride?.ctaLabelAr || 'فعّل التجربة المجانية'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyShareLink()}
                      className="px-3 py-2.5 rounded-xl border border-[#E4D8C5] dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-xs font-bold inline-flex items-center gap-1.5 hover:border-[#F97316] transition-colors"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>
                        {copiedLink ? (isEn ? 'Copied' : 'تم النسخ') : isEn ? 'Share Link' : 'نسخ الرابط'}
                      </span>
                    </button>

                    {unitId === 'soufra' && (
                      <button
                        type="button"
                        onClick={onOpenDemoMenu}
                        className="px-3.5 py-2.5 rounded-xl border border-[#E4D8C5] dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-xs font-bold inline-flex items-center gap-1.5 hover:border-[#F97316]"
                      >
                        <QrCode className="w-3.5 h-3.5 text-[#F97316]" />
                        <span>{isEn ? 'Live Guest QR Menu' : 'معاينة منيو الضيف الحي'}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="md:col-span-5">
                  {mediaType !== 'none' && mediaUrl ? (
                    <div className="rounded-xl overflow-hidden border border-[#E4D8C5] dark:border-slate-800 shadow-lg">
                      <SmartMediaFrame url={mediaUrl} kindHint={mediaType} title={title} />
                    </div>
                  ) : (
                    <UnitPreviewCard unitId={unitId} lang={lang} accentHex={spec.accentHex} />
                  )}
                </div>
              </div>
            </section>

            {/* Clear Written Explanation of How This Package Works */}
            <section className="rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-[#0B1120] p-5 sm:p-6 space-y-4 soufra-surface-card rouh-reveal">
              <div className="space-y-1.5">
                <div className="text-xs font-extrabold text-[#F97316]">
                  {isEn ? 'How This Package Works' : 'كيف تعمل هذه الباقة وتخدم مطعمك؟'}
                </div>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed soufra-ink-body">
                  {isEn ? spec.descriptionEn : spec.descriptionAr}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {(isEn ? spec.featuresEn : spec.featuresAr).map((feat, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-[#E4D8C5] dark:border-slate-800 bg-white dark:bg-[#0F172A] flex items-start gap-2.5 text-xs font-semibold text-[#0E2356] dark:text-slate-200"
                  >
                    <Check className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Active Quick Guide Card */}
            {sections[activeSectionIdx] && (
              <div className="rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 soufra-surface-card">
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-[#F97316]">
                    {isEn ? 'Selected Interactive Section' : 'القسم المفتوح للتجربة حالياً'}
                  </div>
                  <div className="text-sm font-extrabold text-[#0E2356] dark:text-white">
                    {isEn ? sections[activeSectionIdx].labelEn : sections[activeSectionIdx].labelAr}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {isEn ? sections[activeSectionIdx].summaryEn : sections[activeSectionIdx].summaryAr}
                  </p>
                </div>
              </div>
            )}

            {/* LIVE INTERACTIVE WORKBENCH */}
            <section id="unit-live-workbench" className="space-y-3 rouh-reveal">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-[#0E2356] dark:text-white soufra-ink-heading">
                  {isEn
                    ? `Live ${spec.nameEn} Workspace`
                    : `شاشات التشغيل التفاعلية لباقة ${spec.nameAr}`}
                </h2>
                <span className="text-xs font-bold text-[#F97316]">
                  {isEn ? 'Try editing & testing freely' : 'جرّب الإضافة والتعديل بحرية تامة'}
                </span>
              </div>

              <Suspense fallback={workbenchSuspenseFallback}>{renderWorkbench()}</Suspense>
            </section>

            {/* Quick Feature Cards */}
            <div className="rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 space-y-4 soufra-surface-card rouh-reveal">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-[#0E2356] dark:text-white">
                  {isEn ? 'Key Advantages Included' : 'أبرز المزايا التي تحصل عليها'}
                </h2>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {spec.highlightsAr.length} {isEn ? 'highlights' : 'مميزات'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(isEn ? spec.highlightsEn : spec.highlightsAr).map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-[#E6D9C3]/70 dark:border-slate-800 bg-[#FAF6EE]/60 dark:bg-slate-900/70 flex items-start gap-2.5 text-xs font-semibold text-[#0E2356] dark:text-slate-200"
                  >
                    <Check className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Free Expansion Strip with Return Option */}
            <div className="rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-[#0B1120] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 soufra-surface-card">
              <div className="space-y-1">
                <div className="text-sm font-extrabold text-[#0E2356] dark:text-white inline-flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#F97316]" />
                  <span>
                    {isEn ? 'Ready to Try This Package on Your Venue?' : 'جاهز لتجربة الباقة على منشأتك؟'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {isEn
                    ? `Start ${spec.nameEn} free during our launch window — add more modules anytime onto the same account.`
                    : `فعّل ${spec.nameAr} الآن مجاناً لفترة محدودة — ويمكنك ضم أي باقات أخرى لاحقاً على نفس الحساب بدون إعادة إدخال بيانات.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onBackToHub}
                  className="px-3.5 py-2.5 rounded-xl border border-[#D8CBB4] dark:border-slate-700 text-xs font-bold hover:border-[#F97316]"
                >
                  {isEn ? 'All 8 Packages' : 'عودة لكل الباقات'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register_restaurant', [unitId])}
                  className="px-4 py-2.5 rounded-xl bg-[#F97316] text-slate-950 text-xs font-extrabold whitespace-nowrap hover:opacity-90"
                >
                  {isEn ? 'Start Free Trial Now' : 'ابدأ التجربة المجانية'}
                </button>
              </div>
            </div>
          </main>
        </div>
      </div>

      <TygosMiniFooter
        lang={lang}
        activeUnitNameAr={spec.nameAr}
        activeUnitNameEn={spec.nameEn}
        onGoTygosHub={onBackToHub}
      />
    </div>
  );
};
