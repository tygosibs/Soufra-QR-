import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  DoorOpen,
  ExternalLink,
  Gift,
  HeartHandshake,
  Home,
  Hotel,
  Landmark,
  Layers,
  LayoutGrid,
  LogIn,
  LogOut,
  MapPin,
  MessageSquare,
  Monitor,
  Palette,
  Printer,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Store,
  TrendingUp,
  UserCheck,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import { TYGOS_UNITS_CATALOG } from '../../data/tygosUnits';
import { DashboardTabConfig } from '../../types/soufra';
import type { TygosUnitId } from '../../types/tygos';
import { NotificationCenterBar } from '../NotificationCenterBar';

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
const TaklefyWorkspace = lazy(() =>
  import('../tygos/TaklefyWorkspace').then((m) => ({ default: m.TaklefyWorkspace })),
);
const HesabatyWorkspace = lazy(() =>
  import('../tygos/HesabatyWorkspace').then((m) => ({ default: m.HesabatyWorkspace })),
);
const FareeqyWorkspace = lazy(() =>
  import('../tygos/FareeqyWorkspace').then((m) => ({ default: m.FareeqyWorkspace })),
);
const AmelaiWorkspace = lazy(() =>
  import('../tygos/AmelaiWorkspace').then((m) => ({ default: m.AmelaiWorkspace })),
);
const KayanWorkspace = lazy(() =>
  import('../tygos/KayanWorkspace').then((m) => ({ default: m.KayanWorkspace })),
);
const AlQayedWorkspace = lazy(() =>
  import('../tygos/AlQayedWorkspace').then((m) => ({ default: m.AlQayedWorkspace })),
);
const TeamChatWorkspace = lazy(() =>
  import('../tygos/TeamChatWorkspace').then((m) => ({ default: m.TeamChatWorkspace })),
);
const AdaptiveSetupWizard = lazy(() =>
  import('../tygos/AdaptiveSetupWizard').then((m) => ({ default: m.AdaptiveSetupWizard })),
);
const RequisitionsWorkspace = lazy(() =>
  import('../tygos/RequisitionsWorkspace').then((m) => ({ default: m.RequisitionsWorkspace })),
);
const HospitalitySuiteWorkspace = lazy(() =>
  import('../tygos/HospitalitySuiteWorkspace').then((m) => ({ default: m.HospitalitySuiteWorkspace })),
);

export type DashboardTab =
  | DashboardTabConfig['id']
  | 'settings'
  | 'smart_guide'
  | 'adaptive_setup'
  | 'requisitions'
  | 'hospitality_suite';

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
  demoWorkspaceActive?: boolean;
  onExitDemoWorkspace?: () => void;
  onBackToHub?: () => void;
  onOpenGlobalSearch?: () => void;
  onOpenCostSimulator?: () => void;
  onOpenAuditLog?: () => void;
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
  taklefy_cost: Calculator,
  hesabaty_finance: Landmark,
  fareeqy_hr: UserCheck,
  amelai_crm: HeartHandshake,
  kayan_erp: Layers,
  alqayed_bi: TrendingUp,
  team_chat: MessageSquare,
};

