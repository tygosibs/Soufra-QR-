import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  Moon,
  Phone,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { DEFAULT_MENU_STUDIO, useApp } from '../../contexts/AppContext';
import { MENU_STYLE_PACKS } from '../../data/menuStylePacks';
import { COLOR_PRESETS } from '../../data/themes';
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
  MenuColorMode,
  MenuStudioConfig,
  ThemeColorSet,
  ThemeId,
  TypographyConfig,
} from '../../types/soufra';
import { ThemeMiniMockup } from '../menu/ThemeMiniMockup';
import { BilingualTypographyControls } from '../studio/BilingualTypographyControls';
import { ColorEncyclopediaPicker } from '../studio/ColorEncyclopediaPicker';

interface ThemeCustomizerTabProps {
  onPreviewLive?: () => void;
}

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
  const [savedNotice, setSavedNotice] = useState(false);
  const [editingPolarity, setEditingPolarity] = useState<'light' | 'dark'>(() =>
    activeRestaurant.colorMode === 'dark' ? 'dark' : 'light',
  );
  const [showGadaanaStudio, setShowGadaanaStudio] = useState<boolean>(
    activeRestaurant.activeTheme === 'theme-10',
  );
  const [pdfProgressMsg, setPdfProgressMsg] = useState('');

  const visibleThemes = allThemes.filter(
    (t) => !platformConfig.disabledThemes.includes(t.id),
  );

  const displayThemes = visibleThemes.length > 0 ? visibleThemes : allThemes;
  const activeMeta = allThemes.find((t) => t.id === activeRestaurant.activeTheme) || allThemes[0];

  const menuStudio: MenuStudioConfig = {
    ...DEFAULT_MENU_STUDIO,
    ...(activeRestaurant.menuStudio || {}),
  };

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

  const resolvedPreviewColors = resolvePolaritySafeThemeColors(
    editingPolarity === 'dark',
    currentLightBase,
    currentDarkBase,
  );

  const headingContrast = getContrastRatio(resolvedPreviewColors.headingHex, resolvedPreviewColors.cardHex);
  const bodyContrast = getContrastRatio(resolvedPreviewColors.textHex, resolvedPreviewColors.cardHex);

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

  const colorFields: Array<{ key: keyof ThemeColorSet; ar: string; en: string }> = [
    { key: 'bgHex', ar: 'خلفية الصفحة', en: 'Page Background' },
    { key: 'cardHex', ar: 'خلفية البطاقات', en: 'Card Surface' },
    { key: 'headingHex', ar: 'لون العناوين', en: 'Headings Ink' },
    { key: 'textHex', ar: 'لون النص الثانوي', en: 'Secondary Text' },
    { key: 'accentHex', ar: 'لون الأسعار والأزرار', en: 'Prices & Accent' },
    { key: 'borderHex', ar: 'لون الحدود', en: 'Border Hairline' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E6D9C3] dark:border-slate-800">
        <div>
          <h2 className="text-xl font-extrabold text-[#0E1B3D] dark:text-white">
            {isEn ? 'Menu Theme & Dual Color Studio' : 'استوديو ثيمات وألوان المنيو المستقلة'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {isEn
              ? 'Customize Light Mode and Dark Mode colors independently with automatic WCAG AA contrast protection.'
              : 'خصّص ألوان الوضع الفاتح والوضع الداكن بشكل مستقل تماماً مع حماية تلقائية لتباين القراءة (WCAG AA).'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {savedNotice && (
            <span className="px-3 py-1.5 rounded-lg bg-[#2F8F5B]/15 border border-[#2F8F5B]/40 text-[#2F8F5B] dark:text-emerald-400 text-xs font-bold flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>{isEn ? 'Theme Applied & Saved' : 'تم تطبيق الثيم والحفظ ✓'}</span>
            </span>
          )}
          {onPreviewLive && (
            <button
              type="button"
              onClick={onPreviewLive}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-[#E8833A] text-white hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap shadow-sm"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{isEn ? 'Preview Live Menu Now' : 'معاينة المنيو بالثيم المختار'}</span>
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
            {isEn ? 'Motion:' : 'الحركة:'} {menuStudio.motionStyle} · 3D {menuStudio.tilt3D ? 'ON' : 'OFF'}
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

      {/* 1-Click Menu Style Packs */}
      <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-[#E8833A]" />
            <div>
              <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? '1-Click Menu Style Packs' : 'باقات المظهر الفورية بضغطة واحدة'}
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {isEn
                  ? 'Instantly configure layout theme, dual colors, bilingual fonts, and 3D motion tuned to your concept.'
                  : 'يضبط لك الثيم + الألوان المستقلة + الخطوط العربية والإنجليزية + الحركة والـ 3D في ضغطة واحدة.'}
              </p>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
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
                      menuStudio: pack.menuStudio,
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

      {/* Global 3D & Motion Studio */}
      <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#E8833A]" />
            <div>
              <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn ? 'Global Menu 3D, Motion & Card Curves Studio' : 'استوديو الحركات والـ 3D واللمعان لكل ثيمات المنيو'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Applies smoothly across all 15 built-in layouts & Super Admin injected themes.'
                  : 'ينطبق فوراً على كل الـ ١٥ ثيم الجاهزة وأي ثيم إضافي من السوبر أدمن.'}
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

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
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
                {isEn ? '3D Card Hover Tilt' : 'ميلان 3D عند التمرير على الطبق'}
              </div>
              <div className="text-[11px] text-slate-500">
                {isEn ? 'Subtle depth & lift on cards' : 'عمق وارتفاع لطيف للبطاقات'}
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
                {isEn ? 'Diagonal Glass Sheen' : 'لمعان زجاجي مائل للصور'}
              </div>
              <div className="text-[11px] text-slate-500">
                {isEn ? 'Crisp highlight sweep on hover' : 'إضاءة فاخرة تعبر صورة الصنف'}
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
              <span>{isEn ? 'Card Corner Radius' : 'استدارة حواف البطاقات'}</span>
              <span className="font-mono text-[#E8833A]">{menuStudio.cardRadiusPx}px</span>
            </div>
            <input
              type="range"
              min={8}
              max={28}
              step={2}
              value={menuStudio.cardRadiusPx}
              onChange={(e) => updateStudioPatch({ cardRadiusPx: Number(e.target.value) })}
              className="w-full accent-[#E8833A]"
            />
          </div>
        </div>
      </div>

      {/* Gadaana Booklet & PDF Converter Studio (#10) */}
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
                    : 'ارفع ملف المنيو PDF أو صور صفحات المنيو المطبوعة، وهتتحول فوراً لكتاب تفاعلي بيتقلب بدون ما العميل يحمّل أي ملف، مع أرقام الدليفري والواتساب وتسمية كل صفحة.'}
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
                    <span>{isEn ? 'Hotline / Phone Numbers (comma separated)' : 'أرقام التليفون / الخط الساخن (افصل بفاصلة)'}</span>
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
                    <span>{isEn ? 'Direct WhatsApp Order Phone' : 'رقم واتساب الطلب المباشر'}</span>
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
                    <span>{isEn ? 'Address (AR)' : 'العنوان بالعربية'}</span>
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

          {/* Booklet Pages Ordering & Naming List */}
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

      {/* Quick Accent Presets + Mode + Columns */}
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
            <span className="text-slate-500 font-semibold">{isEn ? 'Default Mode:' : 'الوضع الافتراضي:'}</span>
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
            <span className="text-slate-500 font-semibold">{isEn ? 'Columns:' : 'الأعمدة:'}</span>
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

      {/* Dual Independent Light & Dark Palette Editor + Contrast Guard */}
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
              <span>{isEn ? 'Light Mode Palette' : 'تخصيص ألوان الوضع الفاتح'}</span>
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
              <span>{isEn ? 'Dark Mode Palette' : 'تخصيص ألوان الوضع الداكن'}</span>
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {colorFields.map((field) => {
              const rawSource = editingPolarity === 'light' ? currentLightBase : currentDarkBase;
              const valueHex =
                rawSource[field.key] || resolvedPreviewColors[field.key] || '#14285A';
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
                      {resolvedPreviewColors[field.key]}
                    </div>
                  </div>
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(valueHex) ? valueHex : resolvedPreviewColors[field.key]}
                    onChange={(e) => handleUpdatePolarityColor(field.key, e.target.value.toUpperCase())}
                    className="w-9 h-9 rounded-lg border border-[#E6D9C3] dark:border-slate-700 cursor-pointer bg-transparent p-0.5 shrink-0"
                  />
                </label>
              );
            })}
          </div>

          {/* Live Contrast-Guarded Sample Preview Card */}
          <div
            className="lg:col-span-4 rounded-2xl p-4 border transition-colors space-y-3"
            style={{
              backgroundColor: resolvedPreviewColors.bgHex,
              borderColor: resolvedPreviewColors.borderHex,
            }}
          >
            <div className="flex items-center justify-between text-[10px] font-mono uppercase">
              <span style={{ color: resolvedPreviewColors.textHex }}>
                {editingPolarity === 'dark'
                  ? isEn
                    ? 'DARK MODE SAMPLE'
                    : 'معاينة الوضع الداكن'
                  : isEn
                    ? 'LIGHT MODE SAMPLE'
                    : 'معاينة الوضع الفاتح'}
              </span>
              <span
                className="px-2 py-0.5 rounded font-bold text-white"
                style={{ backgroundColor: resolvedPreviewColors.accentHex }}
              >
                AA SAFE
              </span>
            </div>

            <div
              className="p-3.5 rounded-xl border space-y-1.5"
              style={{
                backgroundColor: resolvedPreviewColors.cardHex,
                borderColor: resolvedPreviewColors.borderHex,
              }}
            >
              <div
                className="text-sm font-extrabold"
                style={{ color: resolvedPreviewColors.headingHex }}
              >
                {isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: resolvedPreviewColors.textHex }}>
                {isEn
                  ? 'Clear hierarchy preserved automatically across light and dark modes.'
                  : 'وضوح تام للنصوص والعناوين مع فصل كامل بين ألوان النهار والليل.'}
              </p>
              <div className="flex items-center justify-between pt-1">
                <span
                  className="text-xs font-extrabold font-mono tabular-nums"
                  style={{ color: resolvedPreviewColors.accentHex }}
                >
                  285 {activeRestaurant.currency}
                </span>
                <span
                  className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-white"
                  style={{ backgroundColor: resolvedPreviewColors.accentHex }}
                >
                  {isEn ? '+ Add' : '+ أضف'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Global 8 Color Encyclopedias (Instantly pairs Light + Dark WCAG AA palettes for Restaurant Owner) */}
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

      {/* Global Bilingual Typography Studio (11 AR + 9 EN fonts + 8 Personas + Weights & Scale) */}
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

      {/* Active Theme Summary Banner */}
      <div className="px-4 py-2.5 rounded-xl border border-[#E8833A]/35 bg-[#E8833A]/10 text-xs flex flex-wrap items-center justify-between gap-2 text-[#0E1B3D] dark:text-slate-200">
        <span>
          {isEn ? 'Currently Active:' : 'الثيم المفعل حالياً:'}{' '}
          <strong className="font-extrabold">
            #{activeMeta.number} · {isEn ? activeMeta.nameEn : activeMeta.nameAr}
          </strong>
        </span>
        <span className="font-mono text-[11px] tabular-nums">
          {activeRestaurant.menuColumns} {isEn ? 'cols' : 'أعمدة'} · {activeRestaurant.colorMode} ·{' '}
          {activeRestaurant.primaryColor}
        </span>
      </div>

      {/* Themes Grid ordered by Super Admin — Each card shows 3 distinct color swatch dots */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {displayThemes.map((theme) => {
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
              className={`text-start p-4 rounded-2xl border transition-all bg-[#FBF7EF] dark:bg-slate-900 space-y-3 ${
                isActive
                  ? 'border-[#14285A] ring-2 ring-[#E8833A]/60 dark:border-[#E8833A]'
                  : 'border-[#E6D9C3] dark:border-slate-800 hover:border-[#14285A]/50 dark:hover:border-slate-600'
              }`}
            >
              <ThemeMiniMockup
                themeId={theme.id}
                isEn={isEn}
                customTheme={theme.customTheme}
              />

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-sm font-bold text-[#0E1B3D] dark:text-white">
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
              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                {isEn ? theme.descriptionEn : theme.descriptionAr}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
