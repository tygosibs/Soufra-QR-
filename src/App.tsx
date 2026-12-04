import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { TygosProvider } from './contexts/TygosContext';
import { MainRoute, TopNav } from './components/TopNav';
import { LandingHub } from './components/LandingHub';
import { SanforChatbotWidget } from './components/SanforChatbotWidget';
import { TygosLandingHub } from './components/tygos/TygosLandingHub';
import { TygosMiniFooter } from './components/tygos/TygosMiniFooter';
import { getTygosUnitSpec, TYGOS_UNITS_CATALOG } from './data/tygosUnits';
import type { DashboardTab } from './components/dashboard/RestaurantDashboard';
import type { ThemeId } from './types/soufra';
import type { TygosUnitId } from './types/tygos';

const TygosUnitLandingPage = lazy(() =>
  import('./components/tygos/TygosUnitLandingPage').then((m) => ({
    default: m.TygosUnitLandingPage,
  })),
);
const TigoAssistantWidget = lazy(() =>
  import('./components/tygos/TigoAssistantWidget').then((m) => ({
    default: m.TigoAssistantWidget,
  })),
);
const RestaurantDashboard = lazy(() =>
  import('./components/dashboard/RestaurantDashboard').then((m) => ({
    default: m.RestaurantDashboard,
  })),
);
const KitchenDepartmentsView = lazy(() =>
  import('./components/kds/KitchenDepartmentsView').then((m) => ({
    default: m.KitchenDepartmentsView,
  })),
);
const PublicQrMenuView = lazy(() =>
  import('./components/menu/PublicQrMenuView').then((m) => ({
    default: m.PublicQrMenuView,
  })),
);
const SuperAdminConsole = lazy(() =>
  import('./components/superadmin/SuperAdminConsole').then((m) => ({
    default: m.SuperAdminConsole,
  })),
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({
    default: m.AuthModal,
  })),
);
const GlobalSearchModal = lazy(() =>
  import('./components/tygos/GlobalSearchModal').then((m) => ({
    default: m.GlobalSearchModal,
  })),
);
const CostSimulationModal = lazy(() =>
  import('./components/tygos/CostSimulationModal').then((m) => ({
    default: m.CostSimulationModal,
  })),
);
const AuditSecurityModal = lazy(() =>
  import('./components/tygos/AuditSecurityModal').then((m) => ({
    default: m.AuditSecurityModal,
  })),
);

