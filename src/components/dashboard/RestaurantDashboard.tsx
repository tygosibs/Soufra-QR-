import { useEffect, useState } from 'react';
import {
  BarChart3,
  MessageSquare,
  Printer,
  UtensilsCrossed,
  QrCode,
  Users,
  Palette,
  Monitor,
  LogIn,
  LogOut,
  MapPin,
  Settings,
  X,
  Store,
  AlertTriangle,
  Copy,
  Check,
  ChefHat,
  ExternalLink,
  CreditCard,
  Gift,
  ClipboardList,
  DoorOpen,
  ClipboardCheck,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { SUPABASE_QUICK_GRANT_SQL } from '../../lib/supabaseClient';
import { AnalyticsOverviewTab } from './AnalyticsOverviewTab';
import { CashierPosScreen } from './CashierPosScreen';
import { CaptainFloorScreen } from './CaptainFloorScreen';
import { HostFloorScreen } from './HostFloorScreen';
import { AccountantAuditTab } from './AccountantAuditTab';
import { CustomersOffersTab } from './CustomersOffersTab';
import { WhatsAppHubTab } from './WhatsAppHubTab';
import { ThermalPrintQueueTab } from './ThermalPrintQueueTab';
import { MenuBuilderTab } from './MenuBuilderTab';
import { TablesQrTab } from './TablesQrTab';
import { StaffRbacTab } from './StaffRbacTab';
import { ThemeCustomizerTab } from './ThemeCustomizerTab';
import { StationsScreensTab } from './StationsScreensTab';
import { EstablishmentSettingsTab } from './EstablishmentSettingsTab';
import { DashboardTabConfig } from '../../types/soufra';

export type DashboardTab = DashboardTabConfig['id'] | 'settings';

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
    authUserId,
    authEmail,
    isAuthenticated,
    dbPermissionError,
    clearDbPermissionError,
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

  const [copiedGrantSql, setCopiedGrantSql] = useState(false);

  // Enforce strict RBAC & screen isolation when an employee is logged in
  const visibleTabs = platformConfig.dashboardTabs.filter((tab) => {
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
  });

  const canAccessSettings = !activeStaffUser || activeStaffUser.role === 'owner' || isSuperAdmin;

  useEffect(() => {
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

  const branches = activeRestaurant.branches || [];
  const activeBranch =
    branches.find((b) => b.id === activeRestaurant.activeBranchId) || branches[0];

  const ownerNeedsSetup =
    isAuthenticated &&
    !activeStaffUser &&
    !isSuperAdmin &&
    (activeRestaurant.id === 'empty_placeholder' ||
      (Boolean(authUserId) && !restaurants.some((r) => r.ownerId === authUserId)));

  const handleSelectTab = (tab: DashboardTab) => {
    onSelectTab(tab);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      onSetSidebarOpen(false);
    }
  };

  const renderSidebarContent = (isMobileDrawer: boolean) => (
    <div className="flex flex-col h-full justify-between gap-4">
      <div className="space-y-3">
        {/* Establishment Identity Card inside Sidebar */}
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={activeRestaurant.logoUrl || '/assets/aistudio/soufra_QR_logo_3920b39d.png'}
                alt={activeRestaurant.nameEn}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr}
                </div>
                {activeRestaurant.id !== 'empty_placeholder' && (
                  <div className="text-[11px] font-mono text-amber-600 dark:text-amber-400 truncate" dir="ltr">
                    {activeRestaurant.facilityCode || activeRestaurant.slug}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {canAccessSettings && activeRestaurant.id !== 'empty_placeholder' && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('settings')}
                  title={isEn ? 'Establishment Settings, Branches & Shifts' : 'إعدادات المنشأة والفروع والورديات'}
                  aria-label={isEn ? 'Settings' : 'الإعدادات'}
                  className={`p-2 rounded-lg border transition-colors ${
                    activeTab === 'settings'
                      ? 'border-amber-500 bg-amber-500 text-slate-950'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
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
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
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
              className="w-full px-2.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  [{r.facilityCode}] {isEn ? r.nameEn : r.nameAr}
                </option>
              ))}
            </select>
          )}

          {activeRestaurant.id !== 'empty_placeholder' && !activeStaffUser && branches.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <MapPin className="w-3 h-3 text-amber-500" />
                  <span>
                    {isEn ? `Branch (${branches.length})` : `الفرع النشط (${branches.length})`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectTab('settings')}
                  className="text-amber-600 dark:text-amber-400 font-semibold hover:underline"
                >
                  {isEn ? 'Manage' : 'إدارة الفروع'}
                </button>
              </div>
              <select
                value={activeBranch?.id || ''}
                onChange={(e) => setActiveBranchId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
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

        {/* Navigation Links with Icons */}
        {!ownerNeedsSetup && (
          <nav className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
            {visibleTabs.map((tab) => {
              const Icon = TAB_ICONS[tab.id];
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium rounded-lg transition-colors text-start ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap truncate">
                    {isEn ? tab.labelEn : tab.labelAr}
                  </span>
                </button>
              );
            })}

            {canAccessSettings && (
              <button
                type="button"
                onClick={() => handleSelectTab('settings')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium rounded-lg transition-colors text-start border-t border-slate-100 dark:border-slate-800 mt-1 pt-2.5 ${
                  activeTab === 'settings'
                    ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Settings className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap truncate">
                  {isEn ? 'Settings, Branches & Shifts' : 'إعدادات المنشأة والفروع والورديات'}
                </span>
              </button>
            )}

            {/* Quick Workspace Jumps: Kitchen KDS & Live QR Menu */}
            {(onOpenKds || onOpenMenuPreview) && (
              <div className="pt-2 mt-1 border-t border-slate-100 dark:border-slate-800 space-y-1">
                {onOpenKds && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isMobileDrawer) onSetSidebarOpen(false);
                      onOpenKds();
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-start transition-colors"
                  >
                    <ChefHat className="w-4 h-4 shrink-0 text-amber-500" />
                    <span className="whitespace-nowrap truncate">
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
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-start transition-colors"
                  >
                    <ExternalLink className="w-4 h-4 shrink-0 text-amber-500" />
                    <span className="whitespace-nowrap truncate">
                      {isEn ? 'Preview Live QR Menu' : 'معاينة المنيو الإلكتروني'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </nav>
        )}
      </div>

      {/* Sidebar Footer: Account Info & Sign Out */}
      <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
        <div className="px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-[11px] space-y-0.5">
          <div className="text-slate-900 dark:text-white font-mono truncate" dir="ltr">
            {activeStaffUser ? `@${activeStaffUser.username}` : authEmail || 'owner'}
          </div>
          <div className="text-slate-500 dark:text-slate-400">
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
            className="w-full py-2.5 px-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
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
            className="w-full py-2.5 px-3 rounded-lg bg-amber-500 text-slate-950 hover:opacity-90 text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-opacity"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Sign In / Register' : 'دخول / تسجيل حساب'}</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col lg:flex-row gap-6">
      {/* Mobile Slide-Over Sidebar Drawer (automatically aligns right in RTL Arabic, left in LTR English) */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => onSetSidebarOpen(false)}
          />
          <aside className="relative z-10 w-[290px] max-w-[85vw] h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 border-e border-slate-200 dark:border-slate-800 shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Desktop Collapsible Sidebar (Controlled directly from the Top Bar Menu toggle button) */}
      {sidebarOpen && !ownerNeedsSetup && (
        <aside className="hidden lg:block w-[276px] shrink-0 transition-all duration-200 no-print">
          <div className="sticky top-20">{renderSidebarContent(false)}</div>
        </aside>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 space-y-5">
        {isSuperAdmin && onBackToSuperAdmin && activeRestaurant.id !== 'empty_placeholder' && (
          <div className="p-3.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="font-semibold text-amber-900 dark:text-amber-200">
              {isEn
                ? `Super Admin Remote Management: [${activeRestaurant.facilityCode || activeRestaurant.slug}] ${activeRestaurant.nameEn}`
                : `وضع إدارة السوبر أدمن عن بُعد: [${activeRestaurant.facilityCode || activeRestaurant.slug}] ${activeRestaurant.nameAr}`}
            </div>
            <button
              type="button"
              onClick={onBackToSuperAdmin}
              className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-bold hover:opacity-90 whitespace-nowrap"
            >
              {isEn ? '← Return to Super Admin Console' : '← العودة للوحة السوبر أدمن'}
            </button>
          </div>
        )}

        {/* Technical Database Alert: Strictly Super Admin Only (never exposed to regular restaurant owners!) */}
        {isSuperAdmin && dbPermissionError && (
          <div className="p-4 rounded-2xl border border-rose-500/40 bg-rose-500/10 text-xs space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-rose-600 dark:text-rose-400">
                    {isEn
                      ? 'Super Admin Notice: Supabase Schema Permission Required'
                      : 'إشعار للسوبر أدمن: مطلوب تفعيل صلاحيات الجداول في Supabase'}
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {dbPermissionError}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={clearDbPermissionError}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-200/40 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={async () => {
                try {
                  const resp = await fetch('/api/schema');
                  const data = await resp.json();
                  await navigator.clipboard.writeText(data?.sql || SUPABASE_QUICK_GRANT_SQL);
                } catch {
                  try {
                    await navigator.clipboard.writeText(SUPABASE_QUICK_GRANT_SQL);
                  } catch {
                    // ignore clipboard fallback
                  }
                }
                setCopiedGrantSql(true);
                setTimeout(() => setCopiedGrantSql(false), 3000);
              }}
              className="px-3.5 py-2 rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {copiedGrantSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {copiedGrantSql
                  ? isEn
                    ? 'Copied Full SQL ✓'
                    : 'تم نسخ الكود الكامل ✓'
                  : isEn
                    ? 'Copy Full SQL Schema & Permissions'
                    : 'نسخ كود SQL الكامل لقاعدة البيانات'}
              </span>
            </button>
          </div>
        )}

        {/* Onboarding Gate if Authenticated Owner hasn't created their establishment yet (cleanly hides empty/demo tabs) */}
        {ownerNeedsSetup ? (
          <div className="p-6 sm:p-8 rounded-2xl border border-amber-500/40 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <Store className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <div className="text-base font-bold text-slate-900 dark:text-white">
                  {isEn
                    ? 'Complete Your Establishment Registration'
                    : 'أكمل تسجيل منشأتك الآن لتفعيل لوحة الإدارة والمنيو'}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isEn
                    ? 'Choose Restaurant (RE), Cafe (CO), or Restaurant & Cafe (RC), set your branch and daily shifts, and launch instantly.'
                    : 'اختر نوع منشأتك (مطعم / كافيه / مطعم وكافيه) وأضف اسم الفرع وعدد الورديات ليتم تفعيل لوحة التحكم وإصدار كود الموظفين تلقائياً.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => (onRegisterEstablishment ? onRegisterEstablishment() : onOpenAuth())}
              className="px-5 py-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold hover:opacity-90 whitespace-nowrap shrink-0"
            >
              {isEn ? '+ Complete Setup Now' : '+ تسجيل المنشأة الآن'}
            </button>
          </div>
        ) : visibleTabs.length === 0 && activeTab !== 'settings' ? (
          <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center text-sm text-slate-500">
            {isEn
              ? 'Your account is restricted to Kitchen Prep Screens only. Switch to Kitchen KDS.'
              : 'صلاحياتك مخصصة لشاشات المطبخ والتحضير فقط. انتقل إلى شاشات المطبخ.'}
          </div>
        ) : (
          <>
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
          </>
        )}
      </main>
    </div>
  );
}
