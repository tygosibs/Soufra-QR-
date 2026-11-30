import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { MainRoute, TopNav } from './components/TopNav';
import { LandingHub } from './components/LandingHub';
import { SanforChatbotWidget } from './components/SanforChatbotWidget';
import type { DashboardTab } from './components/dashboard/RestaurantDashboard';
import { ThemeId } from './types/soufra';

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
              className="px-4 py-2 rounded-lg bg-[#E8833A] text-slate-950 text-xs font-bold"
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
  const [route, setRoute] = useState<MainRoute>(() => (getMenuSlugFromLocation() ? 'menu' : 'landing'));
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('analytics');
  const [dashboardSidebarOpen, setDashboardSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [landingDrawerOpen, setLandingDrawerOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSectionLabel, setActiveSectionLabel] = useState('');
  const [tableParam, setTableParam] = useState<string>('T-01');
  const [hallParam, setHallParam] = useState<string>('Main Dining');
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'signin' | 'register_restaurant' | 'staff_portal'>('signin');
  const [portalSlugParam, setPortalSlugParam] = useState<string>('');
  const [portalUserParam, setPortalUserParam] = useState<string>('');
  const [resolvingMenu, setResolvingMenu] = useState<boolean>(() => Boolean(getMenuSlugFromLocation()));
  const [menuNotFoundSlug, setMenuNotFoundSlug] = useState<string>('');
  const urlBootHandledRef = useRef<boolean>(false);

  const handleScrollSpyChange = useCallback((pct: number, label: string) => {
    setScrollProgress(pct);
    setActiveSectionLabel(label);
  }, []);

  const clearPortalQueryParams = useCallback(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.has('portal') || params.has('user') || params.has('admin')) {
      params.delete('portal');
      params.delete('user');
      params.delete('admin');
      const nextSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`,
      );
    }
  }, []);

  const navigateRoute = (nextRoute: MainRoute) => {
    setLandingDrawerOpen(false);
    if (nextRoute !== 'menu') {
      clearPublicMenuOverride();
      setMenuNotFoundSlug('');
      setResolvingMenu(false);
      if (typeof window !== 'undefined') {
        const hasPathMenu = /^\/m\/[^/?#]+/i.test(window.location.pathname);
        const params = new URLSearchParams(window.location.search);
        if (hasPathMenu || params.has('menu')) {
          params.delete('menu');
          params.delete('table');
          params.delete('hall');
          const nextSearch = params.toString();
          window.history.replaceState({}, '', nextSearch ? `/?${nextSearch}` : '/');
        }
      }
    }
    setRoute(nextRoute);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tbl = params.get('table');
    const hall = params.get('hall');
    const portalSlug = params.get('portal');
    const portalUser = params.get('user');
    const adminAccess = params.get('admin');

    if (tbl) setTableParam(tbl);
    if (hall) setHallParam(hall);

    if (urlBootHandledRef.current || isAuthenticated) {
      return;
    }

    if (portalSlug) {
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
    } else if (adminAccess === '1') {
      urlBootHandledRef.current = true;
      setAuthTab('signin');
      setAuthOpen(true);
    }
  }, [isAuthenticated, restaurants, setActiveRestaurantId]);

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
      if (!hasMenuRoute && (route === 'admin' || route === 'superadmin' || route === 'kds')) {
        setRoute('landing');
      }
      return;
    }

    try {
      const intent = localStorage.getItem('soufra_oauth_intent');
      if (intent === 'register_restaurant') {
        localStorage.removeItem('soufra_oauth_intent');
        setAuthTab('register_restaurant');
        setAuthOpen(true);
      } else if (intent === 'signin') {
        localStorage.removeItem('soufra_oauth_intent');
        setAuthOpen(false);
      }
    } catch {
      // ignore storage errors
    }

    if (!hasMenuRoute && route === 'landing') {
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
  }, [isAuthenticated, isSuperAdmin, activeStaffUser, route]);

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

  const openAuthModal = (mode: 'signin' | 'register_restaurant' | 'staff_portal' = 'signin') => {
    setAuthTab(mode);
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
    <div className="min-h-screen overflow-x-hidden bg-[#F3EBDD] text-[#0E1B3D] dark:bg-[#090D16] dark:text-[#F8FAFC] transition-colors">
      <TopNav
        currentRoute={route}
        onNavigate={navigateRoute}
        lang={lang}
        restaurantSlug={activeMenuBranch?.menuSlug || activeRestaurant.slug}
        sidebarOpen={dashboardSidebarOpen}
        onToggleSidebar={() => setDashboardSidebarOpen((prev) => !prev)}
        onGoWorkspaceHome={handleGoWorkspaceHome}
        scrollProgress={scrollProgress}
        activeSectionLabel={activeSectionLabel}
        onToggleLandingDrawer={() => setLandingDrawerOpen((prev) => !prev)}
        onOpenAuth={openAuthModal}
      />

      {route === 'landing' && (
        <LandingHub
          onNavigate={navigateRoute}
          onPreviewTheme={handlePreviewTheme}
          onOpenAuth={openAuthModal}
          drawerOpen={landingDrawerOpen}
          onCloseDrawer={() => setLandingDrawerOpen(false)}
          onScrollSpyChange={handleScrollSpyChange}
        />
      )}

      <Suspense fallback={routeSuspenseFallback}>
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
                  {lang === 'en' ? 'Back to Soufra QR' : 'العودة إلى الرئيسية'}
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

      {authOpen && (
        <Suspense fallback={null}>
          <AuthModal
            open={authOpen}
            initialTab={authTab}
            initialPortalSlug={portalSlugParam}
            initialPortalUsername={portalUserParam}
            onClose={() => {
              clearPortalQueryParams();
              setAuthOpen(false);
            }}
            onOwnerRegistered={() => {
              clearPortalQueryParams();
              setDashboardTab('analytics');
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

      {/* Global Sanfor Floating Mascot Widget */}
      <SanforChatbotWidget currentRoute={route} activeDashboardTab={dashboardTab} />
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </AppErrorBoundary>
  );
}
