import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Clock,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Laptop,
  MapPin,
  MessageCircle,
  Monitor,
  Moon,
  Palette,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  Shuffle,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
  Tablet,
  Trash2,
  Wand2,
} from 'lucide-react';
import { DEFAULT_MENU_STUDIO, useApp } from '../../contexts/AppContext';
import {
  DEFAULT_HAPPY_HOUR,
  DENSITY_MODES,
  DISPLAY_MODES,
  IMAGE_SHAPES,
  isHappyHourActive,
  RADIUS_PRESETS,
  STUDIO_COLOR_SKINS,
  SURFACE_STYLES,
} from '../../data/menuPreviewAssets';
import { MENU_STYLE_PACKS } from '../../data/menuStylePacks';
import { INITIAL_CATEGORIES, INITIAL_MENU_ITEMS } from '../../data/seedStore';
import { COLOR_PRESETS } from '../../data/themes';
import {
  buildBilingualFontCssVars,
  DEFAULT_MENU_TYPOGRAPHY,
  normalizeTypographyConfig,
} from '../../data/typographyCatalog';
import {
  DEFAULT_DARK_THEME_COLORS,
  DEFAULT_LIGHT_THEME_COLORS,
  getContrastRatio,
  resolvePolaritySafeThemeColors,
} from '../../lib/contrastGuard';
import {
  convertImageToBookletPage,
  convertPdfFileToBookletPages,
} from '../../lib/pdfToBookletPages';
import {
  GadaanaMenuConfig,
  HappyHourConfig,
  ItemSize,
  MenuColorMode,
  MenuItem,
  MenuStudioConfig,
  ThemeCategory,
  ThemeColorSet,
  ThemeId,
  TypographyConfig,
} from '../../types/soufra';
import { CartEntry, MenuThemeLayouts } from '../menu/MenuThemeLayouts';
import { SmartDealsRibbon } from '../menu/SmartDealsRibbon';
import { ThemeMiniMockup } from '../menu/ThemeMiniMockup';
import { BilingualTypographyControls } from '../studio/BilingualTypographyControls';
import { ColorEncyclopediaPicker } from '../studio/ColorEncyclopediaPicker';

interface ThemeCustomizerTabProps {
  onPreviewLive?: () => void;
}

const STUDIO_CATEGORY_TABS: Array<{ id: 'all' | ThemeCategory; ar: string; en: string }> = [
  { id: 'all', ar: 'كل الثيمات', en: 'All Themes' },
  { id: 'interactive-3d', ar: '3D وتفاعلي', en: '3D & Interactive' },
  { id: 'drawer-navigation', ar: 'أدراج وقوائم', en: 'Navigation' },
  { id: 'editorial-classic', ar: 'فاخر وكلاسيكي', en: 'Editorial' },
  { id: 'visual-cards', ar: 'بطاقات وصور', en: 'Visual Cards' },
  { id: 'compact-express', ar: 'مضغوط وسريع', en: 'Express POS' },
];

