import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Bot,
  Building2,
  Cake,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Database,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Gift,
  GripVertical,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  LayoutTemplate,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Tag,
  Trash2,
  Unlock,
  Upload,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { INITIAL_CATEGORIES, INITIAL_MENU_ITEMS, INITIAL_RESTAURANTS } from '../../data/seedStore';
import { CUSTOM_THEME_STARTERS } from '../../data/themes';
import { uploadImageToSupabaseStorage } from '../../lib/supabaseStorage';
import { SUPER_ADMIN_EMAIL } from '../../lib/supabaseClient';
import { buildWhatsAppShareUrl } from '../../lib/thermalPrinter';
import { LandingStudioTab } from './LandingStudioTab';
import {
  CustomThemeArchetype,
  CustomThemeLayoutConfig,
  CustomThemeRecord,
  FacilityType,
  HeroMediaConfig,
  LandingCustomSection,
  LandingOfferBanner,
  LandingSplashPromoConfig,
  MediaAspectPreset,
  MenuItem,
  ThemeCategory,
  ThemeId,
  ThemeMeta,
} from '../../types/soufra';
import { resolvePolaritySafeThemeColors } from '../../lib/contrastGuard';
import { SmartMediaFrame } from '../SmartMediaFrame';
import { CartEntry, MenuThemeLayouts } from '../menu/MenuThemeLayouts';
import { ThemeMiniMockup } from '../menu/ThemeMiniMockup';
import { SmartUserGuideTab } from '../dashboard/SmartUserGuideTab';
import { SanforKnowledgeFeedTab } from './SanforKnowledgeFeedTab';
import { SqlAndLinksHubTab } from './SqlAndLinksHubTab';
import { SUPABASE_SQL_BATCHES } from '../../data/supabaseSqlBatches';
import { TygosCmsTab } from './TygosCmsTab';
import { PlatformAnalyticsTab } from './PlatformAnalyticsTab';
import { TurnkeyOnboardingTab } from './TurnkeyOnboardingTab';
import { PlatformTeamTab } from './PlatformTeamTab';
import { TYGOS_UNITS_CATALOG } from '../../data/tygosUnits';
import type { TygosUnitId } from '../../types/tygos';

