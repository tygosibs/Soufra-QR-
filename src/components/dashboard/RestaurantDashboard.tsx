import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  DoorOpen,
  ExternalLink,
  Gift,
  Home,
  LogIn,
  LogOut,
  MapPin,
  MessageSquare,
  Monitor,
  Palette,
  Printer,
  QrCode,
  Settings,
  Store,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { DashboardTabConfig } from '../../types/soufra';

const AnalyticsOverviewTab = lazy(() =>
  import('./AnalyticsOverviewTab').then((m) => ({ default: m.AnalyticsOverviewTab })),
);
const CashierPosScreen = lazy(() =>
  import('./CashierPosScreen').then((m) => ({ default: m.CashierPosScreen })),
);
const CaptainFloorScreen = lazy(() =>
  import('./CaptainFloorScreen').then((m) => ({ default: m.CaptainFloorScreen })),
);
const HostFloorScreen = lazy(() =>
  import('./HostFloorScreen').then((m) => ({ default: m.HostFloorScreen })),
);
const AccountantAuditTab = lazy(() =>
  import('./AccountantAuditTab').then((m) => ({ default: m.AccountantAuditTab })),
);
const CustomersOffersTab = lazy(() =>
  import('./CustomersOffersTab').then((m) => ({ default: m.CustomersOffersTab })),
);
const WhatsAppHubTab = lazy(() =>
  import('./WhatsAppHubTab').then((m) => ({ default: m.WhatsAppHubTab })),
);
const ThermalPrintQueueTab = lazy(() =>
  import('./ThermalPrintQueueTab').then((m) => ({ default: m.ThermalPrintQueueTab })),
);
const MenuBuilderTab = lazy(() =>
  import('./MenuBuilderTab').then((m) => ({ default: m.MenuBuilderTab })),
);
const TablesQrTab = lazy(() =>
  import('./TablesQrTab').then((m) => ({ default: m.TablesQrTab })),
);
const StaffRbacTab = lazy(() =>
  import('./StaffRbacTab').then((m) => ({ default: m.StaffRbacTab })),
);
const ThemeCustomizerTab = lazy(() =>
  import('./ThemeCustomizerTab').then((m) => ({ default: m.ThemeCustomizerTab })),
);
const StationsScreensTab = lazy(() =>
  import('./StationsScreensTab').then((m) => ({ default: m.StationsScreensTab })),
);
const EstablishmentSettingsTab = lazy(() =>
  import('./EstablishmentSettingsTab').then((m) => ({ default: m.EstablishmentSettingsTab })),
);
const SmartUserGuideTab = lazy(() =>
  import('./SmartUserGuideTab').then((m) => ({ default: m.SmartUserGuideTab })),
);

export type DashboardTab = DashboardTabConfig['id'] | 'settings' | 'smart_guide';

interface RestaurantDashboardProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  sidebarOpen: boolean;
  onSetSidebarOpen: (open: boolean) => void;
  onOpenTableMenu: (tableNumber: string, hallName: string) => void;
  onOpenAuth: () => void;
  onRegisterEstablishment?: () => void;
  onOpenMenuPreview?: () => void;
  onOpenKds?: () => void;
  onBackToSuperAdmin?: () => void;
}

const TAB_ICONS: Record<DashboardTabConfig['id'], typeof BarChart3> = {
  analytics: BarChart3,
  cashier_pos: CreditCard,
  captain_floor: ClipboardList,
  host_floor: DoorOpen,
  accountant_audit: ClipboardCheck,
  customers: Gift,
  whatsapp: MessageSquare,
  printer: Printer,
  stations: Monitor,
  menu: UtensilsCrossed,
  tables_qr: QrCode,
  staff: Users,
  themes: Palette,
};

const DAILY_OPS_IDS = new Set<DashboardTabConfig['id']>(['analytics', 'cashier_pos', 'captain_floor', 'host_floor']);
const MANAGEMENT_IDS = new Set<DashboardTabConfig['id']>(['accountant_audit', 'customers', 'staff', 'whatsapp']);

const DASH_TAB_STORAGE_KEY = 'soufra_dash_tab_v1';

