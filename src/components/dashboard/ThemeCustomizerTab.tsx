import { Check } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { COLOR_PRESETS, MENU_THEMES } from '../../data/themes';
import { ThemeMiniMockup } from '../menu/ThemeMiniMockup';

export function ThemeCustomizerTab() {
  const { lang, activeRestaurant, platformConfig, updateThemeSettings } = useApp();
  const isEn = lang === 'en';

  const visibleThemes = platformConfig.themeOrder
    .map((id) => MENU_THEMES.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t && !platformConfig.disabledThemes.includes(t.id)));

  const displayThemes = visibleThemes.length > 0 ? visibleThemes : MENU_THEMES;

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          {isEn ? 'Menu Theme & Layout Studio' : 'استوديو ثيمات وتخطيطات المنيو'}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {isEn
            ? 'All distinct menu layouts are available for every restaurant—each with its own navigation structure, card geometry, and ordering flow.'
            : 'جميع التصميمات متاحة لكل المطاعم، ولكل ثيم تخطيط صفحات وأيقونات وتجربة طلب مستقلة.'}
        </p>
      </div>

      {/* Color Presets & Layout Controls */}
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
                updateThemeSettings(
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

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500">{isEn ? 'Columns:' : 'الأعمدة:'}</span>
          {([1, 2, 3] as const).map((cols) => (
            <button
              key={cols}
              type="button"
              onClick={() =>
                updateThemeSettings(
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

      {/* Themes Grid ordered by Super Admin */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {displayThemes.map((theme) => {
          const isActive = activeRestaurant.activeTheme === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() =>
                updateThemeSettings(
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