export function ThemeCustomizerTab({ onPreviewLive }: ThemeCustomizerTabProps) {
  const {
    lang,
    activeRestaurant,
    platformConfig,
    allThemes,
    categories,
    menuItems,
    updateThemeSettings,
  } = useApp();
  const isEn = lang === 'en';
  const isRtl = !isEn;
  const [savedNotice, setSavedNotice] = useState(false);
  const [editingPolarity, setEditingPolarity] = useState<'light' | 'dark'>(() =>
    activeRestaurant.colorMode === 'dark' ? 'dark' : 'light',
  );
  const [showGadaanaStudio, setShowGadaanaStudio] = useState<boolean>(
    activeRestaurant.activeTheme === 'theme-10',
  );
  const [pdfProgressMsg, setPdfProgressMsg] = useState('');

  // Themes gallery filter & search
  const [themeCatFilter, setThemeCatFilter] = useState<'all' | ThemeCategory>('all');
  const [themeSearch, setThemeSearch] = useState('');

  // Live device preview state
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'tablet' | 'desktop'>('mobile');
  const [previewSelectedCat, setPreviewSelectedCat] = useState('all');
  const [previewSearch, setPreviewSearch] = useState('');
  const [previewCart, setPreviewCart] = useState<CartEntry[]>([]);
  const [previewFavs, setPreviewFavs] = useState<string[]>([]);

  const visibleThemes = allThemes.filter(
    (t) => !platformConfig.disabledThemes.includes(t.id),
  );

  const displayThemes = visibleThemes.length > 0 ? visibleThemes : allThemes;
  const filteredThemes = useMemo(() => {
    const q = themeSearch.trim().toLowerCase();
    return displayThemes.filter((t) => {
      if (themeCatFilter !== 'all' && t.category !== themeCatFilter) return false;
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
  }, [displayThemes, themeCatFilter, themeSearch]);

  const activeMeta = allThemes.find((t) => t.id === activeRestaurant.activeTheme) || allThemes[0];

  const menuStudio: MenuStudioConfig = {
    ...DEFAULT_MENU_STUDIO,
    ...(activeRestaurant.menuStudio || {}),
    happyHour: {
      ...DEFAULT_HAPPY_HOUR,
      ...(activeRestaurant.menuStudio?.happyHour || {}),
    },
  };

  const happyHourConfig: HappyHourConfig = menuStudio.happyHour || DEFAULT_HAPPY_HOUR;
  const happyHourLive = isHappyHourActive(happyHourConfig);

  const gadaanaConfig: GadaanaMenuConfig = activeRestaurant.gadaanaMenu || {
    pages: [],
    contactPhones: [],
    whatsappPhone: activeRestaurant.whatsappNumber || '',
    addressAr: '',
    addressEn: '',
    bookletSubtitleAr: '',
    bookletSubtitleEn: '',
  };

  const notifySaved = () => {
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  const applySettings = (
    theme: ThemeId,
    primaryColor: string,
    colorMode: MenuColorMode,
    menuColumns: 1 | 2 | 3,
    dualColors?: {
      lightThemeColors?: Partial<ThemeColorSet>;
      darkThemeColors?: Partial<ThemeColorSet>;
      menuTypography?: TypographyConfig;
      menuStudio?: MenuStudioConfig;
      gadaanaMenu?: GadaanaMenuConfig;
    },
  ) => {
    updateThemeSettings(theme, primaryColor, colorMode, menuColumns, dualColors);
    notifySaved();
  };

  const updateStudioPatch = (patch: Partial<MenuStudioConfig>) => {
    applySettings(
      activeRestaurant.activeTheme,
      activeRestaurant.primaryColor,
      activeRestaurant.colorMode,
      activeRestaurant.menuColumns,
      { menuStudio: { ...menuStudio, ...patch } },
    );
  };

  const updateHappyHourPatch = (patch: Partial<HappyHourConfig>) => {
    updateStudioPatch({
      happyHour: {
        ...happyHourConfig,
        ...patch,
      },
    });
  };

  const updateGadaanaPatch = (patch: Partial<GadaanaMenuConfig>) => {
    applySettings(
      activeRestaurant.activeTheme,
      activeRestaurant.primaryColor,
      activeRestaurant.colorMode,
      activeRestaurant.menuColumns,
      { gadaanaMenu: { ...gadaanaConfig, ...patch } },
    );
  };

  const currentLightBase: Partial<ThemeColorSet> = {
    ...(activeMeta.lightColors || DEFAULT_LIGHT_THEME_COLORS),
    ...(activeRestaurant.lightThemeColors || {}),
    accentHex:
      activeRestaurant.lightThemeColors?.accentHex ||
      activeMeta.lightColors?.accentHex ||
      activeRestaurant.primaryColor ||
      DEFAULT_LIGHT_THEME_COLORS.accentHex,
  };

  const currentDarkBase: Partial<ThemeColorSet> = {
    ...(activeMeta.darkColors || DEFAULT_DARK_THEME_COLORS),
    ...(activeRestaurant.darkThemeColors || {}),
    accentHex:
      activeRestaurant.darkThemeColors?.accentHex ||
      activeMeta.darkColors?.accentHex ||
      activeRestaurant.primaryColor ||
      DEFAULT_DARK_THEME_COLORS.accentHex,
  };

  const isPreviewDark =
    activeRestaurant.colorMode === 'dark'
      ? true
      : activeRestaurant.colorMode === 'light'
        ? false
        : editingPolarity === 'dark' || activeMeta.isDark;

  const resolvedEditorColors = resolvePolaritySafeThemeColors(
    editingPolarity === 'dark',
    currentLightBase,
    currentDarkBase,
  );

  const resolvedLiveColors = resolvePolaritySafeThemeColors(
    isPreviewDark,
    currentLightBase,
    currentDarkBase,
  );

  const headingContrast = getContrastRatio(resolvedEditorColors.headingHex, resolvedEditorColors.cardHex);
  const bodyContrast = getContrastRatio(resolvedEditorColors.textHex, resolvedEditorColors.cardHex);

  const handleUpdatePolarityColor = (key: keyof ThemeColorSet, hex: string) => {
    if (editingPolarity === 'light') {
      const nextLight: Partial<ThemeColorSet> = {
        ...currentLightBase,
        [key]: hex,
      };
      applySettings(
        activeRestaurant.activeTheme,
        key === 'accentHex' ? hex : activeRestaurant.primaryColor,
        activeRestaurant.colorMode,
        activeRestaurant.menuColumns,
        { lightThemeColors: nextLight },
      );
    } else {
      const nextDark: Partial<ThemeColorSet> = {
        ...currentDarkBase,
        [key]: hex,
      };
      applySettings(
        activeRestaurant.activeTheme,
        key === 'accentHex' ? hex : activeRestaurant.primaryColor,
        activeRestaurant.colorMode,
        activeRestaurant.menuColumns,
        { darkThemeColors: nextDark },
      );
    }
  };

  const handleResetPolarityColors = () => {
    if (editingPolarity === 'light') {
      const base = activeMeta.lightColors || DEFAULT_LIGHT_THEME_COLORS;
      applySettings(
        activeRestaurant.activeTheme,
        base.accentHex,
        activeRestaurant.colorMode,
        activeRestaurant.menuColumns,
        { lightThemeColors: { ...base } },
      );
    } else {
      const base = activeMeta.darkColors || DEFAULT_DARK_THEME_COLORS;
      applySettings(
        activeRestaurant.activeTheme,
        base.accentHex,
        activeRestaurant.colorMode,
        activeRestaurant.menuColumns,
        { darkThemeColors: { ...base } },
      );
    }
  };

  const handleApplyColorSkin = (skin: (typeof STUDIO_COLOR_SKINS)[number]) => {
    const palettePatch: Partial<ThemeColorSet> = {
      bgHex: skin.base100,
      cardHex: skin.base200,
      borderHex: skin.base300,
      headingHex: skin.baseContent,
      textHex: skin.secondaryText,
      accentHex: skin.primary,
    };
    setEditingPolarity(skin.mode);
    applySettings(
      activeRestaurant.activeTheme,
      skin.primary,
      skin.mode,
      activeRestaurant.menuColumns,
      skin.mode === 'light'
        ? { lightThemeColors: palettePatch }
        : { darkThemeColors: palettePatch },
    );
  };

  const handleShuffleStyle = () => {
    const randomSkin =
      STUDIO_COLOR_SKINS[Math.floor(Math.random() * STUDIO_COLOR_SKINS.length)] || STUDIO_COLOR_SKINS[0];
    const randomSurface =
      SURFACE_STYLES[Math.floor(Math.random() * SURFACE_STYLES.length)]?.id || 'elevated';
    const randomMotion = (['smooth-up', 'slide-sides', 'zoom-in', 'flip-3d'] as const)[
      Math.floor(Math.random() * 4)
    ];
    const randomShape = IMAGE_SHAPES[Math.floor(Math.random() * IMAGE_SHAPES.length)]?.id || 'default';
    setEditingPolarity(randomSkin.mode);
    const palettePatch: Partial<ThemeColorSet> = {
      bgHex: randomSkin.base100,
      cardHex: randomSkin.base200,
      borderHex: randomSkin.base300,
      headingHex: randomSkin.baseContent,
      textHex: randomSkin.secondaryText,
      accentHex: randomSkin.primary,
    };
    applySettings(
      activeRestaurant.activeTheme,
      randomSkin.primary,
      randomSkin.mode,
      activeRestaurant.menuColumns,
      {
        ...(randomSkin.mode === 'light'
          ? { lightThemeColors: palettePatch }
          : { darkThemeColors: palettePatch }),
        menuStudio: {
          ...menuStudio,
          surfaceStyle: randomSurface,
          imageShape: randomShape,
          motionStyle: randomMotion,
          tilt3D: true,
        },
      },
    );
  };

  // Data for Interactive Live Preview
  const previewCats = useMemo(() => {
    if (categories.length > 0) return categories;
    return INITIAL_CATEGORIES.filter((c) => c.restaurantId === 'rest_saffron');
  }, [categories]);

  const previewAllItems = useMemo(() => {
    const visible = menuItems.filter((i) => !i.isHidden);
    if (visible.length > 0) return visible;
    return INITIAL_MENU_ITEMS.filter((i) => i.restaurantId === 'rest_saffron');
  }, [menuItems]);

  const previewVisibleItems = useMemo(() => {
    const q = previewSearch.trim().toLowerCase();
    return previewAllItems.filter((item) => {
      if (previewSelectedCat !== 'all' && item.categoryId !== previewSelectedCat) return false;
      if (q) {
        return (
          item.nameAr.toLowerCase().includes(q) ||
          item.nameEn.toLowerCase().includes(q) ||
          item.descriptionAr.toLowerCase().includes(q) ||
          item.descriptionEn.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [previewAllItems, previewSelectedCat, previewSearch]);

  const previewCartCount = previewCart.reduce((s, c) => s + c.quantity, 0);
  const previewCartSubtotal = previewCart.reduce((s, c) => s + c.unitPrice * c.quantity, 0);

  const previewQuickAdd = (item: MenuItem) => {
    const key = `${item.id}_studio_preview`;
    setPreviewCart((prev) => {
      const existing = prev.find((e) => e.key === key);
      if (existing) {
        return prev.map((e) => (e.key === key ? { ...e, quantity: e.quantity + 1 } : e));
      }
      return [...prev, { key, item, addonNames: [], unitPrice: item.basePrice, quantity: 1 }];
    });
  };

  const previewQuickAddVariant = (item: MenuItem, size: ItemSize) => {
    const sizeName = isEn ? size.nameEn : size.nameAr;
    const key = `${item.id}_${sizeName}_studio_preview`;
    setPreviewCart((prev) => {
      const existing = prev.find((e) => e.key === key);
      if (existing) {
        return prev.map((e) => (e.key === key ? { ...e, quantity: e.quantity + 1 } : e));
      }
      return [...prev, { key, item, sizeName, addonNames: [], unitPrice: size.price, quantity: 1 }];
    });
  };

  const previewQuickDecrement = (itemId: string) => {
    setPreviewCart((prev) => {
      const target = prev.find((e) => e.item.id === itemId);
      if (!target) return prev;
      return prev
        .map((e) => (e.key === target.key ? { ...e, quantity: e.quantity - 1 } : e))
        .filter((e) => e.quantity > 0);
    });
  };

  const previewTypographyVars = useMemo(
    () =>
      buildBilingualFontCssVars(
        normalizeTypographyConfig(activeRestaurant.menuTypography, DEFAULT_MENU_TYPOGRAPHY),
        lang,
      ),
    [activeRestaurant.menuTypography, lang],
  );

  const colorFields: Array<{ key: keyof ThemeColorSet; ar: string; en: string }> = [
    { key: 'bgHex', ar: 'خلفية الصفحة', en: 'Page Background' },
    { key: 'cardHex', ar: 'خلفية البطاقات', en: 'Card Surface' },
    { key: 'headingHex', ar: 'لون العناوين', en: 'Headings Ink' },
    { key: 'textHex', ar: 'لون النص الثانوي', en: 'Secondary Text' },
    { key: 'accentHex', ar: 'لون الأسعار والأزرار', en: 'Prices & Accent' },
    { key: 'borderHex', ar: 'لون الحدود', en: 'Border Hairline' },
  ];

  return (
    <div className="space-y-6 overflow-x-clip">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E6D9C3] dark:border-slate-800">
        <div>
          <h2 className="text-xl font-extrabold text-[#0E1B3D] dark:text-white">
            {isEn
              ? 'Menu Theme Studio, Color Store & Live Device Preview'
              : 'استوديو المنيو الشامل، متجر الألوان، والمعاينة الحية للأجهزة'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {isEn
              ? `Customize all ${displayThemes.length} built-in & 3D themes with 16 color skins, multi-axis surface/shape/density controls, Happy Hour, and instant live device preview.`
              : `خصّص كل الـ ${displayThemes.length} ثيم (3D ومتحرك وكلاسيك) مع ١٦ باقة ألوان معممة، تحكم في الأسطح والأشكال والكثافة، وساعة السعادة ومعاينة لحظية.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedNotice && (
            <span className="px-3 py-1.5 rounded-lg bg-[#2F8F5B]/15 border border-[#2F8F5B]/40 text-[#2F8F5B] dark:text-emerald-400 text-xs font-bold flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>{isEn ? 'Theme Applied & Saved' : 'تم تطبيق الثيم والحفظ ✓'}</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleShuffleStyle}
            className="px-3.5 py-2 text-xs font-bold rounded-lg border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0E1B3D] dark:text-white hover:border-[#E8833A] flex items-center gap-1.5"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#E8833A]" />
            <span>{isEn ? 'Shuffle Style' : 'مظهر عشوائي ذكي'}</span>
          </button>
          {onPreviewLive && (
            <button
              type="button"
              onClick={onPreviewLive}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-[#E8833A] text-white hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap shadow-sm"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{isEn ? 'Open Full Public Menu' : 'فتح المنيو العام الكامل'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Menu Readiness Status Bar */}
      <div className="p-3.5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900/90 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="px-2.5 py-1 rounded-lg bg-[#14285A] text-white font-extrabold">
            #{activeMeta.number} · {isEn ? activeMeta.nameEn : activeMeta.nameAr}
          </span>
          <span
            className={`px-2.5 py-1 rounded-lg font-bold inline-flex items-center gap-1 ${
              headingContrast >= 4.5
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {isEn ? `Contrast ${headingContrast.toFixed(1)}:1` : `تباين ${headingContrast.toFixed(1)}:1`}
            </span>
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[#FBF7EF] dark:bg-slate-800 border border-[#E6D9C3] dark:border-slate-700 font-semibold text-[#0E1B3D] dark:text-slate-200">
            {categories.length} {isEn ? 'categories' : 'تصنيف'} · {menuItems.filter((m) => !m.isHidden).length}{' '}
            {isEn ? 'visible dishes' : 'صنف ظاهر'}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[#FBF7EF] dark:bg-slate-800 border border-[#E6D9C3] dark:border-slate-700 font-semibold text-[#0E1B3D] dark:text-slate-200">
            {menuStudio.surfaceStyle || 'bordered'} · {menuStudio.densityMode || 'comfortable'} · 3D{' '}
            {menuStudio.tilt3D ? 'ON' : 'OFF'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowGadaanaStudio((prev) => !prev)}
          className={`px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5 border transition-colors ${
            showGadaanaStudio || activeRestaurant.activeTheme === 'theme-10'
              ? 'bg-[#14285A] text-white border-[#14285A]'
              : 'bg-[#FBF7EF] dark:bg-slate-800 text-[#0E1B3D] dark:text-slate-200 border-[#E6D9C3] dark:border-slate-700 hover:border-[#E8833A]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 text-[#E8833A]" />
          <span>
            {isEn
              ? `Gadaana PDF Booklet (${gadaanaConfig.pages.length})`
              : `منيو الجدعنة PDF والصور (${gadaanaConfig.pages.length})`}
          </span>
        </button>
      </div>

      {/* Main Split Studio Workspace: Controls (7 cols) + Sticky Live Device Preview (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: STUDIO CONTROLS & THEMES REGISTRY */}
        <div className="xl:col-span-7 space-y-6">
          {/* 1. Themes Library Browser (45+ Themes with Category Filters + Search) */}
          <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn
                    ? `Menu Architecture Library (${filteredThemes.length}/${displayThemes.length})`
                    : `مكتبة ثيمات المنيو المعمارية (${filteredThemes.length}/${displayThemes.length})`}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn
                    ? 'Switch cleanly between 3D WebGL stage, Tri-Fold brochure, Swipe Deck, Book Flip, Kiosk, and Express lists.'
                    : 'اختر بين ثيمات الـ 3D والـ WebGL والبروشور المطوي وكتاب الصفحات والسحب والكاشير السريع.'}
                </p>
              </div>
              <div className="relative w-full sm:w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5" />
                <input
                  type="text"
                  value={themeSearch}
                  onChange={(e) => setThemeSearch(e.target.value)}
                  placeholder={isEn ? 'Search # or name...' : 'بحث بالرقم أو الاسم...'}
                  className="w-full ps-8 pe-3 py-1.5 rounded-lg border border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF] dark:bg-slate-950 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {STUDIO_CATEGORY_TABS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setThemeCatFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                    themeCatFilter === cat.id
                      ? 'bg-[#14285A] text-white border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950 dark:border-[#E8833A]'
                      : 'bg-[#FBF7EF] dark:bg-slate-800 border-[#E6D9C3] dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#E8833A]'
                  }`}
                >
                  {isEn ? cat.en : cat.ar}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[540px] overflow-y-auto pe-1">
              {filteredThemes.map((theme) => {
                const isActive = activeRestaurant.activeTheme === theme.id;
                const swatchColors = [
                  theme.lightColors?.bgHex || theme.bgPreview,
                  theme.lightColors?.cardHex || theme.cardPreview,
                  theme.recommendedColor,
                ];
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      if (theme.id === 'theme-10') setShowGadaanaStudio(true);
                      applySettings(
                        theme.id,
                        theme.recommendedColor,
                        theme.isDark ? 'dark' : 'light',
                        activeRestaurant.menuColumns,
                        {
                          lightThemeColors: theme.lightColors || DEFAULT_LIGHT_THEME_COLORS,
                          darkThemeColors: theme.darkColors || DEFAULT_DARK_THEME_COLORS,
                        },
                      );
                    }}
                    className={`text-start p-3.5 rounded-2xl border transition-all bg-[#FBF7EF] dark:bg-slate-950 space-y-2.5 ${
                      isActive
                        ? 'border-[#14285A] ring-2 ring-[#E8833A]/60 dark:border-[#E8833A]'
                        : 'border-[#E6D9C3] dark:border-slate-800 hover:border-[#14285A]/50 dark:hover:border-slate-600'
                    }`}
                  >
                    <ThemeMiniMockup
                      themeId={theme.id}
                      isEn={isEn}
                      customTheme={theme.customTheme}
                      themeMeta={theme}
                    />

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-xs font-extrabold text-[#0E1B3D] dark:text-white truncate">
                        #{theme.number} · {isEn ? theme.nameEn : theme.nameAr}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-[#E6D9C3] dark:border-slate-700 bg-white/80 dark:bg-slate-800">
                          {swatchColors.map((hex, i) => (
                            <span
                              key={`${theme.id}-sw-${i}`}
                              className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/20"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                        {isActive && <Check className="w-4 h-4 text-[#E8833A] shrink-0" />}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                      {isEn ? theme.descriptionEn : theme.descriptionAr}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Generalized Color Store (16 Studio Color Skins across ALL Themes) */}
          <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#E8833A]" />
                <div>
                  <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn ? 'Universal Color Store (16 Curated Skins)' : 'متجر الألوان المعمّم لكل الثيمات (١٦ باقة لونية)'}
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {isEn
                      ? 'Apply any skin across all 45+ menu architectures with instant Light/Dark harmony.'
                      : 'طبّق أي باقة ألوان بضغطة واحدة على أي من الـ ٤٥+ ثيم مع توازن تلقائي للنصوص.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {STUDIO_COLOR_SKINS.map((skin) => {
                const activeSkin =
                  activeRestaurant.primaryColor.toLowerCase() === skin.primary.toLowerCase() &&
                  ((skin.mode === 'light' && activeRestaurant.lightThemeColors?.bgHex?.toLowerCase() === skin.base100.toLowerCase()) ||
                    (skin.mode === 'dark' && activeRestaurant.darkThemeColors?.bgHex?.toLowerCase() === skin.base100.toLowerCase()));
                return (
                  <button
                    key={skin.id}
                    type="button"
                    onClick={() => handleApplyColorSkin(skin)}
                    className={`p-2.5 rounded-xl border text-start transition-all space-y-1.5 ${
                      activeSkin
                        ? 'border-[#E8833A] ring-2 ring-[#E8833A]/40'
                        : 'border-[#E6D9C3] dark:border-slate-700 hover:border-[#E8833A]'
                    }`}
                    style={{ backgroundColor: skin.base100, color: skin.baseContent }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: skin.primary }} />
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: skin.accent }} />
                        <span
                          className="w-3 h-3 rounded-full border border-black/15"
                          style={{ backgroundColor: skin.base200 }}
                        />
                      </div>
                      <span className="text-[9px] font-mono uppercase opacity-65">
                        {skin.mode === 'dark' ? 'DARK' : 'LIGHT'}
                      </span>
                    </div>
                    <div className="text-[11px] font-extrabold truncate">
                      {isEn ? skin.nameEn : skin.nameAr}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Multi-Axis Studio Controls (Display Mode, Surface, Image Shape, Density, Radius, 3D Motion) */}
          <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#E8833A]" />
                <div>
                  <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn ? 'Multi-Axis Visual & 3D Motion Studio' : 'استوديو الأسطح والأشكال والـ 3D والحركة'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isEn
                      ? 'Fine-tune surface depth, photo framing, card density, corner radius, and 3D interactions across every theme.'
                      : 'تحكم في عمق البطاقات وإطار الصور وكثافة العرض واستدارة الحواف وحركات الـ 3D على كل الثيمات.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => updateStudioPatch({ ...DEFAULT_MENU_STUDIO })}
                className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isEn ? 'Reset Studio' : 'استعادة الافتراضي'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {/* Display Mode */}
              <div className="p-3 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-950 space-y-2">
                <div className="font-bold text-[#0E1B3D] dark:text-slate-200">
                  {isEn ? 'Display Presentation Mode' : 'نمط العرض والحركة'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {DISPLAY_MODES.map((dm) => (
                    <button
                      key={dm.id}
                      type="button"
                      onClick={() => updateStudioPatch({ displayMode: dm.id })}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-colors ${
                        (menuStudio.displayMode || 'animated') === dm.id
                          ? 'bg-[#14285A] text-white border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950'
                          : 'bg-white dark:bg-slate-900 border-[#E6D9C3] dark:border-slate-700'
                      }`}
                    >
                      {isEn ? dm.en : dm.ar}
                    </button>
                  ))}
                </div>
              </div>

              {/* Surface Style */}
              <div className="p-3 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-950 space-y-2">
                <div className="font-bold text-[#0E1B3D] dark:text-slate-200">
                  {isEn ? 'Card Surface Depth' : 'أسلوب أسطح البطاقات'}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {SURFACE_STYLES.map((ss) => (
                    <button
                      key={ss.id}
                      type="button"
                      onClick={() => updateStudioPatch({ surfaceStyle: ss.id })}
                      className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold border transition-colors ${
                        (menuStudio.surfaceStyle || 'bordered') === ss.id
                          ? 'bg-[#14285A] text-white border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950'
                          : 'bg-white dark:bg-slate-900 border-[#E6D9C3] dark:border-slate-700'
                      }`}
                    >
                      {isEn ? ss.en : ss.ar}
                    </button>
                  ))}
                </div>
              </div>

              {/* Image Shape */}
              <div className="p-3 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-950 space-y-2">
                <div className="font-bold text-[#0E1B3D] dark:text-slate-200">
                  {isEn ? 'Dish Photo Geometry' : 'شكل إطارات صور الأطباق'}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {IMAGE_SHAPES.map((ish) => (
                    <button
                      key={ish.id}
                      type="button"
                      onClick={() => updateStudioPatch({ imageShape: ish.id })}
                      className={`py-1.5 px-1.5 rounded-lg text-[10px] font-bold border transition-colors ${
                        (menuStudio.imageShape || 'default') === ish.id
                          ? 'bg-[#14285A] text-white border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950'
                          : 'bg-white dark:bg-slate-900 border-[#E6D9C3] dark:border-slate-700'
                      }`}
                    >
                      {isEn ? ish.en : ish.ar}
                    </button>
                  ))}
                </div>
              </div>

              {/* Density Mode */}
              <div className="p-3 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-950 space-y-2">
                <div className="font-bold text-[#0E1B3D] dark:text-slate-200">
                  {isEn ? 'Layout Spacing Density' : 'كثافة المسافات والعرض'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {DENSITY_MODES.map((dn) => (
                    <button
                      key={dn.id}
                      type="button"
                      onClick={() => updateStudioPatch({ densityMode: dn.id })}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-colors ${
                        (menuStudio.densityMode || 'comfortable') === dn.id
                          ? 'bg-[#14285A] text-white border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950'
                          : 'bg-white dark:bg-slate-900 border-[#E6D9C3] dark:border-slate-700'
                      }`}
                    >
                      {isEn ? dn.en : dn.ar}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-950 space-y-1.5">
                <label className="block font-bold text-[#0E1B3D] dark:text-slate-200">
                  {isEn ? 'Scroll Entrance Motion' : 'حركة ظهور بطاقات الأطباق'}
                </label>
                <select
                  value={menuStudio.motionStyle}
                  onChange={(e) =>
                    updateStudioPatch({
                      motionStyle: e.target.value as MenuStudioConfig['motionStyle'],
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                >
                  <option value="smooth-up">{isEn ? 'Smooth Rise Up' : 'انبثاق ناعم لأعلى'}</option>
                  <option value="slide-sides">{isEn ? 'Slide From Sides' : 'دخول جانبي سلس'}</option>
                  <option value="zoom-in">{isEn ? 'Soft Depth Zoom' : 'تكبير سينمائي ناعم'}</option>
                  <option value="flip-3d">{isEn ? '3D Flip Perspective' : 'تدوير 3D تفاعلي'}</option>
                  <option value="none">{isEn ? 'Instant (No Motion)' : 'ثابت بدون حركة'}</option>
                </select>
              </div>

              <label className="p-3 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-950 flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <div className="font-bold text-[#0E1B3D] dark:text-slate-200">
                    {isEn ? '3D Card Hover Tilt' : 'ميلان 3D عند التمرير'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {isEn ? 'Depth & lift on cards' : 'عمق وارتفاع لطيف'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={menuStudio.tilt3D}
                  onChange={(e) => updateStudioPatch({ tilt3D: e.target.checked })}
                  className="w-4 h-4 accent-[#E8833A]"
                />
              </label>

              <label className="p-3 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-950 flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <div className="font-bold text-[#0E1B3D] dark:text-slate-200">
                    {isEn ? 'Diagonal Glass Sheen' : 'لمعان زجاجي للصور'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {isEn ? 'Highlight sweep' : 'إضاءة فاخرة تعبر الصورة'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={menuStudio.shineEffect}
                  onChange={(e) => updateStudioPatch({ shineEffect: e.target.checked })}
                  className="w-4 h-4 accent-[#E8833A]"
                />
              </label>

              <div className="p-3 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-950 space-y-1.5">
                <div className="flex items-center justify-between font-bold text-[#0E1B3D] dark:text-slate-200">
                  <span>{isEn ? 'Radius' : 'استدارة الحواف'}</span>
                  <span className="font-mono text-[#E8833A]">{menuStudio.cardRadiusPx}px</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {RADIUS_PRESETS.map((rp) => (
                    <button
                      key={rp.id}
                      type="button"
                      onClick={() => updateStudioPatch({ cardRadiusPx: rp.px })}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                        menuStudio.cardRadiusPx === rp.px
                          ? 'bg-[#E8833A] text-white border-[#E8833A]'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {isEn ? rp.en : rp.ar}
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={2}
                  max={28}
                  step={2}
                  value={menuStudio.cardRadiusPx}
                  onChange={(e) => updateStudioPatch({ cardRadiusPx: Number(e.target.value) })}
                  className="w-full accent-[#E8833A]"
                />
              </div>
            </div>
          </div>

          {/* 4. Happy Hour Scheduler */}
          <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#E8833A]" />
                <div>
                  <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white flex items-center gap-2">
                    <span>{isEn ? 'Happy Hour Automatic Discount Scheduler' : 'جدول ساعة السعادة والخصم التلقائي'}</span>
                    {happyHourConfig.enabled && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          happyHourLive
                            ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {happyHourLive
                          ? isEn
                            ? 'LIVE NOW'
                            : 'نشطة الآن ✓'
                          : isEn
                            ? 'SCHEDULED'
                            : 'مجدولة'}
                      </span>
                    )}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isEn
                      ? 'Automatically shows a live Happy Hour badge and applies the cart discount during your chosen daily window.'
                      : 'تُظهر شارة ساعة السعادة في المنيو وتخصم النسبة تلقائياً في السلة خلال الوقت المحدد يومياً.'}
                  </p>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={happyHourConfig.enabled}
                  onChange={(e) => updateHappyHourPatch({ enabled: e.target.checked })}
                  className="w-4 h-4 accent-[#E8833A]"
                />
                <span>{happyHourConfig.enabled ? (isEn ? 'Enabled' : 'مفعّل') : isEn ? 'Disabled' : 'معطّل'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isEn ? 'From Time' : 'من الساعة'}
                </label>
                <input
                  type="time"
                  dir="ltr"
                  value={happyHourConfig.startTime}
                  onChange={(e) => updateHappyHourPatch({ startTime: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isEn ? 'To Time' : 'إلى الساعة'}
                </label>
                <input
                  type="time"
                  dir="ltr"
                  value={happyHourConfig.endTime}
                  onChange={(e) => updateHappyHourPatch({ endTime: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isEn ? 'Discount %' : 'نسبة الخصم ٪'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={80}
                  value={happyHourConfig.discountPercent}
                  onChange={(e) =>
                    updateHappyHourPatch({
                      discountPercent: Math.max(1, Math.min(80, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  {isEn ? 'Banner Label' : 'عنوان الشارة'}
                </label>
                <input
                  type="text"
                  value={isEn ? happyHourConfig.labelEn : happyHourConfig.labelAr}
                  onChange={(e) =>
                    updateHappyHourPatch(
                      isEn ? { labelEn: e.target.value } : { labelAr: e.target.value },
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
                />
              </div>
            </div>
          </div>

          {/* 5. 1-Click Concept Style Packs */}
          <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 space-y-3">
            <div className="flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-[#E8833A]" />
              <div>
                <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn ? '1-Click Menu Concept Style Packs' : 'باقات المظهر المتكاملة بضغطة واحدة'}
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  {isEn
                    ? 'Pairs theme architecture, dual colors, bilingual fonts, and 3D motion automatically.'
                    : 'يضبط الثيم + الألوان + الخطوط + الحركة في ضغطة واحدة.'}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {MENU_STYLE_PACKS.map((pack) => {
                const isPackActive =
                  activeRestaurant.activeTheme === pack.themeId &&
                  activeRestaurant.primaryColor.toLowerCase() === pack.primaryColor.toLowerCase();
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => {
                      if (pack.themeId === 'theme-10') setShowGadaanaStudio(true);
                      applySettings(
                        pack.themeId,
                        pack.primaryColor,
                        pack.colorMode,
                        pack.menuColumns,
                        {
                          lightThemeColors: pack.lightColors,
                          darkThemeColors: pack.darkColors,
                          menuTypography: pack.typography,
                          menuStudio: { ...menuStudio, ...pack.menuStudio },
                        },
                      );
                    }}
                    className={`text-start p-3 rounded-xl border transition-all bg-white dark:bg-slate-950 space-y-2 ${
                      isPackActive
                        ? 'border-[#E8833A] ring-2 ring-[#E8833A]/40'
                        : 'border-[#E6D9C3] dark:border-slate-800 hover:border-[#14285A]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#E8833A]/15 text-[#B45309] dark:text-amber-300">
                        {isEn ? pack.badgeEn : pack.badgeAr}
                      </span>
                      <div className="flex items-center gap-1">
                        <span
                          className="w-3 h-3 rounded-full border border-black/15"
                          style={{ backgroundColor: pack.lightColors.bgHex }}
                        />
                        <span
                          className="w-3 h-3 rounded-full border border-black/15"
                          style={{ backgroundColor: pack.primaryColor }}
                        />
                        <span
                          className="w-3 h-3 rounded-full border border-white/20"
                          style={{ backgroundColor: pack.darkColors.bgHex }}
                        />
                      </div>
                    </div>
                    <div className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                      {isEn ? pack.nameEn : pack.nameAr}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                      {isEn ? pack.descriptionEn : pack.descriptionAr}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6. Gadaana Booklet & PDF Converter Studio (#10) */}
          {(showGadaanaStudio || activeRestaurant.activeTheme === 'theme-10') && (
            <div className="p-5 rounded-2xl border-2 border-[#E8833A]/60 bg-[#FBF7EF] dark:bg-slate-900 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E6D9C3] dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#14285A] text-[#E8833A] flex items-center justify-center">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                      {isEn
                        ? 'Theme #10: Gadaana Instant PDF & Booklet Studio'
                        : 'استوديو ثيم #١٠: منيو الجدعنة (كتاب صفحات مصوّر وPDF بدون تحميل)'}
                    </h3>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {isEn
                        ? 'Upload your printed PDF menu or multiple dish/menu photos. Every PDF page renders instantly as a crisp flipbook page — customers never download raw files.'
                        : 'ارفع ملف المنيو PDF أو صور صفحات المنيو المطبوعة، وهتتحول فوراً لكتاب تفاعلي بيتقلب بدون ما العميل يحمّل أي ملف.'}
                    </p>
                  </div>
                </div>

                {activeRestaurant.activeTheme !== 'theme-10' && (
                  <button
                    type="button"
                    onClick={() => {
                      const t10 = allThemes.find((t) => t.id === 'theme-10');
                      applySettings(
                        'theme-10',
                        t10?.recommendedColor || '#14285A',
                        activeRestaurant.colorMode,
                        1,
                        {
                          lightThemeColors: t10?.lightColors || DEFAULT_LIGHT_THEME_COLORS,
                          darkThemeColors: t10?.darkColors || DEFAULT_DARK_THEME_COLORS,
                        },
                      );
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#E8833A] text-white text-xs font-extrabold hover:opacity-90"
                  >
                    {isEn ? 'Activate Gadaana Menu (#10)' : 'تفعيل منيو الجدعنة (#١٠) الآن'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-950 space-y-3">
                  <div className="font-bold text-[#0E1B3D] dark:text-white">
                    {isEn ? 'Upload PDF Booklet or Multiple Page Images' : 'رفع ملف PDF أو عدة صور لصفحات المنيو'}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="px-3.5 py-2.5 rounded-xl bg-[#14285A] text-white font-bold cursor-pointer inline-flex items-center gap-1.5 hover:opacity-90">
                      <FileText className="w-4 h-4 text-[#E8833A]" />
                      <span>{isEn ? 'Convert PDF Menu to Pages' : 'تحويل ملف PDF لصفحات فورية'}</span>
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            setPdfProgressMsg(isEn ? 'Reading PDF...' : 'جاري تحويل صفحات الـ PDF...');
                            const rendered = await convertPdfFileToBookletPages(file, {
                              onProgress: (cur, tot) =>
                                setPdfProgressMsg(
                                  isEn ? `Converting page ${cur} of ${tot}...` : `جاري تحويل صفحة ${cur} من ${tot}...`,
                                ),
                            });
                            const startOrder = gadaanaConfig.pages.length;
                            const newPages = rendered.map((pg, idx) => ({
                              id: `gpage_${Date.now()}_${idx}`,
                              nameAr: pg.defaultNameAr,
                              nameEn: pg.defaultNameEn,
                              imageUrl: pg.imageUrl,
                              sortOrder: startOrder + idx + 1,
                            }));
                            updateGadaanaPatch({
                              pages: [...gadaanaConfig.pages, ...newPages],
                            });
                            setPdfProgressMsg(
                              isEn
                                ? `Added ${newPages.length} crisp booklet pages!`
                                : `تمت إضافة ${newPages.length} صفحة بنجاح بدون تحميل! ✓`,
                            );
                          } catch {
                            setPdfProgressMsg(
                              isEn ? 'Could not read PDF file.' : 'تعذر قراءة ملف PDF، جرب رفع الصور مباشرة.',
                            );
                          }
                        }}
                      />
                    </label>

                    <label className="px-3.5 py-2.5 rounded-xl border border-[#E8833A]/50 bg-[#E8833A]/15 text-[#9A420E] dark:text-amber-300 font-bold cursor-pointer inline-flex items-center gap-1.5 hover:bg-[#E8833A]/25">
                      <ImageIcon className="w-4 h-4" />
                      <span>{isEn ? 'Add Menu Images (Multi)' : 'إضافة صور صفحات (متعدد)'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={async (e) => {
                          const files = Array.from(e.target.files || []);
                          e.target.value = '';
                          if (files.length === 0) return;
                          setPdfProgressMsg(isEn ? 'Compressing images...' : 'جاري ضغط وتجهيز الصور...');
                          const baseOrder = gadaanaConfig.pages.length;
                          const created = [];
                          for (let i = 0; i < files.length; i++) {
                            const pg = await convertImageToBookletPage(files[i], baseOrder + i);
                            created.push({
                              id: `gpage_${Date.now()}_${i}`,
                              nameAr: pg.defaultNameAr,
                              nameEn: pg.defaultNameEn,
                              imageUrl: pg.imageUrl,
                              sortOrder: baseOrder + i + 1,
                            });
                          }
                          updateGadaanaPatch({
                            pages: [...gadaanaConfig.pages, ...created],
                          });
                          setPdfProgressMsg(
                            isEn ? `Added ${created.length} image page(s)!` : `تمت إضافة ${created.length} صورة بنجاح ✓`,
                          );
                        }}
                      />
                    </label>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      dir="ltr"
                      placeholder={
                        isEn
                          ? 'Or paste external page image URL & press Enter (https://...)'
                          : 'أو الصق رابط صورة خارجي للصفحة واضغط Enter (https://...)'
                      }
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter') return;
                        e.preventDefault();
                        const val = e.currentTarget.value.trim();
                        if (!val) return;
                        const idx = gadaanaConfig.pages.length;
                        updateGadaanaPatch({
                          pages: [
                            ...gadaanaConfig.pages,
                            {
                              id: `gpage_${Date.now()}`,
                              nameAr: `صفحة ${idx + 1}`,
                              nameEn: `Page ${idx + 1}`,
                              imageUrl: val,
                              sortOrder: idx + 1,
                            },
                          ],
                        });
                        e.currentTarget.value = '';
                        setPdfProgressMsg(
                          isEn ? 'Added page image URL!' : 'تمت إضافة رابط الصفحة بنجاح ✓',
                        );
                      }}
                      className="w-full px-3 py-2 text-[11px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-slate-900 dark:text-white"
                    />
                  </div>
                  {pdfProgressMsg && (
                    <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                      {pdfProgressMsg}
                    </div>
                  )}
                </div>

                {/* Contact / Delivery Phones & Address for Gadaana Booklet */}
                <div className="p-4 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-950 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
                        <Phone className="w-3 h-3 text-[#E8833A]" />
                        <span>{isEn ? 'Hotline / Phones' : 'أرقام التليفون'}</span>
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={(gadaanaConfig.contactPhones || []).join(', ')}
                        onChange={(e) =>
                          updateGadaanaPatch({
                            contactPhones: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="19999, 01012345678"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
                        <MessageCircle className="w-3 h-3 text-emerald-500" />
                        <span>{isEn ? 'WhatsApp Phone' : 'رقم الواتساب'}</span>
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={gadaanaConfig.whatsappPhone || ''}
                        onChange={(e) => updateGadaanaPatch({ whatsappPhone: e.target.value })}
                        placeholder="+201012345678"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#E8833A]" />
                        <span>{isEn ? 'Address (AR)' : 'العنوان'}</span>
                      </label>
                      <input
                        type="text"
                        value={gadaanaConfig.addressAr || ''}
                        onChange={(e) => updateGadaanaPatch({ addressAr: e.target.value })}
                        placeholder="مثال: شارع التحرير، الدقي - الجيزة"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        {isEn ? 'Booklet Subtitle (AR)' : 'جملة ترحيب أعلى الكتيب'}
                      </label>
                      <input
                        type="text"
                        value={gadaanaConfig.bookletSubtitleAr || ''}
                        onChange={(e) => updateGadaanaPatch({ bookletSubtitleAr: e.target.value })}
                        placeholder="اقلب صفحات المنيو واطلب دليفري فوراً!"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                      />
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={gadaanaConfig.showTableServiceButton !== false}
                      onChange={(e) => updateGadaanaPatch({ showTableServiceButton: e.target.checked })}
                      className="accent-[#E8833A]"
                    />
                    <span>
                      {isEn
                        ? 'Show Table Service & Waiter Call button on booklet menu'
                        : 'إظهار زر نداء الكابتن وخدمات الترابيزة مع صفحات المنيو'}
                    </span>
                  </label>
                </div>
              </div>

              {gadaanaConfig.pages.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-[#0E1B3D] dark:text-slate-200">
                    <span>
                      {isEn
                        ? `Booklet Pages (${gadaanaConfig.pages.length}) — Rename & Reorder`
                        : `صفحات الكتيب (${gadaanaConfig.pages.length}) — سمّي كل صفحة ورتّبها`}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateGadaanaPatch({ pages: [] })}
                      className="text-rose-600 hover:underline text-[11px]"
                    >
                      {isEn ? 'Clear All Pages' : 'حذف كل الصفحات'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pe-1">
                    {gadaanaConfig.pages.map((pg, idx) => (
                      <div
                        key={pg.id}
                        className="p-2.5 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-950 flex items-center gap-2.5"
                      >
                        <img
                          src={pg.imageUrl}
                          alt={pg.nameAr}
                          className="w-12 h-16 rounded-lg object-cover border border-slate-200 dark:border-slate-800 shrink-0"
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <input
                            type="text"
                            value={pg.nameAr}
                            onChange={(e) => {
                              const next = gadaanaConfig.pages.map((item, i) =>
                                i === idx ? { ...item, nameAr: e.target.value } : item,
                              );
                              updateGadaanaPatch({ pages: next });
                            }}
                            placeholder={`صفحة ${idx + 1} (مثال: المشويات)`}
                            className="w-full px-2 py-1 text-xs font-bold rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                          />
                          <input
                            type="text"
                            dir="ltr"
                            value={pg.nameEn}
                            onChange={(e) => {
                              const next = gadaanaConfig.pages.map((item, i) =>
                                i === idx ? { ...item, nameEn: e.target.value } : item,
                              );
                              updateGadaanaPatch({ pages: next });
                            }}
                            placeholder={`Page ${idx + 1} (EN)`}
                            className="w-full px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                          />
                          <input
                            type="text"
                            dir="ltr"
                            value={pg.imageUrl}
                            onChange={(e) => {
                              const next = gadaanaConfig.pages.map((item, i) =>
                                i === idx ? { ...item, imageUrl: e.target.value } : item,
                              );
                              updateGadaanaPatch({ pages: next });
                            }}
                            placeholder="https://..."
                            className="w-full px-2 py-0.5 text-[10px] font-mono rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                          />
                        </div>
                        <div className="flex flex-col gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const next = [...gadaanaConfig.pages];
                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                              updateGadaanaPatch({
                                pages: next.map((p, i) => ({ ...p, sortOrder: i + 1 })),
                              });
                            }}
                            className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-35"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === gadaanaConfig.pages.length - 1}
                            onClick={() => {
                              const next = [...gadaanaConfig.pages];
                              [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                              updateGadaanaPatch({
                                pages: next.map((p, i) => ({ ...p, sortOrder: i + 1 })),
                              });
                            }}
                            className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-35"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = gadaanaConfig.pages
                                .filter((_, i) => i !== idx)
                                .map((p, i) => ({ ...p, sortOrder: i + 1 }));
                              updateGadaanaPatch({ pages: next });
                            }}
                            className="p-1 rounded border border-rose-200 dark:border-rose-900/50 text-rose-500"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 7. Quick Accent Presets + Mode + Columns */}
          <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#0E1B3D] dark:text-slate-200 me-2">
                {isEn ? 'Brand Accent:' : 'لون الهوية السريع:'}
              </span>
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => {
                    applySettings(
                      activeRestaurant.activeTheme,
                      preset.hex,
                      activeRestaurant.colorMode,
                      activeRestaurant.menuColumns,
                      editingPolarity === 'light'
                        ? { lightThemeColors: { ...currentLightBase, accentHex: preset.hex } }
                        : { darkThemeColors: { ...currentDarkBase, accentHex: preset.hex } },
                    );
                  }}
                  title={isEn ? preset.nameEn : preset.nameAr}
                  className={`w-7 h-7 rounded-full border-2 transition-transform ${
                    activeRestaurant.primaryColor === preset.hex
                      ? 'border-[#14285A] dark:border-white scale-110 shadow-sm'
                      : 'border-white/70 dark:border-slate-700'
                  }`}
                  style={{ backgroundColor: preset.hex }}
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500 font-semibold">{isEn ? 'Mode:' : 'الوضع:'}</span>
                {([
                  { id: 'auto' as const, ar: 'تلقائي', en: 'Auto', Icon: Sparkles },
                  { id: 'light' as const, ar: 'فاتح', en: 'Light', Icon: Sun },
                  { id: 'dark' as const, ar: 'داكن', en: 'Dark', Icon: Moon },
                ]).map(({ id, ar, en, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (id === 'light' || id === 'dark') setEditingPolarity(id);
                      applySettings(
                        activeRestaurant.activeTheme,
                        activeRestaurant.primaryColor,
                        id,
                        activeRestaurant.menuColumns,
                      );
                    }}
                    className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1 transition-colors ${
                      activeRestaurant.colorMode === id
                        ? 'border-[#14285A] bg-[#14285A] text-[#FBF7EF] dark:border-[#E8833A] dark:bg-[#E8833A] dark:text-slate-950 font-bold'
                        : 'border-[#E6D9C3] dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{isEn ? en : ar}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 font-semibold">{isEn ? 'Cols:' : 'الأعمدة:'}</span>
                {([1, 2, 3] as const).map((cols) => (
                  <button
                    key={cols}
                    type="button"
                    onClick={() =>
                      applySettings(
                        activeRestaurant.activeTheme,
                        activeRestaurant.primaryColor,
                        activeRestaurant.colorMode,
                        cols,
                      )
                    }
                    className={`px-3 py-1.5 rounded-lg border font-mono tabular-nums ${
                      activeRestaurant.menuColumns === cols
                        ? 'border-[#14285A] bg-[#14285A] text-[#FBF7EF] dark:border-[#E8833A] dark:bg-[#E8833A] dark:text-slate-950 font-bold'
                        : 'border-[#E6D9C3] dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {cols}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 8. Dual Independent Light & Dark Palette Editor + 8 Color Encyclopedias */}
          <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6D9C3] dark:border-slate-800">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setEditingPolarity('light')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition-colors ${
                    editingPolarity === 'light'
                      ? 'bg-[#14285A] text-[#FBF7EF] border-[#14285A]'
                      : 'bg-[#F3EBDD] text-[#0E1B3D] border-[#E6D9C3] dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Light Mode Palette' : 'تخصيص الوضع الفاتح'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditingPolarity('dark')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition-colors ${
                    editingPolarity === 'dark'
                      ? 'bg-[#14285A] text-[#FBF7EF] border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950 dark:border-[#E8833A]'
                      : 'bg-[#F3EBDD] text-[#0E1B3D] border-[#E6D9C3] dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Dark Mode Palette' : 'تخصيص الوضع الداكن'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#2F8F5B]/10 border border-[#2F8F5B]/30 text-[#2F8F5B] dark:text-emerald-400 text-[11px] font-bold font-mono tabular-nums">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    WCAG AA: {headingContrast.toFixed(1)}:1 / {bodyContrast.toFixed(1)}:1
                  </span>
                </span>

                <button
                  type="button"
                  onClick={handleResetPolarityColors}
                  className="px-3 py-1.5 rounded-lg border border-[#E6D9C3] dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-[#F3EBDD] dark:hover:bg-slate-800 inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{isEn ? 'Reset Mode Palette' : 'استعادة ألوان الوضع'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {colorFields.map((field) => {
                const rawSource = editingPolarity === 'light' ? currentLightBase : currentDarkBase;
                const valueHex =
                  rawSource[field.key] || resolvedEditorColors[field.key] || '#14285A';
                return (
                  <label
                    key={field.key}
                    className="p-3 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/70 dark:bg-slate-950/60 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0E1B3D] dark:text-slate-100">
                        {isEn ? field.en : field.ar}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 uppercase" dir="ltr">
                        {resolvedEditorColors[field.key]}
                      </div>
                    </div>
                    <input
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(valueHex) ? valueHex : resolvedEditorColors[field.key]}
                      onChange={(e) => handleUpdatePolarityColor(field.key, e.target.value.toUpperCase())}
                      className="w-9 h-9 rounded-lg border border-[#E6D9C3] dark:border-slate-700 cursor-pointer bg-transparent p-0.5 shrink-0"
                    />
                  </label>
                );
              })}
            </div>

            <ColorEncyclopediaPicker
              previewDark={editingPolarity === 'dark'}
              onSelectDualPalette={(pal) =>
                applySettings(
                  activeRestaurant.activeTheme,
                  editingPolarity === 'dark' ? pal.dark.accentHex : pal.light.accentHex,
                  activeRestaurant.colorMode,
                  activeRestaurant.menuColumns,
                  {
                    lightThemeColors: pal.light,
                    darkThemeColors: pal.dark,
                  },
                )
              }
              lang={lang}
            />
          </div>

          {/* 9. Global Bilingual Typography Studio */}
          <BilingualTypographyControls
            scope="menu"
            value={activeRestaurant.menuTypography}
            onChange={(menuTypography) =>
              applySettings(
                activeRestaurant.activeTheme,
                activeRestaurant.primaryColor,
                activeRestaurant.colorMode,
                activeRestaurant.menuColumns,
                { menuTypography },
              )
            }
            lang={lang}
          />
        </div>

        {/* RIGHT COLUMN: STICKY INTERACTIVE LIVE DEVICE PREVIEW */}
        <div className="xl:col-span-5 xl:sticky xl:top-4 space-y-3">
          <div className="p-4 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Monitor className="w-4 h-4 text-[#E8833A]" />
                <div>
                  <h3 className="text-xs font-extrabold text-[#0E1B3D] dark:text-white">
                    {isEn ? 'Live Device Preview' : 'المعاينة الحية التفاعلية للأجهزة'}
                  </h3>
                  <div className="text-[10px] text-slate-500">
                    #{activeMeta.number} · {isEn ? activeMeta.nameEn : activeMeta.nameAr}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {([
                  { id: 'mobile' as const, Icon: Smartphone, label: '375px' },
                  { id: 'tablet' as const, Icon: Tablet, label: 'Tablet' },
                  { id: 'desktop' as const, Icon: Laptop, label: 'Full' },
                ]).map(({ id, Icon, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPreviewDevice(id)}
                    title={label}
                    className={`px-2 py-1 rounded-lg border text-[10px] font-bold inline-flex items-center gap-1 ${
                      previewDevice === id
                        ? 'bg-[#14285A] text-white border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    applySettings(
                      activeRestaurant.activeTheme,
                      activeRestaurant.primaryColor,
                      isPreviewDark ? 'light' : 'dark',
                      activeRestaurant.menuColumns,
                    )
                  }
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:opacity-80"
                  title={isEn ? 'Toggle Preview Mode' : 'تبديل الفاتح والداكن'}
                >
                  {isPreviewDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {previewCartCount > 0 && (
              <div className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center justify-between">
                <span>
                  {isEn
                    ? `Test Cart: ${previewCartCount} items`
                    : `سلة التجربة: ${previewCartCount} أصناف`}
                </span>
                <span className="font-mono tabular-nums">
                  {previewCartSubtotal.toFixed(0)} {activeRestaurant.currency}
                </span>
              </div>
            )}

            <div className="flex justify-center bg-slate-100 dark:bg-slate-950 rounded-xl p-2 border border-slate-200 dark:border-slate-800">
              <div
                data-motion={menuStudio.motionStyle}
                data-tilt={menuStudio.tilt3D ? 'on' : 'off'}
                data-shine={menuStudio.shineEffect ? 'on' : 'off'}
                data-display-mode={menuStudio.displayMode || 'animated'}
                data-surface-style={menuStudio.surfaceStyle || 'bordered'}
                data-image-shape={menuStudio.imageShape || 'default'}
                data-density={menuStudio.densityMode || 'comfortable'}
                data-custom-radius="on"
                className={`theme-canvas soufra-menu-canvas overflow-y-auto overflow-x-hidden rounded-2xl border shadow-xl transition-all p-3 ${
                  previewDevice === 'mobile'
                    ? 'w-full max-w-[375px] h-[640px]'
                    : previewDevice === 'tablet'
                      ? 'w-full max-w-[540px] h-[640px]'
                      : 'w-full h-[640px]'
                }`}
                style={{
                  ...previewTypographyVars,
                  backgroundColor: resolvedLiveColors.bgHex,
                  color: resolvedLiveColors.headingHex,
                  borderColor: resolvedLiveColors.borderHex,
                  ['--color-base-100' as string]: resolvedLiveColors.bgHex,
                  ['--color-base-200' as string]: resolvedLiveColors.cardHex,
                  ['--color-base-300' as string]: resolvedLiveColors.borderHex,
                  ['--color-base-content' as string]: resolvedLiveColors.headingHex,
                  ['--color-primary' as string]: resolvedLiveColors.accentHex,
                  ['--color-primary-content' as string]: '#FFFFFF',
                  ['--color-secondary' as string]: resolvedLiveColors.accentHex,
                  ['--color-accent' as string]: resolvedLiveColors.accentHex,
                  ['--radius-box' as string]: `${menuStudio.cardRadiusPx}px`,
                  ['--radius-btn' as string]: `${Math.max(4, Math.round(menuStudio.cardRadiusPx * 0.65))}px`,
                  ['--soufra-bg' as string]: resolvedLiveColors.bgHex,
                  ['--soufra-card' as string]: resolvedLiveColors.cardHex,
                  ['--soufra-heading' as string]: resolvedLiveColors.headingHex,
                  ['--soufra-text' as string]: resolvedLiveColors.textHex,
                  ['--soufra-accent' as string]: resolvedLiveColors.accentHex,
                  ['--soufra-border' as string]: resolvedLiveColors.borderHex,
                  ['--soufra-radius' as string]: `${menuStudio.cardRadiusPx}px`,
                }}
              >
                <div className="space-y-4">
                  <SmartDealsRibbon
                    items={previewAllItems}
                    happyHour={happyHourConfig}
                    currency={activeRestaurant.currency}
                    isEn={isEn}
                    accentColor={resolvedLiveColors.accentHex}
                    onQuickAdd={previewQuickAdd}
                    onOpenCustomize={previewQuickAdd}
                  />
                  <MenuThemeLayouts
                    themeId={activeRestaurant.activeTheme}
                    customTheme={activeMeta.customTheme}
                    restaurant={activeRestaurant}
                    categories={previewCats}
                    items={previewVisibleItems}
                    allItems={previewAllItems}
                    selectedCategory={previewSelectedCat}
                    onSelectCategory={setPreviewSelectedCat}
                    searchQuery={previewSearch}
                    onSearchChange={setPreviewSearch}
                    cart={previewCart}
                    cartCount={previewCartCount}
                    cartSubtotal={previewCartSubtotal}
                    onQuickAdd={previewQuickAdd}
                    onQuickAddVariant={previewQuickAddVariant}
                    onQuickDecrement={previewQuickDecrement}
                    onOpenCustomize={previewQuickAdd}
                    onOpenCart={() => {}}
                    favoriteIds={previewFavs}
                    onToggleFavorite={(id) =>
                      setPreviewFavs((prev) =>
                        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
                      )
                    }
                    isEn={isEn}
                    isRtl={isRtl}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
