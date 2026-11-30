import React, { useMemo, useState } from 'react';
import {
  Bot,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { generateSanforReply } from '../../lib/sanforBrain';
import type { SanforKnowledgeItem, SanforKnowledgeScope } from '../../types/soufra';

const SCOPE_LABELS: Record<SanforKnowledgeScope, { ar: string; en: string }> = {
  all: { ar: 'كل الشاشات (الكل)', en: 'All Screens' },
  landing: { ar: 'صفحة الهبوط والزوار', en: 'Landing & Visitors' },
  dashboard: { ar: 'إدارة المطعم والموظفين', en: 'Restaurant & Staff' },
  menu: { ar: 'منيو الضيف العام QR', en: 'Public Guest Menu' },
};

export function SanforKnowledgeFeedTab() {
  const {
    lang,
    isRtl,
    platformConfig,
    updatePlatformConfig,
    isAuthenticated,
    isSuperAdmin,
    activeStaffUser,
    activeRestaurant,
    restaurants,
    categories,
    menuItems,
    orders,
    tables,
    halls,
    staff,
    stations,
    shifts,
    drawerExpenses,
    customers,
    serviceCalls,
    menuOffers,
    restaurantPromos,
  } = useApp();

  const isEn = lang === 'en';
  const items = platformConfig.sanforKnowledge || [];

  const [editingId, setEditingId] = useState<string | null>(null);
  const [scope, setScope] = useState<SanforKnowledgeScope>('all');
  const [questionAr, setQuestionAr] = useState('');
  const [questionEn, setQuestionEn] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [answerAr, setAnswerAr] = useState('');
  const [answerEn, setAnswerEn] = useState('');
  const [quickArText, setQuickArText] = useState('');
  const [quickEnText, setQuickEnText] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const [searchFilter, setSearchFilter] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all_filter' | SanforKnowledgeScope>('all_filter');

  // Live Simulator state
  const [simScope, setSimScope] = useState<'landing' | 'menu' | 'admin'>('landing');
  const [simQuery, setSimQuery] = useState('');
  const [simResult, setSimResult] = useState<{ text: string; chips: string[]; matchedKbId?: string } | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setScope('all');
    setQuestionAr('');
    setQuestionEn('');
    setKeywordsText('');
    setAnswerAr('');
    setAnswerEn('');
    setQuickArText('');
    setQuickEnText('');
  };

  const handleEdit = (item: SanforKnowledgeItem) => {
    setEditingId(item.id);
    setScope(item.scope);
    setQuestionAr(item.questionAr);
    setQuestionEn(item.questionEn);
    setKeywordsText(item.keywords.join('، '));
    setAnswerAr(item.answerAr);
    setAnswerEn(item.answerEn);
    setQuickArText((item.quickRepliesAr || []).join('، '));
    setQuickEnText((item.quickRepliesEn || []).join(', '));
    setSavedNotice('');
  };

  const splitCommaList = (raw: string): string[] =>
    raw
      .split(/[,،\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionAr.trim() && !questionEn.trim()) return;
    if (!answerAr.trim() && !answerEn.trim()) return;

    const parsedKeywords = splitCommaList(keywordsText);
    const parsedQuickAr = splitCommaList(quickArText);
    const parsedQuickEn = splitCommaList(quickEnText);

    const record: SanforKnowledgeItem = {
      id: editingId || `kb_${Date.now()}`,
      questionAr: questionAr.trim() || questionEn.trim(),
      questionEn: questionEn.trim() || questionAr.trim(),
      keywords: parsedKeywords.length > 0 ? parsedKeywords : splitCommaList(`${questionAr} ${questionEn}`),
      answerAr: answerAr.trim() || answerEn.trim(),
      answerEn: answerEn.trim() || answerAr.trim(),
      quickRepliesAr: parsedQuickAr,
      quickRepliesEn: parsedQuickEn,
      scope,
      isActive: true,
      createdAt:
        items.find((x) => x.id === editingId)?.createdAt || new Date().toISOString(),
    };

    const nextList = editingId
      ? items.map((x) => (x.id === editingId ? record : x))
      : [record, ...items];

    updatePlatformConfig({ sanforKnowledge: nextList });
    setSavedNotice(
      editingId
        ? isEn
          ? 'Updated Sanfor knowledge entry & synced globally!'
          : 'تم تحديث المعلومة في ذاكرة سنفور ومزامنتها سحابياً!'
        : isEn
          ? 'Fed new knowledge to Sanfor — active right now!'
          : 'تم تغذية سنفور بالمعلومة الجديدة وتفعيلها فوراً!',
    );
    resetForm();
  };

  const handleToggleActive = (id: string) => {
    const nextList = items.map((x) => (x.id === id ? { ...x, isActive: !x.isActive } : x));
    updatePlatformConfig({ sanforKnowledge: nextList });
  };

  const handleDelete = (id: string) => {
    const nextList = items.filter((x) => x.id !== id);
    updatePlatformConfig({ sanforKnowledge: nextList });
    if (editingId === id) resetForm();
  };

  const filteredItems = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    return items.filter((item) => {
      if (scopeFilter !== 'all_filter' && item.scope !== scopeFilter) return false;
      if (!q) return true;
      return (
        item.questionAr.toLowerCase().includes(q) ||
        item.questionEn.toLowerCase().includes(q) ||
        item.answerAr.toLowerCase().includes(q) ||
        item.answerEn.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [items, searchFilter, scopeFilter]);

  const runLiveTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simQuery.trim()) return;
    const reply = generateSanforReply(simQuery, {
      lang,
      route: simScope,
      dashboardTab: 'analytics',
      isAuthenticated,
      isSuperAdmin: simScope === 'admin' ? false : isSuperAdmin,
      activeStaffUser: simScope === 'admin' ? null : activeStaffUser,
      activeRestaurant,
      restaurantsCount: restaurants.length,
      categories,
      menuItems,
      orders,
      tables,
      halls,
      staff,
      stations,
      shifts,
      drawerExpenses,
      customers,
      serviceCalls,
      menuOffers,
      restaurantPromos,
      sanforKnowledge: items,
    });
    setSimResult({
      text: reply.text,
      chips: reply.quickReplies.map((c) => c.label),
      matchedKbId: reply.matchedKbId,
    });
  };

  return (
    <div className="space-y-6" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Summary Header */}
      <div className="p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-slate-900 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-full border-2 border-[#E8833A] bg-white dark:bg-slate-950 p-0.5 shrink-0">
            <img
              src="/assets/aistudio/sanfor_chat_Boot_db0adac1.png"
              alt={isEn ? 'Sanfor El-Shatoor' : 'سنفور الشطور'}
              className="w-full h-full object-contain rounded-full"
            />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0E1B3D] dark:text-white flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#E8833A] shrink-0" />
              <span>
                {isEn
                  ? 'Sanfor El-Shatoor · Super Admin Knowledge Feed'
                  : 'تغذية وتدريب سنفور الشطور (Knowledge Feed)'}
              </span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {isEn
                ? 'Teach Sanfor custom answers for unusual visitor questions, pricing updates, or branch rules — synced instantly across the platform.'
                : 'أضف أي معلومات جديدة، أسعار، أو ردود على أسئلة غير متوقعة ليصبح سنفور جاهزاً للرد بها فوراً على الزوار والمطاعم.'}
            </p>
          </div>
        </div>

        <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
          {items.filter((x) => x.isActive).length} / {items.length}{' '}
          {isEn ? 'active rules' : 'معلومة مفعّلة'}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Add / Edit Knowledge Entry Form */}
        <form
          onSubmit={handleSaveEntry}
          className="xl:col-span-5 p-5 rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-extrabold text-[#0E1B3D] dark:text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#E8833A]" />
              <span>
                {editingId
                  ? isEn
                    ? 'Edit Knowledge Entry'
                    : 'تعديل معلومة في ذاكرة سنفور'
                  : isEn
                    ? 'Feed New Knowledge to Sanfor'
                    : 'تغذية سنفور بمعلومة جديدة'}
              </span>
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                {isEn ? 'Cancel Edit' : 'إلغاء التعديل'}
              </button>
            )}
          </div>

          {savedNotice && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              {isEn ? 'Target Screen Scope' : 'نطاق ظهور الإجابة'}
            </label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as SanforKnowledgeScope)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
            >
              {(Object.keys(SCOPE_LABELS) as SanforKnowledgeScope[]).map((k) => (
                <option key={k} value={k}>
                  {isEn ? SCOPE_LABELS[k].en : SCOPE_LABELS[k].ar}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                {isEn ? 'Sample Question (AR)' : 'صيغة السؤال (عربي)'}
              </label>
              <input
                type="text"
                required
                value={questionAr}
                onChange={(e) => setQuestionAr(e.target.value)}
                placeholder="مثال: هل النظام يشتغل من غير نت؟"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                {isEn ? 'Sample Question (EN)' : 'صيغة السؤال (إنجليزي)'}
              </label>
              <input
                type="text"
                value={questionEn}
                onChange={(e) => setQuestionEn(e.target.value)}
                placeholder="e.g. Does it work offline?"
                dir="ltr"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
              {isEn
                ? 'Trigger Keywords (comma-separated, typo-tolerant)'
                : 'الكلمات المفتاحية (افصل بفاصلة — سنفور بيفهم الأخطاء الإملائية تلقائياً)'}
            </label>
            <input
              type="text"
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              placeholder="نت، انترنت، اوفلاين، فصل، offline, internet"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
              {isEn ? 'Sanfor Answer (Egyptian Colloquial AR)' : 'رد سنفور بالمصري الخفيف (عربي)'}
            </label>
            <textarea
              required
              rows={3}
              value={answerAr}
              onChange={(e) => setAnswerAr(e.target.value)}
              placeholder="مثال: لو النت قطع ثواني مفيش قلق..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs leading-relaxed"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
              {isEn ? 'Sanfor Answer (English)' : 'رد سنفور بالإنجليزي'}
            </label>
            <textarea
              rows={2}
              value={answerEn}
              onChange={(e) => setAnswerEn(e.target.value)}
              placeholder="Friendly English answer..."
              dir="ltr"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                {isEn ? 'Quick Follow-up Chips (AR)' : 'أزرار متابعة مقترحة (عربي)'}
              </label>
              <input
                type="text"
                value={quickArText}
                onChange={(e) => setQuickArText(e.target.value)}
                placeholder="الأسعار، شاشة الكاشير"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                {isEn ? 'Quick Follow-up Chips (EN)' : 'أزرار متابعة مقترحة (إنجليزي)'}
              </label>
              <input
                type="text"
                value={quickEnText}
                onChange={(e) => setQuickEnText(e.target.value)}
                placeholder="Pricing, Cashier POS"
                dir="ltr"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold hover:opacity-90 flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {editingId
                ? isEn
                  ? 'Save Changes to Sanfor Brain'
                  : 'حفظ التعديلات في ذاكرة سنفور'
                : isEn
                  ? 'Add & Activate in Sanfor'
                  : 'تغذية وتفعيل في سنفور فوراً'}
            </span>
          </button>
        </form>

        {/* Right: Knowledge List + Live Tester */}
        <div className="xl:col-span-7 space-y-5">
          {/* Live Tester Simulator */}
          <form
            onSubmit={runLiveTest}
            className="p-4 rounded-2xl border border-[#E8833A]/50 bg-[#FBF7EF] dark:bg-slate-900 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-[#0E1B3D] dark:text-white flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-[#E8833A]" />
                <span>
                  {isEn
                    ? 'Test Sanfor Live Response (with typo tolerance)'
                    : 'اختبر إجابة سنفور الآن (جرب تكتب بأخطاء إملائية)'}
                </span>
              </h3>
              <div className="flex items-center gap-1">
                {(['landing', 'menu', 'admin'] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setSimScope(sc)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                      simScope === sc
                        ? 'bg-[#14285A] text-white dark:bg-[#E8833A] dark:text-slate-950'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sc === 'landing'
                      ? isEn
                        ? 'Landing'
                        : 'الهبوط'
                      : sc === 'menu'
                        ? isEn
                          ? 'Menu'
                          : 'المنيو'
                        : isEn
                          ? 'Owner'
                          : 'المالك'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={simQuery}
                onChange={(e) => setSimQuery(e.target.value)}
                placeholder={
                  isEn
                    ? 'Type a test question to preview Sanfor...'
                    : 'اكتب سؤال تجريبي لسنفور وشوف هيرد بإيه...'
                }
                className="flex-1 px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#E8833A] text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isEn ? 'Test' : 'اختبار'}</span>
              </button>
            </div>

            {simResult && (
              <div className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-[#E6D9C3] dark:border-slate-800 space-y-2 text-xs">
                <div className="whitespace-pre-line text-[#0E1B3D] dark:text-slate-100 leading-relaxed">
                  {simResult.text}
                </div>
                {simResult.chips.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {simResult.chips.map((c, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-lg bg-[#14285A]/10 dark:bg-[#E8833A]/15 text-[#14285A] dark:text-[#FDBA74] text-[11px] font-bold"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </form>

          {/* Filter & Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder={isEn ? 'Search fed knowledge...' : 'ابحث في معلومات سنفور...'}
                className="w-full ps-8 pe-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
              />
            </div>

            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              {(['all_filter', 'all', 'landing', 'dashboard', 'menu'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setScopeFilter(f)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    scopeFilter === f
                      ? 'bg-white dark:bg-slate-950 text-[#14285A] dark:text-[#E8833A] shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f === 'all_filter'
                    ? isEn
                      ? 'All'
                      : 'الكل'
                    : f === 'all'
                      ? isEn
                        ? 'Global'
                        : 'عام'
                      : f === 'landing'
                        ? isEn
                          ? 'Landing'
                          : 'الهبوط'
                        : f === 'dashboard'
                          ? isEn
                            ? 'Dashboard'
                            : 'الإدارة'
                          : isEn
                            ? 'Menu'
                            : 'المنيو'}
                </button>
              ))}
            </div>
          </div>

          {/* Stored Entries */}
          <div className="space-y-3">
            {filteredItems.length === 0 ? (
              <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center text-xs text-slate-500">
                {isEn
                  ? 'No knowledge entries match this filter yet.'
                  : 'لا توجد معلومات مطابقة لهذا البحث حالياً.'}
              </div>
            ) : (
              filteredItems.map((item) => (
                <div
                  key={item.id}
                  className={`p-4 rounded-2xl border bg-white dark:bg-slate-900 space-y-2.5 transition-opacity ${
                    item.isActive
                      ? 'border-slate-200 dark:border-slate-800'
                      : 'border-slate-200/60 dark:border-slate-800/60 opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <span className="font-semibold text-[#E8833A]">
                          {isEn ? SCOPE_LABELS[item.scope].en : SCOPE_LABELS[item.scope].ar}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {item.isActive
                            ? isEn
                              ? 'Active'
                              : 'مفعّل'
                            : isEn
                              ? 'Paused'
                              : 'معطّل'}
                        </span>
                      </div>
                      <h4 className="text-xs sm:text-sm font-extrabold text-[#0E1B3D] dark:text-white">
                        {isEn ? item.questionEn : item.questionAr}
                      </h4>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(item.id)}
                        title={item.isActive ? (isEn ? 'Pause' : 'إيقاف') : isEn ? 'Activate' : 'تفعيل'}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        {item.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        title={isEn ? 'Edit' : 'تعديل'}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        title={isEn ? 'Delete' : 'حذف'}
                        className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {isEn ? item.answerEn : item.answerAr}
                  </p>

                  {item.keywords.length > 0 && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <span className="font-semibold">
                        {isEn ? 'Keywords: ' : 'الكلمات الدلالية: '}
                      </span>
                      {item.keywords.join(' · ')}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
