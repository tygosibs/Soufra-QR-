import { useState } from 'react';
import { Check, ExternalLink, Moon, RotateCcw, ShieldCheck, Sparkles, Sun } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { COLOR_PRESETS } from '../../data/themes';
import {
  DEFAULT_DARK_THEME_COLORS,
  DEFAULT_LIGHT_THEME_COLORS,
  getContrastRatio,
  resolvePolaritySafeThemeColors,
} from '../../lib/contrastGuard';
import { MenuColorMode, ThemeColorSet, ThemeId } from '../../types/soufra';
import { ThemeMiniMockup } from '../menu/ThemeMiniMockup';

interface ThemeCustomizerTabProps {
  onPreviewLive?: () => void;
}

export function ThemeCustomizerTab({ onPreviewLive }: ThemeCustomizerTabProps) {
  const { lang, activeRestaurant, platformConfig, allThemes, updateThemeSettings } = useApp();
  const isEn = lang === 'en';
  const [savedNotice, setSavedNotice] = useState(false);
  const [editingPolarity, setEditingPolarity] = useState<'light' | 'dark'>(() =>
    activeRestaurant.colorMode === 'dark' ? 'dark' : 'light',
  );

  const visibleThemes = allThemes.filter(
    (t) => !platformConfig.disabledThemes.includes(t.id),
  );

  const displayThemes = visibleThemes.length > 0 ? visibleThemes : allThemes;
  const activeMeta = allThemes.find((t) => t.id === activeRestaurant.activeTheme) || allThemes[0];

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
    },
  ) => {
    updateThemeSettings(theme, primaryColor, colorMode, menuColumns, dualColors);
    notifySaved();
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
      </div>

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
              onClick={() =>
                applySettings(
                  theme.id,
                  theme.recommendedColor,
                  theme.isDark ? 'dark' : 'light',
                  activeRestaurant.menuColumns,
                  {
                    lightThemeColors: theme.lightColors || DEFAULT_LIGHT_THEME_COLORS,
                    darkThemeColors: theme.darkColors || DEFAULT_DARK_THEME_COLORS,
                  },
                )
              }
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
