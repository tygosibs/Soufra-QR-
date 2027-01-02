import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { TygosProvider } from './contexts/TygosContext';
import { MainRoute, TopNav } from './components/TopNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { LandingHub } from './components/LandingHub';
import { SanforChatbotWidget } from './components/SanforChatbotWidget';
import { TygosLandingHub } from './components/tygos/TygosLandingHub';
import { TygosMiniFooter } from './components/tygos/TygosMiniFooter';
import { getTygosUnitSpec, TYGOS_UNITS_CATALOG } from './data/tygosUnits';
import { getRouteSeoMeta, toAbsoluteMediaUrl } from './lib/routeSeoMeta';
import { playTactileClickSound } from './lib/alertSound';
import { setTygosDemoWriteBlocked } from './lib/tygosCloudSync';
import { clearStoredRecoveryUrl, isRecoveryHandoffActive } from './lib/recoveryHandoff';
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
const ResetPasswordPage = lazy(() =>
  import('./components/ResetPasswordPage').then((m) => ({
    default: m.ResetPasswordPage,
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
        <div className="min-h-screen flex items-center justify-center bg-[#081536] text-[#F5EDE0] p-6">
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

function getMenuLocationFromWindow(): { slug: string; table?: string; hall?: string } {
  if (typeof window === 'undefined') return { slug: '' };
  const pathMatch = window.location.pathname.match(
    /^\/m\/([^/?#]+)(?:\/table\/([^/?#]+))?(?:\/hall\/([^/?#]+))?/i,
  );
  if (pathMatch?.[1]) {
    const safeDecode = (v?: string) => {
      if (!v) return undefined;
      try {
        return decodeURIComponent(v).trim();
      } catch {
        return v.trim();
      }
    };
    const params = new URLSearchParams(window.location.search);
    return {
      slug: safeDecode(pathMatch[1]) || '',
      table: safeDecode(pathMatch[2]) || (params.get('table') || '').trim() || undefined,
      hall: safeDecode(pathMatch[3]) || (params.get('hall') || '').trim() || undefined,
    };
  }
  const params = new URLSearchParams(window.location.search);
  return {
    slug: (params.get('menu') || '').trim(),
    table: (params.get('table') || '').trim() || undefined,
    hall: (params.get('hall') || '').trim() || undefined,
  };
}

function getMenuSlugFromLocation(): string {
  return getMenuLocationFromWindow().slug;
}

function resolveUnitAlias(rawSlug: string): TygosUnitId | null {
  const clean = rawSlug.trim().toLowerCase();
  if (clean === 'soufra-qr' || clean === 'soufra') return 'soufra';
  if (VALID_UNIT_IDS.has(clean)) return clean as TygosUnitId;
  return null;
}

function getUnitRouteFromLocation(): { unitId: TygosUnitId | null; wantsSignup: boolean } {
  if (typeof window === 'undefined') return { unitId: null, wantsSignup: false };
  const pathMatch = window.location.pathname.match(/^\/u\/([^/?#]+)(\/signup)?\/?$/i);
  if (pathMatch?.[1]) {
    const resolved = resolveUnitAlias(pathMatch[1]);
    if (resolved) {
      const params = new URLSearchParams(window.location.search);
      const wantsSignup =
        Boolean(pathMatch[2]) || params.get('signup') === '1' || params.get('auth_mode') === 'signup';
      return { unitId: resolved, wantsSignup };
    }
  }
  const params = new URLSearchParams(window.location.search);
  const qUnit = resolveUnitAlias(params.get('unit') || '');
  const wantsSignup = params.get('signup') === '1' || params.get('auth_mode') === 'signup';
  return { unitId: qUnit, wantsSignup };
}

function getUnitIdFromLocation(): TygosUnitId | null {
  return getUnitRouteFromLocation().unitId;
}

function getAuthPortalFromLocation(): {
  mode?: 'signin' | 'register_restaurant' | 'staff_portal';
  portalSlug?: string;
  portalUser?: string;
} {
  if (typeof window === 'undefined') return {};
  const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase() || '/';
  const portalMatch = window.location.pathname.match(/^\/portal\/([^/?#]+)(?:\/([^/?#]+))?\/?$/i);
  const safeDecode = (v?: string) => {
    if (!v) return '';
    try {
      return decodeURIComponent(v).trim();
    } catch {
      return v.trim();
    }
  };
  if (portalMatch?.[1]) {
    return {
      mode: 'staff_portal',
      portalSlug: safeDecode(portalMatch[1]),
      portalUser: safeDecode(portalMatch[2]) || undefined,
    };
  }
  if (pathname === '/login') return { mode: 'signin' };
  if (pathname === '/signup') return { mode: 'register_restaurant' };

  const params = new URLSearchParams(window.location.search);
  const portalSlug = (params.get('portal') || '').trim();
  const portalUser = (params.get('user') || '').trim();
  if (portalSlug) {
    return { mode: 'staff_portal', portalSlug, portalUser: portalUser || undefined };
  }
  if (params.get('admin') === '1') {
    return { mode: params.get('auth_mode') === 'signup' ? 'register_restaurant' : 'signin' };
  }
  return {};
}

function getInitialRoute(): { route: MainRoute; unitId: TygosUnitId } {
  if (isRecoveryHandoffActive()) {
    return { route: 'reset_password', unitId: 'soufra' };
  }
  if (getMenuSlugFromLocation()) return { route: 'menu', unitId: 'soufra' };
  const locUnit = getUnitIdFromLocation();
  if (locUnit) return { route: 'unit', unitId: locUnit };
  if (typeof window !== 'undefined') {
    const cleanPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    const params = new URLSearchParams(window.location.search);
    if (cleanPath === '/reset-password') {
      return { route: 'reset_password', unitId: 'soufra' };
    }
    if (cleanPath === '/soufra-qr' || params.get('view') === 'soufra') {
      return { route: 'soufra_showcase', unitId: 'soufra' };
    }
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
    platformConfig,
    restaurants,
    activeRestaurant,
    allThemes,
    setActiveRestaurantId,
    hydrateRestaurantWorkspace,
    updateThemeSettings,
    resolveMenuBySlug,
    clearPublicMenuOverride,
    isAuthenticated,
    isSuperAdmin,
    isPlatformAdmin,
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

  // Subtle global tactile click audio for interactive buttons & controls
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest('button:not(:disabled), [role="button"]:not([aria-disabled="true"])');
      if (!interactive) return;
      if (interactive.getAttribute('data-no-click-sound') === '1') return;
      if (interactive.getAttribute('data-pos-add') === '1') return;
      playTactileClickSound('tap');
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, []);

  const handleScrollSpyChange = useCallback((pct: number, label: string) => {
    setScrollProgress(pct);
    setActiveSectionLabel(label);
  }, []);

  const clearPortalQueryParams = useCallback(() => {
    if (typeof window === 'undefined' || isRecoveryHandoffActive()) return;
    let nextPath = window.location.pathname;
    if (/^\/(login|signup|portal\/.+)$/i.test(nextPath.replace(/\/+$/, ''))) {
      nextPath = '/';
    } else if (/^\/u\/[^/?#]+\/signup\/?$/i.test(nextPath)) {
      nextPath = nextPath.replace(/\/signup\/?$/i, '');
    }
    if (nextPath !== window.location.pathname || window.location.search) {
      window.history.replaceState({}, '', nextPath || '/');
    }
  }, []);

  const navigateRoute = useCallback(
    (nextRoute: MainRoute) => {
      setLandingDrawerOpen(false);
      if (typeof window !== 'undefined' && window.innerWidth < 1024 && (nextRoute === 'admin' || nextRoute === 'superadmin')) {
        setDashboardSidebarOpen(false);
      }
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
      if (typeof window !== 'undefined' && nextRoute !== 'reset_password') {
        if (nextRoute === 'landing') {
          window.history.replaceState({}, '', '/');
        } else if (nextRoute === 'soufra_showcase') {
          window.history.replaceState({}, '', '/soufra-qr');
        } else if (nextRoute !== 'menu' && nextRoute !== 'unit') {
          window.history.replaceState({}, '', '/');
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
        const unitSlug = unitId === 'soufra' ? 'soufra-qr' : unitId;
        window.history.replaceState({}, '', `/u/${unitSlug}`);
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
        setTygosDemoWriteBlocked(true);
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
    setTygosDemoWriteBlocked(false);
    setDemoWorkspaceActive(false);
    navigateRoute('landing');
  }, [navigateRoute]);

  useEffect(() => {
    setTygosDemoWriteBlocked(demoWorkspaceActive && !isAuthenticated);
  }, [demoWorkspaceActive, isAuthenticated]);

  // Dynamic <title> and social share metadata per TYGOS route / unit / menu
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const origin = window.location.origin;
    const unitSlug = activeUnitId === 'soufra' ? 'soufra-qr' : activeUnitId;
    const routePath =
      route === 'unit'
        ? `/u/${unitSlug}`
        : route === 'soufra_showcase'
          ? '/soufra-qr'
          : window.location.pathname || '/';

    let override: Partial<{ title: string; description: string; imageUrl: string }> | undefined;
    if (route === 'unit') {
      const spec = getTygosUnitSpec(activeUnitId);
      override = {
        title:
          lang === 'en'
            ? `TYGOS · ${spec.nameEn} — ${spec.taglineEn}`
            : `TYGOS · ${spec.nameAr} — ${spec.taglineAr}`,
        description: lang === 'en' ? spec.taglineEn : spec.taglineAr,
      };
    } else if (route === 'menu') {
      const name = lang === 'en' ? activeRestaurant.nameEn : activeRestaurant.nameAr;
      override = {
        title: `${name} — ${lang === 'en' ? 'Digital Menu | Soufra QR by TYGOS' : 'المنيو الإلكتروني | سفرة كيو آر'}`,
        description: lang === 'en' ? activeRestaurant.taglineEn : activeRestaurant.taglineAr,
        imageUrl: toAbsoluteMediaUrl(
          activeRestaurant.logoUrl && !activeRestaurant.logoUrl.startsWith('data:')
            ? activeRestaurant.logoUrl
            : '/assets/aistudio/soufra_QR_logo_218efa08.png',
          origin,
        ),
      };
    }

    const seo = getRouteSeoMeta(routePath, origin, lang, override);
    document.title = seo.title;
    setMetaContent('meta[name="description"]', seo.description);
    setMetaContent('meta[property="og:title"]', seo.title);
    setMetaContent('meta[property="og:description"]', seo.description);
    setMetaContent('meta[property="og:url"]', seo.canonicalUrl);
    setMetaContent('meta[property="og:image"]', seo.imageUrl);
    setMetaContent('meta[name="twitter:title"]', seo.title);
    setMetaContent('meta[name="twitter:description"]', seo.description);
    setMetaContent('meta[name="twitter:image"]', seo.imageUrl);
  }, [route, activeUnitId, activeRestaurant, lang]);

  useEffect(() => {
    const menuLoc = getMenuLocationFromWindow();
    const { unitId: locUnit, wantsSignup } = getUnitRouteFromLocation();
    const portalAuth = getAuthPortalFromLocation();

    if (menuLoc.table) setTableParam(menuLoc.table);
    if (menuLoc.hall) setHallParam(menuLoc.hall);

    if (urlBootHandledRef.current || isRecoveryHandoffActive()) {
      return;
    }

    if (portalAuth.mode === 'staff_portal' && portalAuth.portalSlug && !isAuthenticated) {
      urlBootHandledRef.current = true;
      const slugKey = portalAuth.portalSlug.toLowerCase();
      const found = restaurants.find(
        (r) =>
          r.slug.toLowerCase() === slugKey ||
          (r.facilityCode && r.facilityCode.toLowerCase() === slugKey),
      );
      if (found) setActiveRestaurantId(found.id);
      setPortalSlugParam(portalAuth.portalSlug);
      if (portalAuth.portalUser) setPortalUserParam(portalAuth.portalUser);
      setAuthTab('staff_portal');
      setAuthOpen(true);
    } else if (locUnit && wantsSignup && (!isAuthenticated || activeRestaurant.id === 'empty_placeholder')) {
      urlBootHandledRef.current = true;
      setAuthInitialUnits([locUnit]);
      setAuthTab('register_restaurant');
      setAuthOpen(true);
    } else if (portalAuth.mode && !isAuthenticated) {
      urlBootHandledRef.current = true;
      if (locUnit) setAuthInitialUnits([locUnit]);
      setAuthTab(portalAuth.mode);
      setAuthOpen(true);
    }
  }, [isAuthenticated, activeRestaurant.id, restaurants, setActiveRestaurantId]);

  useEffect(() => {
    const menuLoc = getMenuLocationFromWindow();
    const slug = menuLoc.slug;
    if (!slug) {
      setResolvingMenu(false);
      setMenuNotFoundSlug('');
      return;
    }
    let cancelled = false;
    if (menuLoc.table) setTableParam(menuLoc.table);
    if (menuLoc.hall) setHallParam(menuLoc.hall);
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
    if (authError && route !== 'reset_password' && !isRecoveryHandoffActive()) {
      setAuthTab('signin');
      setAuthOpen(true);
    }
  }, [authError, route]);

  useEffect(() => {
    if (route === 'reset_password' || isRecoveryHandoffActive()) {
      return;
    }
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
      if (isSuperAdmin || isPlatformAdmin) {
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
  }, [isAuthenticated, isSuperAdmin, isPlatformAdmin, activeStaffUser, route, demoWorkspaceActive]);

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
    if (isSuperAdmin || isPlatformAdmin) {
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
      return { ar: 'سفرة كيو آر | Soufra QR', en: 'Soufra QR' };
    }
    if (route === 'kds') {
      return { ar: 'صالتي KDS | المطبخ', en: 'Salaty KDS' };
    }
    if (route === 'superadmin') {
      return { ar: 'إدارة منظومة TYGOS (تايجوس)', en: 'TYGOS Super Admin' };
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
      return { ar: 'سفرة كيو آر | Soufra QR', en: 'Soufra QR' };
    }
    return { ar: 'سفرة كيو آر | Soufra QR', en: 'Soufra QR' };
  })();

  const routeSuspenseFallback = (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="px-6 py-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] flex items-center gap-3 shadow-sm">
        <div className="w-5 h-5 rounded-full border-2 border-[#EA6A10] dark:border-[#F97316] border-t-transparent animate-spin" />
        <span className="text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0]">
          {lang === 'en' ? 'Loading workspace...' : 'جاري تحميل الشاشة...'}
        </span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col justify-between overflow-x-clip bg-[#F5EEE1] text-[#0B1E4B] dark:bg-[#081536] dark:text-[#F5EDE0] transition-colors">
      <div>
        <OfflineIndicator isEn={lang === 'en'} />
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
            onOpenWorkspace={(target) => navigateRoute(target)}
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
              onOpenWorkspace={(target) => navigateRoute(target)}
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
                <div className="max-w-sm w-full p-6 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] text-center space-y-2 shadow-sm">
                  <div className="w-8 h-8 rounded-full border-2 border-[#EA6A10] dark:border-[#F97316] border-t-transparent animate-spin mx-auto" />
                  <div className="text-sm font-bold text-[#0B1E4B] dark:text-[#F5EDE0]">
                    {lang === 'en' ? 'Loading Menu...' : 'جاري فتح المنيو الإلكتروني...'}
                  </div>
                  <div className="text-xs text-[#4A556E] dark:text-[#C9BDA8] font-mono" dir="ltr">
                    /m/{getMenuSlugFromLocation()}
                  </div>
                </div>
              </div>
            ) : menuNotFoundSlug ? (
              <div className="min-h-[70vh] flex items-center justify-center p-6">
                <div className="max-w-md w-full p-6 rounded-2xl border border-rose-500/35 bg-[#FCF8F0] dark:bg-[#0F2354] text-center space-y-3 shadow-sm">
                  <h2 className="text-base font-bold text-[#0B1E4B] dark:text-[#F5EDE0]">
                    {lang === 'en' ? 'Menu Link Not Found' : 'لم يتم العثور على رابط هذا المنيو'}
                  </h2>
                  <p className="text-xs text-[#4A556E] dark:text-[#C9BDA8] leading-relaxed">
                    {lang === 'en'
                      ? `No restaurant or branch matches "/m/${menuNotFoundSlug}". Please verify the link with the establishment.`
                      : `لا يوجد مطعم أو فرع مسجل بالرابط "/m/${menuNotFoundSlug}". تأكد من كتابة الرابط بشكل صحيح أو تواصل مع المنشأة.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateRoute('landing')}
                    className="px-4 py-2 rounded-xl bg-[#0B1E4B] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] text-xs font-bold hover:opacity-90"
                  >
                    {lang === 'en' ? 'Back to TYGOS Hub' : 'العودة إلى الرئيسية'}
                  </button>
                </div>
              </div>
            ) : (
              <PublicQrMenuView initialTable={tableParam} initialHall={hallParam} />
            )
          )}

          {route === 'reset_password' && (
            <ResetPasswordPage
              onBackToLogin={() => {
                clearStoredRecoveryUrl();
                navigateRoute('landing');
                openAuthModal('signin');
              }}
              onSuccess={() => {
                clearStoredRecoveryUrl();
                navigateRoute(isSuperAdmin || isPlatformAdmin ? 'superadmin' : 'admin');
              }}
            />
          )}

          {route === 'superadmin' && (
            <SuperAdminConsole
              sidebarOpen={dashboardSidebarOpen}
              onSetSidebarOpen={setDashboardSidebarOpen}
              onBackToHub={() => navigateRoute('landing')}
              onOpenAuth={() => openAuthModal('signin')}
              onEnterRestaurant={(restId) => {
                setActiveRestaurantId(restId);
                void hydrateRestaurantWorkspace(restId);
                setDashboardTab('analytics');
                navigateRoute('admin');
              }}
            />
          )}
        </Suspense>
      </div>

      {/* Tiny TYGOS 1-Line Footer on internal / sub-modules */}
      {(route === 'soufra_showcase' || route === 'admin' || route === 'kds' || route === 'menu' || route === 'superadmin') && (
        <TygosMiniFooter
          lang={lang}
          activeUnitNameAr={activeUnitLabel.ar}
          activeUnitNameEn={activeUnitLabel.en}
          supportPhone={platformConfig.tygosCms?.supportPhone}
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
