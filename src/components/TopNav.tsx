import { Home, Languages, LogOut, Menu, Moon, Settings, Sun, UtensilsCrossed, QrCode, ShieldCheck } from 'lucide-react';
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
  onOpenEstablishmentSettings?: () => void;
  onGoWorkspaceHome?: () => void;
}

export function TopNav({
  currentRoute,
  onNavigate,
  lang,
  onToggleSidebar,
  onOpenEstablishmentSettings,
  onGoWorkspaceHome,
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
    signOutSupabase,
  } = useApp();
  const isEn = lang === 'en';

  const visibleLinks = platformConfig.navItems.filter((item) => {
    if (!item.visible) return false;
    if (isAuthenticated && item.id === 'landing') return false;

    if (activeStaffUser) {
      if (item.id === 'superadmin' || item.id === 'landing') return false;
      if (item.id === 'admin') {
        return activeStaffUser.allowedScreens.some((s) =>
          ['cashier', 'hall_manager', 'staff_management', 'menu_editor', 'shift_reports', 'captain'].includes(s),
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

  // Compact icon-first unified workspace header when authenticated inside dashboard/KDS/superadmin
  if (isAuthenticated && currentRoute !== 'menu') {
    const canManageSettings = !isSuperAdmin && (!activeStaffUser || activeStaffUser.role === 'owner');
    const hasEstablishment = activeRestaurant.id !== 'empty_placeholder';

    return (
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md no-print">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
          {/* Start Edge (Right in Arabic RTL, Left in English LTR): Sidebar Toggle + Soufra Logo Only + Establishment & Gear */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {currentRoute === 'admin' && onToggleSidebar && (
              <button
                type="button"
                onClick={onToggleSidebar}
                title={isEn ? 'Toggle Navigation Sidebar' : 'فتح / إغلاق القائمة الجانبية'}
                aria-label={isEn ? 'Toggle Menu' : 'القائمة'}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 transition-colors"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}

            {/* Soufra QR Logo Only (clean, zero text clutter) */}
            <button
              type="button"
              onClick={handleHomeClick}
              title={isEn ? 'Soufra QR — Home' : 'سفرة QR — الرئيسية'}
              aria-label="Soufra QR"
              className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            >
              <img
                src="/assets/aistudio/soufra_QR_logo_3920b39d.png"
                alt="Soufra QR"
                className="w-9 h-9 rounded-xl object-cover border border-amber-500/30"
              />
            </button>

            {isSuperAdmin ? (
              <button
                type="button"
                onClick={() => onNavigate('superadmin')}
                className="flex items-center gap-2 min-w-0 px-2.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs font-bold text-slate-900 dark:text-white truncate"
              >
                <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="truncate">
                  {isEn ? 'Super Admin' : 'إدارة المنصة'}
                </span>
              </button>
            ) : (
              hasEstablishment && (
                <div className="flex items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onNavigate('admin')}
                    className="flex items-center gap-2 min-w-0 px-2.5 py-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
                  >
                    <img
                      src={activeRestaurant.logoUrl || '/assets/aistudio/soufra_QR_logo_3920b39d.png'}
                      alt={activeRestaurant.nameEn}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0 hidden sm:block"
                    />
                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate max-w-[130px] sm:max-w-[220px]">
                      {isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr}
                    </span>
                  </button>

                  {canManageSettings && onOpenEstablishmentSettings && (
                    <button
                      type="button"
                      onClick={onOpenEstablishmentSettings}
                      title={isEn ? 'Establishment Settings, Branches & Shifts' : 'إعدادات المنشأة والفروع والورديات'}
                      aria-label={isEn ? 'Settings' : 'الإعدادات'}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-amber-500 hover:border-amber-500/40 hover:bg-amber-500/10 shrink-0 transition-colors"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )
            )}
          </div>

          {/* End Edge (Left in Arabic RTL, Right in English LTR): Home Icon, Single Language Toggle, Theme, Sign Out */}
          <div className="flex items-center gap-1.5 shrink-0">
            {currentRoute !== 'kds' && !isSuperAdmin && hasEstablishment && (
              <button
                type="button"
                onClick={() => onNavigate('kds')}
                title={isEn ? 'Kitchen Screens (KDS)' : 'شاشات المطبخ'}
                aria-label={isEn ? 'Kitchen Screens' : 'شاشات المطبخ'}
                className="hidden sm:inline-flex p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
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
                className="hidden sm:inline-flex p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <QrCode className="w-4 h-4" />
              </button>
            )}

            {/* Home Icon (returns directly to owner/admin main overview) */}
            <button
              type="button"
              onClick={handleHomeClick}
              title={isEn ? 'Dashboard Home' : 'الرئيسية'}
              aria-label={isEn ? 'Home' : 'الرئيسية'}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Home className="w-4 h-4" />
            </button>

            {/* Single Language Toggle Button (click toggles AR <-> EN) */}
            <button
              type="button"
              onClick={toggleLang}
              title={isEn ? 'التبديل للعربية' : 'Switch to English'}
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Languages className="w-4 h-4 shrink-0 text-amber-500" />
              <span>{isEn ? 'عربي' : 'EN'}</span>
            </button>

            {/* Dark/Light Mode Icon */}
            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? (isEn ? 'Light Mode' : 'الوضع الفاتح') : isEn ? 'Dark Mode' : 'الوضع الداكن'}
              aria-label={isEn ? 'Toggle Theme' : 'تغيير المظهر'}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Sign Out Icon */}
            <button
              type="button"
              onClick={() => void signOutSupabase()}
              title={isEn ? 'Sign Out' : 'تسجيل الخروج'}
              aria-label={isEn ? 'Sign Out' : 'تسجيل الخروج'}
              className="p-2 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>
    );
  }

  // Public Landing / Menu Preview Header
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md no-print">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={handleHomeClick}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-lg"
        >
          <img
            src="/assets/aistudio/soufra_QR_logo_3920b39d.png"
            alt="Soufra QR"
            className="w-9 h-9 rounded-lg object-cover shrink-0"
          />
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            {isEn ? 'Soufra QR' : 'سفرة QR'}
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium overflow-x-auto">
          {visibleLinks.map((link) => {
            const active = currentRoute === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => onNavigate(link.id)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  active
                    ? 'border-amber-500 text-slate-900 dark:text-white font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isEn ? link.labelEn : link.labelAr}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleLang}
            title={isEn ? 'التبديل للعربية' : 'Switch to English'}
            className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Languages className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{isEn ? 'عربي' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate(currentRoute === 'menu' ? homeRoute : 'menu')}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            {currentRoute === 'menu'
              ? isAuthenticated
                ? isEn
                  ? 'Back to Dashboard'
                  : 'العودة للوحة الإدارة'
                : isEn
                  ? 'Home'
                  : 'الرئيسية'
              : isEn
                ? 'Preview QR Menu'
                : 'معاينة المنيو'}
          </button>
        </div>
      </div>

      <nav className="md:hidden border-t border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center gap-2 overflow-x-auto bg-slate-50 dark:bg-slate-900/80">
        {visibleLinks.map((link) => {
          const active = currentRoute === link.id;
          return (
            <button
              key={link.id}
              type="button"
              onClick={() => onNavigate(link.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                  : 'text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              }`}
            >
              {isEn ? link.labelEn : link.labelAr}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
