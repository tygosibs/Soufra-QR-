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
  Sun,
  Moon,
  Languages,
  LogIn,
  LogOut,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { AnalyticsOverviewTab } from './AnalyticsOverviewTab';
import { WhatsAppHubTab } from './WhatsAppHubTab';
import { ThermalPrintQueueTab } from './ThermalPrintQueueTab';
import { MenuBuilderTab } from './MenuBuilderTab';
import { TablesQrTab } from './TablesQrTab';
import { StaffRbacTab } from './StaffRbacTab';
import { ThemeCustomizerTab } from './ThemeCustomizerTab';
import { StationsScreensTab } from './StationsScreensTab';
import { DashboardTabConfig } from '../../types/soufra';

type DashboardTab = DashboardTabConfig['id'];

interface RestaurantDashboardProps {
  onOpenTableMenu: (tableNumber: string, hallName: string) => void;
  onOpenAuth: () => void;
}

const TAB_ICONS: Record<DashboardTab, typeof BarChart3> = {
  analytics: BarChart3,
  whatsapp: MessageSquare,
  printer: Printer,
  stations: Monitor,
  menu: UtensilsCrossed,
  tables_qr: QrCode,
  staff: Users,
  themes: Palette,
};

export function RestaurantDashboard({ onOpenTableMenu, onOpenAuth }: RestaurantDashboardProps) {
  const {
    lang,
    toggleLang,
    darkMode,
    toggleDarkMode,
    authEmail,
    roleMode,
    isSuperAdmin,
    activeStaffUser,
    signOutSupabase,
    platformConfig,
    restaurants,
    activeRestaurantId,
    setActiveRestaurantId,
    activeRestaurant,
  } = useApp();
  const isEn = lang === 'en';

  // Enforce strict RBAC tab visibility when an employee is logged in
  const visibleTabs = platformConfig.dashboardTabs.filter((tab) => {
    if (!tab.visible) return false;
    if (!activeStaffUser || activeStaffUser.role === 'owner' || isSuperAdmin) return true;
    const p = activeStaffUser.permissions;
    if (tab.id === 'analytics') return p.canViewShiftReports;
    if (tab.id === 'whatsapp') return p.canConfigureOperations || p.canViewOrders;
    if (tab.id === 'printer') return p.canViewOrders || p.canSettleChecks;
    if (tab.id === 'stations') return p.canManageStations;
    if (tab.id === 'menu') return p.canEditMenu || p.canPauseItems;
    if (tab.id === 'tables_qr') return p.canManageHalls || activeStaffUser.allowedScreens.includes('captain');
    if (tab.id === 'staff') return p.canManageStaff;
    if (tab.id === 'themes') return p.canEditMenu || p.canConfigureOperations;
    return false;
  });

  const [activeTab, setActiveTab] = useState<DashboardTab>(visibleTabs[0]?.id || 'analytics');

  useEffect(() => {
    if (visibleTabs.length > 0 && !visibleTabs.some((t) => t.id === activeTab)) {
      setActiveTab(visibleTabs[0].id);
    }
  }, [activeTab, visibleTabs]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 flex flex-col lg:flex-row gap-6">
      <aside className="w-full lg:w-[260px] shrink-0 space-y-4 no-print">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{isEn ? 'Restaurant Tenant' : 'المطعم النشط'}</span>
            {activeStaffUser ? (
              <button
                type="button"
                onClick={signOutSupabase}
                className="text-rose-500 font-semibold hover:underline inline-flex items-center gap-1"
              >
                <LogOut className="w-3 h-3" />
                <span>{isEn ? 'Sign Out' : 'خروج'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="text-amber-600 dark:text-amber-400 font-semibold hover:underline inline-flex items-center gap-1"
              >
                <LogIn className="w-3 h-3" />
                <span>{isEn ? 'Account' : 'الحساب'}</span>
              </button>
            )}
          </div>

          {/* Only Super Admin / Multi-branch Owners see tenant selector; employees are locked to their own restaurant */}
          {restaurants.length === 0 ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full px-3 py-2.5 text-xs font-bold rounded-lg bg-amber-500 text-slate-950 hover:opacity-90"
            >
              {isEn ? '+ Register First Restaurant' : '+ سجل أول مطعم الآن'}
            </button>
          ) : !activeStaffUser ? (
            <select
              value={activeRestaurantId}
              onChange={(e) => setActiveRestaurantId(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {isEn ? r.nameEn : r.nameAr}
                </option>
              ))}
            </select>
          ) : (
            <div className="px-3 py-2 text-xs font-bold rounded-lg bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-white">
              {isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr}
            </div>
          )}

          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono">
            {activeStaffUser ? `@${activeStaffUser.username}` : authEmail || 'guest'} · {roleMode}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={toggleLang}
              className="flex-1 py-2 px-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{isEn ? 'العربية' : 'English'}</span>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              className="flex-1 py-2 px-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? (isEn ? 'Light' : 'فاتح') : isEn ? 'Dark' : 'داكن'}</span>
            </button>
          </div>
        </div>

        <nav className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
          {visibleTabs.map((tab) => {
            const Icon = TAB_ICONS[tab.id];
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium rounded-lg transition-colors text-start ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{isEn ? tab.labelEn : tab.labelAr}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs space-y-1">
          <div className="font-semibold text-slate-900 dark:text-white">
            {isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr}
          </div>
          <div className="text-slate-500 dark:text-slate-400 font-mono">
            ?portal={activeRestaurant.slug}
          </div>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        {visibleTabs.length === 0 ? (
          <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center text-sm text-slate-500">
            {isEn
              ? 'Your account is restricted to Kitchen Prep Screens only. Switch to Kitchen KDS from the top navigation.'
              : 'صلاحياتك مخصصة لشاشات المطبخ والتحضير فقط. انتقل إلى "أقسام المطبخ" من الشريط العلوي.'}
          </div>
        ) : (
          <>
            {activeTab === 'analytics' && <AnalyticsOverviewTab />}
            {activeTab === 'whatsapp' && <WhatsAppHubTab />}
            {activeTab === 'printer' && <ThermalPrintQueueTab />}
            {activeTab === 'stations' && <StationsScreensTab />}
            {activeTab === 'menu' && <MenuBuilderTab />}
            {activeTab === 'tables_qr' && <TablesQrTab onOpenTableMenu={onOpenTableMenu} />}
            {activeTab === 'staff' && <StaffRbacTab />}
            {activeTab === 'themes' && <ThemeCustomizerTab />}
          </>
        )}
      </main>
    </div>
  );
}
