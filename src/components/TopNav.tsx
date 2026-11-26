import { useApp } from '../contexts/AppContext';
import { AppLang } from '../types/soufra';

export type MainRoute = 'landing' | 'admin' | 'kds' | 'menu' | 'superadmin';

interface TopNavProps {
  currentRoute: MainRoute;
  onNavigate: (route: MainRoute) => void;
  lang: AppLang;
  restaurantSlug: string;
}

export function TopNav({ currentRoute, onNavigate, lang }: TopNavProps) {
  const { platformConfig, activeStaffUser, isSuperAdmin } = useApp();
  const isEn = lang === 'en';

  const visibleLinks = platformConfig.navItems.filter((item) => {
    if (!item.visible) return false;
    // Strict employee portal isolation: employees only see routes they are authorized for
    if (activeStaffUser) {
      if (item.id === 'superadmin') return false;
      if (item.id === 'landing') return false;
      if (item.id === 'admin') {
        const hasAdminScreens = activeStaffUser.allowedScreens.some((s) =>
          ['cashier', 'hall_manager', 'staff_management', 'menu_editor', 'shift_reports', 'captain'].includes(s),
        );
        return hasAdminScreens;
      }
      if (item.id === 'kds') {
        return activeStaffUser.allowedStations.length > 0 || activeStaffUser.allowedScreens.some((s) => s.startsWith('station:') || s === 'kitchen');
      }
      return true;
    }
    if (item.id === 'superadmin' && !isSuperAdmin) {
      return true; // Allow navigating to superadmin route which prompts Super Admin auth
    }
    return true;
  });

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md no-print">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Title */}
        <button
          type="button"
          onClick={() => onNavigate(activeStaffUser ? (visibleLinks[0]?.id || 'kds') : 'landing')}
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

        {/* Zone 2: Dynamic Super-Admin-Ordered Nav Links */}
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

        {/* Zone 3: 1 primary CTA */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => onNavigate(currentRoute === 'menu' ? (activeStaffUser ? 'kds' : 'admin') : 'menu')}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            {currentRoute === 'menu'
              ? isEn
                ? 'Open Workspace'
                : 'فتح مساحة العمل'
              : isEn
                ? 'Preview QR Menu'
                : 'معاينة المنيو'}
          </button>
        </div>
      </div>

      {/* Mobile / Narrow Viewport Compact Nav Bar (so buttons are never hidden on mobile!) */}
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
