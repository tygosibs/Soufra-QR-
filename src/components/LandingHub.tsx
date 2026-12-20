import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bell,
  Cake,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Copy,
  CreditCard,
  Eye,
  Flame,
  Focus,
  Gift,
  Home,
  Languages,
  Layers,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  MessageCircle,
  Moon,
  Pause,
  Play,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  Tag,
  TrendingUp,
  UserCheck,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { DEFAULT_SOUFRA_BACKDROP } from '../data/landingBackdrops';
import { DEFAULT_LANDING_STUDIO } from '../data/landingSkins';
import { buildBilingualFontCssVars } from '../data/typographyCatalog';
import { resolvePolaritySafeThemeColors } from '../lib/contrastGuard';
import { parseMediaSource } from '../lib/mediaEmbed';
import { ThemeCategory, ThemeId } from '../types/soufra';
import { SmartMediaFrame } from './SmartMediaFrame';
import { ThemeMiniMockup } from './menu/ThemeMiniMockup';
import { MainRoute } from './TopNav';

interface LandingHubProps {
  onNavigate: (route: MainRoute) => void;
  onPreviewTheme: (themeId: ThemeId) => void;
  onOpenAuth: (mode?: 'signin' | 'register_restaurant' | 'staff_portal') => void;
  drawerOpen?: boolean;
  onCloseDrawer?: () => void;
  onScrollSpyChange?: (progressPct: number, activeLabel: string) => void;
}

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

interface LandingModuleEntry {
  key: string;
  domId: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  bgTint?: 'sand' | 'ivory';
  backgroundImageUrl?: string;
  backgroundOpacity?: number;
}

interface AccordionSectionShellProps {
  indexNum: string;
  domId: string;
  title: string;
  subtitle: string;
  isOpen: boolean;
  onToggle: () => void;
  bgTint?: 'sand' | 'ivory';
  backgroundImageUrl?: string;
  backgroundOpacity?: number;
  children: React.ReactNode;
}

