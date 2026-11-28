import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { MainRoute, TopNav } from './components/TopNav';
import { LandingHub } from './components/LandingHub';
import { DashboardTab, RestaurantDashboard } from './components/dashboard/RestaurantDashboard';
import { KitchenDepartmentsView } from './components/kds/KitchenDepartmentsView';
import { PublicQrMenuView } from './components/menu/PublicQrMenuView';
import { SuperAdminConsole } from './components/superadmin/SuperAdminConsole';
import { AuthModal } from './components/AuthModal';
import { MENU_THEMES } from './data/themes';
import { BuiltinThemeId } from './types/soufra';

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
        <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white p-6">
          <div className="max-w-md w-full p-6 rounded-2xl border border-rose-500/40 bg-slate-900 space-y-3 text-center">
            <h2 className="text-lg font-bold text-rose-400">Unexpected Interface Error</h2>
            <p className="text-xs text-slate-300 font-mono">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold"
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

function AppShell() {
  const {
    lang,
    restaurants,
    activeRestaurant,
    setActiveRestaurantId,
    updateThemeSettings,
    isAuthenticated,
    isSuperAdmin,
    activeStaffUser,
    authError,
  } = useApp();
  const [route, setRoute] = useState<MainRoute>('landing');
  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('analytics');
  const [dashboardSidebarOpen, setDashboardSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [tableParam, setTableParam] = useState<string>('T-01');
  const [hallParam, setHallParam] = useState<string>('Main Dining');
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'signin' | 'register_restaurant' | 'staff_portal'>('signin');
  const [portalSlugParam, setPortalSlugParam] = useState<string>('');
  const [portalUserParam, setPortalUserParam] = useState<string>('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const menuSlug = params.get('menu');
    const tbl = params.get('table');
    const hall = params.get('hall');
    const portalSlug = params.get('portal');
    const portalUser = params.get('user');
    const adminAccess = params.get('admin');

    if (portalSlug) {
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
      setAuthTab('signin');
      setAuthOpen(true);
    } else if (menuSlug) {
      const found = restaurants.find((r) => r.slug === menuSlug);
      if (found) setActiveRestaurantId(found.id);
      if (tbl) setTableParam(tbl);
      if (hall) setHallParam(hall);
      setRoute('menu');
    }
  }, [restaurants, setActiveRestaurantId]);

  useEffect(() => {
    if (authError) {
      setAuthTab('signin');
      setAuthOpen(true);
    }
  }, [authError]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hasMenuParam = Boolean(params.get('menu'));
    if (!isAuthenticated) {
      if (!hasMenuParam && (route === 'admin' || route === 'superadmin' || route === 'kds')) {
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

    if (!hasMenuParam && route === 'landing') {
      if (isSuperAdmin) {
        setRoute('superadmin');
      } else if (activeStaffUser) {
        const hasAdmin = activeStaffUser.allowedScreens.some((s) =>
          ['cashier', 'hall_manager', 'staff_management', 'menu_editor', 'shift_reports', 'captain'].includes(s),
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
    setRoute('menu');
  };

  const handlePreviewTheme = (themeId: BuiltinThemeId) => {
    const meta = MENU_THEMES.find((t) => t.id === themeId);
    if (meta) {
      updateThemeSettings(
        meta.id,
        meta.recommendedColor,
        meta.isDark ? 'dark' : 'light',
        activeRestaurant.menuColumns,
      );
    }
    setRoute('menu');
  };

  const openAuthModal = (mode: 'signin' | 'register_restaurant' | 'staff_portal' = 'signin') => {
    setAuthTab(mode);
    setAuthOpen(true);
  };

  const handleStaffRouted = (allowedScreens: string[], allowedStations: string[]) => {
    const hasAdmin = allowedScreens.some((s) =>
      ['cashier', 'hall_manager', 'staff_management', 'menu_editor', 'shift_reports', 'captain'].includes(s),
    );
    if (allowedStations.length > 0 && !hasAdmin) {
      setRoute('kds');
    } else {
      setRoute('admin');
    }
  };

  const handleGoWorkspaceHome = () => {
    if (!isAuthenticated) {
      setRoute('landing');
      return;
    }
    if (isSuperAdmin) {
      setRoute('superadmin');
      return;
    }
    if (activeStaffUser) {
      const hasAdmin = activeStaffUser.allowedScreens.some((s) =>
        ['cashier', 'hall_manager', 'staff_management', 'menu_editor', 'shift_reports', 'captain'].includes(s),
      );
      setRoute(activeStaffUser.allowedStations.length > 0 && !hasAdmin ? 'kds' : 'admin');
      return;
    }
    setDashboardTab('analytics');
    setRoute('admin');
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      <TopNav
        currentRoute={route}
        onNavigate={setRoute}
        lang={lang}
        restaurantSlug={activeRestaurant.slug}
        sidebarOpen={dashboardSidebarOpen}
        onToggleSidebar={() => setDashboardSidebarOpen((prev) => !prev)}
        onOpenEstablishmentSettings={() => {
          setRoute('admin');
          setDashboardTab('settings');
        }}
        onGoWorkspaceHome={handleGoWorkspaceHome}
      />

      {route === 'landing' && (
        <LandingHub
          onNavigate={setRoute}
          onPreviewTheme={handlePreviewTheme}
          onOpenAuth={openAuthModal}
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
          onOpenMenuPreview={() => setRoute('menu')}
          onOpenKds={() => setRoute('kds')}
        />
      )}
      {route === 'kds' && <KitchenDepartmentsView />}
      {route === 'menu' && (
        <PublicQrMenuView initialTable={tableParam} initialHall={hallParam} />
      )}
      {route === 'superadmin' && (
        <SuperAdminConsole onOpenAuth={() => openAuthModal('signin')} />
      )}

      <AuthModal
        open={authOpen}
        initialTab={authTab}
        initialPortalSlug={portalSlugParam}
        initialPortalUsername={portalUserParam}
        onClose={() => setAuthOpen(false)}
        onOwnerRegistered={() => {
          setDashboardTab('analytics');
          setRoute('admin');
        }}
        onSuperAdminAuthenticated={() => setRoute('superadmin')}
        onStaffAuthenticated={handleStaffRouted}
      />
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
