import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Cake,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Download,
  Eye,
  Flame,
  Languages,
  LayoutDashboard,
  Lock,
  LogIn,
  MessageCircle,
  Moon,
  Pause,
  Play,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  TrendingUp,
  UserCheck,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { ThemeId } from '../types/soufra';
import { ThemeMiniMockup } from './menu/ThemeMiniMockup';
import { MainRoute } from './TopNav';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface LandingHubProps {
  onNavigate: (route: MainRoute) => void;
  onPreviewTheme: (themeId: ThemeId) => void;
  onOpenAuth: (mode?: 'signin' | 'register_restaurant' | 'staff_portal') => void;
  drawerOpen?: boolean;
  onCloseDrawer?: () => void;
  onScrollSpyChange?: (progressPct: number, activeLabel: string) => void;
}

interface SectionMeta {
  id: string;
  ar: string;
  en: string;
}

const LANDING_NAV_SECTIONS: SectionMeta[] = [
  { id: 'hero', ar: 'البداية والمعاينة الفورية', en: 'Overview & Hero' },
  { id: 'showcase-journey', ar: 'رحلة العميل والثيمات', en: 'Guest UX & Themes' },
  { id: 'showcase-ops', ar: 'الإدارة والتشغيل والولاء', en: 'Operations & CRM' },
  { id: 'features-numbered', ar: 'المميزات 01 – 07', en: 'Features 01 – 07' },
  { id: 'pricing-08', ar: '08 · الباقات والأسعار', en: '08 · Pricing Plans' },
  { id: 'contact-09', ar: '09 · تواصل معنا', en: '09 · Contact Us' },
];

const HERO_PRESET_PALETTES = [
  {
    id: 'classic-sand',
    themeId: 'theme-1' as ThemeId,
    ar: 'كلاسيك رملي',
    en: 'Classic Sand',
    bg: '#F3EBDD',
    card: '#FBF7EF',
    ink: '#0E1B3D',
    accent: '#14285A',
    highlight: '#E8833A',
    dishAr: 'مشويات زعفران ملكي',
    dishEn: 'Royal Saffron Grill',
    price: '365',
  },
  {
    id: 'luxury-dark',
    themeId: 'theme-5' as ThemeId,
    ar: 'داكن فاخر',
    en: 'Luxury Dark',
    bg: '#12151C',
    card: '#181C25',
    ink: '#F5F2EB',
    accent: '#D4AF37',
    highlight: '#D4AF37',
    dishAr: 'واغيو ريب آي على الفحم',
    dishEn: 'Charcoal Wagyu Ribeye',
    price: '890',
  },
  {
    id: 'calm-white',
    themeId: 'theme-8' as ThemeId,
    ar: 'أبيض هادئ',
    en: 'Calm White',
    bg: '#F8FAFC',
    card: '#FFFFFF',
    ink: '#0F172A',
    accent: '#0F766E',
    highlight: '#0F766E',
    dishAr: 'سالمون مشوي بالأعشاب',
    dishEn: 'Herb Crusted Salmon',
    price: '420',
  },
  {
    id: 'warm-heritage',
    themeId: 'theme-7' as ThemeId,
    ar: 'تراثي دافئ',
    en: 'Warm Heritage',
    bg: '#FAF5EC',
    card: '#FFFFFF',
    ink: '#3B2314',
    accent: '#854D0E',
    highlight: '#C2410C',
    dishAr: 'آيس لاتيه بالزعفران',
    dishEn: 'Iced Saffron Latte',
    price: '115',
  },
];

