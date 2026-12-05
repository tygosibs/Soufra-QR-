import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  Gift,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { LANDING_BACKDROP_PRESETS } from '../../data/landingBackdrops';
import {
  createDefaultTygosCms,
  INITIAL_TIGO_KNOWLEDGE,
  TYGOS_UNITS_CATALOG,
} from '../../data/tygosUnits';
import { uploadImageToSupabaseStorage } from '../../lib/supabaseStorage';
import type {
  TigoKnowledgeEntry,
  TygosCmsConfig,
  TygosHubSectionCms,
  TygosUnitId,
  TygosUnitPageCms,
} from '../../types/tygos';

interface BackdropImageFieldProps {
  title: string;
  imageUrl?: string;
  opacity?: number;
  maxOpacity?: number;
  isEn: boolean;
  onChangeUrl: (url: string) => void;
  onChangeOpacity: (opacity: number) => void;
}

function BackdropImageField({
  title,
  imageUrl,
  opacity = 16,
  maxOpacity = 70,
  isEn,
  onChangeUrl,
  onChangeOpacity,
}: BackdropImageFieldProps) {
  const safeOpacity = Math.min(maxOpacity, Math.max(0, opacity));

  return (
    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/90 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-extrabold text-slate-800 dark:text-slate-100">
          <ImageIcon className="w-3.5 h-3.5 text-amber-500" />
          <span>{title}</span>
        </span>
        <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400 font-bold tabular-nums">
          {safeOpacity}%
        </span>
      </div>

      {/* Quick Presets */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {LANDING_BACKDROP_PRESETS.map((preset) => {
          const isSelected = imageUrl === preset.url;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChangeUrl(preset.url)}
              className={`group relative overflow-hidden rounded-lg border text-start transition-all ${
                isSelected
                  ? 'border-amber-500 ring-2 ring-amber-500/40'
                  : 'border-slate-200 dark:border-slate-700 hover:border-amber-400'
              }`}
              title={isEn ? preset.labelEn : preset.labelAr}
            >
              <img
                src={preset.url}
                alt={isEn ? preset.labelEn : preset.labelAr}
                className="w-full h-11 object-cover opacity-85 group-hover:opacity-100 transition-opacity"
              />
              <div className="px-1.5 py-1 bg-white/95 dark:bg-slate-900/95 text-[10px] font-bold truncate text-slate-800 dark:text-slate-100">
                {isEn ? preset.labelEn : preset.labelAr}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          dir="ltr"
          value={imageUrl || ''}
          onChange={(e) => onChangeUrl(e.target.value)}
          placeholder={isEn ? 'Background image URL...' : 'رابط صورة الخلفية...'}
          className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
        />
        <label className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-bold cursor-pointer inline-flex items-center gap-1">
          <Upload className="w-3 h-3" />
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
                folder: 'backdrops',
                restaurantId: 'global',
                maxDimension: 1200,
                quality: 0.78,
              });
              onChangeUrl(uploaded.url);
            }}
          />
        </label>
        {imageUrl && (
          <button
            type="button"
            onClick={() => onChangeUrl('')}
            className="px-2.5 py-1.5 rounded-lg border border-rose-500/30 text-rose-500 font-bold hover:bg-rose-50 dark:hover:bg-rose-950/30"
          >
            {isEn ? 'Clear' : 'إزالة'}
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <span className="text-[10px] font-bold text-slate-500 shrink-0">
          {isEn ? 'Transparency:' : 'الشفافية:'}
        </span>
        <input
          type="range"
          min={0}
          max={maxOpacity}
          value={safeOpacity}
          onChange={(e) => onChangeOpacity(Number(e.target.value))}
          className="w-full accent-amber-500"
        />
      </div>
    </div>
  );
}

export function TygosCmsTab() {
  const { lang, platformConfig, updatePlatformConfig } = useApp();
  const isEn = lang === 'en';

  const defaultCms = useMemo(() => createDefaultTygosCms(), []);

  const cms = useMemo<TygosCmsConfig>(() => {
    const saved = platformConfig.tygosCms;
    const mergedSections: TygosHubSectionCms[] = defaultCms.sections.map((defSec) => {
      const match = saved?.sections?.find((s) => s.id === defSec.id);
      return match ? { ...defSec, ...match } : defSec;
    });
    const extraSavedSections = (saved?.sections || []).filter(
      (s) => !defaultCms.sections.some((d) => d.id === s.id),
    );

    const mergedUnitPages = TYGOS_UNITS_CATALOG.reduce((acc, u) => {
      acc[u.id] = {
        ...defaultCms.unitPages[u.id],
        ...(saved?.unitPages?.[u.id] || {}),
      };
      return acc;
    }, {} as Record<TygosUnitId, TygosUnitPageCms>);

    return {
      ...defaultCms,
      ...(saved || {}),
      sections: [...mergedSections, ...extraSavedSections],
      unitPages: mergedUnitPages,
    };
  }, [defaultCms, platformConfig.tygosCms]);

  const disabledUnits = useMemo<TygosUnitId[]>(
    () => platformConfig.disabledTygosUnits || [],
    [platformConfig.disabledTygosUnits],
  );

  const knowledgeList = useMemo<TigoKnowledgeEntry[]>(
    () =>
      platformConfig.tigoKnowledge && platformConfig.tigoKnowledge.length > 0
        ? platformConfig.tigoKnowledge
        : INITIAL_TIGO_KNOWLEDGE,
    [platformConfig.tigoKnowledge],
  );

  const [subTab, setSubTab] = useState<'hub' | 'units' | 'tigo'>('hub');
  const [selectedUnitId, setSelectedUnitId] = useState<TygosUnitId>('soufra');
  const [savedNotice, setSavedNotice] = useState('');

  // Tigo new KB state
  const [kbQAr, setKbQAr] = useState('');
  const [kbQEn, setKbQEn] = useState('');
  const [kbKeywords, setKbKeywords] = useState('');
  const [kbAnsAr, setKbAnsAr] = useState('');
  const [kbAnsEn, setKbAnsEn] = useState('');
  const [kbScope, setKbScope] = useState<TigoKnowledgeEntry['scope']>('all');

  const flashSaved = (msgAr: string, msgEn: string) => {
    setSavedNotice(isEn ? msgEn : msgAr);
    window.setTimeout(() => setSavedNotice(''), 2200);
  };

  const commitCms = (patch: Partial<TygosCmsConfig>) => {
    updatePlatformConfig({
      tygosCms: {
        ...cms,
        ...patch,
      },
    });
  };

  const updateHubSection = (
    sectionId: TygosHubSectionCms['id'],
    patch: Partial<TygosHubSectionCms>,
  ) => {
    const nextSections = cms.sections.map((sec) =>
      sec.id === sectionId ? { ...sec, ...patch } : sec,
    );
    commitCms({ sections: nextSections });
  };

  const orderedUnitIds: TygosUnitId[] = useMemo(() => {
    const base =
      cms.unitOrder && cms.unitOrder.length > 0
        ? cms.unitOrder
        : TYGOS_UNITS_CATALOG.map((u) => u.id);
    const missing = TYGOS_UNITS_CATALOG.map((u) => u.id).filter((id) => !base.includes(id));
    return [...base, ...missing];
  }, [cms.unitOrder]);

  const moveUnitOrder = (index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= orderedUnitIds.length) return;
    const copy = [...orderedUnitIds];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    commitCms({ unitOrder: copy });
    flashSaved('تم تحديث ترتيب الوحدات.', 'Updated module order.');
  };

  const toggleUnitGlobalVisibility = (unitId: TygosUnitId) => {
    const exists = disabledUnits.includes(unitId);
    const next = exists
      ? disabledUnits.filter((id) => id !== unitId)
      : [...disabledUnits, unitId];
    updatePlatformConfig({ disabledTygosUnits: next });
    flashSaved('تم تحديث حالة الوحدة عالمياً.', 'Updated global module visibility.');
  };

  const activeUnitPage = cms.unitPages?.[selectedUnitId] || defaultCms.unitPages[selectedUnitId];
  const activeUnitSpec = TYGOS_UNITS_CATALOG.find((u) => u.id === selectedUnitId) || TYGOS_UNITS_CATALOG[0];

  const updateUnitPage = (patch: Partial<TygosUnitPageCms>) => {
    commitCms({
      unitPages: {
        ...cms.unitPages,
        [selectedUnitId]: {
          ...activeUnitPage,
          ...patch,
        },
      },
    });
  };

  const updateUnitSidebarSection = (
    idx: number,
    patch: Partial<NonNullable<TygosUnitPageCms['sidebarSections']>[number]>,
  ) => {
    const baseSections =
      activeUnitPage.sidebarSections && activeUnitPage.sidebarSections.length > 0
        ? activeUnitPage.sidebarSections
        : activeUnitSpec.sidebarSections;
    const next = baseSections.map((sec, i) => (i === idx ? { ...sec, ...patch } : sec));
    updateUnitPage({ sidebarSections: next });
  };

  const handleAddTigoKnowledge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!kbQAr.trim() || !kbAnsAr.trim()) return;
    const entry: TigoKnowledgeEntry = {
      id: `tigo_kb_${Date.now()}`,
      questionAr: kbQAr.trim(),
      questionEn: kbQEn.trim() || kbQAr.trim(),
      keywords: kbKeywords
        .split(/[،,]/)
        .map((s) => s.trim())
        .filter(Boolean),
      answerAr: kbAnsAr.trim(),
      answerEn: kbAnsEn.trim() || kbAnsAr.trim(),
      scope: kbScope,
      isActive: true,
    };
    updatePlatformConfig({ tigoKnowledge: [entry, ...knowledgeList] });
    setKbQAr('');
    setKbQEn('');
    setKbKeywords('');
    setKbAnsAr('');
    setKbAnsEn('');
    flashSaved('تمت إضافة المعرفة الجديدة لعقل تيجو الذكي.', 'Added new knowledge entry to Tigo.');
  };

  const toggleKnowledgeActive = (id: string) => {
    updatePlatformConfig({
      tigoKnowledge: knowledgeList.map((k) => (k.id === id ? { ...k, isActive: !k.isActive } : k)),
    });
  };

  const deleteKnowledge = (id: string) => {
    updatePlatformConfig({
      tigoKnowledge: knowledgeList.filter((k) => k.id !== id),
    });
  };

  const managedHubSections = cms.sections.filter((s) =>
    ['story', 'units_grid', 'live_preview', 'interconnection', 'single_account'].includes(s.id),
  );

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            {isEn ? 'TYGOS Ecosystem CMS & Tigo Intelligence' : 'إدارة محتوى منظومة TYGOS والوحدات الـ 8 وتغذية تيجو'}
          </div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
            {isEn
              ? 'Customize Free Launch Story, Translucent Backdrops, All 8 Unit Pages & Tigo KB'
              : 'التحكم الكامل في عرض الإطلاق المجاني، الخلفيات الفوتوغرافية الشفافة، وصفحات الوحدات الـ 8'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'hub' as const, ar: 'واجهة TYGOS والأقسام', en: 'TYGOS Main Hub', Icon: Layers },
            { id: 'units' as const, ar: 'صفحات الوحدات الـ 8', en: '8 Unit Pages (/u/*)', Icon: Sparkles },
            { id: 'tigo' as const, ar: 'تغذية تيجو الذكي', en: 'Tigo Knowledge', Icon: Bot },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                subTab === tab.id
                  ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <tab.Icon className="w-3.5 h-3.5" />
              <span>{isEn ? tab.en : tab.ar}</span>
            </button>
          ))}
        </div>
      </div>

      {savedNotice && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* SUBTAB 1: HUB CMS, FREE OFFER, STORY, BACKDROPS, SECTIONS & UNIT ORDER */}
      {subTab === 'hub' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5 text-xs">
            {/* Hero & Free Offer Card */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Gift className="w-4 h-4 text-emerald-500" />
                  <span>
                    {isEn ? 'Free Launch Mode & Main Hub Hero' : 'إعدادات العرض المجاني وعنوان الواجهة الأم'}
                  </span>
                </h3>
                <label className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 font-extrabold text-emerald-700 dark:text-emerald-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cms.freeLaunchMode !== false}
                    onChange={(e) => commitCms({ freeLaunchMode: e.target.checked })}
                    className="accent-emerald-600"
                  />
                  <span>{isEn ? 'All Packages Free Mode' : 'وضع جميع الباقات مجانية مؤقتاً'}</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 font-bold mb-1">
                    {isEn ? 'Free Offer Badge (AR)' : 'شارة العرض المجاني بالعربية'}
                  </label>
                  <input
                    type="text"
                    value={cms.freeBadgeAr || ''}
                    onChange={(e) => commitCms({ freeBadgeAr: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 font-bold mb-1">
                    {isEn ? 'Free Offer Badge (EN)' : 'شارة العرض المجاني بالإنجليزية'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={cms.freeBadgeEn || ''}
                    onChange={(e) => commitCms({ freeBadgeEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-slate-500 font-bold mb-1">
                    {isEn ? 'Primary Support Phone (Shown in 1-Line Dashboard Footer)' : 'رقم التليفون الأساسي للدعم الفني (يظهر في تذييل لوحات العملاء)'}
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={cms.supportPhone || ''}
                    onChange={(e) => commitCms({ supportPhone: e.target.value })}
                    placeholder="01000000000"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-slate-500 font-bold mb-1">
                    {isEn ? 'Hero Title (AR)' : 'العنوان الرئيسي بالعربية'}
                  </label>
                  <input
                    type="text"
                    value={cms.heroTitleAr ?? cms.hubHeadlineAr}
                    onChange={(e) => commitCms({ heroTitleAr: e.target.value, hubHeadlineAr: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 font-bold mb-1">
                    {isEn ? 'Hero Title (EN)' : 'العنوان الرئيسي بالإنجليزية'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={cms.heroTitleEn ?? cms.hubHeadlineEn}
                    onChange={(e) => commitCms({ heroTitleEn: e.target.value, hubHeadlineEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 font-bold mb-1">
                    {isEn ? 'Hero Subtitle (AR)' : 'النص الوصفي بالعربية'}
                  </label>
                  <textarea
                    rows={2}
                    value={cms.heroSubtitleAr ?? cms.hubSubtitleAr}
                    onChange={(e) => commitCms({ heroSubtitleAr: e.target.value, hubSubtitleAr: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 font-bold mb-1">
                    {isEn ? 'Hero Subtitle (EN)' : 'النص الوصفي بالإنجليزية'}
                  </label>
                  <textarea
                    rows={2}
                    dir="ltr"
                    value={cms.heroSubtitleEn ?? cms.hubSubtitleEn}
                    onChange={(e) => commitCms({ heroSubtitleEn: e.target.value, hubSubtitleEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-500 font-bold mb-1">
                      {isEn ? 'Primary Hero CTA (AR)' : 'نص زر الهيرو الأساسي (عربي)'}
                    </label>
                    <input
                      type="text"
                      value={cms.heroCtaAr || ''}
                      onChange={(e) => commitCms({ heroCtaAr: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 font-bold mb-1">
                      {isEn ? 'Primary Hero CTA (EN)' : 'نص زر الهيرو الأساسي (إنجليزي)'}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={cms.heroCtaEn || ''}
                      onChange={(e) => commitCms({ heroCtaEn: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                    />
                  </div>
                </div>

                <BackdropImageField
                  title={
                    isEn
                      ? 'Hub Hero Translucent Backdrop Image (Behind Text)'
                      : 'صورة الخلفية الفوتوغرافية الشفافة لقسم الهيرو (خلف النصوص)'
                  }
                  imageUrl={cms.heroBgImageUrl}
                  opacity={cms.heroBgOpacity ?? 18}
                  maxOpacity={70}
                  isEn={isEn}
                  onChangeUrl={(url) => commitCms({ heroBgImageUrl: url })}
                  onChangeOpacity={(val) => commitCms({ heroBgOpacity: val })}
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <label className="block text-slate-500 font-bold mb-1">
                      {isEn ? 'Hero Showcase Card' : 'وسائط البطاقة الجانبية بالهيرو'}
                    </label>
                    <select
                      value={cms.heroMediaType || 'none'}
                      onChange={(e) =>
                        commitCms({ heroMediaType: e.target.value as 'none' | 'image' | 'video' })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                    >
                      <option value="none">{isEn ? 'Interactive Units Grid' : 'بطاقة الوحدات الـ 8 التفاعلية'}</option>
                      <option value="image">{isEn ? 'Custom Image' : 'صورة مخصصة'}</option>
                      <option value="video">{isEn ? 'Video Link (YouTube/MP4)' : 'رابط فيديو مدمج'}</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-slate-500 font-bold mb-1">
                      {isEn ? 'Showcase Media URL' : 'رابط صورة أو فيديو البطاقة الجانبية'}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={cms.heroMediaUrl || ''}
                      onChange={(e) => commitCms({ heroMediaUrl: e.target.value })}
                      placeholder="https://..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Narrative Story & Integration Text Card */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {isEn
                  ? 'Story & Cross-Module Narrative Section'
                  : 'قسم شرح فكرة المنظومة والترابط بالكتابة'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 font-bold mb-1">
                    {isEn ? 'Story Heading (AR)' : 'عنوان الفكرة والتكامل (عربي)'}
                  </label>
                  <input
                    type="text"
                    value={cms.storyTitleAr || ''}
                    onChange={(e) => commitCms({ storyTitleAr: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 font-bold mb-1">
                    {isEn ? 'Story Heading (EN)' : 'عنوان الفكرة والتكامل (إنجليزي)'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={cms.storyTitleEn || ''}
                    onChange={(e) => commitCms({ storyTitleEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 font-bold mb-1">
                    {isEn ? 'Story Narrative (AR)' : 'نص شرح التكامل بالعربية'}
                  </label>
                  <textarea
                    rows={3}
                    value={cms.storySubtitleAr || ''}
                    onChange={(e) => commitCms({ storySubtitleAr: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 font-bold mb-1">
                    {isEn ? 'Story Narrative (EN)' : 'نص شرح التكامل بالإنجليزية'}
                  </label>
                  <textarea
                    rows={3}
                    dir="ltr"
                    value={cms.storySubtitleEn || ''}
                    onChange={(e) => commitCms({ storySubtitleEn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cms.showCrossModuleEquation !== false}
                    onChange={(e) => commitCms({ showCrossModuleEquation: e.target.checked })}
                    className="accent-amber-500"
                  />
                  <span>{isEn ? 'Show Cross-Module Equation Section' : 'إظهار معادلة الترابط اللحظي'}</span>
                </label>
              </div>
            </div>

            {/* Hub Sections Visibility + Translucent Backdrops */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {isEn
                    ? 'Hub Sections Visibility & Translucent Backdrops'
                    : 'التحكم في أقسام صفحة TYGOS وخلفياتها الفوتوغرافية'}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isEn
                    ? 'Show/hide each section, edit headings, and pick a subtle translucent photo backdrop with custom opacity.'
                    : 'أظهر أو أخفِ كل قسم، عدّل عنوانه، واختر صورة خلفية هادئة بدرجة شفافية مريحة للعين.'}
                </p>
              </div>

              <div className="space-y-4">
                {managedHubSections.map((sec) => (
                  <div
                    key={sec.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/60 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-extrabold text-amber-600 dark:text-amber-400">
                        #{sec.id}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateHubSection(sec.id, { visible: !sec.visible })}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold inline-flex items-center gap-1 ${
                          sec.visible
                            ? 'border-emerald-400/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-rose-400/50 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {sec.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{sec.visible ? (isEn ? 'Visible' : 'ظاهر') : isEn ? 'Hidden' : 'مخفي'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={sec.labelAr}
                        onChange={(e) => updateHubSection(sec.id, { labelAr: e.target.value })}
                        placeholder="عنوان القسم بالعربية"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={sec.labelEn}
                        onChange={(e) => updateHubSection(sec.id, { labelEn: e.target.value })}
                        placeholder="Section heading (EN)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                      />
                      <input
                        type="text"
                        value={sec.subtitleAr}
                        onChange={(e) => updateHubSection(sec.id, { subtitleAr: e.target.value })}
                        placeholder="وصف القسم بالعربية"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={sec.subtitleEn}
                        onChange={(e) => updateHubSection(sec.id, { subtitleEn: e.target.value })}
                        placeholder="Section subtitle (EN)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>

                    <BackdropImageField
                      title={
                        isEn
                          ? `Section "${sec.id}" Background Image`
                          : 'صورة خلفية هذا القسم (شفافة)'
                      }
                      imageUrl={sec.backgroundImageUrl}
                      opacity={sec.backgroundOpacity ?? 10}
                      maxOpacity={65}
                      isEn={isEn}
                      onChangeUrl={(url) => updateHubSection(sec.id, { backgroundImageUrl: url })}
                      onChangeOpacity={(val) => updateHubSection(sec.id, { backgroundOpacity: val })}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Reorder & Global Visibility of 8 Units */}
          <div className="lg:col-span-5 space-y-4 text-xs">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit sticky top-20">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {isEn ? 'Module Order & Global Visibility' : 'ترتيب وإظهار / إخفاء الباقات الـ 8'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {isEn
                  ? 'All visible units currently appear with the Free Launch Offer badge.'
                  : 'كل الباقات الظاهرة تُعرض حالياً بشارة «مجانية لفترة محدودة» مع رابط مباشر لصفحة التفاصيل الخاصة بها.'}
              </p>
              <div className="space-y-2">
                {orderedUnitIds.map((uId, idx) => {
                  const spec = TYGOS_UNITS_CATALOG.find((u) => u.id === uId);
                  if (!spec) return null;
                  const isDisabled = disabledUnits.includes(uId);
                  return (
                    <div
                      key={uId}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                        isDisabled
                          ? 'border-rose-200 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 opacity-75'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50'
                      }`}
                    >
                      <div>
                        <div className="font-extrabold text-slate-900 dark:text-white">
                          {isEn ? spec.nameEn : spec.nameAr}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">/u/{spec.slug}</div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveUnitOrder(idx, -1)}
                          disabled={idx === 0}
                          className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveUnitOrder(idx, 1)}
                          disabled={idx === orderedUnitIds.length - 1}
                          className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleUnitGlobalVisibility(uId)}
                          className={`p-1.5 rounded-lg border font-bold ${
                            isDisabled
                              ? 'border-rose-400 text-rose-600'
                              : 'border-emerald-400 text-emerald-600'
                          }`}
                          title={isDisabled ? 'Hidden globally' : 'Visible globally'}
                        >
                          {isDisabled ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: INDIVIDUAL UNIT LANDING PAGES (/u/:unitId) */}
      {subTab === 'units' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 h-fit">
            <div className="text-xs font-extrabold text-slate-900 dark:text-white mb-2">
              {isEn ? 'Select Module Landing Page' : 'اختر صفحة الوحدة لتعديل نصوصها وخلفياتها'}
            </div>
            {TYGOS_UNITS_CATALOG.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => setSelectedUnitId(u.id)}
                className={`w-full text-start px-3.5 py-2.5 rounded-xl font-bold flex items-center justify-between ${
                  selectedUnitId === u.id
                    ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <span>{isEn ? u.nameEn : u.nameAr}</span>
                <span className="font-mono text-[10px] opacity-80">/u/{u.slug}</span>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                {isEn
                  ? `Editing /u/${selectedUnitId === 'soufra' ? 'soufra-qr' : selectedUnitId}`
                  : `تخصيص صفحة /u/${selectedUnitId === 'soufra' ? 'soufra-qr' : selectedUnitId}`}
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold text-[11px]">
                  {isEn ? 'Free Limited Offer Active' : 'مجانية لفترة محدودة'}
                </span>
                <button
                  type="button"
                  onClick={() => updateUnitPage({ visible: activeUnitPage.visible === false })}
                  className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] inline-flex items-center gap-1 ${
                    activeUnitPage.visible !== false
                      ? 'border-emerald-400/50 text-emerald-600'
                      : 'border-rose-400/50 text-rose-600'
                  }`}
                >
                  {activeUnitPage.visible !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{activeUnitPage.visible !== false ? (isEn ? 'Visible' : 'مفعّلة') : isEn ? 'Hidden' : 'مخفية'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 font-bold mb-1">
                  {isEn ? 'Kicker / Tag (AR)' : 'الشارة العلوية (عربي)'}
                </label>
                <input
                  type="text"
                  value={activeUnitPage.kickerAr || ''}
                  onChange={(e) => updateUnitPage({ kickerAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                />
              </div>
              <div>
                <label className="block text-slate-500 font-bold mb-1">
                  {isEn ? 'Kicker / Tag (EN)' : 'الشارة العلوية (إنجليزي)'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={activeUnitPage.kickerEn || ''}
                  onChange={(e) => updateUnitPage({ kickerEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                />
              </div>
              <div>
                <label className="block text-slate-500 font-bold mb-1">
                  {isEn ? 'Page Title (AR)' : 'عنوان الوحدة بالعربية'}
                </label>
                <input
                  type="text"
                  value={activeUnitPage.titleAr || ''}
                  onChange={(e) => updateUnitPage({ titleAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                />
              </div>
              <div>
                <label className="block text-slate-500 font-bold mb-1">
                  {isEn ? 'Page Title (EN)' : 'عنوان الوحدة بالإنجليزية'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={activeUnitPage.titleEn || ''}
                  onChange={(e) => updateUnitPage({ titleEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                />
              </div>
              <div>
                <label className="block text-slate-500 font-bold mb-1">
                  {isEn ? 'Subtitle (AR)' : 'الوصف المختصر بالعربية'}
                </label>
                <textarea
                  rows={2}
                  value={activeUnitPage.subtitleAr || ''}
                  onChange={(e) => updateUnitPage({ subtitleAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-slate-500 font-bold mb-1">
                  {isEn ? 'Subtitle (EN)' : 'الوصف المختصر بالإنجليزية'}
                </label>
                <textarea
                  rows={2}
                  dir="ltr"
                  value={activeUnitPage.subtitleEn || ''}
                  onChange={(e) => updateUnitPage({ subtitleEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-slate-500 font-bold mb-1">
                  {isEn ? 'CTA Label (AR)' : 'نص زر التجربة المجانية (عربي)'}
                </label>
                <input
                  type="text"
                  value={activeUnitPage.ctaLabelAr || ''}
                  onChange={(e) => updateUnitPage({ ctaLabelAr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                />
              </div>
              <div>
                <label className="block text-slate-500 font-bold mb-1">
                  {isEn ? 'CTA Label (EN)' : 'نص زر التجربة المجانية (إنجليزي)'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={activeUnitPage.ctaLabelEn || ''}
                  onChange={(e) => updateUnitPage({ ctaLabelEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                />
              </div>
            </div>

            <BackdropImageField
              title={
                isEn
                  ? 'Unit Hero Translucent Background Photo (Behind Copy)'
                  : 'صورة الخلفية الشفافة لهيرو هذه الوحدة (خلف العناوين)'
              }
              imageUrl={activeUnitPage.heroBgImageUrl}
              opacity={activeUnitPage.heroBgOpacity ?? 18}
              maxOpacity={70}
              isEn={isEn}
              onChangeUrl={(url) => updateUnitPage({ heroBgImageUrl: url })}
              onChangeOpacity={(val) => updateUnitPage({ heroBgOpacity: val })}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className="block text-slate-500 font-bold mb-1">
                  {isEn ? 'Showcase Card Media' : 'وسائط بطاقة المعاينة الجانبية'}
                </label>
                <select
                  value={activeUnitPage.heroMediaType || 'none'}
                  onChange={(e) =>
                    updateUnitPage({ heroMediaType: e.target.value as 'none' | 'image' | 'video' })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                >
                  <option value="none">{isEn ? 'Live Preview Mockup' : 'المعاينة التفاعلية الحية'}</option>
                  <option value="image">{isEn ? 'Image URL' : 'صورة مخصصة'}</option>
                  <option value="video">{isEn ? 'Video Link' : 'رابط فيديو'}</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-slate-500 font-bold mb-1">
                  {isEn ? 'Showcase Media URL' : 'رابط الصورة أو الفيديو'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={activeUnitPage.heroMediaUrl || ''}
                  onChange={(e) => updateUnitPage({ heroMediaUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                />
              </div>
            </div>

            {/* Sidebar Sections inside this unit page */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="font-extrabold text-slate-800 dark:text-slate-100">
                {isEn ? 'Unit Sidebar Sections & Explanations' : 'أقسام القائمة الجانبية وشرح مميزات هذه الوحدة'}
              </div>
              <div className="space-y-2">
                {(activeUnitPage.sidebarSections || activeUnitSpec.sidebarSections).map((sec, idx) => (
                  <div
                    key={sec.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 grid grid-cols-1 sm:grid-cols-2 gap-2"
                  >
                    <input
                      type="text"
                      value={sec.labelAr}
                      onChange={(e) => updateUnitSidebarSection(idx, { labelAr: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={sec.labelEn}
                      onChange={(e) => updateUnitSidebarSection(idx, { labelEn: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                    />
                    <input
                      type="text"
                      value={sec.summaryAr}
                      onChange={(e) => updateUnitSidebarSection(idx, { summaryAr: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={sec.summaryEn}
                      onChange={(e) => updateUnitSidebarSection(idx, { summaryEn: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: TIGO INTELLIGENCE KNOWLEDGE FEED */}
      {subTab === 'tigo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <form
            onSubmit={handleAddTigoKnowledge}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit"
          >
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
              <Bot className="w-4 h-4 text-sky-500" />
              <span>{isEn ? 'Teach Tigo New Rule / Answer' : 'تغذية المساعد التنفيذي تيجو بمعلومة جديدة'}</span>
            </div>
            <input
              type="text"
              value={kbQAr}
              onChange={(e) => setKbQAr(e.target.value)}
              placeholder={isEn ? 'Question / Topic (AR)' : 'السؤال أو الموضوع بالعربية...'}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
            />
            <input
              type="text"
              dir="ltr"
              value={kbQEn}
              onChange={(e) => setKbQEn(e.target.value)}
              placeholder="Question / Topic (EN)"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={kbKeywords}
                onChange={(e) => setKbKeywords(e.target.value)}
                placeholder={isEn ? 'Keywords (comma sep)' : 'كلمات مفتاحية (بفاصلة)...'}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <select
                value={kbScope}
                onChange={(e) => setKbScope(e.target.value as TigoKnowledgeEntry['scope'])}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
              >
                <option value="all">{isEn ? 'All Scopes' : 'عام لكل الشاشات'}</option>
                <option value="landing">{isEn ? 'Landing Hub' : 'واجهات الهبوط'}</option>
                <option value="operations">{isEn ? 'Operations' : 'التشغيل'}</option>
                <option value="finance">{isEn ? 'Finance' : 'المالية والتكلفة'}</option>
                <option value="owners">{isEn ? 'Owners BI' : 'الملاك والقائد'}</option>
              </select>
            </div>
            <textarea
              rows={3}
              value={kbAnsAr}
              onChange={(e) => setKbAnsAr(e.target.value)}
              placeholder={isEn ? 'Tigo Response (AR)' : 'إجابة تيجو المعتمدة بالعربية...'}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <textarea
              rows={3}
              dir="ltr"
              value={kbAnsEn}
              onChange={(e) => setKbAnsEn(e.target.value)}
              placeholder="Tigo Response (EN)"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-extrabold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{isEn ? 'Save to Tigo Knowledge' : 'حفظ وتغذية تيجو فوراً'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {knowledgeList.map((entry) => (
              <div
                key={entry.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-slate-900 dark:text-white">
                      {isEn ? entry.questionEn : entry.questionAr}
                    </div>
                    <div className="text-[11px] text-amber-600 font-mono mt-0.5">
                      {entry.keywords.join(', ')} · [{entry.scope}]
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleKnowledgeActive(entry.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                        entry.isActive
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {entry.isActive ? (isEn ? 'Active' : 'مفعل') : isEn ? 'Off' : 'معطل'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteKnowledge(entry.id)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isEn ? entry.answerEn : entry.answerAr}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