const VALID_UNIT_IDS = new Set<string>(TYGOS_UNITS_CATALOG.map((u) => u.id));
const UNIT_PRIMARY_TAB: Record<TygosUnitId, DashboardTab> = {
  soufra: 'menu',
  salaty: 'cashier_pos',
  taklefy: 'taklefy_cost',
  hesabaty: 'hesabaty_finance',
  fareeqy: 'fareeqy_hr',
  amelai: 'amelai_crm',
  kayan: 'kayan_erp',
  alqayed: 'alqayed_bi',
};
const SOUFRA_SANFOR_TABS = new Set<string>([
  'menu',
  'themes',
  'tables_qr',
  'whatsapp',
  'printer',
  'stations',
  'smart_guide',
]);

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#090D16] text-white p-6">
          <div className="max-w-md w-full p-6 rounded-2xl border border-rose-500/40 bg-[#131A29] space-y-3 text-center">
            <h2 className="text-lg font-bold text-rose-400">Unexpected Interface Error</h2>
            <p className="text-xs text-slate-300 font-mono">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#F97316] text-slate-950 text-xs font-bold"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function getMenuSlugFromLocation(): string {
  if (typeof window === 'undefined') return '';
  const pathMatch = window.location.pathname.match(/^\/m\/([^/?#]+)/i);
  if (pathMatch?.[1]) {
    try {
      return decodeURIComponent(pathMatch[1]).trim();
    } catch {
      return pathMatch[1].trim();
    }
  }
  const params = new URLSearchParams(window.location.search);
  return (params.get('menu') || '').trim();
}

function getUnitIdFromLocation(): TygosUnitId | null {
  if (typeof window === 'undefined') return null;
  const pathMatch = window.location.pathname.match(/^\/u\/([^/?#]+)/i);
  if (pathMatch?.[1]) {
    const raw = pathMatch[1].trim().toLowerCase();
    if (VALID_UNIT_IDS.has(raw)) return raw as TygosUnitId;
  }
  const params = new URLSearchParams(window.location.search);
  const qUnit = (params.get('unit') || '').trim().toLowerCase();
  if (VALID_UNIT_IDS.has(qUnit)) return qUnit as TygosUnitId;
  return null;
}

function getInitialRoute(): { route: MainRoute; unitId: TygosUnitId } {
  if (getMenuSlugFromLocation()) return { route: 'menu', unitId: 'soufra' };
  const locUnit = getUnitIdFromLocation();
  if (locUnit) return { route: 'unit', unitId: locUnit };
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'soufra') return { route: 'soufra_showcase', unitId: 'soufra' };
  }
  return { route: 'landing', unitId: 'soufra' };
}

function setMetaContent(selector: string, content: string) {
  if (typeof document === 'undefined') return;
  const el = document.querySelector(selector);
  if (el) el.setAttribute('content', content);
}

function AppShell() {
  const {
    lang,
    restaurants,
    activeRestaurant,
    allThemes,
    setActiveRestaurantId,
    updateThemeSettings,
    resolveMenuBySlug,
    clearPublicMenuOverride,
    isAuthenticated,
    isSuperAdmin,
    activeStaffUser,
    authError,
  } = useApp();
  const initialLoc = getInitialRoute();
  const [route, setRoute] = useState<MainRoute>(initialLoc.route);
  const [activeUnitId, setActiveUnitId] = useState<TygosUnitId>(initialLoc.unitId);
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('analytics');
  const [dashboardSidebarOpen, setDashboardSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [landingDrawerOpen, setLandingDrawerOpen] = useState(false);
  const [publicSidebarOpen, setPublicSidebarOpen] = useState<boolean>(true);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSectionLabel, setActiveSectionLabel] = useState('');
  const [tableParam, setTableParam] = useState<string>('T-01');
  const [hallParam, setHallParam] = useState<string>('Main Dining');
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'signin' | 'register_restaurant' | 'staff_portal'>('signin');
  const [authInitialUnits, setAuthInitialUnits] = useState<TygosUnitId[] | undefined>(undefined);
  const [portalSlugParam, setPortalSlugParam] = useState<string>('');
  const [portalUserParam, setPortalUserParam] = useState<string>('');
  const [resolvingMenu, setResolvingMenu] = useState<boolean>(() => Boolean(getMenuSlugFromLocation()));
  const [menuNotFoundSlug, setMenuNotFoundSlug] = useState<string>('');
  const [demoWorkspaceActive, setDemoWorkspaceActive] = useState<boolean>(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState<boolean>(false);
  const [costSimulatorOpen, setCostSimulatorOpen] = useState<boolean>(false);
  const [auditModalOpen, setAuditModalOpen] = useState<boolean>(false);
  const urlBootHandledRef = useRef<boolean>(false);

  // Global Ctrl+K / Cmd+K quick search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setGlobalSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleScrollSpyChange = useCallback((pct: number, label: string) => {
    setScrollProgress(pct);
    setActiveSectionLabel(label);
  }, []);

  const clearPortalQueryParams = useCallback(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (
      params.has('portal') ||
      params.has('user') ||
      params.has('admin') ||
      params.has('signup') ||
      params.has('auth_mode')
    ) {
      params.delete('portal');
      params.delete('user');
      params.delete('admin');
      params.delete('signup');
      params.delete('auth_mode');
      const nextSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`,
      );
    }
  }, []);

  const navigateRoute = useCallback(
    (nextRoute: MainRoute) => {
      setLandingDrawerOpen(false);
      if (nextRoute !== 'menu') {
        clearPublicMenuOverride();
        setMenuNotFoundSlug('');
        setResolvingMenu(false);
        if (!isAuthenticated) {
          const demoSafe =
            restaurants.find((r) => r.id === 'rest_saffron') ||
            restaurants.find((r) => r.id.startsWith('rest_'));
          if (demoSafe && activeRestaurant.id !== demoSafe.id) {
            setActiveRestaurantId(demoSafe.id);
          }
        }
      }
      if (typeof window !== 'undefined') {
        if (nextRoute === 'landing') {
          window.history.replaceState({}, '', '/');
        } else if (nextRoute === 'soufra_showcase') {
          window.history.replaceState({}, '', '/?view=soufra');
        } else if (nextRoute !== 'menu' && nextRoute !== 'unit') {
          const hasPath = /^\/(m|u)\/[^/?#]+/i.test(window.location.pathname);
          const params = new URLSearchParams(window.location.search);
          if (
            hasPath ||
            params.has('menu') ||
            params.has('unit') ||
            params.has('view') ||
            params.has('signup') ||
            params.has('auth_mode')
          ) {
            params.delete('menu');
            params.delete('table');
            params.delete('hall');
            params.delete('unit');
            params.delete('view');
            params.delete('signup');
            params.delete('auth_mode');
            const nextSearch = params.toString();
            window.history.replaceState({}, '', nextSearch ? `/?${nextSearch}` : '/');
          }
        }
      }
      setRoute(nextRoute);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [activeRestaurant.id, clearPublicMenuOverride, isAuthenticated, restaurants, setActiveRestaurantId],
  );

  const handleOpenUnit = useCallback(
    (unitId: TygosUnitId) => {
      setLandingDrawerOpen(false);
      clearPublicMenuOverride();
      setMenuNotFoundSlug('');
      setResolvingMenu(false);
      setActiveUnitId(unitId);
      setRoute('unit');
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, '', `/u/${unitId}`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [clearPublicMenuOverride],
  );

  const enterDemoWorkspace = useCallback(
    (tab?: DashboardTab, targetRoute: 'admin' | 'kds' = 'admin') => {
      if (!isAuthenticated) {
        const demoRest =
          restaurants.find((r) => r.id === 'rest_saffron') ||
          restaurants.find((r) => r.id.startsWith('rest_'));
        if (demoRest) setActiveRestaurantId(demoRest.id);
        setDemoWorkspaceActive(true);
      }
      if (tab) {
        setDashboardTab(tab);
      }
      navigateRoute(targetRoute);
    },
    [isAuthenticated, navigateRoute, restaurants, setActiveRestaurantId],
  );

  const exitDemoWorkspace = useCallback(() => {
    setDemoWorkspaceActive(false);
    navigateRoute('landing');
  }, [navigateRoute]);

  // Dynamic <title> and social share metadata per TYGOS route / unit / menu
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let title = 'TYGOS — منظومة إدارة المطاعم والكافيهات والقرى السياحية';
    let desc =
      'منظومة TYGOS المعيارية للضيافة: سفرة QR، صالتي للكاشير والصالة، تكاليفي، حساباتي، فريقي، عملائي، كيان، والقائد BI بحساب واحد.';
    let img = '/assets/aistudio/Tygos_program_logo_5b286131.png';

    if (route === 'unit') {
      const spec = getTygosUnitSpec(activeUnitId);
      title =
        lang === 'en'
          ? `TYGOS · ${spec.nameEn} — ${spec.taglineEn}`
          : `TYGOS · ${spec.nameAr} (${spec.nameEn}) — ${spec.taglineAr}`;
      desc = lang === 'en' ? spec.taglineEn : spec.taglineAr;
      if (activeUnitId === 'soufra') {
        img = '/assets/aistudio/soufra_QR_logo_218efa08.png';
      }
    } else if (route === 'soufra_showcase') {
      title = lang === 'en' ? 'Soufra QR — Smart Digital Menu & Ordering' : 'سفرة QR | نظام المنيو الذكي والضيافة';
      desc =
        lang === 'en'
          ? 'Digital QR Menu with 75+ designs, live ordering, thermal printing, and Sanfor assistant.'
          : 'منظومة سفرة QR للضيافة الرقمية: أكثر من 75 تصميماً للمنيو، طلبات الطاولات، شاشات المطبخ، وسنفور الشطور.';
      img = '/assets/aistudio/soufra_QR_logo_218efa08.png';
    } else if (route === 'menu') {
      const name = lang === 'en' ? activeRestaurant.nameEn : activeRestaurant.nameAr;
      title = `${name} — ${lang === 'en' ? 'Digital Menu | Soufra QR' : 'المنيو الإلكتروني | سفرة QR'}`;
      desc = lang === 'en' ? activeRestaurant.taglineEn : activeRestaurant.taglineAr;
      img = activeRestaurant.logoUrl || '/assets/aistudio/soufra_QR_logo_218efa08.png';
    }

    document.title = title;
    setMetaContent('meta[name="description"]', desc);
    setMetaContent('meta[property="og:title"]', title);
    setMetaContent('meta[property="og:description"]', desc);
    setMetaContent('meta[property="og:image"]', img);
    setMetaContent('meta[name="twitter:title"]', title);
    setMetaContent('meta[name="twitter:description"]', desc);
    setMetaContent('meta[name="twitter:image"]', img);
  }, [route, activeUnitId, activeRestaurant, lang]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tbl = params.get('table');
    const hall = params.get('hall');
    const portalSlug = params.get('portal');
    const portalUser = params.get('user');
    const adminAccess = params.get('admin');
    const locUnit = getUnitIdFromLocation();
    const wantsSignup = params.get('signup') === '1' || params.get('auth_mode') === 'signup';

    if (tbl) setTableParam(tbl);
    if (hall) setHallParam(hall);

    if (urlBootHandledRef.current) {
      return;
    }

    if (portalSlug && !isAuthenticated) {
      urlBootHandledRef.current = true;
      const found = restaurants.find(
        (r) =>
          r.slug.toLowerCase() === portalSlug.toLowerCase() ||
          (r.facilityCode && r.facilityCode.toLowerCase() === portalSlug.toLowerCase()),
      );
      if (found) setActiveRestaurantId(found.id);
      setPortalSlugParam(portalSlug);
      if (portalUser) setPortalUserParam(portalUser);
      setAuthTab('staff_portal');
      setAuthOpen(true);
    } else if (locUnit && wantsSignup && (!isAuthenticated || activeRestaurant.id === 'empty_placeholder')) {
      urlBootHandledRef.current = true;
      setAuthInitialUnits([locUnit]);
      setAuthTab('register_restaurant');
      setAuthOpen(true);
    } else if (adminAccess === '1' && !isAuthenticated) {
      urlBootHandledRef.current = true;
      const modeParam = params.get('auth_mode');
      if (locUnit) setAuthInitialUnits([locUnit]);
      setAuthTab(modeParam === 'signup' ? 'register_restaurant' : 'signin');
      setAuthOpen(true);
    }
  }, [isAuthenticated, activeRestaurant.id, restaurants, setActiveRestaurantId]);

  useEffect(() => {
    const slug = getMenuSlugFromLocation();
    if (!slug) {
      setResolvingMenu(false);
      setMenuNotFoundSlug('');
      return;
    }
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const tbl = params.get('table');
    const hall = params.get('hall');
    if (tbl) setTableParam(tbl);
    if (hall) setHallParam(hall);
    setRoute('menu');
    setResolvingMenu(true);
    setMenuNotFoundSlug('');

    const failsafeTimer = window.setTimeout(() => {
      if (!cancelled) {
        setResolvingMenu(false);
        setMenuNotFoundSlug(slug);
      }
    }, 9000);

    void resolveMenuBySlug(slug)
      .then((resolved) => {
        if (cancelled) return;
        window.clearTimeout(failsafeTimer);
        if (!resolved) {
          setMenuNotFoundSlug(slug);
        } else {
          setMenuNotFoundSlug('');
        }
        setResolvingMenu(false);
      })
      .catch(() => {
        if (cancelled) return;
        window.clearTimeout(failsafeTimer);
        setMenuNotFoundSlug(slug);
        setResolvingMenu(false);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(failsafeTimer);
    };
  }, [resolveMenuBySlug]);

  useEffect(() => {
    if (authError) {
      setAuthTab('signin');
      setAuthOpen(true);
    }
  }, [authError]);

  useEffect(() => {
    const hasMenuRoute = Boolean(getMenuSlugFromLocation());
    if (!isAuthenticated) {
      if (!hasMenuRoute && route === 'superadmin') {
        setRoute('landing');
      } else if (!hasMenuRoute && !demoWorkspaceActive && (route === 'admin' || route === 'kds')) {
        setRoute('landing');
      }
      return;
    }

    if (demoWorkspaceActive) {
      setDemoWorkspaceActive(false);
    }

    try {
      const intent = localStorage.getItem('soufra_oauth_intent');
      const savedUnitsRaw = localStorage.getItem('tygos_oauth_units');
      if (intent === 'register_restaurant') {
        localStorage.removeItem('soufra_oauth_intent');
        localStorage.removeItem('tygos_oauth_units');
        if (savedUnitsRaw) {
          try {
            const parsed = JSON.parse(savedUnitsRaw);
            if (Array.isArray(parsed)) {
              const valid = parsed.filter(
                (u): u is TygosUnitId => typeof u === 'string' && VALID_UNIT_IDS.has(u),
              );
              if (valid.length > 0) setAuthInitialUnits(valid);
            }
          } catch {
            // ignore invalid stored units
          }
        }
        setAuthTab('register_restaurant');
        setAuthOpen(true);
      } else if (intent === 'signin') {
        localStorage.removeItem('soufra_oauth_intent');
        localStorage.removeItem('tygos_oauth_units');
        setAuthOpen(false);
      }
    } catch {
      // ignore storage errors
    }

    if (!hasMenuRoute && route === 'landing' && !getUnitIdFromLocation()) {
      if (isSuperAdmin) {
        setRoute('superadmin');
      } else if (activeStaffUser) {
        const hasAdmin = activeStaffUser.allowedScreens.some((s) =>
          ['cashier', 'hall_manager', 'staff_management', 'menu_editor', 'shift_reports', 'captain', 'host', 'accountant'].includes(s),
        );
        setRoute(activeStaffUser.allowedStations.length > 0 && !hasAdmin ? 'kds' : 'admin');
      } else {
        setRoute('admin');
      }
    }
  }, [isAuthenticated, isSuperAdmin, activeStaffUser, route, demoWorkspaceActive]);

  const handleOpenTableMenu = (tbl: string, hall: string) => {
    setTableParam(tbl);
    setHallParam(hall);
    setMenuNotFoundSlug('');
    setResolvingMenu(false);
    setRoute('menu');
  };

  const handlePreviewTheme = (themeId: ThemeId) => {
    const meta = allThemes.find((t) => t.id === themeId);
    if (meta) {
      updateThemeSettings(
        meta.id,
        meta.recommendedColor,
        meta.isDark ? 'dark' : 'light',
        activeRestaurant.menuColumns,
        {
          lightThemeColors: meta.lightColors,
          darkThemeColors: meta.darkColors,
        },
      );
    }
    setMenuNotFoundSlug('');
    setResolvingMenu(false);
    setRoute('menu');
  };

  const openAuthModal = (
    mode: 'signin' | 'register_restaurant' | 'staff_portal' = 'signin',
    initialUnits?: TygosUnitId[],
  ) => {
    setAuthTab(mode);
    setAuthInitialUnits(initialUnits);
    setAuthOpen(true);
  };

  const handleStaffRouted = (allowedScreens: string[], allowedStations: string[]) => {
    clearPortalQueryParams();
    const hasAdmin = allowedScreens.some((s) =>
      ['cashier', 'hall_manager', 'staff_management', 'menu_editor', 'shift_reports', 'captain', 'host', 'accountant'].includes(s),
    );
    if (allowedStations.length > 0 && !hasAdmin) {
      navigateRoute('kds');
    } else {
      navigateRoute('admin');
    }
  };

  const handleGoWorkspaceHome = () => {
    if (!isAuthenticated) {
      navigateRoute('landing');
      return;
    }
    if (isSuperAdmin) {
      navigateRoute('superadmin');
      return;
    }
    if (activeStaffUser) {
      const hasAdmin = activeStaffUser.allowedScreens.some((s) =>
        ['cashier', 'hall_manager', 'staff_management', 'menu_editor', 'shift_reports', 'captain', 'host', 'accountant'].includes(s),
      );
      navigateRoute(activeStaffUser.allowedStations.length > 0 && !hasAdmin ? 'kds' : 'admin');
      return;
    }
    setDashboardTab('analytics');
    navigateRoute('admin');
  };

  const activeMenuBranch =
    activeRestaurant.branches?.find((b) => b.id === activeRestaurant.activeBranchId) ||
    activeRestaurant.branches?.[0];

  // Strict Assistant Mutual Exclusivity: Sanfor ONLY in Soufra QR contexts; Tigo everywhere else
  const subscribed = activeRestaurant.subscribedUnits || ['soufra'];
  const isSoufraOnlyTenant = subscribed.length === 1 && subscribed[0] === 'soufra';
  const showSanfor =
    route === 'menu' ||
    route === 'soufra_showcase' ||
    (route === 'unit' && activeUnitId === 'soufra') ||
    (route === 'admin' && (SOUFRA_SANFOR_TABS.has(dashboardTab) || isSoufraOnlyTenant));

  const activeUnitLabel = (() => {
    if (route === 'soufra_showcase' || route === 'menu') {
      return { ar: 'سفرة | Soufra QR', en: 'Soufra QR' };
    }
    if (route === 'kds') {
      return { ar: 'صالتي KDS | المطبخ', en: 'Salaty KDS' };
    }
    if (route === 'superadmin') {
      return { ar: 'إدارة منظومة TYGOS', en: 'TYGOS Super Admin' };
    }
    if (route === 'admin') {
      if (dashboardTab === 'taklefy_cost') return { ar: 'تكاليفي | Taklefy', en: 'Taklefy Cost & Stock' };
      if (dashboardTab === 'hesabaty_finance') return { ar: 'حساباتي | Hesabaty', en: 'Hesabaty Finance' };
      if (dashboardTab === 'fareeqy_hr') return { ar: 'فريقي | Fareeqy', en: 'Fareeqy HR' };
      if (dashboardTab === 'amelai_crm') return { ar: 'عملائي | Amelai', en: 'Amelai CRM' };
      if (dashboardTab === 'kayan_erp') return { ar: 'كيان | Kayan ERP', en: 'Kayan Unified ERP' };
      if (dashboardTab === 'alqayed_bi') return { ar: 'القائد | Al Qayed BI', en: 'Al Qayed BI' };
      if (dashboardTab === 'cashier_pos' || dashboardTab === 'captain_floor' || dashboardTab === 'host_floor') {
        return { ar: 'صالتي | Salaty POS', en: 'Salaty POS & Floor' };
      }
      return { ar: 'سفرة | Soufra QR', en: 'Soufra QR' };
    }
    return { ar: 'سفرة | Soufra QR', en: 'Soufra QR' };
  })();

  const routeSuspenseFallback = (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="px-6 py-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 flex items-center gap-3 shadow-sm">
        <div className="w-5 h-5 rounded-full border-2 border-[#E8833A] border-t-transparent animate-spin" />
        <span className="text-xs font-bold text-[#0E1B3D] dark:text-slate-200">
          {lang === 'en' ? 'Loading workspace...' : 'جاري تحميل الشاشة...'}
        </span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col justify-between overflow-x-clip bg-[#F3EBDD] text-[#0E1B3D] dark:bg-[#090D16] dark:text-[#F8FAFC] transition-colors">
      <div>
        <TopNav
          currentRoute={route}
          activeUnitId={activeUnitId}
          onNavigate={navigateRoute}
          onOpenUnit={handleOpenUnit}
          lang={lang}
          restaurantSlug={activeMenuBranch?.menuSlug || activeRestaurant.slug}
          sidebarOpen={dashboardSidebarOpen}
          onToggleSidebar={() => setDashboardSidebarOpen((prev) => !prev)}
          onGoWorkspaceHome={handleGoWorkspaceHome}
          scrollProgress={scrollProgress}
          activeSectionLabel={activeSectionLabel}
          onToggleLandingDrawer={() => {
            if (typeof window !== 'undefined' && window.innerWidth < 1024 && route !== 'soufra_showcase') {
              setLandingDrawerOpen((prev) => !prev);
            } else if (route === 'soufra_showcase') {
              setLandingDrawerOpen((prev) => !prev);
            } else {
              setPublicSidebarOpen((prev) => !prev);
            }
          }}
          onOpenAuth={(mode) =>
            openAuthModal(
              mode,
              route === 'unit'
                ? [activeUnitId]
                : route === 'soufra_showcase'
                  ? ['soufra']
                  : undefined,
            )
          }
          demoWorkspaceActive={demoWorkspaceActive}
          onExitDemoWorkspace={exitDemoWorkspace}
          onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
          onOpenCostSimulator={() => setCostSimulatorOpen(true)}
        />

        {route === 'landing' && (
          <TygosLandingHub
            drawerOpen={landingDrawerOpen}
            desktopSidebarOpen={publicSidebarOpen}
            onToggleDesktopSidebar={() => setPublicSidebarOpen((prev) => !prev)}
            onCloseDrawer={() => setLandingDrawerOpen(false)}
            onOpenUnit={handleOpenUnit}
            onOpenSoufraShowcase={() => navigateRoute('soufra_showcase')}
            onEnterDemoWorkspace={enterDemoWorkspace}
            onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
            onOpenCostSimulator={() => setCostSimulatorOpen(true)}
            onOpenAuditLog={() => setAuditModalOpen(true)}
            onOpenAuth={openAuthModal}
          />
        )}

        <Suspense fallback={routeSuspenseFallback}>
          {route === 'unit' && (
            <TygosUnitLandingPage
              unitId={activeUnitId}
              drawerOpen={landingDrawerOpen}
              desktopSidebarOpen={publicSidebarOpen}
              onToggleDesktopSidebar={() => setPublicSidebarOpen((prev) => !prev)}
              onCloseDrawer={() => setLandingDrawerOpen(false)}
              onBackToHub={() => navigateRoute('landing')}
              onSelectUnit={handleOpenUnit}
              onOpenSoufraShowcase={() => navigateRoute('soufra_showcase')}
              onOpenDemoMenu={() => {
                setMenuNotFoundSlug('');
                setResolvingMenu(false);
                setRoute('menu');
              }}
              onEnterDemoWorkspace={enterDemoWorkspace}
              onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
              onOpenCostSimulator={() => setCostSimulatorOpen(true)}
              onOpenAuth={openAuthModal}
            />
          )}

          {route === 'soufra_showcase' && (
            <LandingHub
              onNavigate={navigateRoute}
              onPreviewTheme={handlePreviewTheme}
              onOpenAuth={(mode) => openAuthModal(mode, ['soufra'])}
              drawerOpen={landingDrawerOpen}
              onCloseDrawer={() => setLandingDrawerOpen(false)}
              onScrollSpyChange={handleScrollSpyChange}
            />
          )}

          {route === 'admin' && (
            <RestaurantDashboard
              activeTab={dashboardTab}
              onSelectTab={setDashboardTab}
              sidebarOpen={dashboardSidebarOpen}
              onSetSidebarOpen={setDashboardSidebarOpen}
              onOpenTableMenu={handleOpenTableMenu}
              onOpenAuth={() => openAuthModal('signin')}
              onRegisterEstablishment={() => openAuthModal('register_restaurant')}
              onOpenMenuPreview={() => {
                setMenuNotFoundSlug('');
                setResolvingMenu(false);
                setRoute('menu');
              }}
              onOpenKds={() => navigateRoute('kds')}
              onBackToSuperAdmin={isSuperAdmin ? () => navigateRoute('superadmin') : undefined}
              demoWorkspaceActive={demoWorkspaceActive}
              onExitDemoWorkspace={exitDemoWorkspace}
              onBackToHub={() => navigateRoute('landing')}
              onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
              onOpenCostSimulator={() => setCostSimulatorOpen(true)}
              onOpenAuditLog={() => setAuditModalOpen(true)}
            />
          )}

          {route === 'kds' && <KitchenDepartmentsView />}

          {route === 'menu' && (
            resolvingMenu ? (
              <div className="min-h-[70vh] flex items-center justify-center p-6">
                <div className="max-w-sm w-full p-6 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 text-center space-y-2 shadow-sm">
                  <div className="w-8 h-8 rounded-full border-2 border-[#E8833A] border-t-transparent animate-spin mx-auto" />
                  <div className="text-sm font-bold text-[#0E1B3D] dark:text-white">
                    {lang === 'en' ? 'Loading Menu...' : 'جاري فتح المنيو الإلكتروني...'}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono" dir="ltr">
                    /m/{getMenuSlugFromLocation()}
                  </div>
                </div>
              </div>
            ) : menuNotFoundSlug ? (
              <div className="min-h-[70vh] flex items-center justify-center p-6">
                <div className="max-w-md w-full p-6 rounded-2xl border border-rose-500/30 bg-[#FBF7EF] dark:bg-slate-900 text-center space-y-3 shadow-sm">
                  <h2 className="text-base font-bold text-[#0E1B3D] dark:text-white">
                    {lang === 'en' ? 'Menu Link Not Found' : 'لم يتم العثور على رابط هذا المنيو'}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {lang === 'en'
                      ? `No restaurant or branch matches "/m/${menuNotFoundSlug}". Please verify the link with the establishment.`
                      : `لا يوجد مطعم أو فرع مسجل بالرابط "/m/${menuNotFoundSlug}". تأكد من كتابة الرابط بشكل صحيح أو تواصل مع المنشأة.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateRoute('landing')}
                    className="px-4 py-2 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 text-xs font-bold hover:opacity-90"
                  >
                    {lang === 'en' ? 'Back to TYGOS Hub' : 'العودة إلى الرئيسية'}
                  </button>
                </div>
              </div>
            ) : (
              <PublicQrMenuView initialTable={tableParam} initialHall={hallParam} />
            )
          )}

          {route === 'superadmin' && (
            <SuperAdminConsole
              onOpenAuth={() => openAuthModal('signin')}
              onEnterRestaurant={(restId) => {
                setActiveRestaurantId(restId);
                setDashboardTab('analytics');
                navigateRoute('admin');
              }}
            />
          )}
        </Suspense>
      </div>

      {/* Tiny TYGOS Footer on sub-modules (unit view handles its own mini footer) */}
      {(route === 'soufra_showcase' || route === 'admin' || route === 'kds' || route === 'menu' || route === 'superadmin') && (
        <TygosMiniFooter
          lang={lang}
          activeUnitNameAr={activeUnitLabel.ar}
          activeUnitNameEn={activeUnitLabel.en}
          onGoTygosHub={() => navigateRoute('landing')}
          compact={route === 'menu' || route === 'kds'}
        />
      )}

      {authOpen && (
        <Suspense fallback={null}>
          <AuthModal
            open={authOpen}
            initialTab={authTab}
            initialUnits={authInitialUnits}
            initialPortalSlug={portalSlugParam}
            initialPortalUsername={portalUserParam}
            onClose={() => {
              clearPortalQueryParams();
              setAuthOpen(false);
            }}
            onOwnerRegistered={(registeredUnits) => {
              clearPortalQueryParams();
              try {
                sessionStorage.removeItem('soufra_dash_tab_v1');
              } catch {
                // ignore
              }
              const targetUnits =
                registeredUnits && registeredUnits.length > 0
                  ? registeredUnits
                  : activeRestaurant.subscribedUnits || [];
              const targetTab: DashboardTab =
                targetUnits.length === 1
                  ? UNIT_PRIMARY_TAB[targetUnits[0]] || 'analytics'
                  : targetUnits.includes('kayan')
                    ? 'kayan_erp'
                    : 'analytics';
              setDashboardTab(targetTab);
              navigateRoute('admin');
            }}
            onSuperAdminAuthenticated={() => {
              clearPortalQueryParams();
              navigateRoute('superadmin');
            }}
            onStaffAuthenticated={handleStaffRouted}
          />
        </Suspense>
      )}

      {globalSearchOpen && (
        <Suspense fallback={null}>
          <GlobalSearchModal
            open={globalSearchOpen}
            onClose={() => setGlobalSearchOpen(false)}
            onOpenUnit={handleOpenUnit}
            onEnterWorkspaceTab={(tab) => enterDemoWorkspace(tab, 'admin')}
            onOpenSoufraShowcase={() => navigateRoute('soufra_showcase')}
            onOpenKds={() => enterDemoWorkspace(undefined, 'kds')}
          />
        </Suspense>
      )}

      {costSimulatorOpen && (
        <Suspense fallback={null}>
          <CostSimulationModal
            open={costSimulatorOpen}
            onClose={() => setCostSimulatorOpen(false)}
          />
        </Suspense>
      )}

      {auditModalOpen && (
        <Suspense fallback={null}>
          <AuditSecurityModal
            open={auditModalOpen}
            onClose={() => setAuditModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Strict Assistant Isolation: Sanfor ONLY on Soufra QR contexts; Tigo everywhere else */}
      {showSanfor ? (
        <SanforChatbotWidget currentRoute={route} activeDashboardTab={dashboardTab} />
      ) : (
        <Suspense fallback={null}>
          <TigoAssistantWidget
            currentRoute={route}
            activeUnitId={activeUnitId}
            activeDashboardTab={dashboardTab}
            onNavigateTab={(tab) => {
              enterDemoWorkspace(tab, 'admin');
            }}
            onOpenUnit={handleOpenUnit}
            onOpenAuth={(mode) => openAuthModal(mode)}
          />
        </Suspense>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <TygosProvider>
          <AppShell />
        </TygosProvider>
      </AppProvider>
    </AppErrorBoundary>
  );
}
