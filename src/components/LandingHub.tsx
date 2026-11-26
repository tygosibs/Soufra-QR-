import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Languages,
  LogIn,
  LogOut,
  Moon,
  Sun,
  Eye,
  Store,
  LayoutDashboard,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { MENU_THEMES } from '../data/themes';
import { BuiltinThemeId } from '../types/soufra';
import { ThemeMiniMockup } from './menu/ThemeMiniMockup';
import { MainRoute } from './TopNav';

interface LandingHubProps {
  onNavigate: (route: MainRoute) => void;
  onPreviewTheme: (themeId: BuiltinThemeId) => void;
  onOpenAuth: (mode?: 'signin' | 'register_restaurant' | 'staff_portal') => void;
}

export function LandingHub({ onNavigate, onPreviewTheme, onOpenAuth }: LandingHubProps) {
  const {
    lang,
    isRtl,
    toggleLang,
    darkMode,
    toggleDarkMode,
    activeRestaurant,
    platformConfig,
    isAuthenticated,
    authEmail,
    activeStaffUser,
    isSuperAdmin,
    signOutSupabase,
  } = useApp();
  const isEn = lang === 'en';
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const orderedThemes = platformConfig.themeOrder
    .map((id) => MENU_THEMES.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t && !platformConfig.disabledThemes.includes(t.id)));

  const displayThemes = orderedThemes.length > 0 ? orderedThemes : MENU_THEMES;
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const featuredTheme = displayThemes[featuredIndex % displayThemes.length] || displayThemes[0];

  const prevTheme = () =>
    setFeaturedIndex((i) => (i - 1 + displayThemes.length) % displayThemes.length);
  const nextTheme = () => setFeaturedIndex((i) => (i + 1) % displayThemes.length);

  const ownerSignedIn = Boolean(isAuthenticated && authEmail && !activeStaffUser);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-20">
      {/* Clean Commercial Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="text-xs text-slate-600 dark:text-slate-300">
          {isEn
            ? 'Smart QR Menus · Kitchen Screens · Free WhatsApp Phone Sharing'
            : 'منيو QR ذكي · شاشات مطبخ تفاعلية · مشاركة واتساب مجانية برقم الهاتف'}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleLang}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{isEn ? 'العربية' : 'English'}</span>
          </button>

          <button
            type="button"
            onClick={toggleDarkMode}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{darkMode ? (isEn ? 'Light' : 'فاتح') : isEn ? 'Dark' : 'داكن'}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAuth('staff_portal')}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isEn ? 'Staff Portal' : 'دخول الموظفين'}
          </button>

          {ownerSignedIn ? (
            <>
              <button
                type="button"
                onClick={() => onNavigate(isSuperAdmin ? 'superadmin' : 'admin')}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 flex items-center gap-1.5"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span className="max-w-[160px] truncate" dir="ltr">
                  {authEmail}
                </span>
              </button>
              <button
                type="button"
                onClick={() => signOutSupabase()}
                title={isEn ? 'Sign Out' : 'تسجيل الخروج'}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-rose-500 hover:bg-rose-500/10 flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('signin')}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-amber-500/60 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10 flex items-center gap-1.5"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{isEn ? 'Sign In' : 'تسجيل الدخول'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Render Configured Landing Page Sections */}
      {platformConfig.landingSections
        .filter((s) => s.visible)
        .map((section) => {
          if (section.id === 'hero') {
            return (
              <section key="hero" className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className="lg:col-span-6 space-y-6"
                >
                  <div className="flex items-center gap-3.5">
                    <img
                      src="/assets/aistudio/soufra_QR_logo_3920b39d.png"
                      alt="Soufra QR"
                      className="w-16 h-16 rounded-2xl object-cover shadow-lg"
                    />
                    <div>
                      <div className="text-lg font-bold text-slate-900 dark:text-white">
                        {isEn ? 'Soufra QR' : 'سفرة QR'}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {isEn
                          ? 'Hospitality Operating System'
                          : 'منظومة الضيافة والمنيو الرقمي المتكاملة'}
                      </div>
                    </div>
                  </div>

                  <h1
                    className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.18]"
                    style={{ textWrap: 'balance' }}
                  >
                    {isEn ? platformConfig.heroTitleEn : platformConfig.heroTitleAr}
                  </h1>

                  <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                    {isEn ? platformConfig.heroSubtitleEn : platformConfig.heroSubtitleAr}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => onOpenAuth('register_restaurant')}
                      className="px-6 py-3 text-sm font-semibold rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 transition-opacity flex items-center gap-2"
                    >
                      <Store className="w-4 h-4" />
                      <span>
                        {isEn ? platformConfig.ctaPrimaryEn : platformConfig.ctaPrimaryAr}
                      </span>
                      <ArrowIcon className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onPreviewTheme(featuredTheme.id)}
                      className="px-6 py-3 text-sm font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      {isEn ? 'Explore Live QR Menu' : 'جرّب المنيو التفاعلي'}
                    </button>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  className="lg:col-span-6 grid grid-cols-2 gap-4"
                >
                  {[
                    {
                      img: '/src/assets/images/dish_wagyu_steak_1795708400681.jpg',
                      ar: 'شاشة المشويات والجريل',
                      en: 'Charcoal Grill Station',
                      price: '890 EGP',
                      offset: false,
                    },
                    {
                      img: '/src/assets/images/dish_truffle_pasta_1795708399771.jpg',
                      ar: 'توزيع المطبخ الساخن',
                      en: 'Hot Kitchen Routing',
                      price: '365 EGP',
                      offset: true,
                    },
                    {
                      img: '/src/assets/images/dish_neapolitan_pizza_1795708400841.jpg',
                      ar: 'فرن الحطب والبيتزا',
                      en: 'Wood-Fired Oven',
                      price: '245 EGP',
                      offset: false,
                    },
                    {
                      img: '/src/assets/images/dish_specialty_latte_1795708401873.jpg',
                      ar: 'البار والمخبوزات',
                      en: 'Specialty Bar & Pastry',
                      price: '115 EGP',
                      offset: true,
                    },
                  ].map((card, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08 * i, duration: 0.45 }}
                      whileHover={{ y: -5 }}
                      className={`rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm ${
                        card.offset ? 'mt-6' : ''
                      }`}
                    >
                      <div className="aspect-[4/3] overflow-hidden">
                        <img
                          src={card.img}
                          alt={card.en}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-3.5 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {isEn ? card.en : card.ar}
                        </span>
                        <span className="font-mono text-amber-600 dark:text-amber-400">
                          {card.price}
                        </span>
                      </div>
                    </motion.div>
                  ))}
                </motion.div>
              </section>
            );
          }

          if (section.id === 'themes') {
            return (
              <section
                key="themes"
                className="space-y-8 pt-10 border-t border-slate-200 dark:border-slate-800"
              >
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                      {isEn
                        ? `${displayThemes.length} Distinct Menu Architectures — Universal For Every Restaurant`
                        : `${displayThemes.length} ثيمات مختلفة كلياً في التخطيط والأيقونات — معممة لكل المطاعم`}
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                      {isEn
                        ? 'Preview Every Menu Layout & Interaction Style'
                        : 'استعرض التخطيط الفعلي لكل ثيم قبل بدء التشغيل'}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={prevTheme}
                      className="p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      aria-label="Previous theme"
                    >
                      <ChevronRight className="w-4 h-4 rtl:rotate-0 ltr:rotate-180" />
                    </button>
                    <button
                      type="button"
                      onClick={nextTheme}
                      className="p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      aria-label="Next theme"
                    >
                      <ChevronLeft className="w-4 h-4 rtl:rotate-0 ltr:rotate-180" />
                    </button>
                  </div>
                </div>

                {/* Spotlight Featured Theme */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={featuredTheme.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-sm"
                  >
                    <div className="lg:col-span-5 p-8 flex flex-col justify-between space-y-6">
                      <div className="space-y-3">
                        <div className="text-xs font-mono text-amber-600 dark:text-amber-400">
                          THEME #{featuredTheme.number} {featuredTheme.isFlagship ? '· VIP' : ''}
                        </div>
                        <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                          {isEn ? featuredTheme.nameEn : featuredTheme.nameAr}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {isEn ? featuredTheme.descriptionEn : featuredTheme.descriptionAr}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onPreviewTheme(featuredTheme.id)}
                        className="w-fit px-5 py-2.5 text-xs font-bold rounded-xl text-slate-950 flex items-center gap-2 shadow-sm hover:opacity-90"
                        style={{ backgroundColor: featuredTheme.recommendedColor }}
                      >
                        <Eye className="w-4 h-4" />
                        <span>
                          {isEn
                            ? 'Open Live Interactive Menu'
                            : 'افتح المنيو التفاعلي الكامل بهذا الثيم'}
                        </span>
                      </button>
                    </div>

                    <div className="lg:col-span-7 p-6 bg-slate-100 dark:bg-slate-950/60 flex items-center justify-center">
                      <div className="w-full max-w-md">
                        <ThemeMiniMockup themeId={featuredTheme.id} isEn={isEn} />
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>

                {/* All Themes Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  {displayThemes.map((theme, idx) => {
                    const isSelected = idx === featuredIndex % displayThemes.length;
                    return (
                      <motion.div
                        key={theme.id}
                        whileHover={{ y: -3 }}
                        onClick={() => setFeaturedIndex(idx)}
                        className={`cursor-pointer p-3 rounded-xl border transition-all bg-white dark:bg-slate-900 flex flex-col justify-between gap-3 ${
                          isSelected
                            ? 'border-amber-500 ring-1 ring-amber-500/50'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                        }`}
                      >
                        <ThemeMiniMockup themeId={theme.id} isEn={isEn} />
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            #{theme.number} · {isEn ? theme.nameEn : theme.nameAr}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPreviewTheme(theme.id);
                            }}
                            className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline shrink-0"
                          >
                            {isEn ? 'Try' : 'معاينة'}
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </section>
            );
          }

          return (
            <section
              key="capabilities"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-10 border-t border-slate-200 dark:border-slate-800"
            >
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="text-start p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-500 transition-colors"
              >
                <div className="text-xs text-slate-500 dark:text-slate-400">01</div>
                <div className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                  {isEn ? 'Free WhatsApp Phone Sharing' : 'مشاركة الطلبات عبر واتساب مجاناً'}
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isEn
                    ? 'Share orders, digital receipts, and menu links directly via phone numbers (wa.me) with zero fees.'
                    : 'مشاركة الطلبات والفواتير ورابط المنيو مباشرة عبر أرقام التليفونات مجاناً بدون اشتراكات.'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('kds')}
                className="text-start p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-500 transition-colors"
              >
                <div className="text-xs text-slate-500 dark:text-slate-400">02</div>
                <div className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                  {isEn ? 'Custom Kitchen Screens' : 'شاشات المطبخ والأقسام'}
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isEn
                    ? 'Add unlimited prep screens anytime and choose which dishes appear on each screen.'
                    : 'أضف شاشات تحضير في أي وقت وحدد الأصناف التي تظهر على كل شاشة بدقة.'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="text-start p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-500 transition-colors"
              >
                <div className="text-xs text-slate-500 dark:text-slate-400">03</div>
                <div className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                  {isEn ? 'Thermal Printing & PDF Reports' : 'الطباعة الحرارية وتقارير PDF'}
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isEn
                    ? 'Split 58/80mm tickets automatically per department and export executive PDF reports.'
                    : 'طباعة تذاكر 58 و 80 مم لكل قسم فوراً مع تصدير تقارير مبيعات PDF.'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => onOpenAuth('register_restaurant')}
                className="text-start p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-500 transition-colors"
              >
                <div className="text-xs text-slate-500 dark:text-slate-400">04</div>
                <div className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                  {isEn ? 'Self-Service & Staff QR Portals' : 'تسجيل فوري وبوابات موظفين'}
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isEn
                    ? `Register any restaurant (${activeRestaurant.nameEn}) and invite employees via scoped QR links.`
                    : 'سجّل مطعمك وأصدر لكل موظف رابط QR بحسابه الخاص وصلاحيات شاشاته فقط.'}
                </p>
              </button>
            </section>
          );
        })}
    </div>
  );
}
