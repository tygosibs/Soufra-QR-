import { useMemo, useState } from 'react';
import { Check, Palette, Search, ShieldCheck } from 'lucide-react';
import { type AccentName, type FlavorName } from '@catppuccin/palette';
import {
  buildCatppuccinDualPalette,
  buildNiceDualPalette,
  buildOpenColorDualPalette,
  CATPPUCCIN_ACCENTS,
  CATPPUCCIN_FLAVORS,
  COLOR_LIBRARY_TABS,
  ColorLibraryId,
  CURATED_50_PALETTES,
  DAISYUI_PALETTES,
  DualPaletteSpec,
  HERITAGE_CURATED_PALETTES,
  NICE_PALETTES_1000,
  OPEN_COLOR_DATA,
  OPEN_COLOR_FAMILIES,
  OpenColorFamily,
  RADIX_PALETTES,
  TWEAKCN_PALETTES,
} from '../../lib/colorLibraries';
import { getContrastRatio } from '../../lib/contrastGuard';
import { AppLang, ThemeColorSet } from '../../types/soufra';

interface ColorEncyclopediaPickerProps {
  activePaletteId?: string;
  previewDark?: boolean;
  onSelectDualPalette: (palette: {
    id: string;
    nameAr: string;
    nameEn: string;
    light: ThemeColorSet;
    dark: ThemeColorSet;
  }) => void;
  lang: AppLang;
}

