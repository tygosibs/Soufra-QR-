import { Home, Languages, LogIn, Menu, Moon, Sun, UtensilsCrossed, QrCode, ShieldCheck, LayoutDashboard } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppLang } from '../types/soufra';

export type MainRoute = 'landing' | 'admin' | 'kds' | 'menu' | 'superadmin';

interface TopNavProps {
  currentRoute: MainRoute;
  onNavigate: (route: MainRoute) => void;
  lang: AppLang;
  restaurantSlug: string;
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
  onGoWorkspaceHome?: () => void;
  scrollProgress?: number;
  activeSectionLabel?: string;
  onToggleLandingDrawer?: () => void;
  onOpenAuth?: (mode?: 'signin' | 'register_restaurant' | 'staff_portal') => void;
}

export function TopNav({
  currentRoute,
  onNavigate,
  lang,
  onToggleSidebar,
  onGoWorkspaceHome,
  scrollProgress = 0,
  activeSectionLabel,
  onToggleLandingDrawer,
  onOpenAuth,
}: TopNavProps) {
  const {
    toggleLang,
    darkMode,
    toggleDarkMode,
    platformConfig,
    activeRestaurant,
    activeStaffUser,
    isSuperAdmin,
    isAuthenticated,
  } = useApp();
  const isEn = lang === 'en';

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
    if (item.id === 'superadmin') return isSuperAdmin;
    return true;
  });

  const homeRoute: MainRoute = activeStaffUser
    ? visibleLinks[0]?.id || 'kds'
    : isAuthenticated
      ? isSuperAdmin
        ? 'superadmin'
        : 'admin'
      : 'landing';

  const handleHomeClick = () => {
    if (onGoWorkspaceHome) {
      onGoWorkspaceHome();
    } else {
      onNavigate(homeRoute);
    }
  };

  const brandLogo = platformConfig.platformLogoUrl || '/assets/aistudio/soufra_QR_logo_218efa08.png';

  // Authenticated unified workspace header (Dashboard / KDS / SuperAdmin)
  if (isAuthenticated && currentRoute !== 'menu') {
    const hasEstablishment = activeRestaurant.id !== 'empty_placeholder';

    return (
      <header className="sticky top-0 z-40 border-b border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/95 dark:bg-[#090D16]/95 backdrop-blur-md no-print">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 overflow-hidden">
            {(currentRoute === 'admin' || currentRoute === 'superadmin') && onToggleSidebar && (
              <button
                type="button"
                onClick={onToggleSidebar}
                title={isEn ? 'Toggle Navigation Sidebar' : 'فتح / إغلاق القائمة الجانبية'}
                aria-label={isEn ? 'Toggle Menu' : 'القائمة'}
                className="p-2 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#F3EBDD] dark:bg-slate-900 text-[#0E1B3D] dark:text-slate-200 hover:bg-[#E6D9C3]/60 dark:hover:bg-slate-800 shrink-0 transition-colors"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}

            {(isSuperAdmin || !hasEstablishment) && (
              <button
                type="button"
                onClick={handleHomeClick}
                title={isEn ? 'Soufra QR — Home' : 'سفرة QR — الرئيسية'}
                aria-label="Soufra QR"
                className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8833A]"
              >
                <img
                  src={brandLogo}
                  alt="Soufra QR"
                  className="w-9 h-9 rounded-xl object-cover border border-[#E8833A]/40"
                />
              </button>
            )}

            {isSuperAdmin ? (
              <button
                type="button"
                onClick={() => onNavigate('superadmin')}
                className="flex items-center gap-1.5 min-w-0 px-2.5 py-1.5 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A]/15 dark:border dark:border-[#E8833A]/40 dark:text-[#FDBA74] text-xs font-bold truncate"
              >
                <ShieldCheck className="w-4 h-4 text-[#E8833A] shrink-0" />
                <span className="truncate hidden xs:inline sm:inline">
                  {isEn ? 'Super Admin' : 'إدارة المنصة'}
                </span>
              </button>
            ) : (
              hasEstablishment && (
                <button
                  type="button"
                  onClick={handleHomeClick}
                  className="flex items-center gap-2 min-w-0 px-2 py-1 rounded-xl hover:bg-[#F3EBDD] dark:hover:bg-slate-900 transition-colors"
                >
                  <img
                    src={activeRestaurant.logoUrl || brandLogo}
                    alt={activeRestaurant.nameEn}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-xl object-cover border border-[#E6D9C3] dark:border-slate-700 shrink-0"
                  />
                  <span className="text-xs sm:text-sm font-bold text-[#0E1B3D] dark:text-white truncate max-w-[140px] sm:max-w-[260px]">
                    {isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr}
                  </span>
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isSuperAdmin && currentRoute !== 'superadmin' && (
              <button
                type="button"
                onClick={() => onNavigate('superadmin')}
                className="px-2.5 sm:px-3 py-2 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
              >
                <ShieldCheck className="w-4 h-4 shrink-0 text-[#E8833A] dark:text-slate-950" />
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
                className="hidden sm:inline-flex p-2 rounded-xl border border-[#E6D9C3] dark:border-slate-800 text-[#0E1B3D] dark:text-slate-300 hover:bg-[#F3EBDD] dark:hover:bg-slate-800 transition-colors"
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
                className="hidden sm:inline-flex p-2 rounded-xl border border-[#E6D9C3] dark:border-slate-800 text-[#0E1B3D] dark:text-slate-300 hover:bg-[#F3EBDD] dark:hover:bg-slate-800 transition-colors"
              >
                <QrCode className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleHomeClick}
              title={isEn ? 'Dashboard Home' : 'الرئيسية'}
              aria-label={isEn ? 'Home' : 'الرئيسية'}
              className="p-2 rounded-xl border border-[#E6D9C3] dark:border-slate-800 text-[#0E1B3D] dark:text-slate-300 hover:bg-[#F3EBDD] dark:hover:bg-slate-800 transition-colors"
            >
              <Home className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleLang}
              title={isEn ? 'التبديل للعربية' : 'Switch to English'}
              className="px-2.5 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-800 text-[#0E1B3D] dark:text-slate-200 hover:bg-[#F3EBDD] dark:hover:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Languages className="w-4 h-4 shrink-0 text-[#E8833A]" />
              <span>{isEn ? 'عربي' : 'EN'}</span>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? (isEn ? 'Light Mode' : 'الوضع الفاتح') : isEn ? 'Dark Mode' : 'الوضع الداكن'}
              aria-label={isEn ? 'Toggle Theme' : 'تغيير المظهر'}
              className="p-2 rounded-xl border border-[#E6D9C3] dark:border-slate-800 text-[#0E1B3D] dark:text-slate-300 hover:bg-[#F3EBDD] dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>
    );
  }

  // Public Landing / Menu Preview Header with Sand & Sapphire + Scroll Progress + Scroll-Spy indicator
  return (
    <header className="sticky top-0 z-40 border-b border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/95 dark:bg-[#090D16]/95 backdrop-blur-md no-print">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {currentRoute === 'landing' && onToggleLandingDrawer && (
            <button
              type="button"
              onClick={onToggleLandingDrawer}
              title={isEn ? 'Open Navigation Drawer' : 'فتح قائمة الأقسام'}
              aria-label={isEn ? 'Open Menu Drawer' : 'فتح قائمة الأقسام'}
              className="p-2 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#F3EBDD] dark:bg-slate-900 text-[#14285A] dark:text-slate-100 hover:bg-[#E6D9C3]/70 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleHomeClick}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8833A] rounded-xl"
          >
            <img
              src={brandLogo}
              alt="Soufra QR"
              className="w-9 h-9 rounded-xl object-cover border border-[#E6D9C3] dark:border-slate-700 shrink-0"
            />
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-[#0E1B3D] dark:text-white">
              {isEn ? 'Soufra QR' : 'سفرة QR'}
            </span>
          </button>

          {/* Live Scroll-Spy Section Indicator on Landing */}
          {currentRoute === 'landing' && activeSectionLabel && (
            <div className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F3EBDD] dark:bg-slate-900 border border-[#E6D9C3] dark:border-slate-800 text-[11px] font-bold text-[#14285A] dark:text-slate-200 max-w-[200px] truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E8833A] shrink-0" />
              <span className="truncate">{activeSectionLabel}</span>
            </div>
          )}
        </div>

        <nav className="hidden md:flex items-center gap-5 text-sm font-semibold overflow-x-auto">
          {visibleLinks.map((link) => {
            const active = currentRoute === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => onNavigate(link.id)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  active
                    ? 'border-[#E8833A] text-[#14285A] dark:text-white font-extrabold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-[#14285A] dark:hover:text-white'
                }`}
              >
                {isEn ? link.labelEn : link.labelAr}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleLang}
            title={isEn ? 'التبديل للعربية' : 'Switch to English'}
            className="px-2 sm:px-2.5 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-white/70 dark:bg-slate-900 text-[#0E1B3D] dark:text-slate-200 hover:bg-[#F3EBDD] dark:hover:bg-slate-800 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Languages className="w-3.5 h-3.5 text-[#E8833A] shrink-0" />
            <span>{isEn ? 'عربي' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={toggleDarkMode}
            title={darkMode ? (isEn ? 'Light Mode' : 'الوضع الفاتح') : isEn ? 'Dark Mode' : 'الوضع الداكن'}
            aria-label={isEn ? 'Toggle Dark Mode' : 'تغيير المظهر'}
            className="p-2 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-white/70 dark:bg-slate-900 text-[#0E1B3D] dark:text-slate-200 hover:bg-[#F3EBDD] dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {currentRoute === 'landing' && onOpenAuth && !isAuthenticated && (
            <button
              type="button"
              onClick={() => onOpenAuth('signin')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border border-[#14285A]/25 dark:border-slate-700 text-[#14285A] dark:text-slate-100 hover:bg-[#F3EBDD] dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5 text-[#E8833A]" />
              <span>{isEn ? 'Sign In' : 'دخول'}</span>
            </button>
          )}

          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => onNavigate(isSuperAdmin ? 'superadmin' : 'admin')}
              className="px-3 sm:px-3.5 py-2 text-xs font-bold rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Dashboard' : 'لوحة التحكم'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate(currentRoute === 'menu' ? homeRoute : 'menu')}
              className="px-3 sm:px-3.5 py-2 text-xs font-bold rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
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
      {currentRoute === 'landing' && (
        <div className="h-1 w-full bg-[#E6D9C3]/70 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#14285A] via-[#E8833A] to-[#2F8F5B] transition-[width] duration-150 ease-out"
            style={{ width: `${Math.max(0, Math.min(100, scrollProgress))}%` }}
          />
        </div>
      )}
    </header>
  );
}
