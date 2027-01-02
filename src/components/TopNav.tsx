import { useEffect, useRef, useState } from 'react';
import {
  Home,
  KeyRound,
  Languages,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Moon,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Store,
  Sun,
  UserCheck,
  UtensilsCrossed,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { DEFAULT_LANDING_STUDIO } from '../data/landingSkins';
import { buildBilingualFontCssVars } from '../data/typographyCatalog';
import { resolvePolaritySafeThemeColors } from '../lib/contrastGuard';
import { AppLang } from '../types/soufra';
import type { TygosUnitId } from '../types/tygos';
import { getTygosUnitSpec } from '../data/tygosUnits';
import { PWAInstallButton } from './PWAInstallButton';
import { ChangePasswordModal } from './ChangePasswordModal';

export type MainRoute = 'landing' | 'unit' | 'soufra_showcase' | 'admin' | 'kds' | 'menu' | 'superadmin' | 'reset_password';

interface TopNavProps {
  currentRoute: MainRoute;
  activeUnitId?: TygosUnitId;
  onNavigate: (route: MainRoute) => void;
  onOpenUnit?: (unitId: TygosUnitId) => void;
  lang: AppLang;
  restaurantSlug: string;
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
  onGoWorkspaceHome?: () => void;
  scrollProgress?: number;
  activeSectionLabel?: string;
  onToggleLandingDrawer?: () => void;
  onOpenAuth?: (mode?: 'signin' | 'register_restaurant' | 'staff_portal') => void;
  demoWorkspaceActive?: boolean;
  onExitDemoWorkspace?: () => void;
  onOpenGlobalSearch?: () => void;
  onOpenCostSimulator?: () => void;
}

export function TopNav({
  currentRoute,
  activeUnitId,
  onNavigate,
  onOpenUnit,
  lang,
  onToggleSidebar,
  onGoWorkspaceHome,
  scrollProgress = 0,
  onToggleLandingDrawer,
  onOpenAuth,
  demoWorkspaceActive = false,
  onExitDemoWorkspace,
  onOpenGlobalSearch,
  onOpenCostSimulator,
}: TopNavProps) {
  const {
    toggleLang,
    darkMode,
    toggleDarkMode,
    platformConfig,
    activeRestaurant,
    activeStaffUser,
    authEmail,
    isSuperAdmin,
    isPlatformAdmin,
    isAuthenticated,
    signOutSupabase,
  } = useApp();
  const isEn = lang === 'en';

  const [gearOpen, setGearOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const gearRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!gearOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGearOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (gearRef.current && !gearRef.current.contains(e.target as Node)) {
        setGearOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [gearOpen]);

  const visibleLinks = platformConfig.navItems.filter((item) => {
    if (!item.visible) return false;
    if (isAuthenticated && item.id === 'landing') return false;

    if (activeStaffUser) {
      if (item.id === 'superadmin' || item.id === 'landing') return false;
      if (item.id === 'admin') {
        return activeStaffUser.allowedScreens.some((s) =>
          ['cashier', 'hall_manager', 'staff_management', 'menu_editor', 'shift_reports', 'captain', 'host', 'accountant'].includes(s),
        );
      }
      if (item.id === 'kds') {
        return (
          activeStaffUser.allowedStations.length > 0 ||
          activeStaffUser.allowedScreens.some((s) => s.startsWith('station:') || s === 'kitchen')
        );
      }
      return true;
    }
    if (item.id === 'superadmin') return isSuperAdmin || isPlatformAdmin;
    return true;
  });

  const homeRoute: MainRoute = activeStaffUser
    ? (visibleLinks[0]?.id as MainRoute) || 'kds'
    : isAuthenticated
      ? isSuperAdmin || isPlatformAdmin
        ? 'superadmin'
        : 'admin'
      : 'landing';

  const handleHomeClick = () => {
    if (currentRoute === 'landing' || currentRoute === 'unit' || currentRoute === 'soufra_showcase') {
      onNavigate('landing');
      return;
    }
    if (onGoWorkspaceHome) {
      onGoWorkspaceHome();
    } else {
      onNavigate(homeRoute);
    }
  };

  const brandLogo = platformConfig.platformLogoUrl || '/assets/aistudio/Tygos_program_logo_5b286131.png';

  // Authenticated or Live Demo unified workspace header (Dashboard / KDS / SuperAdmin)
  if ((isAuthenticated || demoWorkspaceActive) && currentRoute !== 'menu') {
    const hasEstablishment = activeRestaurant.id !== 'empty_placeholder';
    const isDemoSession = demoWorkspaceActive && !isAuthenticated;

    return (
      <>
        <header className="fixed top-0 inset-x-0 z-40 border-b border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0]/95 dark:bg-[#081536]/95 backdrop-blur-md no-print overflow-x-clip">
          <div className="max-w-[1440px] w-full mx-auto px-2.5 sm:px-5 h-14 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1 overflow-hidden">
              {(currentRoute === 'admin' || currentRoute === 'superadmin') && onToggleSidebar ? (
                <button
                  type="button"
                  onClick={onToggleSidebar}
                  title={isEn ? 'Toggle Navigation Sidebar' : 'فتح / إغلاق القائمة الجانبية'}
                  aria-label={isEn ? 'Toggle Menu' : 'القائمة'}
                  className="p-2 rounded-xl border border-[#DDD0B8] dark:border-[#254185] bg-[#F5EEE1] dark:bg-[#0F2354] text-[#0B1E4B] dark:text-[#F5EDE0] hover:border-[#F97316] shrink-0 transition-colors"
                >
                  <Menu className="w-5 h-5" />
                </button>
              ) : (currentRoute === 'landing' || currentRoute === 'unit' || currentRoute === 'soufra_showcase') &&
                onToggleLandingDrawer ? (
                <button
                  type="button"
                  onClick={onToggleLandingDrawer}
                  title={isEn ? 'Toggle Navigation Sidebar' : 'فتح / إغلاق القائمة الجانبية'}
                  aria-label={isEn ? 'Toggle Menu' : 'القائمة'}
                  className="p-2 rounded-xl border border-[#DDD0B8] dark:border-[#254185] bg-[#F5EEE1] dark:bg-[#0F2354] text-[#0B1E4B] dark:text-[#F5EDE0] hover:border-[#F97316] shrink-0 transition-colors"
                >
                  <Menu className="w-5 h-5" />
                </button>
              ) : null}

              {(isSuperAdmin || !hasEstablishment) && (
                <button
                  type="button"
                  onClick={handleHomeClick}
                  title={isEn ? 'TYGOS — Home' : 'TYGOS تايجوس — الرئيسية'}
                  aria-label="TYGOS"
                  className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8833A]"
                >
                  <img
                    src={brandLogo}
                    alt="TYGOS"
                    className="w-9 h-9 object-contain bg-transparent"
                  />
                </button>
              )}

              {isSuperAdmin ? (
                <button
                  type="button"
                  onClick={() => onNavigate('superadmin')}
                  className="flex items-center gap-1.5 min-w-0 px-2.5 py-1.5 rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316]/15 dark:border dark:border-[#F97316]/40 dark:text-[#FDBA74] text-xs font-bold truncate"
                >
                  <ShieldCheck className="w-4 h-4 text-[#EA6A10] shrink-0" />
                  <span className="truncate hidden sm:inline">
                    {isEn ? 'Super Admin' : 'إدارة المنصة'}
                  </span>
                </button>
              ) : (
                hasEstablishment && (
                  <button
                    type="button"
                    onClick={handleHomeClick}
                    className="flex items-center gap-2 min-w-0 px-2 py-1 rounded-xl hover:bg-[#F5EEE1] dark:hover:bg-slate-900 transition-colors"
                  >
                    <img
                      src={activeRestaurant.logoUrl || brandLogo}
                      alt={activeRestaurant.nameEn}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-xl object-contain bg-transparent shrink-0"
                    />
                    <span className="text-xs sm:text-sm font-bold text-[#0B1E4B] dark:text-[#F5EDE0] truncate max-w-[140px] sm:max-w-[260px]">
                      {isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr}
                    </span>
                  </button>
                )
              )}

              {isDemoSession && (
                <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-lg bg-[#F97316]/15 border border-[#F97316]/40 text-[#9A3412] dark:text-[#FDBA74] text-[11px] font-extrabold shrink-0">
                  {isEn ? 'Interactive Demo Mode' : 'بيئة تجربة تفاعلية'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <PWAInstallButton isEn={isEn} variant="compact" />
              {onOpenGlobalSearch && (
                <button
                  type="button"
                  onClick={onOpenGlobalSearch}
                  title={isEn ? 'Global Search (Ctrl+K)' : 'البحث الشامل والانتقال السريع (Ctrl+K)'}
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#DDD0B8] dark:border-[#254185] bg-white/80 dark:bg-[#0F2354] text-[#0B1E4B] dark:text-[#EDE3D2] hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C] text-xs font-bold transition-colors"
                >
                  <Search className="w-3.5 h-3.5 text-[#EA6A10]" />
                  <span className="hidden lg:inline">{isEn ? 'Search' : 'بحث'}</span>
                  <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#152E6B] text-slate-500 dark:text-[#B9AC96]">
                    ⌘K
                  </kbd>
                </button>
              )}

              {isSuperAdmin && currentRoute !== 'superadmin' && (
                <button
                  type="button"
                  onClick={() => onNavigate('superadmin')}
                  className="px-2.5 sm:px-3 py-2 rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0 text-[#EA6A10] dark:text-[#081536]" />
                  <span className="hidden sm:inline">
                    {isEn ? 'Back to Super Admin' : 'العودة للوحة السوبر أدمن'}
                  </span>
                  <span className="sm:hidden">{isEn ? 'Admin' : 'الأدمن'}</span>
                </button>
              )}

              {currentRoute !== 'kds' && !isSuperAdmin && hasEstablishment && (
                <button
                  type="button"
                  onClick={() => onNavigate('kds')}
                  title={isEn ? 'Kitchen Screens (KDS)' : 'شاشات المطبخ'}
                  aria-label={isEn ? 'Kitchen Screens' : 'شاشات المطبخ'}
                  className="hidden sm:inline-flex p-2 rounded-xl border border-[#DDD0B8] dark:border-[#254185] text-[#0B1E4B] dark:text-[#D5C9B5] hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C] transition-colors"
                >
                  <UtensilsCrossed className="w-4 h-4" />
                </button>
              )}

              {!isSuperAdmin && hasEstablishment && (
                <button
                  type="button"
                  onClick={() => onNavigate('menu')}
                  title={isEn ? 'Preview QR Menu' : 'معاينة المنيو'}
                  aria-label={isEn ? 'Preview Menu' : 'معاينة المنيو'}
                  className="hidden sm:inline-flex p-2 rounded-xl border border-[#DDD0B8] dark:border-[#254185] text-[#0B1E4B] dark:text-[#D5C9B5] hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C] transition-colors"
                >
                  <QrCode className="w-4 h-4" />
                </button>
              )}

              {isDemoSession && onExitDemoWorkspace ? (
                <button
                  type="button"
                  onClick={onExitDemoWorkspace}
                  className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap hover:opacity-90 transition-opacity"
                >
                  <Home className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Exit Demo' : 'دليل المنظومة'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleHomeClick}
                  title={isEn ? 'Dashboard Home' : 'الرئيسية'}
                  aria-label={isEn ? 'Home' : 'الرئيسية'}
                  className="p-2 rounded-xl border border-[#DDD0B8] dark:border-[#254185] text-[#0B1E4B] dark:text-[#D5C9B5] hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C] transition-colors"
                >
                  <Home className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={toggleLang}
                title={isEn ? 'التبديل للعربية' : 'Switch to English'}
                className="px-2.5 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#254185] text-[#0B1E4B] dark:text-[#EDE3D2] hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Languages className="w-4 h-4 shrink-0 text-[#EA6A10]" />
                <span>{isEn ? 'عربي' : 'EN'}</span>
              </button>

              <button
                type="button"
                onClick={toggleDarkMode}
                title={darkMode ? (isEn ? 'Light Mode' : 'الوضع الفاتح') : isEn ? 'Dark Mode' : 'الوضع الداكن'}
                aria-label={isEn ? 'Toggle Theme' : 'تغيير المظهر'}
                className="hidden sm:inline-flex p-2 rounded-xl border border-[#DDD0B8] dark:border-[#254185] text-[#0B1E4B] dark:text-[#D5C9B5] hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C] transition-colors"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <div ref={gearRef} className="relative">
                <button
                  type="button"
                  onClick={() => setGearOpen((v) => !v)}
                  aria-expanded={gearOpen}
                  aria-haspopup="menu"
                  title={isEn ? 'Account & Settings' : 'حسابي والإعدادات وتسجيل الخروج'}
                  aria-label={isEn ? 'Account & Settings' : 'حسابي والإعدادات'}
                  className={`p-2 rounded-xl border transition-colors ${
                    gearOpen
                      ? 'border-[#0F2354] bg-[#0F2354] text-[#F5EDE0] dark:border-[#F97316] dark:bg-[#F97316] dark:text-[#081536]'
                      : 'border-[#DDD0B8] dark:border-[#254185] bg-[#F5EEE1] dark:bg-[#0F2354] text-[#0B1E4B] dark:text-[#EDE3D2] hover:bg-[#DDD0B8]/70 dark:hover:bg-[#1A377C]'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                </button>

                {gearOpen && (
                  <div
                    role="menu"
                    className="absolute end-0 mt-2 w-64 rounded-2xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-[#FCF8F0] dark:bg-[#0F2354] shadow-2xl p-2.5 space-y-1.5 z-50"
                  >
                    <div className="px-2.5 py-2 rounded-xl bg-[#0F2354] text-[#F5EDE0] space-y-0.5">
                      <div className="text-[11px] font-mono truncate text-[#FDBA74]" dir="ltr">
                        {activeStaffUser
                          ? `@${activeStaffUser.username}`
                          : authEmail || (isDemoSession ? 'demo@tygos' : 'account')}
                      </div>
                      <div className="text-[11px] font-bold text-[#F5EDE0]/90">
                        {activeStaffUser
                          ? activeStaffUser.jobTitleAr
                          : isSuperAdmin
                            ? isEn
                              ? 'Super Admin'
                              : 'سوبر أدمن المنصة'
                            : isDemoSession
                              ? isEn
                                ? 'Interactive Demo Mode'
                                : 'بيئة تجربة تفاعلية'
                              : isEn
                                ? 'Establishment Owner'
                                : 'مالك المنشأة'}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          toggleLang();
                          setGearOpen(false);
                        }}
                        className="px-2.5 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0] flex items-center justify-center gap-1.5 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
                      >
                        <Languages className="w-3.5 h-3.5 text-[#EA6A10]" />
                        <span>{isEn ? 'العربية' : 'English'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          toggleDarkMode();
                          setGearOpen(false);
                        }}
                        className="px-2.5 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0] flex items-center justify-center gap-1.5 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
                      >
                        {darkMode ? (
                          <Sun className="w-3.5 h-3.5 text-[#EA6A10]" />
                        ) : (
                          <Moon className="w-3.5 h-3.5 text-[#0F2354]" />
                        )}
                        <span>{darkMode ? (isEn ? 'Light' : 'فاتح') : isEn ? 'Dark' : 'داكن'}</span>
                      </button>
                    </div>

                    {isSuperAdmin && currentRoute !== 'superadmin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setGearOpen(false);
                          onNavigate('superadmin');
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0] flex items-center gap-2 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#EA6A10] shrink-0" />
                        <span>{isEn ? 'Super Admin Console' : 'لوحة السوبر أدمن'}</span>
                      </button>
                    )}

                    {hasEstablishment && currentRoute !== 'admin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setGearOpen(false);
                          onNavigate('admin');
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0] flex items-center gap-2 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
                      >
                        <LayoutDashboard className="w-4 h-4 text-[#0F2354] dark:text-[#EA6A10] shrink-0" />
                        <span>{isEn ? 'Venue Dashboard' : 'لوحة تحكم المنشأة'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setGearOpen(false);
                        onNavigate('landing');
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0] flex items-center gap-2 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
                    >
                      <Home className="w-4 h-4 text-[#EA6A10] shrink-0" />
                      <span>{isEn ? 'TYGOS Public Hub' : 'العودة لمنصة TYGOS'}</span>
                    </button>

                    {onOpenGlobalSearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setGearOpen(false);
                          onOpenGlobalSearch();
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0] flex items-center justify-between gap-2 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Search className="w-4 h-4 text-[#EA6A10] shrink-0" />
                          <span>{isEn ? 'Global Search' : 'البحث الشامل'}</span>
                        </span>
                        <kbd className="text-[10px] font-mono text-slate-400">⌘K</kbd>
                      </button>
                    )}

                    {onOpenCostSimulator && (
                      <button
                        type="button"
                        onClick={() => {
                          setGearOpen(false);
                          onOpenCostSimulator();
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0] flex items-center gap-2 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
                      >
                        <Sliders className="w-4 h-4 text-[#0F2354] dark:text-[#EA6A10] shrink-0" />
                        <span>{isEn ? 'Price & Margin Simulator' : 'محاكي الأسعار والأرباح'}</span>
                      </button>
                    )}

                    <div className="pt-1 border-t border-[#DDD0B8] dark:border-[#254185] space-y-1.5">
                      {isAuthenticated ? (
                        <>
                          <div className="px-2 pt-1 text-[11px] font-extrabold text-[#465475] dark:text-[#C9BDA8]">
                            {isEn ? 'Security' : 'الأمان'}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setGearOpen(false);
                              setChangePasswordOpen(true);
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0] flex items-center gap-2 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
                          >
                            <KeyRound className="w-4 h-4 text-[#EA6A10] shrink-0" />
                            <span>تغيير كلمة السر</span>
                          </button>
                          <button
                          type="button"
                          onClick={() => {
                            setGearOpen(false);
                            void signOutSupabase();
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-rose-600 text-white hover:bg-rose-700 text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
                        >
                          <LogOut className="w-4 h-4 shrink-0" />
                          <span>{isEn ? 'Sign Out' : 'تسجيل الخروج'}</span>
                        </button>
                        </>
                      ) : isDemoSession && onExitDemoWorkspace ? (
                        <button
                          type="button"
                          onClick={() => {
                            setGearOpen(false);
                            onExitDemoWorkspace();
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] text-xs font-extrabold flex items-center justify-center gap-2"
                        >
                          <Home className="w-4 h-4 shrink-0" />
                          <span>{isEn ? 'Exit Demo' : 'الخروج من التجربة'}</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>
        <div className="h-14 no-print" aria-hidden="true" />
      </>
    );
  }

  const jumpSectionLinks = [
    { id: 'hero', ar: 'الرئيسية', en: 'Overview' },
    { id: 'landing-themes', ar: 'الثيمات', en: 'Themes' },
    { id: 'landing-ops', ar: 'التشغيل', en: 'Operations' },
    { id: 'landing-pricing', ar: 'الباقات', en: 'Pricing' },
    { id: 'landing-contact', ar: 'التواصل', en: 'Contact' },
  ];

  const tygosNavLinks: Array<{ key: string; ar: string; en: string; action: () => void }> = [
    ...(currentRoute === 'unit'
      ? [
          {
            key: 'hub_home',
            ar: 'العودة لكل الباقات · TYGOS',
            en: 'Back to TYGOS Home',
            action: () => onNavigate('landing'),
          },
        ]
      : [
          {
            key: 'story',
            ar: 'فكرة المنظومة',
            en: 'How It Works',
            action: () => {
              document.getElementById('tygos-story')?.scrollIntoView({ behavior: 'smooth' });
            },
          },
          {
            key: 'units',
            ar: 'الباقات المجانية (8)',
            en: '8 Free Packages',
            action: () => {
              document.getElementById('tygos-units')?.scrollIntoView({ behavior: 'smooth' });
            },
          },
          {
            key: 'preview',
            ar: 'معاينة حية',
            en: 'Live Preview',
            action: () => {
              document.getElementById('tygos-live-preview')?.scrollIntoView({ behavior: 'smooth' });
            },
          },
        ]),
    {
      key: 'soufra',
      ar: 'سفرة كيو آر',
      en: 'Soufra QR',
      action: () => (onOpenUnit ? onOpenUnit('soufra') : onNavigate('soufra_showcase')),
    },
    {
      key: 'salaty',
      ar: 'صالتي POS',
      en: 'Salaty POS',
      action: () => (onOpenUnit ? onOpenUnit('salaty') : onNavigate('landing')),
    },
  ];

  const handleLandingJump = (sectionId: string) => {
    if (currentRoute !== 'soufra_showcase') {
      onNavigate('soufra_showcase');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const landingStudio = platformConfig.landingStudio || DEFAULT_LANDING_STUDIO;
  const isSoufraShowcase = currentRoute === 'soufra_showcase';
  const isTygosPublic = currentRoute === 'landing' || currentRoute === 'unit';
  const isPublicLandingRoute = isSoufraShowcase || isTygosPublic;
  const navStyleVariant = isPublicLandingRoute ? landingStudio.topNavStyle : 'classic-bar';
  const landingCustomNavColors =
    isPublicLandingRoute && landingStudio.useCustomColors
      ? resolvePolaritySafeThemeColors(darkMode, landingStudio.lightColors, landingStudio.darkColors)
      : null;
  const landingFontVars = isPublicLandingRoute
    ? buildBilingualFontCssVars(landingStudio.typography, lang)
    : undefined;
  const activeUnitSpec = activeUnitId ? getTygosUnitSpec(activeUnitId) : null;

  const headerLayoutClass =
    navStyleVariant === 'floating-glass'
      ? 'fixed top-2.5 inset-x-2 sm:inset-x-6 z-40 rounded-2xl border border-[#DDD0B8]/85 dark:border-[#254185]/85 bg-[#FCF8F0]/90 dark:bg-[#081536]/90 backdrop-blur-xl shadow-lg overflow-x-clip no-print transition-all'
      : navStyleVariant === 'bordered-editorial'
        ? 'fixed top-0 inset-x-0 z-40 border-b-2 border-[#0B1E4B] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#081536] overflow-x-clip no-print transition-all'
        : navStyleVariant === 'minimal-split'
          ? 'fixed top-0 inset-x-0 z-40 border-b border-[#DDD0B8]/70 dark:border-[#254185]/70 bg-[#FCF8F0]/92 dark:bg-[#081536]/92 backdrop-blur-md overflow-x-clip no-print transition-all'
          : 'fixed top-0 inset-x-0 z-40 border-b border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0]/95 dark:bg-[#081536]/95 backdrop-blur-md overflow-x-clip no-print transition-all';

  // Fixed, airy 3-zone public header with Settings Gear Popover + 1 Primary CTA
  return (
    <>
      <header
        className={headerLayoutClass}
        style={{
          ...(landingFontVars || {}),
          ...(landingCustomNavColors
            ? {
                backgroundColor:
                  navStyleVariant === 'floating-glass'
                    ? `${landingCustomNavColors.cardHex}E6`
                    : landingCustomNavColors.cardHex,
                borderColor: landingCustomNavColors.borderHex,
                color: landingCustomNavColors.headingHex,
              }
            : {}),
        }}
      >
        <div
          className={`max-w-[1440px] w-full mx-auto px-2.5 sm:px-5 h-16 flex items-center justify-between gap-2 sm:gap-4 ${
            navStyleVariant === 'centered-brand' ? 'lg:px-8' : ''
          }`}
        >
          {/* Zone 1: Brand & Sidebar Trigger */}
          <div
            className={`flex items-center gap-2 min-w-0 shrink ${
              navStyleVariant === 'centered-brand' ? 'lg:order-2' : ''
            }`}
          >
            {(isTygosPublic || isSoufraShowcase) && onToggleLandingDrawer && (
              <button
                type="button"
                onClick={onToggleLandingDrawer}
                title={isEn ? 'Navigation Sidebar' : 'القائمة الجانبية وفهرس الوحدات'}
                aria-label={isEn ? 'Open Navigation Sidebar' : 'فتح القائمة الجانبية'}
                className="p-2 rounded-xl border border-[#DDD0B8] dark:border-[#254185] bg-[#F5EEE1] dark:bg-[#0F2354] text-[#0B1E4B] dark:text-[#F5EDE0] hover:border-[#F97316] transition-colors shrink-0"
              >
                <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            )}

            <button
              type="button"
              onClick={handleHomeClick}
              className="flex items-center gap-2 min-w-0 shrink text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8833A] rounded-xl"
            >
              <img
                src={
                  isSoufraShowcase || (currentRoute === 'unit' && activeUnitSpec?.id === 'soufra')
                    ? '/assets/aistudio/soufra_QR_logo_218efa08.png'
                    : isTygosPublic
                      ? '/assets/aistudio/Tygos_icon_9e90f87f.png'
                      : brandLogo
                }
                alt={
                  isSoufraShowcase || (currentRoute === 'unit' && activeUnitSpec?.id === 'soufra')
                    ? 'Soufra QR'
                    : 'TYGOS'
                }
                referrerPolicy="no-referrer"
                className="w-8 h-8 object-contain bg-transparent shrink-0"
              />
              {currentRoute !== 'landing' && (
                <span
                  className="text-sm sm:text-base font-extrabold tracking-tight text-[#0B1E4B] dark:text-[#F5EDE0] whitespace-nowrap truncate max-w-[130px] sm:max-w-[190px]"
                  style={{
                    fontFamily: isPublicLandingRoute ? 'var(--soufra-heading-font)' : undefined,
                    color: landingCustomNavColors ? landingCustomNavColors.headingHex : undefined,
                  }}
                >
                  {currentRoute === 'unit' && activeUnitSpec
                    ? activeUnitSpec.id === 'soufra'
                      ? isEn
                        ? 'Soufra QR'
                        : 'سفرة QR'
                      : isEn
                        ? activeUnitSpec.nameEn.split('|')[0].trim()
                        : activeUnitSpec.nameAr.split('|')[0].trim()
                    : isEn
                      ? 'Soufra QR'
                      : 'سفرة QR'}
                </span>
              )}
            </button>
          </div>

          {/* Zone 2: Concise Single-Line Section/Route Navigation */}
          <nav
            className={`hidden lg:flex items-center gap-4 xl:gap-6 text-[13px] font-semibold min-w-0 shrink ${
              navStyleVariant === 'centered-brand' ? 'lg:order-1' : ''
            }`}
          >
            {isTygosPublic
              ? tygosNavLinks.map((lnk) => (
                  <button
                    key={lnk.key}
                    type="button"
                    onClick={lnk.action}
                    className="whitespace-nowrap shrink-0 py-1 text-slate-600 dark:text-[#D5C9B5] hover:text-[#0B1E4B] dark:hover:text-white hover:underline underline-offset-8 decoration-2 decoration-[#F97316] transition-colors"
                  >
                    {isEn ? lnk.en : lnk.ar}
                  </button>
                ))
              : isSoufraShowcase
                ? jumpSectionLinks.map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => handleLandingJump(sec.id)}
                      className="whitespace-nowrap shrink-0 py-1 text-slate-600 dark:text-[#D5C9B5] hover:text-[#0F2354] dark:hover:text-white hover:underline underline-offset-8 decoration-2 decoration-[#E8833A] transition-colors"
                    >
                      {isEn ? sec.en : sec.ar}
                    </button>
                  ))
                : visibleLinks.map((link) => {
                    const active = currentRoute === link.id;
                    return (
                      <button
                        key={link.id}
                        type="button"
                        onClick={() => onNavigate(link.id as MainRoute)}
                        className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                          active
                            ? 'border-[#F97316] text-[#0F2354] dark:text-[#F5EDE0] font-extrabold'
                            : 'border-transparent text-slate-600 dark:text-[#B9AC96] hover:text-[#0F2354] dark:hover:text-white'
                        }`}
                      >
                        {isEn ? link.labelEn : link.labelAr}
                      </button>
                    );
                  })}
          </nav>

          {/* Zone 3: Quick Search + Settings Gear Popover + 1 Primary CTA */}
          <div
            className={`flex items-center gap-1.5 sm:gap-2 shrink-0 ${
              navStyleVariant === 'centered-brand' ? 'lg:order-3' : ''
            }`}
          >
            <PWAInstallButton isEn={isEn} variant="compact" />
            {onOpenGlobalSearch && (
              <button
                type="button"
                onClick={onOpenGlobalSearch}
                title={isEn ? 'Global Search (Ctrl+K)' : 'البحث الشامل والانتقال السريع (Ctrl+K)'}
                aria-label={isEn ? 'Global Search' : 'البحث الشامل'}
                className="p-2.5 rounded-xl border border-[#DDD0B8] dark:border-[#254185] bg-white/80 dark:bg-[#0F2354] text-[#0F2354] dark:text-[#EDE3D2] hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C] transition-colors"
              >
                <Search className="w-4 h-4" />
              </button>
            )}
            <div ref={gearRef} className="relative">
              <button
                type="button"
                onClick={() => setGearOpen((v) => !v)}
                aria-expanded={gearOpen}
                aria-haspopup="menu"
                title={isEn ? 'Settings & Portals' : 'الإعدادات وبوابات الدخول'}
                aria-label={isEn ? 'Settings & Portals' : 'الإعدادات وبوابات الدخول'}
                className={`p-2.5 rounded-xl border transition-colors ${
                  gearOpen
                    ? 'border-[#0B1E4B] bg-[#0B1E4B] text-[#F5EDE0] dark:border-[#F97316] dark:bg-[#F97316] dark:text-[#081536]'
                    : 'border-[#DDD0B8] dark:border-[#254185] bg-[#F5EEE1] dark:bg-[#0F2354] text-[#0B1E4B] dark:text-[#F5EDE0] hover:border-[#F97316]'
                }`}
              >
                <Settings className="w-4 h-4" />
              </button>

              {gearOpen && (
                <div
                  role="menu"
                  className="absolute end-0 mt-2 w-64 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] shadow-2xl p-2.5 space-y-1.5 z-50"
                >
                  <div className="px-2.5 py-1 text-[11px] font-extrabold text-[#465475] dark:text-[#C9BDA8] border-b border-[#DDD0B8] dark:border-[#254185]">
                    {isEn ? 'Preferences & Access' : 'التفضيلات وبوابات الدخول'}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        toggleLang();
                        setGearOpen(false);
                      }}
                      className="px-2.5 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0] flex items-center justify-center gap-1.5 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
                    >
                      <Languages className="w-3.5 h-3.5 text-[#EA6A10]" />
                      <span>{isEn ? 'العربية' : 'English'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        toggleDarkMode();
                        setGearOpen(false);
                      }}
                      className="px-2.5 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0] flex items-center justify-center gap-1.5 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
                    >
                      {darkMode ? (
                        <Sun className="w-3.5 h-3.5 text-[#EA6A10]" />
                      ) : (
                        <Moon className="w-3.5 h-3.5 text-[#0F2354]" />
                      )}
                      <span>{darkMode ? (isEn ? 'Light' : 'فاتح') : isEn ? 'Dark' : 'داكن'}</span>
                    </button>
                  </div>

                  {!isAuthenticated && onOpenAuth && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setGearOpen(false);
                          onOpenAuth('signin');
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] text-xs font-bold flex items-center gap-2 hover:opacity-90"
                      >
                        <LogIn className="w-4 h-4 shrink-0" />
                        <span>{isEn ? 'Owner Sign In' : 'دخول أصحاب المطاعم'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setGearOpen(false);
                          onOpenAuth('register_restaurant');
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0] flex items-center gap-2 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
                      >
                        <Store className="w-4 h-4 text-[#EA6A10] shrink-0" />
                        <span>{isEn ? 'Register Establishment' : 'تسجيل منشأة جديدة'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setGearOpen(false);
                          onOpenAuth('staff_portal');
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0] flex items-center gap-2 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
                      >
                        <UserCheck className="w-4 h-4 text-[#2F8F5B] shrink-0" />
                        <span>{isEn ? 'Staff Portal Login' : 'بوابة دخول الموظفين'}</span>
                      </button>
                    </>
                  )}

                  {onOpenGlobalSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setGearOpen(false);
                        onOpenGlobalSearch();
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0] flex items-center justify-between gap-2 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Search className="w-4 h-4 text-[#EA6A10] shrink-0" />
                        <span>{isEn ? 'Global Search' : 'البحث الشامل'}</span>
                      </span>
                      <kbd className="text-[10px] font-mono text-slate-400">⌘K</kbd>
                    </button>
                  )}

                  {onOpenCostSimulator && (
                    <button
                      type="button"
                      onClick={() => {
                        setGearOpen(false);
                        onOpenCostSimulator();
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0] flex items-center gap-2 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
                    >
                      <Sliders className="w-4 h-4 text-[#0F2354] dark:text-[#EA6A10] shrink-0" />
                      <span>{isEn ? 'Price & Margin Simulator' : 'محاكي الأسعار والأرباح'}</span>
                    </button>
                  )}

                  {isAuthenticated && (
                    <div className="pt-1 border-t border-[#DDD0B8] dark:border-[#254185] space-y-1.5">
                      <div className="px-2 pt-0.5 text-[11px] font-extrabold text-[#465475] dark:text-[#C9BDA8]">
                        {isEn ? 'Security' : 'الأمان'}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setGearOpen(false);
                          setChangePasswordOpen(true);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-xs font-bold text-[#0B1E4B] dark:text-[#F5EDE0] flex items-center gap-2 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
                      >
                        <KeyRound className="w-4 h-4 text-[#EA6A10] shrink-0" />
                        <span>تغيير كلمة السر</span>
                      </button>
                    </div>
                  )}

                  <PWAInstallButton isEn={isEn} variant="menu-item" />
                </div>
              )}
            </div>

            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => onNavigate(isSuperAdmin ? 'superadmin' : 'admin')}
                title={isEn ? 'Dashboard' : 'لوحة التحكم'}
                aria-label={isEn ? 'Dashboard' : 'لوحة التحكم'}
                className="p-2.5 rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] hover:opacity-90 transition-opacity inline-flex items-center justify-center shrink-0"
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" />
              </button>
            ) : isTygosPublic && onOpenAuth ? (
              <button
                type="button"
                onClick={() => onOpenAuth('signin')}
                title={isEn ? 'Sign In' : 'دخول المنصة'}
                aria-label={isEn ? 'Sign In' : 'دخول المنصة'}
                className="p-2.5 rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] hover:opacity-90 transition-opacity inline-flex items-center justify-center shrink-0"
              >
                <LogIn className="w-4 h-4 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate(currentRoute === 'menu' ? homeRoute : 'menu')}
                className="px-2.5 sm:px-3.5 py-2 text-xs font-extrabold rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                {currentRoute === 'menu'
                  ? isEn
                    ? 'Home'
                    : 'الرئيسية'
                  : isEn
                    ? 'Live Demo'
                    : 'جرّب المنيو'}
              </button>
            )}
          </div>
        </div>

        {/* Scroll Progress Indicator Bar */}
        {isSoufraShowcase && (
          <div
            className="h-1 w-full bg-[#DDD0B8]/70 dark:bg-[#152E6B] overflow-hidden"
            style={landingCustomNavColors ? { backgroundColor: `${landingCustomNavColors.borderHex}90` } : undefined}
          >
            <div
              className="h-full bg-gradient-to-r from-[#14285A] via-[#E8833A] to-[#2F8F5B] transition-[width] duration-150 ease-out"
              style={{
                width: `${Math.max(0, Math.min(100, scrollProgress))}%`,
                ...(landingCustomNavColors
                  ? { backgroundImage: 'none', backgroundColor: landingCustomNavColors.accentHex }
                  : {}),
              }}
            />
          </div>
        )}
      </header>
      <div
        className={
          isPublicLandingRoute
            ? navStyleVariant === 'floating-glass'
              ? 'h-[82px] no-print'
              : 'h-[68px] no-print'
            : 'h-16 no-print'
        }
        aria-hidden="true"
      />
      <ChangePasswordModal
        open={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
      />
    </>
  );
}
