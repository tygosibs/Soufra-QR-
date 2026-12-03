import { useMemo, useState } from 'react';
import {
  Box,
  Check,
  Layers,
  Moon,
  Palette,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Wand2,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  applySkinToStudioConfig,
  DEFAULT_LANDING_STUDIO,
  LANDING_SKINS,
  LandingSkinCategory,
  LandingSkinPreset,
  LAYOUT_ENGINE_OPTIONS,
} from '../../data/landingSkins';
import {
  DEFAULT_DARK_THEME_COLORS,
  DEFAULT_LIGHT_THEME_COLORS,
  getContrastRatio,
  resolvePolaritySafeThemeColors,
} from '../../lib/contrastGuard';
import {
  Hero3DMode,
  LandingLayoutEngine,
  LandingMotionRevealStyle,
  LandingStudioConfig,
  LandingTopNavStyle,
  ThemeColorSet,
} from '../../types/soufra';
import { BilingualTypographyControls } from '../studio/BilingualTypographyControls';
import { ColorEncyclopediaPicker } from '../studio/ColorEncyclopediaPicker';

export function LandingStudioTab() {
  const { lang, darkMode, platformConfig, updatePlatformConfig } = useApp();
  const isEn = lang === 'en';

  const studio: LandingStudioConfig = platformConfig.landingStudio || DEFAULT_LANDING_STUDIO;

  const [categoryFilter, setCategoryFilter] = useState<LandingSkinCategory>('all');
  const [motionFilter, setMotionFilter] = useState<'all' | 'kinetic' | 'static'>('all');
  const [skinSearch, setSkinSearch] = useState('');
  const [applySkinFonts, setApplySkinFonts] = useState(true);
  const [editingPolarity, setEditingPolarity] = useState<'light' | 'dark'>(
    darkMode ? 'dark' : 'light',
  );
  const [savedToast, setSavedToast] = useState('');

  const flashNotice = (ar: string, en: string) => {
    setSavedToast(isEn ? en : ar);
    window.setTimeout(() => setSavedToast(''), 2600);
  };

  const patchStudio = (patch: Partial<LandingStudioConfig>, toastAr?: string, toastEn?: string) => {
    const next: LandingStudioConfig = {
      ...studio,
      ...patch,
    };
    updatePlatformConfig({ landingStudio: next });
    if (toastAr && toastEn) flashNotice(toastAr, toastEn);
  };

  const handleApplySkin = (skin: LandingSkinPreset) => {
    const nextConfig = applySkinToStudioConfig(skin, !applySkinFonts, studio.typography);
    updatePlatformConfig({ landingStudio: nextConfig });
    flashNotice(
      `تم تفعيل واجهة الهبوط: ${skin.nameAr}`,
      `Landing UI Skin Activated: ${skin.nameEn}`,
    );
  };

  const handleResetToOriginal = () => {
    updatePlatformConfig({ landingStudio: { ...DEFAULT_LANDING_STUDIO } });
    flashNotice(
      'تمت استعادة واجهة سفرة QR الأصلية بالكامل',
      'Restored Official Soufra QR Signature Landing UI',
    );
  };

  const filteredSkins = useMemo(() => {
    const q = skinSearch.trim().toLowerCase();
    return LANDING_SKINS.filter((skin) => {
      if (categoryFilter !== 'all' && skin.category !== categoryFilter) return false;
      if (motionFilter !== 'all' && skin.motionNature !== motionFilter) return false;
      if (!q) return true;
      return (
        skin.nameAr.toLowerCase().includes(q) ||
        skin.nameEn.toLowerCase().includes(q) ||
        skin.summaryAr.toLowerCase().includes(q) ||
        skin.summaryEn.toLowerCase().includes(q) ||
        skin.layoutEngine.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, motionFilter, skinSearch]);

  const currentLightColors = resolvePolaritySafeThemeColors(
    false,
    studio.lightColors || DEFAULT_LANDING_STUDIO.lightColors || DEFAULT_LIGHT_THEME_COLORS,
    undefined,
  );
  const currentDarkColors = resolvePolaritySafeThemeColors(
    true,
    undefined,
    studio.darkColors || DEFAULT_LANDING_STUDIO.darkColors || DEFAULT_DARK_THEME_COLORS,
  );
  const activePreviewSet = editingPolarity === 'dark' ? currentDarkColors : currentLightColors;
  const activeContrast = getContrastRatio(activePreviewSet.headingHex, activePreviewSet.cardHex);

  const updateColorField = (key: keyof ThemeColorSet, hex: string) => {
    if (editingPolarity === 'light') {
      patchStudio({
        useCustomColors: true,
        lightColors: { ...currentLightColors, [key]: hex },
      });
    } else {
      patchStudio({
        useCustomColors: true,
        darkColors: { ...currentDarkColors, [key]: hex },
      });
    }
  };

  const colorFields: Array<{ key: keyof ThemeColorSet; ar: string; en: string }> = [
    { key: 'bgHex', ar: 'خلفية الصفحة', en: 'Page Canvas' },
    { key: 'cardHex', ar: 'خلفية البطاقات', en: 'Card Surface' },
    { key: 'headingHex', ar: 'لون العناوين', en: 'Heading Ink' },
    { key: 'textHex', ar: 'لون النصوص', en: 'Body Ink' },
    { key: 'accentHex', ar: 'لون التمييز والأزرار', en: 'Primary Accent' },
    { key: 'borderHex', ar: 'لون الحدود', en: 'Border Hairline' },
  ];

  const activeSkinMeta =
    LANDING_SKINS.find((s) => s.id === studio.skinId) || LANDING_SKINS[0];

  return (
    <div className="space-y-6">
      {/* Studio Overview Banner */}
      <div className="p-5 rounded-2xl border border-[#14285A]/20 dark:border-slate-800 bg-gradient-to-br from-[#14285A] to-[#0E1B3D] text-[#FBF7EF] shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#E8833A] text-slate-950 text-[11px] font-extrabold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {isEn
                ? 'TYGOS & Soufra Super Admin · Global Landing UI Studio'
                : 'استوديو واجهات الهبوط الشامل لـ TYGOS وباقاته الـ 8 وسفرة QR'}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold">
            {isEn ? activeSkinMeta.nameEn : activeSkinMeta.nameAr}
          </h2>
          <p className="text-xs text-[#F3EBDD]/85 max-w-2xl leading-relaxed">
            {isEn
              ? 'Switch between 29 global Landing UI skins, 3D hover tilt & scroll choreography, 20 Arabic/English fonts, and 8 Color Encyclopedias across TYGOS Hub (/), all 8 Unit Pages (/u/*), and Soufra QR (/soufra) — without altering content.'
              : 'بدّل شكل واجهات الهبوط بالكامل بين ٢٩ ستايل عالمي، وفعّل الـ 3D والحركة التفاعلية والخطوط وموسوعات الألوان على كل من واجهة TYGOS الرئيسية، وصفحات الباقات الثمانية (/u/*)، وصفحة سفرة QR — مع الحفاظ على كامل بياناتك.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {savedToast && (
            <span className="px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-bold inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>{savedToast}</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleResetToOriginal}
            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#E8833A]" />
            <span>{isEn ? 'Restore Soufra Original' : 'استعادة التصميم الأصلي'}</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: 29 LANDING UI SKINS GALLERY */}
      <div className="p-4 sm:p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#E6D9C3] dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E8833A] text-slate-950 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                {isEn
                  ? `Landing Interface Skins (${LANDING_SKINS.length} Archetypes)`
                  : `معرض قوالب وواجهات صفحة الهبوط (${LANDING_SKINS.length} واجهة جاهزة)`}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Applies live across TYGOS Hub (/), all 8 Unit Pages, and Soufra QR navigation, hero motion, 3D depth, card edges & palette.'
                  : 'تنطبق فورياً على الشريط العلوي، كروت الباقات الـ 8، عمق الـ 3D، والحركة والألوان في TYGOS وسفرة QR.'}
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF] dark:bg-slate-950 text-xs font-bold text-[#0E1B3D] dark:text-slate-200 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={applySkinFonts}
              onChange={(e) => setApplySkinFonts(e.target.checked)}
              className="accent-[#E8833A] w-4 h-4"
            />
            <span>{isEn ? 'Apply Skin Fonts Too' : 'تطبيق خط الواجهة المختارة معها'}</span>
          </label>
        </div>

        {/* Filters & Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {([
              { id: 'all' as const, ar: 'الكل (29)', en: 'All (29)' },
              { id: '3d_kinetic' as const, ar: '3D ومتحرك', en: '3D & Kinetic' },
              { id: 'saas' as const, ar: 'أعمال و SaaS', en: 'SaaS & Chains' },
              { id: 'hospitality' as const, ar: 'مطاعم وضيافة', en: 'Hospitality' },
              { id: 'editorial' as const, ar: 'تحريري راقي', en: 'Editorial' },
            ]).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  categoryFilter === cat.id
                    ? 'bg-[#14285A] text-[#FBF7EF] border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950 dark:border-[#E8833A]'
                    : 'bg-[#FBF7EF] dark:bg-slate-950 border-[#E6D9C3] dark:border-slate-800 text-[#0E1B3D] dark:text-slate-300'
                }`}
              >
                {isEn ? cat.en : cat.ar}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF] dark:bg-slate-950 p-0.5 text-[11px]">
              {([
                { id: 'all' as const, ar: 'الكل', en: 'All' },
                { id: 'kinetic' as const, ar: 'تفاعلي 3D', en: 'Kinetic' },
                { id: 'static' as const, ar: 'ثابت سريع', en: 'Static' },
              ]).map((mf) => (
                <button
                  key={mf.id}
                  type="button"
                  onClick={() => setMotionFilter(mf.id)}
                  className={`px-2.5 py-1 rounded-lg font-bold ${
                    motionFilter === mf.id
                      ? 'bg-[#14285A] text-white dark:bg-[#E8833A] dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {isEn ? mf.en : mf.ar}
                </button>
              ))}
            </div>

            <div className="relative min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                value={skinSearch}
                onChange={(e) => setSkinSearch(e.target.value)}
                placeholder={isEn ? 'Search 29 UI skins...' : 'ابحث بين ٢٩ واجهة...'}
                className="w-full ps-8 pe-3 py-1.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF]/60 dark:bg-slate-950 text-xs text-[#0E1B3D] dark:text-white"
              />
            </div>
          </div>
        </div>

        {/* Skins Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 max-h-[520px] overflow-y-auto pe-1">
          {filteredSkins.map((skin) => {
            const isSelected = studio.skinId === skin.id;
            const previewSet = skin.preferDark ? skin.darkColors : skin.lightColors;
            return (
              <button
                key={skin.id}
                type="button"
                onClick={() => handleApplySkin(skin)}
                className={`p-4 rounded-2xl border text-start transition-all flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'border-[#14285A] ring-2 ring-[#E8833A] bg-[#FBF7EF] dark:border-[#E8833A] dark:bg-slate-800 shadow-md'
                    : 'border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/50 dark:bg-slate-950/60 hover:border-[#E8833A]'
                }`}
              >
                <div className="space-y-2">
                  {/* Visual Mini Swatch Header */}
                  <div
                    className="p-3 rounded-xl border flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: previewSet.bgHex,
                      borderColor: previewSet.borderHex,
                      borderRadius: `${Math.min(16, skin.cardRadiusPx)}px`,
                    }}
                  >
                    <div className="min-w-0 space-y-1">
                      <div
                        className="text-xs font-extrabold truncate"
                        style={{ color: previewSet.headingHex }}
                      >
                        {isEn ? skin.nameEn : skin.nameAr}
                      </div>
                      <div
                        className="text-[10px] font-mono truncate"
                        style={{ color: previewSet.textHex }}
                        dir="ltr"
                      >
                        {skin.layoutEngine}
                      </div>
                    </div>
                    <span
                      className="px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0"
                      style={{
                        backgroundColor: previewSet.accentHex,
                        color: '#FFFFFF',
                      }}
                    >
                      {skin.motionNature === 'kinetic' ? '3D' : 'UI'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {isEn ? skin.summaryEn : skin.summaryAr}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E6D9C3]/70 dark:border-slate-800 text-[11px]">
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    {skin.topNavStyle} · {skin.cardRadiusPx}px
                  </span>
                  <span
                    className={`font-extrabold inline-flex items-center gap-1 ${
                      isSelected ? 'text-[#E8833A]' : 'text-[#14285A] dark:text-slate-200'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                    <span>
                      {isSelected
                        ? isEn
                          ? 'Active Skin'
                          : 'الواجهة النشطة'
                        : isEn
                          ? 'Activate'
                          : 'تفعيل الواجهة'}
                    </span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: 3D PERSPECTIVE, TOPNAV CHROME & KINETIC MOTION ENGINE */}
      <div className="p-4 sm:p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 shadow-sm">
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#E6D9C3] dark:border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 flex items-center justify-center shrink-0">
            <Box className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn
                ? '3D Perspective, Scroll Motion & Header Framing Studio'
                : 'محرك الحركة والـ 3D وشكل الهيدر واستدارة البطاقات'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isEn
                ? 'Fine-tune 3D hover tilt, scroll reveal animations, top bar shape & radius independently of skin.'
                : 'تحكم دقيق في تفعيل ثلاثي الأبعاد 3D، حركة ظهور الأقسام عند التمرير، لمعان البطاقات، وشكل الهيدر العلوي.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          {/* Layout Engine */}
          <div className="space-y-1.5">
            <label className="block font-bold text-[#0E1B3D] dark:text-slate-200">
              {isEn ? 'Architectural Engine (17)' : 'المحرك المعماري (١٧ محرك)'}
            </label>
            <select
              value={studio.layoutEngine}
              onChange={(e) =>
                patchStudio(
                  { layoutEngine: e.target.value as LandingLayoutEngine },
                  'تم تحديث المحرك المعماري للواجهة',
                  'Updated Landing layout engine',
                )
              }
              className="w-full px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF]/60 dark:bg-slate-950 font-semibold text-[#0E1B3D] dark:text-white"
            >
              {LAYOUT_ENGINE_OPTIONS.map((eng) => (
                <option key={eng.id} value={eng.id}>
                  {isEn ? `${eng.nameEn} (${eng.badgeEn})` : `${eng.nameAr} (${eng.badgeAr})`}
                </option>
              ))}
            </select>
          </div>

          {/* TopNav Style */}
          <div className="space-y-1.5">
            <label className="block font-bold text-[#0E1B3D] dark:text-slate-200">
              {isEn ? 'Top Header Bar Style' : 'تصميم الشريط العلوي (Top Nav)'}
            </label>
            <select
              value={studio.topNavStyle}
              onChange={(e) =>
                patchStudio(
                  { topNavStyle: e.target.value as LandingTopNavStyle },
                  'تم تحديث شكل الشريط العلوي',
                  'Updated TopNav framing',
                )
              }
              className="w-full px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF]/60 dark:bg-slate-950 font-semibold text-[#0E1B3D] dark:text-white"
            >
              <option value="classic-bar">{isEn ? 'Classic Fixed Bar' : 'شريط كلاسيكي ثابت'}</option>
              <option value="floating-glass">{isEn ? 'Floating Glass Island' : 'جزيرة زجاجية عائمة'}</option>
              <option value="centered-brand">{isEn ? 'Editorial Balanced Bar' : 'شريط تحريري متزن'}</option>
              <option value="minimal-split">{isEn ? 'Minimal Split Clean' : 'شريط مختصر فائق النظافة'}</option>
              <option value="bordered-editorial">{isEn ? 'Swiss Bordered Frame' : 'إطار سويسري محدد الحدود'}</option>
            </select>
          </div>

          {/* Hero 3D Mode */}
          <div className="space-y-1.5">
            <label className="block font-bold text-[#0E1B3D] dark:text-slate-200">
              {isEn ? 'Hero 3D Mouse Perspective' : 'تفاعل البداية ثلاثي الأبعاد (Hero 3D)'}
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { id: 'auto' as Hero3DMode, ar: 'تلقائي', en: 'Auto' },
                { id: '3d' as Hero3DMode, ar: 'تفعيل 3D', en: 'Force 3D' },
                { id: 'static' as Hero3DMode, ar: 'ثابت 2D', en: 'Static' },
              ]).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => patchStudio({ hero3DMode: m.id })}
                  className={`py-2 px-2 rounded-xl border font-bold ${
                    studio.hero3DMode === m.id
                      ? 'bg-[#14285A] text-[#FBF7EF] border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950'
                      : 'bg-[#FBF7EF]/60 dark:bg-slate-950 border-[#E6D9C3] dark:border-slate-700'
                  }`}
                >
                  {isEn ? m.en : m.ar}
                </button>
              ))}
            </div>
          </div>

          {/* Scroll Reveal Motion */}
          <div className="space-y-1.5">
            <label className="block font-bold text-[#0E1B3D] dark:text-slate-200">
              {isEn ? 'Section Scroll Animation' : 'حركة ظهور الأقسام مع التمرير'}
            </label>
            <select
              value={studio.motionStyle}
              onChange={(e) =>
                patchStudio({ motionStyle: e.target.value as LandingMotionRevealStyle })
              }
              className="w-full px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF]/60 dark:bg-slate-950 font-semibold text-[#0E1B3D] dark:text-white"
            >
              <option value="none">{isEn ? 'Static Instant (No Delay)' : 'ثابت وفوري بدون تأخير'}</option>
              <option value="smooth-up">{isEn ? 'Smooth Float Up' : 'صعود ناعم للأعلى'}</option>
              <option value="slide-sides">{isEn ? 'Side Glide Reveal' : 'انزلاق جانبي أنيق'}</option>
              <option value="zoom-in">{isEn ? 'Kinetic Zoom Focus' : 'تكبير بؤري ناعم'}</option>
              <option value="flip-3d">{isEn ? '3D Perspective Flip' : 'انقلاب ثلاثي الأبعاد 3D'}</option>
            </select>
          </div>

          {/* 3D Tilt + Shine Toggles */}
          <div className="space-y-1.5">
            <label className="block font-bold text-[#0E1B3D] dark:text-slate-200">
              {isEn ? 'Interactive Card Effects' : 'تأثيرات الكروت التفاعلية'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => patchStudio({ tilt3D: !studio.tilt3D })}
                className={`py-2 px-3 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 ${
                  studio.tilt3D
                    ? 'bg-[#2F8F5B] text-white border-[#2F8F5B]'
                    : 'bg-[#FBF7EF]/60 dark:bg-slate-950 border-[#E6D9C3] dark:border-slate-700'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>{isEn ? '3D Tilt' : 'ميل 3D'}</span>
              </button>

              <button
                type="button"
                onClick={() => patchStudio({ shineEffect: !studio.shineEffect })}
                className={`py-2 px-3 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 ${
                  studio.shineEffect
                    ? 'bg-[#E8833A] text-slate-950 border-[#E8833A]'
                    : 'bg-[#FBF7EF]/60 dark:bg-slate-950 border-[#E6D9C3] dark:border-slate-700'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isEn ? 'Light Shine' : 'لمعان ضوئي'}</span>
              </button>
            </div>
          </div>

          {/* Card Radius Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between font-bold text-[#0E1B3D] dark:text-slate-200">
              <span>{isEn ? 'Card Corner Radius' : 'استدارة زوايا البطاقات'}</span>
              <span className="font-mono text-[#E8833A] tabular-nums">{studio.cardRadiusPx}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={28}
              step={2}
              value={studio.cardRadiusPx}
              onChange={(e) => patchStudio({ cardRadiusPx: Number(e.target.value) })}
              className="w-full accent-[#E8833A] mt-2"
            />
          </div>
        </div>
      </div>

      {/* SECTION 3: LANDING BILINGUAL TYPOGRAPHY */}
      <BilingualTypographyControls
        value={studio.typography}
        lang={lang}
        scope="landing"
        onChange={(typography) =>
          patchStudio({ typography }, 'تم حفظ خطوط صفحة الهبوط', 'Landing typography saved')
        }
      />

      {/* SECTION 4: LANDING CUSTOM COLORS & 8 ENCYCLOPEDIAS */}
      <div className="space-y-4">
        <div className="p-4 sm:p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E6D9C3] dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 flex items-center justify-center shrink-0">
                <Palette className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                  {isEn
                    ? 'Landing Page Dual Light & Dark Color Controls'
                    : 'تخصيص ألوان صفحة الهبوط المستقلة (نهار + ليل)'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn
                    ? 'Toggle custom palette mode or select any preset from the 8 encyclopedias below.'
                    : 'فعّل الألوان المخصصة أو اختر لوحة جاهزة من الـ ٨ موسوعات أدناه، أو استعد ألوان سفرة الأصلية بنقرة.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  patchStudio({
                    useCustomColors: !studio.useCustomColors,
                  })
                }
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
                  studio.useCustomColors
                    ? 'bg-[#2F8F5B] text-white border-[#2F8F5B]'
                    : 'bg-[#FBF7EF] dark:bg-slate-950 border-[#E6D9C3] dark:border-slate-700 text-[#0E1B3D] dark:text-slate-200'
                }`}
              >
                {studio.useCustomColors
                  ? isEn
                    ? 'Custom Palette Active ✓'
                    : 'تطبيق الألوان المخصصة مفعل ✓'
                  : isEn
                    ? 'Using Soufra Default Colors'
                    : 'تفعيل ألوان الهوية المخصصة'}
              </button>

              <button
                type="button"
                onClick={() => setEditingPolarity('light')}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 ${
                  editingPolarity === 'light'
                    ? 'bg-[#14285A] text-white border-[#14285A]'
                    : 'bg-[#FBF7EF] dark:bg-slate-950 border-[#E6D9C3] dark:border-slate-700'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>{isEn ? 'Light' : 'نهاري'}</span>
              </button>
              <button
                type="button"
                onClick={() => setEditingPolarity('dark')}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 ${
                  editingPolarity === 'dark'
                    ? 'bg-[#14285A] text-white border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950'
                    : 'bg-[#FBF7EF] dark:bg-slate-950 border-[#E6D9C3] dark:border-slate-700'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>{isEn ? 'Dark' : 'ليلي'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {colorFields.map((cf) => (
              <label
                key={cf.key}
                className="p-2.5 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/60 dark:bg-slate-950/60 flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#0E1B3D] dark:text-slate-200 truncate">
                    {isEn ? cf.en : cf.ar}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 uppercase" dir="ltr">
                    {activePreviewSet[cf.key]}
                  </div>
                </div>
                <input
                  type="color"
                  value={activePreviewSet[cf.key]}
                  onChange={(e) => updateColorField(cf.key, e.target.value.toUpperCase())}
                  className="w-8 h-8 rounded-lg border border-[#E6D9C3] dark:border-slate-700 cursor-pointer bg-transparent p-0.5 shrink-0"
                />
              </label>
            ))}
          </div>

          <div className="text-[11px] font-mono text-[#2F8F5B] dark:text-emerald-400 font-bold">
            WCAG AA Contrast ({editingPolarity.toUpperCase()}): {activeContrast.toFixed(1)}:1
          </div>
        </div>

        <ColorEncyclopediaPicker
          activePaletteId={studio.activePaletteId}
          previewDark={editingPolarity === 'dark'}
          lang={lang}
          onSelectDualPalette={(pal) =>
            patchStudio(
              {
                useCustomColors: true,
                activePaletteId: pal.id,
                lightColors: pal.light,
                darkColors: pal.dark,
              },
              `تم تطبيق لوحة ألوان: ${pal.nameAr}`,
              `Applied palette: ${pal.nameEn}`,
            )
          }
        />
      </div>
    </div>
  );
}
