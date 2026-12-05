import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  ExternalLink,
  Globe,
  HardDrive,
  Link2,
  Maximize2,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  buildCloudflareRoutesDirectory,
  CLOUDFLARE_BASE_URL,
  getSqlLineCount,
  normalizeCloudflareBase,
  SUPABASE_SQL_BATCHES,
  type CloudflareRouteItem,
  type SqlBatchSpec,
} from '../../data/supabaseSqlBatches';
import { SUPABASE_MEDIA_BUCKET } from '../../lib/supabaseStorage';

const COMPLETED_BATCHES_KEY = 'tygos_sql_completed_batches_v1';

function loadCompletedBatchIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(COMPLETED_BATCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function SqlAndLinksHubTab() {
  const { lang, restaurants } = useApp();
  const isEn = lang === 'en';

  const [completedIds, setCompletedIds] = useState<string[]>(() => loadCompletedBatchIds());
  const [activeDialogBatch, setActiveDialogBatch] = useState<SqlBatchSpec | null>(null);
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [cfBaseInput, setCfBaseInput] = useState<string>(CLOUDFLARE_BASE_URL);
  const [routeFilter, setRouteFilter] = useState<'all' | CloudflareRouteItem['category']>('all');
  const [allLinksModalOpen, setAllLinksModalOpen] = useState<boolean>(false);

  const persistCompleted = (next: string[]) => {
    setCompletedIds(next);
    try {
      localStorage.setItem(COMPLETED_BATCHES_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const toggleCompleted = (id: string) => {
    if (completedIds.includes(id)) {
      persistCompleted(completedIds.filter((x) => x !== id));
    } else {
      persistCompleted([...completedIds, id]);
    }
  };

  const markCompleted = (id: string) => {
    if (!completedIds.includes(id)) {
      persistCompleted([...completedIds, id]);
    }
  };

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? '' : prev));
      }, 2200);
    } catch {
      // fallback not required with readOnly selectable textareas
    }
  };

  const normalizedCfBase = useMemo(() => normalizeCloudflareBase(cfBaseInput), [cfBaseInput]);
  const allRoutes = useMemo(
    () => buildCloudflareRoutesDirectory(normalizedCfBase, restaurants),
    [normalizedCfBase, restaurants],
  );
  const filteredRoutes = useMemo(
    () => (routeFilter === 'all' ? allRoutes : allRoutes.filter((r) => r.category === routeFilter)),
    [allRoutes, routeFilter],
  );

  const formattedAllLinksText = useMemo(() => {
    const groups: Array<{ key: CloudflareRouteItem['category']; titleAr: string; titleEn: string }> = [
      { key: 'hub', titleAr: '١) المنظومة الأم وواجهة سفرة', titleEn: '1) Core TYGOS Hub & Soufra Showcase' },
      { key: 'units', titleAr: '٢) صفحات الهبوط للباقات الـ ٨ (شاشات القراءة والتجربة)', titleEn: '2) All 8 Unit Landing Pages' },
      { key: 'unit_signups', titleAr: '٣) روابط الحملات والتسجيل المباشر (باقة محددة فقط)', titleEn: '3) Direct Ad & Single-Unit Signup Links' },
      { key: 'menus', titleAr: '٤) روابط منيوهات المنشآت والفروع', titleEn: '4) Active Menus & Branches' },
      { key: 'portals', titleAr: '٥) روابط الإدارة وبوابات الموظفين', titleEn: '5) Owner Auth & Staff Portals' },
    ];
    return groups
      .map((g) => {
        const list = allRoutes.filter((r) => r.category === g.key);
        const header = `=== ${isEn ? g.titleEn : g.titleAr} ===`;
        const lines = list.map((item) => `• ${isEn ? item.labelEn : item.labelAr}\n  ${item.fullUrl}`);
        return `${header}\n${lines.join('\n')}`;
      })
      .join('\n\n');
  }, [allRoutes, isEn]);

  const activeBatchIndex = activeDialogBatch
    ? SUPABASE_SQL_BATCHES.findIndex((b) => b.id === activeDialogBatch.id)
    : -1;

  const progressPct = Math.round((completedIds.length / SUPABASE_SQL_BATCHES.length) * 100);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-900 via-[#0F172A] to-slate-900 text-white p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-bold">
              <Database className="w-3.5 h-3.5" />
              {isEn
                ? 'Supabase Batched SQL (≤400 Lines) + Storage + Cloudflare Routes'
                : 'مربعات SQL المقسمة لـ Supabase (≤ ٤٠٠ سطر) + مخزن الصور + روابط Cloudflare'}
            </div>
            <h2 className="text-lg sm:text-xl font-black">
              {isEn
                ? 'Database Architecture, Storage Offload & Live Production URLs'
                : 'ترابط قاعدة البيانات، رفع الصور على Storage، ودليل الروابط الكاملة'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
              {isEn
                ? `All ${SUPABASE_SQL_BATCHES.length} SQL batches are verified idempotent and capped under 400 lines per batch. Uploaded images stream directly to the '${SUPABASE_MEDIA_BUCKET}' Supabase Storage bucket rather than bloating PostgreSQL rows.`
                : `تم تقسيم منظومة قاعدة البيانات والترابط بالكامل على ${SUPABASE_SQL_BATCHES.length} دفعة متوازنة (كل دفعة أقل من ٤٠٠ سطر وأكبر من ١٠٠ سطر لتنفيذها بلا أخطاء). كما تم تحويل كل رافعات الصور إلى مخزن Supabase Storage (${SUPABASE_MEDIA_BUCKET}) لحماية حجم الداتابيز.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-center min-w-[130px]">
              <div className="text-[11px] text-slate-400">
                {isEn ? 'SQL Execution Progress' : 'تقدم تنفيذ الـ SQL'}
              </div>
              <div className="text-lg font-black text-emerald-400">
                {completedIds.length} / {SUPABASE_SQL_BATCHES.length}
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section A: Supabase Storage Summary */}
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {isEn
                ? `Supabase Storage Active: Bucket "${SUPABASE_MEDIA_BUCKET}" (25 MB Limit)`
                : `تم ربط رفع الصور مباشرةً بـ Supabase Storage (مخزن "${SUPABASE_MEDIA_BUCKET}" — حد ٢٥ ميجا)`}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {isEn
                ? 'Every uploaded photo is adaptively compressed to <= 100 KB WebP while preserving sharp resolution, uploaded to Storage (25 MB max), or linked cleanly via external image URL.'
                : 'كل صورة تُرفع تُضغط ذكياً إلى ≤ ١٠٠ كيلوبايت بجودة عالية الوضوح وتُرفع مباشرةً على Storage (حد ٢٥ ميجا للملف) مع حفظ الرابط المباشر، أو إدخال رابط صورة خارجي مباشرة.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActiveDialogBatch(SUPABASE_SQL_BATCHES[SUPABASE_SQL_BATCHES.length - 1])}
          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shrink-0 transition"
        >
          {isEn ? 'Open Realtime & Alerts Batch #12' : 'فتح دفعة البث اللحظي والتنبيهات (#12)'}
        </button>
      </div>

      {/* Section B: Batched Copyable SQL Cards */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">
              {isEn
                ? `1. Sequential Supabase SQL Batches (Copy in Order 1 → ${SUPABASE_SQL_BATCHES.length})`
                : `١. دفعات أوامر الـ SQL المقسمة لـ Supabase (تُنسخ وتُنفذ بالترتيب من ١ إلى ${SUPABASE_SQL_BATCHES.length})`}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEn
                ? 'Open any batch inside its dedicated dialog box or copy directly with 1 click. Max limit enforced: ≤ 400 lines per batch.'
                : 'اضغط على "فتح في مربع حواري" لمعاينة الكود كاملاً ونسخه بسهولة، مع متابعة الخطوات خطوة بخطوة بدون أخطاء حجم.'}
            </p>
          </div>
          {completedIds.length > 0 && (
            <button
              type="button"
              onClick={() => persistCompleted([])}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {isEn ? 'Reset Progress' : 'إعادة ضبط علامات التنفيذ'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SUPABASE_SQL_BATCHES.map((batch) => {
            const lineCount = getSqlLineCount(batch.sql);
            const isDone = completedIds.includes(batch.id);
            const isCopied = copiedKey === batch.id;
            const previewSnippet = batch.sql.split('\n').slice(0, 5).join('\n');

            return (
              <div
                key={batch.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition ${
                  isDone
                    ? 'border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/15'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg text-xs font-black flex items-center justify-center shrink-0 ${
                          isDone
                            ? 'bg-emerald-500 text-white'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                        }`}
                      >
                        {isDone ? <Check className="w-4 h-4" /> : batch.order}
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {isEn ? batch.titleEn : batch.titleAr}
                        </h4>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {lineCount} {isEn ? 'lines / 400 max' : 'سطر / حد ٤٠٠'}
                          </span>
                          {batch.order === 5 && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-400">
                              {isEn ? '13 ERP Tables' : '١٣ جدول للوحدات'}
                            </span>
                          )}
                          {batch.order === 11 && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                              Storage: {SUPABASE_MEDIA_BUCKET}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleCompleted(batch.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border shrink-0 transition ${
                        isDone
                          ? 'bg-emerald-500 text-white border-emerald-500'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isDone
                        ? isEn
                          ? 'Done ✓'
                          : 'تم التنفيذ ✓'
                        : isEn
                          ? 'Mark Done'
                          : 'تحديد كمنفّذ'}
                    </button>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isEn ? batch.summaryEn : batch.summaryAr}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {batch.highlightsAr.map((h) => (
                      <span
                        key={h}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300"
                      >
                        {h}
                      </span>
                    ))}
                  </div>

                  <pre
                    dir="ltr"
                    className="p-2.5 rounded-xl bg-slate-950 text-slate-300 text-[10px] font-mono overflow-x-auto max-h-24 leading-relaxed border border-slate-800"
                  >
                    {previewSnippet}
                  </pre>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveDialogBatch(batch)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    {isEn ? 'Open Copy Dialog' : 'فتح في مربع حواري للنسخ'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText(batch.sql, batch.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 transition"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        {isEn ? 'Copied!' : 'تم النسخ'}
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        {isEn ? 'Copy SQL' : 'نسخ سريع'}
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section C: Complete Cloudflare Production URLs */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 dark:text-sky-400">
              <Globe className="w-4 h-4" />
              Cloudflare Workers SPA Routing Ready (wrangler.jsonc)
            </div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">
              {isEn
                ? '2. Full Production Links Directory on Cloudflare'
                : '٢. دليل كافة روابط المنظومة والباقات والمنيوهات على Cloudflare'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEn
                ? 'All clean campaign & portal links (/soufra-qr, /u/:unit, /m/:slug, /portal/:code) have zero "?" or "#" parameters so WhatsApp and Facebook show full link previews cleanly.'
                : 'جميع الروابط نظيفة تماماً بدون علامات استفهام (?) أو شباك (#) مثل (/soufra-qr و /u/:unit و /m/:slug و /portal/:code) لتظهر بصورتها المصغرة كاملة في فيسبوك وواتساب.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAllLinksModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black shrink-0 transition"
          >
            <Link2 className="w-4 h-4" />
            {isEn ? 'Copy All Links in Dialog' : 'نسخ جميع الروابط في مربع حواري'}
          </button>
        </div>

        {/* Base Domain Input & Filter Bar */}
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          <div className="flex-1 flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2">
            <Globe className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              dir="ltr"
              value={cfBaseInput}
              onChange={(e) => setCfBaseInput(e.target.value)}
              placeholder={CLOUDFLARE_BASE_URL}
              className="flex-1 bg-transparent text-xs font-mono text-slate-900 dark:text-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setCfBaseInput(CLOUDFLARE_BASE_URL)}
              className="px-2 py-1 rounded bg-slate-200/80 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300 hover:opacity-80"
            >
              saas.tygos.workers.dev
            </button>
            {typeof window !== 'undefined' && (
              <button
                type="button"
                onClick={() => setCfBaseInput(window.location.origin)}
                className="px-2 py-1 rounded bg-slate-200/80 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-300 hover:opacity-80"
              >
                {isEn ? 'Current Host' : 'الرابط الحالي'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', ar: `الكل (${allRoutes.length})`, en: `All (${allRoutes.length})` },
                { id: 'hub', ar: 'المنظومة الأم', en: 'Core Hub' },
                { id: 'units', ar: 'صفحات الهبوط الـ ٨', en: '8 Landings' },
                { id: 'unit_signups', ar: 'تسجيل مباشر للباقات', en: 'Direct Signups' },
                { id: 'menus', ar: 'المنيوهات والفروع', en: 'Menus' },
                { id: 'portals', ar: 'بوابات الدخول', en: 'Portals' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRouteFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  routeFilter === tab.id
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {isEn ? tab.en : tab.ar}
              </button>
            ))}
          </div>
        </div>

        {/* Supabase Auth URL Configuration Quick-Copy */}
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-950/20 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-black text-indigo-900 dark:text-indigo-200">
              {isEn
                ? 'Supabase Authentication → URL Configuration'
                : 'إعدادات روابط الدخول في Supabase (Authentication → URL Configuration)'}
            </div>
            <a
              href={(() => {
                const raw = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '';
                const m = raw.match(/https?:\/\/([a-z0-9-]+)\.supabase\.co/i);
                return m?.[1]
                  ? `https://supabase.com/dashboard/project/${m[1]}/auth/url-configuration`
                  : 'https://supabase.com/dashboard/project/_/auth/url-configuration';
              })()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold transition"
            >
              <span>{isEn ? 'Open in Supabase' : 'فتح صفحة الإعداد في Supabase'}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <div className="flex items-center justify-between gap-2 rounded-lg border border-indigo-200 dark:border-indigo-900/60 bg-white dark:bg-slate-900 px-3 py-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  {isEn ? '1) Site URL (no wildcard)' : '١) Site URL (بدون نجمة)'}
                </div>
                <div dir="ltr" className="text-[11px] font-mono text-slate-900 dark:text-white truncate">
                  {normalizedCfBase}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void copyText(normalizedCfBase, 'sb-site-url')}
                className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold shrink-0"
              >
                {copiedKey === 'sb-site-url' ? '✓' : isEn ? 'Copy' : 'نسخ'}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-indigo-200 dark:border-indigo-900/60 bg-white dark:bg-slate-900 px-3 py-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  {isEn ? '2) Redirect URLs (with wildcard /**)' : '٢) Redirect URLs (بنجمة /**)'}
                </div>
                <div dir="ltr" className="text-[11px] font-mono text-slate-900 dark:text-white truncate">
                  {`${normalizedCfBase}/**`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void copyText(`${normalizedCfBase}/**`, 'sb-redirect-url')}
                className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold shrink-0"
              >
                {copiedKey === 'sb-redirect-url' ? '✓' : isEn ? 'Copy' : 'نسخ'}
              </button>
            </div>
          </div>
        </div>

        {/* Routes List */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          {filteredRoutes.map((route) => {
            const isCopied = copiedKey === route.id;
            return (
              <div
                key={route.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2">
                    {route.badge && (
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                        {route.badge}
                      </span>
                    )}
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {isEn ? route.labelEn : route.labelAr}
                    </span>
                  </div>
                  <div dir="ltr" className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    {route.fullUrl}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void copyText(route.fullUrl, route.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" />
                        {isEn ? 'Copied' : 'نُسخ'}
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        {isEn ? 'Copy' : 'نسخ'}
                      </>
                    )}
                  </button>
                  <a
                    href={route.fullUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title={isEn ? 'Open link in new tab' : 'فتح الرابط'}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal 1: Copyable SQL Batch Dialog */}
      {activeDialogBatch && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
          onClick={() => setActiveDialogBatch(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-xs font-black">
                    {activeDialogBatch.order} / {SUPABASE_SQL_BATCHES.length}
                  </span>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                    {isEn ? activeDialogBatch.titleEn : activeDialogBatch.titleAr}
                  </h3>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold">
                    {getSqlLineCount(activeDialogBatch.sql)} {isEn ? 'lines (≤400)' : 'سطر (≤ ٤٠٠)'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isEn ? activeDialogBatch.summaryEn : activeDialogBatch.summaryAr}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveDialogBatch(null)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-hidden flex flex-col gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>
                  {isEn
                    ? 'Copy the SQL below, paste into Supabase → SQL Editor → New Query → Run, then proceed to the next batch.'
                    : 'انسخ هذا المربع بالكامل، الصقه في Supabase → SQL Editor → Run، ثم انتقل للدفعة التالية.'}
                </span>
              </div>

              <textarea
                readOnly
                dir="ltr"
                value={activeDialogBatch.sql}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full flex-1 min-h-[340px] p-4 rounded-xl bg-slate-950 text-emerald-300 font-mono text-xs leading-relaxed border border-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
              />
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activeBatchIndex <= 0}
                  onClick={() => {
                    if (activeBatchIndex > 0) {
                      setActiveDialogBatch(SUPABASE_SQL_BATCHES[activeBatchIndex - 1]);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold disabled:opacity-40 hover:bg-white dark:hover:bg-slate-800"
                >
                  <ChevronRight className="w-4 h-4" />
                  {isEn ? 'Prev Batch' : 'السابق'}
                </button>
                <button
                  type="button"
                  disabled={activeBatchIndex >= SUPABASE_SQL_BATCHES.length - 1}
                  onClick={() => {
                    if (activeBatchIndex < SUPABASE_SQL_BATCHES.length - 1) {
                      setActiveDialogBatch(SUPABASE_SQL_BATCHES[activeBatchIndex + 1]);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold disabled:opacity-40 hover:bg-white dark:hover:bg-slate-800"
                >
                  {isEn ? 'Next Batch' : 'التالي'}
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyText(activeDialogBatch.sql, `modal-${activeDialogBatch.id}`)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition"
                >
                  {copiedKey === `modal-${activeDialogBatch.id}` ? (
                    <>
                      <Check className="w-4 h-4" />
                      {isEn ? 'SQL Copied!' : 'تم نسخ الدفعة ✓'}
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      {isEn ? 'Copy Batch SQL' : 'نسخ كود الدفعة'}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    markCompleted(activeDialogBatch.id);
                    if (activeBatchIndex < SUPABASE_SQL_BATCHES.length - 1) {
                      setActiveDialogBatch(SUPABASE_SQL_BATCHES[activeBatchIndex + 1]);
                    } else {
                      setActiveDialogBatch(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {activeBatchIndex < SUPABASE_SQL_BATCHES.length - 1
                    ? isEn
                      ? 'Mark Done & Next'
                      : 'تحديد كمنفّذ والانتقال للتالي'
                    : isEn
                      ? 'Finish All Batches ✓'
                      : 'إنهاء وتحديد الكل كمنفّذ ✓'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: All Cloudflare Links Copy Dialog */}
      {allLinksModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
          onClick={() => setAllLinksModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  {isEn
                    ? 'Complete TYGOS URLs List (Including Soufra QR)'
                    : 'كافة روابط منظومة TYGOS (تايجوس) وبوابة سفرة كيو آر على Cloudflare'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {normalizedCfBase}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAllLinksModalOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-hidden flex flex-col">
              <textarea
                readOnly
                value={formattedAllLinksText}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full flex-1 min-h-[340px] p-4 rounded-xl bg-slate-950 text-sky-200 font-mono text-xs leading-relaxed border border-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
              />
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => void copyText(formattedAllLinksText, 'all-cf-links')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black transition"
              >
                {copiedKey === 'all-cf-links' ? (
                  <>
                    <Check className="w-4 h-4" />
                    {isEn ? 'All Links Copied!' : 'تم نسخ كل الروابط ✓'}
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    {isEn ? 'Copy All Links' : 'نسخ جميع الروابط'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