const SALATY_IDS = new Set<DashboardTabConfig['id']>(['cashier_pos', 'captain_floor', 'host_floor', 'printer', 'stations']);
const SOUFRA_IDS = new Set<DashboardTabConfig['id']>(['analytics', 'menu', 'themes', 'tables_qr', 'whatsapp']);
const FINANCE_COST_IDS = new Set<DashboardTabConfig['id']>(['taklefy_cost', 'hesabaty_finance', 'accountant_audit']);
const PEOPLE_CRM_IDS = new Set<DashboardTabConfig['id']>(['fareeqy_hr', 'staff', 'amelai_crm', 'customers', 'team_chat']);
const ENTERPRISE_BI_IDS = new Set<DashboardTabConfig['id']>(['kayan_erp', 'alqayed_bi']);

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
  demoWorkspaceActive = false,
  onExitDemoWorkspace,
  onBackToHub,
  onOpenGlobalSearch,
  onOpenCostSimulator,
  onOpenAuditLog,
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
    hydrateRestaurantWorkspace,
    activeRestaurant,
    setActiveBranchId,
  } = useApp();
  const {
    subscribedUnits,
    hasUnitAccess,
    toggleRestaurantUnit,
    operatingBlueprint,
    requisitions,
    auto86Alerts,
  } = useTygos();
  const isEn = lang === 'en';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const CrumbChevron = isRtl ? ChevronLeft : ChevronRight;
  const isDemoSession = demoWorkspaceActive && !isAuthenticated;

  const [tabHistory, setTabHistory] = useState<DashboardTab[]>([]);
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [cardsLauncherOpen, setCardsLauncherOpen] = useState(false);
  const restoredSessionRef = useRef(false);

  // Enforce strict unit subscription + RBAC screen isolation
  const visibleTabs = useMemo(
    () =>
      platformConfig.dashboardTabs.filter((tab) => {
        if (!tab.visible) return false;
        if (isDemoSession) return true;

        // Check TYGOS unit subscription eligibility (strict single-package isolation)
        const unitAllowed = (() => {
          if (tab.id === 'analytics' || tab.id === 'staff' || tab.id === 'team_chat') return true;
          if (tab.id === 'themes' || tab.id === 'whatsapp') {
            return hasUnitAccess('soufra');
          }
          if (tab.id === 'menu' || tab.id === 'tables_qr' || tab.id === 'printer' || tab.id === 'stations') {
            return hasUnitAccess('soufra') || hasUnitAccess('salaty');
          }
          if (tab.id === 'cashier_pos' || tab.id === 'captain_floor' || tab.id === 'host_floor') {
            return hasUnitAccess('salaty');
          }
          if (tab.id === 'taklefy_cost') return hasUnitAccess('taklefy');
          if (tab.id === 'hesabaty_finance' || tab.id === 'accountant_audit') {
            return hasUnitAccess('hesabaty');
          }
          if (tab.id === 'fareeqy_hr') return hasUnitAccess('fareeqy');
          if (tab.id === 'amelai_crm') return hasUnitAccess('amelai');
          if (tab.id === 'customers') return hasUnitAccess('amelai') || hasUnitAccess('soufra');
          if (tab.id === 'kayan_erp') return hasUnitAccess('kayan');
          if (tab.id === 'alqayed_bi') return hasUnitAccess('alqayed');
          return true;
        })();

        if (!unitAllowed) return false;
        if (!activeStaffUser || activeStaffUser.role === 'owner' || isSuperAdmin) return true;
        const p = activeStaffUser.permissions;
        const screens = activeStaffUser.allowedScreens || [];
        const role = activeStaffUser.role;
        const isManagerRole =
          role === 'manager' || role === 'branch_manager';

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
        if (tab.id === 'accountant_audit' || tab.id === 'hesabaty_finance') {
          return (
            role === 'accountant' ||
            isManagerRole ||
            screens.includes('accountant') ||
            p.canEditClosedChecks ||
            p.canEditDrawerFloat
          );
        }
        if (tab.id === 'taklefy_cost') {
          return isManagerRole || role === 'accountant' || role === 'kitchen' || role === 'bar' || role === 'pastry';
        }
        if (tab.id === 'fareeqy_hr') {
          return isManagerRole || p.canManageStaff || role === 'accountant';
        }
        if (tab.id === 'amelai_crm' || tab.id === 'customers') return p.canManageCustomers;
        if (tab.id === 'kayan_erp' || tab.id === 'alqayed_bi') return isManagerRole;
        if (tab.id === 'team_chat') return true;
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
    [platformConfig.dashboardTabs, isDemoSession, activeStaffUser, isSuperAdmin, hasUnitAccess],
  );

  const canAccessSettings = isDemoSession || !activeStaffUser || activeStaffUser.role === 'owner' || isSuperAdmin;

  // Restore last visited valid tab once from sessionStorage
  useEffect(() => {
    if (restoredSessionRef.current) return;
    restoredSessionRef.current = true;
    try {
      const saved = sessionStorage.getItem(DASH_TAB_STORAGE_KEY) as DashboardTab | null;
      if (!saved) return;
      if (
        saved === 'smart_guide' ||
        saved === 'adaptive_setup' ||
        saved === 'requisitions' ||
        saved === 'hospitality_suite' ||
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
    if (
      activeTab === 'smart_guide' ||
      activeTab === 'adaptive_setup' ||
      activeTab === 'requisitions' ||
      activeTab === 'hospitality_suite'
    ) {
      return;
    }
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
      setCardsLauncherOpen(false);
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
    if (tab === 'adaptive_setup') return isEn ? 'Adaptive Setup Wizard' : 'معالج التكيّف على مقاس المكان';
    if (tab === 'requisitions') return isEn ? 'Department Requisitions' : 'طلبيات الإدارات والنواقص';
    if (tab === 'hospitality_suite') return isEn ? 'Hospitality Suite (PMS / USALI)' : 'جناح الفنادق والضيافة والتوسع';
    const found = platformConfig.dashboardTabs.find((t) => t.id === tab);
    if (!found) return String(tab);
    return isEn ? found.labelEn : found.labelAr;
  };

  const branches = activeRestaurant.branches || [];
  const activeBranch =
    branches.find((b) => b.id === activeRestaurant.activeBranchId) || branches[0];

  const ownerNeedsSetup =
    !isDemoSession &&
    isAuthenticated &&
    !activeStaffUser &&
    !isSuperAdmin &&
    (activeRestaurant.id === 'empty_placeholder' ||
      (Boolean(authUserId) && !restaurants.some((r) => r.ownerId === authUserId)));

  const soufraTabs = visibleTabs.filter((t) => SOUFRA_IDS.has(t.id));
  const salatyTabs = visibleTabs.filter((t) => SALATY_IDS.has(t.id));
  const financeCostTabs = visibleTabs.filter((t) => FINANCE_COST_IDS.has(t.id));
  const peopleCrmTabs = visibleTabs.filter((t) => PEOPLE_CRM_IDS.has(t.id));
  const enterpriseBiTabs = visibleTabs.filter((t) => ENTERPRISE_BI_IDS.has(t.id));
  const otherTabs = visibleTabs.filter(
    (t) =>
      !SOUFRA_IDS.has(t.id) &&
      !SALATY_IDS.has(t.id) &&
      !FINANCE_COST_IDS.has(t.id) &&
      !PEOPLE_CRM_IDS.has(t.id) &&
      !ENTERPRISE_BI_IDS.has(t.id),
  );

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
                  ? 'bg-[#F97316] text-[#081536] font-extrabold shadow-sm'
                  : 'text-[#F5EDE0]/90 hover:bg-white/10 font-semibold'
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
    <div className="flex flex-col h-full justify-between gap-4 rounded-2xl bg-[#0F2354] text-[#F5EDE0] p-3.5 shadow-xl border border-[#254185]">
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
                <div className="text-xs font-extrabold text-[#F5EDE0] whitespace-normal break-words leading-tight">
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
                      ? 'border-[#F97316] bg-[#F97316] text-[#081536]'
                      : 'border-white/20 text-[#F5EDE0] hover:bg-white/15'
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
                  className="p-2 rounded-lg border border-white/20 text-[#F5EDE0] hover:bg-white/15"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {isSuperAdmin && restaurants.length > 1 && (
            <select
              value={activeRestaurantId}
              onChange={(e) => {
                const nextId = e.target.value;
                setActiveRestaurantId(nextId);
                void hydrateRestaurantWorkspace(nextId);
              }}
              className="w-full px-2.5 py-2 text-xs font-bold rounded-lg border border-white/20 bg-[#081536] text-[#F5EDE0]"
            >
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  [{r.facilityCode || r.slug}] {isEn ? r.nameEn : r.nameAr}
                </option>
              ))}
            </select>
          )}

          {activeRestaurant.id !== 'empty_placeholder' && !activeStaffUser && branches.length > 0 && (
            <div className="pt-2 border-t border-white/15 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#F3EBDD]/85">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <MapPin className="w-3 h-3 text-[#EA6A10]" />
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
                className="w-full px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-white/20 bg-[#081536] text-[#F5EDE0]"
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

        {/* Grouped Navigation Links by TYGOS Module */}
        {!ownerNeedsSetup && (
          <nav className="space-y-2">
            {renderSidebarGroup('سفرة والمنيو', 'Soufra QR Menu', soufraTabs)}
            {renderSidebarGroup('صالتي والكاشير', 'Salaty POS & Floor', salatyTabs)}
            {renderSidebarGroup('تكاليفي وحساباتي', 'Cost & Finance', financeCostTabs)}
            {renderSidebarGroup('فريقي وعملائي', 'Team HR & CRM', peopleCrmTabs)}
            {renderSidebarGroup('كيان والقائد', 'Kayan & Al Qayed BI', enterpriseBiTabs)}
            {renderSidebarGroup('شاشات تانية', 'Other', otherTabs)}

            {/* Expansion & Operational Flow Links */}
            <div className="space-y-1 pt-2 border-t border-white/10">
              <div className="px-3 pt-1 pb-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FDBA74]/90">
                {isEn ? 'Expansion & Hotels' : 'التكيّف والطلبيات والفنادق'}
              </div>
              {canAccessSettings && (
                <button
                  type="button"
                  onClick={() => navigateTab('adaptive_setup')}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs rounded-xl transition-colors text-start ${
                    activeTab === 'adaptive_setup'
                      ? 'bg-[#F97316] text-[#081536] font-extrabold shadow-sm'
                      : 'text-[#F5EDE0]/90 hover:bg-white/10 font-semibold'
                  }`}
                >
                  <Sliders className="w-4 h-4 shrink-0" />
                  <span className="whitespace-normal break-words leading-snug">
                    {isEn ? 'Adaptive Setup Wizard' : 'معالج التكيّف على مقاس المكان'}
                  </span>
                </button>
              )}
              {(operatingBlueprint.enableDepartmentRequisitions || isDemoSession || canAccessSettings) && (
                <button
                  type="button"
                  onClick={() => navigateTab('requisitions')}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs rounded-xl transition-colors text-start ${
                    activeTab === 'requisitions'
                      ? 'bg-[#F97316] text-[#081536] font-extrabold shadow-sm'
                      : 'text-[#F5EDE0]/90 hover:bg-white/10 font-semibold'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <ClipboardList className="w-4 h-4 shrink-0" />
                    <span className="whitespace-normal break-words leading-snug">
                      {isEn ? 'Department Requisitions' : 'طلبيات الإدارات والنواقص'}
                    </span>
                  </span>
                  {(requisitions.filter((r) => r.status === 'submitted').length > 0 || auto86Alerts.length > 0) && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[10px] font-extrabold tabular-nums shrink-0">
                      {requisitions.filter((r) => r.status === 'submitted').length + auto86Alerts.length}
                    </span>
                  )}
                </button>
              )}
              {(operatingBlueprint.enableHotelPms ||
                operatingBlueprint.enableCatering ||
                operatingBlueprint.enableAggregators ||
                operatingBlueprint.enableHaccp ||
                operatingBlueprint.enableAssets ||
                operatingBlueprint.enableUsali ||
                canAccessSettings ||
                isDemoSession) && (
                <button
                  type="button"
                  onClick={() => navigateTab('hospitality_suite')}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs rounded-xl transition-colors text-start ${
                    activeTab === 'hospitality_suite'
                      ? 'bg-[#F97316] text-[#081536] font-extrabold shadow-sm'
                      : 'text-[#F5EDE0]/90 hover:bg-white/10 font-semibold'
                  }`}
                >
                  <Hotel className="w-4 h-4 shrink-0" />
                  <span className="whitespace-normal break-words leading-snug">
                    {isEn ? 'Hospitality Suite (PMS / USALI)' : 'جناح الفنادق والضيافة والتوسع'}
                  </span>
                </button>
              )}
            </div>

            {canAccessSettings && (
              <button
                type="button"
                onClick={() => navigateTab('settings')}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs rounded-xl transition-colors text-start border-t border-white/10 mt-1 pt-2.5 ${
                  activeTab === 'settings'
                    ? 'bg-[#F97316] text-[#081536] font-extrabold shadow-sm'
                    : 'text-[#F5EDE0]/90 hover:bg-white/10 font-semibold'
                }`}
              >
                <Settings className="w-4 h-4 shrink-0" />
                <span className="whitespace-normal break-words leading-snug">
                  {isEn ? 'Settings, Branches & Shifts' : 'إعدادات المطعم والفروع والورديات'}
                </span>
              </button>
            )}

            {/* Quick Tools */}
            <div className="pt-2 mt-2 border-t border-white/15 space-y-1">
              <div className="px-3 pt-1 pb-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FDBA74]/90">
                {isEn ? 'Quick Tools' : 'أدوات سريعة'}
              </div>

              {onOpenGlobalSearch && (
                <button
                  type="button"
                  onClick={() => {
                    if (isMobileDrawer) onSetSidebarOpen(false);
                    onOpenGlobalSearch();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-[#F5EDE0]/90 hover:bg-white/10 text-start transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Search className="w-4 h-4 shrink-0 text-[#FDBA74]" />
                    <span>{isEn ? 'Global Search' : 'البحث الشامل'}</span>
                  </span>
                  <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-[#FDBA74]">
                    ⌘K
                  </kbd>
                </button>
              )}

              {onOpenCostSimulator && (
                <button
                  type="button"
                  onClick={() => {
                    if (isMobileDrawer) onSetSidebarOpen(false);
                    onOpenCostSimulator();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl text-[#F5EDE0]/90 hover:bg-white/10 text-start transition-colors"
                >
                  <Sliders className="w-4 h-4 shrink-0 text-[#FDBA74]" />
                  <span className="whitespace-normal break-words">
                    {isEn ? 'Price & Margin Simulator' : 'محاكي الأسعار والأرباح'}
                  </span>
                </button>
              )}

              {onOpenAuditLog && (
                <button
                  type="button"
                  onClick={() => {
                    if (isMobileDrawer) onSetSidebarOpen(false);
                    onOpenAuditLog();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl text-[#F5EDE0]/90 hover:bg-white/10 text-start transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0 text-[#FDBA74]" />
                  <span className="whitespace-normal break-words">
                    {isEn ? 'Audit & Security Log' : 'سجل الرقابة والأمان'}
                  </span>
                </button>
              )}

              {onOpenKds && (
                <button
                  type="button"
                  onClick={() => {
                    if (isMobileDrawer) onSetSidebarOpen(false);
                    onOpenKds();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl text-[#F5EDE0]/90 hover:bg-white/10 text-start transition-colors"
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
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl text-[#F5EDE0]/90 hover:bg-white/10 text-start transition-colors"
                >
                  <ExternalLink className="w-4 h-4 shrink-0 text-[#FDBA74]" />
                  <span className="whitespace-normal break-words">
                    {isEn ? 'Preview Live QR Menu' : 'معاينة المنيو الإلكتروني'}
                  </span>
                </button>
              )}

              {(onBackToHub || onExitDemoWorkspace) && (
                <button
                  type="button"
                  onClick={() => {
                    if (isMobileDrawer) onSetSidebarOpen(false);
                    if (isDemoSession && onExitDemoWorkspace) {
                      onExitDemoWorkspace();
                    } else if (onBackToHub) {
                      onBackToHub();
                    }
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-xl text-[#FDBA74] hover:bg-white/10 text-start transition-colors"
                >
                  <Home className="w-4 h-4 shrink-0" />
                  <span className="whitespace-normal break-words">
                    {isEn ? 'Back to TYGOS Platform' : 'العودة لمنصة TYGOS'}
                  </span>
                </button>
              )}
            </div>
          </nav>
        )}
      </div>

      {/* Pinned Smart User Guide + Manage TYGOS Units + Account Footer */}
      <div className="space-y-2.5 pt-2 border-t border-white/15">
        {!ownerNeedsSetup && canAccessSettings && (
          <button
            type="button"
            onClick={() => setUnitModalOpen(true)}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-extrabold bg-[#081536] text-[#F5EDE0] border border-[#F97316]/50 hover:bg-[#152E6B] transition-colors text-start"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 shrink-0 text-[#EA6A10]" />
              <span className="truncate">
                {isEn ? 'Expand Units (Live Sync)' : 'إضافة باقات (مزامنة فورية)'}
              </span>
            </span>
            <span className="text-[11px] font-mono text-[#FDBA74] tabular-nums shrink-0">
              {subscribedUnits.length}/8
            </span>
          </button>
        )}

        {!ownerNeedsSetup && (
          <button
            type="button"
            onClick={() => navigateTab('smart_guide')}
            className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition-colors text-start border ${
              activeTab === 'smart_guide'
                ? 'bg-[#F97316] text-[#081536] border-[#F97316]'
                : 'bg-white/10 text-[#FDBA74] border-white/15 hover:bg-white/15'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="whitespace-normal break-words">
              {isEn ? 'Smart User Guide' : 'دليل الاستخدام الذكي'}
            </span>
          </button>
        )}

        <div className="p-2.5 rounded-xl bg-[#081536] border border-white/15 text-[11px] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#F97316]/20 border border-[#F97316]/40 flex items-center justify-center shrink-0">
              <Settings className="w-3.5 h-3.5 text-[#EA6A10]" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="text-[#F5EDE0] font-mono truncate" dir="ltr">
                {activeStaffUser ? `@${activeStaffUser.username}` : authEmail || 'owner'}
              </div>
              <div className="text-[#FDBA74]/90 truncate">
                {activeStaffUser
                  ? activeStaffUser.jobTitleAr
                  : isSuperAdmin
                    ? 'Super Admin'
                    : isEn
                      ? 'Establishment Owner'
                      : 'مالك المنشأة'}
              </div>
            </div>
          </div>
          {!ownerNeedsSetup && canAccessSettings && (
            <button
              type="button"
              onClick={() => navigateTab('settings')}
              title={isEn ? 'Account & Restaurant Settings' : 'حسابي وإعدادات المنشأة'}
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold text-[#FDBA74] shrink-0"
            >
              {isEn ? 'Settings' : 'إعدادات'}
            </button>
          )}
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
            className="w-full py-2.5 px-3 rounded-xl bg-[#F97316] text-[#081536] hover:opacity-90 text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-opacity"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Sign In / Register' : 'دخول / تسجيل حساب'}</span>
          </button>
        )}
      </div>
    </div>
  );

  const tabSuspenseFallback = (
    <div className="p-10 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] flex items-center justify-center">
      <div className="flex items-center gap-3 text-xs font-bold text-[#0B1E4B] dark:text-[#EDE3D2]">
        <div className="w-5 h-5 rounded-full border-2 border-[#F97316] border-t-transparent animate-spin" />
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
            className="fixed inset-0 bg-[#081536]/60 backdrop-blur-sm"
            onClick={() => onSetSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full overflow-y-auto bg-[#0F2354] p-3 shadow-2xl">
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
        {isDemoSession && (
          <div className="p-3.5 rounded-2xl border border-[#F97316]/50 bg-[#F97316]/10 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
            <div className="space-y-0.5">
              <div className="font-extrabold text-[#0B1E4B] dark:text-[#FDBA74]">
                {isEn
                  ? 'Live Interactive Demo Sandbox — Saffron Bistro'
                  : 'وضع التجربة المباشرة — جرّب الكاشير والمنيو والمطبخ والمحاسبة براحتك'}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-[#D5C9B5]">
                {isEn
                  ? 'Test POS, KDS, BOM costing, VAT journals, HR, CRM, and team chat freely without affecting live accounts.'
                  : 'كل تجربة هنا فورية ومش بتأثر على أي حساب حقيقي لحد ما تسجّل مطعمك.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => (onRegisterEstablishment ? onRegisterEstablishment() : onOpenAuth())}
                className="px-3.5 py-2 rounded-xl bg-[#0B1E4B] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] font-extrabold hover:opacity-90 whitespace-nowrap"
              >
                {isEn ? 'Register My Real Venue Now' : 'سجّل مطعمك دلوقتي'}
              </button>
              {(onExitDemoWorkspace || onBackToHub) && (
                <button
                  type="button"
                  onClick={() => {
                    if (onExitDemoWorkspace) onExitDemoWorkspace();
                    else if (onBackToHub) onBackToHub();
                  }}
                  className="px-3.5 py-2 rounded-xl border border-[#0E2356]/30 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-[#0B1E4B] dark:text-[#EDE3D2] font-bold hover:bg-[#F5EEE1] whitespace-nowrap"
                >
                  {isEn ? 'Back to TYGOS Hub' : 'الرجوع للرئيسية'}
                </button>
              )}
            </div>
          </div>
        )}

        {isSuperAdmin && onBackToSuperAdmin && activeRestaurant.id !== 'empty_placeholder' && (
          <div className="p-3.5 rounded-2xl border border-[#F97316]/40 bg-[#F97316]/10 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="font-bold text-[#0B1E4B] dark:text-amber-200">
              {isEn
                ? `Super Admin Control: [${activeRestaurant.facilityCode || activeRestaurant.slug}] ${activeRestaurant.nameEn}`
                : `بتتحكم دلوقتي في مطعم: [${activeRestaurant.facilityCode || activeRestaurant.slug}] ${activeRestaurant.nameAr}`}
            </div>
            <button
              type="button"
              onClick={onBackToSuperAdmin}
              className="px-3.5 py-1.5 rounded-lg bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] font-bold hover:opacity-90 whitespace-nowrap"
            >
              {isEn ? '← Back to Super Admin' : '← ارجع للوحة السوبر أدمن'}
            </button>
          </div>
        )}

        {/* Navigation History Stack (Back / Home / Cards Hub) + Breadcrumb Bar */}
        {!ownerNeedsSetup && (
          <div className="px-4 py-2.5 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
              <button
                type="button"
                onClick={handleGoBack}
                disabled={tabHistory.length === 0}
                className="px-3 py-1.5 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#152E6B] text-[#0B1E4B] dark:text-[#EDE3D2] font-bold inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#F5EEE1]"
              >
                <BackIcon className="w-3.5 h-3.5 text-[#EA6A10]" />
                <span>{isEn ? 'Back' : 'رجوع'}</span>
              </button>

              <button
                type="button"
                onClick={() => navigateTab(homeTab)}
                className="px-3 py-1.5 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#152E6B] text-[#0B1E4B] dark:text-[#EDE3D2] font-bold inline-flex items-center gap-1 hover:bg-[#F5EEE1]"
              >
                <Home className="w-3.5 h-3.5 text-[#0F2354] dark:text-[#EA6A10]" />
                <span>{isEn ? 'Home' : 'الرئيسية'}</span>
              </button>

              <button
                type="button"
                onClick={() => setCardsLauncherOpen((v) => !v)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                  cardsLauncherOpen
                    ? 'border-[#F97316] bg-[#F97316] text-[#081536]'
                    : 'border-[#0F2354]/25 dark:border-[#2B4A96] bg-white dark:bg-[#152E6B] text-[#0F2354] dark:text-[#FDBA74] hover:border-[#F97316]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{isEn ? 'All Screens (Cards)' : 'كل الشاشات (بطاقات)'}</span>
              </button>

              <div className="flex items-center gap-1.5 text-slate-500 dark:text-[#B9AC96] truncate ps-1">
                <span className="hidden sm:inline font-semibold">
                  {isEn ? 'Workspace' : 'المساحة'}
                </span>
                <CrumbChevron className="w-3.5 h-3.5 hidden sm:inline shrink-0" />
                <span className="font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0] truncate">
                  {getTabLabel(activeTab)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {canAccessSettings && (
                <button
                  type="button"
                  onClick={() => setUnitModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold inline-flex items-center gap-1.5 hover:border-emerald-500"
                >
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300" />
                  <span>
                    {isEn
                      ? `Packages (${subscribedUnits.length}/8) + Sync`
                      : `الباقات (${subscribedUnits.length}/8) · أضف وتزامن فوراً`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => navigateTab('smart_guide')}
                className="px-3 py-1.5 rounded-xl bg-[#0F2354]/10 dark:bg-[#F97316]/15 text-[#0F2354] dark:text-[#FDBA74] text-xs font-extrabold inline-flex items-center gap-1.5 hover:opacity-85 shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{isEn ? 'Guide' : 'شرح سريع'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Cards-with-Buttons Quick Hub */}
        {cardsLauncherOpen && !ownerNeedsSetup && (
          <section className="rounded-2xl border-2 border-[#F97316]/50 bg-[#FCF8F0] dark:bg-[#0F2354] p-4 sm:p-5 space-y-4 shadow-md no-print">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DDD0B8] dark:border-[#254185]">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                  {isEn ? 'All Screens Organized in Cards' : 'كل شاشات مطعمك متجمعة في بطاقات سهلة'}
                </h2>
                <p className="text-[11px] text-slate-600 dark:text-[#B9AC96]">
                  {isEn
                    ? 'Click any button inside a card to jump directly into that screen.'
                    : 'دوس على أي زرار جوه البطاقة عشان تفتح الشاشة على طول من غير ما تدور في القوائم.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCardsLauncherOpen(false)}
                className="p-1.5 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] hover:bg-white dark:hover:bg-[#1A377C]"
                aria-label={isEn ? 'Close Cards' : 'إغلاق البطاقات'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {[
                {
                  key: 'salaty',
                  titleAr: 'صالتي والكاشير',
                  titleEn: 'Salaty POS & Floor',
                  descAr: 'الكاشير، الكابتن، الهوست، المطبخ والطباعة',
                  descEn: 'Cashier, Captain, Host, KDS & Thermal Print',
                  tabs: salatyTabs,
                  extraAction: onOpenKds
                    ? {
                        labelAr: 'افتح شاشات المطبخ KDS',
                        labelEn: 'Open Kitchen KDS',
                        onClick: () => {
                          setCardsLauncherOpen(false);
                          onOpenKds();
                        },
                      }
                    : null,
                },
                {
                  key: 'soufra',
                  titleAr: 'سفرة والمنيو الإلكتروني',
                  titleEn: 'Soufra QR & Menu',
                  descAr: 'الأصناف، الأشكال، أكواد الطاولات والواتساب',
                  descEn: 'Items, Themes Studio, Table QR & WhatsApp',
                  tabs: soufraTabs,
                  extraAction: onOpenMenuPreview
                    ? {
                        labelAr: 'معاينة المنيو للزبون',
                        labelEn: 'Preview Guest Menu',
                        onClick: () => {
                          setCardsLauncherOpen(false);
                          onOpenMenuPreview();
                        },
                      }
                    : null,
                },
                {
                  key: 'finance',
                  titleAr: 'تكاليفي وحساباتي',
                  titleEn: 'Costs & Accounting',
                  descAr: 'تكلفة الطبق، المخزن، الخزائن والضرايب',
                  descEn: 'Recipes, Inventory, Vaults & Tax Audit',
                  tabs: financeCostTabs,
                  extraAction: null,
                },
                {
                  key: 'people',
                  titleAr: 'فريقي وعملائي',
                  titleEn: 'Team HR & Customers',
                  descAr: 'الموظفين، الرواتب، الولاء وشات الشغل',
                  descEn: 'Staff, Payroll, Loyalty CRM & Team Chat',
                  tabs: peopleCrmTabs,
                  extraAction: null,
                },
                {
                  key: 'bi',
                  titleAr: 'كيان والقائد والإعدادات',
                  titleEn: 'Branches, BI & Settings',
                  descAr: 'أرباح الفروع، القائد BI، وإعدادات المنشأة',
                  descEn: 'Multi-Branch, BI Analytics & Venue Settings',
                  tabs: enterpriseBiTabs.concat(otherTabs),
                  extraAction: canAccessSettings
                    ? {
                        labelAr: 'إعدادات المطعم والفروع',
                        labelEn: 'Venue & Branch Settings',
                        onClick: () => navigateTab('settings'),
                      }
                    : null,
                },
              ]
                .filter((card) => card.tabs.length > 0 || card.extraAction)
                .map((card) => (
                  <div
                    key={card.key}
                    className="rounded-2xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#152E6B]/85 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                        {isEn ? card.titleEn : card.titleAr}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-[#B9AC96] mt-0.5">
                        {isEn ? card.descEn : card.descAr}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {card.tabs.map((tab) => {
                        const Icon = TAB_ICONS[tab.id];
                        const isActive = activeTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => navigateTab(tab.id)}
                            className={`px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                              isActive
                                ? 'bg-[#F97316] border-[#F97316] text-[#081536]'
                                : 'bg-[#FCF8F0] dark:bg-[#0F2354] border-[#DDD0B8] dark:border-[#2B4A96] text-[#0B1E4B] dark:text-[#EDE3D2] hover:border-[#F97316]'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 text-[#EA6A10] shrink-0" />
                            <span>{isEn ? tab.labelEn : tab.labelAr}</span>
                          </button>
                        );
                      })}

                      {card.extraAction && (
                        <button
                          type="button"
                          onClick={card.extraAction.onClick}
                          className="px-3 py-2 rounded-xl bg-[#0F2354] text-white dark:bg-[#F97316] dark:text-[#081536] text-xs font-extrabold inline-flex items-center gap-1.5 hover:opacity-90"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span>{isEn ? card.extraAction.labelEn : card.extraAction.labelAr}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </section>
        )}

        {!ownerNeedsSetup &&
          activeRestaurant.id !== 'empty_placeholder' &&
          !['cashier_pos', 'captain_floor', 'host_floor'].includes(activeTab) && (
            <NotificationCenterBar
              actorRole={activeStaffUser?.role || (isSuperAdmin ? 'superadmin' : 'owner')}
              actorKey={activeStaffUser?.id || authUserId || 'owner'}
              allowedStations={activeStaffUser?.allowedStations || []}
            />
          )}

        {/* Onboarding Gate if Authenticated Owner hasn't created their establishment yet */}
        {ownerNeedsSetup ? (
          <div className="p-6 sm:p-8 rounded-2xl border border-[#F97316]/40 bg-[#F97316]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <Store className="w-6 h-6 text-[#EA6A10] shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <div className="text-base font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                  {isEn
                    ? 'Complete Your Establishment Registration'
                    : 'أكمل تسجيل منشأتك الآن لتفعيل لوحة الإدارة والمنيو'}
                </div>
                <p className="text-xs text-slate-700 dark:text-[#D5C9B5] leading-relaxed">
                  {isEn
                    ? 'Choose Restaurant (RE), Cafe (CO), or Restaurant & Cafe (RC), set your branch and daily shifts, and launch instantly.'
                    : 'اختر نوع منشأتك (مطعم / كافيه / مطعم وكافيه) وأضف اسم الفرع وعدد الورديات ليتم تفعيل لوحة التحكم وإصدار كود الموظفين تلقائياً.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => (onRegisterEstablishment ? onRegisterEstablishment() : onOpenAuth())}
              className="px-5 py-3 rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] text-xs font-extrabold hover:opacity-90 whitespace-nowrap shrink-0"
            >
              {isEn ? '+ Complete Setup Now' : '+ تسجيل المنشأة الآن'}
            </button>
          </div>
        ) : visibleTabs.length === 0 && activeTab !== 'settings' && activeTab !== 'smart_guide' ? (
          <div className="p-8 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] text-center text-sm text-slate-600">
            {isEn
              ? 'Your account is restricted to Kitchen Prep Screens only. Switch to Kitchen KDS.'
              : 'صلاحياتك مخصصة لشاشات المطبخ والتحضير فقط. انتقل إلى شاشات المطبخ.'}
          </div>
        ) : (
          <Suspense fallback={tabSuspenseFallback}>
            {activeTab === 'analytics' && (
              <AnalyticsOverviewTab
                onNavigateTab={(tabId) => navigateTab(tabId as DashboardTab)}
                onOpenCostSimulator={onOpenCostSimulator}
                onOpenAuditLog={onOpenAuditLog}
                onOpenKds={onOpenKds}
                onOpenMenuPreview={onOpenMenuPreview}
                onOpenTigoWithPrompt={(prompt) => {
                  window.dispatchEvent(new CustomEvent('tygos:open-tigo', { detail: { prompt } }));
                }}
              />
            )}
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
            {activeTab === 'taklefy_cost' && (
              <TaklefyWorkspace onOpenRequisitions={() => navigateTab('requisitions')} />
            )}
            {activeTab === 'adaptive_setup' && (
              <AdaptiveSetupWizard onNavigateTab={(tabId) => navigateTab(tabId as DashboardTab)} />
            )}
            {activeTab === 'requisitions' && <RequisitionsWorkspace />}
            {activeTab === 'hospitality_suite' && <HospitalitySuiteWorkspace />}
            {activeTab === 'hesabaty_finance' && <HesabatyWorkspace />}
            {activeTab === 'fareeqy_hr' && <FareeqyWorkspace />}
            {activeTab === 'amelai_crm' && <AmelaiWorkspace />}
            {activeTab === 'team_chat' && <TeamChatWorkspace />}
            {activeTab === 'kayan_erp' && (
              <KayanWorkspace onNavigateTab={(tabId) => navigateTab(tabId as DashboardTab)} />
            )}
            {activeTab === 'alqayed_bi' && (
              <AlQayedWorkspace
                onNavigateTab={(tabId) => navigateTab(tabId as DashboardTab)}
                onOpenTigoWithPrompt={(prompt) => {
                  window.dispatchEvent(new CustomEvent('tygos:open-tigo', { detail: { prompt } }));
                }}
              />
            )}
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

      {/* Instant Single-Account TYGOS Module Activation Modal */}
      {unitModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 no-print"
          onClick={() => setUnitModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-2xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-[#FCF8F0] dark:bg-[#0F2354] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
          >
            <div className="px-5 py-4 bg-[#0F2354] text-white flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold">
                  {isEn ? 'Activate & Manage TYGOS Units on This Account' : 'إدارة وتفعيل وحدات TYGOS على حساب منشأتك الموحد'}
                </h3>
                <p className="text-[11px] text-[#FDBA74] mt-0.5">
                  {isEn
                    ? 'Add any unit instantly without re-entering menus, orders, or staff.'
                    : 'أضف أي وحدة فوراً على نفس البيانات دون فقدان أو إعادة إدخال أي أصناف أو فواتير.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUnitModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TYGOS_UNITS_CATALOG.filter(
                (u) => !(platformConfig.disabledTygosUnits || []).includes(u.id),
              ).map((u) => {
                const active = hasUnitAccess(u.id);
                const selectedDirectly = subscribedUnits.includes(u.id);
                return (
                  <div
                    key={u.id}
                    className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                      active
                        ? 'border-emerald-400 dark:border-emerald-700 bg-white dark:bg-[#152E6B]'
                        : 'border-[#DDD0B8] dark:border-[#2B4A96] bg-white/60 dark:bg-[#0F2354]/60'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                          {isEn ? u.nameEn : u.nameAr}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-[#EA6A10]">
                          {isEn ? u.monthlyLabelEn : u.monthlyLabelAr}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-[#D5C9B5] mt-1">
                        {isEn ? u.subtitleEn : u.subtitleAr}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#2B4A96]">
                      <span className={`text-[11px] font-bold inline-flex items-center gap-1 ${active ? 'text-emerald-600' : 'text-slate-500'}`}>
                        {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {active ? (isEn ? 'Unlocked' : 'مفعّلة') : (isEn ? 'Inactive' : 'غير مفعّلة')}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleRestaurantUnit(u.id as TygosUnitId)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold transition-colors ${
                          selectedDirectly
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : 'bg-[#081536] text-white dark:bg-[#F97316] dark:text-[#081536]'
                        }`}
                      >
                        {selectedDirectly
                          ? isEn ? 'Deactivate' : 'إلغاء التفعيل'
                          : isEn ? 'Activate Unit' : 'تفعيل فوري'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