export function ColorEncyclopediaPicker({
  activePaletteId,
  previewDark = false,
  onSelectDualPalette,
  lang,
}: ColorEncyclopediaPickerProps) {
  const isEn = lang === 'en';
  const [activeLib, setActiveLib] = useState<ColorLibraryId>('heritage-curated');
  const [search, setSearch] = useState('');

  // Catppuccin sub-controls
  const [catFlavor, setCatFlavor] = useState<FlavorName>('mocha');

  // Nice 1000 pagination + accent slot
  const [nicePage, setNicePage] = useState(0);
  const [niceSlot, setNiceSlot] = useState(0);

  // Open Color family
  const [ocFamily, setOcFamily] = useState<OpenColorFamily>('indigo');

  const currentTabSpec = COLOR_LIBRARY_TABS.find((t) => t.id === activeLib) || COLOR_LIBRARY_TABS[0];

  const listItems: DualPaletteSpec[] = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (activeLib === 'heritage-curated') {
      return HERITAGE_CURATED_PALETTES.filter(
        (p) => !q || p.nameAr.toLowerCase().includes(q) || p.nameEn.toLowerCase().includes(q),
      );
    }
    if (activeLib === 'rouh-50') {
      return CURATED_50_PALETTES.filter(
        (p) =>
          !q ||
          p.nameAr.toLowerCase().includes(q) ||
          p.nameEn.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q),
      );
    }
    if (activeLib === 'daisyui-35') {
      return DAISYUI_PALETTES.filter(
        (p) => !q || p.nameAr.toLowerCase().includes(q) || p.nameEn.toLowerCase().includes(q),
      );
    }
    if (activeLib === 'tweakcn-16') {
      return TWEAKCN_PALETTES.filter(
        (p) => !q || p.nameAr.toLowerCase().includes(q) || p.nameEn.toLowerCase().includes(q),
      );
    }
    if (activeLib === 'radix-30') {
      return RADIX_PALETTES.filter(
        (p) => !q || p.nameAr.toLowerCase().includes(q) || p.nameEn.toLowerCase().includes(q),
      );
    }
    if (activeLib === 'catppuccin') {
      return CATPPUCCIN_ACCENTS.map((acc) => buildCatppuccinDualPalette(catFlavor, acc.id as AccentName));
    }
    if (activeLib === 'open-color') {
      return [9, 8, 7, 6, 5].map((shade) => buildOpenColorDualPalette(ocFamily, shade));
    }
    // nice-1000
    const numQuery = q.replace(/[^\d]/g, '');
    if (numQuery) {
      const idx = Math.max(0, Math.min(NICE_PALETTES_1000.length - 1, Number(numQuery) - 1));
      return [buildNiceDualPalette(idx, niceSlot)];
    }
    const perPage = 24;
    const start = nicePage * perPage;
    return Array.from({ length: Math.min(perPage, NICE_PALETTES_1000.length - start) }, (_, i) =>
      buildNiceDualPalette(start + i, niceSlot),
    );
  }, [activeLib, search, catFlavor, ocFamily, nicePage, niceSlot]);

  const niceTotalPages = Math.ceil(NICE_PALETTES_1000.length / 24);

  return (
    <div className="p-4 sm:p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6D9C3] dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 flex items-center justify-center shrink-0">
            <Palette className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn
                ? '8 Global Color Encyclopedias (Light + Dark Paired)'
                : 'موسوعات الألوان الـ ٨ العالمية (وضع نهاري + ليلي آمن)'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isEn ? currentTabSpec.descEn : currentTabSpec.descAr}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#2F8F5B]/10 border border-[#2F8F5B]/30 text-[#2F8F5B] dark:text-emerald-400 text-[11px] font-bold self-start sm:self-auto">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{isEn ? 'Auto WCAG AA Light & Dark' : 'حماية تباين تلقائية للوضعين'}</span>
        </span>
      </div>

      {/* 8 Library Switcher Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {COLOR_LIBRARY_TABS.map((tab) => {
          const active = activeLib === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveLib(tab.id);
                setSearch('');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-[#14285A] text-[#FBF7EF] border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950 dark:border-[#E8833A]'
                  : 'bg-[#FBF7EF] dark:bg-slate-950 border-[#E6D9C3] dark:border-slate-800 text-[#0E1B3D] dark:text-slate-300 hover:border-[#E8833A]'
              }`}
            >
              <span>{isEn ? tab.nameEn : tab.nameAr}</span>
              <span className="font-mono text-[10px] opacity-75">({tab.countLabel})</span>
            </button>
          );
        })}
      </div>

      {/* Sub-Controls per Library */}
      {(activeLib === 'heritage-curated' ||
        activeLib === 'rouh-50' ||
        activeLib === 'daisyui-35' ||
        activeLib === 'tweakcn-16' ||
        activeLib === 'radix-30' ||
        activeLib === 'nice-1000') && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeLib === 'nice-1000'
                  ? isEn
                    ? 'Jump to palette # (1..1000)...'
                    : 'ابحث برقم اللوحة (من 1 إلى 1000)...'
                  : isEn
                    ? 'Search palettes by name...'
                    : 'ابحث بالاسم في الموسوعة...'
              }
              className="w-full ps-8 pe-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF]/60 dark:bg-slate-950 text-xs text-[#0E1B3D] dark:text-white"
            />
          </div>

          {activeLib === 'nice-1000' && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-500 font-bold">
                {isEn ? 'Accent Swatch:' : 'درجة التمييز:'}
              </span>
              {[0, 1, 2, 3, 4].map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setNiceSlot(slot)}
                  className={`px-2 py-1 rounded-lg border font-mono font-bold ${
                    niceSlot === slot
                      ? 'bg-[#14285A] text-white border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950'
                      : 'border-[#E6D9C3] dark:border-slate-700'
                  }`}
                >
                  #{slot + 1}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {activeLib === 'catppuccin' && (
        <div className="flex flex-wrap gap-2">
          {CATPPUCCIN_FLAVORS.map((fl) => (
            <button
              key={fl.id}
              type="button"
              onClick={() => setCatFlavor(fl.id)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
                catFlavor === fl.id
                  ? 'bg-[#14285A] text-[#FBF7EF] border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950'
                  : 'bg-[#FBF7EF] dark:bg-slate-950 border-[#E6D9C3] dark:border-slate-800 text-[#0E1B3D] dark:text-slate-200'
              }`}
            >
              {isEn ? fl.nameEn : fl.nameAr}
            </button>
          ))}
        </div>
      )}

      {activeLib === 'open-color' && (
        <div className="flex flex-wrap gap-1.5">
          {OPEN_COLOR_FAMILIES.map((fam) => {
            const swatch = OPEN_COLOR_DATA[fam.id][6];
            return (
              <button
                key={fam.id}
                type="button"
                onClick={() => setOcFamily(fam.id)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${
                  ocFamily === fam.id
                    ? 'bg-[#14285A] text-[#FBF7EF] border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950'
                    : 'bg-[#FBF7EF] dark:bg-slate-950 border-[#E6D9C3] dark:border-slate-800 text-[#0E1B3D] dark:text-slate-200'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                  style={{ backgroundColor: swatch }}
                />
                <span>{isEn ? fam.nameEn : fam.nameAr}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Swatch Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 max-h-[380px] overflow-y-auto pe-1">
        {listItems.map((item) => {
          const isActive = activePaletteId === item.id;
          const activePreview = previewDark ? item.dark : item.light;
          const ratio = getContrastRatio(activePreview.headingHex, activePreview.cardHex);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                onSelectDualPalette({
                  id: item.id,
                  nameAr: item.nameAr,
                  nameEn: item.nameEn,
                  light: item.light,
                  dark: item.dark,
                })
              }
              className={`p-3 rounded-xl border text-start transition-all space-y-2 ${
                isActive
                  ? 'border-[#14285A] ring-2 ring-[#E8833A]/70 bg-[#FBF7EF] dark:border-[#E8833A] dark:bg-slate-800'
                  : 'border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/50 dark:bg-slate-950/60 hover:border-[#E8833A]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0E1B3D] dark:text-white truncate">
                  {isEn ? item.nameEn : item.nameAr}
                </span>
                {isActive && <Check className="w-3.5 h-3.5 text-[#E8833A] shrink-0" />}
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {item.swatches.slice(0, 5).map((hex, i) => (
                    <span
                      key={`${item.id}-sw-${i}`}
                      className="w-4 h-4 rounded-full border border-black/15 dark:border-white/20"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <span className="text-[10px] font-mono text-[#2F8F5B] dark:text-emerald-400 font-bold tabular-nums">
                  {ratio.toFixed(1)}:1
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Pagination for Nice 1000 Palettes */}
      {activeLib === 'nice-1000' && !search.trim() && (
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E6D9C3] dark:border-slate-800 text-xs">
          <button
            type="button"
            disabled={nicePage === 0}
            onClick={() => setNicePage((p) => Math.max(0, p - 1))}
            className="px-3 py-1.5 rounded-lg border border-[#E6D9C3] dark:border-slate-700 disabled:opacity-40 font-bold"
          >
            {isEn ? 'Previous' : 'السابق'}
          </button>
          <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
            {nicePage + 1} / {niceTotalPages} ({NICE_PALETTES_1000.length})
          </span>
          <button
            type="button"
            disabled={nicePage >= niceTotalPages - 1}
            onClick={() => setNicePage((p) => Math.min(niceTotalPages - 1, p + 1))}
            className="px-3 py-1.5 rounded-lg border border-[#E6D9C3] dark:border-slate-700 disabled:opacity-40 font-bold"
          >
            {isEn ? 'Next' : 'التالي'}
          </button>
        </div>
      )}
    </div>
  );
}