export function RestaurantDashboard({
  activeTab,
  onSelectTab,
  sidebarOpen,
  onSetSidebarOpen,
  onOpenTableMenu,
  onOpenAuth,
  onRegisterEstablishment,
  onOpenMenuPreview,
  onOpenKds,
  onBackToSuperAdmin,
}: RestaurantDashboardProps) {
  const {
    lang,
    isRtl,
    authUserId,
    authEmail,
    isAuthenticated,
    isSuperAdmin,
    activeStaffUser,
    signOutSupabase,
    platformConfig,
    restaurants,
    activeRestaurantId,
    setActiveRestaurantId,
    activeRestaurant,
    setActiveBranchId,
  } = useApp();
  const isEn = lang === 'en';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const CrumbChevron = isRtl ? ChevronLeft : ChevronRight;

  const [tabHistory, setTabHistory] = useState<DashboardTab[]>([]);
  const restoredSessionRef = useRef(false);

  // Enforce strict RBAC & screen isolation when an employee is logged in
  const visibleTabs = useMemo(
    () =>
      platformConfig.dashboardTabs.filter((tab) => {
        if (!tab.visible) return false;
        if (!activeStaffUser || activeStaffUser.role === 'owner' || isSuperAdmin) return true;
        const p = activeStaffUser.permissions;
        const screens = activeStaffUser.allowedScreens || [];
        const role = activeStaffUser.role;
        const isManagerRole =
          role === 'general_manager' || role === 'manager' || role === 'branch_manager';

        if (tab.id === 'analytics') {
          return p.canViewShiftReports || screens.includes('shift_reports');
        }
        if (tab.id === 'cashier_pos') {
          if (role === 'captain' || role === 'host' || role === 'accountant') {
            return screens.includes('cashier');
          }
          return p.canSettleChecks || p.canManageShifts || screens.includes('cashier');
        }
        if (tab.id === 'captain_floor') {
          if (role === 'cashier' || role === 'host' || role === 'accountant') {
            return screens.includes('captain');
          }
          return (
            role === 'captain' ||
            role === 'hall_manager' ||
            isManagerRole ||
            screens.includes('captain') ||
            p.canAddEditTableOrders
          );
        }
        if (tab.id === 'host_floor') {
          if (role === 'cashier' || role === 'captain' || role === 'accountant') {
            return screens.includes('host');
          }
          return role === 'host' || role === 'hall_manager' || isManagerRole || screens.includes('host');
        }
        if (tab.id === 'accountant_audit') {
          return (
            role === 'accountant' ||
            isManagerRole ||
            screens.includes('accountant') ||
            p.canEditClosedChecks ||
            p.canEditDrawerFloat
          );
        }
        if (tab.id === 'customers') return p.canManageCustomers;
        if (tab.id === 'whatsapp') return p.canConfigureOperations;
        if (tab.id === 'printer') return p.canSettleChecks || p.canManageStations;
        if (tab.id === 'stations') return p.canManageStations;
        if (tab.id === 'menu') return p.canEditMenu || p.canPauseItems || screens.includes('menu_editor');
        if (tab.id === 'tables_qr') {
          return p.canManageHalls || p.canManageHallAssignments || screens.includes('hall_manager');
        }
        if (tab.id === 'staff') return p.canManageStaff || screens.includes('staff_management');
        if (tab.id === 'themes') return p.canEditMenu || p.canConfigureOperations;
        return false;
      }),
    [platformConfig.dashboardTabs, activeStaffUser, isSuperAdmin],
  );

  const canAccessSettings = !activeStaffUser || activeStaffUser.role === 'owner' || isSuperAdmin;

  // Restore last visited valid tab once from sessionStorage
  useEffect(() => {
    if (restoredSessionRef.current) return;
    restoredSessionRef.current = true;
    try {
      const saved = sessionStorage.getItem(DASH_TAB_STORAGE_KEY) as DashboardTab | null;
      if (!saved) return;
      if (
        saved === 'smart_guide' ||
        (saved === 'settings' && canAccessSettings) ||
        visibleTabs.some((t) => t.id === saved)
      ) {
        if (saved !== activeTab) onSelectTab(saved);
      }
    } catch {
      // ignore storage failures
    }
  }, [activeTab, canAccessSettings, onSelectTab, visibleTabs]);

  useEffect(() => {
    if (activeTab === 'smart_guide') return;
    if (activeTab === 'settings') {
      if (!canAccessSettings && visibleTabs.length > 0) {
        onSelectTab(visibleTabs[0].id);
      }
      return;
    }
    if (visibleTabs.length > 0 && !visibleTabs.some((t) => t.id === activeTab)) {
      onSelectTab(visibleTabs[0].id);
    }
  }, [activeTab, canAccessSettings, visibleTabs, onSelectTab]);

  const navigateTab = useCallback(
    (tab: DashboardTab, pushHistory = true) => {
      if (tab !== activeTab) {
        if (pushHistory) {
          setTabHistory((prev) => [...prev.slice(-14), activeTab]);
        }
        onSelectTab(tab);
        try {
          sessionStorage.setItem(DASH_TAB_STORAGE_KEY, tab);
        } catch {
          // ignore
        }
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        onSetSidebarOpen(false);
      }
    },
    [activeTab, onSelectTab, onSetSidebarOpen],
  );

  const handleGoBack = () => {
    if (tabHistory.length === 0) return;
    const prev = tabHistory[tabHistory.length - 1];
    setTabHistory((h) => h.slice(0, -1));
    navigateTab(prev, false);
  };

  const homeTab: DashboardTab = visibleTabs[0]?.id || 'analytics';

  const getTabLabel = (tab: DashboardTab): string => {
    if (tab === 'smart_guide') return isEn ? 'User Guide' : 'دليل الاستخدام';
    if (tab === 'settings') return isEn ? 'Settings, Branches & Shifts' : 'إعدادات المنشأة والفروع والورديات';
    const found = platformConfig.dashboardTabs.find((t) => t.id === tab);
    if (!found) return String(tab);
    return isEn ? found.labelEn : found.labelAr;
  };

  const branches = activeRestaurant.branches || [];
  const activeBranch =
    branches.find((b) => b.id === activeRestaurant.activeBranchId) || branches[0];

  const ownerNeedsSetup =
    isAuthenticated &&
    !activeStaffUser &&
    !isSuperAdmin &&
    (activeRestaurant.id === 'empty_placeholder' ||
      (Boolean(authUserId) && !restaurants.some((r) => r.ownerId === authUserId)));

  const dailyOpsTabs = visibleTabs.filter((t) => DAILY_OPS_IDS.has(t.id));
  const managementTabs = visibleTabs.filter((t) => MANAGEMENT_IDS.has(t.id));
  const identityTabs = visibleTabs.filter((t) => !DAILY_OPS_IDS.has(t.id) && !MANAGEMENT_IDS.has(t.id));

  const renderSidebarGroup = (titleAr: string, titleEn: string, groupTabs: DashboardTabConfig[]) => {
    if (groupTabs.length === 0) return null;
    return (
      <div className="space-y-1">
        <div className="px-3 pt-2 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#FDBA74]/90">
          {isEn ? titleEn : titleAr}
        </div>
        {groupTabs.map((tab) => {
          const Icon = TAB_ICONS[tab.id];
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigateTab(tab.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs rounded-xl transition-colors text-start ${
                active
                  ? 'bg-[#E8833A] text-slate-950 font-extrabold shadow-sm'
                  : 'text-[#FBF7EF]/90 hover:bg-white/10 font-semibold'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="whitespace-normal break-words leading-snug">
                {isEn ? tab.labelEn : tab.labelAr}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  const renderSidebarContent = (isMobileDrawer: boolean) => (
    <div className="flex flex-col h-full justify-between gap-4 rounded-2xl bg-[#14285A] text-[#FBF7EF] p-3.5 shadow-xl border border-[#1E3A7A]">
      <div className="space-y-3">
        {/* Establishment Identity Card inside High-Contrast Dark Shell Sidebar */}
        <div className="p-3 rounded-xl border border-white/15 bg-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={activeRestaurant.logoUrl || '/assets/aistudio/soufra_QR_logo_218efa08.png'}
                alt={activeRestaurant.nameEn}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-xl object-cover border border-white/25 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-[#FBF7EF] whitespace-normal break-words leading-tight">
                  {isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr}
                </div>
                {activeRestaurant.id !== 'empty_placeholder' && (
                  <div className="text-[11px] font-mono text-[#FDBA74] truncate mt-0.5" dir="ltr">
                    {activeRestaurant.facilityCode || activeRestaurant.slug}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {canAccessSettings && activeRestaurant.id !== 'empty_placeholder' && (
                <button
                  type="button"
                  onClick={() => navigateTab('settings')}
                  title={isEn ? 'Establishment Settings, Branches & Shifts' : 'إعدادات المنشأة والفروع والورديات'}
                  aria-label={isEn ? 'Settings' : 'الإعدادات'}
                  className={`p-2 rounded-lg border transition-colors ${
                    activeTab === 'settings'
                      ? 'border-[#E8833A] bg-[#E8833A] text-slate-950'
                      : 'border-white/20 text-[#FBF7EF] hover:bg-white/15'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                </button>
              )}

              {isMobileDrawer && (
                <button
                  type="button"
                  onClick={() => onSetSidebarOpen(false)}
                  aria-label={isEn ? 'Close Menu' : 'إغلاق القائمة'}
                  className="p-2 rounded-lg border border-white/20 text-[#FBF7EF] hover:bg-white/15"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {isSuperAdmin && restaurants.length > 1 && (
            <select
              value={activeRestaurantId}
              onChange={(e) => setActiveRestaurantId(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-bold rounded-lg border border-white/20 bg-[#0E1B3D] text-[#FBF7EF]"
            >
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  [{r.facilityCode}] {isEn ? r.nameEn : r.nameAr}
                </option>
              ))}
            </select>
          )}

          {activeRestaurant.id !== 'empty_placeholder' && !activeStaffUser && branches.length > 0 && (
            <div className="pt-2 border-t border-white/15 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#F3EBDD]/85">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <MapPin className="w-3 h-3 text-[#E8833A]" />
                  <span>
                    {isEn ? `Branch (${branches.length})` : `الفرع النشط (${branches.length})`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => navigateTab('settings')}
                  className="text-[#FDBA74] font-bold hover:underline"
                >
                  {isEn ? 'Manage' : 'إدارة الفروع'}
                </button>
              </div>
              <select
                value={activeBranch?.id || ''}
                onChange={(e) => setActiveBranchId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-white/20 bg-[#0E1B3D] text-[#FBF7EF]"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {isEn ? b.nameEn : b.nameAr} {!b.isActive ? (isEn ? '(Paused)' : '(متوقف)') : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Grouped Navigation Links */}
        {!ownerNeedsSetup && (
          <nav className="space-y-2">
            {renderSidebarGroup('التشغيل اليومي', 'Daily Operations', dailyOpsTabs)}
            {renderSidebarGroup('الإدارة والكادر', 'Management & Staff', managementTabs)}
            {renderSidebarGroup('الهوية والإعدادات', 'Identity & Setup', identityTabs)}

            {canAccessSettings && (
              <button
                type="button"
                onClick={() => navigateTab('settings')}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs rounded-xl transition-colors text-start border-t border-white/10 mt-1 pt-2.5 ${
                  activeTab === 'settings'
                    ? 'bg-[#E8833A] text-slate-950 font-extrabold shadow-sm'
                    : 'text-[#FBF7EF]/90 hover:bg-white/10 font-semibold'
                }`}
              >
                <Settings className="w-4 h-4 shrink-0" />
                <span className="whitespace-normal break-words leading-snug">
                  {isEn ? 'Settings, Branches & Shifts' : 'إعدادات المنشأة والفروع والورديات'}
                </span>
              </button>
            )}

            {/* Quick Workspace Jumps: Kitchen KDS & Live QR Menu */}
            {(onOpenKds || onOpenMenuPreview) && (
              <div className="pt-2 mt-2 border-t border-white/15 space-y-1">
                {onOpenKds && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isMobileDrawer) onSetSidebarOpen(false);
                      onOpenKds();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl text-[#FBF7EF]/90 hover:bg-white/10 text-start transition-colors"
                  >
                    <ChefHat className="w-4 h-4 shrink-0 text-[#FDBA74]" />
                    <span className="whitespace-normal break-words">
                      {isEn ? 'Kitchen Screens (KDS)' : 'شاشات المطبخ الحية'}
                    </span>
                  </button>
                )}

                {onOpenMenuPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isMobileDrawer) onSetSidebarOpen(false);
                      onOpenMenuPreview();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl text-[#FBF7EF]/90 hover:bg-white/10 text-start transition-colors"
                  >
                    <ExternalLink className="w-4 h-4 shrink-0 text-[#FDBA74]" />
                    <span className="whitespace-normal break-words">
                      {isEn ? 'Preview Live QR Menu' : 'معاينة المنيو الإلكتروني'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </nav>
        )}
      </div>

      {/* Pinned Smart User Guide Button + Account Footer */}
      <div className="space-y-2.5 pt-2 border-t border-white/15">
        {!ownerNeedsSetup && (
          <button
            type="button"
            onClick={() => navigateTab('smart_guide')}
            className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition-colors text-start border ${
              activeTab === 'smart_guide'
                ? 'bg-[#E8833A] text-slate-950 border-[#E8833A]'
                : 'bg-white/10 text-[#FDBA74] border-white/15 hover:bg-white/15'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="whitespace-normal break-words">
              {isEn ? 'Smart User Guide' : 'دليل الاستخدام الذكي'}
            </span>
          </button>
        )}

        <div className="p-2.5 rounded-xl bg-[#0E1B3D] border border-white/15 text-[11px] space-y-0.5">
          <div className="text-[#FBF7EF] font-mono truncate" dir="ltr">
            {activeStaffUser ? `@${activeStaffUser.username}` : authEmail || 'owner'}
          </div>
          <div className="text-[#FDBA74]/90">
            {activeStaffUser
              ? activeStaffUser.jobTitleAr
              : isSuperAdmin
                ? 'Super Admin'
                : isEn
                  ? 'Establishment Owner'
                  : 'مالك المنشأة'}
          </div>
        </div>

        {isAuthenticated ? (
          <button
            type="button"
            onClick={() => {
              onSetSidebarOpen(false);
              void signOutSupabase();
            }}
            className="w-full py-2.5 px-3 rounded-xl border border-rose-400/40 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30 text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Sign Out' : 'تسجيل الخروج'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onSetSidebarOpen(false);
              onOpenAuth();
            }}
            className="w-full py-2.5 px-3 rounded-xl bg-[#E8833A] text-slate-950 hover:opacity-90 text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-opacity"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Sign In / Register' : 'دخول / تسجيل حساب'}</span>
          </button>
        )}
      </div>
    </div>
  );

  const tabSuspenseFallback = (
    <div className="p-10 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 flex items-center justify-center">
      <div className="flex items-center gap-3 text-xs font-bold text-[#0E1B3D] dark:text-slate-200">
        <div className="w-5 h-5 rounded-full border-2 border-[#E8833A] border-t-transparent animate-spin" />
        <span>{isEn ? 'Loading module...' : 'جاري تحميل الشاشة...'}</span>
      </div>
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col lg:flex-row gap-6">
      {/* Mobile Slide-Over Sidebar Drawer */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div
            className="fixed inset-0 bg-[#0E1B3D]/60 backdrop-blur-sm"
            onClick={() => onSetSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full overflow-y-auto bg-[#14285A] p-3 shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Desktop Fixed-Width Sidebar (w-72) */}
      {sidebarOpen && !ownerNeedsSetup && (
        <aside className="hidden lg:block w-72 shrink-0 transition-all duration-200 no-print">
          <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl">
            {renderSidebarContent(false)}
          </div>
        </aside>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 space-y-5">
        {isSuperAdmin && onBackToSuperAdmin && activeRestaurant.id !== 'empty_placeholder' && (
          <div className="p-3.5 rounded-2xl border border-[#E8833A]/40 bg-[#E8833A]/10 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="font-bold text-[#0E1B3D] dark:text-amber-200">
              {isEn
                ? `Super Admin Remote Management: [${activeRestaurant.facilityCode || activeRestaurant.slug}] ${activeRestaurant.nameEn}`
                : `وضع إدارة السوبر أدمن عن بُعد: [${activeRestaurant.facilityCode || activeRestaurant.slug}] ${activeRestaurant.nameAr}`}
            </div>
            <button
              type="button"
              onClick={onBackToSuperAdmin}
              className="px-3.5 py-1.5 rounded-lg bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 font-bold hover:opacity-90 whitespace-nowrap"
            >
              {isEn ? '← Return to Super Admin Console' : '← العودة للوحة السوبر أدمن'}
            </button>
          </div>
        )}

        {/* Navigation History Stack (Back / Home) + Breadcrumb Bar */}
        {!ownerNeedsSetup && (
          <div className="px-4 py-2.5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex items-center gap-2 text-xs min-w-0">
              <button
                type="button"
                onClick={handleGoBack}
                disabled={tabHistory.length === 0}
                className="px-3 py-1.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E1B3D] dark:text-slate-200 font-bold inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#F3EBDD]"
              >
                <BackIcon className="w-3.5 h-3.5 text-[#E8833A]" />
                <span>{isEn ? 'Back' : 'رجوع'}</span>
              </button>

              <button
                type="button"
                onClick={() => navigateTab(homeTab)}
                className="px-3 py-1.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E1B3D] dark:text-slate-200 font-bold inline-flex items-center gap-1 hover:bg-[#F3EBDD]"
              >
                <Home className="w-3.5 h-3.5 text-[#14285A] dark:text-[#E8833A]" />
                <span>{isEn ? 'Home' : 'الرئيسية'}</span>
              </button>

              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 truncate ps-1">
                <span className="hidden sm:inline font-semibold">
                  {isEn ? 'Workspace' : 'لوحة الإدارة'}
                </span>
                <CrumbChevron className="w-3.5 h-3.5 hidden sm:inline shrink-0" />
                <span className="font-extrabold text-[#0E1B3D] dark:text-white truncate">
                  {getTabLabel(activeTab)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigateTab('smart_guide')}
              className="px-3 py-1.5 rounded-xl bg-[#14285A]/10 dark:bg-[#E8833A]/15 text-[#14285A] dark:text-[#FDBA74] text-xs font-extrabold inline-flex items-center gap-1.5 hover:opacity-85 shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{isEn ? 'Guide' : 'دليل الاستخدام'}</span>
            </button>
          </div>
        )}

        {/* Onboarding Gate if Authenticated Owner hasn't created their establishment yet */}
        {ownerNeedsSetup ? (
          <div className="p-6 sm:p-8 rounded-2xl border border-[#E8833A]/40 bg-[#E8833A]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <Store className="w-6 h-6 text-[#E8833A] shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <div className="text-base font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn
                    ? 'Complete Your Establishment Registration'
                    : 'أكمل تسجيل منشأتك الآن لتفعيل لوحة الإدارة والمنيو'}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {isEn
                    ? 'Choose Restaurant (RE), Cafe (CO), or Restaurant & Cafe (RC), set your branch and daily shifts, and launch instantly.'
                    : 'اختر نوع منشأتك (مطعم / كافيه / مطعم وكافيه) وأضف اسم الفرع وعدد الورديات ليتم تفعيل لوحة التحكم وإصدار كود الموظفين تلقائياً.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => (onRegisterEstablishment ? onRegisterEstablishment() : onOpenAuth())}
              className="px-5 py-3 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold hover:opacity-90 whitespace-nowrap shrink-0"
            >
              {isEn ? '+ Complete Setup Now' : '+ تسجيل المنشأة الآن'}
            </button>
          </div>
        ) : visibleTabs.length === 0 && activeTab !== 'settings' && activeTab !== 'smart_guide' ? (
          <div className="p-8 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 text-center text-sm text-slate-600">
            {isEn
              ? 'Your account is restricted to Kitchen Prep Screens only. Switch to Kitchen KDS.'
              : 'صلاحياتك مخصصة لشاشات المطبخ والتحضير فقط. انتقل إلى شاشات المطبخ.'}
          </div>
        ) : (
          <Suspense fallback={tabSuspenseFallback}>
            {activeTab === 'analytics' && <AnalyticsOverviewTab />}
            {activeTab === 'cashier_pos' && <CashierPosScreen />}
            {activeTab === 'captain_floor' && <CaptainFloorScreen />}
            {activeTab === 'host_floor' && <HostFloorScreen />}
            {activeTab === 'accountant_audit' && <AccountantAuditTab />}
            {activeTab === 'customers' && <CustomersOffersTab />}
            {activeTab === 'whatsapp' && <WhatsAppHubTab />}
            {activeTab === 'printer' && <ThermalPrintQueueTab />}
            {activeTab === 'stations' && <StationsScreensTab />}
            {activeTab === 'menu' && <MenuBuilderTab />}
            {activeTab === 'tables_qr' && <TablesQrTab onOpenTableMenu={onOpenTableMenu} />}
            {activeTab === 'staff' && <StaffRbacTab />}
            {activeTab === 'themes' && <ThemeCustomizerTab onPreviewLive={onOpenMenuPreview} />}
            {activeTab === 'settings' && <EstablishmentSettingsTab />}
            {activeTab === 'smart_guide' && (
              <SmartUserGuideTab
                mode="restaurant"
                allowedTabIds={visibleTabs.map((t) => t.id)}
                canAccessSettings={canAccessSettings}
                onNavigateTab={(tabId) => navigateTab(tabId as DashboardTab)}
              />
            )}
          </Suspense>
        )}
      </main>
    </div>
  );
}