export function LandingHub({
  onNavigate,
  onPreviewTheme,
  onOpenAuth,
  drawerOpen = false,
  onCloseDrawer,
  onScrollSpyChange,
}: LandingHubProps) {
  const {
    lang,
    isRtl,
    toggleLang,
    darkMode,
    toggleDarkMode,
    platformConfig,
    allThemes,
    isAuthenticated,
    authEmail,
    activeStaffUser,
    isSuperAdmin,
  } = useApp();

  const isEn = lang === 'en';
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const brandLogo = platformConfig.platformLogoUrl || '/assets/aistudio/soufra_QR_logo_218efa08.png';
  const ownerSignedIn = Boolean(isAuthenticated && authEmail && !activeStaffUser);

  const visibleThemes = useMemo(
    () => allThemes.filter((t) => !platformConfig.disabledThemes.includes(t.id)),
    [allThemes, platformConfig.disabledThemes],
  );
  const displayThemes = visibleThemes.length > 0 ? visibleThemes : allThemes;

  // Scroll-Spy + Progress tracking
  const [activeSectionId, setActiveSectionId] = useState<string>('hero');
  const [installPromptEvent, setInstallPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installFeedback, setInstallFeedback] = useState('');

  // Hero instant 4-palette demo switcher
  const [heroPresetIdx, setHeroPresetIdx] = useState(0);
  const activeHeroPreset = HERO_PRESET_PALETTES[heroPresetIdx] || HERO_PRESET_PALETTES[0];

  // Showcase 1: Auto-cycling Customer Journey + Interactive mini menu
  const [journeyStep, setJourneyStep] = useState(0);
  const [journeyAutoPlay, setJourneyAutoPlay] = useState(true);
  const [miniLangEn, setMiniLangEn] = useState(isEn);
  const [miniTab, setMiniTab] = useState<'grills' | 'drinks'>('grills');
  const [miniExtras, setMiniExtras] = useState<{ cheese: boolean; truffle: boolean }>({
    cheese: false,
    truffle: true,
  });
  const [pricePulseKey, setPricePulseKey] = useState(0);

  // Showcase 2: Interactive Actual Theme Strip Selection
  const [selectedStripThemeId, setSelectedStripThemeId] = useState<ThemeId>(
    displayThemes[0]?.id || 'theme-5',
  );
  const stripScrollRef = useRef<HTMLDivElement | null>(null);

  // Showcase 3: Role Screens Tabs + Carousel
  const [roleIndex, setRoleIndex] = useState(0);

  // Operations 6 showcases interactive states
  const [auditReopened, setAuditReopened] = useState(true);
  const [auditReason, setAuditReason] = useState('تعديل طلب بناءً على رغبة العميل');
  const [permState, setPermState] = useState({
    cashierDiscount: true,
    captainReopen: false,
    staffSuspended: false,
  });
  const [vaultStage, setVaultStage] = useState<0 | 1 | 2>(1);
  const [selectedReportShift, setSelectedReportShift] = useState<'morning' | 'evening' | 'night'>('evening');
  const [crmSearch, setCrmSearch] = useState('');
  const [crmTypeFilter, setCrmTypeFilter] = useState<'all' | 'dine_in' | 'pickup' | 'delivery'>('all');
  const [loyaltyStamps, setLoyaltyStamps] = useState(4);

  // Numbered Features 01-07 interactive demos
  const [demo01Size, setDemo01Size] = useState<'M' | 'L'>('L');
  const [demo01Sauce, setDemo01Sauce] = useState(true);
  const [demo02Tables, setDemo02Tables] = useState<Array<'empty' | 'occupied' | 'bill'>>([
    'occupied',
    'empty',
    'bill',
    'occupied',
    'empty',
    'occupied',
  ]);
  const [demo03Stage, setDemo03Stage] = useState<'pending' | 'preparing' | 'ready'>('preparing');
  const [contactName, setContactName] = useState('');
  const [contactVenue, setContactVenue] = useState('');
  const [contactBranches, setContactBranches] = useState('1-2');
  const [contactSent, setContactSent] = useState(false);

  // Sync mini menu language on app lang change initially
  useEffect(() => {
    setMiniLangEn(isEn);
  }, [isEn]);

  // PWA install prompt listener
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  // Scroll spy & progress bar
  useEffect(() => {
    const handleScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? (window.scrollY / docHeight) * 100 : 0;

      let currentId = LANDING_NAV_SECTIONS[0].id;
      for (const sec of LANDING_NAV_SECTIONS) {
        const el = document.getElementById(sec.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= 160) {
          currentId = sec.id;
        }
      }
      setActiveSectionId(currentId);
      const found = LANDING_NAV_SECTIONS.find((s) => s.id === currentId) || LANDING_NAV_SECTIONS[0];
      onScrollSpyChange?.(pct, isEn ? found.en : found.ar);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isEn, onScrollSpyChange]);

  // Close drawer on Escape
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseDrawer?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, onCloseDrawer]);

  // Auto-cycle customer journey showcase every 5s
  useEffect(() => {
    if (!journeyAutoPlay) return;
    const timer = window.setInterval(() => {
      setJourneyStep((s) => (s + 1) % 4);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [journeyAutoPlay]);

  const scrollToSection = (sectionId: string) => {
    onCloseDrawer?.();
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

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
        ? 'Use browser Share / Add to Home Screen to install.'
        : 'من قائمة المتصفح اختر "إضافة للشاشة الرئيسية".',
    );
    window.setTimeout(() => setInstallFeedback(''), 3500);
  };

  const miniBasePrice = miniTab === 'grills' ? 285 : 95;
  const miniExtrasTotal = (miniExtras.cheese ? 35 : 0) + (miniExtras.truffle ? 45 : 0);
  const miniComputedPrice = miniBasePrice + miniExtrasTotal;

  const activeStripTheme =
    displayThemes.find((t) => t.id === selectedStripThemeId) || displayThemes[0];

  const roleScreens = [
    {
      key: 'guest',
      ar: 'العميل',
      en: 'Guest',
      titleAr: 'منيو تفاعلي متعدد اللغات على الطاولة',
      titleEn: 'Multilingual Table Menu & Split Guest Checks',
      bulletsAr: [
        'طلب فوري باسم كل ضيف على نفس الطاولة مع فصل الحساب',
        'نداء الكابتن وطلب الشيك والمناديل بنقرة واحدة',
        'تخصيص الإضافات والأحجام مع احتساب السعر لحظياً',
      ],
      bulletsEn: [
        'Multi-guest table ordering tracked by individual guest name',
        'One-tap Waiter Call, Napkins, Cleaning & Check Request',
        'Instant modifier pricing across 10+ distinct layout themes',
      ],
      previewHeader: 'WhatsApp / Modern Table #12',
      metricAr: 'متوسط وقت الطلب: ٤٥ ثانية',
      metricEn: 'Avg Order Time: 45s',
    },
    {
      key: 'captain',
      ar: 'الكابتن',
      en: 'Captain',
      titleAr: 'شاشة الكابتن وإدارة الطاولات بالصالة',
      titleEn: 'Captain Floor Matrix & Service Alerts',
      bulletsAr: [
        'متابعة الطاولات المخصصة يومياً وإضافة أصناف عليها بالأسعار',
        'استلام إشعارات جاهزية الأطباق ونداءات الضيوف لحظياً',
        'تحويل الطاولة أو إرسال طلب الشيك للكاشير فوراً',
      ],
      bulletsEn: [
        'Assigned daily floor view with full dish pricing and add-ons',
        'Instant push notifications for ready dishes and table calls',
        'Direct bill handoff to cashier drawer without walking back',
      ],
      previewHeader: 'Captain Floor · Hall A',
      metricAr: 'نداءات نشطة: ٢ · جاهز للتقديم: ٤',
      metricEn: 'Active Calls: 2 · Ready Plates: 4',
    },
    {
      key: 'kitchen',
      ar: 'شاشة المطبخ',
      en: 'Kitchen KDS',
      titleAr: 'شاشات التحضير المنفصلة (جريل / بار / حلويات)',
      titleEn: 'Dedicated Prep Stations (Grill / Bar / Pastry)',
      bulletsAr: [
        'توجيه كل صنف تلقائياً إلى قسم التحضير المختص فقط',
        'عداد دقائق التأخير + إشارة جاهزية فورية للكابتن والكاشير',
        'عرض واضح بدون أسعار لتركيز الشيف على سرعة التسليم',
      ],
      bulletsEn: [
        'Automatic ticket routing per kitchen station key',
        'Overdue prep timers + live Ready pulse back to floor staff',
        'Clean chef-focused card layout with size & modifier callouts',
      ],
      previewHeader: 'KDS Station · Charcoal Grill',
      metricAr: 'تذاكر قيد التحضير: ٥ أطباق',
      metricEn: 'Active Tickets: 5 Dishes',
    },
    {
      key: 'cashier',
      ar: 'الكاشير',
      en: 'Cashier POS',
      titleAr: 'الكاشير ودرج النقدية وتقفيل الورديات',
      titleEn: 'Cashier Drawer, Split Tender & Shift Closing',
      bulletsAr: [
        'فتح الوردية بعهدة نقدية وتسجيل المصروفات والسحوبات',
        'دفع نقدي، فيزا، أو مقسم مع احتساب الباقي بدقة',
        'فحص حساب كل فرد أو الطاولة كاملة وطباعة إيصال حراري',
      ],
      bulletsEn: [
        'Opening float tracking, petty cash expenses & blind closing count',
        'Cash, Visa, and Split tender settlement with exact change math',
        '80mm / 58mm thermal printing + WhatsApp digital receipt',
      ],
      previewHeader: 'Cashier Vault · Shift #Evening',
      metricAr: 'صافي الدرج المتوقع: ١٤,٨٥٠ ج.م',
      metricEn: 'Expected Drawer: 14,850 EGP',
    },
    {
      key: 'admin',
      ar: 'الأدمن',
      en: 'Owner Admin',
      titleAr: 'لوحة المالك والمحاسب والتقارير',
      titleEn: 'Owner Control, Branch Analytics & Audits',
      bulletsAr: [
        'تحكم كامل في الفروع، الأقسام، الأسعار، والسمات بنقرة',
        'سجل تدقيق إلزامي لأي خصم أو تعديل بعد الإغلاق',
        'تصدير تقارير المبيعات PDF وإدارة صلاحيات ٢١ موظف',
      ],
      bulletsEn: [
        'Centralized multi-branch catalog, QR branding & theme control',
        'Mandatory audit log on every reopened check or manual discount',
        'One-click PDF reports & granular 21-permission staff matrix',
      ],
      previewHeader: 'Executive Control · Multi-Branch',
      metricAr: 'معدل نمو الفروع: +٢٨٪ شهرياً',
      metricEn: 'Branch Growth: +28% MoM',
    },
  ];
  const currentRole = roleScreens[roleIndex % roleScreens.length];

  const crmSampleGuests = [
    { nameAr: 'أحمد المنشاوي', nameEn: 'Ahmed El-Menshawy', phone: '01012349876', type: 'dine_in' as const, orders: 14, favAr: 'ريب آي واغيو' },
    { nameAr: 'سارة عبد الرحمن', nameEn: 'Sara Abdelrahman', phone: '01198765432', type: 'delivery' as const, orders: 9, favAr: 'تالياتيلي ترافل' },
    { nameAr: 'كريم حسني', nameEn: 'Karim Hosny', phone: '01244556677', type: 'pickup' as const, orders: 6, favAr: 'آيس سبانيش لاتيه' },
  ].filter((g) => {
    if (crmTypeFilter !== 'all' && g.type !== crmTypeFilter) return false;
    if (crmSearch.trim()) {
      const q = crmSearch.toLowerCase();
      return (
        g.nameAr.toLowerCase().includes(q) ||
        g.nameEn.toLowerCase().includes(q) ||
        g.phone.includes(q)
      );
    }
    return true;
  });

  const shiftAuditRows = {
    morning: { sales: '6,420', visa: '2,100', cash: '4,320', variance: '+0', noteAr: 'مطابقة تامة للعهدة الصباحية' },
    evening: { sales: '18,950', visa: '8,450', cash: '10,500', variance: '-15', noteAr: 'فرق فكة ١٥ ج.م موثق بالإيصال' },
    night: { sales: '9,180', visa: '4,280', cash: '4,900', variance: '+0', noteAr: 'ترحيل آلي للخزنة الرئيسية' },
  }[selectedReportShift];

  const demo01Price = (demo01Size === 'M' ? 245 : 310) + (demo01Sauce ? 35 : 0);

  const showHero = platformConfig.landingSections.find((s) => s.id === 'hero')?.visible ?? true;
  const showThemes = platformConfig.landingSections.find((s) => s.id === 'themes')?.visible ?? true;
  const showCapabilities = platformConfig.landingSections.find((s) => s.id === 'capabilities')?.visible ?? true;

  const marqueeOffers = [
    { ar: 'خصم ٢٠٪ للطلبات الأولى عبر QR', en: '20% Off First QR Table Order' },
    { ar: 'مشروب ترحيبي مجاني بأعياد الميلاد', en: 'Free Birthday Celebration Drink' },
    { ar: 'توصيل مجاني لعملاء الولاء VIP', en: 'Free Delivery for VIP Loyalty Tier' },
    { ar: 'باقة الغداء السريع للمجموعات', en: 'Express Business Lunch Combo' },
  ];

  const exampleBadge = (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E8833A]/15 border border-[#E8833A]/40 text-[#B45309] dark:text-[#FDBA74] text-[10px] font-extrabold uppercase tracking-wider">
      {isEn ? 'Example' : 'مثال'}
    </span>
  );

  return (
    <div className="min-h-screen bg-[#F3EBDD] text-[#0E1B3D] dark:bg-[#090D16] dark:text-[#F8FAFC] transition-colors">
      {/* Slide-Over Landing Navigation Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex"
          aria-modal="true"
          role="dialog"
        >
          <div
            className="fixed inset-0 bg-[#0E1B3D]/55 backdrop-blur-sm transition-opacity"
            onClick={() => onCloseDrawer?.()}
          />
          <aside
            className={`relative z-10 w-80 max-w-[85vw] h-full bg-[#FBF7EF] dark:bg-[#0F1624] border-[#E6D9C3] dark:border-slate-800 shadow-2xl flex flex-col justify-between ${
              isRtl ? 'border-l' : 'border-r'
            }`}
          >
            <div className="p-4 border-b border-[#E6D9C3] dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={brandLogo}
                  alt="Soufra QR"
                  className="w-10 h-10 rounded-xl object-cover border border-[#E6D9C3] dark:border-slate-700 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white truncate">
                    {isEn ? 'Soufra QR' : 'سفرة QR'}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                    {isEn ? 'Hospitality Navigation' : 'دليل أقسام المنصة'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCloseDrawer?.()}
                aria-label={isEn ? 'Close drawer' : 'إغلاق القائمة'}
                className="p-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 text-[#0E1B3D] dark:text-slate-200 hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {LANDING_NAV_SECTIONS.map((sec) => {
                const active = activeSectionId === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className={`w-full text-start px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                      active
                        ? 'bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 shadow-sm'
                        : 'text-[#0E1B3D] dark:text-slate-200 hover:bg-[#F3EBDD] dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="whitespace-normal break-words">{isEn ? sec.en : sec.ar}</span>
                    {active && <span className="w-2 h-2 rounded-full bg-[#E8833A] dark:bg-slate-950 shrink-0" />}
                  </button>
                );
              })}

              <div className="pt-3 mt-3 border-t border-[#E6D9C3] dark:border-slate-800 space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onCloseDrawer?.();
                    onNavigate('menu');
                  }}
                  className="w-full text-start px-3.5 py-2.5 rounded-xl text-xs font-bold border border-[#E6D9C3] dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-[#0E1B3D] dark:text-slate-100 hover:bg-[#F3EBDD] flex items-center gap-2"
                >
                  <Eye className="w-4 h-4 text-[#E8833A] shrink-0" />
                  <span>{isEn ? 'Open Live QR Menu Demo' : 'تجربة المنيو الإلكتروني مباشرة'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseDrawer?.();
                    onOpenAuth('staff_portal');
                  }}
                  className="w-full text-start px-3.5 py-2.5 rounded-xl text-xs font-bold border border-[#E6D9C3] dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-[#0E1B3D] dark:text-slate-100 hover:bg-[#F3EBDD] flex items-center gap-2"
                >
                  <UserCheck className="w-4 h-4 text-[#2F8F5B] shrink-0" />
                  <span>{isEn ? 'Staff Portal Login' : 'بوابة دخول الموظفين'}</span>
                </button>
              </div>
            </nav>

            <div className="p-4 border-t border-[#E6D9C3] dark:border-slate-800 bg-[#F3EBDD]/70 dark:bg-slate-900/80 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={toggleLang}
                  className="px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white flex items-center justify-center gap-1.5"
                >
                  <Languages className="w-3.5 h-3.5 text-[#E8833A]" />
                  <span>{isEn ? 'العربية' : 'English'}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-white flex items-center justify-center gap-1.5"
                >
                  {darkMode ? <Sun className="w-3.5 h-3.5 text-[#E8833A]" /> : <Moon className="w-3.5 h-3.5 text-[#14285A]" />}
                  <span>{darkMode ? (isEn ? 'Light' : 'فاتح') : isEn ? 'Dark' : 'داكن'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleInstallPwa}
                className="w-full px-3.5 py-2 rounded-xl border border-[#14285A]/30 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-[#14285A] dark:text-slate-100 flex items-center justify-center gap-2 hover:bg-[#F3EBDD]"
              >
                <Download className="w-3.5 h-3.5 text-[#2F8F5B]" />
                <span>{isEn ? 'Install Soufra App (PWA)' : 'تثبيت تطبيق سفرة QR'}</span>
              </button>

              {installFeedback && (
                <div className="text-[11px] font-semibold text-center text-[#14285A] dark:text-[#FDBA74]">
                  {installFeedback}
                </div>
              )}

              {ownerSignedIn ? (
                <button
                  type="button"
                  onClick={() => {
                    onCloseDrawer?.();
                    onNavigate(isSuperAdmin ? 'superadmin' : 'admin');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#2F8F5B] text-white text-xs font-bold flex items-center justify-center gap-2"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>{isEn ? 'Open Dashboard' : 'دخول لوحة التحكم'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onCloseDrawer?.();
                    onOpenAuth('signin');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 text-xs font-bold flex items-center justify-center gap-2"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{isEn ? 'Sign In / Owner Portal' : 'تسجيل الدخول للمنشأة'}</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* ================================================================ */}
      {/* SECTION 0: HERO (#F3EBDD)                                        */}
      {/* ================================================================ */}
      {showHero && (
        <section id="hero" className="bg-[#F3EBDD] dark:bg-[#090D16] py-10 sm:py-16">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Hero Copy */}
              <div className="lg:col-span-6 space-y-5">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FBF7EF] dark:bg-slate-900 border border-[#E6D9C3] dark:border-slate-800 text-xs font-bold text-[#14285A] dark:text-slate-200 shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-[#E8833A]" />
                  <span>
                    {isEn
                      ? 'Hospitality Operating System · Live Sync'
                      : 'منظومة الضيافة الرقمية · مزامنة لحظية شاملة'}
                  </span>
                </div>

                <h1
                  className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0E1B3D] dark:text-white leading-[1.18]"
                  style={{ textWrap: 'balance' }}
                >
                  {isEn ? platformConfig.heroTitleEn : platformConfig.heroTitleAr}
                </h1>

                <p className="text-base sm:text-lg text-slate-700 dark:text-slate-300 leading-relaxed max-w-xl">
                  {isEn ? platformConfig.heroSubtitleEn : platformConfig.heroSubtitleAr}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register_restaurant')}
                    className="px-6 py-3.5 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 font-extrabold text-sm hover:opacity-95 transition-opacity inline-flex items-center gap-2 shadow-md"
                  >
                    <Store className="w-4 h-4 text-[#E8833A] dark:text-slate-950" />
                    <span>{isEn ? platformConfig.ctaPrimaryEn : platformConfig.ctaPrimaryAr}</span>
                    <ArrowIcon className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('menu')}
                    className="px-5 py-3.5 rounded-xl border border-[#14285A]/30 dark:border-slate-700 bg-[#FBF7EF] dark:bg-slate-900 font-bold text-sm text-[#0E1B3D] dark:text-white hover:bg-white dark:hover:bg-slate-800 inline-flex items-center gap-2"
                  >
                    <Eye className="w-4 h-4 text-[#E8833A]" />
                    <span>{isEn ? 'Preview Live Menu' : 'جرّب المنيو الإلكتروني'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#2F8F5B]" />
                    <span>{isEn ? 'Arabic RTL & English LTR' : 'دعم عربي وإنجليزي فوري'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#2F8F5B]" />
                    <span>{isEn ? 'Free WhatsApp Phone Ordering' : 'طلب واتساب مجاني برقم الهاتف'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#2F8F5B]" />
                    <span>{isEn ? 'Instant KDS & Thermal Print' : 'شاشات مطبخ وطباعة حرارية'}</span>
                  </span>
                </div>
              </div>

              {/* Hero Visual: Animated QR Laser Scan -> Live Stage Transition */}
              <div className="lg:col-span-6">
                <div className="p-5 sm:p-6 rounded-3xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-[#0F1624] shadow-xl space-y-5">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E6D9C3] dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={brandLogo}
                        alt="Soufra QR"
                        className="w-9 h-9 rounded-xl object-cover border border-[#E6D9C3] dark:border-slate-700"
                      />
                      <div>
                        <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                          {isEn ? 'Live Flow Simulation' : 'محاكاة تدفق الطلب اللحظي'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {isEn ? 'Scan -> Kitchen -> Served' : 'مسح الكود -> المطبخ -> التقديم'}
                        </div>
                      </div>
                    </div>
                    {exampleBadge}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-11 gap-4 items-center">
                    {/* Animated SVG QR Laser Scan Card */}
                    <div className="sm:col-span-5 p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 text-center space-y-3">
                      <div className="relative mx-auto w-28 h-28 rounded-xl border-2 border-[#14285A]/20 dark:border-[#E8833A]/30 bg-[#FBF7EF] dark:bg-slate-950 flex items-center justify-center overflow-hidden">
                        <svg
                          viewBox="0 0 100 100"
                          className="w-22 h-22 text-[#14285A] dark:text-[#F8FAFC]"
                          aria-hidden="true"
                        >
                          <rect x="10" y="10" width="24" height="24" rx="4" fill="none" stroke="currentColor" strokeWidth="5" />
                          <rect x="17" y="17" width="10" height="10" rx="2" fill="currentColor" />
                          <rect x="66" y="10" width="24" height="24" rx="4" fill="none" stroke="currentColor" strokeWidth="5" />
                          <rect x="73" y="17" width="10" height="10" rx="2" fill="currentColor" />
                          <rect x="10" y="66" width="24" height="24" rx="4" fill="none" stroke="currentColor" strokeWidth="5" />
                          <rect x="17" y="73" width="10" height="10" rx="2" fill="currentColor" />
                          <rect x="44" y="14" width="10" height="10" rx="2" fill="#E8833A" />
                          <rect x="44" y="44" width="12" height="12" rx="2" fill="currentColor" />
                          <rect x="64" y="44" width="10" height="10" rx="2" fill="currentColor" />
                          <rect x="44" y="66" width="12" height="12" rx="2" fill="#E8833A" />
                          <rect x="72" y="72" width="16" height="16" rx="3" fill="currentColor" />
                        </svg>
                        {/* GPU Laser Scan Line */}
                        <div className="animate-qr-scan absolute inset-x-2 top-3 h-1 rounded-full bg-gradient-to-r from-transparent via-[#E8833A] to-transparent shadow-[0_0_10px_#E8833A]" />
                      </div>
                      <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                        {isEn ? 'Table #12 QR Scan' : 'مسح كود سفرة #12'}
                      </div>
                    </div>

                    {/* Arrow Connector */}
                    <div className="sm:col-span-1 flex items-center justify-center">
                      <div className="w-8 h-8 rounded-full bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 flex items-center justify-center shadow">
                        <ArrowIcon className="w-4 h-4" />
                      </div>
                    </div>

                    {/* Pulsing Live Stage Status Card + Instant Palette Preview */}
                    <div
                      className="sm:col-span-5 p-4 rounded-2xl border shadow-sm space-y-3 transition-colors"
                      style={{
                        backgroundColor: activeHeroPreset.card,
                        color: activeHeroPreset.ink,
                        borderColor: `${activeHeroPreset.accent}35`,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="animate-stage-pulse w-2.5 h-2.5 rounded-full bg-[#2F8F5B]" />
                          <span>{isEn ? 'Table #12 ← Preparing' : 'سفرة #12 ← جاري التحضير'}</span>
                        </span>
                      </div>

                      <div
                        className="p-2.5 rounded-xl border text-xs space-y-1"
                        style={{
                          backgroundColor: activeHeroPreset.bg,
                          borderColor: `${activeHeroPreset.accent}25`,
                        }}
                      >
                        <div className="font-extrabold">
                          {isEn ? activeHeroPreset.dishEn : activeHeroPreset.dishAr}
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-extrabold tabular-nums" style={{ color: activeHeroPreset.highlight }}>
                            {activeHeroPreset.price} EGP
                          </span>
                          <span
                            className="px-2 py-0.5 rounded text-[10px] font-bold text-white"
                            style={{ backgroundColor: activeHeroPreset.accent }}
                          >
                            KDS ✓
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onPreviewTheme(activeHeroPreset.themeId)}
                        className="w-full py-2 rounded-xl text-[11px] font-extrabold text-white transition-opacity hover:opacity-90"
                        style={{ backgroundColor: activeHeroPreset.accent }}
                      >
                        {isEn ? 'Launch This Theme' : 'فتح المعاينة بهذا الثيم'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Instant 4-Theme Preview Switcher Bar Below Hero */}
            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-[#0F1624] flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                <Sparkles className="w-4 h-4 text-[#E8833A]" />
                <span>
                  {isEn ? 'Instant Style Switcher — Click to Preview:' : 'مبدّل الثيم الفوري — اضغط للمعاينة المباشرة:'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1 max-w-2xl">
                {HERO_PRESET_PALETTES.map((preset, idx) => {
                  const selected = idx === heroPresetIdx;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setHeroPresetIdx(idx)}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all ${
                        selected
                          ? 'border-[#14285A] bg-[#14285A] text-[#FBF7EF] dark:border-[#E8833A] dark:bg-[#E8833A] dark:text-slate-950 shadow-sm'
                          : 'border-[#E6D9C3] dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-[#0E1B3D] dark:text-slate-200 hover:bg-white'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: preset.bg }}
                      />
                      <span className="truncate">{isEn ? preset.en : preset.ar}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================ */}
      {/* SECTION 1: 3 MAJOR VISUAL SHOWCASES (#FBF7EF)                    */}
      {/* ================================================================ */}
      <section
        id="showcase-journey"
        className="border-t border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-[#0F1624] py-14 sm:py-16"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 space-y-14">
          {/* 1A: Auto-cycling Customer Experience + Printable Card + Interactive Mini-Menu */}
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-[#E8833A] uppercase tracking-wider">
                    {isEn ? '01 · Interactive Guest Experience' : 'أولاً · رحلة الضيف التفاعلية'}
                  </span>
                  {exampleBadge}
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn
                    ? 'From Table Scan to Customized Order in Seconds'
                    : 'من مسح كود الطاولة حتى تخصيص الطلب وإرساله في ثوانٍ'}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setJourneyAutoPlay((v) => !v)}
                  className="px-3 py-1.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#F3EBDD] dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {journeyAutoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{journeyAutoPlay ? (isEn ? 'Pause' : 'إيقاف مؤقت') : isEn ? 'Play' : 'تشغيل'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setJourneyStep(0)}
                  className="px-3 py-1.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#E8833A]" />
                  <span>{isEn ? 'Replay' : 'إعادة العرض'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Auto-cycling 4 Stages + Printable Table Card */}
              <div className="lg:col-span-6 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#F3EBDD]/70 dark:bg-slate-900 space-y-5 flex flex-col justify-between">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { ar: '١. مسح الكود', en: '1. Scan QR' },
                    { ar: '٢. اختيار الصنف', en: '2. Pick Dish' },
                    { ar: '٣. إرسال للمطبخ', en: '3. KDS Sync' },
                    { ar: '٤. الشيك والخدمة', en: '4. Check & Call' },
                  ].map((st, idx) => (
                    <button
                      key={st.en}
                      type="button"
                      onClick={() => {
                        setJourneyAutoPlay(false);
                        setJourneyStep(idx);
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all ${
                        journeyStep === idx
                          ? 'bg-[#14285A] text-[#FBF7EF] border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950 dark:border-[#E8833A] shadow'
                          : 'bg-white dark:bg-slate-800 border-[#E6D9C3] dark:border-slate-700 text-[#0E1B3D] dark:text-slate-300'
                      }`}
                    >
                      {isEn ? st.en : st.ar}
                    </button>
                  ))}
                </div>

                {/* Printable Table Card Mockup */}
                <div className="p-4 rounded-2xl border-2 border-dashed border-[#14285A]/30 dark:border-slate-700 bg-white dark:bg-slate-950 flex flex-col sm:flex-row items-center gap-4">
                  <div className="w-24 h-24 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 p-2 flex flex-col items-center justify-center shrink-0">
                    <QrCode className="w-14 h-14 text-[#14285A] dark:text-[#E8833A]" />
                    <span className="text-[10px] font-mono font-bold text-[#0E1B3D] dark:text-slate-300">T-12</span>
                  </div>
                  <div className="flex-1 space-y-1.5 text-center sm:text-start">
                    <div className="text-xs font-extrabold text-[#E8833A]">
                      {isEn ? 'Printable Table Tent Card' : 'بطاقة طاولة جاهزة للطباعة المباشرة'}
                    </div>
                    <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                      {journeyStep === 0 && (isEn ? 'Guest scans Table #12 QR with phone camera' : 'الضيف يمسح كود طاولة #12 بكاميرا الهاتف')}
                      {journeyStep === 1 && (isEn ? 'Browses photo cards & adds Truffle Sauce' : 'يتصفح المنيو ويخصص الإضافات باسمه')}
                      {journeyStep === 2 && (isEn ? 'Ticket routes instantly to Grill & Bar KDS' : 'التذكرة تصل للمطبخ والبار لحظياً')}
                      {journeyStep === 3 && (isEn ? 'Guest taps Waiter Call or Requests Split Bill' : 'يطلب الكابتن أو الشيك المفصل بنقرة واحدة')}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {isEn
                        ? 'Zero app install required — loads instantly in Arabic or English.'
                        : 'يعمل فوراً من المتصفح بدون تحميل أي تطبيق وباسم كل ضيف.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Interactive Mini-Menu Widget */}
              <div className="lg:col-span-6 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6D9C3] dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                      {miniLangEn ? 'Interactive Mini-Menu' : 'منيو مصغّر تفاعلي'}
                    </span>
                    {exampleBadge}
                  </div>
                  <button
                    type="button"
                    onClick={() => setMiniLangEn((v) => !v)}
                    className="px-2.5 py-1 rounded-lg border border-[#E6D9C3] dark:border-slate-700 bg-[#F3EBDD] dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Languages className="w-3.5 h-3.5 text-[#E8833A]" />
                    <span>{miniLangEn ? 'عربي' : 'EN'}</span>
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMiniTab('grills');
                      setPricePulseKey((k) => k + 1);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                      miniTab === 'grills'
                        ? 'bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950'
                        : 'bg-[#F3EBDD] dark:bg-slate-800 text-[#0E1B3D] dark:text-slate-200'
                    }`}
                  >
                    {miniLangEn ? 'Grills & Burgers' : 'مشويات وبرجر'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMiniTab('drinks');
                      setPricePulseKey((k) => k + 1);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                      miniTab === 'drinks'
                        ? 'bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950'
                        : 'bg-[#F3EBDD] dark:bg-slate-800 text-[#0E1B3D] dark:text-slate-200'
                    }`}
                  >
                    {miniLangEn ? 'Specialty Coffee' : 'قهوة مختصة'}
                  </button>
                </div>

                <div className="p-4 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-950 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                        {miniTab === 'grills'
                          ? miniLangEn
                            ? 'Double Smoked Smash Burger'
                            : 'دبل سماش برجر مدخن'
                          : miniLangEn
                            ? 'Iced Saffron Cortado'
                            : 'آيس كورتادو بالزعفران'}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        {miniLangEn ? 'Select add-ons to see live price pulse:' : 'اختر الإضافات لتحديث السعر لحظياً:'}
                      </div>
                    </div>
                    <div
                      key={pricePulseKey}
                      className="animate-price-pulse px-3 py-1 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 font-mono font-extrabold text-sm tabular-nums shrink-0"
                    >
                      {miniComputedPrice} EGP
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <label className="p-2.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">
                        {miniLangEn ? 'Aged Cheddar (+35)' : 'جبن شيدر معتق (+٣٥)'}
                      </span>
                      <input
                        type="checkbox"
                        checked={miniExtras.cheese}
                        onChange={(e) => {
                          setMiniExtras((p) => ({ ...p, cheese: e.target.checked }));
                          setPricePulseKey((k) => k + 1);
                        }}
                        className="accent-[#14285A] w-4 h-4"
                      />
                    </label>
                    <label className="p-2.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-between cursor-pointer">
                      <span className="font-semibold">
                        {miniLangEn ? 'Truffle Drizzle (+45)' : 'صوص ترافل فاخر (+٤٥)'}
                      </span>
                      <input
                        type="checkbox"
                        checked={miniExtras.truffle}
                        onChange={(e) => {
                          setMiniExtras((p) => ({ ...p, truffle: e.target.checked }));
                          setPricePulseKey((k) => k + 1);
                        }}
                        className="accent-[#14285A] w-4 h-4"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 1B: Horizontal Scrollable Actual Themes Gallery + Live Preview */}
          {showThemes && (
            <div className="space-y-5 pt-4 border-t border-[#E6D9C3] dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold text-[#E8833A] uppercase tracking-wider">
                    {isEn ? '02 · Real Theme Engine' : 'ثانياً · معرض السمات الفعلية بالمنصة'}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn
                      ? `${displayThemes.length} Distinct Interactive Menu Styles`
                      : `${displayThemes.length} تصميمات فعلية مختلفة كلياً في الشكل والتفاعل`}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      stripScrollRef.current?.scrollBy({ left: isRtl ? 320 : -320, behavior: 'smooth' })
                    }
                    className="p-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800"
                    aria-label="Scroll prev"
                  >
                    {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      stripScrollRef.current?.scrollBy({ left: isRtl ? -320 : 320, behavior: 'smooth' })
                    }
                    className="p-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800"
                    aria-label="Scroll next"
                  >
                    {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Scrollable Theme Strip with 3 Color Dots per Card */}
              <div
                ref={stripScrollRef}
                className="flex gap-3 overflow-x-auto pb-2 snap-x"
              >
                {displayThemes.map((t) => {
                  const selected = activeStripTheme?.id === t.id;
                  const dots = [t.bgPreview, t.cardPreview, t.recommendedColor];
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedStripThemeId(t.id)}
                      className={`min-w-[215px] snap-start text-start p-3.5 rounded-2xl border transition-all shrink-0 space-y-2 ${
                        selected
                          ? 'border-[#14285A] bg-[#14285A] text-[#FBF7EF] dark:border-[#E8833A] dark:bg-slate-800 shadow-md'
                          : 'border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 text-[#0E1B3D] dark:text-slate-100 hover:border-[#14285A]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold truncate">
                          #{t.number} · {isEn ? t.nameEn : t.nameAr}
                        </span>
                        <span className="inline-flex items-center gap-1 shrink-0">
                          {dots.map((hex, i) => (
                            <span
                              key={`${t.id}-dot-${i}`}
                              className="w-2.5 h-2.5 rounded-full border border-white/40"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                      </div>
                      <p
                        className={`text-[11px] line-clamp-2 ${
                          selected ? 'text-[#F3EBDD]/90' : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {isEn ? t.descriptionEn : t.descriptionAr}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Selected Theme Live Preview Frame */}
              {activeStripTheme && (
                <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#F3EBDD]/80 dark:bg-slate-900 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-5 space-y-3">
                    <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#E8833A]">
                      <span>#{activeStripTheme.number}</span>
                      <span>·</span>
                      <span>{activeStripTheme.isDark ? (isEn ? 'Dark Signature' : 'تصميم داكن') : isEn ? 'Light Signature' : 'تصميم فاتح'}</span>
                    </div>
                    <h3 className="text-xl font-extrabold text-[#0E1B3D] dark:text-white">
                      {isEn ? activeStripTheme.nameEn : activeStripTheme.nameAr}
                    </h3>
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      {isEn ? activeStripTheme.descriptionEn : activeStripTheme.descriptionAr}
                    </p>
                    <button
                      type="button"
                      onClick={() => onPreviewTheme(activeStripTheme.id)}
                      className="px-4 py-2.5 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold inline-flex items-center gap-2"
                    >
                      <Eye className="w-4 h-4" />
                      <span>{isEn ? 'Open Full Live Menu' : 'تشغيل المنيو الكامل بهذا الثيم'}</span>
                    </button>
                  </div>
                  <div className="lg:col-span-7">
                    <ThemeMiniMockup
                      themeId={activeStripTheme.id}
                      isEn={isEn}
                      customTheme={activeStripTheme.customTheme}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 1C: Role Screens Tabs + Carousel */}
          <div className="space-y-5 pt-4 border-t border-[#E6D9C3] dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-[#E8833A] uppercase tracking-wider">
                    {isEn ? '03 · Role-Dedicated Workspaces' : 'ثالثاً · شاشة مخصصة لكل موظف في المطعم'}
                  </span>
                  {exampleBadge}
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn ? 'Every Team Member Gets Their Own Live Screen' : 'كل دور تشغيلي يعمل في شاشته المستقلة بتزامن فوري'}
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRoleIndex((i) => (i - 1 + roleScreens.length) % roleScreens.length)}
                  className="p-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800"
                  aria-label="Prev role"
                >
                  {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setRoleIndex((i) => (i + 1) % roleScreens.length)}
                  className="p-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800"
                  aria-label="Next role"
                >
                  {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {roleScreens.map((r, idx) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setRoleIndex(idx)}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition-colors ${
                    roleIndex === idx
                      ? 'bg-[#14285A] text-[#FBF7EF] border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950 dark:border-[#E8833A]'
                      : 'bg-white dark:bg-slate-900 border-[#E6D9C3] dark:border-slate-700 text-[#0E1B3D] dark:text-slate-200'
                  }`}
                >
                  {isEn ? r.en : r.ar}
                </button>
              ))}
            </div>

            <div className="p-6 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center shadow-sm">
              <div className="lg:col-span-6 space-y-4">
                <h3 className="text-xl font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn ? currentRole.titleEn : currentRole.titleAr}
                </h3>
                <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                  {(isEn ? currentRole.bulletsEn : currentRole.bulletsAr).map((b) => (
                    <li key={b} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#2F8F5B] shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-6">
                <div className="rounded-2xl border border-[#E6D9C3] dark:border-slate-700 bg-[#14285A] text-[#FBF7EF] p-5 space-y-4 shadow-lg">
                  <div className="flex items-center justify-between border-b border-white/15 pb-3 text-xs">
                    <span className="font-mono font-bold text-[#FDBA74]">{currentRole.previewHeader}</span>
                    <span className="px-2 py-0.5 rounded bg-[#2F8F5B] text-white text-[10px] font-bold">
                      LIVE SYNC
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-white/10 border border-white/15 space-y-2">
                    <div className="text-xs text-[#F3EBDD]/80">
                      {isEn ? 'Active Screen Snapshot' : 'ملخص الشاشة النشطة'}
                    </div>
                    <div className="text-base font-extrabold tabular-nums">
                      {isEn ? currentRole.metricEn : currentRole.metricAr}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* SECTION 2: 6 OPERATIONAL SHOWCASES (#F3EBDD)                     */}
      {/* ================================================================ */}
      {showCapabilities && (
        <section
          id="showcase-ops"
          className="border-t border-[#E6D9C3] dark:border-slate-800 bg-[#F3EBDD] dark:bg-[#090D16] py-14 sm:py-16"
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 space-y-8">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-[#E8833A] uppercase tracking-wider">
                  {isEn ? 'Operational Control Suite' : 'منظومة التشغيل والرقابة المالية'}
                </span>
                {exampleBadge}
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn
                  ? 'Six Interactive Operational Controls Built for Real Floor Chaos'
                  : '٦ أنظمة رقابة وتشغيل تفاعلية — جرّبها بنفسك'}
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Ops 1: Supervision & Audited Mandatory-Reason Edits */}
              <div className="lg:col-span-6 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-[#0F1624] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                    <ShieldCheck className="w-4 h-4 text-[#E8833A]" />
                    <span>{isEn ? '1. Audited Order Edits & Check Lock' : '١. الرقابة والتعديل الموثّق بسبب إلزامي'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuditReopened((v) => !v)}
                    className="px-3 py-1 rounded-lg bg-[#14285A] text-[#FBF7EF] text-[11px] font-bold"
                  >
                    {auditReopened ? (isEn ? 'Lock Check' : 'إغلاق الشيك') : isEn ? 'Simulate Reopen' : 'محاكاة فتح شيك'}
                  </button>
                </div>
                <div className="p-3.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold">CHK-4082 · {isEn ? 'Table 07' : 'طاولة ٠٧'}</span>
                    <span
                      className={`px-2 py-0.5 rounded font-bold ${
                        auditReopened
                          ? 'bg-[#E8833A]/15 text-[#B45309] dark:text-[#FDBA74]'
                          : 'bg-[#2F8F5B]/15 text-[#2F8F5B]'
                      }`}
                    >
                      {auditReopened ? (isEn ? 'Reopened (Audited)' : 'مفتوح للتعديل (مسجل)') : isEn ? 'Closed & Locked' : 'مقفل ومؤمّن'}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={auditReason}
                    onChange={(e) => setAuditReason(e.target.value)}
                    placeholder={isEn ? 'Mandatory audit reason...' : 'سبب التعديل الإلزامي...'}
                    className="w-full px-3 py-2 rounded-lg border border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF] dark:bg-slate-950 text-xs"
                  />
                </div>
              </div>

              {/* Ops 2: Roles, Permissions & Simulated Suspension */}
              <div className="lg:col-span-6 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-[#0F1624] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                    <Lock className="w-4 h-4 text-[#14285A] dark:text-[#E8833A]" />
                    <span>{isEn ? '2. Permissions & Instant Suspension' : '٢. الصلاحيات وإيقاف الموظف بسبب'}</span>
                  </div>
                  {permState.staffSuspended && (
                    <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                      {isEn ? 'Session Blocked' : 'موقوف مؤقتاً'}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setPermState((p) => ({ ...p, cashierDiscount: !p.cashierDiscount }))}
                    className={`p-2.5 rounded-xl border font-bold text-start ${
                      permState.cashierDiscount
                        ? 'bg-[#2F8F5B]/10 border-[#2F8F5B]/40 text-[#2F8F5B]'
                        : 'bg-white dark:bg-slate-900 border-[#E6D9C3] dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {isEn ? 'Instant Discount' : 'خصم فوري'}: {permState.cashierDiscount ? '✓' : '✕'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPermState((p) => ({ ...p, captainReopen: !p.captainReopen }))}
                    className={`p-2.5 rounded-xl border font-bold text-start ${
                      permState.captainReopen
                        ? 'bg-[#2F8F5B]/10 border-[#2F8F5B]/40 text-[#2F8F5B]'
                        : 'bg-white dark:bg-slate-900 border-[#E6D9C3] dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {isEn ? 'Edit Closed' : 'تعديل مغلق'}: {permState.captainReopen ? '✓' : '✕'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPermState((p) => ({ ...p, staffSuspended: !p.staffSuspended }))}
                    className={`p-2.5 rounded-xl border font-bold text-start flex items-center gap-1.5 ${
                      permState.staffSuspended
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white dark:bg-slate-900 border-[#E6D9C3] dark:border-slate-700 text-[#0E1B3D] dark:text-slate-200'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>{permState.staffSuspended ? (isEn ? 'Suspended' : 'تم الإيقاف') : isEn ? 'Suspend' : 'تجربة إيقاف'}</span>
                  </button>
                </div>
              </div>

              {/* Ops 3: Flagship Dark Card — 3-Stage Cashier Vault / Shifts */}
              <div className="lg:col-span-12 p-6 rounded-3xl bg-[#14285A] text-[#FBF7EF] border border-[#14285A] shadow-xl space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Wallet className="w-5 h-5 text-[#E8833A]" />
                    <h3 className="text-lg font-extrabold">
                      {isEn ? '3. Cashier Vault & 3-Stage Shift Closing Flow' : '٣. خزنة الكاشير ودورة إغلاق الوردية في ٣ مراحل'}
                    </h3>
                  </div>
                  <div className="flex gap-2">
                    {[
                      { s: 0 as const, ar: '١. فتح العهدة', en: '1. Float Open' },
                      { s: 1 as const, ar: '٢. التحصيل والمصروف', en: '2. Sales & Cash' },
                      { s: 2 as const, ar: '٣. التقفيل والترحيل', en: '3. Audit Handover' },
                    ].map((st) => (
                      <button
                        key={st.s}
                        type="button"
                        onClick={() => setVaultStage(st.s)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                          vaultStage === st.s
                            ? 'bg-[#E8833A] text-slate-950'
                            : 'bg-white/10 text-[#FBF7EF] hover:bg-white/20'
                        }`}
                      >
                        {isEn ? st.en : st.ar}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className={`p-4 rounded-2xl border ${vaultStage === 0 ? 'bg-white/15 border-[#E8833A]' : 'bg-white/5 border-white/10'}`}>
                    <div className="text-[#FDBA74] font-bold">{isEn ? 'Opening Drawer Float' : 'عهدة بداية الوردية'}</div>
                    <div className="text-xl font-extrabold font-mono tabular-nums mt-1">1,500 EGP</div>
                    <div className="text-[#F3EBDD]/75 mt-1">{isEn ? 'Logged with cashier signature & timestamp' : 'تُسجل باسم الكاشير ووقت البداية'}</div>
                  </div>
                  <div className={`p-4 rounded-2xl border ${vaultStage === 1 ? 'bg-white/15 border-[#E8833A]' : 'bg-white/5 border-white/10'}`}>
                    <div className="text-[#FDBA74] font-bold">{isEn ? 'Live Cash / Visa / Petty Cash' : 'النقدي والفيزا ومصروفات الدرج'}</div>
                    <div className="text-xl font-extrabold font-mono tabular-nums mt-1">+13,350 EGP</div>
                    <div className="text-[#F3EBDD]/75 mt-1">{isEn ? 'Auto-deducts drawer expenses instantly' : 'خصم فوري لأذون المصروفات من المتوقع'}</div>
                  </div>
                  <div className={`p-4 rounded-2xl border ${vaultStage === 2 ? 'bg-white/15 border-[#E8833A]' : 'bg-white/5 border-white/10'}`}>
                    <div className="text-[#FDBA74] font-bold">{isEn ? 'Blind Count & Variance Audit' : 'الجرد الأعمى وفارق الخزنة'}</div>
                    <div className="text-xl font-extrabold font-mono tabular-nums mt-1">14,850 EGP</div>
                    <div className="text-[#F3EBDD]/75 mt-1">{isEn ? 'Locked into Accountant daily ledger' : 'ترحيل فوري لتقرير المحاسب والمالك'}</div>
                  </div>
                </div>
              </div>

              {/* Ops 4: Interactive Daily Reports Matrix + Audit Log */}
              <div className="lg:col-span-6 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-[#0F1624] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                    <TrendingUp className="w-4 h-4 text-[#2F8F5B]" />
                    <span>{isEn ? '4. Clickable Shift & Daily Audit Matrix' : '٤. مصفوفة تقارير الورديات وسجل الجرد'}</span>
                  </div>
                  <div className="flex gap-1 text-[11px]">
                    {(['morning', 'evening', 'night'] as const).map((sh) => (
                      <button
                        key={sh}
                        type="button"
                        onClick={() => setSelectedReportShift(sh)}
                        className={`px-2.5 py-1 rounded-lg font-bold ${
                          selectedReportShift === sh
                            ? 'bg-[#14285A] text-[#FBF7EF]'
                            : 'bg-white dark:bg-slate-800 border border-[#E6D9C3] dark:border-slate-700'
                        }`}
                      >
                        {sh === 'morning' ? (isEn ? 'AM' : 'صباحي') : sh === 'evening' ? (isEn ? 'PM' : 'مسائي') : isEn ? 'Late' : 'ليلي'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E6D9C3] dark:border-slate-800">
                    <div className="text-[11px] text-slate-500">{isEn ? 'Total Sales' : 'المبيعات'}</div>
                    <div className="text-sm font-extrabold font-mono tabular-nums text-[#0E1B3D] dark:text-white">{shiftAuditRows.sales}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E6D9C3] dark:border-slate-800">
                    <div className="text-[11px] text-slate-500">{isEn ? 'Cash / Visa' : 'كاش / فيزا'}</div>
                    <div className="text-xs font-bold font-mono tabular-nums text-[#14285A] dark:text-[#FDBA74]">{shiftAuditRows.cash} / {shiftAuditRows.visa}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E6D9C3] dark:border-slate-800">
                    <div className="text-[11px] text-slate-500">{isEn ? 'Variance' : 'العجز/الزيادة'}</div>
                    <div className="text-sm font-extrabold font-mono tabular-nums text-[#2F8F5B]">{shiftAuditRows.variance}</div>
                  </div>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  {shiftAuditRows.noteAr}
                </div>
              </div>

              {/* Ops 5: Fast CRM Live Search + Filters */}
              <div className="lg:col-span-6 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-[#0F1624] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn ? '5. Fast Guest CRM & Preferences' : '٥. بحث العملاء السريع وسجل التفضيلات'}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-[160px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                    <input
                      type="text"
                      value={crmSearch}
                      onChange={(e) => setCrmSearch(e.target.value)}
                      placeholder={isEn ? 'Search name or mobile...' : 'ابحث بالاسم أو الهاتف...'}
                      className="w-full ps-8 pe-3 py-1.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                  {(['all', 'dine_in', 'pickup', 'delivery'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setCrmTypeFilter(t)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold ${
                        crmTypeFilter === t
                          ? 'bg-[#14285A] text-[#FBF7EF]'
                          : 'bg-white dark:bg-slate-800 border border-[#E6D9C3] dark:border-slate-700'
                      }`}
                    >
                      {t === 'all' ? (isEn ? 'All' : 'الكل') : t === 'dine_in' ? (isEn ? 'Dine-in' : 'صالة') : t === 'pickup' ? (isEn ? 'Pickup' : 'استلام') : isEn ? 'Delivery' : 'توصيل'}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5">
                  {crmSampleGuests.map((g) => (
                    <div
                      key={g.phone}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E6D9C3] dark:border-slate-800 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#0E1B3D] dark:text-white">{isEn ? g.nameEn : g.nameAr}</div>
                        <div className="text-[11px] text-slate-500 font-mono" dir="ltr">{g.phone} · {g.favAr}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-[#E8833A]/15 text-[#B45309] dark:text-[#FDBA74] font-mono font-bold tabular-nums">
                        {g.orders}x
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Ops 6: Interactive 1–5 Loyalty Stamps + Birthday Alert + Horizontal Marquee */}
              <div className="lg:col-span-12 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-[#0F1624] space-y-4 overflow-hidden">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-7 space-y-2">
                    <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                      {isEn ? '6. Interactive Loyalty Stamps (1–5) & Occasion Alerts' : '٦. بطاقة الأختام التفاعلية (١–٥) وتنبيهات أعياد الميلاد'}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {[1, 2, 3, 4, 5].map((stamp) => {
                        const filled = stamp <= loyaltyStamps;
                        return (
                          <button
                            key={stamp}
                            type="button"
                            onClick={() => setLoyaltyStamps(stamp)}
                            className={`w-10 h-10 rounded-xl border-2 font-mono font-extrabold text-xs flex items-center justify-center transition-all ${
                              filled
                                ? 'bg-[#E8833A] border-[#E8833A] text-white shadow-sm'
                                : 'bg-white dark:bg-slate-900 border-[#E6D9C3] dark:border-slate-700 text-slate-400'
                            }`}
                          >
                            {filled ? <Coffee className="w-4 h-4" /> : stamp}
                          </button>
                        );
                      })}
                      <span className="text-xs font-bold text-[#2F8F5B]">
                        {loyaltyStamps === 5
                          ? isEn
                            ? 'Reward Unlocked: Free Drink!'
                            : 'مبروك! مشروبك المجاني جاهز للاسترداد'
                          : isEn
                            ? `${5 - loyaltyStamps} visits to free reward`
                            : `متبقي ${5 - loyaltyStamps} زيارة للمكافأة`}
                      </span>
                    </div>
                  </div>

                  <div className="md:col-span-5 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E8833A]/40 flex items-center gap-3 text-xs">
                    <Cake className="w-6 h-6 text-[#E8833A] shrink-0" />
                    <div>
                      <div className="font-extrabold text-[#0E1B3D] dark:text-white">
                        {isEn ? 'Birthday Trigger Alert (48h before)' : 'تنبيه أوتوماتيكي قبل عيد الميلاد بـ ٤٨ ساعة'}
                      </div>
                      <div className="text-slate-600 dark:text-slate-400">
                        {isEn ? 'Auto-suggests VIP celebration offer via WhatsApp' : 'يرشّح عرض احتفال خاص لإرساله للعميل بضغطة زر'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Horizontal GPU Marquee Offers Strip */}
                <div className="relative overflow-hidden rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#14285A] text-[#FBF7EF] py-2.5">
                  <div className="animate-soufra-marquee flex items-center gap-8 whitespace-nowrap w-max px-4">
                    {[...marqueeOffers, ...marqueeOffers].map((offer, idx) => (
                      <span key={idx} className="inline-flex items-center gap-2 text-xs font-bold">
                        <Bell className="w-3.5 h-3.5 text-[#E8833A]" />
                        <span>{isEn ? offer.en : offer.ar}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ================================================================ */}
      {/* SECTION 3: NUMBERED FEATURES 01–07 (#FBF7EF)                     */}
      {/* ================================================================ */}
      <section
        id="features-numbered"
        className="border-t border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-[#0F1624] py-14 sm:py-16"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-[#E8833A] uppercase tracking-wider">
                  {isEn ? 'Complete Feature Index 01 – 07' : 'فهرس الإمكانات التفاعلية 01 – 07'}
                </span>
                {exampleBadge}
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Every Detail Engineered for Speed & Margin' : 'كل تفصيلة مصممة لرفع المبيعات وتقليل الأخطاء'}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {/* 01 Dynamic Menu & Modifiers */}
            <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-[#14285A] text-[#FBF7EF]">01</span>
                <span className="font-mono text-sm font-extrabold text-[#E8833A] tabular-nums">{demo01Price} EGP</span>
              </div>
              <h3 className="text-base font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Dynamic Sizes & Add-on Pricing' : 'أحجام وإضافات ذكية بتسعير لحظي'}
              </h3>
              <div className="flex gap-2 text-xs">
                {(['M', 'L'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setDemo01Size(sz)}
                    className={`px-3 py-1 rounded-lg border font-bold ${
                      demo01Size === sz ? 'bg-[#14285A] text-white border-[#14285A]' : 'border-[#E6D9C3] dark:border-slate-700'
                    }`}
                  >
                    {sz === 'M' ? (isEn ? 'Medium' : 'وسط') : isEn ? 'Large' : 'كبير'}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setDemo01Sauce((v) => !v)}
                  className={`px-3 py-1 rounded-lg border font-bold ${
                    demo01Sauce ? 'bg-[#E8833A] text-white border-[#E8833A]' : 'border-[#E6D9C3] dark:border-slate-700'
                  }`}
                >
                  {isEn ? '+ Truffle (+35)' : '+ ترافل (+٣٥)'}
                </button>
              </div>
            </div>

            {/* 02 Interactive Table Status Grid */}
            <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-[#14285A] text-[#FBF7EF]">02</span>
                <span className="text-[11px] text-slate-500">{isEn ? 'Tap table to cycle status' : 'اضغط لتبديل حالة الطاولة'}</span>
              </div>
              <h3 className="text-base font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Live Hall & Table Matrix' : 'خريطة الصالات والطاولات المباشرة'}
              </h3>
              <div className="grid grid-cols-3 gap-2">
                {demo02Tables.map((st, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setDemo02Tables((prev) =>
                        prev.map((x, i) =>
                          i === idx ? (x === 'empty' ? 'occupied' : x === 'occupied' ? 'bill' : 'empty') : x,
                        ),
                      )
                    }
                    className={`py-2 px-2 rounded-xl border text-[11px] font-bold tabular-nums ${
                      st === 'empty'
                        ? 'bg-[#2F8F5B]/10 border-[#2F8F5B]/40 text-[#2F8F5B]'
                        : st === 'occupied'
                          ? 'bg-[#14285A] border-[#14285A] text-white'
                          : 'bg-[#E8833A] border-[#E8833A] text-white'
                    }`}
                  >
                    T-{idx + 1} · {st === 'empty' ? (isEn ? 'Free' : 'متاحة') : st === 'occupied' ? (isEn ? 'Busy' : 'مشغولة') : isEn ? 'Bill' : 'شيك'}
                  </button>
                ))}
              </div>
            </div>

            {/* 03 Kitchen Prep Flow Stages */}
            <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-[#14285A] text-[#FBF7EF]">03</span>
                <Flame className="w-4 h-4 text-[#E8833A]" />
              </div>
              <h3 className="text-base font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Station-by-Station Kitchen KDS' : 'متابعة تحضير كل صنف بالمطبخ'}
              </h3>
              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                {(['pending', 'preparing', 'ready'] as const).map((stage) => (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => setDemo03Stage(stage)}
                    className={`py-2 px-2 rounded-xl border font-bold ${
                      demo03Stage === stage
                        ? stage === 'ready'
                          ? 'bg-[#2F8F5B] text-white border-[#2F8F5B]'
                          : 'bg-[#E8833A] text-white border-[#E8833A]'
                        : 'border-[#E6D9C3] dark:border-slate-700'
                    }`}
                  >
                    {stage === 'pending' ? (isEn ? 'Queued' : 'انتظار') : stage === 'preparing' ? (isEn ? 'Cooking' : 'تجهيز') : isEn ? 'Ready!' : 'جاهز ✓'}
                  </button>
                ))}
              </div>
            </div>

            {/* 04 Margin & Cost Bars */}
            <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-[#14285A] text-[#FBF7EF]">04</span>
                <span className="text-xs font-bold text-[#2F8F5B] font-mono tabular-nums">68% MARGIN</span>
              </div>
              <h3 className="text-base font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Profit Margin & Top Sellers' : 'مؤشرات الربحية والأطباق الأكثر مبيعاً'}
              </h3>
              <div className="space-y-2 text-[11px]">
                <div>
                  <div className="flex justify-between font-bold mb-1">
                    <span>{isEn ? 'Specialty Beverages' : 'المشروبات المختصة'}</span>
                    <span className="font-mono tabular-nums">78%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F3EBDD] dark:bg-slate-800 overflow-hidden">
                    <div className="h-full w-[78%] bg-[#2F8F5B] rounded-full" />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between font-bold mb-1">
                    <span>{isEn ? 'Signature Grills' : 'المشويات المميزة'}</span>
                    <span className="font-mono tabular-nums">64%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F3EBDD] dark:bg-slate-800 overflow-hidden">
                    <div className="h-full w-[64%] bg-[#E8833A] rounded-full" />
                  </div>
                </div>
              </div>
            </div>

            {/* 05 Direct WhatsApp Sharing */}
            <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-[#14285A] text-[#FBF7EF]">05</span>
                <MessageCircle className="w-4 h-4 text-[#2F8F5B]" />
              </div>
              <h3 className="text-base font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Direct WhatsApp Order & Receipt Link' : 'مشاركة الطلبات والفواتير مجاناً على واتساب'}
              </h3>
              <div className="p-3 rounded-xl bg-[#EFEAE2] text-[#111B21] text-[11px] font-mono space-y-1">
                <div>*Soufra QR · Order #4089*</div>
                <div>2x Double Smash Burger — 570 EGP</div>
                <div className="text-[#075E54] font-bold">wa.me/2010... ✓ Zero API Fees</div>
              </div>
            </div>

            {/* 06 Thermal Split Station Tickets */}
            <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-[#14285A] text-[#FBF7EF]">06</span>
                <Printer className="w-4 h-4 text-[#14285A] dark:text-[#E8833A]" />
              </div>
              <h3 className="text-base font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? '58mm / 80mm Split Station Printing' : 'طباعة حرارية مفصولة حسب القسم'}
              </h3>
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div className="p-2.5 rounded-xl border border-dashed border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF] dark:bg-slate-950">
                  <div className="font-bold text-[#E8833A]">GRILL · 80mm</div>
                  <div>1x Ribeye Med</div>
                </div>
                <div className="p-2.5 rounded-xl border border-dashed border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF] dark:bg-slate-950">
                  <div className="font-bold text-[#14285A] dark:text-[#FDBA74]">BAR · 58mm</div>
                  <div>2x Iced Latte</div>
                </div>
              </div>
            </div>

            {/* 07 Multi-Branch & Staff Portals */}
            <div className="md:col-span-2 xl:col-span-3 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-[#14285A] text-[#FBF7EF]">07</span>
                  <h3 className="text-base font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn ? 'Multi-Branch Workspaces & Direct Staff Portals' : 'إدارة الفروع المتعددة وبوابات دخول الموظفين المستقلة'}
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {isEn
                    ? 'Unique facility code (RE-1001), dedicated branch menu URLs (/m/branch-slug), and custom 1–3 shifts per branch.'
                    : 'كود منشأة فريد (RE-1001)، رابط منيو خاص لكل فرع (/m/branch)، وجدول ١–٣ ورديات مستقل لكل فرع.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('staff_portal')}
                className="px-4 py-2.5 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold inline-flex items-center gap-2 shrink-0"
              >
                <UtensilsCrossed className="w-4 h-4" />
                <span>{isEn ? 'Open Staff Portal' : 'فتح بوابة الموظفين'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* SECTION 4: PRICING 08 (#F3EBDD)                                  */}
      {/* ================================================================ */}
      <section
        id="pricing-08"
        className="border-t border-[#E6D9C3] dark:border-slate-800 bg-[#F3EBDD] dark:bg-[#090D16] py-14 sm:py-16"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <div className="text-xs font-extrabold text-[#E8833A] uppercase tracking-wider">
              {isEn ? '08 · Transparent Pricing' : '08 · باقات تناسب كل حجم منشأة'}
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn ? 'Start Free, Scale Across All Branches' : 'ابدأ مجاناً وتوسّع مع فروعك بدون عمولات على الطلب'}
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {/* Tier 1 */}
            <div className="p-6 rounded-3xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-[#0F1624] flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <div className="text-xs font-extrabold text-slate-500 uppercase">
                  {isEn ? 'Starter Cafe / Bistro' : 'البداية — كافيه أو مطعم'}
                </div>
                <div className="text-3xl font-extrabold font-mono tabular-nums text-[#0E1B3D] dark:text-white">
                  {isEn ? 'Free Trial' : 'مجانية للانطلاق'}
                </div>
                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 pt-2">
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#2F8F5B]" /><span>{isEn ? '1 Branch + Unlimited Menu Items' : 'فرع واحد + أصناف غير محدودة'}</span></li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#2F8F5B]" /><span>{isEn ? 'All Interactive Menu Themes' : 'جميع ثيمات المنيو التفاعلية'}</span></li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#2F8F5B]" /><span>{isEn ? 'WhatsApp Phone Order Sharing' : 'مشاركة الطلبات عبر واتساب مجاناً'}</span></li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('register_restaurant')}
                className="w-full py-3 rounded-xl border border-[#14285A] dark:border-slate-700 text-[#14285A] dark:text-white font-extrabold text-xs hover:bg-[#14285A] hover:text-white transition-colors"
              >
                {isEn ? 'Create Free Account' : 'إنشاء حساب مجاني'}
              </button>
            </div>

            {/* Tier 2 — Highlighted Navy Flagship */}
            <div className="p-6 rounded-3xl bg-[#14285A] text-[#FBF7EF] border-2 border-[#E8833A] shadow-2xl flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#FDBA74] uppercase">
                    {isEn ? 'Pro Hospitality OS' : 'باقة التشغيل الكاملة'}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#E8833A] text-slate-950 text-[10px] font-extrabold">
                    {isEn ? 'Most Popular' : 'الأكثر اختياراً'}
                  </span>
                </div>
                <div className="text-3xl font-extrabold font-mono tabular-nums">
                  490 <span className="text-sm font-normal text-[#F3EBDD]/80">EGP / {isEn ? 'mo' : 'شهرياً'}</span>
                </div>
                <ul className="space-y-2 text-xs text-[#F3EBDD] pt-2">
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#E8833A]" /><span>{isEn ? 'Cashier Vault + Captain + Host + Accountant' : 'كاشير وخزنة + كابتن + هوست + محاسب'}</span></li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#E8833A]" /><span>{isEn ? 'Dedicated KDS Prep Stations + Thermal Print' : 'شاشات مطبخ منفصلة + طباعة حرارية 58/80'}</span></li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#E8833A]" /><span>{isEn ? 'CRM Loyalty Stamps & Audit Logs' : 'ولاء العملاء + سجل تدقيق الفواتير'}</span></li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('register_restaurant')}
                className="w-full py-3 rounded-xl bg-[#E8833A] text-slate-950 font-extrabold text-xs hover:opacity-95 transition-opacity"
              >
                {isEn ? 'Launch Pro Workspace' : 'تفعيل الباقة الاحترافية'}
              </button>
            </div>

            {/* Tier 3 */}
            <div className="p-6 rounded-3xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-[#0F1624] flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <div className="text-xs font-extrabold text-slate-500 uppercase">
                  {isEn ? 'Enterprise Chain' : 'سلاسل المطاعم والفروع المتعددة'}
                </div>
                <div className="text-3xl font-extrabold font-mono tabular-nums text-[#0E1B3D] dark:text-white">
                  {isEn ? 'Custom' : 'باقة مخصصة'}
                </div>
                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 pt-2">
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#2F8F5B]" /><span>{isEn ? 'Unlimited Branches & Custom Theme Studio' : 'فروع غير محدودة + استوديو ثيمات خاص'}</span></li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#2F8F5B]" /><span>{isEn ? 'Custom Domain Support & Priority Sync' : 'ربط الدومين الخاص ودعم فني مباشر'}</span></li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#2F8F5B]" /><span>{isEn ? 'Multi-Branch Consolidated Financial PDF' : 'تقارير مالية مجمّعة لكل الفروع PDF'}</span></li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => scrollToSection('contact-09')}
                className="w-full py-3 rounded-xl border border-[#14285A] dark:border-slate-700 text-[#14285A] dark:text-white font-extrabold text-xs hover:bg-[#14285A] hover:text-white transition-colors"
              >
                {isEn ? 'Request Chain Onboarding' : 'تواصل لتجهيز السلسلة'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* SECTION 5: CONTACT 09 & CALM FOOTER (#FBF7EF)                    */}
      {/* ================================================================ */}
      <section
        id="contact-09"
        className="border-t border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-[#0F1624] py-14 sm:py-16"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 space-y-12">
          <div className="rounded-3xl bg-[#0E1B3D] text-[#FBF7EF] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-xl">
            <div className="lg:col-span-6 space-y-4">
              <div className="text-xs font-extrabold text-[#E8833A] uppercase tracking-wider">
                {isEn ? '09 · Direct Onboarding & Support' : '09 · تواصل مباشر وتجهيز فوري'}
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold leading-snug">
                {isEn
                  ? 'Need Help Launching Your Menu or Migrating Branches?'
                  : 'جاهزون لتشغيل منشأتك وتجهيز المنيو والأقسام خلال دقائق'}
              </h2>
              <p className="text-sm text-[#F3EBDD]/80 leading-relaxed">
                {isEn
                  ? 'Fill your establishment details to compose an instant onboarding summary ready for WhatsApp or email.'
                  : 'أدخل بيانات منشأتك وسنجهز لك رسالة متكاملة للتنسيق الفوري وتشغيل التجربة الكاملة.'}
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setContactSent(true);
                window.setTimeout(() => setContactSent(false), 4000);
              }}
              className="lg:col-span-6 p-5 rounded-2xl bg-white/10 border border-white/15 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder={isEn ? 'Your Name' : 'الاسم الكريم'}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-[#E8833A]"
                />
                <input
                  type="text"
                  value={contactVenue}
                  onChange={(e) => setContactVenue(e.target.value)}
                  placeholder={isEn ? 'Restaurant / Cafe Name' : 'اسم المطعم أو الكافيه'}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-[#E8833A]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#F3EBDD]/80">{isEn ? 'Branches:' : 'عدد الفروع:'}</span>
                {['1-2', '3-5', '6+'].map((br) => (
                  <button
                    key={br}
                    type="button"
                    onClick={() => setContactBranches(br)}
                    className={`px-3 py-1 rounded-lg font-mono font-bold ${
                      contactBranches === br ? 'bg-[#E8833A] text-slate-950' : 'bg-white/10 text-white'
                    }`}
                  >
                    {br}
                  </button>
                ))}
              </div>

              <div className="p-3 rounded-xl bg-[#090D16]/60 border border-white/10 text-[11px] font-mono text-[#F3EBDD]/90">
                {isEn
                  ? `Summary: Onboarding request for "${contactVenue || 'New Venue'}" (${contactBranches} branches) by ${contactName || 'Owner'}.`
                  : `ملخص جاهز: طلب تجهيز "${contactVenue || 'منشأة جديدة'}" (${contactBranches} فروع) — المسؤول: ${contactName || 'صاحب المنشأة'}.`}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#E8833A] text-slate-950 text-xs font-extrabold inline-flex items-center gap-2 hover:opacity-95"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Prepare Inquiry Summary' : 'تجهيز طلب التواصل'}</span>
                </button>
                {contactSent && (
                  <span className="text-xs font-bold text-[#FDBA74] inline-flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isEn ? 'Ready! Register now to activate immediately.' : 'تم التجهيز! يمكنك التسجيل والتفعيل فوراً.'}</span>
                  </span>
                )}
              </div>
            </form>
          </div>

          {/* Calm Footer */}
          <footer className="pt-8 border-t border-[#E6D9C3] dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2.5">
              <img
                src={brandLogo}
                alt="Soufra QR"
                loading="lazy"
                decoding="async"
                className="w-8 h-8 rounded-lg object-cover border border-[#E6D9C3] dark:border-slate-700"
              />
              <span className="font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Soufra QR' : 'سفرة QR'}
              </span>
              <span>· {isEn ? 'Smart Hospitality & Digital Menu Platform' : 'منظومة الضيافة والمنيو الرقمي المتكاملة'}</span>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <button type="button" onClick={() => onNavigate('menu')} className="hover:text-[#14285A] dark:hover:text-white font-semibold">
                {isEn ? 'Live Menu' : 'المنيو المباشر'}
              </button>
              <button type="button" onClick={() => onOpenAuth('staff_portal')} className="hover:text-[#14285A] dark:hover:text-white font-semibold">
                {isEn ? 'Staff Portal' : 'دخول الموظفين'}
              </button>
              <button type="button" onClick={() => onOpenAuth('signin')} className="hover:text-[#14285A] dark:hover:text-white font-semibold">
                {isEn ? 'Owner Sign In' : 'دخول الملاك'}
              </button>
            </div>
          </footer>
        </div>
      </section>
    </div>
  );
}
