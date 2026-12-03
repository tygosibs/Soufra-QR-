import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Home,
  Languages,
  LayoutDashboard,
  LogIn,
  Menu,
  Moon,
  QrCode,
  Settings,
  ShieldCheck,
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

export type MainRoute = 'landing' | 'admin' | 'kds' | 'menu' | 'superadmin';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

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

  const [gearOpen, setGearOpen] = useState(false);
  const [installPromptEvent, setInstallPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installFeedback, setInstallFeedback] = useState('');
  const gearRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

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

  const handleInstallPwa = async () => {
    if (installPromptEvent) {
      await installPromptEvent.prompt();
      const choice = await installPromptEvent.userChoice;
      setInstallFeedback(
        choice.outcome === 'accepted'
          ? isEn
            ? 'App installed!'
            : 'تم تثبيت التطبيق!'
          : '',
      );
      setInstallPromptEvent(null);
      return;
    }
    setInstallFeedback(
      isEn
        ? 'Use browser Share / Add to Home Screen.'
        : 'من قائمة المتصفح اختر "إضافة للشاشة الرئيسية".',
    );
    window.setTimeout(() => setInstallFeedback(''), 3500);
  };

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
      <>
        <header className="fixed top-0 inset-x-0 z-40 border-b border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/95 dark:bg-[#090D16]/95 backdrop-blur-md no-print">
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
                    className="w-9 h-9 object-contain bg-transparent"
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
                      className="w-8 h-8 rounded-xl object-contain bg-transparent shrink-0"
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

  const handleLandingJump = (sectionId: string) => {
    if (currentRoute !== 'landing') {
      onNavigate('landing');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const landingStudio = platformConfig.landingStudio || DEFAULT_LANDING_STUDIO;
  const isLandingRoute = currentRoute === 'landing';
  const navStyleVariant = isLandingRoute ? landingStudio.topNavStyle : 'classic-bar';
  const landingCustomNavColors =
    isLandingRoute && landingStudio.useCustomColors
      ? resolvePolaritySafeThemeColors(darkMode, landingStudio.lightColors, landingStudio.darkColors)
      : null;
  const landingFontVars = isLandingRoute
    ? buildBilingualFontCssVars(landingStudio.typography, lang)
    : undefined;

  const headerLayoutClass =
    navStyleVariant === 'floating-glass'
      ? 'fixed top-2.5 inset-x-3 sm:inset-x-6 z-40 rounded-2xl border border-[#E6D9C3]/80 dark:border-slate-700/80 bg-[#FBF7EF]/85 dark:bg-[#090D16]/85 backdrop-blur-xl shadow-lg overflow-hidden no-print transition-all'
      : navStyleVariant === 'bordered-editorial'
        ? 'fixed top-0 inset-x-0 z-40 border-b-2 border-[#0E1B3D] dark:border-slate-700 bg-[#FBF7EF] dark:bg-[#090D16] no-print transition-all'
        : navStyleVariant === 'minimal-split'
          ? 'fixed top-0 inset-x-0 z-40 border-b border-[#E6D9C3]/60 dark:border-slate-800/70 bg-[#FBF7EF]/90 dark:bg-[#090D16]/90 backdrop-blur-md no-print transition-all'
          : 'fixed top-0 inset-x-0 z-40 border-b border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/95 dark:bg-[#090D16]/95 backdrop-blur-md no-print transition-all';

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
          className={`max-w-[1440px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8 ${
            navStyleVariant === 'centered-brand' ? 'lg:px-10' : ''
          }`}
        >
          {/* Zone 1: Brand & Sidebar Trigger */}
          <div
            className={`flex items-center gap-2.5 shrink-0 ${
              navStyleVariant === 'centered-brand' ? 'md:order-2' : ''
            }`}
          >
            {currentRoute === 'landing' && onToggleLandingDrawer && (
              <button
                type="button"
                onClick={onToggleLandingDrawer}
                title={isEn ? 'Feature Index Drawer' : 'فهرس أقسام المنصة'}
                aria-label={isEn ? 'Open Feature Index' : 'فتح فهرس الأقسام'}
                className="p-2 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#F3EBDD] dark:bg-slate-900 text-[#14285A] dark:text-slate-100 hover:bg-[#E6D9C3]/70 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              onClick={handleHomeClick}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8833A] rounded-xl"
            >
              <img
                src={brandLogo}
                alt="Soufra QR"
                className="w-10 h-10 object-contain bg-transparent shrink-0"
              />
              <span
                className="text-base sm:text-lg font-extrabold tracking-tight text-[#0E1B3D] dark:text-white whitespace-nowrap shrink-0"
                style={{
                  fontFamily: isLandingRoute ? 'var(--soufra-heading-font)' : undefined,
                  color: landingCustomNavColors ? landingCustomNavColors.headingHex : undefined,
                }}
              >
                {isEn ? 'Soufra QR' : 'سفرة QR'}
              </span>
            </button>
          </div>

          {/* Zone 2: Concise Single-Line Section/Route Navigation */}
          <nav
            className={`hidden md:flex items-center gap-6 text-sm font-semibold ${
              navStyleVariant === 'centered-brand' ? 'md:order-1' : ''
            }`}
          >
            {currentRoute === 'landing'
              ? jumpSectionLinks.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => handleLandingJump(sec.id)}
                    className="whitespace-nowrap shrink-0 py-1 text-slate-600 dark:text-slate-300 hover:text-[#14285A] dark:hover:text-white hover:underline underline-offset-8 decoration-2 decoration-[#E8833A] transition-colors"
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

          {/* Zone 3: Settings Gear Popover + 1 Primary CTA */}
          <div
            className={`flex items-center gap-2 shrink-0 ${
              navStyleVariant === 'centered-brand' ? 'md:order-3' : ''
            }`}
          >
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
                    ? 'border-[#14285A] bg-[#14285A] text-[#FBF7EF] dark:border-[#E8833A] dark:bg-[#E8833A] dark:text-slate-950'
                    : 'border-[#E6D9C3] dark:border-slate-800 bg-white/80 dark:bg-slate-900 text-[#14285A] dark:text-slate-200 hover:bg-[#F3EBDD] dark:hover:bg-slate-800'
                }`}
              >
                <Settings className="w-4 h-4" />
              </button>

              {gearOpen && (
                <div
                  role="menu"
                  className="absolute end-0 mt-2 w-64 rounded-2xl border border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF] dark:bg-[#0F1624] shadow-2xl p-2.5 space-y-1.5 z-50"
                >
                  <div className="px-2.5 py-1 text-[11px] font-extrabold text-slate-500 dark:text-slate-400 border-b border-[#E6D9C3] dark:border-slate-800">
                    {isEn ? 'Preferences & Access' : 'التفضيلات وبوابات الدخول'}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        toggleLang();
                        setGearOpen(false);
                      }}
                      className="px-2.5 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-[#0E1B3D] dark:text-white flex items-center justify-center gap-1.5 hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
                    >
                      <Languages className="w-3.5 h-3.5 text-[#E8833A]" />
                      <span>{isEn ? 'العربية' : 'English'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        toggleDarkMode();
                        setGearOpen(false);
                      }}
                      className="px-2.5 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-[#0E1B3D] dark:text-white flex items-center justify-center gap-1.5 hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
                    >
                      {darkMode ? (
                        <Sun className="w-3.5 h-3.5 text-[#E8833A]" />
                      ) : (
                        <Moon className="w-3.5 h-3.5 text-[#14285A]" />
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
                        className="w-full px-3 py-2 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 text-xs font-bold flex items-center gap-2 hover:opacity-90"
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
                        className="w-full px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-[#0E1B3D] dark:text-slate-100 flex items-center gap-2 hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
                      >
                        <Store className="w-4 h-4 text-[#E8833A] shrink-0" />
                        <span>{isEn ? 'Register Establishment' : 'تسجيل منشأة جديدة'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setGearOpen(false);
                          onOpenAuth('staff_portal');
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-[#0E1B3D] dark:text-slate-100 flex items-center gap-2 hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
                      >
                        <UserCheck className="w-4 h-4 text-[#2F8F5B] shrink-0" />
                        <span>{isEn ? 'Staff Portal Login' : 'بوابة دخول الموظفين'}</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleInstallPwa()}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-[#0E1B3D] dark:text-slate-100 flex items-center gap-2 hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
                  >
                    <Download className="w-4 h-4 text-[#2F8F5B] shrink-0" />
                    <span>{isEn ? 'Install App (PWA)' : 'تثبيت تطبيق سفرة QR'}</span>
                  </button>

                  {installFeedback && (
                    <div className="px-2 py-1 text-[11px] font-semibold text-center text-[#14285A] dark:text-[#FDBA74]">
                      {installFeedback}
                    </div>
                  )}
                </div>
              )}
            </div>

            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => onNavigate(isSuperAdmin ? 'superadmin' : 'admin')}
                className="px-4 py-2 text-xs font-extrabold rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Dashboard' : 'لوحة التحكم'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate(currentRoute === 'menu' ? homeRoute : 'menu')}
                className="px-4 py-2 text-xs font-extrabold rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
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
          <div
            className="h-1 w-full bg-[#E6D9C3]/70 dark:bg-slate-800 overflow-hidden"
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
          currentRoute === 'landing'
            ? navStyleVariant === 'floating-glass'
              ? 'h-[82px] no-print'
              : 'h-[68px] no-print'
            : 'h-16 no-print'
        }
        aria-hidden="true"
      />
    </>
  );
}
