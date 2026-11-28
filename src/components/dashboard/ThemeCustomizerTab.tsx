import { useState } from 'react';
import { Check, ExternalLink, Moon, Sparkles, Sun } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { COLOR_PRESETS, MENU_THEMES } from '../../data/themes';
import { BuiltinThemeId, MenuColorMode } from '../../types/soufra';
import { ThemeMiniMockup } from '../menu/ThemeMiniMockup';

interface ThemeCustomizerTabProps {
  onPreviewLive?: () => void;
}

export function ThemeCustomizerTab({ onPreviewLive }: ThemeCustomizerTabProps) {
  const { lang, activeRestaurant, platformConfig, updateThemeSettings } = useApp();
  const isEn = lang === 'en';
  const [savedNotice, setSavedNotice] = useState(false);

  const visibleThemes = platformConfig.themeOrder
    .map((id) => MENU_THEMES.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t && !platformConfig.disabledThemes.includes(t.id)));

  const displayThemes = visibleThemes.length > 0 ? visibleThemes : MENU_THEMES;
  const activeMeta = MENU_THEMES.find((t) => t.id === activeRestaurant.activeTheme) || MENU_THEMES[0];

  const applySettings = (
    theme: BuiltinThemeId,
    primaryColor: string,
    colorMode: MenuColorMode,
    menuColumns: 1 | 2 | 3,
  ) => {
    updateThemeSettings(theme, primaryColor, colorMode, menuColumns);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEn ? 'Menu Theme & Layout Studio' : 'استوديو ثيمات وتخطيطات المنيو'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEn
              ? 'All distinct menu layouts are available for your establishment—click any theme to apply it immediately.'
              : 'جميع التصميمات متاحة لمنشأتك، اختر أي ثيم لتطبيقه فوراً مع التحكم في اللون والوضع الليلي وعدد الأعمدة.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {savedNotice && (
            <span className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>{isEn ? 'Theme Applied & Saved' : 'تم تطبيق الثيم والحفظ ✓'}</span>
            </span>
          )}
          {onPreviewLive && (
            <button
              type="button"
              onClick={onPreviewLive}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-amber-500 text-slate-950 hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{isEn ? 'Preview Live Menu Now' : 'معاينة المنيو بالثيم المختار'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Color Presets, Color Mode & Layout Controls */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 me-2">
            {isEn ? 'Brand Accent:' : 'لون الهوية:'}
          </span>
          {COLOR_PRESETS.map((preset) => (
            <button
              key={preset.hex}
              type="button"
              onClick={() =>
                applySettings(
                  activeRestaurant.activeTheme,
                  preset.hex,
                  activeRestaurant.colorMode,
                  activeRestaurant.menuColumns,
                )
              }
              title={isEn ? preset.nameEn : preset.nameAr}
              className={`w-7 h-7 rounded-full border-2 transition-transform ${
                activeRestaurant.primaryColor === preset.hex
                  ? 'border-slate-900 dark:border-white scale-110'
                  : 'border-transparent'
              }`}
              style={{ backgroundColor: preset.hex }}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {/* Light / Dark / Auto Mode */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-500">{isEn ? 'Mode:' : 'الوضع:'}</span>
            {([
              { id: 'auto' as const, ar: 'تلقائي', en: 'Auto', Icon: Sparkles },
              { id: 'light' as const, ar: 'فاتح', en: 'Light', Icon: Sun },
              { id: 'dark' as const, ar: 'داكن', en: 'Dark', Icon: Moon },
            ]).map(({ id, ar, en, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() =>
                  applySettings(
                    activeRestaurant.activeTheme,
                    activeRestaurant.primaryColor,
                    id,
                    activeRestaurant.menuColumns,
                  )
                }
                className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1 ${
                  activeRestaurant.colorMode === id
                    ? 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-400 font-semibold'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{isEn ? en : ar}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">{isEn ? 'Columns:' : 'الأعمدة:'}</span>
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
                className={`px-3 py-1.5 rounded-lg border font-mono ${
                  activeRestaurant.menuColumns === cols
                    ? 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-400 font-semibold'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {cols}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active Theme Summary Banner */}
      <div className="px-4 py-2.5 rounded-xl border border-amber-500/30 bg-amber-500/5 text-xs flex flex-wrap items-center justify-between gap-2 text-slate-700 dark:text-slate-300">
        <span>
          {isEn ? 'Currently Active:' : 'الثيم المفعل حالياً:'}{' '}
          <strong className="text-slate-900 dark:text-white">
            #{activeMeta.number} · {isEn ? activeMeta.nameEn : activeMeta.nameAr}
          </strong>
        </span>
        <span className="font-mono text-[11px]">
          {activeRestaurant.menuColumns} {isEn ? 'cols' : 'أعمدة'} · {activeRestaurant.colorMode} ·{' '}
          {activeRestaurant.primaryColor}
        </span>
      </div>

      {/* Themes Grid ordered by Super Admin */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {displayThemes.map((theme) => {
          const isActive = activeRestaurant.activeTheme === theme.id;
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
                )
              }
              className={`text-start p-4 rounded-xl border transition-all bg-white dark:bg-slate-900 space-y-3 ${
                isActive
                  ? 'border-amber-500 ring-1 ring-amber-500/50'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
              }`}
            >
              <ThemeMiniMockup themeId={theme.id} isEn={isEn} />

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  #{theme.number} · {isEn ? theme.nameEn : theme.nameAr}
                </span>
                {isActive && <Check className="w-4 h-4 text-amber-500 shrink-0" />}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                {isEn ? theme.descriptionEn : theme.descriptionAr}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