const ADMIN_THEME_CATEGORY_LABELS: Array<{ id: 'all' | ThemeCategory; ar: string; en: string }> = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'interactive-3d', ar: '3D وتفاعلي', en: '3D & Interactive' },
  { id: 'drawer-navigation', ar: 'قوائم وأدراج', en: 'Drawer & Nav' },
  { id: 'editorial-classic', ar: 'فاخر وكلاسيك', en: 'Editorial' },
  { id: 'visual-cards', ar: 'بطاقات وصور', en: 'Visual Cards' },
  { id: 'compact-express', ar: 'سريع ومختصر', en: 'Express' },
];

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function extractThemeStyleFromCode(rawInput: string): {
  cssCode: string;
  colors: Partial<Pick<CustomThemeLayoutConfig, 'bgHex' | 'cardHex' | 'accentHex' | 'textHex' | 'isDark'>>;
} {
  const withoutScripts = rawInput.replace(/<script[\s\S]*?<\/script>/gi, '');
  let cssCode = '';
  const styleBlocks = Array.from(withoutScripts.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)).map(
    (m) => m[1].trim(),
  );
  if (styleBlocks.length > 0) {
    cssCode = styleBlocks.join('\n\n');
  } else if (!/<[a-z][\s\S]*>/i.test(withoutScripts)) {
    cssCode = withoutScripts.trim();
  }

  const hexMatches = Array.from(
    new Set(
      (withoutScripts.match(/#[0-9a-fA-F]{6}\b/g) || []).map((h) => h.toUpperCase()),
    ),
  );

  const colors: Partial<Pick<CustomThemeLayoutConfig, 'bgHex' | 'cardHex' | 'accentHex' | 'textHex' | 'isDark'>> = {};
  if (hexMatches.length > 0) {
    const sortedByLum = [...hexMatches].sort((a, b) => hexLuminance(a) - hexLuminance(b));
    const darkest = sortedByLum[0];
    const lightest = sortedByLum[sortedByLum.length - 1];
    const saturated = hexMatches.find((h) => {
      const lum = hexLuminance(h);
      return lum > 0.14 && lum < 0.78 && h !== darkest && h !== lightest;
    });

    const firstBgMatch = withoutScripts.match(/background(?:-color)?\s*:\s*(#[0-9a-fA-F]{6})/i);
    const detectedBg = firstBgMatch?.[1]?.toUpperCase() || darkest;
    const isDark = hexLuminance(detectedBg) < 0.45;

    colors.isDark = isDark;
    colors.bgHex = detectedBg;
    colors.cardHex = isDark
      ? hexMatches.find((h) => h !== detectedBg && hexLuminance(h) > hexLuminance(detectedBg) && hexLuminance(h) < 0.35) || '#131C31'
      : '#FFFFFF';
    colors.textHex = isDark ? '#F8FAFC' : '#0F172A';
    colors.accentHex = saturated || (isDark ? lightest : darkest);
  }

  return { cssCode, colors };
}

interface LiveThemeInteractivePreviewProps {
  themeMeta: ThemeMeta;
  isEn: boolean;
  isRtl: boolean;
}

function LiveThemeInteractivePreview({ themeMeta, isEn, isRtl }: LiveThemeInteractivePreviewProps) {
  const [selectedCat, setSelectedCat] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [inspectedItem, setInspectedItem] = useState<MenuItem | null>(null);
  const [previewDarkOverride, setPreviewDarkOverride] = useState<boolean | null>(null);

  const sampleRestaurant = useMemo(() => {
    const base = INITIAL_RESTAURANTS[0];
    const isDark = previewDarkOverride ?? themeMeta.isDark;
    return {
      ...base,
      activeTheme: themeMeta.id,
      primaryColor: themeMeta.recommendedColor,
      colorMode: (isDark ? 'dark' : 'light') as 'dark' | 'light',
      menuColumns: 2 as const,
    };
  }, [themeMeta, previewDarkOverride]);

  const sampleCategories = useMemo(
    () => INITIAL_CATEGORIES.filter((c) => c.restaurantId === 'rest_saffron'),
    [],
  );
  const sampleAllItems = useMemo(
    () => INITIAL_MENU_ITEMS.filter((i) => i.restaurantId === 'rest_saffron'),
    [],
  );

  const visibleItems = useMemo(
    () =>
      sampleAllItems.filter((item) => {
        if (selectedCat !== 'all' && item.categoryId !== selectedCat) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            item.nameAr.toLowerCase().includes(q) ||
            item.nameEn.toLowerCase().includes(q) ||
            item.descriptionAr.toLowerCase().includes(q) ||
            item.descriptionEn.toLowerCase().includes(q)
          );
        }
        return true;
      }),
    [sampleAllItems, selectedCat, searchQuery],
  );

  const cartCount = cart.reduce((s, e) => s + e.quantity, 0);
  const cartSubtotal = cart.reduce((s, e) => s + e.unitPrice * e.quantity, 0);

  const quickAdd = (item: MenuItem) => {
    const key = `${item.id}_preview`;
    setCart((prev) => {
      const existing = prev.find((e) => e.key === key);
      if (existing) {
        return prev.map((e) => (e.key === key ? { ...e, quantity: e.quantity + 1 } : e));
      }
      return [...prev, { key, item, addonNames: [], unitPrice: item.basePrice, quantity: 1 }];
    });
  };

  const quickAddVariant = (item: MenuItem, size: { nameAr: string; nameEn: string; price: number }) => {
    const sizeName = isEn ? size.nameEn : size.nameAr;
    const key = `${item.id}_${sizeName}_preview`;
    setCart((prev) => {
      const existing = prev.find((e) => e.key === key);
      if (existing) {
        return prev.map((e) => (e.key === key ? { ...e, quantity: e.quantity + 1 } : e));
      }
      return [...prev, { key, item, sizeName, addonNames: [], unitPrice: size.price, quantity: 1 }];
    });
  };

  const quickDecrement = (itemId: string) => {
    setCart((prev) => {
      const target = prev.find((e) => e.item.id === itemId);
      if (!target) return prev;
      return prev
        .map((e) => (e.key === target.key ? { ...e, quantity: e.quantity - 1 } : e))
        .filter((e) => e.quantity > 0);
    });
  };

  const isDarkCanvas = previewDarkOverride ?? themeMeta.isDark;
  const previewPalette = resolvePolaritySafeThemeColors(
    isDarkCanvas,
    themeMeta.lightColors || {
      bgHex: !themeMeta.isDark ? themeMeta.bgPreview : '#FAF9F6',
      cardHex: !themeMeta.isDark ? themeMeta.cardPreview : '#FFFFFF',
      headingHex: '#0F172A',
      textHex: '#334155',
      accentHex: themeMeta.recommendedColor,
      borderHex: '#E2E8F0',
    },
    themeMeta.darkColors || {
      bgHex: themeMeta.isDark ? themeMeta.bgPreview : '#0B1120',
      cardHex: themeMeta.isDark ? themeMeta.cardPreview : '#131C31',
      headingHex: '#F8FAFC',
      textHex: '#CBD5E1',
      accentHex: themeMeta.recommendedColor,
      borderHex: '#1E293B',
    },
  );

  return (
    <div
      className="rounded-2xl border overflow-hidden relative theme-canvas"
      style={{
        backgroundColor: previewPalette.bgHex,
        color: previewPalette.headingHex,
        borderColor: previewPalette.borderHex,
        ['--color-base-100' as string]: previewPalette.bgHex,
        ['--color-base-200' as string]: previewPalette.cardHex,
        ['--color-base-300' as string]: previewPalette.borderHex,
        ['--color-base-content' as string]: previewPalette.headingHex,
        ['--color-primary' as string]: previewPalette.accentHex,
        ['--color-primary-content' as string]: '#FFFFFF',
        ['--color-secondary' as string]: previewPalette.accentHex,
        ['--color-accent' as string]: previewPalette.accentHex,
        ['--radius-box' as string]: '16px',
        ['--radius-btn' as string]: '12px',
        ['--soufra-bg' as string]: previewPalette.bgHex,
        ['--soufra-card' as string]: previewPalette.cardHex,
        ['--soufra-heading' as string]: previewPalette.headingHex,
        ['--soufra-text' as string]: previewPalette.textHex,
        ['--soufra-accent' as string]: previewPalette.accentHex,
        ['--soufra-border' as string]: previewPalette.borderHex,
        ['--soufra-radius' as string]: '16px',
      }}
    >
      <div className="px-4 py-2.5 border-b border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 bg-black/5 dark:bg-white/5 text-xs">
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: previewPalette.accentHex }}
          />
          <span className="font-bold">
            #{themeMeta.number} · {isEn ? themeMeta.nameEn : themeMeta.nameAr}
          </span>
          {cartCount > 0 && (
            <span
              className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white tabular-nums"
              style={{ backgroundColor: previewPalette.accentHex }}
            >
              {cartCount} · {cartSubtotal} EGP
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setPreviewDarkOverride((prev) => !(prev ?? themeMeta.isDark))}
          className="px-2.5 py-1 rounded-lg border border-current/20 text-[11px] font-semibold inline-flex items-center gap-1 hover:opacity-80"
        >
          {isDarkCanvas ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
          <span>{isDarkCanvas ? (isEn ? 'Light Check' : 'فحص الفاتح') : isEn ? 'Dark Check' : 'فحص الداكن'}</span>
        </button>
      </div>

      <div className="p-3 sm:p-4 max-h-[620px] overflow-y-auto">
        <MenuThemeLayouts
          themeId={themeMeta.id}
          customTheme={themeMeta.customTheme}
          restaurant={sampleRestaurant}
          categories={sampleCategories}
          items={visibleItems}
          allItems={sampleAllItems}
          selectedCategory={selectedCat}
          onSelectCategory={setSelectedCat}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          cart={cart}
          cartCount={cartCount}
          cartSubtotal={cartSubtotal}
          onQuickAdd={quickAdd}
          onQuickAddVariant={quickAddVariant}
          onQuickDecrement={quickDecrement}
          onOpenCustomize={(item) => setInspectedItem(item)}
          onOpenCart={() => {}}
          favoriteIds={favoriteIds}
          onToggleFavorite={(id) =>
            setFavoriteIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
            )
          }
          isEn={isEn}
          isRtl={isRtl}
        />
      </div>

      {/* Live Dish Customization Popup Preview */}
      {inspectedItem && (
        <div
          className="absolute inset-0 z-20 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setInspectedItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0F2354] text-slate-900 dark:text-[#F5EDE0] border border-slate-200 dark:border-[#2B4A96] overflow-hidden shadow-2xl"
          >
            <div className="relative h-36 bg-slate-800">
              <img
                src={inspectedItem.imageUrl}
                alt={isEn ? inspectedItem.nameEn : inspectedItem.nameAr}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setInspectedItem(null)}
                className="absolute top-2.5 end-2.5 p-1.5 rounded-lg bg-black/60 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-bold text-sm">
                  {isEn ? inspectedItem.nameEn : inspectedItem.nameAr}
                </h4>
                <span
                  className="font-mono font-bold"
                  style={{ color: themeMeta.recommendedColor }}
                >
                  {inspectedItem.basePrice} EGP
                </span>
              </div>
              <p className="text-[11px] opacity-75">
                {isEn ? inspectedItem.descriptionEn : inspectedItem.descriptionAr}
              </p>
              <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-200 dark:border-[#254185]">
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  {isEn
                    ? 'Dish click opens details & addons ✓'
                    : 'الضغط على البطاقة يفتح التفاصيل والإضافات بنجاح ✓'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    quickAdd(inspectedItem);
                    setInspectedItem(null);
                  }}
                  className="px-3 py-1.5 rounded-lg text-white font-bold"
                  style={{ backgroundColor: themeMeta.recommendedColor }}
                >
                  {isEn ? 'Test Add' : 'تجربة الإضافة'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function daysUntilNextOwnerBday(birthDate?: string): number | null {
  if (!birthDate) return null;
  const parts = birthDate.split('-').map((x) => parseInt(x, 10));
  if (parts.length < 3 || Number.isNaN(parts[1]) || Number.isNaN(parts[2])) return null;
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), parts[1] - 1, parts[2]);
  if (next.getTime() < todayMidnight.getTime()) {
    next = new Date(now.getFullYear() + 1, parts[1] - 1, parts[2]);
  }
  return Math.round((next.getTime() - todayMidnight.getTime()) / 86400000);
}

interface SuperAdminConsoleProps {
  onOpenAuth: () => void;
  onEnterRestaurant?: (restaurantId: string) => void;
  sidebarOpen?: boolean;
  onSetSidebarOpen?: (open: boolean) => void;
  onBackToHub?: () => void;
}

type SuperAdminTab =
  | 'home'
  | 'restaurants'
  | 'turnkey_onboarding'
  | 'platform_analytics'
  | 'tygos_cms'
  | 'landing_studio'
  | 'sanfor_brain'
  | 'theme_studio'
  | 'cms_branding'
  | 'cms_navigation'
  | 'governance'
  | 'platform_team'
  | 'sql_and_links'
  | 'smart_guide';

function moveArrayItem<T>(arr: T[], from: number, to: number): T[] {
  if (from < 0 || to < 0 || from >= arr.length || to >= arr.length || from === to) return arr;
  const copy = [...arr];
  const [moved] = copy.splice(from, 1);
  copy.splice(to, 0, moved);
  return copy;
}

export function SuperAdminConsole({
  onOpenAuth,
  onEnterRestaurant,
  sidebarOpen: controlledSidebarOpen,
  onSetSidebarOpen,
  onBackToHub,
}: SuperAdminConsoleProps) {
  const {
    lang,
    isRtl,
    toggleLang,
    darkMode,
    toggleDarkMode,
    authEmail,
    isSuperAdmin,
    isPrimarySuperAdmin,
    isPlatformAdmin,
    platformAdminRole,
    hasPlatformPermission,
    supabaseReady,
    platformConfig,
    updatePlatformConfig,
    allThemes,
    injectCustomTheme,
    updateCustomTheme,
    deleteCustomTheme,
    updateThemeOverride,
    demoZeroed,
    toggleZeroDemoData,
    restaurants,
    activeRestaurantId,
    setActiveRestaurantId,
    updateRestaurant,
    createRestaurant,
    orders,
    unlockClosedOrderAsSuperAdmin,
    platformPromos,
    togglePlatformPromo,
    signOutSupabase,
  } = useApp();
  const isEn = lang === 'en';
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const CrumbChevron = isRtl ? ChevronLeft : ChevronRight;

  const [activeTab, setActiveTab] = useState<SuperAdminTab>(() => {
    try {
      const saved = sessionStorage.getItem('soufra_sa_tab_v1') as SuperAdminTab | null;
      return saved || 'home';
    } catch {
      return 'home';
    }
  });
  const [tabHistory, setTabHistory] = useState<SuperAdminTab[]>([]);
  const [localSidebarOpen, setLocalSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const sidebarOpen = controlledSidebarOpen ?? localSidebarOpen;
  const setSidebarOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(sidebarOpen) : next;
    if (onSetSidebarOpen) {
      onSetSidebarOpen(resolved);
    } else {
      setLocalSidebarOpen(resolved);
    }
  };
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [platformLogoNotice, setPlatformLogoNotice] = useState('');
  const [previewSplashOpen, setPreviewSplashOpen] = useState(false);

  // Drag & Drop indexes
  const [dragNavIdx, setDragNavIdx] = useState<number | null>(null);
  const [dragDashIdx, setDragDashIdx] = useState<number | null>(null);
  const [dragSectionIdx, setDragSectionIdx] = useState<number | null>(null);
  const [dragThemeIdx, setDragThemeIdx] = useState<number | null>(null);

  // Theme Injection Studio state
  const nextSuggestedThemeNumber = useMemo(
    () => Math.max(11, ...allThemes.map((t) => Number(t.number || 0))) + 1,
    [allThemes],
  );
  const [editingCustomThemeId, setEditingCustomThemeId] = useState<string | null>(null);
  const [studioNumber, setStudioNumber] = useState<number>(nextSuggestedThemeNumber);
  const [studioNameAr, setStudioNameAr] = useState('زمرد القصر');
  const [studioNameEn, setStudioNameEn] = useState('Emerald Velvet');
  const [studioDescAr, setStudioDescAr] = useState(
    'تصميم داكن فاخر بلمسات نحاسية وإطار ناعم للأطباق.',
  );
  const [studioDescEn, setStudioDescEn] = useState(
    'Deep emerald velvet canvas with warm copper-gold accents.',
  );
  const [studioConfig, setStudioConfig] = useState<CustomThemeLayoutConfig>(
    CUSTOM_THEME_STARTERS[0].config,
  );
  const [studioCssCode, setStudioCssCode] = useState('');
  const [studioCodeInput, setStudioCodeInput] = useState('');
  const [showCodeImporter, setShowCodeImporter] = useState(false);
  const [codeImportNotice, setCodeImportNotice] = useState('');
  const [studioBusy, setStudioBusy] = useState(false);
  const [studioSuccessMsg, setStudioSuccessMsg] = useState('');
  const [previewModalTheme, setPreviewModalTheme] = useState<ThemeMeta | null>(null);
  const [confirmDeleteThemeId, setConfirmDeleteThemeId] = useState<string | null>(null);
  const [themeCategoryFilter, setThemeCategoryFilter] = useState<'all' | ThemeCategory>('all');
  const [themeSearchQuery, setThemeSearchQuery] = useState('');

  const filteredRegistryThemes = useMemo(() => {
    const q = themeSearchQuery.trim().toLowerCase();
    return allThemes.filter((t) => {
      if (themeCategoryFilter !== 'all' && t.category !== themeCategoryFilter) return false;
      if (q) {
        return (
          t.nameAr.toLowerCase().includes(q) ||
          t.nameEn.toLowerCase().includes(q) ||
          t.descriptionAr.toLowerCase().includes(q) ||
          t.descriptionEn.toLowerCase().includes(q) ||
          String(t.number).includes(q)
        );
      }
      return true;
    });
  }, [allThemes, themeCategoryFilter, themeSearchQuery]);

  const visibleThemesCount = allThemes.filter((t) => !platformConfig.disabledThemes.includes(t.id)).length;
  const hiddenThemesCount = allThemes.length - visibleThemesCount;

  const [newNameAr, setNewNameAr] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newOwnerEmail, setNewOwnerEmail] = useState('');
  const [newWhatsapp, setNewWhatsapp] = useState('201000000000');
  const [newFacilityType, setNewFacilityType] = useState<FacilityType>('restaurant');
  const [newTheme, setNewTheme] = useState<ThemeId>('theme-5');
  const [dishNameAr, setDishNameAr] = useState('');
  const [dishNameEn, setDishNameEn] = useState('');
  const [dishPrice, setDishPrice] = useState('250');

  const draftThemeMeta: ThemeMeta = useMemo(() => {
    const customRec: CustomThemeRecord = {
      id: editingCustomThemeId || 'custom_live_draft',
      number: studioNumber || nextSuggestedThemeNumber,
      nameAr: studioNameAr || 'ثيم جديد',
      nameEn: studioNameEn || 'New Theme',
      descriptionAr: studioDescAr,
      descriptionEn: studioDescEn,
      layoutConfig: studioConfig,
      cssCode: studioCssCode,
      isActive: true,
    };
    return {
      id: customRec.id,
      number: customRec.number,
      nameAr: customRec.nameAr,
      nameEn: customRec.nameEn,
      descriptionAr: customRec.descriptionAr,
      descriptionEn: customRec.descriptionEn,
      recommendedColor: studioConfig.accentHex,
      bgPreview: studioConfig.bgHex,
      cardPreview: studioConfig.cardHex,
      textPreview: studioConfig.textHex,
      isDark: studioConfig.isDark,
      isCustom: true,
      customTheme: customRec,
    };
  }, [
    editingCustomThemeId,
    studioNumber,
    nextSuggestedThemeNumber,
    studioNameAr,
    studioNameEn,
    studioDescAr,
    studioDescEn,
    studioConfig,
    studioCssCode,
  ]);

  const resetStudioToNew = (num?: number) => {
    setEditingCustomThemeId(null);
    setStudioNumber(num ?? nextSuggestedThemeNumber);
    const starter = CUSTOM_THEME_STARTERS[0];
    setStudioNameAr(starter.nameAr);
    setStudioNameEn(starter.nameEn);
    setStudioDescAr(starter.descriptionAr);
    setStudioDescEn(starter.descriptionEn);
    setStudioConfig(starter.config);
    setStudioCssCode('');
    setStudioCodeInput('');
    setCodeImportNotice('');
  };

  const handleLoadThemeIntoStudio = (theme: ThemeMeta) => {
    if (!theme.customTheme) return;
    setEditingCustomThemeId(theme.id);
    setStudioNumber(theme.number);
    setStudioNameAr(theme.nameAr);
    setStudioNameEn(theme.nameEn);
    setStudioDescAr(theme.descriptionAr);
    setStudioDescEn(theme.descriptionEn);
    setStudioConfig(theme.customTheme.layoutConfig);
    setStudioCssCode(theme.customTheme.cssCode || '');
    setStudioSuccessMsg('');
    setActiveTab('theme_studio');
  };

  const handleExtractCodeColors = () => {
    if (!studioCodeInput.trim()) return;
    const { cssCode, colors } = extractThemeStyleFromCode(studioCodeInput);
    if (cssCode) setStudioCssCode(cssCode);
    setStudioConfig((prev) => ({
      ...prev,
      ...(colors.bgHex ? { bgHex: colors.bgHex } : {}),
      ...(colors.cardHex ? { cardHex: colors.cardHex } : {}),
      ...(colors.accentHex ? { accentHex: colors.accentHex } : {}),
      ...(colors.textHex ? { textHex: colors.textHex } : {}),
      ...(typeof colors.isDark === 'boolean' ? { isDark: colors.isDark } : {}),
    }));
    setCodeImportNotice(
      isEn
        ? 'Extracted palette & CSS cleanly into the live theme!'
        : 'تم استخراج الألوان والتنسيق بنجاح وتحديث المعاينة الحية!',
    );
  };

  const handleSubmitInjectTheme = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudioBusy(true);
    setStudioSuccessMsg('');
    try {
      if (editingCustomThemeId) {
        await updateCustomTheme(editingCustomThemeId, {
          number: studioNumber,
          nameAr: studioNameAr,
          nameEn: studioNameEn,
          descriptionAr: studioDescAr,
          descriptionEn: studioDescEn,
          layoutConfig: studioConfig,
          cssCode: studioCssCode,
        });
        const updatedMeta: ThemeMeta = { ...draftThemeMeta, id: editingCustomThemeId };
        setStudioSuccessMsg(
          isEn
            ? `Updated Theme #${studioNumber} globally!`
            : `تم تحديث وحفظ الثيم #${studioNumber} على المنصة فوراً!`,
        );
        setPreviewModalTheme(updatedMeta);
      } else {
        const created = await injectCustomTheme({
          number: studioNumber,
          nameAr: studioNameAr,
          nameEn: studioNameEn,
          descriptionAr: studioDescAr,
          descriptionEn: studioDescEn,
          layoutConfig: studioConfig,
          cssCode: studioCssCode,
        });
        if (created) {
          const createdMeta: ThemeMeta = {
            id: created.id,
            number: created.number,
            nameAr: created.nameAr,
            nameEn: created.nameEn,
            descriptionAr: created.descriptionAr,
            descriptionEn: created.descriptionEn,
            recommendedColor: created.layoutConfig.accentHex,
            bgPreview: created.layoutConfig.bgHex,
            cardPreview: created.layoutConfig.cardHex,
            textPreview: created.layoutConfig.textHex,
            isDark: created.layoutConfig.isDark,
            isCustom: true,
            customTheme: created,
          };
          setStudioSuccessMsg(
            isEn
              ? `Injected Theme #${created.number} (${created.nameEn}) — live for all restaurants!`
              : `تم ضخ الثيم #${created.number} (${created.nameAr}) وتعميمه لكل المطاعم بنجاح!`,
          );
          setPreviewModalTheme(createdMeta);
          resetStudioToNew(created.number + 1);
        }
      }
    } finally {
      setStudioBusy(false);
    }
  };

  const handleCreateTenant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNameAr.trim() || !newSlug.trim()) return;
    const created = createRestaurant({
      nameAr: newNameAr.trim(),
      nameEn: newNameEn.trim() || newNameAr.trim(),
      slug: newSlug.trim(),
      ownerEmail: newOwnerEmail.trim() || 'owner@restaurant.com',
      whatsappNumber: newWhatsapp.trim(),
      facilityType: newFacilityType,
      activeTheme: newTheme,
      initialDishNameAr: dishNameAr.trim(),
      initialDishNameEn: dishNameEn.trim(),
      initialDishPrice: Number(dishPrice) || 250,
    });
    setActiveRestaurantId(created.id);
    setNewNameAr('');
    setNewNameEn('');
    setNewSlug('');
    setNewOwnerEmail('');
    setDishNameAr('');
    setDishNameEn('');
  };

  const closedOrders = orders.filter((o) => o.status === 'completed');

  const allNavItems: Array<{
    id: SuperAdminTab;
    ar: string;
    en: string;
    descAr?: string;
    descEn?: string;
    Icon: typeof Building2;
    badge?: number;
  }> = [
    {
      id: 'home',
      ar: 'لوحة البطاقات الرئيسية',
      en: 'Admin Cards Hub',
      descAr: 'نظرة عامة سريعة وبطاقات منظّمة لكل أقسام الإدارة.',
      descEn: 'Quick overview and organized cards for every admin section.',
      Icon: LayoutGrid,
    },
    {
      id: 'restaurants',
      ar: 'المنشآت والحسابات المسجلة',
      en: 'Venues & Registered Accounts',
      descAr: 'استعراض بيانات الملاك والإيميلات والهواتف والدخول لأي منشأة.',
      descEn: 'Review owner emails, phones, facilities, and enter any workspace.',
      Icon: Building2,
      badge: restaurants.length,
    },
    {
      id: 'turnkey_onboarding',
      ar: 'تأسيس منشأة من ملف القائمة',
      en: 'Turnkey Menu File Onboarding',
      descAr: 'ارفع ملف قائمة الطعام لإنشاء المنشأة والأقسام والوصفات تلقائياً.',
      descEn: 'Upload a menu file to automatically seed categories, items, and costing.',
      Icon: Wand2,
    },
    {
      id: 'platform_analytics',
      ar: 'التقارير الشاملة ومراقبة المنشآت',
      en: 'Platform Analytics & Diagnostics',
      descAr: 'مؤشرات الأداء والمبيعات وحالة التشغيل لجميع الفروع.',
      descEn: 'KPI metrics, sales overview, and health diagnostics across venues.',
      Icon: BarChart3,
    },
    {
      id: 'tygos_cms',
      ar: 'إدارة الوحدات الثمانية والمساعد',
      en: 'Eight Units & Assistant CMS',
      descAr: 'التحكم في وحدات المنظومة الثمانية ورسائلها التسويقية.',
      descEn: 'Manage all eight ecosystem modules and executive assistant copy.',
      Icon: LayoutTemplate,
      badge: 8,
    },
    {
      id: 'landing_studio',
      ar: 'استوديو واجهات الهبوط والعرض',
      en: 'Landing Page & Display Studio',
      descAr: 'تخصيص تخطيطات الصفحة الرئيسية والخطوط وألوان الواجهة.',
      descEn: 'Customize landing layouts, typography, and showcase presets.',
      Icon: Sparkles,
      badge: 29,
    },
    {
      id: 'theme_studio',
      ar: 'استوديو تصميم قوالب القوائم',
      en: 'Menu Theme Studio',
      descAr: 'إضافة وتعديل قوالب العرض المتاحة لأصحاب المنشآت.',
      descEn: 'Create, preview, and publish custom menu themes for tenants.',
      Icon: Palette,
      badge: allThemes.length,
    },
    {
      id: 'cms_branding',
      ar: 'الشعار ونصوص الواجهة',
      en: 'Branding & Hero Copy',
      descAr: 'رفع الشعار الرسمي وتعديل العناوين الرئيسية والوصف.',
      descEn: 'Upload the official logo and update hero headlines and copy.',
      Icon: Sparkles,
    },
    {
      id: 'cms_navigation',
      ar: 'ترتيب الشاشات والقوائم',
      en: 'Screens, Navigation & Themes',
      descAr: 'إعادة ترتيب القوائم وتفعيل أو إيقاف الشاشات والقوالب.',
      descEn: 'Reorder navigation items and toggle active screens or themes.',
      Icon: LayoutTemplate,
    },
    {
      id: 'governance',
      ar: 'الرقابة والأكواد الترويجية',
      en: 'Governance & Promo Codes',
      descAr: 'سجل التدقيق والأكواد الترويجية والخصومات العامة.',
      descEn: 'Audit controls and platform-wide promotional discount codes.',
      Icon: Lock,
    },
    {
      id: 'platform_team',
      ar: 'فريق إدارة المنصة والصلاحيات',
      en: 'Platform Admin Team & Roles',
      descAr: 'التسلسل الهرمي للسوبر أدمن والمشرفين والأدمن وتوزيع الوظائف.',
      descEn: 'Hierarchy of primary & delegated super admins, supervisors, and admins.',
      Icon: Users,
    },
    {
      id: 'sql_and_links',
      ar: 'قاعدة البيانات وروابط التشغيل',
      en: 'Database Scripts & Live Links',
      descAr: 'حزم أوامر قاعدة البيانات وجميع روابط المنظومة المباشرة.',
      descEn: 'Ready-to-run database batches and direct live application URLs.',
      Icon: Database,
      badge: SUPABASE_SQL_BATCHES.length,
    },
    {
      id: 'sanfor_brain',
      ar: 'قاعدة معرفة المساعد الذكي',
      en: 'Assistant Knowledge Base',
      descAr: 'تحديث الإجابات والمعلومات التي يرد بها المساعد على الزوار.',
      descEn: 'Maintain verified answers and guidance served to visitors.',
      Icon: Bot,
      badge: (platformConfig.sanforKnowledge || []).filter((k) => k.isActive).length,
    },
  ];

  const navItems = allNavItems.filter((item) => {
    if (isSuperAdmin) return true;
    if (!isPlatformAdmin) return true;
    if (item.id === 'home' || item.id === 'smart_guide') return true;
    return hasPlatformPermission(item.id);
  });

  const isActiveTabAllowed =
    isSuperAdmin ||
    !isPlatformAdmin ||
    activeTab === 'home' ||
    activeTab === 'smart_guide' ||
    hasPlatformPermission(activeTab);

  useEffect(() => {
    if (isPlatformAdmin && !isSuperAdmin && !isActiveTabAllowed) {
      setActiveTab('home');
      try {
        sessionStorage.setItem('soufra_sa_tab_v1', 'home');
      } catch {
        // ignore
      }
    }
  }, [isActiveTabAllowed, isPlatformAdmin, isSuperAdmin]);

  const handleSelectTab = (tab: SuperAdminTab, pushHistory = true) => {
    if (tab !== activeTab) {
      if (pushHistory) {
        setTabHistory((prev) => [...prev.slice(-14), activeTab]);
      }
      setActiveTab(tab);
      try {
        sessionStorage.setItem('soufra_sa_tab_v1', tab);
      } catch {
        // ignore
      }
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  const handleGoBack = () => {
    if (tabHistory.length === 0) return;
    const prev = tabHistory[tabHistory.length - 1];
    setTabHistory((h) => h.slice(0, -1));
    handleSelectTab(prev, false);
  };

  const renderSidebar = (isMobileDrawer: boolean) => (
    <div className="flex flex-col h-full justify-between gap-4 rounded-2xl bg-[#0F2354] text-[#F5EDE0] p-3.5 shadow-xl border border-[#254185]">
      <div className="space-y-3">
        <div className="p-3.5 rounded-xl border border-white/15 bg-white/10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#081536] border border-[#F97316]/50 flex items-center justify-center text-[#EA6A10] shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#F5EDE0] whitespace-normal break-words">
                  {isPrimarySuperAdmin
                    ? isEn
                      ? 'Primary Super Admin'
                      : 'السوبر أدمن الأساسي'
                    : platformAdminRole === 'super_admin'
                      ? isEn
                        ? 'Delegated Super Admin'
                        : 'سوبر أدمن مُفوَّض'
                      : platformAdminRole === 'supervisor'
                        ? isEn
                          ? 'Platform Supervisor'
                          : 'مشرف المنصة'
                        : platformAdminRole === 'admin'
                          ? isEn
                            ? 'Platform Admin'
                            : 'أدمن المنصة'
                          : isEn
                            ? 'Super Admin Console'
                            : 'إدارة السوبر أدمن'}
                </div>
                <div className="text-[10px] font-mono text-[#FDBA74] truncate" dir="ltr">
                  {authEmail || SUPER_ADMIN_EMAIL}
                </div>
              </div>
            </div>
            {isMobileDrawer && (
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 rounded-lg border border-white/20 text-[#F5EDE0]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="text-[11px] font-mono text-[#F3EBDD]/80 pt-1 border-t border-white/15 truncate">
            {supabaseReady
              ? isEn
                ? 'Live Cloud Connected'
                : 'متصل سحابياً بقاعدة البيانات'
              : isEn
                ? `Mode: ${authEmail || 'Preview'}`
                : `الحساب: ${authEmail || 'معاينة'}`}
          </div>
        </div>

        <nav className="space-y-1">
          <div className="px-3 pt-1 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#FDBA74]/90">
            {isEn ? 'Platform Administration' : 'التحكم بالمنصة'}
          </div>
          {navItems.map(({ id, ar, en, Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectTab(id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs rounded-xl transition-colors text-start ${
                  active
                    ? 'bg-[#F97316] text-[#081536] font-extrabold shadow-sm'
                    : 'text-[#F5EDE0]/90 hover:bg-white/10 font-semibold'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="whitespace-normal break-words leading-snug">{isEn ? en : ar}</span>
                </span>
                {typeof badge === 'number' && (
                  <span className="font-mono text-[11px] font-bold tabular-nums opacity-90 shrink-0">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 pt-2 border-t border-white/15">
        {onBackToHub && (
          <button
            type="button"
            onClick={() => {
              if (isMobileDrawer) setSidebarOpen(false);
              onBackToHub();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-[#FDBA74] hover:bg-white/10 transition-colors text-start border border-white/15"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span className="whitespace-normal break-words">
              {isEn ? 'Back to TYGOS Hub' : 'العودة لمنصة TYGOS'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => handleSelectTab('smart_guide')}
          className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition-colors text-start border ${
            activeTab === 'smart_guide'
              ? 'bg-[#F97316] text-[#081536] border-[#F97316]'
              : 'bg-white/10 text-[#FDBA74] border-white/15 hover:bg-white/15'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span className="whitespace-normal break-words">
            {isEn ? 'Smart User Guide' : 'دليل الاستخدام الذكي'}
          </span>
        </button>

        {/* Settings & Account Gear Card */}
        <div className="rounded-xl bg-[#081536] border border-white/15 overflow-hidden">
          <button
            type="button"
            onClick={() => setAccountMenuOpen((v) => !v)}
            className="w-full p-2.5 flex items-center justify-between gap-2 text-start hover:bg-white/5 transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#F97316]/20 border border-[#F97316]/40 flex items-center justify-center shrink-0">
                <Settings className="w-3.5 h-3.5 text-[#EA6A10]" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-[#F5EDE0] truncate">
                  {isEn ? 'My Account & Settings' : 'حسابي والإعدادات'}
                </div>
                <div className="text-[10px] font-mono text-[#FDBA74]/90 truncate" dir="ltr">
                  {authEmail || (isSuperAdmin ? SUPER_ADMIN_EMAIL : isEn ? 'Preview' : 'وضع المعاينة')}
                </div>
              </div>
            </div>
            <ChevronRight
              className={`w-3.5 h-3.5 text-white/60 shrink-0 transition-transform ${
                accountMenuOpen ? 'rotate-90' : ''
              }`}
            />
          </button>

          {accountMenuOpen && (
            <div className="p-2 pt-0 space-y-1.5 border-t border-white/10">
              <div className="grid grid-cols-2 gap-1.5 pt-2">
                <button
                  type="button"
                  onClick={toggleLang}
                  className="py-1.5 px-2 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-[#F5EDE0]"
                >
                  {isEn ? 'العربية' : 'English'}
                </button>
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="py-1.5 px-2 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-[#F5EDE0] inline-flex items-center justify-center gap-1"
                >
                  {darkMode ? <Sun className="w-3 h-3 text-[#FDBA74]" /> : <Moon className="w-3 h-3" />}
                  <span>{darkMode ? (isEn ? 'Light' : 'فاتح') : isEn ? 'Dark' : 'داكن'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleSelectTab('cms_branding')}
                className="w-full py-1.5 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-[#F5EDE0] flex items-center gap-2 text-start"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#FDBA74] shrink-0" />
                <span>{isEn ? 'Platform Settings & Logo' : 'إعدادات وشعار المنصة'}</span>
              </button>
            </div>
          )}
        </div>

        {isPlatformAdmin ? (
          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              void signOutSupabase();
            }}
            className="w-full py-2.5 px-3 rounded-xl border border-rose-400/40 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30 text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Sign Out' : 'تسجيل الخروج'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              onOpenAuth();
            }}
            className="w-full py-2.5 px-3 rounded-xl bg-[#F97316] text-[#081536] hover:opacity-90 text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Sign In' : 'تسجيل الدخول'}</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col lg:flex-row gap-6">
      {/* Mobile Slide-Over Drawer */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#081536]/60 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full overflow-y-auto bg-[#0F2354] p-3 shadow-2xl">
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      {/* Desktop Collapsible Sidebar (w-72) */}
      {sidebarOpen && (
        <aside className="hidden lg:block w-72 shrink-0">
          <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl">
            {renderSidebar(false)}
          </div>
        </aside>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 space-y-5">
        {/* Back / Home / Breadcrumb Bar */}
        <div className="px-4 py-2.5 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs min-w-0">
            <button
              type="button"
              onClick={handleGoBack}
              disabled={tabHistory.length === 0}
              className="px-3 py-1.5 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#152E6B] text-[#0B1E4B] dark:text-[#EDE3D2] font-bold inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#F5EEE1]"
            >
              <BackIcon className="w-3.5 h-3.5 text-[#EA6A10]" />
              <span>{isEn ? 'Back' : 'رجوع'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('home')}
              className={`px-3 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1.5 transition-colors ${
                activeTab === 'home'
                  ? 'bg-[#0F2354] text-[#F5EDE0] border-[#0F2354]'
                  : 'border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#152E6B] text-[#0B1E4B] dark:text-[#EDE3D2] hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]'
              }`}
            >
              <LayoutGrid className={`w-3.5 h-3.5 ${activeTab === 'home' ? 'text-[#FDBA74]' : 'text-[#0F2354] dark:text-[#EA6A10]'}`} />
              <span>{isEn ? 'All Cards' : 'كل البطاقات'}</span>
            </button>
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-[#B9AC96] truncate ps-1">
              <span className="hidden sm:inline font-semibold">{isEn ? 'Super Admin' : 'السوبر أدمن'}</span>
              <CrumbChevron className="w-3.5 h-3.5 hidden sm:inline shrink-0" />
              <span className="font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0] truncate">
                {activeTab === 'smart_guide'
                  ? isEn
                    ? 'Smart User Guide'
                    : 'دليل الاستخدام الذكي'
                  : isEn
                    ? navItems.find((i) => i.id === activeTab)?.en
                    : navItems.find((i) => i.id === activeTab)?.ar}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSelectTab('smart_guide')}
            className="px-3 py-1.5 rounded-xl bg-[#0F2354]/10 dark:bg-[#F97316]/15 text-[#0F2354] dark:text-[#FDBA74] text-xs font-extrabold inline-flex items-center gap-1.5 hover:opacity-85 shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{isEn ? 'Guide' : 'دليل الاستخدام'}</span>
          </button>
        </div>

        <div className="p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="p-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] text-[#0B1E4B] dark:text-[#EDE3D2] hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C] shrink-0"
              title={isEn ? 'Toggle Sidebar' : 'إظهار / إخفاء القائمة'}
            >
              <span className="lg:hidden">
                <Menu className="w-4 h-4" />
              </span>
              <span className="hidden lg:inline">
                {sidebarOpen ? (
                  <PanelLeftClose className="w-4 h-4" />
                ) : (
                  <PanelLeftOpen className="w-4 h-4" />
                )}
              </span>
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0] truncate">
                {activeTab === 'smart_guide'
                  ? isEn
                    ? 'Smart User Guide'
                    : 'دليل الاستخدام الذكي'
                  : isEn
                    ? navItems.find((i) => i.id === activeTab)?.en
                    : navItems.find((i) => i.id === activeTab)?.ar}
              </h1>
              <p className="text-[11px] text-slate-600 dark:text-[#B9AC96] truncate">
                {isEn
                  ? 'Full multi-tenant platform administration'
                  : 'التحكم الكامل بالمنظومة والمشتركين والثيمات'}
              </p>
            </div>
          </div>

          {(isSuperAdmin || !isPlatformAdmin || hasPlatformPermission('theme_studio')) && (
            <button
              type="button"
              onClick={() => {
                resetStudioToNew(nextSuggestedThemeNumber);
                setActiveTab('theme_studio');
              }}
              className="px-4 py-2 rounded-xl bg-amber-500 text-[#081536] text-xs font-bold hover:opacity-90 inline-flex items-center gap-1.5 shadow-sm shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>{isEn ? 'Inject New Theme +' : 'ضخ ثيم جديد +'}</span>
            </button>
          )}
        </div>

        {!isPlatformAdmin && (
          <div className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-600 dark:text-rose-300 flex flex-wrap items-center justify-between gap-2">
            <span>
              {isEn
                ? `Restricted to authorized platform admins (${SUPER_ADMIN_EMAIL}). Please sign in with Google or Email.`
                : `هذه اللوحة مخصصة لفريق إدارة المنصة المصرّح لهم (${SUPER_ADMIN_EMAIL}). يرجى تسجيل الدخول.`}
            </span>
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
            >
              {isEn ? 'Sign In' : 'تسجيل الدخول'}
            </button>
          </div>
        )}

        {/* TAB: THEME INJECTION STUDIO + LIVE PREVIEW + FULL REGISTRY */}
        {activeTab === 'theme_studio' && (
          <div className="space-y-6">
            {studioSuccessMsg && (
              <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 font-bold">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{studioSuccessMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewModalTheme(allThemes[0] || draftThemeMeta)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 inline-flex items-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Open Full Preview' : 'معاينة مكبرة الآن'}</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Studio Builder Form */}
              <form
                onSubmit={(e) => void handleSubmitInjectTheme(e)}
                className="xl:col-span-5 p-5 rounded-2xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-4"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-[#254185]">
                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-amber-500" />
                    <h2 className="text-sm font-bold text-slate-900 dark:text-[#F5EDE0]">
                      {editingCustomThemeId
                        ? isEn
                          ? `Edit Theme #${studioNumber}`
                          : `تعديل الثيم #${studioNumber}`
                        : isEn
                          ? 'New Menu Theme Studio'
                          : 'تصميم وضخ ثيم منيو جديد'}
                    </h2>
                  </div>
                  {editingCustomThemeId && (
                    <button
                      type="button"
                      onClick={() => resetStudioToNew(nextSuggestedThemeNumber)}
                      className="text-[11px] font-semibold text-slate-500 hover:text-amber-600"
                    >
                      {isEn ? 'Cancel Edit' : 'إنشاء جديد بدلاً من التعديل'}
                    </button>
                  )}
                </div>

                {/* 6 Quick Designer Presets */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {isEn ? '1-Click Designer Presets:' : 'قوالب احترافية جاهزة بنقرة واحدة:'}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {CUSTOM_THEME_STARTERS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setStudioNameAr(preset.nameAr);
                          setStudioNameEn(preset.nameEn);
                          setStudioDescAr(preset.descriptionAr);
                          setStudioDescEn(preset.descriptionEn);
                          setStudioConfig(preset.config);
                        }}
                        className="p-2 rounded-xl border border-slate-200 dark:border-[#254185] hover:border-amber-500 text-start transition-colors flex items-center gap-2 text-[11px]"
                      >
                        <span
                          className="w-4 h-4 rounded-md shrink-0 border border-black/10"
                          style={{ backgroundColor: preset.config.bgHex }}
                        >
                          <span
                            className="block w-2 h-2 m-1 rounded-full"
                            style={{ backgroundColor: preset.config.accentHex }}
                          />
                        </span>
                        <span className="font-semibold truncate text-slate-800 dark:text-[#EDE3D2]">
                          {isEn ? preset.nameEn : preset.nameAr}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Theme Number + Names */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {isEn ? 'Number #' : 'الرقم #'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={studioNumber}
                      onChange={(e) => setStudioNumber(Math.max(1, Number(e.target.value) || 12))}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] font-mono font-bold text-center text-slate-900 dark:text-[#F5EDE0]"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {isEn ? 'Name (AR)' : 'الاسم بالعربي'}
                    </label>
                    <input
                      type="text"
                      required
                      value={studioNameAr}
                      onChange={(e) => setStudioNameAr(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {isEn ? 'Name (EN)' : 'الاسم بالإنجليزي'}
                    </label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={studioNameEn}
                      onChange={(e) => setStudioNameEn(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {isEn ? 'Description (AR)' : 'الوصف بالعربي'}
                    </label>
                    <input
                      type="text"
                      value={studioDescAr}
                      onChange={(e) => setStudioDescAr(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {isEn ? 'Description (EN)' : 'الوصف بالإنجليزي'}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={studioDescEn}
                      onChange={(e) => setStudioDescEn(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                    />
                  </div>
                </div>

                {/* Archetype & Layout Options */}
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {isEn ? 'Base Layout Architecture' : 'الهيكل التخطيطي'}
                    </label>
                    <select
                      value={studioConfig.archetype}
                      onChange={(e) =>
                        setStudioConfig((prev) => ({
                          ...prev,
                          archetype: e.target.value as CustomThemeArchetype,
                        }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                    >
                      <option value="bento_spotlight">{isEn ? 'Bento Spotlight' : 'شبكة بنتو المميزة'}</option>
                      <option value="luxury_atelier">{isEn ? 'Luxury Atelier' : 'أتليه فخم كلاسيكي'}</option>
                      <option value="editorial_magazine">{isEn ? 'Editorial Magazine' : 'مجلة ضيافة حديثة'}</option>
                      <option value="neon_bistro">{isEn ? 'Neon Bistro' : 'بيسترو جريء داكن'}</option>
                      <option value="cafe_minimal">{isEn ? 'Warm Cafe Minimal' : 'كافيه دافئ هادئ'}</option>
                      <option value="kiosk_split">{isEn ? 'Kiosk Split View' : 'طلب سريع منقسم'}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {isEn ? 'Category Navigation Style' : 'شكل أزرار الأقسام'}
                    </label>
                    <select
                      value={studioConfig.categoryStyle}
                      onChange={(e) =>
                        setStudioConfig((prev) => ({
                          ...prev,
                          categoryStyle: e.target.value as CustomThemeLayoutConfig['categoryStyle'],
                        }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                    >
                      <option value="pills">{isEn ? 'Soft Pills' : 'أزرار ناعمة'}</option>
                      <option value="tabs">{isEn ? 'Structured Tabs' : 'تبويبات مرتبة'}</option>
                      <option value="side_rail">{isEn ? 'Side Category Rail' : 'شريط أقسام جانبي'}</option>
                      <option value="minimal_underline">{isEn ? 'Minimal Underline' : 'خط سفلي أنيق'}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {isEn ? 'Card Corner Radius' : 'حواف البطاقات'}
                    </label>
                    <select
                      value={studioConfig.cardRadius}
                      onChange={(e) =>
                        setStudioConfig((prev) => ({
                          ...prev,
                          cardRadius: e.target.value as CustomThemeLayoutConfig['cardRadius'],
                        }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                    >
                      <option value="rounded">{isEn ? 'Rounded' : 'دائري معتدل'}</option>
                      <option value="sharp">{isEn ? 'Sharp Architectural' : 'حواف هندسية حادة'}</option>
                      <option value="pill">{isEn ? 'Extra Soft Pill' : 'ناعم مستدير جداً'}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {isEn ? 'Hero Banner Style' : 'نمط الترويسة'}
                    </label>
                    <select
                      value={studioConfig.heroStyle}
                      onChange={(e) =>
                        setStudioConfig((prev) => ({
                          ...prev,
                          heroStyle: e.target.value as CustomThemeLayoutConfig['heroStyle'],
                        }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                    >
                      <option value="spotlight_banner">{isEn ? 'Spotlight Banner' : 'لافتة رئيسية عريضة'}</option>
                      <option value="crest_header">{isEn ? 'Luxury Crest Header' : 'ترويسة ملكية'}</option>
                      <option value="split_feature">{isEn ? 'Split Feature Card' : 'بطاقة عرض مقسومة'}</option>
                      <option value="compact_strip">{isEn ? 'Compact Strip' : 'شريط سريع مدمج'}</option>
                    </select>
                  </div>
                </div>

                {/* Color Pickers + Mode */}
                <div className="p-3 rounded-xl border border-slate-200 dark:border-[#254185] bg-slate-50 dark:bg-[#081536] space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700 dark:text-[#EDE3D2]">
                      {isEn ? 'Palette & Polarity' : 'لوحة الألوان والوضع'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setStudioConfig((prev) => ({
                          ...prev,
                          isDark: !prev.isDark,
                          bgHex: !prev.isDark ? '#0B1120' : '#FAF7F2',
                          cardHex: !prev.isDark ? '#131C31' : '#FFFFFF',
                          textHex: !prev.isDark ? '#F8FAFC' : '#111827',
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#2B4A96] text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      {studioConfig.isDark ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
                      <span>{studioConfig.isDark ? (isEn ? 'Dark Mode' : 'ثيم داكن') : isEn ? 'Light Mode' : 'ثيم فاتح'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-[10px]">
                    {([
                      { key: 'bgHex' as const, label: isEn ? 'Bg' : 'الخلفية' },
                      { key: 'cardHex' as const, label: isEn ? 'Card' : 'البطاقة' },
                      { key: 'accentHex' as const, label: isEn ? 'Accent' : 'المميز' },
                      { key: 'textHex' as const, label: isEn ? 'Text' : 'النص' },
                    ]).map((c) => (
                      <label key={c.key} className="space-y-1 text-center cursor-pointer">
                        <span className="block text-slate-500 font-semibold">{c.label}</span>
                        <div className="flex flex-col items-center gap-1 p-1 rounded-lg border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354]">
                          <input
                            type="color"
                            value={studioConfig[c.key].startsWith('#') ? studioConfig[c.key] : '#D4AF37'}
                            onChange={(e) =>
                              setStudioConfig((prev) => ({ ...prev, [c.key]: e.target.value.toUpperCase() }))
                            }
                            className="w-full h-6 rounded cursor-pointer border-0 bg-transparent"
                          />
                          <span className="font-mono text-[9px] text-slate-500" dir="ltr">
                            {studioConfig[c.key]}
                          </span>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Feature Switches */}
                <div className="flex flex-wrap items-center gap-3 text-[11px]">
                  {([
                    { key: 'showSearch' as const, ar: 'شريط البحث', en: 'Search Bar' },
                    { key: 'showDescription' as const, ar: 'وصف الطبق', en: 'Dish Description' },
                    { key: 'showCalories' as const, ar: 'السعرات الحرارية', en: 'Calories' },
                  ]).map((opt) => (
                    <label key={opt.key} className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-[#D5C9B5]">
                      <input
                        type="checkbox"
                        checked={studioConfig[opt.key] !== false}
                        onChange={(e) =>
                          setStudioConfig((prev) => ({ ...prev, [opt.key]: e.target.checked }))
                        }
                        className="rounded border-slate-300 text-amber-500"
                      />
                      <span>{isEn ? opt.en : opt.ar}</span>
                    </label>
                  ))}
                </div>

                {/* Collapsible Smart CSS / HTML Extractor */}
                <div className="rounded-xl border border-slate-200 dark:border-[#254185] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowCodeImporter((v) => !v)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#081536] text-xs font-semibold text-slate-700 dark:text-[#EDE3D2] flex items-center justify-between"
                  >
                    <span className="flex items-center gap-1.5">
                      <Code2 className="w-3.5 h-3.5 text-amber-500" />
                      <span>
                        {isEn
                          ? 'Optional: Paste CSS / HTML to Extract Palette & Styles'
                          : 'اختياري: لصق كود CSS / HTML لاستخراج الألوان والتنسيق تلقائياً'}
                      </span>
                    </span>
                    <span className="text-[11px] text-amber-600">
                      {showCodeImporter ? (isEn ? 'Hide' : 'إخفاء') : isEn ? 'Open' : 'فتح'}
                    </span>
                  </button>
                  {showCodeImporter && (
                    <div className="p-3 space-y-2 border-t border-slate-200 dark:border-[#254185] text-xs">
                      <textarea
                        rows={4}
                        dir="ltr"
                        value={studioCodeInput}
                        onChange={(e) => setStudioCodeInput(e.target.value)}
                        placeholder="/* Paste CSS palette or <style> snippet e.g. background: #0D1B2A; color: #E0E1DD; accent: #F4A261 */"
                        className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] font-mono text-[11px] text-slate-900 dark:text-[#F5EDE0]"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={handleExtractCodeColors}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-slate-700 text-[11px] font-bold hover:opacity-90"
                        >
                          {isEn ? 'Extract Colors & CSS' : 'استخراج الألوان والستايل'}
                        </button>
                        {studioCssCode && (
                          <button
                            type="button"
                            onClick={() => setStudioCssCode('')}
                            className="text-[11px] text-rose-500 hover:underline"
                          >
                            {isEn ? 'Clear CSS' : 'مسح CSS'}
                          </button>
                        )}
                      </div>
                      {codeImportNotice && (
                        <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          {codeImportNotice}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Primary Inject CTA */}
                <button
                  type="submit"
                  disabled={studioBusy}
                  className="w-full py-3 px-4 rounded-xl bg-amber-500 text-[#081536] text-xs font-black hover:opacity-90 disabled:opacity-60 flex items-center justify-center gap-2 shadow-sm"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {studioBusy
                      ? isEn
                        ? 'Saving & Injecting...'
                        : 'جاري الضخ والحفظ...'
                      : editingCustomThemeId
                        ? isEn
                          ? 'Save & Update Theme Live'
                          : 'حفظ تعديلات الثيم وتحديثه فوراً'
                        : isEn
                          ? 'Inject & Publish Theme Now'
                          : 'ضخ وحفظ الثيم الآن'}
                  </span>
                </button>
              </form>

              {/* Live Side-by-Side Interactive Preview */}
              <div className="xl:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5EDE0] flex items-center gap-2">
                      <Eye className="w-4 h-4 text-amber-500" />
                      <span>
                        {isEn
                          ? 'Real-Time Interactive Menu Preview'
                          : 'معاينة حية تفاعلية للمنيو (جرّب الضغط على أي طبق)'}
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {isEn
                        ? 'Clicking any dish card opens customization; + adds to test cart; 100% bilingual.'
                        : 'كل بطاقة قابلة للضغط لفتح نافذة التخصيص، مع سلة وبحث وتبديل لغة بنفس قوة الثيمات الأساسية.'}
                    </p>
                  </div>
                  <div className="w-48">
                    <ThemeMiniMockup
                      themeId={draftThemeMeta.id}
                      isEn={isEn}
                      customTheme={draftThemeMeta.customTheme}
                      themeMeta={draftThemeMeta}
                    />
                  </div>
                </div>

                <LiveThemeInteractivePreview
                  themeMeta={draftThemeMeta}
                  isEn={isEn}
                  isRtl={isRtl}
                />
              </div>
            </div>

            {/* Full Global Themes Registry (All Built-in + Custom Injected) */}
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5EDE0] flex flex-wrap items-center gap-2">
                    <span>
                      {isEn
                        ? `All Platform Menu Themes (${allThemes.length}) — Rename, Reorder, Preview & Toggle`
                        : `سجل كل ثيمات المنصة (${allThemes.length}) — تعديل الأسماء، الترتيب، المعاينة، والإظهار`}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                      {visibleThemesCount} {isEn ? 'Visible' : 'ظاهر'}
                    </span>
                    {hiddenThemesCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-[#152E6B] text-slate-600 dark:text-[#D5C9B5] text-[10px] font-bold">
                        {hiddenThemesCount} {isEn ? 'Hidden' : 'مخفي'}
                      </span>
                    )}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isEn
                      ? 'Changes apply immediately across Landing Page, Restaurant Studios, and Public QR Menus.'
                      : 'أي تعديل على الاسم أو الترتيب أو الإظهار ينعكس فوراً على صفحة الهبوط ولوحة كل مطعم.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      const idsToShow = new Set(filteredRegistryThemes.map((t) => t.id));
                      updatePlatformConfig({
                        disabledThemes: platformConfig.disabledThemes.filter((id) => !idsToShow.has(id)),
                      });
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold hover:opacity-90"
                  >
                    {isEn ? 'Show Filtered' : 'إظهار المفلتر'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const idsToHide = filteredRegistryThemes.map((t) => t.id);
                      const merged = Array.from(new Set([...platformConfig.disabledThemes, ...idsToHide]));
                      if (merged.length >= allThemes.length) return;
                      updatePlatformConfig({ disabledThemes: merged });
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] text-slate-600 dark:text-[#D5C9B5] font-bold hover:bg-slate-100 dark:hover:bg-[#1A377C]"
                  >
                    {isEn ? 'Hide Filtered' : 'إخفاء المفلتر'}
                  </button>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2 border-b border-slate-100 dark:border-[#254185]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {ADMIN_THEME_CATEGORY_LABELS.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setThemeCategoryFilter(cat.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                        themeCategoryFilter === cat.id
                          ? 'bg-amber-500 text-[#081536]'
                          : 'bg-slate-100 dark:bg-[#152E6B] text-slate-600 dark:text-[#D5C9B5] hover:bg-slate-200 dark:hover:bg-[#21418F]'
                      }`}
                    >
                      {isEn ? cat.en : cat.ar}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={themeSearchQuery}
                  onChange={(e) => setThemeSearchQuery(e.target.value)}
                  placeholder={isEn ? 'Search # or theme name...' : 'ابحث بالرقم أو اسم الثيم...'}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-xs w-full sm:w-56"
                />
              </div>

              <div className="space-y-2.5 max-h-[680px] overflow-y-auto pe-1">
                {filteredRegistryThemes.map((t) => {
                  const realIdx = allThemes.findIndex((x) => x.id === t.id);
                  const disabled = platformConfig.disabledThemes.includes(t.id);
                  return (
                    <div
                      key={t.id}
                      draggable
                      onDragStart={() => setDragThemeIdx(realIdx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragThemeIdx !== null) {
                          updatePlatformConfig({
                            themeOrder: moveArrayItem(
                              allThemes.map((x) => x.id),
                              dragThemeIdx,
                              realIdx,
                            ),
                          });
                          setDragThemeIdx(null);
                        }
                      }}
                      className={`p-3 rounded-xl border bg-slate-50 dark:bg-[#081536] flex flex-col lg:flex-row lg:items-center gap-3 text-xs ${
                        disabled
                          ? 'opacity-65 border-slate-200 dark:border-[#254185]'
                          : 'border-slate-200 dark:border-[#254185]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 shrink-0">
                        <GripVertical className="w-4 h-4 text-slate-400 cursor-grab shrink-0" />
                        <span
                          className="w-6 h-6 rounded-lg border border-black/10 flex items-center justify-center text-[10px] font-mono font-bold text-white shrink-0"
                          style={{ backgroundColor: t.recommendedColor }}
                        >
                          {t.number}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            t.isCustom
                              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                              : 'bg-slate-200 dark:bg-[#152E6B] text-slate-600 dark:text-[#D5C9B5]'
                          }`}
                        >
                          {t.isCustom ? (isEn ? 'Injected' : 'محقون') : isEn ? 'Built-in' : 'أساسي'}
                        </span>
                      </div>

                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={t.nameAr}
                          onChange={(e) => updateThemeOverride(t.id, { nameAr: e.target.value })}
                          placeholder={isEn ? 'AR Name' : 'الاسم بالعربي'}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] font-semibold text-slate-900 dark:text-[#F5EDE0]"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={t.nameEn}
                          onChange={(e) => updateThemeOverride(t.id, { nameEn: e.target.value })}
                          placeholder="EN Name"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] font-semibold text-slate-900 dark:text-[#F5EDE0]"
                        />
                        <input
                          type="text"
                          value={isEn ? t.descriptionEn : t.descriptionAr}
                          onChange={(e) =>
                            updateThemeOverride(
                              t.id,
                              isEn ? { descriptionEn: e.target.value } : { descriptionAr: e.target.value },
                            )
                          }
                          placeholder={isEn ? 'Short description' : 'وصف مختصر للثيم'}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] text-slate-600 dark:text-[#D5C9B5]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            updatePlatformConfig({
                              themeOrder: moveArrayItem(
                                allThemes.map((x) => x.id),
                                realIdx,
                                realIdx - 1,
                              ),
                            })
                          }
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-[#254185] text-slate-500 hover:text-amber-500"
                          title={isEn ? 'Move Up' : 'لأعلى'}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updatePlatformConfig({
                              themeOrder: moveArrayItem(
                                allThemes.map((x) => x.id),
                                realIdx,
                                realIdx + 1,
                              ),
                            })
                          }
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-[#254185] text-slate-500 hover:text-amber-500"
                          title={isEn ? 'Move Down' : 'لأسفل'}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewModalTheme(t)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-[#081536] font-bold inline-flex items-center gap-1 hover:opacity-90"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Preview' : 'معاينة'}</span>
                        </button>
                        {t.isCustom && (
                          <button
                            type="button"
                            onClick={() => handleLoadThemeIntoStudio(t)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] font-semibold text-slate-700 dark:text-[#EDE3D2] hover:bg-slate-100 dark:hover:bg-[#1A377C] inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Edit' : 'تعديل'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const nextDisabled = disabled
                              ? platformConfig.disabledThemes.filter((x) => x !== t.id)
                              : [...platformConfig.disabledThemes, t.id];
                            updatePlatformConfig({ disabledThemes: nextDisabled });
                          }}
                          className={`p-1.5 rounded-lg border ${
                            !disabled
                              ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                              : 'border-slate-300 dark:border-[#2B4A96] text-slate-400'
                          }`}
                          title={disabled ? (isEn ? 'Hidden — click to enable' : 'مخفي — اضغط للتفعيل') : isEn ? 'Visible' : 'ظاهر'}
                        >
                          {!disabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        {t.isCustom && (
                          confirmDeleteThemeId === t.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  void deleteCustomTheme(t.id);
                                  setConfirmDeleteThemeId(null);
                                }}
                                className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold"
                              >
                                {isEn ? 'Confirm' : 'تأكيد'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteThemeId(null)}
                                className="px-2 py-1 rounded border border-slate-300 text-[10px]"
                              >
                                {isEn ? 'Cancel' : 'إلغاء'}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteThemeId(t.id)}
                              className="p-1.5 rounded-lg border border-rose-500/30 text-rose-500 hover:bg-rose-500/10"
                              title={isEn ? 'Delete custom theme' : 'حذف الثيم المحقون'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB: BRANDING & HERO */}
        {activeTab === 'cms_branding' && (
          <div className="space-y-6">
            <div className="p-5 rounded-xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={platformConfig.platformLogoUrl || '/assets/aistudio/Tygos_program_logo_5b286131.png'}
                    alt="TYGOS System Logo"
                    className="w-14 h-14 rounded-2xl object-cover border border-amber-500/40 shrink-0"
                  />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-[#F5EDE0] flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-amber-500" />
                      <span>{isEn ? 'Platform System Logo' : 'لوجو منظومة TYGOS (تايجوس) الرسمي'}</span>
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-[#B9AC96]">
                      {isEn
                        ? 'Synced automatically across the top navbar and landing hero.'
                        : 'تتم مزامنة الشعار تلقائياً في الهيدر العلوي وصفحة الهبوط لجميع الزوار.'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-amber-500 text-[#081536] hover:opacity-90 cursor-pointer inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Upload Logo' : 'رفع شعار المنظومة'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const uploaded = await uploadImageToSupabaseStorage(file, {
                            folder: 'platform',
                            restaurantId: 'global',
                            maxDimension: 512,
                            quality: 0.84,
                          });
                          updatePlatformConfig({ platformLogoUrl: uploaded.url });
                          setPlatformLogoNotice(
                            uploaded.usedCloudStorage
                              ? isEn
                                ? 'Logo saved to Supabase Storage.'
                                : 'تم رفع وحفظ الشعار في Supabase Storage.'
                              : isEn
                                ? 'Updated platform logo successfully.'
                                : 'تم تحديث شعار المنظومة بنجاح.',
                          );
                        } catch {
                          setPlatformLogoNotice(
                            isEn ? 'Could not process image file.' : 'تعذر قراءة ملف الصورة.',
                          );
                        }
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      updatePlatformConfig({
                        platformLogoUrl: '/assets/aistudio/Tygos_program_logo_5b286131.png',
                      });
                      setPlatformLogoNotice('');
                    }}
                    className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-[#2B4A96] text-slate-700 dark:text-[#EDE3D2] hover:bg-slate-100 dark:hover:bg-[#1A377C]"
                  >
                    {isEn ? 'Default Logo' : 'استعادة الشعار الافتراضي'}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Platform Logo URL' : 'أو أدخل رابط لوجو المنظومة مباشرة'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={platformConfig.platformLogoUrl || ''}
                    onChange={(e) => updatePlatformConfig({ platformLogoUrl: e.target.value })}
                    placeholder="/assets/aistudio/Tygos_program_logo_5b286131.png"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] font-mono text-slate-900 dark:text-[#F5EDE0]"
                  />
                </div>
                {platformLogoNotice && (
                  <div className="flex items-end text-xs font-semibold text-emerald-600 dark:text-emerald-400 pb-2">
                    {platformLogoNotice}
                  </div>
                )}
              </div>
            </div>

            <div className="p-5 rounded-xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-[#F5EDE0]">
                {isEn
                  ? 'Landing Page Headlines, Subtitles & Primary CTA'
                  : 'نصوص صفحة الهبوط والوصف وزر البداية الرئيسي'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Hero Title (AR)' : 'العنوان الرئيسي (عربي)'}
                  </label>
                  <input
                    type="text"
                    value={platformConfig.heroTitleAr}
                    onChange={(e) => updatePlatformConfig({ heroTitleAr: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Hero Title (EN)' : 'العنوان الرئيسي (إنجليزي)'}
                  </label>
                  <input
                    type="text"
                    value={platformConfig.heroTitleEn}
                    onChange={(e) => updatePlatformConfig({ heroTitleEn: e.target.value })}
                    dir="ltr"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Hero Subtitle (AR)' : 'الوصف الفرعي بالواجهة (عربي)'}
                  </label>
                  <textarea
                    rows={2}
                    value={platformConfig.heroSubtitleAr}
                    onChange={(e) => updatePlatformConfig({ heroSubtitleAr: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Hero Subtitle (EN)' : 'الوصف الفرعي بالواجهة (إنجليزي)'}
                  </label>
                  <textarea
                    rows={2}
                    dir="ltr"
                    value={platformConfig.heroSubtitleEn}
                    onChange={(e) => updatePlatformConfig({ heroSubtitleEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Primary CTA Label (AR)' : 'نص زر تسجيل المطعم (عربي)'}
                  </label>
                  <input
                    type="text"
                    value={platformConfig.ctaPrimaryAr}
                    onChange={(e) => updatePlatformConfig({ ctaPrimaryAr: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Primary CTA Label (EN)' : 'نص زر تسجيل المطعم (إنجليزي)'}
                  </label>
                  <input
                    type="text"
                    value={platformConfig.ctaPrimaryEn}
                    onChange={(e) => updatePlatformConfig({ ctaPrimaryEn: e.target.value })}
                    dir="ltr"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                  />
                </div>
              </div>
            </div>

            {/* Hero Media Slot + Layered Hero Background Image */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-[#F5EDE0] flex items-center gap-2">
                    <Film className="w-4 h-4 text-amber-500" />
                    <span>
                      {isEn
                        ? 'Hero Showcase Media Slot (Mascot / Photo / Embedded Video Link)'
                        : 'تحكم واجهة العرض في الهيرو (سنفور / صورة مخصصة / فيديو يوتيوب·تيك توك·فيسبوك / إخفاء)'}
                    </span>
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-[#B9AC96]">
                    {isEn
                      ? 'Plays inline automatically after page paint in native widescreen (16:9) or portrait (9:16) proportions.'
                      : 'يشتغل الفيديو تلقائياً جوا الصفحة بأبعاده الأصلية بدون تحميل تقيل وبالتسلسل السريع.'}
                  </p>
                </div>
              </div>

              {(() => {
                const heroMedia: HeroMediaConfig = platformConfig.heroMedia || {
                  mode: 'default_sanfor',
                  aspectPreset: 'auto',
                };
                const patchHeroMedia = (partial: Partial<HeroMediaConfig>) =>
                  updatePlatformConfig({
                    heroMedia: { ...heroMedia, ...partial },
                  });

                return (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start text-xs">
                    <div className="lg:col-span-7 space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(
                          [
                            { id: 'default_sanfor', ar: 'سنفور الافتراضي', en: 'Default Sanfor' },
                            { id: 'image', ar: 'صورة مخصصة', en: 'Custom Image' },
                            { id: 'video', ar: 'رابط فيديو', en: 'Video Link' },
                            { id: 'hidden', ar: 'إخفاء المربع', en: 'Hide Slot' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => patchHeroMedia({ mode: opt.id })}
                            className={`px-3 py-2 rounded-lg border font-bold text-center transition-colors ${
                              heroMedia.mode === opt.id
                                ? 'bg-amber-500 text-[#081536] border-amber-500'
                                : 'bg-slate-50 dark:bg-[#081536] border-slate-300 dark:border-[#2B4A96] text-slate-700 dark:text-[#EDE3D2]'
                            }`}
                          >
                            {isEn ? opt.en : opt.ar}
                          </button>
                        ))}
                      </div>

                      {heroMedia.mode === 'image' && (
                        <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-[#081536] border border-slate-200 dark:border-[#254185]">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              dir="ltr"
                              value={heroMedia.imageUrl || ''}
                              onChange={(e) => patchHeroMedia({ imageUrl: e.target.value })}
                              placeholder="https://... or /assets/..."
                              className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] font-mono"
                            />
                            <label className="px-3 py-2 rounded-lg bg-amber-500 text-[#081536] font-bold cursor-pointer inline-flex items-center gap-1.5">
                              <Upload className="w-3.5 h-3.5" />
                              <span>{isEn ? 'Upload' : 'رفع صورة'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!file) return;
                                  const uploaded = await uploadImageToSupabaseStorage(file, {
                                    folder: 'platform',
                                    restaurantId: 'global',
                                    maxDimension: 900,
                                    quality: 0.84,
                                  });
                                  patchHeroMedia({ imageUrl: uploaded.url });
                                }}
                              />
                            </label>
                          </div>
                        </div>
                      )}

                      {heroMedia.mode === 'video' && (
                        <div className="space-y-2.5 p-3 rounded-xl bg-slate-50 dark:bg-[#081536] border border-slate-200 dark:border-[#254185]">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div className="sm:col-span-2">
                              <label className="block text-slate-500 mb-1">
                                {isEn
                                  ? 'Video Link (YouTube, Shorts, TikTok, Facebook Reels, Instagram, MP4)'
                                  : 'رابط الفيديو (YouTube أو Shorts أو TikTok أو Facebook أو MP4)'}
                              </label>
                              <input
                                type="text"
                                dir="ltr"
                                value={heroMedia.videoUrl || ''}
                                onChange={(e) => patchHeroMedia({ videoUrl: e.target.value })}
                                placeholder="https://www.youtube.com/watch?v=... or https://www.tiktok.com/@user/video/..."
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] font-mono"
                              />
                            </div>
                            <div>
                              <label className="block text-slate-500 mb-1">
                                {isEn ? 'Aspect Ratio' : 'مقاس الشاشة'}
                              </label>
                              <select
                                value={heroMedia.aspectPreset || 'auto'}
                                onChange={(e) =>
                                  patchHeroMedia({ aspectPreset: e.target.value as MediaAspectPreset })
                                }
                                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354]"
                              >
                                <option value="auto">{isEn ? 'Auto Detect' : 'تلقائي حسب الرابط'}</option>
                                <option value="16:9">16:9 · {isEn ? 'Widescreen' : 'بالعرض'}</option>
                                <option value="9:16">9:16 · {isEn ? 'Story / TikTok' : 'طولي ستوري'}</option>
                                <option value="4:5">4:5 · {isEn ? 'Portrait' : 'رأسي'}</option>
                                <option value="1:1">1:1 · {isEn ? 'Square' : 'مربع'}</option>
                              </select>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {isEn
                              ? 'TikTok links with /video/ID load only that exact clip with zero prev/next feed arrows.'
                              : 'روابط تيك توك المباشرة (/video/ID) تعرض نفس الفيديو فقط بدون أسهم يمين أو شمال أو تنقل لحسابات تانية.'}
                          </p>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={heroMedia.captionAr || ''}
                          onChange={(e) => patchHeroMedia({ captionAr: e.target.value })}
                          placeholder={isEn ? 'Optional Caption (AR)' : 'تسمية توضيحية اختيارية (عربي)'}
                          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536]"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={heroMedia.captionEn || ''}
                          onChange={(e) => patchHeroMedia({ captionEn: e.target.value })}
                          placeholder="Optional Caption (EN)"
                          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536]"
                        />
                      </div>

                      {/* Hero Background Image + Opacity Slider */}
                      <div className="p-3 rounded-xl border border-slate-200 dark:border-[#254185] bg-slate-50 dark:bg-[#081536] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-slate-800 dark:text-[#F5EDE0]">
                            {isEn
                              ? 'Hero Translucent Background Image (Under Text)'
                              : 'صورة خلفية لقسم الهيرو (شفافة تحت النصوص)'}
                          </span>
                          <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400 font-bold">
                            {platformConfig.heroBackgroundOpacity ?? 18}%
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            dir="ltr"
                            value={platformConfig.heroBackgroundImageUrl || ''}
                            onChange={(e) =>
                              updatePlatformConfig({ heroBackgroundImageUrl: e.target.value })
                            }
                            placeholder={isEn ? 'Hero background image URL...' : 'رابط صورة الخلفية...'}
                            className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] font-mono"
                          />
                          <label className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-[#081536] font-bold cursor-pointer inline-flex items-center gap-1">
                            <Upload className="w-3 h-3" />
                            <span>{isEn ? 'Upload' : 'رفع'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                const uploaded = await uploadImageToSupabaseStorage(file, {
                                  folder: 'backdrops',
                                  restaurantId: 'global',
                                  maxDimension: 1200,
                                  quality: 0.78,
                                });
                                updatePlatformConfig({ heroBackgroundImageUrl: uploaded.url });
                              }}
                            />
                          </label>
                          {platformConfig.heroBackgroundImageUrl && (
                            <button
                              type="button"
                              onClick={() => updatePlatformConfig({ heroBackgroundImageUrl: '' })}
                              className="px-2.5 py-1.5 rounded-lg border border-rose-500/30 text-rose-500 font-bold"
                            >
                              {isEn ? 'Clear' : 'إزالة'}
                            </button>
                          )}
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={platformConfig.heroBackgroundOpacity ?? 18}
                          onChange={(e) =>
                            updatePlatformConfig({ heroBackgroundOpacity: Number(e.target.value) })
                          }
                          className="w-full accent-amber-500"
                        />
                      </div>
                    </div>

                    {/* Live Hero Slot Preview */}
                    <div className="lg:col-span-5 p-3 rounded-xl border border-slate-200 dark:border-[#254185] bg-slate-50 dark:bg-[#081536] space-y-2">
                      <div className="text-[11px] font-bold text-slate-500">
                        {isEn ? 'Live Hero Slot Preview' : 'معاينة فورية للمكان في الهيرو'}
                      </div>
                      {heroMedia.mode === 'hidden' ? (
                        <div className="py-10 text-center text-slate-400">
                          {isEn ? 'Hero media slot is hidden' : 'تم إخفاء هذا المربع من الهيرو'}
                        </div>
                      ) : heroMedia.mode === 'video' && heroMedia.videoUrl?.trim() ? (
                        <SmartMediaFrame
                          url={heroMedia.videoUrl}
                          kindHint="video"
                          aspectPreset={heroMedia.aspectPreset || 'auto'}
                          stagedDelayMs={0}
                          lazyOnVisible={false}
                          compact
                          title="Hero video preview"
                          isEn={isEn}
                        />
                      ) : (
                        <div className="flex justify-center py-2">
                          <img
                            src={
                              heroMedia.mode === 'image' && heroMedia.imageUrl?.trim()
                                ? heroMedia.imageUrl
                                : '/assets/aistudio/sanfor_menu_992200af.png'
                            }
                            alt="Hero slot"
                            referrerPolicy="no-referrer"
                            className="h-36 w-auto rounded-xl object-contain"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Full-Screen Entry Promotional Splash CMS + Live Preview */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-4">
              {(() => {
                const splash: LandingSplashPromoConfig = platformConfig.landingSplashOffer || {
                  enabled: false,
                  badgeAr: 'هدية ترحيبية حصرية',
                  badgeEn: 'Exclusive Welcome Gift',
                  titleAr: 'افتح منيو مطعمك الاحترافي الآن واحصل على خصم التفعيل',
                  titleEn: 'Launch Your Interactive QR Menu & Unlock Setup Bonus',
                  subtitleAr: '',
                  subtitleEn: '',
                  promoCode: 'SOUFRA2026',
                  ctaAr: 'استلام الهدية الآن',
                  ctaEn: 'Claim Welcome Gift',
                  targetAction: 'register',
                  backgroundImageUrl: '',
                  backgroundOpacity: 24,
                  videoUrl: '',
                  aspectPreset: 'auto',
                };
                const patchSplash = (partial: Partial<LandingSplashPromoConfig>) =>
                  updatePlatformConfig({ landingSplashOffer: { ...splash, ...partial } });

                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-sm font-bold text-slate-900 dark:text-[#F5EDE0] flex items-center gap-2">
                          <Gift className="w-4 h-4 text-amber-500" />
                          <span>
                            {isEn
                              ? 'Full-Screen Entry Promotional Splash (Landing Welcome Offer)'
                              : 'شاشة العرض الترحيبية الكاملة عند فتح الموقع (هدية / عرض + إغلاق X)'}
                          </span>
                        </h2>
                        <p className="text-[11px] text-slate-500 dark:text-[#B9AC96]">
                          {isEn
                            ? 'Shown immediately over the Landing page with custom background photo, opacity, promo video, X button, and Claim Gift CTA.'
                            : 'تظهر بكامل الشاشة فور فتح الموقع مع خلفية بصورة شفافة أو فيديو ترويجي وزر X للإغلاق وزر استلام الهدية.'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewSplashOpen(true)}
                          className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-[#2B4A96] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-[#1A377C]"
                        >
                          <Eye className="w-3.5 h-3.5 text-amber-500" />
                          <span>{isEn ? 'Preview Splash' : 'معاينة شاشة الهدية'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => patchSplash({ enabled: !splash.enabled })}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${
                            splash.enabled
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : 'border-slate-300 dark:border-[#2B4A96] text-slate-500'
                          }`}
                        >
                          {splash.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          <span>
                            {splash.enabled
                              ? isEn
                                ? 'Splash Enabled'
                                : 'الشاشة الترحيبية مفعلة ✓'
                              : isEn
                                ? 'Splash Disabled'
                                : 'معطّلة'}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="block text-slate-500 mb-1">
                          {isEn ? 'Badge (AR)' : 'الشارة (عربي)'}
                        </label>
                        <input
                          type="text"
                          value={splash.badgeAr}
                          onChange={(e) => patchSplash({ badgeAr: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536]"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-500 mb-1">
                          {isEn ? 'Badge (EN)' : 'الشارة (إنجليزي)'}
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={splash.badgeEn}
                          onChange={(e) => patchSplash({ badgeEn: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536]"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-500 mb-1">
                          {isEn ? 'Promo Code' : 'كود الهدية / الخصم'}
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={splash.promoCode || ''}
                          onChange={(e) => patchSplash({ promoCode: e.target.value.toUpperCase() })}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] font-mono uppercase"
                        />
                      </div>
                      <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-slate-500 mb-1">
                            {isEn ? 'Headline (AR)' : 'العنوان الكبير للعرض (عربي)'}
                          </label>
                          <input
                            type="text"
                            value={splash.titleAr}
                            onChange={(e) => patchSplash({ titleAr: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536]"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-500 mb-1">
                            {isEn ? 'Headline (EN)' : 'العنوان الكبير للعرض (إنجليزي)'}
                          </label>
                          <input
                            type="text"
                            dir="ltr"
                            value={splash.titleEn}
                            onChange={(e) => patchSplash({ titleEn: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536]"
                          />
                        </div>
                      </div>
                      <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <textarea
                          rows={2}
                          value={splash.subtitleAr}
                          onChange={(e) => patchSplash({ subtitleAr: e.target.value })}
                          placeholder={isEn ? 'Offer details (AR)' : 'تفاصيل العرض والهدية (عربي)'}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536]"
                        />
                        <textarea
                          rows={2}
                          dir="ltr"
                          value={splash.subtitleEn}
                          onChange={(e) => patchSplash({ subtitleEn: e.target.value })}
                          placeholder="Offer details (EN)"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536]"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-500 mb-1">
                          {isEn ? 'Claim Button (AR)' : 'نص زر استلام الهدية (عربي)'}
                        </label>
                        <input
                          type="text"
                          value={splash.ctaAr}
                          onChange={(e) => patchSplash({ ctaAr: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536]"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-500 mb-1">
                          {isEn ? 'Claim Button (EN)' : 'نص زر استلام الهدية (إنجليزي)'}
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={splash.ctaEn}
                          onChange={(e) => patchSplash({ ctaEn: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536]"
                        />
                      </div>
                      <div>
                        <label className="block text-slate-500 mb-1">
                          {isEn ? 'Button Target' : 'وجهة الزر'}
                        </label>
                        <select
                          value={splash.targetAction}
                          onChange={(e) =>
                            patchSplash({
                              targetAction: e.target.value as LandingSplashPromoConfig['targetAction'],
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536]"
                        >
                          <option value="register">{isEn ? 'Open Registration' : 'صفحة تسجيل المطعم'}</option>
                          <option value="menu">{isEn ? 'Open Demo QR Menu' : 'معاينة المنيو المباشر'}</option>
                          <option value="contact">{isEn ? 'Jump to Contact' : 'قسم التواصل والتجهيز'}</option>
                        </select>
                      </div>

                      {/* Background Photo + Opacity */}
                      <div className="sm:col-span-2 p-3 rounded-xl border border-slate-200 dark:border-[#254185] bg-slate-50 dark:bg-[#081536] space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold">
                            {isEn ? 'Splash Background Photo & Opacity' : 'صورة خلفية شاشة الهدية وشفافيتها'}
                          </span>
                          <span className="font-mono font-bold text-amber-600">
                            {splash.backgroundOpacity ?? 24}%
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            dir="ltr"
                            value={splash.backgroundImageUrl || ''}
                            onChange={(e) => patchSplash({ backgroundImageUrl: e.target.value })}
                            placeholder="https://..."
                            className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] font-mono"
                          />
                          <label className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-[#081536] font-bold cursor-pointer inline-flex items-center gap-1">
                            <Upload className="w-3 h-3" />
                            <span>{isEn ? 'Upload' : 'رفع'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                const uploaded = await uploadImageToSupabaseStorage(file, {
                                  folder: 'offers',
                                  restaurantId: 'global',
                                  maxDimension: 1000,
                                  quality: 0.8,
                                });
                                patchSplash({ backgroundImageUrl: uploaded.url });
                              }}
                            />
                          </label>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={splash.backgroundOpacity ?? 24}
                          onChange={(e) => patchSplash({ backgroundOpacity: Number(e.target.value) })}
                          className="w-full accent-amber-500"
                        />
                      </div>

                      {/* Optional Video inside Splash */}
                      <div className="p-3 rounded-xl border border-slate-200 dark:border-[#254185] bg-slate-50 dark:bg-[#081536] space-y-2">
                        <label className="block font-bold">
                          {isEn ? 'Optional Splash Video Link' : 'فيديو داخل شاشة الهدية (اختياري)'}
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={splash.videoUrl || ''}
                          onChange={(e) => patchSplash({ videoUrl: e.target.value })}
                          placeholder="YouTube / TikTok / Facebook / MP4"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] font-mono"
                        />
                        <select
                          value={splash.aspectPreset || 'auto'}
                          onChange={(e) =>
                            patchSplash({ aspectPreset: e.target.value as MediaAspectPreset })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354]"
                        >
                          <option value="auto">{isEn ? 'Auto Aspect' : 'مقاس تلقائي'}</option>
                          <option value="16:9">16:9</option>
                          <option value="9:16">9:16</option>
                          <option value="4:5">4:5</option>
                          <option value="1:1">1:1</option>
                        </select>
                      </div>
                    </div>

                    {previewSplashOpen && (
                      <div
                        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
                        onClick={() => setPreviewSplashOpen(false)}
                      >
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#F97316]/50 bg-[#081536] text-[#F5EDE0] shadow-2xl"
                        >
                          {splash.backgroundImageUrl && splash.backgroundImageUrl.trim() && (
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-3xl"
                            >
                              <img
                                src={splash.backgroundImageUrl}
                                alt=""
                                referrerPolicy="no-referrer"
                                style={{ opacity: (splash.backgroundOpacity ?? 24) / 100 }}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          <div className="relative z-10 p-6 sm:p-8 space-y-4">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#F97316] text-[#081536] text-xs font-extrabold">
                                <Gift className="w-4 h-4" />
                                <span>{isEn ? splash.badgeEn : splash.badgeAr}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => setPreviewSplashOpen(false)}
                                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                            <h3 className="text-xl sm:text-2xl font-extrabold text-white">
                              {isEn ? splash.titleEn : splash.titleAr}
                            </h3>
                            {(splash.subtitleAr || splash.subtitleEn) && (
                              <p className="text-xs sm:text-sm text-[#F3EBDD]/85">
                                {isEn ? splash.subtitleEn : splash.subtitleAr}
                              </p>
                            )}
                            {splash.videoUrl && splash.videoUrl.trim() && (
                              <SmartMediaFrame
                                url={splash.videoUrl}
                                kindHint="video"
                                aspectPreset={splash.aspectPreset || 'auto'}
                                stagedDelayMs={0}
                                lazyOnVisible={false}
                                title={isEn ? splash.titleEn : splash.titleAr}
                                isEn={isEn}
                              />
                            )}
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/15">
                              {splash.promoCode ? (
                                <span className="px-3 py-1.5 rounded-xl bg-white/10 font-mono text-xs font-bold text-[#FDBA74]">
                                  {splash.promoCode}
                                </span>
                              ) : (
                                <span />
                              )}
                              <button
                                type="button"
                                onClick={() => setPreviewSplashOpen(false)}
                                className="px-5 py-2 rounded-xl bg-[#F97316] text-[#081536] text-xs font-extrabold"
                              >
                                {isEn ? splash.ctaEn : splash.ctaAr}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            {/* Restaurant Owner Launch Offers Banner CMS */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-[#F5EDE0] flex items-center gap-2">
                    <Tag className="w-4 h-4 text-amber-500" />
                    <span>
                      {isEn
                        ? 'Landing Offers Banner for Restaurant Owners'
                        : 'إدارة عروض التفعيل لأصحاب المطاعم في صفحة الهبوط'}
                    </span>
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-[#B9AC96]">
                    {isEn
                      ? 'Toggle the Offers module on/off and manage promo banners shown to prospective owners (auto-synced with Sanfor).'
                      : 'إظهار أو إخفاء قسم العروض وإضافة أو تعديل عروض الاشتراك — ويتم تغذية سنفور بها تلقائياً.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updatePlatformConfig({
                        showLandingOffers: !(platformConfig.showLandingOffers ?? true),
                      })
                    }
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${
                      platformConfig.showLandingOffers ?? true
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-300 dark:border-[#2B4A96] text-slate-500'
                    }`}
                  >
                    {platformConfig.showLandingOffers ?? true ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {platformConfig.showLandingOffers ?? true
                        ? isEn
                          ? 'Offers Visible'
                          : 'قسم العروض ظاهر'
                        : isEn
                          ? 'Offers Hidden'
                          : 'قسم العروض مخفي'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const nextOffer: LandingOfferBanner = {
                        id: `offer_${Date.now()}`,
                        badgeAr: 'عرض خاص',
                        badgeEn: 'Special Offer',
                        titleAr: 'خصم تفعيل خاص لأول ٣ أشهر',
                        titleEn: 'Special Activation Discount (3 Months)',
                        subtitleAr: 'احصل على جميع شاشات الموظفين والثيمات بدون عمولات على الطلب.',
                        subtitleEn: 'Full team screens & themes with zero order commissions.',
                        promoCode: 'SOUFRA2026',
                        ctaAr: 'احصل على العرض الآن',
                        ctaEn: 'Claim Offer Now',
                        isActive: true,
                      };
                      updatePlatformConfig({
                        showLandingOffers: true,
                        landingOffers: [...(platformConfig.landingOffers || []), nextOffer],
                      });
                    }}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 text-[#081536] text-xs font-bold inline-flex items-center gap-1 hover:opacity-90"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Add Offer' : 'إضافة عرض جديد'}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {(platformConfig.landingOffers || []).map((offer, oIdx) => (
                  <div
                    key={offer.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-[#254185] bg-slate-50 dark:bg-[#081536] space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                        #{oIdx + 1} · {offer.promoCode || 'PROMO'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const next = (platformConfig.landingOffers || []).map((o) =>
                              o.id === offer.id ? { ...o, isActive: !o.isActive } : o,
                            );
                            updatePlatformConfig({ landingOffers: next });
                          }}
                          className={`px-2.5 py-1 rounded-lg border font-bold ${
                            offer.isActive
                              ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                              : 'border-slate-300 text-slate-400'
                          }`}
                        >
                          {offer.isActive ? (isEn ? 'Active' : 'مفعّل') : isEn ? 'Paused' : 'موقوف'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updatePlatformConfig({
                              landingOffers: (platformConfig.landingOffers || []).filter(
                                (o) => o.id !== offer.id,
                              ),
                            })
                          }
                          className="p-1.5 rounded-lg border border-rose-500/30 text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={offer.badgeAr}
                        onChange={(e) => {
                          const next = (platformConfig.landingOffers || []).map((o) =>
                            o.id === offer.id ? { ...o, badgeAr: e.target.value } : o,
                          );
                          updatePlatformConfig({ landingOffers: next });
                        }}
                        placeholder={isEn ? 'Badge (AR)' : 'الوسم (عربي)'}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354]"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={offer.badgeEn}
                        onChange={(e) => {
                          const next = (platformConfig.landingOffers || []).map((o) =>
                            o.id === offer.id ? { ...o, badgeEn: e.target.value } : o,
                          );
                          updatePlatformConfig({ landingOffers: next });
                        }}
                        placeholder="Badge (EN)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354]"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={offer.promoCode || ''}
                        onChange={(e) => {
                          const next = (platformConfig.landingOffers || []).map((o) =>
                            o.id === offer.id ? { ...o, promoCode: e.target.value } : o,
                          );
                          updatePlatformConfig({ landingOffers: next });
                        }}
                        placeholder="Promo Code (e.g. LAUNCH30)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] font-mono"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={offer.titleAr}
                        onChange={(e) => {
                          const next = (platformConfig.landingOffers || []).map((o) =>
                            o.id === offer.id ? { ...o, titleAr: e.target.value } : o,
                          );
                          updatePlatformConfig({ landingOffers: next });
                        }}
                        placeholder={isEn ? 'Offer Title (AR)' : 'عنوان العرض (عربي)'}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] font-semibold"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={offer.titleEn}
                        onChange={(e) => {
                          const next = (platformConfig.landingOffers || []).map((o) =>
                            o.id === offer.id ? { ...o, titleEn: e.target.value } : o,
                          );
                          updatePlatformConfig({ landingOffers: next });
                        }}
                        placeholder="Offer Title (EN)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] font-semibold"
                      />
                      <input
                        type="text"
                        value={offer.subtitleAr}
                        onChange={(e) => {
                          const next = (platformConfig.landingOffers || []).map((o) =>
                            o.id === offer.id ? { ...o, subtitleAr: e.target.value } : o,
                          );
                          updatePlatformConfig({ landingOffers: next });
                        }}
                        placeholder={isEn ? 'Offer Details (AR)' : 'تفاصيل العرض (عربي)'}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354]"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={offer.subtitleEn}
                        onChange={(e) => {
                          const next = (platformConfig.landingOffers || []).map((o) =>
                            o.id === offer.id ? { ...o, subtitleEn: e.target.value } : o,
                          );
                          updatePlatformConfig({ landingOffers: next });
                        }}
                        placeholder="Offer Details (EN)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354]"
                      />
                      <input
                        type="text"
                        value={offer.ctaAr}
                        onChange={(e) => {
                          const next = (platformConfig.landingOffers || []).map((o) =>
                            o.id === offer.id ? { ...o, ctaAr: e.target.value } : o,
                          );
                          updatePlatformConfig({ landingOffers: next });
                        }}
                        placeholder={isEn ? 'Button Text (AR)' : 'نص الزر (عربي)'}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354]"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={offer.ctaEn}
                        onChange={(e) => {
                          const next = (platformConfig.landingOffers || []).map((o) =>
                            o.id === offer.id ? { ...o, ctaEn: e.target.value } : o,
                          );
                          updatePlatformConfig({ landingOffers: next });
                        }}
                        placeholder="Button Text (EN)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB: LANDING UI, 3D, TYPOGRAPHY & COLOR ENCYCLOPEDIAS STUDIO */}
        {activeTab === 'landing_studio' && <LandingStudioTab />}

        {/* TAB: NAVIGATION, DASHBOARD TABS & THEMES DRAG/DROP */}
        {activeTab === 'cms_navigation' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Drag & Drop Top Navigation Buttons */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5EDE0]">
                  {isEn ? 'Top Bar Buttons Order' : 'ترتيب أزرار الشريط العلوي'}
                </h3>
                <span className="text-[11px] text-slate-500">
                  {isEn ? 'Drag to reorder' : 'اسحب لتغيير الترتيب'}
                </span>
              </div>
              <div className="space-y-2">
                {platformConfig.navItems.map((nav, idx) => (
                  <div
                    key={nav.id}
                    draggable
                    onDragStart={() => setDragNavIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragNavIdx !== null) {
                        updatePlatformConfig({
                          navItems: moveArrayItem(platformConfig.navItems, dragNavIdx, idx),
                        });
                        setDragNavIdx(null);
                      }
                    }}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-[#254185] bg-slate-50 dark:bg-[#081536] flex items-center gap-2 text-xs cursor-grab"
                  >
                    <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={isEn ? nav.labelEn : nav.labelAr}
                      onChange={(e) => {
                        const next = platformConfig.navItems.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                ...(isEn ? { labelEn: e.target.value } : { labelAr: e.target.value }),
                              }
                            : item,
                        );
                        updatePlatformConfig({ navItems: next });
                      }}
                      className="flex-1 bg-transparent border-b border-transparent focus:border-amber-500 outline-none font-semibold text-slate-900 dark:text-[#F5EDE0]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updatePlatformConfig({
                          navItems: moveArrayItem(platformConfig.navItems, idx, idx - 1),
                        })
                      }
                      className="p-1 text-slate-500 hover:text-amber-500"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updatePlatformConfig({
                          navItems: moveArrayItem(platformConfig.navItems, idx, idx + 1),
                        })
                      }
                      className="p-1 text-slate-500 hover:text-amber-500"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = platformConfig.navItems.map((item, i) =>
                          i === idx ? { ...item, visible: !item.visible } : item,
                        );
                        updatePlatformConfig({ navItems: next });
                      }}
                      className={`p-1.5 rounded ${
                        nav.visible ? 'text-emerald-500' : 'text-slate-400'
                      }`}
                    >
                      {nav.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 2. Drag & Drop Landing Page Sections + Editable Labels */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5EDE0]">
                  {isEn
                    ? 'Landing Page Sections Order & Labels'
                    : 'ترتيب وتعديل عناوين أقسام صفحة الهبوط'}
                </h3>
              </div>
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto">
                {platformConfig.landingSections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    draggable
                    onDragStart={() => setDragSectionIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragSectionIdx !== null) {
                        updatePlatformConfig({
                          landingSections: moveArrayItem(
                            platformConfig.landingSections,
                            dragSectionIdx,
                            idx,
                          ),
                        });
                        setDragSectionIdx(null);
                      }
                    }}
                    className="p-3 rounded-lg border border-slate-200 dark:border-[#254185] bg-slate-50 dark:bg-[#081536] space-y-2 text-xs cursor-grab"
                  >
                    <div className="flex items-center gap-2">
                      <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        value={isEn ? sec.labelEn : sec.labelAr}
                        onChange={(e) => {
                          const next = platformConfig.landingSections.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  ...(isEn
                                    ? { labelEn: e.target.value }
                                    : { labelAr: e.target.value }),
                                }
                              : item,
                          );
                          updatePlatformConfig({ landingSections: next });
                        }}
                        className="flex-1 min-w-0 bg-transparent border-b border-transparent focus:border-amber-500 outline-none font-semibold text-slate-900 dark:text-[#F5EDE0]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updatePlatformConfig({
                            landingSections: moveArrayItem(
                              platformConfig.landingSections,
                              idx,
                              idx - 1,
                            ),
                          })
                        }
                        className="p-1 text-slate-500 hover:text-amber-500"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updatePlatformConfig({
                            landingSections: moveArrayItem(
                              platformConfig.landingSections,
                              idx,
                              idx + 1,
                            ),
                          })
                        }
                        className="p-1 text-slate-500 hover:text-amber-500"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = platformConfig.landingSections.map((item, i) =>
                            i === idx ? { ...item, visible: !item.visible } : item,
                          );
                          updatePlatformConfig({ landingSections: next });
                        }}
                        className={`p-1.5 rounded ${
                          sec.visible ? 'text-emerald-500' : 'text-slate-400'
                        }`}
                      >
                        {sec.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* Section Background Image + Opacity Layering Controls */}
                    <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-200 dark:border-[#254185] text-[11px]">
                      <ImageIcon className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <input
                        type="text"
                        dir="ltr"
                        value={sec.backgroundImageUrl || ''}
                        onChange={(e) => {
                          const next = platformConfig.landingSections.map((item, i) =>
                            i === idx ? { ...item, backgroundImageUrl: e.target.value } : item,
                          );
                          updatePlatformConfig({ landingSections: next });
                        }}
                        placeholder={isEn ? 'Section background image URL...' : 'رابط صورة خلفية القسم...'}
                        className="flex-1 min-w-[140px] px-2 py-1 rounded border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] font-mono"
                      />
                      <label className="px-2 py-1 rounded bg-slate-900 text-white dark:bg-amber-500 dark:text-[#081536] font-bold cursor-pointer">
                        <span>{isEn ? 'Upload' : 'رفع'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            const uploaded = await uploadImageToSupabaseStorage(file, {
                              folder: 'backdrops',
                              restaurantId: 'global',
                              maxDimension: 1200,
                              quality: 0.78,
                            });
                            const next = platformConfig.landingSections.map((item, i) =>
                              i === idx ? { ...item, backgroundImageUrl: uploaded.url } : item,
                            );
                            updatePlatformConfig({ landingSections: next });
                          }}
                        />
                      </label>
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500 font-mono">{sec.backgroundOpacity ?? 18}%</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={sec.backgroundOpacity ?? 18}
                          onChange={(e) => {
                            const next = platformConfig.landingSections.map((item, i) =>
                              i === idx
                                ? { ...item, backgroundOpacity: Number(e.target.value) }
                                : item,
                            );
                            updatePlatformConfig({ landingSections: next });
                          }}
                          className="w-20 accent-amber-500"
                        />
                      </div>
                      {sec.backgroundImageUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = platformConfig.landingSections.map((item, i) =>
                              i === idx ? { ...item, backgroundImageUrl: '' } : item,
                            );
                            updatePlatformConfig({ landingSections: next });
                          }}
                          className="text-rose-500 font-bold"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 2B. Custom Dynamic Landing Page Sections Builder (Full Width) */}
            <div className="lg:col-span-2 p-5 rounded-xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5EDE0]">
                    {isEn
                      ? 'Custom Landing Page Sections Builder (Auto-indexed on Landing & Sanfor)'
                      : 'بناء وإضافة أقسام مخصصة في صفحة الهبوط (تظهر تلقائياً بالفهرس وتُغذّي سنفور)'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#B9AC96]">
                    {isEn
                      ? 'Add announcement blocks, partner spotlights, or custom capability guides directly onto the Landing page.'
                      : 'أضف أقساماً جديدة أو إعلانات أو مزايا إضافية وستظهر فوراً في الأكورديون والقائمة الجانبية.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const newCustom: LandingCustomSection = {
                      id: `csec_${Date.now()}`,
                      navLabelAr: 'ميزة مخصصة جديدة',
                      navLabelEn: 'New Feature Spotlight',
                      titleAr: 'تكامل متطور لإدارة الطلبات والعملاء',
                      titleEn: 'Advanced Order & Guest Integration',
                      bodyAr:
                        'اكتب هنا وصف الميزة أو الخدمة الجديدة وسيتم عرضها تلقائياً لضيوف صفحة الهبوط.',
                      bodyEn:
                        'Describe the custom capability or announcement here for instant Landing display.',
                      highlightAr: 'تحديث جديد',
                      highlightEn: 'New Capability',
                      ctaAr: 'سجّل منشأتك الآن',
                      ctaEn: 'Register Venue Now',
                      targetAction: 'register',
                      visible: true,
                    };
                    updatePlatformConfig({
                      landingCustomSections: [
                        ...(platformConfig.landingCustomSections || []),
                        newCustom,
                      ],
                    });
                  }}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 text-[#081536] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Add Custom Landing Section' : 'إضافة قسم جديد لصفحة الهبوط'}</span>
                </button>
              </div>

              {(platformConfig.landingCustomSections || []).length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-[#2B4A96] text-center text-xs text-slate-500">
                  {isEn
                    ? 'No custom landing sections yet. Click "Add Custom Landing Section" to publish one live.'
                    : 'لا توجد أقسام مخصصة بعد. اضغط "إضافة قسم جديد لصفحة الهبوط" لنشر قسم تفاعلي جديد فوراً.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {(platformConfig.landingCustomSections || []).map((csec, cIdx) => (
                    <div
                      key={csec.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-[#254185] bg-slate-50 dark:bg-[#081536] space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                          {isEn ? `Custom #${cIdx + 1}` : `قسم مخصص #${cIdx + 1}`}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updatePlatformConfig({
                                landingCustomSections: moveArrayItem(
                                  platformConfig.landingCustomSections || [],
                                  cIdx,
                                  cIdx - 1,
                                ),
                              })
                            }
                            className="p-1 text-slate-500 hover:text-amber-500"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updatePlatformConfig({
                                landingCustomSections: moveArrayItem(
                                  platformConfig.landingCustomSections || [],
                                  cIdx,
                                  cIdx + 1,
                                ),
                              })
                            }
                            className="p-1 text-slate-500 hover:text-amber-500"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updatePlatformConfig({
                                landingCustomSections: (
                                  platformConfig.landingCustomSections || []
                                ).map((s) =>
                                  s.id === csec.id ? { ...s, visible: !s.visible } : s,
                                ),
                              })
                            }
                            className={`p-1.5 rounded ${
                              csec.visible ? 'text-emerald-500' : 'text-slate-400'
                            }`}
                          >
                            {csec.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updatePlatformConfig({
                                landingCustomSections: (
                                  platformConfig.landingCustomSections || []
                                ).filter((s) => s.id !== csec.id),
                              })
                            }
                            className="p-1.5 rounded border border-rose-500/30 text-rose-500 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        <input
                          type="text"
                          value={csec.navLabelAr}
                          onChange={(e) =>
                            updatePlatformConfig({
                              landingCustomSections: (
                                platformConfig.landingCustomSections || []
                              ).map((s) =>
                                s.id === csec.id ? { ...s, navLabelAr: e.target.value } : s,
                              ),
                            })
                          }
                          placeholder={isEn ? 'Sidebar Label (AR)' : 'اسم القائمة (عربي)'}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354]"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={csec.navLabelEn}
                          onChange={(e) =>
                            updatePlatformConfig({
                              landingCustomSections: (
                                platformConfig.landingCustomSections || []
                              ).map((s) =>
                                s.id === csec.id ? { ...s, navLabelEn: e.target.value } : s,
                              ),
                            })
                          }
                          placeholder="Sidebar Label (EN)"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354]"
                        />
                        <input
                          type="text"
                          value={csec.titleAr}
                          onChange={(e) =>
                            updatePlatformConfig({
                              landingCustomSections: (
                                platformConfig.landingCustomSections || []
                              ).map((s) =>
                                s.id === csec.id ? { ...s, titleAr: e.target.value } : s,
                              ),
                            })
                          }
                          placeholder={isEn ? 'Section Title (AR)' : 'العنوان الرئيسي (عربي)'}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] font-semibold"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={csec.titleEn}
                          onChange={(e) =>
                            updatePlatformConfig({
                              landingCustomSections: (
                                platformConfig.landingCustomSections || []
                              ).map((s) =>
                                s.id === csec.id ? { ...s, titleEn: e.target.value } : s,
                              ),
                            })
                          }
                          placeholder="Section Title (EN)"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] font-semibold"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <textarea
                          rows={2}
                          value={csec.bodyAr}
                          onChange={(e) =>
                            updatePlatformConfig({
                              landingCustomSections: (
                                platformConfig.landingCustomSections || []
                              ).map((s) =>
                                s.id === csec.id ? { ...s, bodyAr: e.target.value } : s,
                              ),
                            })
                          }
                          placeholder={isEn ? 'Body Description (AR)' : 'المحتوى التفصيلي (عربي)'}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354]"
                        />
                        <textarea
                          rows={2}
                          dir="ltr"
                          value={csec.bodyEn}
                          onChange={(e) =>
                            updatePlatformConfig({
                              landingCustomSections: (
                                platformConfig.landingCustomSections || []
                              ).map((s) =>
                                s.id === csec.id ? { ...s, bodyEn: e.target.value } : s,
                              ),
                            })
                          }
                          placeholder="Body Description (EN)"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={csec.ctaAr || ''}
                          onChange={(e) =>
                            updatePlatformConfig({
                              landingCustomSections: (
                                platformConfig.landingCustomSections || []
                              ).map((s) =>
                                s.id === csec.id ? { ...s, ctaAr: e.target.value } : s,
                              ),
                            })
                          }
                          placeholder={isEn ? 'CTA Button (AR)' : 'نص الزر (عربي)'}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354]"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={csec.ctaEn || ''}
                          onChange={(e) =>
                            updatePlatformConfig({
                              landingCustomSections: (
                                platformConfig.landingCustomSections || []
                              ).map((s) =>
                                s.id === csec.id ? { ...s, ctaEn: e.target.value } : s,
                              ),
                            })
                          }
                          placeholder="CTA Button (EN)"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354]"
                        />
                        <select
                          value={csec.targetAction || 'register'}
                          onChange={(e) =>
                            updatePlatformConfig({
                              landingCustomSections: (
                                platformConfig.landingCustomSections || []
                              ).map((s) =>
                                s.id === csec.id
                                  ? {
                                      ...s,
                                      targetAction: e.target.value as LandingCustomSection['targetAction'],
                                    }
                                  : s,
                              ),
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354]"
                        >
                          <option value="register">
                            {isEn ? 'Action: Register Restaurant' : 'الإجراء: تسجيل منشأة'}
                          </option>
                          <option value="menu">
                            {isEn ? 'Action: Open Live Menu' : 'الإجراء: فتح المنيو التجريبي'}
                          </option>
                          <option value="staff">
                            {isEn ? 'Action: Staff Portal' : 'الإجراء: بوابة الموظفين'}
                          </option>
                          <option value="contact">
                            {isEn ? 'Action: Jump to Contact' : 'الإجراء: الانتقال للتواصل'}
                          </option>
                        </select>
                      </div>

                      {/* Custom Section Background Image + Opacity */}
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-[#254185] text-[11px]">
                        <ImageIcon className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <input
                          type="text"
                          dir="ltr"
                          value={csec.backgroundImageUrl || ''}
                          onChange={(e) =>
                            updatePlatformConfig({
                              landingCustomSections: (
                                platformConfig.landingCustomSections || []
                              ).map((s) =>
                                s.id === csec.id ? { ...s, backgroundImageUrl: e.target.value } : s,
                              ),
                            })
                          }
                          placeholder={isEn ? 'Background image URL...' : 'رابط صورة خلفية القسم...'}
                          className="flex-1 min-w-[160px] px-2.5 py-1 rounded border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] font-mono"
                        />
                        <label className="px-2.5 py-1 rounded bg-slate-900 text-white dark:bg-amber-500 dark:text-[#081536] font-bold cursor-pointer">
                          <span>{isEn ? 'Upload' : 'رفع'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              const uploaded = await uploadImageToSupabaseStorage(file, {
                                folder: 'backdrops',
                                restaurantId: 'global',
                                maxDimension: 1200,
                                quality: 0.78,
                              });
                              updatePlatformConfig({
                                landingCustomSections: (
                                  platformConfig.landingCustomSections || []
                                ).map((s) =>
                                  s.id === csec.id
                                    ? { ...s, backgroundImageUrl: uploaded.url }
                                    : s,
                                ),
                              });
                            }}
                          />
                        </label>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-slate-500">{csec.backgroundOpacity ?? 18}%</span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={csec.backgroundOpacity ?? 18}
                            onChange={(e) =>
                              updatePlatformConfig({
                                landingCustomSections: (
                                  platformConfig.landingCustomSections || []
                                ).map((s) =>
                                  s.id === csec.id
                                    ? { ...s, backgroundOpacity: Number(e.target.value) }
                                    : s,
                                ),
                              })
                            }
                            className="w-24 accent-amber-500"
                          />
                        </div>
                        {csec.backgroundImageUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              updatePlatformConfig({
                                landingCustomSections: (
                                  platformConfig.landingCustomSections || []
                                ).map((s) =>
                                  s.id === csec.id ? { ...s, backgroundImageUrl: '' } : s,
                                ),
                              })
                            }
                            className="text-rose-500 font-bold"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Drag & Drop Restaurant Dashboard Screens */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5EDE0]">
                  {isEn ? 'Restaurant Dashboard Screens Order' : 'ترتيب وإظهار شاشات لوحة المطعم'}
                </h3>
              </div>
              <div className="space-y-2 max-h-[380px] overflow-y-auto">
                {platformConfig.dashboardTabs.map((tabItem, idx) => (
                  <div
                    key={tabItem.id}
                    draggable
                    onDragStart={() => setDragDashIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragDashIdx !== null) {
                        updatePlatformConfig({
                          dashboardTabs: moveArrayItem(
                            platformConfig.dashboardTabs,
                            dragDashIdx,
                            idx,
                          ),
                        });
                        setDragDashIdx(null);
                      }
                    }}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-[#254185] bg-slate-50 dark:bg-[#081536] flex items-center gap-2 text-xs cursor-grab"
                  >
                    <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={isEn ? tabItem.labelEn : tabItem.labelAr}
                      onChange={(e) => {
                        const next = platformConfig.dashboardTabs.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                ...(isEn ? { labelEn: e.target.value } : { labelAr: e.target.value }),
                              }
                            : item,
                        );
                        updatePlatformConfig({ dashboardTabs: next });
                      }}
                      className="flex-1 bg-transparent border-b border-transparent focus:border-amber-500 outline-none font-semibold text-slate-900 dark:text-[#F5EDE0]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updatePlatformConfig({
                          dashboardTabs: moveArrayItem(platformConfig.dashboardTabs, idx, idx - 1),
                        })
                      }
                      className="p-1 text-slate-500 hover:text-amber-500"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updatePlatformConfig({
                          dashboardTabs: moveArrayItem(platformConfig.dashboardTabs, idx, idx + 1),
                        })
                      }
                      className="p-1 text-slate-500 hover:text-amber-500"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = platformConfig.dashboardTabs.map((item, i) =>
                          i === idx ? { ...item, visible: !item.visible } : item,
                        );
                        updatePlatformConfig({ dashboardTabs: next });
                      }}
                      className={`p-1.5 rounded ${
                        tabItem.visible ? 'text-emerald-500' : 'text-slate-400'
                      }`}
                    >
                      {tabItem.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 4. Drag & Drop All Menu Themes Order, Rename & Visibility */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5EDE0] flex items-center gap-2">
                  <Palette className="w-4 h-4 text-amber-500" />
                  <span>
                    {isEn
                      ? `All Themes (${allThemes.length}) Order, Rename & Visibility (${visibleThemesCount} Visible · ${hiddenThemesCount} Hidden)`
                      : `ترتيب وتعديل أسماء وتفعيل الثيمات (${allThemes.length}) — ${visibleThemesCount} ظاهر · ${hiddenThemesCount} مخفي`}
                  </span>
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('theme_studio')}
                  className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline"
                >
                  {isEn ? 'Open Theme Studio →' : 'فتح استوديو الضخ الكامل ←'}
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {ADMIN_THEME_CATEGORY_LABELS.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setThemeCategoryFilter(cat.id)}
                      className={`px-2 py-1 rounded text-[10px] font-bold ${
                        themeCategoryFilter === cat.id
                          ? 'bg-amber-500 text-[#081536]'
                          : 'bg-slate-100 dark:bg-[#152E6B] text-slate-600 dark:text-[#D5C9B5]'
                      }`}
                    >
                      {isEn ? cat.en : cat.ar}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={themeSearchQuery}
                  onChange={(e) => setThemeSearchQuery(e.target.value)}
                  placeholder={isEn ? 'Filter themes...' : 'فلترة الثيمات...'}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-[11px]"
                />
              </div>
              <div className="space-y-2 max-h-[420px] overflow-y-auto">
                {filteredRegistryThemes.map((meta) => {
                  const tId = meta.id;
                  const realIdx = allThemes.findIndex((x) => x.id === tId);
                  const disabled = platformConfig.disabledThemes.includes(tId);
                  return (
                    <div
                      key={tId}
                      draggable
                      onDragStart={() => setDragThemeIdx(realIdx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragThemeIdx !== null) {
                          updatePlatformConfig({
                            themeOrder: moveArrayItem(
                              allThemes.map((x) => x.id),
                              dragThemeIdx,
                              realIdx,
                            ),
                          });
                          setDragThemeIdx(null);
                        }
                      }}
                      className="p-2.5 rounded-lg border border-slate-200 dark:border-[#254185] bg-slate-50 dark:bg-[#081536] flex items-center gap-2 text-xs cursor-grab"
                    >
                      <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: meta.recommendedColor }}
                      />
                      <span className="font-mono text-[11px] text-slate-400 shrink-0">
                        #{meta.number}
                      </span>
                      <input
                        type="text"
                        value={isEn ? meta.nameEn : meta.nameAr}
                        onChange={(e) =>
                          updateThemeOverride(
                            tId,
                            isEn ? { nameEn: e.target.value } : { nameAr: e.target.value },
                          )
                        }
                        className="flex-1 min-w-0 bg-transparent border-b border-transparent focus:border-amber-500 outline-none font-semibold text-slate-900 dark:text-[#F5EDE0]"
                      />
                      <button
                        type="button"
                        onClick={() => setPreviewModalTheme(meta)}
                        className="p-1 text-slate-500 hover:text-amber-500"
                        title={isEn ? 'Preview' : 'معاينة'}
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updatePlatformConfig({
                            themeOrder: moveArrayItem(
                              allThemes.map((x) => x.id),
                              realIdx,
                              realIdx - 1,
                            ),
                          })
                        }
                        className="p-1 text-slate-500 hover:text-amber-500"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updatePlatformConfig({
                            themeOrder: moveArrayItem(
                              allThemes.map((x) => x.id),
                              realIdx,
                              realIdx + 1,
                            ),
                          })
                        }
                        className="p-1 text-slate-500 hover:text-amber-500"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const nextDisabled = disabled
                            ? platformConfig.disabledThemes.filter((x) => x !== tId)
                            : [...platformConfig.disabledThemes, tId];
                          updatePlatformConfig({ disabledThemes: nextDisabled });
                        }}
                        className={`p-1.5 rounded ${
                          !disabled ? 'text-emerald-500' : 'text-slate-400'
                        }`}
                      >
                        {!disabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB: HOME (CLEAN CARD-BASED HUB) */}
        {activeTab === 'home' && (
          <div className="space-y-6">
            {/* Compact KPI Overview Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354]">
                <div className="text-[11px] font-bold text-slate-600 dark:text-[#B9AC96]">
                  {isEn ? 'Registered Venues' : 'المنشآت المسجلة'}
                </div>
                <div className="mt-1 text-2xl font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0] tabular-nums">
                  {restaurants.length}
                </div>
              </div>
              <div className="p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354]">
                <div className="text-[11px] font-bold text-slate-600 dark:text-[#B9AC96]">
                  {isEn ? 'Total Branches' : 'إجمالي الفروع'}
                </div>
                <div className="mt-1 text-2xl font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0] tabular-nums">
                  {restaurants.reduce((sum, r) => sum + (r.branches?.length || 1), 0)}
                </div>
              </div>
              <div className="p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354]">
                <div className="text-[11px] font-bold text-slate-600 dark:text-[#B9AC96]">
                  {isEn ? 'Menu Themes' : 'قوالب القوائم'}
                </div>
                <div className="mt-1 text-2xl font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0] tabular-nums">
                  {allThemes.length}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleSelectTab('turnkey_onboarding')}
                className="p-4 rounded-2xl border border-[#EA6A10]/40 bg-[#0F2354] text-[#F5EDE0] text-start hover:bg-[#152E6B] transition-colors flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#FDBA74]">
                    {isEn ? 'Fast Onboarding' : 'تأسيس سريع'}
                  </span>
                  <Wand2 className="w-4 h-4 text-[#F97316] shrink-0" />
                </div>
                <div className="mt-1 text-sm font-extrabold leading-snug">
                  {isEn ? 'Launch Venue from Menu File' : 'تأسيس منشأة من ملف القائمة'}
                </div>
              </button>
            </div>

            {/* Organized Admin Section Cards */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                  {isEn ? 'All Management Sections' : 'جميع أقسام الإدارة'}
                </h2>
                <span className="text-[11px] font-medium text-slate-500 dark:text-[#B9AC96]">
                  {isEn ? 'Click any card to open it directly' : 'اضغط على أي بطاقة لفتح القسم مباشرة'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {navItems
                  .filter((item) => item.id !== 'home')
                  .map(({ id, ar, en, descAr, descEn, Icon, badge }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleSelectTab(id)}
                      className="group p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-white dark:bg-[#0F2354] hover:border-[#EA6A10] dark:hover:border-[#F97316] transition-all text-start flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#F5EEE1] dark:bg-[#152E6B] border border-[#DDD0B8] dark:border-[#2B4A96] flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5 text-[#0F2354] dark:text-[#FDBA74] group-hover:text-[#EA6A10] transition-colors" />
                        </div>
                        {typeof badge === 'number' && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#0F2354]/10 dark:bg-[#152E6B] text-[#0F2354] dark:text-[#FDBA74] font-mono text-[11px] font-extrabold tabular-nums">
                            {badge}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1">
                        <div className="text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0] group-hover:text-[#EA6A10] dark:group-hover:text-[#FDBA74] transition-colors">
                          {isEn ? en : ar}
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-[#B9AC96] leading-relaxed">
                          {isEn ? descEn : descAr}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] font-extrabold text-[#EA6A10]">
                        <span>{isEn ? 'Open section' : 'فتح القسم'}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </div>
                    </button>
                  ))}

                {/* Smart User Guide Card */}
                <button
                  type="button"
                  onClick={() => handleSelectTab('smart_guide')}
                  className="group p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#152E6B]/60 hover:border-[#EA6A10] transition-all text-start flex flex-col justify-between gap-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#0F2354] flex items-center justify-center shrink-0">
                    <BookOpen className="w-5 h-5 text-[#FDBA74]" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                      {isEn ? 'Smart User Guide' : 'دليل الاستخدام الذكي'}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-[#B9AC96] leading-relaxed">
                      {isEn
                        ? 'Step-by-step operating manual for every role in the platform.'
                        : 'شرح مبسط خطوة بخطوة لكل دور وشاشة داخل المنظومة.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-extrabold text-[#EA6A10]">
                    <span>{isEn ? 'Open guide' : 'فتح الدليل'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              </div>
            </div>

            {/* Recent Registered Owners & Venues Summary */}
            <div className="rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-white dark:bg-[#0F2354] overflow-hidden">
              <div className="px-4 py-3.5 border-b border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#081536]/60 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                    {isEn ? 'Registered Venues & Owner Accounts' : 'أحدث الحسابات والمنشآت المسجلة'}
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-[#B9AC96]">
                    {isEn
                      ? 'Owner contact details and instant access to each venue dashboard.'
                      : 'بيانات التواصل لكل مالك مع زر دخول مباشر للوحة منشأته.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectTab('restaurants')}
                  className="px-3 py-1.5 rounded-xl bg-[#0F2354] text-[#F5EDE0] text-xs font-bold hover:bg-[#152E6B]"
                >
                  {isEn ? 'Manage All Venues' : 'إدارة كل المنشآت'}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead className="bg-[#F5EEE1]/60 dark:bg-[#081536]/40 text-slate-600 dark:text-[#B9AC96] border-b border-[#DDD0B8] dark:border-[#254185]">
                    <tr>
                      <th className="px-4 py-2.5 text-start font-bold">{isEn ? 'Venue' : 'المنشأة'}</th>
                      <th className="px-4 py-2.5 text-start font-bold">{isEn ? 'Owner' : 'المالك'}</th>
                      <th className="px-4 py-2.5 text-start font-bold">{isEn ? 'Account Email' : 'البريد الإلكتروني'}</th>
                      <th className="px-4 py-2.5 text-start font-bold">{isEn ? 'Phone / WhatsApp' : 'الهاتف / واتساب'}</th>
                      <th className="px-4 py-2.5 text-end font-bold">{isEn ? 'Action' : 'إجراء'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DDD0B8]/60 dark:divide-[#254185]">
                    {restaurants.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-500 dark:text-[#B9AC96]">
                          {isEn ? 'No venues registered yet.' : 'لا توجد منشآت مسجلة حالياً.'}
                        </td>
                      </tr>
                    ) : (
                      restaurants.slice(0, 8).map((rest) => {
                        const isPhoneAccount = rest.ownerEmail?.endsWith('@phone.tygos.app');
                        const contactPhone = rest.ownerPhone || rest.whatsappNumber || '—';
                        return (
                          <tr key={rest.id} className="hover:bg-[#FCF8F0] dark:hover:bg-[#152E6B]/40">
                            <td className="px-4 py-3">
                              <div className="font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                                {isEn ? rest.nameEn : rest.nameAr}
                              </div>
                              <div className="text-[10px] font-mono text-slate-500 dark:text-[#B9AC96]" dir="ltr">
                                {rest.facilityCode || rest.slug} · {rest.branches?.length || 1} {isEn ? 'branches' : 'فروع'}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-800 dark:text-[#EDE3D2]">
                              {rest.ownerName || '—'}
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-[#D5C9B5]" dir="ltr">
                              {isPhoneAccount
                                ? isEn
                                  ? 'Phone Sign-In Account'
                                  : 'حساب دخول برقم الهاتف'
                                : rest.ownerEmail || '—'}
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-slate-700 dark:text-[#FDBA74]" dir="ltr">
                              {contactPhone}
                            </td>
                            <td className="px-4 py-3 text-end">
                              <button
                                type="button"
                                onClick={() => onEnterRestaurant?.(rest.id)}
                                className="px-3 py-1.5 rounded-lg bg-[#EA6A10] text-white text-[11px] font-bold hover:opacity-90 whitespace-nowrap"
                              >
                                {isEn ? 'Enter Venue' : 'دخول للمنشأة'}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB: RESTAURANTS & TENANTS */}
        {activeTab === 'restaurants' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateTenant}
              className="p-5 rounded-xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-[#F5EDE0]">
                  <Plus className="w-4 h-4 text-amber-500" />
                  <span>
                    {isEn ? 'Build New Restaurant & Initial Menu' : 'إنشاء مطعم جديد ومنيو مبدئي'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <input
                  type="text"
                  value={newNameAr}
                  onChange={(e) => setNewNameAr(e.target.value)}
                  placeholder={isEn ? 'Name (AR)' : 'اسم المطعم بالعربي'}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                />
                <input
                  type="text"
                  value={newNameEn}
                  onChange={(e) => setNewNameEn(e.target.value)}
                  placeholder={isEn ? 'Name (EN)' : 'الاسم بالإنجليزي'}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                />
                <input
                  type="text"
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value)}
                  placeholder="horus-menu"
                  dir="ltr"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0] font-mono"
                />
                <input
                  type="email"
                  value={newOwnerEmail}
                  onChange={(e) => setNewOwnerEmail(e.target.value)}
                  placeholder="owner@email.com"
                  dir="ltr"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                />
                <input
                  type="text"
                  value={newWhatsapp}
                  onChange={(e) => setNewWhatsapp(e.target.value)}
                  placeholder="2010..."
                  dir="ltr"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0] font-mono"
                />
                <select
                  value={newFacilityType}
                  onChange={(e) => setNewFacilityType(e.target.value as FacilityType)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                >
                  <option value="restaurant">{isEn ? 'RE · Restaurant' : 'RE · مطعم'}</option>
                  <option value="cafe">{isEn ? 'CO · Cafe' : 'CO · كافيه'}</option>
                  <option value="restaurant_cafe">
                    {isEn ? 'RC · Restaurant & Cafe' : 'RC · مطعم وكافيه'}
                  </option>
                </select>
                <select
                  value={newTheme}
                  onChange={(e) => setNewTheme(e.target.value as ThemeId)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                >
                  {allThemes
                    .filter((t) => !platformConfig.disabledThemes.includes(t.id))
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        #{t.number} · {isEn ? t.nameEn : t.nameAr}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-[#254185]">
                <input
                  type="text"
                  value={dishNameAr}
                  onChange={(e) => setDishNameAr(e.target.value)}
                  placeholder={
                    isEn ? 'First Dish Name (AR - optional)' : 'أول طبق بالمنيو (عربي - اختياري)'
                  }
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                />
                <input
                  type="text"
                  value={dishNameEn}
                  onChange={(e) => setDishNameEn(e.target.value)}
                  placeholder={isEn ? 'First Dish Name (EN)' : 'أول طبق بالمنيو (إنجليزي)'}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0]"
                />
                <input
                  type="number"
                  value={dishPrice}
                  onChange={(e) => setDishPrice(e.target.value)}
                  placeholder="Price"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-slate-50 dark:bg-[#081536] text-slate-900 dark:text-[#F5EDE0] tabular-nums"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-[#081536] hover:opacity-90"
                >
                  {isEn ? 'Create Restaurant & Menu' : 'إنشاء المطعم والمنيو فوراً'}
                </button>
              </div>
            </form>

            {/* Owner Birthdays */}
            <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Cake className="w-5 h-5 text-amber-500 shrink-0" />
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-[#F5EDE0]">
                      {isEn
                        ? 'Restaurant Owners Upcoming Birthdays'
                        : 'تنبيهات أعياد ميلاد ملاك المطاعم المشتركين'}
                    </h3>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <label className="text-slate-600 dark:text-[#D5C9B5] font-semibold">
                    {isEn ? 'Notify before (days):' : 'التنبيه قبل (أيام):'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={platformConfig.ownerBirthdayNotifyDaysBefore ?? 2}
                    onChange={(e) =>
                      updatePlatformConfig({
                        ownerBirthdayNotifyDaysBefore: Math.max(
                          0,
                          Math.min(30, Number(e.target.value) || 0),
                        ),
                      })
                    }
                    className="w-16 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-center font-mono font-bold"
                  />
                </div>
              </div>

              {(() => {
                const leadDays = platformConfig.ownerBirthdayNotifyDaysBefore ?? 2;
                const matches = restaurants
                  .map((r) => ({ r, days: daysUntilNextOwnerBday(r.ownerBirthDate) }))
                  .filter(
                    (x): x is { r: typeof x.r; days: number } =>
                      x.days !== null && x.days <= leadDays,
                  )
                  .sort((a, b) => a.days - b.days);
                if (matches.length === 0) {
                  return (
                    <div className="text-xs text-slate-500">
                      {isEn
                        ? `No owner birthdays within the next ${leadDays} days.`
                        : `لا توجد أعياد ميلاد لملاك المطاعم خلال الـ ${leadDays} أيام القادمة.`}
                    </div>
                  );
                }
                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {matches.map(({ r, days }) => (
                      <div
                        key={r.id}
                        className="p-3 rounded-xl border border-amber-500/30 bg-white dark:bg-[#0F2354] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-[#F5EDE0] truncate">
                            {isEn ? r.nameEn : r.nameAr}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">{r.ownerEmail}</div>
                          <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            {days === 0
                              ? isEn
                                ? 'Today!'
                                : 'اليوم!'
                              : isEn
                                ? `In ${days} days (${r.ownerBirthDate})`
                                : `بعد ${days} يوم (${r.ownerBirthDate})`}
                          </div>
                        </div>
                        <a
                          href={buildWhatsAppShareUrl(
                            r.whatsappNumber,
                            isEn
                              ? `Happy Birthday! Warm wishes from TYGOS to the owner of *${r.nameEn}*!`
                              : `كل عام وحضرتك بخير! خالص التهاني من فريق منظومة TYGOS (تايجوس) لمالك منشأة *${r.nameAr}*!`,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 inline-flex items-center gap-1 shrink-0"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Wish' : 'تهنئة'}</span>
                        </a>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600 dark:text-[#D5C9B5]">
                {demoZeroed
                  ? isEn
                    ? 'Production Clean Mode is active: built-in demo restaurants are hidden.'
                    : 'وضع البيانات الصافية مفعّل: تم إخفاء مطاعم العرض التجريبية.'
                  : isEn
                    ? 'Built-in demo restaurants are visible for quick preview.'
                    : 'مطاعم العرض التجريبية ظاهرة للمعاينة — يمكنك إخفاؤها.'}
              </div>
              <button
                type="button"
                onClick={() => toggleZeroDemoData(!demoZeroed)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-1.5 ${
                  demoZeroed
                    ? 'border border-slate-300 dark:border-[#2B4A96] text-slate-700 dark:text-[#EDE3D2] hover:bg-slate-100 dark:hover:bg-[#1A377C]'
                    : 'bg-rose-600 text-white hover:bg-rose-700'
                }`}
              >
                {demoZeroed ? <RotateCcw className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>
                  {demoZeroed
                    ? isEn
                      ? 'Restore Demo Showcase Restaurants'
                      : 'استعادة مطاعم العرض التجريبية'
                    : isEn
                      ? 'Zero Out Demo Restaurants'
                      : 'تصفير البيانات التجريبية'}
                </span>
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead className="bg-slate-50 dark:bg-[#081536]/60 text-slate-500 dark:text-[#B9AC96] border-b border-slate-200 dark:border-[#254185]">
                    <tr>
                      <th className="px-4 py-3 text-start font-medium">{isEn ? 'Restaurant' : 'المطعم'}</th>
                      <th className="px-4 py-3 text-start font-medium">{isEn ? 'Owner / Slug' : 'المالك / الرابط'}</th>
                      <th className="px-4 py-3 text-start font-medium">{isEn ? 'Theme / WhatsApp' : 'الثيم / واتساب'}</th>
                      <th className="px-4 py-3 text-start font-medium">{isEn ? 'State' : 'الحالة'}</th>
                      <th className="px-4 py-3 text-end font-medium">{isEn ? 'Controls' : 'تحكم'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {restaurants.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                          {isEn
                            ? 'Database is clean (0 restaurants registered).'
                            : 'النظام نظيف تماماً (0 مطاعم مسجلة حالياً).'}
                        </td>
                      </tr>
                    ) : (
                      restaurants.map((rest) => {
                        const isSelected = rest.id === activeRestaurantId;
                        return (
                          <tr key={rest.id} className={isSelected ? 'bg-amber-500/10' : ''}>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-slate-900 dark:text-[#F5EDE0]">
                                  {isEn ? rest.nameEn : rest.nameAr}
                                </span>
                                {rest.facilityCode && (
                                  <span
                                    className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-bold"
                                    dir="ltr"
                                  >
                                    {rest.facilityCode}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {rest.branches?.length || 1} {isEn ? 'branches' : 'فروع'} · {rest.id}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-600 dark:text-[#D5C9B5]">
                              <div>
                                {rest.ownerEmail?.endsWith('@phone.tygos.app')
                                  ? isEn
                                    ? 'Phone Sign-In Account'
                                    : 'حساب دخول برقم الهاتف'
                                  : rest.ownerEmail}
                              </div>
                              {(rest.ownerPhone || rest.whatsappNumber) && (
                                <div className="text-[11px] text-[#EA6A10] dark:text-[#FDBA74]" dir="ltr">
                                  {rest.ownerPhone || rest.whatsappNumber}
                                </div>
                              )}
                              <div className="text-slate-400">/portal/{rest.facilityCode || rest.slug}</div>
                            </td>
                            <td className="px-4 py-3 text-slate-600 dark:text-[#D5C9B5]">
                              <div className="font-mono text-[11px]">
                                {rest.activeTheme} · {rest.whatsappNumber}
                              </div>
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {TYGOS_UNITS_CATALOG.map((u) => {
                                  const activeUnits = rest.subscribedUnits || ['soufra'];
                                  const checked = activeUnits.includes(u.id);
                                  return (
                                    <button
                                      key={u.id}
                                      type="button"
                                      onClick={() => {
                                        const cur = new Set<TygosUnitId>(activeUnits);
                                        if (cur.has(u.id)) {
                                          if (cur.size <= 1) return;
                                          cur.delete(u.id);
                                        } else {
                                          cur.add(u.id);
                                        }
                                        updateRestaurant(rest.id, { subscribedUnits: Array.from(cur) });
                                      }}
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                                        checked
                                          ? 'bg-amber-500/20 border-amber-500/50 text-amber-800 dark:text-amber-300'
                                          : 'border-slate-200 dark:border-[#2B4A96] text-slate-400'
                                      }`}
                                    >
                                      {isEn ? u.id : u.nameAr.split('|')[0].trim()}
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`font-semibold ${
                                  rest.isSuspended
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                {rest.isSuspended ? (isEn ? 'Suspended' : 'موقوف') : isEn ? 'Active' : 'نشط'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-end">
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                {onEnterRestaurant && (
                                  <button
                                    type="button"
                                    onClick={() => onEnterRestaurant(rest.id)}
                                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-[#081536] font-semibold hover:opacity-90 inline-flex items-center gap-1"
                                  >
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                    <span>{isEn ? 'Manage' : 'دخول لإدارة المطعم'}</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setActiveRestaurantId(rest.id)}
                                  className={`px-3 py-1.5 rounded-lg font-medium ${
                                    isSelected
                                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40 font-semibold'
                                      : 'border border-slate-300 dark:border-[#2B4A96] text-slate-700 dark:text-[#EDE3D2]'
                                  }`}
                                >
                                  {isSelected ? (isEn ? 'Selected' : 'محدد') : isEn ? 'Inspect' : 'معاينة'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateRestaurant(rest.id, { isSuspended: !rest.isSuspended })
                                  }
                                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] text-slate-700 dark:text-[#EDE3D2] hover:bg-slate-100 dark:hover:bg-[#1A377C]"
                                >
                                  {rest.isSuspended ? (isEn ? 'Activate' : 'تفعيل') : isEn ? 'Suspend' : 'إيقاف'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB: CHECK UNLOCK & PLATFORM PROMOS */}
        {activeTab === 'governance' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5EDE0] flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-500" />
                <span>
                  {isEn
                    ? 'Closed Checks Override (Super Admin)'
                    : 'فك قفل الشيكات المغلقة (صلاحية السوبر أدمن)'}
                </span>
              </h3>
              {closedOrders.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {isEn ? 'No closed checks in active tenant.' : 'لا توجد شيكات مغلقة في هذا المطعم.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {closedOrders.map((o) => (
                    <div
                      key={o.id}
                      className="p-3 rounded-lg border border-slate-200 dark:border-[#254185] flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold">#{o.orderNumber}</span> ·{' '}
                        <span>{o.customerName}</span> ·{' '}
                        <span className="font-mono tabular-nums">{o.total.toFixed(2)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => unlockClosedOrderAsSuperAdmin(o.id)}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 text-[#081536] font-semibold flex items-center gap-1"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Unlock Check' : 'فك القفل'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-5 rounded-xl border border-slate-200 dark:border-[#254185] bg-white dark:bg-[#0F2354] space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5EDE0]">
                {isEn ? 'Platform Subscription Promos' : 'أكواد خصم المنصة'}
              </h3>
              <div className="space-y-2">
                {platformPromos.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-[#254185] flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                        {p.code}
                      </span>
                      <div className="text-slate-500 mt-0.5">
                        {isEn ? p.descriptionEn : p.descriptionAr}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => togglePlatformPromo(p.id)}
                      className={`px-3 py-1 rounded-lg border font-medium ${
                        p.isActive
                          ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                          : 'border-slate-300 text-slate-500'
                      }`}
                    >
                      {p.isActive ? (isEn ? 'Active' : 'مفعل') : isEn ? 'Disabled' : 'معطل'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* SuperAdmin-only OAuth & Cloud Domain Diagnostics */}
            <div className="p-5 rounded-xl border border-amber-500/30 bg-amber-500/5 dark:bg-[#0F2354] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5EDE0] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-500" />
                    <span>
                      {isEn
                        ? 'Super Admin OAuth & Domain Diagnostics'
                        : 'تشخيص وروابط ربط Google OAuth والدومين (للسوبر أدمن فقط)'}
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {isEn
                      ? 'Hidden from public login. Use these exact origins inside Google Cloud Console & Supabase Auth.'
                      : 'هذه البيانات مخفية تماماً عن الزوار في شاشة تسجيل الدخول وتظهر هنا للإدارة العليا فقط.'}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs" dir="ltr">
                {[
                  {
                    label: 'Authorized JavaScript Origin',
                    val: typeof window !== 'undefined' ? window.location.origin : '',
                  },
                  {
                    label: 'Supabase OAuth Callback URI',
                    val: 'https://nqittyufcmylatplnhki.supabase.co/auth/v1/callback',
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-2.5 rounded-lg bg-white dark:bg-[#081536] border border-slate-200 dark:border-[#254185] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold text-slate-400">{item.label}</div>
                      <div className="font-mono text-[11px] text-slate-800 dark:text-[#EDE3D2] truncate">
                        {item.val}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(item.val)}
                      className="px-2.5 py-1 rounded border border-slate-200 dark:border-[#2B4A96] text-[10px] font-bold hover:bg-slate-100 dark:hover:bg-[#1A377C] shrink-0"
                    >
                      Copy
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'platform_analytics' && (
          <PlatformAnalyticsTab onEnterRestaurant={onEnterRestaurant} />
        )}
        {activeTab === 'turnkey_onboarding' && (
          <TurnkeyOnboardingTab
            onOpenRestaurant={(restId) => {
              if (onEnterRestaurant) onEnterRestaurant(restId);
            }}
          />
        )}
        {activeTab === 'tygos_cms' && <TygosCmsTab />}
        {activeTab === 'platform_team' && <PlatformTeamTab />}
        {activeTab === 'sql_and_links' && <SqlAndLinksHubTab />}
        {activeTab === 'sanfor_brain' && <SanforKnowledgeFeedTab />}

        {activeTab === 'smart_guide' && (
          <SmartUserGuideTab
            mode="superadmin"
            allowedTabIds={navItems.map((n) => n.id)}
            onNavigateTab={(tabId) => handleSelectTab(tabId as SuperAdminTab)}
          />
        )}

      </main>

      {/* Full Interactive Theme Preview Modal */}
      {previewModalTheme && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewModalTheme(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl rounded-2xl border border-slate-200 dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#254185] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-4 h-4 rounded-full"
                  style={{ backgroundColor: previewModalTheme.recommendedColor }}
                />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5EDE0]">
                    #{previewModalTheme.number} · {isEn ? previewModalTheme.nameEn : previewModalTheme.nameAr}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isEn ? previewModalTheme.descriptionEn : previewModalTheme.descriptionAr}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {previewModalTheme.isCustom && (
                  <button
                    type="button"
                    onClick={() => {
                      handleLoadThemeIntoStudio(previewModalTheme);
                      setPreviewModalTheme(null);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B4A96] text-xs font-semibold hover:bg-slate-100 dark:hover:bg-[#1A377C]"
                  >
                    {isEn ? 'Edit in Studio' : 'تعديل في الاستوديو'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewModalTheme(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1A377C]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-y-auto">
              <LiveThemeInteractivePreview
                themeMeta={previewModalTheme}
                isEn={isEn}
                isRtl={isRtl}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
