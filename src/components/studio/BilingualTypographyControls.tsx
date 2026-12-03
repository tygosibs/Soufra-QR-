import { useState } from 'react';
import { RotateCcw, Sparkles, Type } from 'lucide-react';
import {
  ALL_AR_FONTS,
  ALL_EN_FONTS,
  DEFAULT_MENU_TYPOGRAPHY,
  DEFAULT_SOUFRA_TYPOGRAPHY,
  FONT_WEIGHT_OPTIONS,
  normalizeTypographyConfig,
  TYPOGRAPHY_PERSONAS,
} from '../../data/typographyCatalog';
import { AppLang, TypographyConfig } from '../../types/soufra';

interface BilingualTypographyControlsProps {
  value?: TypographyConfig | null;
  onChange: (next: TypographyConfig) => void;
  lang: AppLang;
  scope?: 'landing' | 'menu';
}

export function BilingualTypographyControls({
  value,
  onChange,
  lang,
  scope = 'landing',
}: BilingualTypographyControlsProps) {
  const isEn = lang === 'en';
  const defaultPreset =
    scope === 'menu' ? DEFAULT_MENU_TYPOGRAPHY : DEFAULT_SOUFRA_TYPOGRAPHY;
  const current = normalizeTypographyConfig(value, defaultPreset);
  const [fontLangTab, setFontLangTab] = useState<'ar' | 'en'>(isEn ? 'en' : 'ar');
  const [previewLang, setPreviewLang] = useState<'ar' | 'en'>(isEn ? 'en' : 'ar');

  const update = (patch: Partial<TypographyConfig>) => {
    onChange(normalizeTypographyConfig({ ...current, ...patch }, defaultPreset));
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5 shadow-sm">
      {/* Header + Reset */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E6D9C3] dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 flex items-center justify-center shrink-0">
            <Type className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white">
              {isEn
                ? 'Bilingual Typography Studio (Arabic & English)'
                : 'موسوعة الخطوط الثنائية (١١ خط عربي + ٩ خطوط إنجليزية)'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {scope === 'menu'
                ? isEn
                  ? 'Independent heading/body fonts, weights & scale for your QR Menu across mobile & desktop.'
                  : 'اختر خط العناوين والوصف وسُمك وحجم الخط الخاص بمنيو مطعمك بالعربي والإنجليزي مستقلّين.'
                : isEn
                  ? 'Controls Landing Page Arabic & English fonts, weights, and type scales live.'
                  : 'تحكم في خطوط وأوزان وأحجام العناوين والنصوص لصفحة الهبوط بالعربية والإنجليزية فوراً.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onChange({ ...defaultPreset })}
          className="px-3 py-1.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF] dark:bg-slate-800 text-xs font-bold text-[#0E1B3D] dark:text-slate-200 hover:bg-[#F3EBDD] dark:hover:bg-slate-700 inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#E8833A]" />
          <span>{isEn ? 'Reset Default Fonts' : 'استعادة الخطوط الافتراضية'}</span>
        </button>
      </div>

      {/* 8 Curated Personas */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-[#0E1B3D] dark:text-slate-200">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#E8833A]" />
            <span>
              {isEn ? 'Quick Curated Font Personas (Arabic + English Pairings)' : 'باقات شخصيات الخط الجاهزة (تنسيق عربي + إنجليزي تلقائي)'}
            </span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {TYPOGRAPHY_PERSONAS.map((p) => {
            const active =
              current.personaId === p.id &&
              current.arHeadingFont === p.arHeading &&
              current.enHeadingFont === p.enHeading;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() =>
                  update({
                    personaId: p.id,
                    arHeadingFont: p.arHeading,
                    arBodyFont: p.arBody,
                    enHeadingFont: p.enHeading,
                    enBodyFont: p.enBody,
                    headingWeight: p.headingWeight,
                    bodyWeight: p.bodyWeight,
                  })
                }
                className={`p-3 rounded-xl border text-start transition-all space-y-1.5 ${
                  active
                    ? 'border-[#14285A] bg-[#14285A] text-[#FBF7EF] dark:border-[#E8833A] dark:bg-[#E8833A]/15 dark:text-white shadow-sm'
                    : 'border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/60 dark:bg-slate-950/60 text-[#0E1B3D] dark:text-slate-200 hover:border-[#E8833A]'
                }`}
              >
                <div className="text-xs font-extrabold truncate">
                  {isEn ? p.nameEn : p.nameAr}
                </div>
                <div
                  className="text-[11px] truncate opacity-85"
                  style={{ fontFamily: `'${isEn ? p.enHeading : p.arHeading}', sans-serif` }}
                >
                  {isEn ? p.sampleEn : p.sampleAr}
                </div>
                <div className="text-[10px] font-mono opacity-70 truncate" dir="ltr">
                  AR: {p.arHeading} · EN: {p.enHeading}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Language Switcher for Manual Font Picking */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#F3EBDD]/60 dark:bg-slate-950 p-1 gap-1">
            <button
              type="button"
              onClick={() => setFontLangTab('ar')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                fontLangTab === 'ar'
                  ? 'bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950'
                  : 'text-[#0E1B3D] dark:text-slate-300'
              }`}
            >
              {isEn ? 'Arabic Fonts (11)' : 'الخطوط العربية (١١ خط)'}
            </button>
            <button
              type="button"
              onClick={() => setFontLangTab('en')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                fontLangTab === 'en'
                  ? 'bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950'
                  : 'text-[#0E1B3D] dark:text-slate-300'
              }`}
            >
              {isEn ? 'English Fonts (9)' : 'الخطوط الإنجليزية (٩ خطوط)'}
            </button>
          </div>

          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400" dir="ltr">
            {fontLangTab === 'ar'
              ? `H: ${current.arHeadingFont} · B: ${current.arBodyFont}`
              : `H: ${current.enHeadingFont} · B: ${current.enBodyFont}`}
          </span>
        </div>

        {/* Heading & Body Selectors */}
        {fontLangTab === 'ar' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0E1B3D] dark:text-slate-200">
                {isEn ? 'Arabic Heading Font' : 'خط العناوين الرئيسي (عربي)'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pe-1">
                {ALL_AR_FONTS.map((f) => {
                  const selected = current.arHeadingFont === f.id;
                  return (
                    <button
                      key={`ar-h-${f.id}`}
                      type="button"
                      onClick={() => update({ arHeadingFont: f.id })}
                      className={`p-2.5 rounded-xl border text-start transition-all ${
                        selected
                          ? 'border-[#14285A] bg-[#14285A] text-[#FBF7EF] dark:border-[#E8833A] dark:bg-[#E8833A]/20 dark:text-white'
                          : 'border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/50 dark:bg-slate-950/60 text-[#0E1B3D] dark:text-slate-200 hover:border-[#E8833A]'
                      }`}
                    >
                      <div
                        className="text-xs font-bold truncate"
                        style={{ fontFamily: `'${f.id}', sans-serif` }}
                      >
                        {isEn ? f.nameEn : f.nameAr}
                      </div>
                      <div className="text-[10px] opacity-75 truncate">
                        {isEn ? f.tagEn : f.tagAr}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0E1B3D] dark:text-slate-200">
                {isEn ? 'Arabic Body & Description Font' : 'خط النصوص والوصف (عربي)'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pe-1">
                {ALL_AR_FONTS.map((f) => {
                  const selected = current.arBodyFont === f.id;
                  return (
                    <button
                      key={`ar-b-${f.id}`}
                      type="button"
                      onClick={() => update({ arBodyFont: f.id })}
                      className={`p-2.5 rounded-xl border text-start transition-all ${
                        selected
                          ? 'border-[#2F8F5B] bg-[#2F8F5B]/15 text-[#0E1B3D] dark:text-emerald-300'
                          : 'border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/50 dark:bg-slate-950/60 text-[#0E1B3D] dark:text-slate-200 hover:border-[#2F8F5B]/60'
                      }`}
                    >
                      <div
                        className="text-xs font-bold truncate"
                        style={{ fontFamily: `'${f.id}', sans-serif` }}
                      >
                        {isEn ? f.nameEn : f.nameAr}
                      </div>
                      <div className="text-[10px] opacity-75 truncate">
                        {isEn ? f.tagEn : f.tagAr}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0E1B3D] dark:text-slate-200">
                {isEn ? 'English Heading Font' : 'خط العناوين الرئيسي (إنجليزي)'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pe-1">
                {ALL_EN_FONTS.map((f) => {
                  const selected = current.enHeadingFont === f.id;
                  return (
                    <button
                      key={`en-h-${f.id}`}
                      type="button"
                      onClick={() => update({ enHeadingFont: f.id })}
                      className={`p-2.5 rounded-xl border text-start transition-all ${
                        selected
                          ? 'border-[#14285A] bg-[#14285A] text-[#FBF7EF] dark:border-[#E8833A] dark:bg-[#E8833A]/20 dark:text-white'
                          : 'border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/50 dark:bg-slate-950/60 text-[#0E1B3D] dark:text-slate-200 hover:border-[#E8833A]'
                      }`}
                    >
                      <div
                        className="text-xs font-bold truncate"
                        style={{ fontFamily: `'${f.id}', sans-serif` }}
                        dir="ltr"
                      >
                        {f.nameEn}
                      </div>
                      <div className="text-[10px] opacity-75 truncate">
                        {isEn ? f.tagEn : f.tagAr}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#0E1B3D] dark:text-slate-200">
                {isEn ? 'English Body & Description Font' : 'خط النصوص والوصف (إنجليزي)'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pe-1">
                {ALL_EN_FONTS.map((f) => {
                  const selected = current.enBodyFont === f.id;
                  return (
                    <button
                      key={`en-b-${f.id}`}
                      type="button"
                      onClick={() => update({ enBodyFont: f.id })}
                      className={`p-2.5 rounded-xl border text-start transition-all ${
                        selected
                          ? 'border-[#2F8F5B] bg-[#2F8F5B]/15 text-[#0E1B3D] dark:text-emerald-300'
                          : 'border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/50 dark:bg-slate-950/60 text-[#0E1B3D] dark:text-slate-200 hover:border-[#2F8F5B]/60'
                      }`}
                    >
                      <div
                        className="text-xs font-bold truncate"
                        style={{ fontFamily: `'${f.id}', sans-serif` }}
                        dir="ltr"
                      >
                        {f.nameEn}
                      </div>
                      <div className="text-[10px] opacity-75 truncate">
                        {isEn ? f.tagEn : f.tagAr}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Weights & Type Scales */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/60 dark:bg-slate-950/60">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#0E1B3D] dark:text-white">
              {isEn ? 'Heading Weight & Size Scale' : 'سُمك وحجم العناوين'}
            </span>
            <span className="font-mono font-bold text-[#E8833A] tabular-nums">
              {current.headingWeight} · {current.headingScale}%
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FONT_WEIGHT_OPTIONS.map((w) => (
              <button
                key={`hw-${w.value}`}
                type="button"
                onClick={() => update({ headingWeight: w.value })}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${
                  current.headingWeight === w.value
                    ? 'bg-[#14285A] text-[#FBF7EF] border-[#14285A] dark:bg-[#E8833A] dark:text-slate-950 dark:border-[#E8833A]'
                    : 'bg-white dark:bg-slate-900 border-[#E6D9C3] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {isEn ? w.labelEn : w.labelAr}
              </button>
            ))}
          </div>
          <input
            type="range"
            min={80}
            max={140}
            step={5}
            value={current.headingScale}
            onChange={(e) => update({ headingScale: Number(e.target.value) })}
            className="w-full accent-[#E8833A]"
          />
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#0E1B3D] dark:text-white">
              {isEn ? 'Body Weight & Size Scale' : 'سُمك وحجم النصوص'}
            </span>
            <span className="font-mono font-bold text-[#2F8F5B] tabular-nums">
              {current.bodyWeight} · {current.bodyScale}%
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FONT_WEIGHT_OPTIONS.filter((w) => w.forBody).map((w) => (
              <button
                key={`bw-${w.value}`}
                type="button"
                onClick={() => update({ bodyWeight: w.value })}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${
                  current.bodyWeight === w.value
                    ? 'bg-[#2F8F5B] text-white border-[#2F8F5B]'
                    : 'bg-white dark:bg-slate-900 border-[#E6D9C3] dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {isEn ? w.labelEn : w.labelAr}
              </button>
            ))}
          </div>
          <input
            type="range"
            min={85}
            max={125}
            step={5}
            value={current.bodyScale}
            onChange={(e) => update({ bodyScale: Number(e.target.value) })}
            className="w-full accent-[#2F8F5B]"
          />
        </div>
      </div>

      {/* Live Specimen Preview */}
      <div className="p-4 rounded-xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-950 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-bold text-slate-500">
            {isEn ? 'Live Type Specimen Preview' : 'معاينة فورية للخط والحجم المختار'}
          </span>
          <div className="inline-flex gap-1">
            <button
              type="button"
              onClick={() => setPreviewLang('ar')}
              className={`px-2 py-0.5 rounded font-bold ${
                previewLang === 'ar'
                  ? 'bg-[#14285A] text-white dark:bg-[#E8833A] dark:text-slate-950'
                  : 'text-slate-500'
              }`}
            >
              عربي
            </button>
            <button
              type="button"
              onClick={() => setPreviewLang('en')}
              className={`px-2 py-0.5 rounded font-bold ${
                previewLang === 'en'
                  ? 'bg-[#14285A] text-white dark:bg-[#E8833A] dark:text-slate-950'
                  : 'text-slate-500'
              }`}
            >
              EN
            </button>
          </div>
        </div>

        <div dir={previewLang === 'ar' ? 'rtl' : 'ltr'} className="space-y-1 pt-1">
          <div
            className="text-[#0E1B3D] dark:text-white leading-snug"
            style={{
              fontFamily: `'${previewLang === 'ar' ? current.arHeadingFont : current.enHeadingFont}', sans-serif`,
              fontWeight: current.headingWeight,
              fontSize: `${(1.2 * current.headingScale) / 100}rem`,
            }}
          >
            {previewLang === 'ar'
              ? 'مشويات الزعفران الملكي — قائمة التذوق المميزة'
              : 'Royal Saffron Grill — Signature Tasting Selection'}
          </div>
          <p
            className="text-slate-600 dark:text-slate-300 leading-relaxed"
            style={{
              fontFamily: `'${previewLang === 'ar' ? current.arBodyFont : current.enBodyFont}', sans-serif`,
              fontWeight: current.bodyWeight,
              fontSize: `${(0.875 * current.bodyScale) / 100}rem`,
            }}
          >
            {previewLang === 'ar'
              ? 'شريحة واغيو مطهوة على الفحم الهادئ مع صوص الترافل والزعفران الفاخر وتوابل المطبخ العربي الأصيل.'
              : 'Charcoal-seared Wagyu ribeye finished with warm black truffle jus and aromatic Mediterranean herbs.'}
          </p>
        </div>
      </div>
    </div>
  );
}