function AccordionSectionShell({
  indexNum,
  domId,
  title,
  subtitle,
  isOpen,
  onToggle,
  bgTint = 'ivory',
  backgroundImageUrl,
  backgroundOpacity = 18,
  children,
}: AccordionSectionShellProps) {
  const clampedOpacity = Math.min(100, Math.max(0, backgroundOpacity ?? 18)) / 100;
  return (
    <section
      id={domId}
      className={`relative overflow-hidden scroll-mt-20 border-t border-[#E6D9C3] dark:border-slate-800 transition-colors ${
        bgTint === 'sand'
          ? 'bg-[#F3EBDD] dark:bg-[#090D16]'
          : 'bg-[#FBF7EF] dark:bg-[#0F1624]'
      }`}
    >
      {/* Layer 1: Optional Translucent Background Image (Always Beneath Text & Cards) */}
      {backgroundImageUrl && backgroundImageUrl.trim() && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 select-none overflow-hidden"
        >
          <img
            src={backgroundImageUrl}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            style={{ opacity: clampedOpacity }}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Layer 2: Crisp Foreground Typography & Interactive Controls */}
      <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-8 rouh-reveal">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          className="w-full flex items-center justify-between gap-4 text-start group py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8833A] rounded-xl"
        >
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <span className="font-mono text-xs sm:text-sm font-extrabold px-2.5 py-1 rounded-lg bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 tabular-nums shrink-0 soufra-accent-cta">
              {indexNum}
            </span>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-2xl font-extrabold text-[#0E1B3D] dark:text-white group-hover:text-[#14285A] dark:group-hover:text-[#FDBA74] transition-colors soufra-ink-heading">
                {title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2 soufra-ink-body">
                {subtitle}
              </p>
            </div>
          </div>

          <span
            className={`w-9 h-9 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-[#14285A] dark:text-[#E8833A] shrink-0 transition-transform duration-200 ${
              isOpen ? 'rotate-180' : 'rotate-0'
            }`}
          >
            <ChevronDown className="w-4 h-4" />
          </span>
        </button>

        {isOpen && <div className="pt-6 space-y-6 animate-hero-fade-up">{children}</div>}
      </div>
    </section>
  );
}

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
    darkMode,
    toggleLang,
    toggleDarkMode,
    platformConfig,
    allThemes,
    isAuthenticated,
    isSuperAdmin,
    authEmail,
    signOutSupabase,
  } = useApp();
  const [drawerGearOpen, setDrawerGearOpen] = useState(false);

  const isEn = lang === 'en';
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const brandLogo =
    platformConfig.platformLogoUrl || '/assets/aistudio/soufra_QR_logo_218efa08.png';
  const sanforMascotImg = '/assets/aistudio/sanfor_menu_992200af.png';

  const visibleThemes = useMemo(
    () => allThemes.filter((t) => !platformConfig.disabledThemes.includes(t.id)),
    [allThemes, platformConfig.disabledThemes],
  );
  const displayThemes = visibleThemes.length > 0 ? visibleThemes : allThemes;

  // Dynamic Super Admin Offers & Custom Sections
  const activeLandingOffers = useMemo(
    () => (platformConfig.landingOffers || []).filter((o) => o.isActive),
    [platformConfig.landingOffers],
  );
  const showOffersModule =
    Boolean(platformConfig.showLandingOffers ?? true) && activeLandingOffers.length > 0;

  const visibleCustomSections = useMemo(
    () => (platformConfig.landingCustomSections || []).filter((c) => c.visible),
    [platformConfig.landingCustomSections],
  );

  // Check section visibility overrides from SuperAdmin landingSections
  const isSectionVisible = (id: string) =>
    platformConfig.landingSections.find((s) => s.id === id)?.visible ?? true;

  const getCustomLabel = (id: string, defaultAr: string, defaultEn: string) => {
    const found = platformConfig.landingSections.find((s) => s.id === id);
    if (!found) {
      return {
        ar: defaultAr,
        en: defaultEn,
        backgroundImageUrl: '',
        backgroundOpacity: 18,
      };
    }
    return {
      ar: found.labelAr || defaultAr,
      en: found.labelEn || defaultEn,
      backgroundImageUrl: found.backgroundImageUrl || '',
      backgroundOpacity: found.backgroundOpacity ?? 18,
    };
  };

  // Continuous, dynamically numbered modules list (ZERO skipped numbers!)
  const activeModules: LandingModuleEntry[] = useMemo(() => {
    const list: LandingModuleEntry[] = [];

    if (showOffersModule) {
      const lbl = getCustomLabel('offers', 'عروض إطلاق المطاعم', 'Launch Offers for Venues');
      list.push({
        key: 'offers',
        domId: 'landing-offers',
        titleAr: lbl.ar,
        titleEn: lbl.en,
        subtitleAr: 'باقات ترحيبية وأكواد خصم حصرية لأصحاب المطاعم والكافيهات عند التفعيل',
        subtitleEn: 'Active launch discounts and promo codes for venues subscribing today',
        bgTint: 'ivory',
        backgroundImageUrl: lbl.backgroundImageUrl,
        backgroundOpacity: lbl.backgroundOpacity,
      });
    }

    if (isSectionVisible('journey')) {
      const lbl = getCustomLabel(
        'journey',
        'رحلة العميل التفاعلية والمنيو المصغر',
        'Guest QR Experience & Live Customizer',
      );
      list.push({
        key: 'journey',
        domId: 'landing-journey',
        titleAr: lbl.ar,
        titleEn: lbl.en,
        subtitleAr: 'مسح الكود على الطاولة، اختيار الإضافات بتسعير لحظي، ونداء الكابتن والشيك',
        subtitleEn: 'Table scan, live modifier pricing, waiter alerts, and instant bill calls',
        bgTint: list.length % 2 === 0 ? 'ivory' : 'sand',
        backgroundImageUrl: lbl.backgroundImageUrl,
        backgroundOpacity: lbl.backgroundOpacity,
      });
    }

    if (isSectionVisible('themes')) {
      const lbl = getCustomLabel(
        'themes',
        `معرض ثيمات المنيو الكاملة (${displayThemes.length})`,
        `Menu Themes Gallery (${displayThemes.length})`,
      );
      list.push({
        key: 'themes',
        domId: 'landing-themes',
        titleAr: lbl.ar,
        titleEn: lbl.en,
        subtitleAr:
          'جميع الثيمات الفعلية ظاهرة أمامك بوضوح للمعاينة المباشرة — مع حرية تخصيص مطعمك بالكامل',
        subtitleEn:
          'Every interactive menu theme displayed clearly for instant live preview',
        bgTint: list.length % 2 === 0 ? 'ivory' : 'sand',
        backgroundImageUrl: lbl.backgroundImageUrl,
        backgroundOpacity: lbl.backgroundOpacity,
      });
    }

    if (isSectionVisible('roles')) {
      const lbl = getCustomLabel(
        'roles',
        'شاشات فريق العمل المستقلة (كابتن · كاشير · مطبخ)',
        'Dedicated Team Workspaces',
      );
      list.push({
        key: 'roles',
        domId: 'landing-roles',
        titleAr: lbl.ar,
        titleEn: lbl.en,
        subtitleAr: 'كل موظف يعمل على شاشته المخصصة بصلاحيات محددة ومزامنة سحابية فورية',
        subtitleEn: 'Each operational role runs in an isolated, real-time synced workspace',
        bgTint: list.length % 2 === 0 ? 'ivory' : 'sand',
        backgroundImageUrl: lbl.backgroundImageUrl,
        backgroundOpacity: lbl.backgroundOpacity,
      });
    }

    if (isSectionVisible('capabilities')) {
      const lbl = getCustomLabel(
        'ops',
        'منظومة التشغيل، خزنة الكاشير، والولاء',
        'Cashier Vault, Audits & CRM Loyalty',
      );
      list.push({
        key: 'ops',
        domId: 'landing-ops',
        titleAr: lbl.ar,
        titleEn: lbl.en,
        subtitleAr: '٦ أدوات تشغيل ورقابة تفاعلية: فواتير موثقة، صلاحيات، عهدة الدرج، والولاء',
        subtitleEn: 'Interactive operational controls for drawer audits, permissions, and CRM',
        bgTint: list.length % 2 === 0 ? 'ivory' : 'sand',
        backgroundImageUrl: lbl.backgroundImageUrl,
        backgroundOpacity: lbl.backgroundOpacity,
      });

      const capLbl = getCustomLabel(
        'capabilities',
        'فهرس الإمكانات التفاعلية المتقدمة',
        'Core Operational Capabilities',
      );
      list.push({
        key: 'capabilities',
        domId: 'landing-capabilities',
        titleAr: capLbl.ar,
        titleEn: capLbl.en,
        subtitleAr: 'التسعير الذكي، خريطة الصالات، محطات المطبخ، الطباعة الحرارية 58/80mm، والفروع',
        subtitleEn: 'Modifiers, live table map, KDS prep stations, thermal split printing, and branches',
        bgTint: list.length % 2 === 0 ? 'ivory' : 'sand',
        backgroundImageUrl: capLbl.backgroundImageUrl,
        backgroundOpacity: capLbl.backgroundOpacity,
      });
    }

    visibleCustomSections.forEach((customSec, idx) => {
      list.push({
        key: `custom_${customSec.id}`,
        domId: `landing-custom-${customSec.id}`,
        titleAr: customSec.navLabelAr || customSec.titleAr,
        titleEn: customSec.navLabelEn || customSec.titleEn,
        subtitleAr: customSec.titleAr,
        subtitleEn: customSec.titleEn,
        bgTint: (list.length + idx) % 2 === 0 ? 'ivory' : 'sand',
        backgroundImageUrl: customSec.backgroundImageUrl,
        backgroundOpacity: customSec.backgroundOpacity,
      });
    });

    if (isSectionVisible('pricing')) {
      const lbl = getCustomLabel('pricing', 'الباقات والأسعار', 'Pricing Plans');
      list.push({
        key: 'pricing',
        domId: 'landing-pricing',
        titleAr: lbl.ar,
        titleEn: lbl.en,
        subtitleAr: 'ابدأ التجربة مجاناً بدون عمولات على الطلبات وتوسع لجميع فروعك',
        subtitleEn: 'Zero commission per order — start free and scale across every branch',
        bgTint: list.length % 2 === 0 ? 'ivory' : 'sand',
        backgroundImageUrl: lbl.backgroundImageUrl,
        backgroundOpacity: lbl.backgroundOpacity,
      });
    }

    if (isSectionVisible('contact')) {
      const lbl = getCustomLabel('contact', 'تواصل معنا وتجهيز المنشأة', 'Contact & Onboarding');
      list.push({
        key: 'contact',
        domId: 'landing-contact',
        titleAr: lbl.ar,
        titleEn: lbl.en,
        subtitleAr: 'أرسل بيانات منشأتك لبدء التفعيل السريع أو طلب استشارة مباشرة',
        subtitleEn: 'Submit your venue info to prepare instant onboarding',
        bgTint: list.length % 2 === 0 ? 'ivory' : 'sand',
        backgroundImageUrl: lbl.backgroundImageUrl,
        backgroundOpacity: lbl.backgroundOpacity,
      });
    }

    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    showOffersModule,
    visibleCustomSections,
    displayThemes.length,
    platformConfig.landingSections,
  ]);

  // Accordion state: ALL OPEN initially by default + optional Single-Open Focus Mode
  const [focusSingleOpen, setFocusSingleOpen] = useState(false);
  const [openKeys, setOpenKeys] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    activeModules.forEach((m) => {
      initial[m.key] = true;
    });
    return initial;
  });

  // Ensure newly added custom sections default to open
  useEffect(() => {
    setOpenKeys((prev) => {
      const next = { ...prev };
      let changed = false;
      activeModules.forEach((m) => {
        if (next[m.key] === undefined) {
          next[m.key] = !focusSingleOpen;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [activeModules, focusSingleOpen]);

  const toggleSectionOpen = (key: string) => {
    setOpenKeys((prev) => {
      const currentlyOpen = prev[key] ?? true;
      if (focusSingleOpen) {
        const nextState: Record<string, boolean> = {};
        activeModules.forEach((m) => {
          nextState[m.key] = m.key === key ? !currentlyOpen : false;
        });
        return nextState;
      }
      return { ...prev, [key]: !currentlyOpen };
    });
  };

  const expandAllSections = () => {
    setFocusSingleOpen(false);
    const next: Record<string, boolean> = {};
    activeModules.forEach((m) => {
      next[m.key] = true;
    });
    setOpenKeys(next);
  };

  const collapseAllSections = () => {
    const next: Record<string, boolean> = {};
    activeModules.forEach((m) => {
      next[m.key] = false;
    });
    setOpenKeys(next);
  };

  const [activeSectionId, setActiveSectionId] = useState<string>('hero');
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [copiedCode, setCopiedCode] = useState('');
  const [splashDismissed, setSplashDismissed] = useState(false);
  const [splashCodeCopied, setSplashCodeCopied] = useState(false);

  const heroMedia = platformConfig.heroMedia || { mode: 'default_sanfor' as const };
  const landingSplash = platformConfig.landingSplashOffer;
  const parsedHeroVideo = useMemo(
    () =>
      heroMedia.mode === 'video' && heroMedia.videoUrl
        ? parseMediaSource(heroMedia.videoUrl, heroMedia.aspectPreset || 'auto', 'video')
        : null,
    [heroMedia.mode, heroMedia.videoUrl, heroMedia.aspectPreset],
  );
  const isHeroVideoPortrait =
    parsedHeroVideo?.resolvedAspect === '9:16' || parsedHeroVideo?.resolvedAspect === '4:5';

  // Hero instant 4-palette switcher + Live Cashier POS Simulator
  const [heroPresetIdx, setHeroPresetIdx] = useState(0);
  const activeHeroPreset = HERO_PRESET_PALETTES[heroPresetIdx] || HERO_PRESET_PALETTES[0];

  const [simCart, setSimCart] = useState<Array<{ id: string; ar: string; en: string; price: number; qty: number }>>([
    { id: 'sim_burger', ar: 'دبل سماش برجر', en: 'Double Smash Burger', price: 245, qty: 1 },
    { id: 'sim_latte', ar: 'سبانيش لاتيه بارد', en: 'Iced Spanish Latte', price: 95, qty: 1 },
  ]);
  const [simMethod, setSimMethod] = useState<'cash' | 'visa'>('cash');
  const [simSettledNote, setSimSettledNote] = useState('');
  const [simDrawerBalance, setSimDrawerBalance] = useState(14850);

  const simCatalog = [
    { id: 'sim_burger', ar: 'سماش برجر', en: 'Smash Burger', price: 245 },
    { id: 'sim_latte', ar: 'لاتيه بارد', en: 'Iced Latte', price: 95 },
    { id: 'sim_kunafa', ar: 'كنافة كريمة', en: 'Cream Kunafa', price: 110 },
  ];
  const simTotal = simCart.reduce((sum, x) => sum + x.price * x.qty, 0);

  const addSimItem = (item: (typeof simCatalog)[number]) => {
    setSimSettledNote('');
    setSimCart((prev) => {
      const existing = prev.find((p) => p.id === item.id);
      if (existing) {
        return prev.map((p) => (p.id === item.id ? { ...p, qty: p.qty + 1 } : p));
      }
      return [...prev, { ...item, qty: 1 }];
    });
  };

  const handleSettleSim = () => {
    if (simTotal <= 0) return;
    if (simMethod === 'cash') {
      setSimDrawerBalance((v) => v + simTotal);
    }
    setSimSettledNote(
      isEn
        ? `Check settled (${simTotal} EGP via ${simMethod.toUpperCase()}) & 80mm receipt queued!`
        : `تم تحصيل الشيك (${simTotal} ج.م ${simMethod === 'cash' ? 'نقداً' : 'فيزا'}) وطباعة البون!`,
    );
    window.setTimeout(() => setSimSettledNote(''), 3200);
  };

  // Showcase 1: Customer Journey + Mini Menu
  const [journeyStep, setJourneyStep] = useState(0);
  const [journeyAutoPlay, setJourneyAutoPlay] = useState(true);
  const [miniLangEn, setMiniLangEn] = useState(isEn);
  const [miniTab, setMiniTab] = useState<'grills' | 'drinks'>('grills');
  const [miniExtras, setMiniExtras] = useState<{ cheese: boolean; truffle: boolean }>({
    cheese: false,
    truffle: true,
  });
  const [pricePulseKey, setPricePulseKey] = useState(0);

  // Showcase 2: Visible Theme Grid Selection + Category Filter
  const [landingThemeCatFilter, setLandingThemeCatFilter] = useState<'all' | ThemeCategory>('all');
  const [selectedThemeId, setSelectedThemeId] = useState<ThemeId>(
    displayThemes[0]?.id || 'theme-5',
  );
  const filteredLandingThemes = useMemo(
    () =>
      landingThemeCatFilter === 'all'
        ? displayThemes
        : displayThemes.filter((t) => t.category === landingThemeCatFilter),
    [displayThemes, landingThemeCatFilter],
  );
  const activeGalleryTheme =
    filteredLandingThemes.find((t) => t.id === selectedThemeId) ||
    displayThemes.find((t) => t.id === selectedThemeId) ||
    filteredLandingThemes[0] ||
    displayThemes[0];

  // Showcase 3: Role Screens Tabs
  const [roleIndex, setRoleIndex] = useState(0);

  // Operations Controls
  const [auditReopened, setAuditReopened] = useState(true);
  const [auditReason, setAuditReason] = useState('تعديل طلب بناءً على رغبة العميل');
  const [permState, setPermState] = useState({
    cashierDiscount: true,
    captainReopen: false,
    staffSuspended: false,
  });
  const [vaultStage, setVaultStage] = useState<0 | 1 | 2>(1);
  const [selectedReportShift, setSelectedReportShift] = useState<'morning' | 'evening' | 'night'>(
    'evening',
  );
  const [crmSearch, setCrmSearch] = useState('');
  const [crmTypeFilter, setCrmTypeFilter] = useState<'all' | 'dine_in' | 'pickup' | 'delivery'>(
    'all',
  );
  const [loyaltyStamps, setLoyaltyStamps] = useState(4);

  // Capabilities Interactive Cards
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

  useEffect(() => {
    setMiniLangEn(isEn);
  }, [isEn]);

  // Scroll spy + back-to-top
  useEffect(() => {
    const handleScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? (window.scrollY / docHeight) * 100 : 0;
      setShowBackToTop(window.scrollY > 420);

      let currentId = 'hero';
      let currentLabel = isEn ? 'Overview & Hero' : 'البداية والمعاينة';

      for (const mod of activeModules) {
        const el = document.getElementById(mod.domId);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= 170) {
          currentId = mod.domId;
          currentLabel = isEn ? mod.titleEn : mod.titleAr;
        }
      }
      setActiveSectionId(currentId);
      onScrollSpyChange?.(pct, currentLabel);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [activeModules, isEn, onScrollSpyChange]);

  // Close drawer on Escape
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseDrawer?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, onCloseDrawer]);

  // Auto-cycle journey showcase
  useEffect(() => {
    if (!journeyAutoPlay) return;
    const timer = window.setInterval(() => {
      setJourneyStep((s) => (s + 1) % 4);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [journeyAutoPlay]);

  // Super Admin Landing Studio Skin, 3D Hero Perspective & Scroll Motion Engine
  const studio = platformConfig.landingStudio || DEFAULT_LANDING_STUDIO;
  const customColors = useMemo(
    () => resolvePolaritySafeThemeColors(darkMode, studio.lightColors, studio.darkColors),
    [darkMode, studio.lightColors, studio.darkColors],
  );
  const typographyVars = useMemo(
    () => buildBilingualFontCssVars(studio.typography, lang),
    [studio.typography, lang],
  );
  const naturally3DEngine =
    studio.layoutEngine === 'lusion-3d' ||
    studio.layoutEngine === 'aceternity-3d' ||
    studio.layoutEngine === 'apple-scroll' ||
    studio.layoutEngine === 'cult-avant';
  const hero3DActive =
    studio.hero3DMode === '3d' || (studio.hero3DMode === 'auto' && naturally3DEngine);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [heroTilt, setHeroTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!hero3DActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setHeroTilt({ rx: Number((-y * 7).toFixed(2)), ry: Number((x * 8).toFixed(2)) });
  };

  useEffect(() => {
    const root = canvasRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>('.rouh-reveal'));
    if (targets.length === 0) return;

    if (studio.motionStyle === 'none' || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: '0px 0px -24px 0px' },
    );

    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.95) {
        el.classList.add('is-visible');
      } else {
        el.classList.remove('is-visible');
        observer.observe(el);
      }
    });

    const safetyTimer = window.setTimeout(() => {
      targets.forEach((el) => el.classList.add('is-visible'));
    }, 1200);

    return () => {
      observer.disconnect();
      window.clearTimeout(safetyTimer);
    };
  }, [studio.motionStyle, studio.skinId, openKeys]);

  const jumpToModule = (domId: string, moduleKey?: string) => {
    onCloseDrawer?.();
    if (moduleKey) {
      setOpenKeys((prev) => {
        if (focusSingleOpen) {
          const next: Record<string, boolean> = {};
          activeModules.forEach((m) => {
            next[m.key] = m.key === moduleKey;
          });
          return next;
        }
        return { ...prev, [moduleKey]: true };
      });
    }
    window.setTimeout(() => {
      document.getElementById(domId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const miniBasePrice = miniTab === 'grills' ? 285 : 95;
  const miniExtrasTotal = (miniExtras.cheese ? 35 : 0) + (miniExtras.truffle ? 45 : 0);
  const miniComputedPrice = miniBasePrice + miniExtrasTotal;
  const demo01Price = (demo01Size === 'M' ? 245 : 310) + (demo01Sauce ? 35 : 0);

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
        `Instant modifier pricing across ${displayThemes.length}+ distinct layout themes`,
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

  const marqueeOffers = [
    { ar: 'خصم ٢٠٪ للطلبات الأولى عبر QR', en: '20% Off First QR Table Order' },
    { ar: 'مشروب ترحيبي مجاني بأعياد الميلاد', en: 'Free Birthday Celebration Drink' },
    { ar: 'توصيل مجاني لعملاء الولاء VIP', en: 'Free Delivery for VIP Loyalty Tier' },
    { ar: 'باقة الغداء السريع للمجموعات', en: 'Express Business Lunch Combo' },
  ];

  const showHero = isSectionVisible('hero');

  return (
    <div
      ref={canvasRef}
      data-motion={studio.motionStyle}
      data-shine={studio.shineEffect ? 'on' : 'off'}
      data-tilt={studio.tilt3D ? 'on' : 'off'}
      data-engine={studio.layoutEngine}
      data-custom-colors={studio.useCustomColors ? 'on' : 'off'}
      data-custom-radius={studio.skinId !== 'soufra-original' || studio.cardRadiusPx !== 20 ? 'on' : 'off'}
      style={
        {
          ...typographyVars,
          '--landing-bg': customColors.bgHex,
          '--landing-card': customColors.cardHex,
          '--landing-heading': customColors.headingHex,
          '--landing-text': customColors.textHex,
          '--landing-accent': customColors.accentHex,
          '--landing-border': customColors.borderHex,
          '--landing-radius': `${studio.cardRadiusPx ?? 20}px`,
        } as React.CSSProperties
      }
      className="min-h-screen overflow-x-clip soufra-landing-canvas bg-[#F3EBDD] text-[#0E1B3D] dark:bg-[#090D16] dark:text-[#F8FAFC] transition-colors"
    >
      {/* ================================================================ */}
      {/* CLEAN FEATURE-FOCUSED SIDEBAR DRAWER (NO LOGIN/THEME CLUTTER)     */}
      {/* ================================================================ */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex" aria-modal="true" role="dialog">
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
                  className="w-10 h-10 object-contain bg-transparent shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white truncate">
                    {isEn ? 'Soufra QR Index' : 'فهرس إمكانات سفرة QR'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {isEn ? 'Tap any module to open & jump' : 'اضغط على أي ميزة لفتحها والانتقال فوراً'}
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
              <button
                type="button"
                onClick={() => jumpToModule('hero')}
                className={`w-full text-start px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 transition-colors ${
                  activeSectionId === 'hero'
                    ? 'bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950'
                    : 'text-[#0E1B3D] dark:text-slate-200 hover:bg-[#F3EBDD] dark:hover:bg-slate-800'
                }`}
              >
                <span className="font-mono text-[11px] font-extrabold opacity-75">00</span>
                <span className="truncate">{isEn ? 'Overview & Live Simulator' : 'البداية والمحاكاة الفورية'}</span>
              </button>

              {activeModules.map((mod, idx) => {
                const num = String(idx + 1).padStart(2, '0');
                const active = activeSectionId === mod.domId;
                return (
                  <button
                    key={mod.key}
                    type="button"
                    onClick={() => jumpToModule(mod.domId, mod.key)}
                    className={`w-full text-start px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 transition-colors ${
                      active
                        ? 'bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 shadow-sm'
                        : 'text-[#0E1B3D] dark:text-slate-200 hover:bg-[#F3EBDD] dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-mono text-[11px] font-extrabold opacity-80 tabular-nums shrink-0">
                      {num}
                    </span>
                    <span className="whitespace-normal break-words leading-snug">
                      {isEn ? mod.titleEn : mod.titleAr}
                    </span>
                  </button>
                );
              })}
            </nav>

            <div className="p-3.5 border-t border-[#E6D9C3] dark:border-slate-800 bg-[#F3EBDD]/80 dark:bg-slate-900/90 space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => jumpToModule('hero')}
                  className="py-2 px-2.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E1B3D] dark:text-slate-100 text-[11px] font-bold flex items-center justify-center gap-1 hover:bg-[#FBF7EF]"
                >
                  <ArrowUp className="w-3.5 h-3.5 text-[#E8833A]" />
                  <span>{isEn ? 'Top' : 'الأعلى'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseDrawer?.();
                    onNavigate('landing');
                  }}
                  className="py-2 px-2.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E1B3D] dark:text-slate-100 text-[11px] font-bold flex items-center justify-center gap-1 hover:bg-[#FBF7EF]"
                >
                  <Home className="w-3.5 h-3.5 text-[#14285A] dark:text-[#E8833A]" />
                  <span>{isEn ? 'TYGOS Hub' : 'منصة TYGOS'}</span>
                </button>
              </div>

              <div className="rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setDrawerGearOpen((v) => !v)}
                  className="w-full p-2.5 flex items-center justify-between gap-2 text-start hover:bg-[#F3EBDD]/50 dark:hover:bg-slate-900"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-[#14285A] text-[#FDBA74] flex items-center justify-center shrink-0">
                      <Settings className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-extrabold text-[#0E1B3D] dark:text-white truncate">
                        {isEn ? 'Account & Settings' : 'حسابي والإعدادات'}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate" dir="ltr">
                        {isAuthenticated
                          ? authEmail || (isSuperAdmin ? 'Super Admin' : 'Owner')
                          : isEn
                            ? 'Sign In / Preferences'
                            : 'دخول الحساب والتفضيلات'}
                      </div>
                    </div>
                  </div>
                  <ArrowIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>

                {drawerGearOpen && (
                  <div className="px-2 pb-2 pt-1.5 border-t border-[#E6D9C3] dark:border-slate-800 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={toggleLang}
                      className="py-1.5 px-2 rounded-lg border border-[#E6D9C3] dark:border-slate-700 text-[11px] font-bold text-[#0E1B3D] dark:text-white"
                    >
                      {isEn ? 'العربية' : 'English'}
                    </button>
                    <button
                      type="button"
                      onClick={toggleDarkMode}
                      className="py-1.5 px-2 rounded-lg border border-[#E6D9C3] dark:border-slate-700 text-[11px] font-bold text-[#0E1B3D] dark:text-white inline-flex items-center justify-center gap-1"
                    >
                      {darkMode ? <Sun className="w-3 h-3 text-[#E8833A]" /> : <Moon className="w-3 h-3" />}
                      <span>{darkMode ? (isEn ? 'Light' : 'فاتح') : isEn ? 'Dark' : 'داكن'}</span>
                    </button>
                  </div>
                )}
              </div>

              {isAuthenticated ? (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onCloseDrawer?.();
                      onNavigate(isSuperAdmin ? 'superadmin' : 'admin');
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    <span>
                      {isSuperAdmin
                        ? isEn
                          ? 'Open Super Admin'
                          : 'لوحة السوبر أدمن'
                        : isEn
                          ? 'My Dashboard'
                          : 'لوحة مطعمي'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCloseDrawer?.();
                      void signOutSupabase();
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-rose-600 text-white hover:bg-rose-700 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Sign Out' : 'تسجيل الخروج'}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onCloseDrawer?.();
                      onOpenAuth('register_restaurant');
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5"
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Register Establishment' : 'تسجيل منشأة جديدة'}</span>
                  </button>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onCloseDrawer?.();
                        onOpenAuth('signin');
                      }}
                      className="py-1.5 px-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold text-[#0E1B3D] dark:text-white flex items-center justify-center gap-1"
                    >
                      <LogIn className="w-3 h-3 text-[#E8833A]" />
                      <span>{isEn ? 'Sign In' : 'دخول'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onCloseDrawer?.();
                        onOpenAuth('staff_portal');
                      }}
                      className="py-1.5 px-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold text-[#0E1B3D] dark:text-white flex items-center justify-center gap-1"
                    >
                      <UserCheck className="w-3 h-3 text-[#2F8F5B]" />
                      <span>{isEn ? 'Staff' : 'الموظفين'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* ================================================================ */}
      {/* FULL-SCREEN ENTRY PROMOTIONAL SPLASH (SUPER ADMIN CONTROLLED)    */}
      {/* ================================================================ */}
      {landingSplash?.enabled && !splashDismissed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#090D16]/85 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl border border-[#E8833A]/50 bg-[#0E1B3D] text-[#FBF7EF] shadow-2xl">
            {/* Layer 1: Optional Background Image with Opacity */}
            {landingSplash.backgroundImageUrl && landingSplash.backgroundImageUrl.trim() && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-3xl select-none"
              >
                <img
                  src={landingSplash.backgroundImageUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  style={{
                    opacity: Math.min(100, Math.max(0, landingSplash.backgroundOpacity ?? 24)) / 100,
                  }}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* Layer 2: Splash Content & Close / Claim Gift CTA */}
            <div className="relative z-10 p-6 sm:p-8 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#E8833A] text-slate-950 text-xs font-extrabold shadow-sm">
                  <Gift className="w-4 h-4" />
                  <span>{isEn ? landingSplash.badgeEn : landingSplash.badgeAr}</span>
                </span>

                <button
                  type="button"
                  onClick={() => setSplashDismissed(true)}
                  aria-label={isEn ? 'Close offer' : 'إغلاق العرض'}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <h2
                  className="text-xl sm:text-3xl font-extrabold leading-snug text-white"
                  style={{ textWrap: 'balance' }}
                >
                  {isEn ? landingSplash.titleEn : landingSplash.titleAr}
                </h2>
                {(landingSplash.subtitleAr || landingSplash.subtitleEn) && (
                  <p className="text-xs sm:text-sm text-[#F3EBDD]/85 leading-relaxed">
                    {isEn ? landingSplash.subtitleEn : landingSplash.subtitleAr}
                  </p>
                )}
              </div>

              {landingSplash.videoUrl && landingSplash.videoUrl.trim() && (
                <SmartMediaFrame
                  url={landingSplash.videoUrl}
                  kindHint="video"
                  aspectPreset={landingSplash.aspectPreset || 'auto'}
                  stagedDelayMs={160}
                  lazyOnVisible={false}
                  title={isEn ? landingSplash.titleEn : landingSplash.titleAr}
                  isEn={isEn}
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/15">
                {landingSplash.promoCode ? (
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        void navigator.clipboard.writeText(landingSplash.promoCode || '');
                        setSplashCodeCopied(true);
                        window.setTimeout(() => setSplashCodeCopied(false), 2000);
                      } catch {
                        // ignore
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 font-mono text-xs font-bold text-[#FDBA74] inline-flex items-center gap-2"
                  >
                    <Tag className="w-3.5 h-3.5" />
                    <span>{landingSplash.promoCode}</span>
                    {splashCodeCopied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSplashDismissed(true)}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-[#F3EBDD]"
                  >
                    {isEn ? 'Browse Site' : 'تصفح المنصة'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSplashDismissed(true);
                      if (landingSplash.targetAction === 'menu') onNavigate('menu');
                      else if (landingSplash.targetAction === 'contact')
                        jumpToModule('landing-contact', 'contact');
                      else onOpenAuth('register_restaurant');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-[#E8833A] hover:opacity-95 text-slate-950 text-xs font-extrabold inline-flex items-center gap-2 shadow-lg"
                  >
                    <Gift className="w-4 h-4" />
                    <span>{isEn ? landingSplash.ctaEn : landingSplash.ctaAr}</span>
                    <ArrowIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* HERO SECTION WITH TRANSLUCENT BACKDROP & DYNAMIC MEDIA SLOT      */}
      {/* ================================================================ */}
      {showHero && (
        <section
          id="hero"
          className="relative overflow-hidden bg-[#F3EBDD] dark:bg-[#090D16] py-8 sm:py-12"
        >
          {/* Layer 1: Translucent Hospitality Backdrop (Admin Custom or Default Editorial Backdrop) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
          >
            <img
              src={
                platformConfig.heroBackgroundImageUrl &&
                platformConfig.heroBackgroundImageUrl.trim()
                  ? platformConfig.heroBackgroundImageUrl
                  : DEFAULT_SOUFRA_BACKDROP
              }
              alt=""
              referrerPolicy="no-referrer"
              style={{
                opacity:
                  Math.min(100, Math.max(0, platformConfig.heroBackgroundOpacity ?? 18)) / 100,
              }}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#F3EBDD]/60 via-transparent to-[#F3EBDD]/90 dark:from-[#090D16]/75 dark:via-transparent dark:to-[#090D16]/90" />
          </div>

          <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left/Start Column: Rich Readable Copy + Dynamic Media Slot */}
              <div className="lg:col-span-6 space-y-5 animate-hero-fade-up">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#14285A] dark:text-[#FDBA74]">
                    {isEn
                      ? 'Hospitality Operating System · Live Cloud Sync · Cloudflare Edge'
                      : 'منظومة الضيافة الرقمية · مزامنة لحظية شاملة · سرعة فائقة'}
                  </div>

                  {landingSplash?.enabled && splashDismissed && (
                    <button
                      type="button"
                      onClick={() => setSplashDismissed(false)}
                      className="px-2.5 py-1 rounded-lg bg-[#E8833A] text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-sm hover:opacity-95"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>{isEn ? landingSplash.badgeEn : landingSplash.badgeAr}</span>
                    </button>
                  )}
                </div>

                <h1
                  className="text-2xl sm:text-3xl lg:text-[2.35rem] font-extrabold tracking-tight text-[#0E1B3D] dark:text-white leading-[1.24] soufra-ink-heading"
                  style={{ textWrap: 'balance' }}
                >
                  {isEn ? platformConfig.heroTitleEn : platformConfig.heroTitleAr}
                </h1>

                <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed max-w-2xl soufra-ink-body">
                  {isEn ? platformConfig.heroSubtitleEn : platformConfig.heroSubtitleAr}
                </p>

                {/* Dynamic Hero Media Slot (Sanfor / Custom Image / Inline Video / Hidden) + Capabilities */}
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 pt-1">
                  {heroMedia.mode !== 'hidden' && (
                    <div
                      className={`shrink-0 flex flex-col items-center gap-1.5 ${
                        heroMedia.mode === 'video' && heroMedia.videoUrl
                          ? isHeroVideoPortrait
                            ? 'w-44 sm:w-48'
                            : 'w-full sm:w-64'
                          : ''
                      }`}
                    >
                      {heroMedia.mode === 'video' && heroMedia.videoUrl?.trim() ? (
                        <SmartMediaFrame
                          url={heroMedia.videoUrl}
                          kindHint="video"
                          aspectPreset={heroMedia.aspectPreset || 'auto'}
                          stagedDelayMs={360}
                          lazyOnVisible={false}
                          constrainPortraitWidth={false}
                          title={isEn ? platformConfig.heroTitleEn : platformConfig.heroTitleAr}
                          isEn={isEn}
                        />
                      ) : heroMedia.mode === 'image' && heroMedia.imageUrl?.trim() ? (
                        <img
                          src={heroMedia.imageUrl}
                          alt={isEn ? heroMedia.captionEn || 'Soufra QR' : heroMedia.captionAr || 'سفرة QR'}
                          referrerPolicy="no-referrer"
                          className="w-40 sm:w-48 max-h-52 rounded-2xl object-cover shadow-md border border-[#E6D9C3] dark:border-slate-700"
                        />
                      ) : (
                        <img
                          src={sanforMascotImg}
                          alt={isEn ? 'Sanfor El-Shatoor Mascot' : 'سنفور الشطور مساعد سفرة QR'}
                          className="w-36 sm:w-44 h-auto object-contain bg-transparent animate-sanfor-float drop-shadow-md"
                        />
                      )}
                      {(heroMedia.captionAr || heroMedia.captionEn) && (
                        <span className="text-[11px] font-bold text-[#14285A] dark:text-[#FDBA74] text-center">
                          {isEn ? heroMedia.captionEn : heroMedia.captionAr}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="space-y-2.5 text-xs sm:text-[13px] font-semibold text-[#0E1B3D] dark:text-slate-200 flex-1">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#2F8F5B] shrink-0 mt-0.5" />
                      <span>
                        {isEn
                          ? `${displayThemes.length}+ distinct interactive QR themes with Light/Dark freedom per restaurant`
                          : `أكثر من ${displayThemes.length} سمة وتصميم منيو تفاعلي مع حرية ألوان مطعمك بالكامل`}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#2F8F5B] shrink-0 mt-0.5" />
                      <span>
                        {isEn
                          ? 'Dedicated Captain, Host, Cashier Vault, Accountant & KDS Kitchen screens'
                          : 'شاشات مستقلة للكابتن، الاستقبال، الكاشير والخزنة، المحاسب، والمطبخ KDS'}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#2F8F5B] shrink-0 mt-0.5" />
                      <span>
                        {isEn
                          ? 'Zero-commission WhatsApp ordering + split 58/80mm thermal station printing'
                          : 'طلبات واتساب مباشرة برقم الهاتف مجاناً + طباعة حرارية مقسمة للمحطات 58/80mm'}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#2F8F5B] shrink-0 mt-0.5" />
                      <span>
                        {isEn
                          ? 'Sanfor El-Shatoor AI concierge on every screen in Arabic & English'
                          : 'مساعد سنفور الشطور الذكي حاضر في كل شاشة لخدمة ضيوفك وموظفيك'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Single Primary CTA + Secondary Preview Action */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register_restaurant')}
                    className="px-6 py-3 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 font-extrabold text-sm hover:opacity-95 transition-opacity inline-flex items-center gap-2 shadow-md soufra-accent-cta"
                  >
                    <Store className="w-4 h-4 text-[#E8833A] dark:text-slate-950" />
                    <span>{isEn ? platformConfig.ctaPrimaryEn : platformConfig.ctaPrimaryAr}</span>
                    <ArrowIcon className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('menu')}
                    className="px-5 py-3 rounded-xl border border-[#14285A]/30 dark:border-slate-700 bg-[#FBF7EF] dark:bg-slate-900 font-bold text-sm text-[#0E1B3D] dark:text-white hover:bg-white dark:hover:bg-slate-800 inline-flex items-center gap-2 soufra-surface-card"
                  >
                    <Eye className="w-4 h-4 text-[#E8833A]" />
                    <span>{isEn ? 'Preview Live Menu' : 'جرّب المنيو الإلكتروني'}</span>
                  </button>
                </div>
              </div>

              {/* Right/End Column: Animated Color-Shifting QR Scan + Interactive Cashier POS Simulation */}
              <div
                className="lg:col-span-6 space-y-4"
                onMouseMove={handleHeroMouseMove}
                onMouseLeave={() => setHeroTilt({ rx: 0, ry: 0 })}
              >
                <div
                  className="p-4 sm:p-5 rounded-3xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/95 dark:bg-[#0F1624]/95 shadow-xl space-y-4 soufra-tilt-card soufra-surface-card"
                  style={
                    hero3DActive
                      ? {
                          transform: `perspective(1100px) rotateX(${heroTilt.rx}deg) rotateY(${heroTilt.ry}deg)`,
                          transition: 'transform 160ms ease-out',
                        }
                      : undefined
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6D9C3] dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={brandLogo}
                        alt="Soufra QR"
                        className="w-9 h-9 object-contain bg-transparent"
                      />
                      <div>
                        <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                          {isEn ? 'Live QR & Cashier POS Simulation' : 'محاكاة حية: مسح QR ← شاشة الكاشير'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {isEn ? 'Click items below to test cashier checkout' : 'اضغط الأصناف لتجربة التحصيل الفوري'}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#E8833A]">
                      {isEn ? 'Interactive Demo' : 'تجربة تفاعلية'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch">
                    {/* Animated Color-Shifting QR Scanner + Live Dish Preview */}
                    <div className="sm:col-span-5 flex flex-col justify-between gap-3 p-3.5 rounded-2xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900">
                      <div className="text-center space-y-2">
                        <div className="relative mx-auto w-24 h-24 rounded-xl border-2 border-[#14285A]/20 dark:border-[#E8833A]/30 bg-[#FBF7EF] dark:bg-slate-950 flex items-center justify-center overflow-hidden">
                          <svg
                            viewBox="0 0 100 100"
                            className="w-20 h-20 text-[#14285A] dark:text-[#F8FAFC]"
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
                            <rect x="64" y="44" width="10" height="10" rx="2" fill="#2F8F5B" />
                            <rect x="44" y="66" width="12" height="12" rx="2" fill="#E8833A" />
                            <rect x="72" y="72" width="16" height="16" rx="3" fill="currentColor" />
                          </svg>
                          {/* Color-shifting animated laser line */}
                          <div className="animate-qr-color-scan absolute inset-x-1.5 top-2 h-1 rounded-full" />
                        </div>
                        <div className="text-[11px] font-extrabold text-[#0E1B3D] dark:text-white">
                          {isEn ? 'Table #12 QR Scan' : 'مسح كود سفرة #12'}
                        </div>
                      </div>

                      <div
                        className="p-2.5 rounded-xl border text-xs space-y-1.5 transition-colors"
                        style={{
                          backgroundColor: activeHeroPreset.card,
                          color: activeHeroPreset.ink,
                          borderColor: `${activeHeroPreset.accent}35`,
                        }}
                      >
                        <div className="font-extrabold truncate">
                          {isEn ? activeHeroPreset.dishEn : activeHeroPreset.dishAr}
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span
                            className="font-mono font-extrabold tabular-nums"
                            style={{ color: activeHeroPreset.highlight }}
                          >
                            {activeHeroPreset.price} EGP
                          </span>
                          <button
                            type="button"
                            onClick={() => onPreviewTheme(activeHeroPreset.themeId)}
                            className="px-2 py-0.5 rounded font-bold text-white hover:opacity-90"
                            style={{ backgroundColor: activeHeroPreset.accent }}
                          >
                            {isEn ? 'Try Theme' : 'فتح الثيم'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Interactive Cashier POS Simulator */}
                    <div className="sm:col-span-7 p-3.5 rounded-2xl bg-[#14285A] text-[#FBF7EF] flex flex-col justify-between space-y-3 shadow-inner">
                      <div className="flex items-center justify-between gap-2 text-xs border-b border-white/15 pb-2">
                        <div className="flex items-center gap-1.5 font-extrabold">
                          <Receipt className="w-4 h-4 text-[#E8833A]" />
                          <span>{isEn ? 'Cashier POS · Table #12' : 'شاشة الكاشير · سفرة #12'}</span>
                        </div>
                        <span className="font-mono text-[11px] font-bold text-[#FDBA74] tabular-nums">
                          {isEn ? 'Drawer:' : 'الدرج:'} {simDrawerBalance.toLocaleString()}
                        </span>
                      </div>

                      {/* Quick Tap Buttons to Add to Check */}
                      <div className="grid grid-cols-3 gap-1.5">
                        {simCatalog.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => addSimItem(item)}
                            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-start transition-colors"
                          >
                            <div className="text-[11px] font-bold truncate flex items-center justify-between gap-1">
                              <span className="truncate">{isEn ? item.en : item.ar}</span>
                              <Plus className="w-3 h-3 text-[#E8833A] shrink-0" />
                            </div>
                            <div className="text-[10px] font-mono text-[#FDBA74] tabular-nums mt-0.5">
                              {item.price} EGP
                            </div>
                          </button>
                        ))}
                      </div>

                      {/* Live Ticket Line Items */}
                      <div className="p-2.5 rounded-xl bg-[#090D16]/45 border border-white/10 space-y-1 max-h-24 overflow-y-auto text-[11px]">
                        {simCart.map((entry) => (
                          <div
                            key={entry.id}
                            className="flex items-center justify-between gap-2 tabular-nums"
                          >
                            <span className="truncate">
                              {entry.qty}× {isEn ? entry.en : entry.ar}
                            </span>
                            <span className="font-mono font-bold text-[#FDBA74] shrink-0">
                              {entry.price * entry.qty}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Tender + Settle Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSimMethod('cash')}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                              simMethod === 'cash'
                                ? 'bg-[#E8833A] text-slate-950'
                                : 'bg-white/10 text-white'
                            }`}
                          >
                            {isEn ? 'Cash' : 'نقدي'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSimMethod('visa')}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 ${
                              simMethod === 'visa'
                                ? 'bg-[#E8833A] text-slate-950'
                                : 'bg-white/10 text-white'
                            }`}
                          >
                            <CreditCard className="w-3 h-3" />
                            <span>{isEn ? 'Visa' : 'فيزا'}</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={handleSettleSim}
                          className="px-3 py-1.5 rounded-xl bg-[#2F8F5B] hover:opacity-95 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 tabular-nums shadow"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>
                            {isEn ? `Settle ${simTotal} EGP` : `تحصيل ${simTotal} ج.م`}
                          </span>
                        </button>
                      </div>

                      {simSettledNote && (
                        <div className="text-[11px] font-bold text-emerald-300 text-center">
                          {simSettledNote}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Instant 4-Palette Switcher Bar Below Hero */}
            <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-[#0F1624] flex flex-col md:flex-row md:items-center justify-between gap-3 soufra-surface-card">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#0E1B3D] dark:text-white soufra-ink-heading">
                <Sparkles className="w-4 h-4 text-[#E8833A]" />
                <span>
                  {isEn
                    ? 'Instant Style Switcher — Click to Preview:'
                    : 'مبدّل الثيم الفوري — اضغط للمعاينة المباشرة:'}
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
                          ? 'border-[#14285A] bg-[#14285A] text-[#FBF7EF] dark:border-[#E8833A] dark:bg-[#E8833A] dark:text-slate-950 shadow-sm soufra-accent-cta'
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
      {/* GLOBAL ACCORDION TOOLBAR (ALL OPEN BY DEFAULT + FOCUS MODE)      */}
      {/* ================================================================ */}
      <div className="border-t border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/90 dark:bg-[#0F1624] py-3.5 soufra-surface-card">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#14285A] dark:text-slate-200">
            <Layers className="w-4 h-4 text-[#E8833A]" />
            <span>
              {isEn
                ? `Platform Feature Explorer (${activeModules.length} Modules)`
                : `استكشف جميع إمكانات المنصة (${activeModules.length} أقسام متكاملة)`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFocusSingleOpen((v) => !v)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                focusSingleOpen
                  ? 'border-[#14285A] bg-[#14285A] text-[#FBF7EF] dark:border-[#E8833A] dark:bg-[#E8833A] dark:text-slate-950'
                  : 'border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0E1B3D] dark:text-slate-200'
              }`}
            >
              <Focus className="w-3.5 h-3.5" />
              <span>
                {focusSingleOpen
                  ? isEn
                    ? 'Focus Mode: Single Open ✓'
                    : 'وضع التركيز: قسم واحد مفتوح ✓'
                  : isEn
                    ? 'Focus Mode: Single Open'
                    : 'فتح قسم واحد فقط عند الضغط'}
              </span>
            </button>

            <button
              type="button"
              onClick={expandAllSections}
              className="px-3 py-1.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-[#0E1B3D] dark:text-slate-200 hover:bg-[#F3EBDD]"
            >
              {isEn ? 'Expand All' : 'فتح الكل'}
            </button>
            <button
              type="button"
              onClick={collapseAllSections}
              className="px-3 py-1.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-[#0E1B3D] dark:text-slate-200 hover:bg-[#F3EBDD]"
            >
              {isEn ? 'Collapse All' : 'طي الكل'}
            </button>
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* DYNAMIC CONTINUOUS NUMBERED ACCORDION MODULES (01 .. N)          */}
      {/* ================================================================ */}
      {activeModules.map((mod, idx) => {
        const indexNum = String(idx + 1).padStart(2, '0');
        const isOpen = openKeys[mod.key] ?? true;

        // 1. OWNER OFFERS BANNER MODULE (Managed from Super Admin)
        if (mod.key === 'offers') {
          return (
            <AccordionSectionShell
              key={mod.key}
              indexNum={indexNum}
              domId={mod.domId}
              title={isEn ? mod.titleEn : mod.titleAr}
              subtitle={isEn ? mod.subtitleEn : mod.subtitleAr}
              isOpen={isOpen}
              onToggle={() => toggleSectionOpen(mod.key)}
              bgTint={mod.bgTint}
              backgroundImageUrl={mod.backgroundImageUrl}
              backgroundOpacity={mod.backgroundOpacity}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {activeLandingOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className="p-6 rounded-2xl border border-[#E8833A]/40 bg-[#14285A] text-[#FBF7EF] flex flex-col justify-between gap-4 shadow-lg soufra-tilt-card"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-extrabold text-[#FDBA74] inline-flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5" />
                          <span>{isEn ? offer.badgeEn : offer.badgeAr}</span>
                        </span>
                        {offer.promoCode && (
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                void navigator.clipboard.writeText(offer.promoCode || '');
                                setCopiedCode(offer.id);
                                window.setTimeout(() => setCopiedCode(''), 2000);
                              } catch {
                                // ignore clipboard fallback
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 font-mono font-bold text-[#FDBA74] inline-flex items-center gap-1.5"
                          >
                            <span>{offer.promoCode}</span>
                            {copiedCode === offer.id ? (
                              <Check className="w-3 h-3 text-emerald-300" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        )}
                      </div>

                      <h3 className="text-lg sm:text-xl font-extrabold">
                        {isEn ? offer.titleEn : offer.titleAr}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#F3EBDD]/85 leading-relaxed">
                        {isEn ? offer.subtitleEn : offer.subtitleAr}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-white/15">
                      <span className="text-[11px] text-[#F3EBDD]/75">
                        {isEn ? 'Available for new & multi-branch accounts' : 'متاح للتفعيل الفوري للمنشآت الجديدة'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenAuth('register_restaurant')}
                        className="px-4 py-2 rounded-xl bg-[#E8833A] text-slate-950 text-xs font-extrabold hover:opacity-95 inline-flex items-center gap-1.5"
                      >
                        <span>{isEn ? offer.ctaEn : offer.ctaAr}</span>
                        <ArrowIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </AccordionSectionShell>
          );
        }

        // 2. GUEST JOURNEY & INTERACTIVE MINI-MENU MODULE
        if (mod.key === 'journey') {
          return (
            <AccordionSectionShell
              key={mod.key}
              indexNum={indexNum}
              domId={mod.domId}
              title={isEn ? mod.titleEn : mod.titleAr}
              subtitle={isEn ? mod.subtitleEn : mod.subtitleAr}
              isOpen={isOpen}
              onToggle={() => toggleSectionOpen(mod.key)}
              bgTint={mod.bgTint}
              backgroundImageUrl={mod.backgroundImageUrl}
              backgroundOpacity={mod.backgroundOpacity}
            >
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setJourneyAutoPlay((v) => !v)}
                  className="px-3 py-1.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {journeyAutoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{journeyAutoPlay ? (isEn ? 'Pause Cycle' : 'إيقاف مؤقت') : isEn ? 'Play Cycle' : 'تشغيل'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setJourneyStep(0)}
                  className="px-3 py-1.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#E8833A]" />
                  <span>{isEn ? 'Replay' : 'إعادة'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-6 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5 flex flex-col justify-between">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { ar: '١. مسح الكود', en: '1. Scan QR' },
                      { ar: '٢. اختيار الصنف', en: '2. Pick Dish' },
                      { ar: '٣. إرسال للمطبخ', en: '3. KDS Sync' },
                      { ar: '٤. الشيك والخدمة', en: '4. Check & Call' },
                    ].map((st, sIdx) => (
                      <button
                        key={st.en}
                        type="button"
                        onClick={() => {
                          setJourneyAutoPlay(false);
                          setJourneyStep(sIdx);
                        }}
                        className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all ${
                          journeyStep === sIdx
                            ? 'bg-[#14285A] text-[#FBF7EF] border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950 dark:border-[#E8833A] shadow'
                            : 'bg-[#FBF7EF] dark:bg-slate-800 border-[#E6D9C3] dark:border-slate-700 text-[#0E1B3D] dark:text-slate-300'
                        }`}
                      >
                        {isEn ? st.en : st.ar}
                      </button>
                    ))}
                  </div>

                  <div className="p-4 rounded-2xl border-2 border-dashed border-[#14285A]/30 dark:border-slate-700 bg-[#FBF7EF] dark:bg-slate-950 flex flex-col sm:flex-row items-center gap-4">
                    <div className="w-24 h-24 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 p-2 flex flex-col items-center justify-center shrink-0">
                      <QrCode className="w-14 h-14 text-[#14285A] dark:text-[#E8833A]" />
                      <span className="text-[10px] font-mono font-bold text-[#0E1B3D] dark:text-slate-300">
                        T-12
                      </span>
                    </div>
                    <div className="flex-1 space-y-1.5 text-center sm:text-start">
                      <div className="text-xs font-extrabold text-[#E8833A]">
                        {isEn ? 'Printable Table Tent Card' : 'بطاقة طاولة جاهزة للطباعة المباشرة'}
                      </div>
                      <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                        {journeyStep === 0 &&
                          (isEn
                            ? 'Guest scans Table #12 QR with phone camera'
                            : 'الضيف يمسح كود طاولة #12 بكاميرا الهاتف')}
                        {journeyStep === 1 &&
                          (isEn
                            ? 'Browses photo cards & adds Truffle Sauce'
                            : 'يتصفح المنيو ويخصص الإضافات باسمه')}
                        {journeyStep === 2 &&
                          (isEn
                            ? 'Ticket routes instantly to Grill & Bar KDS'
                            : 'التذكرة تصل للمطبخ والبار لحظياً')}
                        {journeyStep === 3 &&
                          (isEn
                            ? 'Guest taps Waiter Call or Requests Split Bill'
                            : 'يطلب الكابتن أو الشيك المفصل بنقرة واحدة')}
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
                    <span className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                      {miniLangEn ? 'Interactive Mini-Menu' : 'منيو مصغّر تفاعلي'}
                    </span>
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
                          {miniLangEn
                            ? 'Select add-ons to see live price pulse:'
                            : 'اختر الإضافات لتحديث السعر لحظياً:'}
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
            </AccordionSectionShell>
          );
        }

        // 3. VISIBLE MULTI-COLUMN MENU THEMES GALLERY + LIVE INTERACTIVE PREVIEW
        if (mod.key === 'themes') {
          return (
            <AccordionSectionShell
              key={mod.key}
              indexNum={indexNum}
              domId={mod.domId}
              title={isEn ? mod.titleEn : mod.titleAr}
              subtitle={isEn ? mod.subtitleEn : mod.subtitleAr}
              isOpen={isOpen}
              onToggle={() => toggleSectionOpen(mod.key)}
              bgTint={mod.bgTint}
              backgroundImageUrl={mod.backgroundImageUrl}
              backgroundOpacity={mod.backgroundOpacity}
            >
              {/* Category Filter Bar for 45+ Themes */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {([
                    { id: 'all', ar: `الكل (${displayThemes.length})`, en: `All (${displayThemes.length})` },
                    { id: 'interactive-3d', ar: '3D وتفاعلي', en: '3D & Interactive' },
                    { id: 'drawer-navigation', ar: 'قوائم وأدراج', en: 'Navigation' },
                    { id: 'editorial-classic', ar: 'كلاسيكي فاخر', en: 'Editorial' },
                    { id: 'visual-cards', ar: 'بطاقات وصور', en: 'Visual Cards' },
                    { id: 'compact-express', ar: 'سريع ومختصر', en: 'Express' },
                  ] as const).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setLandingThemeCatFilter(cat.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors border ${
                        landingThemeCatFilter === cat.id
                          ? 'bg-[#14285A] text-[#FBF7EF] border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950 dark:border-[#E8833A]'
                          : 'bg-white dark:bg-slate-900 border-[#E6D9C3] dark:border-slate-700 text-[#0E1B3D] dark:text-slate-200 hover:border-[#E8833A]'
                      }`}
                    >
                      {isEn ? cat.en : cat.ar}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {isEn
                    ? `Showing ${filteredLandingThemes.length} themes`
                    : `معروض ${filteredLandingThemes.length} ثيم`}
                </span>
              </div>

              {/* Horizontal 2-Row Compact Thumbnail Strip with Side-by-Side Scroll */}
              <div className="flex items-center justify-between gap-2 pb-1">
                <span className="text-xs font-bold text-[#14285A] dark:text-[#FDBA74]">
                  {isEn
                    ? 'Tap Preview to inspect below, or Apply to launch full interactive menu:'
                    : 'اضغط "معاينة" لعرض الشكل بالأسفل، أو "تشغيل" لفتح المنيو الكامل مباشرة بهذا الثيم:'}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('soufra-themes-2row-strip');
                      if (el) el.scrollBy({ left: isRtl ? 340 : -340, behavior: 'smooth' });
                    }}
                    aria-label={isEn ? 'Scroll themes back' : 'السابق'}
                    className="p-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E1B3D] dark:text-slate-100 hover:border-[#E8833A]"
                  >
                    {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('soufra-themes-2row-strip');
                      if (el) el.scrollBy({ left: isRtl ? -340 : 340, behavior: 'smooth' });
                    }}
                    aria-label={isEn ? 'Scroll themes forward' : 'التالي'}
                    className="p-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E1B3D] dark:text-slate-100 hover:border-[#E8833A]"
                  >
                    {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div
                id="soufra-themes-2row-strip"
                className="grid grid-rows-2 grid-flow-col auto-cols-[216px] sm:auto-cols-[236px] gap-3 overflow-x-auto pb-3 pe-1"
              >
                {filteredLandingThemes.map((t) => {
                  const selected = activeGalleryTheme?.id === t.id;
                  return (
                    <div
                      key={t.id}
                      className={`p-2.5 rounded-2xl border transition-all flex flex-col justify-between gap-2 soufra-tilt-card ${
                        selected
                          ? 'border-[#E8833A] ring-2 ring-[#E8833A]/35 bg-[#14285A] text-[#FBF7EF] dark:bg-slate-800 shadow-lg'
                          : 'border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 text-[#0E1B3D] dark:text-slate-100 hover:border-[#E8833A] soufra-surface-card'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedThemeId(t.id)}
                        className="text-start space-y-1.5 focus-visible:outline-none"
                      >
                        <ThemeMiniMockup
                          themeId={t.id}
                          isEn={isEn}
                          customTheme={t.customTheme}
                          themeMeta={t}
                          compact
                        />

                        <div className="flex items-center justify-between gap-1.5 pt-0.5">
                          <span className="text-xs font-extrabold truncate">
                            {isEn ? t.nameEn : t.nameAr}
                          </span>
                          <span className="font-mono text-[10px] font-extrabold text-[#E8833A] tabular-nums shrink-0">
                            #{t.number}
                          </span>
                        </div>
                      </button>

                      <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-current/10">
                        <button
                          type="button"
                          onClick={() => setSelectedThemeId(t.id)}
                          className={`min-w-0 truncate px-2 py-1.5 rounded-lg text-[10px] font-bold transition-colors ${
                            selected
                              ? 'bg-white/20 text-white'
                              : 'bg-[#F3EBDD] dark:bg-slate-800 text-[#0E1B3D] dark:text-slate-200 hover:bg-[#E6D9C3]'
                          }`}
                        >
                          {selected
                            ? isEn
                              ? 'Selected ✓'
                              : 'محدد ✓'
                            : isEn
                              ? 'Preview'
                              : 'معاينة'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onPreviewTheme(t.id)}
                          className="min-w-0 truncate px-2 py-1.5 rounded-lg bg-[#E8833A] text-slate-950 text-[10px] font-extrabold hover:opacity-95 transition-opacity"
                        >
                          {isEn ? 'Apply Now' : 'تشغيل'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Live Selected Theme Full Showcase */}
              {activeGalleryTheme && (
                <div className="p-5 sm:p-6 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center soufra-surface-card soufra-tilt-card">
                  <div className="lg:col-span-5 space-y-3">
                    <div className="text-xs font-extrabold text-[#E8833A]">
                      #{activeGalleryTheme.number} ·{' '}
                      {activeGalleryTheme.isDark
                        ? isEn
                          ? 'Dark Signature'
                          : 'تصميم داكن'
                        : isEn
                          ? 'Light Signature'
                          : 'تصميم فاتح'}
                    </div>
                    <h3 className="text-xl font-extrabold text-[#0E1B3D] dark:text-white">
                      {isEn ? activeGalleryTheme.nameEn : activeGalleryTheme.nameAr}
                    </h3>
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      {isEn ? activeGalleryTheme.descriptionEn : activeGalleryTheme.descriptionAr}
                    </p>
                    <button
                      type="button"
                      onClick={() => onPreviewTheme(activeGalleryTheme.id)}
                      className="px-4 py-2.5 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold inline-flex items-center gap-2 hover:opacity-95"
                    >
                      <Eye className="w-4 h-4" />
                      <span>
                        {isEn ? 'Open Full Live Menu' : 'تشغيل المنيو الكامل بهذا الثيم'}
                      </span>
                    </button>
                  </div>
                  <div className="lg:col-span-7">
                    <ThemeMiniMockup
                      themeId={activeGalleryTheme.id}
                      isEn={isEn}
                      customTheme={activeGalleryTheme.customTheme}
                      themeMeta={activeGalleryTheme}
                    />
                  </div>
                </div>
              )}
            </AccordionSectionShell>
          );
        }

        // 4. ROLE-DEDICATED WORKSPACES
        if (mod.key === 'roles') {
          return (
            <AccordionSectionShell
              key={mod.key}
              indexNum={indexNum}
              domId={mod.domId}
              title={isEn ? mod.titleEn : mod.titleAr}
              subtitle={isEn ? mod.subtitleEn : mod.subtitleAr}
              isOpen={isOpen}
              onToggle={() => toggleSectionOpen(mod.key)}
              bgTint={mod.bgTint}
              backgroundImageUrl={mod.backgroundImageUrl}
              backgroundOpacity={mod.backgroundOpacity}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {roleScreens.map((r, rIdx) => (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => setRoleIndex(rIdx)}
                      className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition-colors ${
                        roleIndex === rIdx
                          ? 'bg-[#14285A] text-[#FBF7EF] border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950 dark:border-[#E8833A]'
                          : 'bg-white dark:bg-slate-900 border-[#E6D9C3] dark:border-slate-700 text-[#0E1B3D] dark:text-slate-200'
                      }`}
                    >
                      {isEn ? r.en : r.ar}
                    </button>
                  ))}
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

              <div className="p-6 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center shadow-sm soufra-surface-card soufra-tilt-card">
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
                      <span className="font-mono font-bold text-[#FDBA74]">
                        {currentRole.previewHeader}
                      </span>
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
            </AccordionSectionShell>
          );
        }

        // 5. OPERATIONAL CONTROLS SUITE
        if (mod.key === 'ops') {
          return (
            <AccordionSectionShell
              key={mod.key}
              indexNum={indexNum}
              domId={mod.domId}
              title={isEn ? mod.titleEn : mod.titleAr}
              subtitle={isEn ? mod.subtitleEn : mod.subtitleAr}
              isOpen={isOpen}
              onToggle={() => toggleSectionOpen(mod.key)}
              bgTint={mod.bgTint}
              backgroundImageUrl={mod.backgroundImageUrl}
              backgroundOpacity={mod.backgroundOpacity}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Control 1 */}
                <div className="lg:col-span-6 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                      <ShieldCheck className="w-4 h-4 text-[#E8833A]" />
                      <span>
                        {isEn ? 'Audited Order Edits & Check Lock' : 'الرقابة والتعديل الموثّق بسبب إلزامي'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAuditReopened((v) => !v)}
                      className="px-3 py-1 rounded-lg bg-[#14285A] text-[#FBF7EF] text-[11px] font-bold"
                    >
                      {auditReopened
                        ? isEn
                          ? 'Lock Check'
                          : 'إغلاق الشيك'
                        : isEn
                          ? 'Simulate Reopen'
                          : 'محاكاة فتح شيك'}
                    </button>
                  </div>
                  <div className="p-3.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF] dark:bg-slate-950 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold">
                        CHK-4082 · {isEn ? 'Table 07' : 'طاولة ٠٧'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-bold ${
                          auditReopened
                            ? 'bg-[#E8833A]/15 text-[#B45309] dark:text-[#FDBA74]'
                            : 'bg-[#2F8F5B]/15 text-[#2F8F5B]'
                        }`}
                      >
                        {auditReopened
                          ? isEn
                            ? 'Reopened (Audited)'
                            : 'مفتوح للتعديل (مسجل)'
                          : isEn
                            ? 'Closed & Locked'
                            : 'مقفل ومؤمّن'}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={auditReason}
                      onChange={(e) => setAuditReason(e.target.value)}
                      placeholder={isEn ? 'Mandatory audit reason...' : 'سبب التعديل الإلزامي...'}
                      className="w-full px-3 py-2 rounded-lg border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                </div>

                {/* Control 2 */}
                <div className="lg:col-span-6 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                      <Lock className="w-4 h-4 text-[#14285A] dark:text-[#E8833A]" />
                      <span>
                        {isEn ? 'Permissions & Instant Suspension' : 'الصلاحيات وإيقاف الموظف بسبب'}
                      </span>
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
                          : 'bg-[#FBF7EF] dark:bg-slate-950 border-[#E6D9C3] dark:border-slate-700 text-slate-500'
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
                          : 'bg-[#FBF7EF] dark:bg-slate-950 border-[#E6D9C3] dark:border-slate-700 text-slate-500'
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
                          : 'bg-[#FBF7EF] dark:bg-slate-950 border-[#E6D9C3] dark:border-slate-700 text-[#0E1B3D] dark:text-slate-200'
                      }`}
                    >
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {permState.staffSuspended
                          ? isEn
                            ? 'Suspended'
                            : 'تم الإيقاف'
                          : isEn
                            ? 'Suspend'
                            : 'تجربة إيقاف'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Control 3: Cashier Vault 3-Stage */}
                <div className="lg:col-span-12 p-6 rounded-3xl bg-[#14285A] text-[#FBF7EF] border border-[#14285A] shadow-xl space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Wallet className="w-5 h-5 text-[#E8833A]" />
                      <h3 className="text-lg font-extrabold">
                        {isEn
                          ? 'Cashier Vault & 3-Stage Shift Closing Flow'
                          : 'خزنة الكاشير ودورة إغلاق الوردية في ٣ مراحل'}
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
                    <div
                      className={`p-4 rounded-2xl border ${
                        vaultStage === 0 ? 'bg-white/15 border-[#E8833A]' : 'bg-white/5 border-white/10'
                      }`}
                    >
                      <div className="text-[#FDBA74] font-bold">
                        {isEn ? 'Opening Drawer Float' : 'عهدة بداية الوردية'}
                      </div>
                      <div className="text-xl font-extrabold font-mono tabular-nums mt-1">
                        1,500 EGP
                      </div>
                      <div className="text-[#F3EBDD]/75 mt-1">
                        {isEn
                          ? 'Logged with cashier signature & timestamp'
                          : 'تُسجل باسم الكاشير ووقت البداية'}
                      </div>
                    </div>
                    <div
                      className={`p-4 rounded-2xl border ${
                        vaultStage === 1 ? 'bg-white/15 border-[#E8833A]' : 'bg-white/5 border-white/10'
                      }`}
                    >
                      <div className="text-[#FDBA74] font-bold">
                        {isEn ? 'Live Cash / Visa / Petty Cash' : 'النقدي والفيزا ومصروفات الدرج'}
                      </div>
                      <div className="text-xl font-extrabold font-mono tabular-nums mt-1">
                        +13,350 EGP
                      </div>
                      <div className="text-[#F3EBDD]/75 mt-1">
                        {isEn
                          ? 'Auto-deducts drawer expenses instantly'
                          : 'خصم فوري لأذون المصروفات من المتوقع'}
                      </div>
                    </div>
                    <div
                      className={`p-4 rounded-2xl border ${
                        vaultStage === 2 ? 'bg-white/15 border-[#E8833A]' : 'bg-white/5 border-white/10'
                      }`}
                    >
                      <div className="text-[#FDBA74] font-bold">
                        {isEn ? 'Blind Count & Variance Audit' : 'الجرد الأعمى وفارق الخزنة'}
                      </div>
                      <div className="text-xl font-extrabold font-mono tabular-nums mt-1">
                        14,850 EGP
                      </div>
                      <div className="text-[#F3EBDD]/75 mt-1">
                        {isEn
                          ? 'Locked into Accountant daily ledger'
                          : 'ترحيل فوري لتقرير المحاسب والمالك'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Control 4: Shift Audit Matrix */}
                <div className="lg:col-span-6 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                      <TrendingUp className="w-4 h-4 text-[#2F8F5B]" />
                      <span>
                        {isEn ? 'Clickable Shift & Daily Audit Matrix' : 'مصفوفة تقارير الورديات وسجل الجرد'}
                      </span>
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
                              : 'bg-[#FBF7EF] dark:bg-slate-800 border border-[#E6D9C3] dark:border-slate-700'
                          }`}
                        >
                          {sh === 'morning' ? (isEn ? 'AM' : 'صباحي') : sh === 'evening' ? (isEn ? 'PM' : 'مسائي') : isEn ? 'Late' : 'ليلي'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-3 rounded-xl bg-[#FBF7EF] dark:bg-slate-950 border border-[#E6D9C3] dark:border-slate-800">
                      <div className="text-[11px] text-slate-500">{isEn ? 'Total Sales' : 'المبيعات'}</div>
                      <div className="text-sm font-extrabold font-mono tabular-nums text-[#0E1B3D] dark:text-white">
                        {shiftAuditRows.sales}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#FBF7EF] dark:bg-slate-950 border border-[#E6D9C3] dark:border-slate-800">
                      <div className="text-[11px] text-slate-500">{isEn ? 'Cash / Visa' : 'كاش / فيزا'}</div>
                      <div className="text-xs font-bold font-mono tabular-nums text-[#14285A] dark:text-[#FDBA74]">
                        {shiftAuditRows.cash} / {shiftAuditRows.visa}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#FBF7EF] dark:bg-slate-950 border border-[#E6D9C3] dark:border-slate-800">
                      <div className="text-[11px] text-slate-500">{isEn ? 'Variance' : 'العجز/الزيادة'}</div>
                      <div className="text-sm font-extrabold font-mono tabular-nums text-[#2F8F5B]">
                        {shiftAuditRows.variance}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">{shiftAuditRows.noteAr}</div>
                </div>

                {/* Control 5: CRM Guest Filter */}
                <div className="lg:col-span-6 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                  <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn ? 'Fast Guest CRM & Preferences' : 'بحث العملاء السريع وسجل التفضيلات'}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <div className="relative flex-1 min-w-[160px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                      <input
                        type="text"
                        value={crmSearch}
                        onChange={(e) => setCrmSearch(e.target.value)}
                        placeholder={isEn ? 'Search name or mobile...' : 'ابحث بالاسم أو الهاتف...'}
                        className="w-full ps-8 pe-3 py-1.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF] dark:bg-slate-950 text-xs"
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
                            : 'bg-[#FBF7EF] dark:bg-slate-800 border border-[#E6D9C3] dark:border-slate-700'
                        }`}
                      >
                        {t === 'all'
                          ? isEn
                            ? 'All'
                            : 'الكل'
                          : t === 'dine_in'
                            ? isEn
                              ? 'Dine-in'
                              : 'صالة'
                            : t === 'pickup'
                              ? isEn
                                ? 'Pickup'
                                : 'استلام'
                              : isEn
                                ? 'Delivery'
                                : 'توصيل'}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    {crmSampleGuests.map((g) => (
                      <div
                        key={g.phone}
                        className="p-2.5 rounded-xl bg-[#FBF7EF] dark:bg-slate-950 border border-[#E6D9C3] dark:border-slate-800 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-bold text-[#0E1B3D] dark:text-white">
                            {isEn ? g.nameEn : g.nameAr}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono" dir="ltr">
                            {g.phone} · {g.favAr}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-lg bg-[#E8833A]/15 text-[#B45309] dark:text-[#FDBA74] font-mono font-bold tabular-nums">
                          {g.orders}x
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Control 6: Loyalty Stamps 1-5 & Birthday Trigger */}
                <div className="lg:col-span-12 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 overflow-hidden">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    <div className="md:col-span-7 space-y-2">
                      <div className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                        {isEn
                          ? 'Interactive Loyalty Stamps (1–5) & Occasion Alerts'
                          : 'بطاقة الأختام التفاعلية (١–٥) وتنبيهات أعياد الميلاد'}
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
                                  : 'bg-[#FBF7EF] dark:bg-slate-950 border-[#E6D9C3] dark:border-slate-700 text-slate-400'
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

                    <div className="md:col-span-5 p-3.5 rounded-xl bg-[#FBF7EF] dark:bg-slate-950 border border-[#E8833A]/40 flex items-center gap-3 text-xs">
                      <Cake className="w-6 h-6 text-[#E8833A] shrink-0" />
                      <div>
                        <div className="font-extrabold text-[#0E1B3D] dark:text-white">
                          {isEn
                            ? 'Birthday Trigger Alert (48h before)'
                            : 'تنبيه أوتوماتيكي قبل عيد الميلاد بـ ٤٨ ساعة'}
                        </div>
                        <div className="text-slate-600 dark:text-slate-400">
                          {isEn
                            ? 'Auto-suggests VIP celebration offer via WhatsApp'
                            : 'يرشّح عرض احتفال خاص لإرساله للعميل بضغطة زر'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="relative overflow-hidden rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#14285A] text-[#FBF7EF] py-2.5">
                    <div className="animate-soufra-marquee flex items-center gap-8 whitespace-nowrap w-max px-4">
                      {[...marqueeOffers, ...marqueeOffers].map((offer, mIdx) => (
                        <span key={mIdx} className="inline-flex items-center gap-2 text-xs font-bold">
                          <Bell className="w-3.5 h-3.5 text-[#E8833A]" />
                          <span>{isEn ? offer.en : offer.ar}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </AccordionSectionShell>
          );
        }

        // 6. CORE INTERACTIVE CAPABILITIES GRID
        if (mod.key === 'capabilities') {
          return (
            <AccordionSectionShell
              key={mod.key}
              indexNum={indexNum}
              domId={mod.domId}
              title={isEn ? mod.titleEn : mod.titleAr}
              subtitle={isEn ? mod.subtitleEn : mod.subtitleAr}
              isOpen={isOpen}
              onToggle={() => toggleSectionOpen(mod.key)}
              bgTint={mod.bgTint}
              backgroundImageUrl={mod.backgroundImageUrl}
              backgroundOpacity={mod.backgroundOpacity}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {/* Dynamic Sizes & Modifiers */}
                <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#14285A] dark:text-[#FDBA74]">
                      {isEn ? 'Live Modifiers' : 'تسعير الإضافات'}
                    </span>
                    <span className="font-mono text-sm font-extrabold text-[#E8833A] tabular-nums">
                      {demo01Price} EGP
                    </span>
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
                          demo01Size === sz
                            ? 'bg-[#14285A] text-white border-[#14285A]'
                            : 'border-[#E6D9C3] dark:border-slate-700'
                        }`}
                      >
                        {sz === 'M' ? (isEn ? 'Medium' : 'وسط') : isEn ? 'Large' : 'كبير'}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setDemo01Sauce((v) => !v)}
                      className={`px-3 py-1 rounded-lg border font-bold ${
                        demo01Sauce
                          ? 'bg-[#E8833A] text-white border-[#E8833A]'
                          : 'border-[#E6D9C3] dark:border-slate-700'
                      }`}
                    >
                      {isEn ? '+ Truffle (+35)' : '+ ترافل (+٣٥)'}
                    </button>
                  </div>
                </div>

                {/* Live Hall & Table Matrix */}
                <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#14285A] dark:text-[#FDBA74]">
                      {isEn ? 'Interactive Floor' : 'حالة الطاولات'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {isEn ? 'Tap table' : 'اضغط للتبديل'}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn ? 'Live Hall & Table Matrix' : 'خريطة الصالات والطاولات المباشرة'}
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    {demo02Tables.map((st, tIdx) => (
                      <button
                        key={tIdx}
                        type="button"
                        onClick={() =>
                          setDemo02Tables((prev) =>
                            prev.map((x, i) =>
                              i === tIdx
                                ? x === 'empty'
                                  ? 'occupied'
                                  : x === 'occupied'
                                    ? 'bill'
                                    : 'empty'
                                : x,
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
                        T-{tIdx + 1} ·{' '}
                        {st === 'empty'
                          ? isEn
                            ? 'Free'
                            : 'متاحة'
                          : st === 'occupied'
                            ? isEn
                              ? 'Busy'
                              : 'مشغولة'
                            : isEn
                              ? 'Bill'
                              : 'شيك'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Kitchen KDS */}
                <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#14285A] dark:text-[#FDBA74]">
                      {isEn ? 'Kitchen KDS' : 'محطات التحضير'}
                    </span>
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
                        {stage === 'pending'
                          ? isEn
                            ? 'Queued'
                            : 'انتظار'
                          : stage === 'preparing'
                            ? isEn
                              ? 'Cooking'
                              : 'تجهيز'
                            : isEn
                              ? 'Ready!'
                              : 'جاهز ✓'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Profit Margin Bars */}
                <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#14285A] dark:text-[#FDBA74]">
                      {isEn ? 'Margin Analytics' : 'الربحية'}
                    </span>
                    <span className="text-xs font-bold text-[#2F8F5B] font-mono tabular-nums">
                      68% MARGIN
                    </span>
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

                {/* Direct WhatsApp */}
                <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#14285A] dark:text-[#FDBA74]">
                      {isEn ? 'WhatsApp Link' : 'واتساب مباشر'}
                    </span>
                    <MessageCircle className="w-4 h-4 text-[#2F8F5B]" />
                  </div>
                  <h3 className="text-base font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn
                      ? 'Direct WhatsApp Order & Receipt Link'
                      : 'مشاركة الطلبات والفواتير مجاناً على واتساب'}
                  </h3>
                  <div className="p-3 rounded-xl bg-[#EFEAE2] text-[#111B21] text-[11px] font-mono space-y-1">
                    <div>*Soufra QR · Order #4089*</div>
                    <div>2x Double Smash Burger — 570 EGP</div>
                    <div className="text-[#075E54] font-bold">wa.me/2010... ✓ Zero API Fees</div>
                  </div>
                </div>

                {/* Thermal Split Printing */}
                <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#14285A] dark:text-[#FDBA74]">
                      {isEn ? 'Thermal Print' : 'طباعة حرارية'}
                    </span>
                    <Printer className="w-4 h-4 text-[#14285A] dark:text-[#E8833A]" />
                  </div>
                  <h3 className="text-base font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn
                      ? '58mm / 80mm Split Station Printing'
                      : 'طباعة حرارية مفصولة حسب القسم'}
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

                {/* Multi-Branch & Staff Portals Banner */}
                <div className="md:col-span-2 xl:col-span-3 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-base font-extrabold text-[#0E1B3D] dark:text-white">
                      {isEn
                        ? 'Multi-Branch Workspaces & Direct Staff Portals'
                        : 'إدارة الفروع المتعددة وبوابات دخول الموظفين المستقلة'}
                    </h3>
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
            </AccordionSectionShell>
          );
        }

        // 7. DYNAMIC CUSTOM SECTIONS ADDED BY SUPER ADMIN
        if (mod.key.startsWith('custom_')) {
          const customSec = visibleCustomSections.find(
            (c) => `custom_${c.id}` === mod.key,
          );
          if (!customSec) return null;

          const runCustomCta = () => {
            if (customSec.targetAction === 'menu') onNavigate('menu');
            else if (customSec.targetAction === 'staff') onOpenAuth('staff_portal');
            else if (customSec.targetAction === 'contact') jumpToModule('landing-contact', 'contact');
            else onOpenAuth('register_restaurant');
          };

          return (
            <AccordionSectionShell
              key={mod.key}
              indexNum={indexNum}
              domId={mod.domId}
              title={isEn ? mod.titleEn : mod.titleAr}
              subtitle={isEn ? mod.subtitleEn : mod.subtitleAr}
              isOpen={isOpen}
              onToggle={() => toggleSectionOpen(mod.key)}
              bgTint={mod.bgTint}
              backgroundImageUrl={mod.backgroundImageUrl}
              backgroundOpacity={mod.backgroundOpacity}
            >
              <div className="p-6 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2.5 max-w-3xl">
                  {(customSec.highlightAr || customSec.highlightEn) && (
                    <div className="text-xs font-extrabold text-[#E8833A]">
                      {isEn ? customSec.highlightEn : customSec.highlightAr}
                    </div>
                  )}
                  <h3 className="text-xl font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn ? customSec.titleEn : customSec.titleAr}
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {isEn ? customSec.bodyEn : customSec.bodyAr}
                  </p>
                </div>

                {(customSec.ctaAr || customSec.ctaEn) && (
                  <button
                    type="button"
                    onClick={runCustomCta}
                    className="px-5 py-3 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold inline-flex items-center gap-2 shrink-0 hover:opacity-95"
                  >
                    <span>{isEn ? customSec.ctaEn || 'Explore' : customSec.ctaAr || 'ابدأ الآن'}</span>
                    <ArrowIcon className="w-4 h-4" />
                  </button>
                )}
              </div>
            </AccordionSectionShell>
          );
        }

        // 8. PRICING PLANS
        if (mod.key === 'pricing') {
          return (
            <AccordionSectionShell
              key={mod.key}
              indexNum={indexNum}
              domId={mod.domId}
              title={isEn ? mod.titleEn : mod.titleAr}
              subtitle={isEn ? mod.subtitleEn : mod.subtitleAr}
              isOpen={isOpen}
              onToggle={() => toggleSectionOpen(mod.key)}
              bgTint={mod.bgTint}
              backgroundImageUrl={mod.backgroundImageUrl}
              backgroundOpacity={mod.backgroundOpacity}
            >
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                {/* Tier 1 */}
                <div className="p-6 rounded-3xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-[#0F1624] flex flex-col justify-between space-y-6 soufra-surface-card soufra-tilt-card">
                  <div className="space-y-3">
                    <div className="text-xs font-extrabold text-slate-500">
                      {isEn ? 'Starter Cafe / Bistro' : 'البداية — كافيه أو مطعم'}
                    </div>
                    <div className="text-3xl font-extrabold font-mono tabular-nums text-[#0E1B3D] dark:text-white">
                      {isEn ? 'Free Trial' : 'مجانية للانطلاق'}
                    </div>
                    <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 pt-2">
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-[#2F8F5B]" />
                        <span>{isEn ? '1 Branch + Unlimited Menu Items' : 'فرع واحد + أصناف غير محدودة'}</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-[#2F8F5B]" />
                        <span>{isEn ? 'All Interactive Menu Themes' : 'جميع ثيمات المنيو التفاعلية'}</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-[#2F8F5B]" />
                        <span>{isEn ? 'WhatsApp Phone Order Sharing' : 'مشاركة الطلبات عبر واتساب مجاناً'}</span>
                      </li>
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

                {/* Tier 2 — Highlighted Navy (Free Limited-Time Offer) */}
                <div className="p-6 rounded-3xl bg-[#14285A] text-[#FBF7EF] border-2 border-[#E8833A] shadow-2xl flex flex-col justify-between space-y-6 soufra-tilt-card">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#FDBA74]">
                        {isEn ? 'Full Hospitality OS' : 'باقة التشغيل الكاملة'}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-[#E8833A] text-slate-950 text-[10px] font-extrabold">
                        {isEn ? 'Free Limited Time' : 'مجانية لفترة محدودة'}
                      </span>
                    </div>
                    <div className="text-2xl sm:text-3xl font-extrabold text-white">
                      {isEn ? 'Free Access' : 'مجاناً لفترة محدودة'}
                      <div className="text-xs font-semibold text-[#FDBA74] mt-1">
                        {isEn
                          ? 'Full access to all 45+ themes & staff screens'
                          : 'تشغيل كامل لكل الشاشات والـ 45+ سمة بدون قيود'}
                      </div>
                    </div>
                    <ul className="space-y-2 text-xs text-[#F3EBDD] pt-2">
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-[#E8833A]" />
                        <span>
                          {isEn
                            ? 'Cashier Vault + Captain + Host + Accountant'
                            : 'كاشير وخزنة + كابتن + هوست + محاسب'}
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-[#E8833A]" />
                        <span>
                          {isEn
                            ? 'Dedicated KDS Prep Stations + Thermal Print'
                            : 'شاشات مطبخ منفصلة + طباعة حرارية 58/80'}
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-[#E8833A]" />
                        <span>
                          {isEn
                            ? 'CRM Loyalty Stamps & Audit Logs'
                            : 'ولاء العملاء + سجل تدقيق الفواتير'}
                        </span>
                      </li>
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register_restaurant')}
                    className="w-full py-3 rounded-xl bg-[#E8833A] text-slate-950 font-extrabold text-xs hover:opacity-95 transition-opacity"
                  >
                    {isEn ? 'Start Free Workspace' : 'ابدأ التجربة المجانية الآن'}
                  </button>
                </div>

                {/* Tier 3 */}
                <div className="p-6 rounded-3xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-[#0F1624] flex flex-col justify-between space-y-6 soufra-surface-card soufra-tilt-card">
                  <div className="space-y-3">
                    <div className="text-xs font-extrabold text-slate-500">
                      {isEn ? 'Enterprise Chain' : 'سلاسل المطاعم والفروع المتعددة'}
                    </div>
                    <div className="text-3xl font-extrabold font-mono tabular-nums text-[#0E1B3D] dark:text-white">
                      {isEn ? 'Custom' : 'باقة مخصصة'}
                    </div>
                    <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 pt-2">
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-[#2F8F5B]" />
                        <span>
                          {isEn
                            ? 'Unlimited Branches & Custom Theme Studio'
                            : 'فروع غير محدودة + استوديو ثيمات خاص'}
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-[#2F8F5B]" />
                        <span>
                          {isEn
                            ? 'Custom Domain Support & Priority Sync'
                            : 'ربط الدومين الخاص ودعم فني مباشر'}
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-[#2F8F5B]" />
                        <span>
                          {isEn
                            ? 'Multi-Branch Consolidated Financial PDF'
                            : 'تقارير مالية مجمّعة لكل الفروع PDF'}
                        </span>
                      </li>
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => jumpToModule('landing-contact', 'contact')}
                    className="w-full py-3 rounded-xl border border-[#14285A] dark:border-slate-700 text-[#14285A] dark:text-white font-extrabold text-xs hover:bg-[#14285A] hover:text-white transition-colors"
                  >
                    {isEn ? 'Request Chain Onboarding' : 'تواصل لتجهيز السلسلة'}
                  </button>
                </div>
              </div>
            </AccordionSectionShell>
          );
        }

        // 9. CONTACT & ONBOARDING FORM
        if (mod.key === 'contact') {
          return (
            <AccordionSectionShell
              key={mod.key}
              indexNum={indexNum}
              domId={mod.domId}
              title={isEn ? mod.titleEn : mod.titleAr}
              subtitle={isEn ? mod.subtitleEn : mod.subtitleAr}
              isOpen={isOpen}
              onToggle={() => toggleSectionOpen(mod.key)}
              bgTint={mod.bgTint}
              backgroundImageUrl={mod.backgroundImageUrl}
              backgroundOpacity={mod.backgroundOpacity}
            >
              <div className="rounded-3xl bg-[#0E1B3D] text-[#FBF7EF] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-xl">
                <div className="lg:col-span-6 space-y-4">
                  <div className="text-xs font-extrabold text-[#E8833A]">
                    {isEn ? 'Direct Onboarding & Support' : 'تواصل مباشر وتجهيز فوري'}
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-extrabold leading-snug">
                    {isEn
                      ? 'Need Help Launching Your Menu or Migrating Branches?'
                      : 'جاهزون لتشغيل منشأتك وتجهيز المنيو والأقسام خلال دقائق'}
                  </h3>
                  <p className="text-sm text-[#F3EBDD]/80 leading-relaxed">
                    {isEn
                      ? 'Fill your establishment details to compose an instant onboarding summary ready for immediate activation.'
                      : 'أدخل بيانات منشأتك وسنجهز لك ملخصاً متكاملاً للتفعيل وتشغيل التجربة الكاملة.'}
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
                          contactBranches === br
                            ? 'bg-[#E8833A] text-slate-950'
                            : 'bg-white/10 text-white'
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
                        <span>
                          {isEn
                            ? 'Ready! Register now to activate immediately.'
                            : 'تم التجهيز! يمكنك التسجيل والتفعيل فوراً.'}
                        </span>
                      </span>
                    )}
                  </div>
                </form>
              </div>
            </AccordionSectionShell>
          );
        }

        return null;
      })}

      {/* Calm Footer */}
      <footer className="border-t border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-[#0F1624] py-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-2.5">
            <img
              src={brandLogo}
              alt="Soufra QR"
              loading="lazy"
              decoding="async"
              className="w-9 h-9 object-contain bg-transparent"
            />
            <span className="font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn ? 'Soufra QR' : 'سفرة QR'}
            </span>
            <span>
              ·{' '}
              {isEn
                ? 'Smart Hospitality & Digital Menu Platform'
                : 'منظومة الضيافة والمنيو الرقمي المتكاملة'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => jumpToModule('hero')}
              className="hover:text-[#14285A] dark:hover:text-white font-semibold inline-flex items-center gap-1"
            >
              <ArrowUp className="w-3.5 h-3.5 text-[#E8833A]" />
              <span>{isEn ? 'Top' : 'الأعلى'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('menu')}
              className="hover:text-[#14285A] dark:hover:text-white font-semibold"
            >
              {isEn ? 'Live Menu' : 'المنيو المباشر'}
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('staff_portal')}
              className="hover:text-[#14285A] dark:hover:text-white font-semibold"
            >
              {isEn ? 'Staff Portal' : 'دخول الموظفين'}
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('signin')}
              className="hover:text-[#14285A] dark:hover:text-white font-semibold"
            >
              {isEn ? 'Owner Sign In' : 'دخول الملاك'}
            </button>
          </div>
        </div>
      </footer>

      {/* Floating Back-to-Top Shortcut */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => jumpToModule('hero')}
          aria-label={isEn ? 'Back to top' : 'العودة للأعلى'}
          title={isEn ? 'Back to top' : 'العودة للأعلى'}
          className="fixed bottom-5 end-5 z-30 w-10 h-10 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 border border-white/15 shadow-lg flex items-center justify-center hover:opacity-95 transition-opacity"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
