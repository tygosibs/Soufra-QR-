import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Building2,
  Cake,
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  GripVertical,
  Image as ImageIcon,
  LayoutTemplate,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { MENU_THEMES } from '../../data/themes';
import { compressImageFileToDataUrl } from '../../lib/imageCompression';
import { SUPER_ADMIN_EMAIL, SUPABASE_QUICK_GRANT_SQL } from '../../lib/supabaseClient';
import { buildWhatsAppShareUrl } from '../../lib/thermalPrinter';
import { BuiltinThemeId, FacilityType } from '../../types/soufra';

function daysUntilNextOwnerBday(birthDate?: string): number | null {
  if (!birthDate) return null;
  const parts = birthDate.split('-').map((x) => parseInt(x, 10));
  if (parts.length < 3 || Number.isNaN(parts[1]) || Number.isNaN(parts[2])) return null;
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), parts[1] - 1, parts[2]);
  if (next.getTime() < todayMidnight.getTime()) {
    next = new Date(now.getFullYear() + 1, parts[1] - 1, parts[2]);
  }
  return Math.round((next.getTime() - todayMidnight.getTime()) / 86400000);
}

interface SuperAdminConsoleProps {
  onOpenAuth: () => void;
  onEnterRestaurant?: (restaurantId: string) => void;
}

type SuperAdminTab =
  | 'cms_branding'
  | 'cms_navigation'
  | 'restaurants'
  | 'governance'
  | 'database_sql';

function moveArrayItem<T>(arr: T[], from: number, to: number): T[] {
  if (from < 0 || to < 0 || from >= arr.length || to >= arr.length || from === to) return arr;
  const copy = [...arr];
  const [moved] = copy.splice(from, 1);
  copy.splice(to, 0, moved);
  return copy;
}

export function SuperAdminConsole({ onOpenAuth, onEnterRestaurant }: SuperAdminConsoleProps) {
  const {
    lang,
    authEmail,
    isSuperAdmin,
    supabaseReady,
    platformConfig,
    updatePlatformConfig,
    demoZeroed,
    toggleZeroDemoData,
    restaurants,
    activeRestaurantId,
    setActiveRestaurantId,
    updateRestaurant,
    createRestaurant,
    orders,
    unlockClosedOrderAsSuperAdmin,
    platformPromos,
    togglePlatformPromo,
    signOutSupabase,
  } = useApp();
  const isEn = lang === 'en';

  const [activeTab, setActiveTab] = useState<SuperAdminTab>('restaurants');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [sqlText, setSqlText] = useState<string>(SUPABASE_QUICK_GRANT_SQL);
  const [copiedSql, setCopiedSql] = useState(false);
  const [platformLogoNotice, setPlatformLogoNotice] = useState('');

  // Drag & Drop indexes
  const [dragNavIdx, setDragNavIdx] = useState<number | null>(null);
  const [dragDashIdx, setDragDashIdx] = useState<number | null>(null);
  const [dragSectionIdx, setDragSectionIdx] = useState<number | null>(null);
  const [dragThemeIdx, setDragThemeIdx] = useState<number | null>(null);

  const [newNameAr, setNewNameAr] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newOwnerEmail, setNewOwnerEmail] = useState('');
  const [newWhatsapp, setNewWhatsapp] = useState('201000000000');
  const [newFacilityType, setNewFacilityType] = useState<FacilityType>('restaurant');
  const [newTheme, setNewTheme] = useState<BuiltinThemeId>('theme-5');
  const [dishNameAr, setDishNameAr] = useState('');
  const [dishNameEn, setDishNameEn] = useState('');
  const [dishPrice, setDishPrice] = useState('250');

  useEffect(() => {
    fetch('/api/schema')
      .then((r) => r.json())
      .then((data) => {
        if (data?.sql) setSqlText(data.sql);
      })
      .catch(() => {});
  }, []);

  const handleCopySql = async () => {
    const content = sqlText || SUPABASE_QUICK_GRANT_SQL;
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      const el = document.createElement('textarea');
      el.value = content;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const handleDownloadSql = () => {
    const content = sqlText || SUPABASE_QUICK_GRANT_SQL;
    const blob = new Blob([content], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'soufra_qr_supabase_schema.sql';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateTenant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNameAr.trim() || !newSlug.trim()) return;
    const created = createRestaurant({
      nameAr: newNameAr.trim(),
      nameEn: newNameEn.trim() || newNameAr.trim(),
      slug: newSlug.trim(),
      ownerEmail: newOwnerEmail.trim() || 'owner@restaurant.com',
      whatsappNumber: newWhatsapp.trim(),
      facilityType: newFacilityType,
      activeTheme: newTheme,
      initialDishNameAr: dishNameAr.trim(),
      initialDishNameEn: dishNameEn.trim(),
      initialDishPrice: Number(dishPrice) || 250,
    });
    setActiveRestaurantId(created.id);
    setNewNameAr('');
    setNewNameEn('');
    setNewSlug('');
    setNewOwnerEmail('');
    setDishNameAr('');
    setDishNameEn('');
  };

  const closedOrders = orders.filter((o) => o.status === 'completed');

  const navItems: Array<{
    id: SuperAdminTab;
    ar: string;
    en: string;
    Icon: typeof Building2;
    badge?: number;
  }> = [
    {
      id: 'restaurants',
      ar: 'المطاعم والمشتركين',
      en: 'Restaurants & Tenants',
      Icon: Building2,
      badge: restaurants.length,
    },
    {
      id: 'cms_branding',
      ar: 'الشعار ونصوص الواجهة',
      en: 'Branding & Hero CMS',
      Icon: Sparkles,
    },
    {
      id: 'cms_navigation',
      ar: 'ترتيب الشاشات والثيمات',
      en: 'Screens, Nav & Themes',
      Icon: LayoutTemplate,
    },
    {
      id: 'governance',
      ar: 'الرقابة والأكواد الترويجية',
      en: 'Audit & Platform Promos',
      Icon: Lock,
    },
    {
      id: 'database_sql',
      ar: 'تحديث قاعدة البيانات SQL',
      en: 'Supabase SQL Migration',
      Icon: Database,
    },
  ];

  const handleSelectTab = (tab: SuperAdminTab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  const renderSidebar = (isMobileDrawer: boolean) => (
    <div className="flex flex-col h-full justify-between gap-4">
      <div className="space-y-3">
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-500 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                  {isEn ? 'Super Admin Console' : 'إدارة السوبر أدمن'}
                </div>
                <div className="text-[10px] font-mono text-amber-600 dark:text-amber-400 truncate" dir="ltr">
                  {SUPER_ADMIN_EMAIL}
                </div>
              </div>
            </div>
            {isMobileDrawer && (
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="text-[11px] font-mono text-slate-500 pt-1 border-t border-slate-100 dark:border-slate-800 truncate">
            {supabaseReady
              ? isEn
                ? 'Live Cloud Connected'
                : 'متصل سحابياً بقاعدة البيانات'
              : isEn
                ? `Mode: ${authEmail || 'Preview'}`
                : `الحساب: ${authEmail || 'معاينة'}`}
          </div>
        </div>

        <nav className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
          {navItems.map(({ id, ar, en, Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectTab(id)}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-medium rounded-lg transition-colors text-start ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-bold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{isEn ? en : ar}</span>
                </span>
                {typeof badge === 'number' && (
                  <span className="font-mono text-[11px] font-bold tabular-nums opacity-80">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
        {isSuperAdmin ? (
          <button
            type="button"
            onClick={() => void signOutSupabase()}
            className="w-full py-2.5 px-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Sign Out' : 'تسجيل الخروج'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="w-full py-2.5 px-3 rounded-lg bg-amber-500 text-slate-950 hover:opacity-90 text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Sign In' : 'تسجيل الدخول'}</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 sm:py-6 flex flex-col lg:flex-row gap-6">
      {/* Mobile Slide-Over Drawer */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-[290px] max-w-[85vw] h-full overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 border-e border-slate-200 dark:border-slate-800 shadow-2xl">
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      {/* Desktop Collapsible Sidebar */}
      {sidebarOpen && (
        <aside className="hidden lg:block w-[276px] shrink-0">
          <div className="sticky top-20">{renderSidebar(false)}</div>
        </aside>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 space-y-5">
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              title={isEn ? 'Toggle Sidebar' : 'إظهار / إخفاء القائمة'}
            >
              <span className="lg:hidden">
                <Menu className="w-4 h-4" />
              </span>
              <span className="hidden lg:inline">
                {sidebarOpen ? (
                  <PanelLeftClose className="w-4 h-4" />
                ) : (
                  <PanelLeftOpen className="w-4 h-4" />
                )}
              </span>
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                {isEn
                  ? navItems.find((i) => i.id === activeTab)?.en
                  : navItems.find((i) => i.id === activeTab)?.ar}
              </h1>
              <p className="text-[11px] text-slate-500 truncate">
                {isEn
                  ? 'Full multi-tenant platform administration'
                  : 'التحكم الكامل بالمنظومة والمشتركين وصلاحيات قاعدة البيانات'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('database_sql')}
            className="px-3.5 py-2 text-xs font-bold rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{isEn ? 'SQL Migration' : 'كود SQL لـ Supabase'}</span>
          </button>
        </div>

        {!isSuperAdmin && (
          <div className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-600 dark:text-rose-300 flex flex-wrap items-center justify-between gap-2">
            <span>
              {isEn
                ? `Restricted to Super Admin (${SUPER_ADMIN_EMAIL}). Please sign in with Google or Email.`
                : `هذه اللوحة مخصصة للسوبر أدمن (${SUPER_ADMIN_EMAIL}) فقط. يرجى تسجيل الدخول بحساب السوبر أدمن.`}
            </span>
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
            >
              {isEn ? 'Sign In' : 'تسجيل الدخول'}
            </button>
          </div>
        )}

        {/* TAB: BRANDING & HERO */}
        {activeTab === 'cms_branding' && (
          <div className="space-y-6">
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={platformConfig.platformLogoUrl || '/assets/aistudio/soufra_QR_logo_3920b39d.png'}
                    alt="Soufra QR System Logo"
                    className="w-14 h-14 rounded-2xl object-cover border border-amber-500/40 shrink-0"
                  />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-amber-500" />
                      <span>{isEn ? 'Platform System Logo' : 'لوجو المنظومة ككل (شعار سفرة QR)'}</span>
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isEn
                        ? 'Automatically compressed and synced across the top navbar and landing hero.'
                        : 'يتم ضغط الصورة تلقائياً ومزامنتها في الهيدر العلوي وصفحة الهبوط لجميع الزوار.'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-amber-500 text-slate-950 hover:opacity-90 cursor-pointer inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Upload Compressed Logo' : 'رفع شعار مضغوط'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const compressed = await compressImageFileToDataUrl(file, {
                            maxDimension: 512,
                            quality: 0.84,
                          });
                          updatePlatformConfig({ platformLogoUrl: compressed.dataUrl });
                          setPlatformLogoNotice(
                            isEn
                              ? `Updated platform logo (${compressed.width}×${compressed.height}, ~${compressed.approxKb} KB)`
                              : `تم تحديث لوجو المنظومة وضغطه (${compressed.width}×${compressed.height}، ~${compressed.approxKb} ك.ب)`,
                          );
                        } catch {
                          setPlatformLogoNotice(
                            isEn ? 'Could not process image file.' : 'تعذر قراءة ملف الصورة.',
                          );
                        }
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      updatePlatformConfig({
                        platformLogoUrl: '/assets/aistudio/soufra_QR_logo_3920b39d.png',
                      });
                      setPlatformLogoNotice('');
                    }}
                    className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {isEn ? 'Default Logo' : 'استعادة الشعار الافتراضي'}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Platform Logo URL' : 'أو أدخل رابط لوجو المنظومة مباشرة'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={platformConfig.platformLogoUrl || ''}
                    onChange={(e) => updatePlatformConfig({ platformLogoUrl: e.target.value })}
                    placeholder="/assets/aistudio/soufra_QR_logo_3920b39d.png"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-slate-900 dark:text-white"
                  />
                </div>
                {platformLogoNotice && (
                  <div className="flex items-end text-xs font-semibold text-emerald-600 dark:text-emerald-400 pb-2">
                    {platformLogoNotice}
                  </div>
                )}
              </div>
            </div>

            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {isEn
                  ? 'Landing Page Headlines & Primary CTA'
                  : 'نصوص صفحة الهبوط وزر البداية الرئيسي'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Hero Title (AR)' : 'العنوان الرئيسي (عربي)'}
                  </label>
                  <input
                    type="text"
                    value={platformConfig.heroTitleAr}
                    onChange={(e) => updatePlatformConfig({ heroTitleAr: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Hero Title (EN)' : 'العنوان الرئيسي (إنجليزي)'}
                  </label>
                  <input
                    type="text"
                    value={platformConfig.heroTitleEn}
                    onChange={(e) => updatePlatformConfig({ heroTitleEn: e.target.value })}
                    dir="ltr"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Primary CTA Label (AR)' : 'نص زر تسجيل المطعم (عربي)'}
                  </label>
                  <input
                    type="text"
                    value={platformConfig.ctaPrimaryAr}
                    onChange={(e) => updatePlatformConfig({ ctaPrimaryAr: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Primary CTA Label (EN)' : 'نص زر تسجيل المطعم (إنجليزي)'}
                  </label>
                  <input
                    type="text"
                    value={platformConfig.ctaPrimaryEn}
                    onChange={(e) => updatePlatformConfig({ ctaPrimaryEn: e.target.value })}
                    dir="ltr"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB: NAVIGATION, DASHBOARD TABS & THEMES DRAG/DROP */}
        {activeTab === 'cms_navigation' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Drag & Drop Top Navigation Buttons */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {isEn ? 'Top Bar Buttons Order' : 'ترتيب أزرار الشريط العلوي'}
                </h3>
                <span className="text-[11px] text-slate-500">
                  {isEn ? 'Drag to reorder' : 'اسحب لتغيير الترتيب'}
                </span>
              </div>
              <div className="space-y-2">
                {platformConfig.navItems.map((nav, idx) => (
                  <div
                    key={nav.id}
                    draggable
                    onDragStart={() => setDragNavIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragNavIdx !== null) {
                        updatePlatformConfig({
                          navItems: moveArrayItem(platformConfig.navItems, dragNavIdx, idx),
                        });
                        setDragNavIdx(null);
                      }
                    }}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center gap-2 text-xs cursor-grab"
                  >
                    <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={isEn ? nav.labelEn : nav.labelAr}
                      onChange={(e) => {
                        const next = platformConfig.navItems.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                ...(isEn ? { labelEn: e.target.value } : { labelAr: e.target.value }),
                              }
                            : item,
                        );
                        updatePlatformConfig({ navItems: next });
                      }}
                      className="flex-1 bg-transparent border-b border-transparent focus:border-amber-500 outline-none font-semibold text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updatePlatformConfig({
                          navItems: moveArrayItem(platformConfig.navItems, idx, idx - 1),
                        })
                      }
                      className="p-1 text-slate-500 hover:text-amber-500"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updatePlatformConfig({
                          navItems: moveArrayItem(platformConfig.navItems, idx, idx + 1),
                        })
                      }
                      className="p-1 text-slate-500 hover:text-amber-500"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = platformConfig.navItems.map((item, i) =>
                          i === idx ? { ...item, visible: !item.visible } : item,
                        );
                        updatePlatformConfig({ navItems: next });
                      }}
                      className={`p-1.5 rounded ${
                        nav.visible ? 'text-emerald-500' : 'text-slate-400'
                      }`}
                    >
                      {nav.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 2. Drag & Drop Landing Page Sections */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {isEn ? 'Landing Page Sections Order' : 'ترتيب وإظهار أقسام صفحة الهبوط'}
                </h3>
              </div>
              <div className="space-y-2">
                {platformConfig.landingSections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    draggable
                    onDragStart={() => setDragSectionIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragSectionIdx !== null) {
                        updatePlatformConfig({
                          landingSections: moveArrayItem(
                            platformConfig.landingSections,
                            dragSectionIdx,
                            idx,
                          ),
                        });
                        setDragSectionIdx(null);
                      }
                    }}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center gap-2 text-xs cursor-grab"
                  >
                    <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="flex-1 font-semibold text-slate-900 dark:text-white">
                      {isEn ? sec.labelEn : sec.labelAr}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updatePlatformConfig({
                          landingSections: moveArrayItem(
                            platformConfig.landingSections,
                            idx,
                            idx - 1,
                          ),
                        })
                      }
                      className="p-1 text-slate-500 hover:text-amber-500"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updatePlatformConfig({
                          landingSections: moveArrayItem(
                            platformConfig.landingSections,
                            idx,
                            idx + 1,
                          ),
                        })
                      }
                      className="p-1 text-slate-500 hover:text-amber-500"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = platformConfig.landingSections.map((item, i) =>
                          i === idx ? { ...item, visible: !item.visible } : item,
                        );
                        updatePlatformConfig({ landingSections: next });
                      }}
                      className={`p-1.5 rounded ${
                        sec.visible ? 'text-emerald-500' : 'text-slate-400'
                      }`}
                    >
                      {sec.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. Drag & Drop Restaurant Dashboard Screens */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {isEn ? 'Restaurant Dashboard Screens Order' : 'ترتيب وإظهار شاشات لوحة المطعم'}
                </h3>
              </div>
              <div className="space-y-2 max-h-[380px] overflow-y-auto">
                {platformConfig.dashboardTabs.map((tabItem, idx) => (
                  <div
                    key={tabItem.id}
                    draggable
                    onDragStart={() => setDragDashIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragDashIdx !== null) {
                        updatePlatformConfig({
                          dashboardTabs: moveArrayItem(
                            platformConfig.dashboardTabs,
                            dragDashIdx,
                            idx,
                          ),
                        });
                        setDragDashIdx(null);
                      }
                    }}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center gap-2 text-xs cursor-grab"
                  >
                    <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={isEn ? tabItem.labelEn : tabItem.labelAr}
                      onChange={(e) => {
                        const next = platformConfig.dashboardTabs.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                ...(isEn ? { labelEn: e.target.value } : { labelAr: e.target.value }),
                              }
                            : item,
                        );
                        updatePlatformConfig({ dashboardTabs: next });
                      }}
                      className="flex-1 bg-transparent border-b border-transparent focus:border-amber-500 outline-none font-semibold text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updatePlatformConfig({
                          dashboardTabs: moveArrayItem(platformConfig.dashboardTabs, idx, idx - 1),
                        })
                      }
                      className="p-1 text-slate-500 hover:text-amber-500"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updatePlatformConfig({
                          dashboardTabs: moveArrayItem(platformConfig.dashboardTabs, idx, idx + 1),
                        })
                      }
                      className="p-1 text-slate-500 hover:text-amber-500"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = platformConfig.dashboardTabs.map((item, i) =>
                          i === idx ? { ...item, visible: !item.visible } : item,
                        );
                        updatePlatformConfig({ dashboardTabs: next });
                      }}
                      className={`p-1.5 rounded ${
                        tabItem.visible ? 'text-emerald-500' : 'text-slate-400'
                      }`}
                    >
                      {tabItem.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 4. Drag & Drop 10 Menu Themes Order */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Palette className="w-4 h-4 text-amber-500" />
                  <span>
                    {isEn ? 'Global 10 Themes Order & Visibility' : 'ترتيب وتفعيل الثيمات الـ 10'}
                  </span>
                </h3>
              </div>
              <div className="space-y-2 max-h-[380px] overflow-y-auto">
                {platformConfig.themeOrder.map((tId, idx) => {
                  const meta = MENU_THEMES.find((m) => m.id === tId);
                  if (!meta) return null;
                  const disabled = platformConfig.disabledThemes.includes(tId);
                  return (
                    <div
                      key={tId}
                      draggable
                      onDragStart={() => setDragThemeIdx(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragThemeIdx !== null) {
                          updatePlatformConfig({
                            themeOrder: moveArrayItem(platformConfig.themeOrder, dragThemeIdx, idx),
                          });
                          setDragThemeIdx(null);
                        }
                      }}
                      className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center gap-2 text-xs cursor-grab"
                    >
                      <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: meta.recommendedColor }}
                      />
                      <span className="flex-1 font-semibold text-slate-900 dark:text-white truncate">
                        #{meta.number} · {isEn ? meta.nameEn : meta.nameAr}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updatePlatformConfig({
                            themeOrder: moveArrayItem(platformConfig.themeOrder, idx, idx - 1),
                          })
                        }
                        className="p-1 text-slate-500 hover:text-amber-500"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updatePlatformConfig({
                            themeOrder: moveArrayItem(platformConfig.themeOrder, idx, idx + 1),
                          })
                        }
                        className="p-1 text-slate-500 hover:text-amber-500"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const nextDisabled = disabled
                            ? platformConfig.disabledThemes.filter((x) => x !== tId)
                            : [...platformConfig.disabledThemes, tId];
                          updatePlatformConfig({ disabledThemes: nextDisabled });
                        }}
                        className={`p-1.5 rounded ${
                          !disabled ? 'text-emerald-500' : 'text-slate-400'
                        }`}
                      >
                        {!disabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB: RESTAURANTS & TENANTS */}
        {activeTab === 'restaurants' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateTenant}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <Plus className="w-4 h-4 text-amber-500" />
                  <span>
                    {isEn ? 'Build New Restaurant & Initial Menu' : 'إنشاء مطعم جديد ومنيو مبدئي'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <input
                  type="text"
                  value={newNameAr}
                  onChange={(e) => setNewNameAr(e.target.value)}
                  placeholder={isEn ? 'Name (AR)' : 'اسم المطعم بالعربي'}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={newNameEn}
                  onChange={(e) => setNewNameEn(e.target.value)}
                  placeholder={isEn ? 'Name (EN)' : 'الاسم بالإنجليزي'}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value)}
                  placeholder="horus-menu"
                  dir="ltr"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
                />
                <input
                  type="email"
                  value={newOwnerEmail}
                  onChange={(e) => setNewOwnerEmail(e.target.value)}
                  placeholder="owner@email.com"
                  dir="ltr"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={newWhatsapp}
                  onChange={(e) => setNewWhatsapp(e.target.value)}
                  placeholder="2010..."
                  dir="ltr"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
                />
                <select
                  value={newFacilityType}
                  onChange={(e) => setNewFacilityType(e.target.value as FacilityType)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  <option value="restaurant">{isEn ? 'RE · Restaurant' : 'RE · مطعم'}</option>
                  <option value="cafe">{isEn ? 'CO · Cafe' : 'CO · كافيه'}</option>
                  <option value="restaurant_cafe">
                    {isEn ? 'RC · Restaurant & Cafe' : 'RC · مطعم وكافيه'}
                  </option>
                </select>
                <select
                  value={newTheme}
                  onChange={(e) => setNewTheme(e.target.value as BuiltinThemeId)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  {MENU_THEMES.map((t) => (
                    <option key={t.id} value={t.id}>
                      #{t.number} · {isEn ? t.nameEn : t.nameAr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <input
                  type="text"
                  value={dishNameAr}
                  onChange={(e) => setDishNameAr(e.target.value)}
                  placeholder={
                    isEn ? 'First Dish Name (AR - optional)' : 'أول طبق بالمنيو (عربي - اختياري)'
                  }
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={dishNameEn}
                  onChange={(e) => setDishNameEn(e.target.value)}
                  placeholder={isEn ? 'First Dish Name (EN)' : 'أول طبق بالمنيو (إنجليزي)'}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  value={dishPrice}
                  onChange={(e) => setDishPrice(e.target.value)}
                  placeholder="Price"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white tabular-nums"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90"
                >
                  {isEn ? 'Create Restaurant & Menu' : 'إنشاء المطعم والمنيو فوراً'}
                </button>
              </div>
            </form>

            {/* Owner Birthdays */}
            <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Cake className="w-5 h-5 text-amber-500 shrink-0" />
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                      {isEn
                        ? 'Restaurant Owners Upcoming Birthdays'
                        : 'تنبيهات أعياد ميلاد ملاك المطاعم المشتركين'}
                    </h3>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <label className="text-slate-600 dark:text-slate-300 font-semibold">
                    {isEn ? 'Notify before (days):' : 'التنبيه قبل (أيام):'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={platformConfig.ownerBirthdayNotifyDaysBefore ?? 2}
                    onChange={(e) =>
                      updatePlatformConfig({
                        ownerBirthdayNotifyDaysBefore: Math.max(
                          0,
                          Math.min(30, Number(e.target.value) || 0),
                        ),
                      })
                    }
                    className="w-16 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-mono font-bold"
                  />
                </div>
              </div>

              {(() => {
                const leadDays = platformConfig.ownerBirthdayNotifyDaysBefore ?? 2;
                const matches = restaurants
                  .map((r) => ({ r, days: daysUntilNextOwnerBday(r.ownerBirthDate) }))
                  .filter(
                    (x): x is { r: typeof x.r; days: number } =>
                      x.days !== null && x.days <= leadDays,
                  )
                  .sort((a, b) => a.days - b.days);
                if (matches.length === 0) {
                  return (
                    <div className="text-xs text-slate-500">
                      {isEn
                        ? `No owner birthdays within the next ${leadDays} days.`
                        : `لا توجد أعياد ميلاد لملاك المطاعم خلال الـ ${leadDays} أيام القادمة.`}
                    </div>
                  );
                }
                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {matches.map(({ r, days }) => (
                      <div
                        key={r.id}
                        className="p-3 rounded-xl border border-amber-500/30 bg-white dark:bg-slate-900 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {isEn ? r.nameEn : r.nameAr}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">{r.ownerEmail}</div>
                          <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            {days === 0
                              ? isEn
                                ? 'Today!'
                                : 'اليوم!'
                              : isEn
                                ? `In ${days} days (${r.ownerBirthDate})`
                                : `بعد ${days} يوم (${r.ownerBirthDate})`}
                          </div>
                        </div>
                        <a
                          href={buildWhatsAppShareUrl(
                            r.whatsappNumber,
                            isEn
                              ? `Happy Birthday! Warm wishes from Soufra QR to the owner of *${r.nameEn}*!`
                              : `كل عام وحضرتك بخير! خالص التهاني من فريق منصة سفرة QR لمالك منشأة *${r.nameAr}*!`,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 inline-flex items-center gap-1 shrink-0"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Wish' : 'تهنئة'}</span>
                        </a>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                {demoZeroed
                  ? isEn
                    ? 'Production Clean Mode is active: built-in demo restaurants are hidden.'
                    : 'وضع البيانات الصافية مفعّل: تم إخفاء مطاعم العرض التجريبية.'
                  : isEn
                    ? 'Built-in demo restaurants are visible for quick preview.'
                    : 'مطاعم العرض التجريبية ظاهرة للمعاينة — يمكنك إخفاؤها.'}
              </div>
              <button
                type="button"
                onClick={() => toggleZeroDemoData(!demoZeroed)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-1.5 ${
                  demoZeroed
                    ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    : 'bg-rose-600 text-white hover:bg-rose-700'
                }`}
              >
                {demoZeroed ? <RotateCcw className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>
                  {demoZeroed
                    ? isEn
                      ? 'Restore Demo Showcase Restaurants'
                      : 'استعادة مطاعم العرض التجريبية'
                    : isEn
                      ? 'Zero Out Demo Restaurants'
                      : 'تصفير البيانات التجريبية'}
                </span>
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-4 py-3 text-start font-medium">{isEn ? 'Restaurant' : 'المطعم'}</th>
                      <th className="px-4 py-3 text-start font-medium">{isEn ? 'Owner / Slug' : 'المالك / الرابط'}</th>
                      <th className="px-4 py-3 text-start font-medium">{isEn ? 'Theme / WhatsApp' : 'الثيم / واتساب'}</th>
                      <th className="px-4 py-3 text-start font-medium">{isEn ? 'State' : 'الحالة'}</th>
                      <th className="px-4 py-3 text-end font-medium">{isEn ? 'Controls' : 'تحكم'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {restaurants.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                          {isEn
                            ? 'Database is clean (0 restaurants registered).'
                            : 'النظام نظيف تماماً (0 مطاعم مسجلة حالياً).'}
                        </td>
                      </tr>
                    ) : (
                      restaurants.map((rest) => {
                        const isSelected = rest.id === activeRestaurantId;
                        return (
                          <tr key={rest.id} className={isSelected ? 'bg-amber-500/10' : ''}>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-slate-900 dark:text-white">
                                  {isEn ? rest.nameEn : rest.nameAr}
                                </span>
                                {rest.facilityCode && (
                                  <span
                                    className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-bold"
                                    dir="ltr"
                                  >
                                    {rest.facilityCode}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {rest.branches?.length || 1} {isEn ? 'branches' : 'فروع'} · {rest.id}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300">
                              <div>{rest.ownerEmail}</div>
                              <div className="text-slate-400">?portal={rest.facilityCode || rest.slug}</div>
                            </td>
                            <td className="px-4 py-3 text-slate-600 dark:text-slate-300 font-mono">
                              {rest.activeTheme} · {rest.whatsappNumber}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`font-semibold ${
                                  rest.isSuspended
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                {rest.isSuspended ? (isEn ? 'Suspended' : 'موقوف') : isEn ? 'Active' : 'نشط'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-end">
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                {onEnterRestaurant && (
                                  <button
                                    type="button"
                                    onClick={() => onEnterRestaurant(rest.id)}
                                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-semibold hover:opacity-90 inline-flex items-center gap-1"
                                  >
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                    <span>{isEn ? 'Manage' : 'دخول لإدارة المطعم'}</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setActiveRestaurantId(rest.id)}
                                  className={`px-3 py-1.5 rounded-lg font-medium ${
                                    isSelected
                                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40 font-semibold'
                                      : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                                  }`}
                                >
                                  {isSelected ? (isEn ? 'Selected' : 'محدد') : isEn ? 'Inspect' : 'معاينة'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateRestaurant(rest.id, { isSuspended: !rest.isSuspended })
                                  }
                                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  {rest.isSuspended ? (isEn ? 'Activate' : 'تفعيل') : isEn ? 'Suspend' : 'إيقاف'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB: CHECK UNLOCK & PLATFORM PROMOS */}
        {activeTab === 'governance' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-500" />
                <span>
                  {isEn
                    ? 'Closed Checks Override (Super Admin)'
                    : 'فك قفل الشيكات المغلقة (صلاحية السوبر أدمن)'}
                </span>
              </h3>
              {closedOrders.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {isEn ? 'No closed checks in active tenant.' : 'لا توجد شيكات مغلقة في هذا المطعم.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {closedOrders.map((o) => (
                    <div
                      key={o.id}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold">#{o.orderNumber}</span> ·{' '}
                        <span>{o.customerName}</span> ·{' '}
                        <span className="font-mono tabular-nums">{o.total.toFixed(2)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => unlockClosedOrderAsSuperAdmin(o.id)}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-semibold flex items-center gap-1"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Unlock Check' : 'فك القفل'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {isEn ? 'Platform Subscription Promos' : 'أكواد خصم المنصة'}
              </h3>
              <div className="space-y-2">
                {platformPromos.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                        {p.code}
                      </span>
                      <div className="text-slate-500 mt-0.5">
                        {isEn ? p.descriptionEn : p.descriptionAr}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => togglePlatformPromo(p.id)}
                      className={`px-3 py-1 rounded-lg border font-medium ${
                        p.isActive
                          ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                          : 'border-slate-300 text-slate-500'
                      }`}
                    >
                      {p.isActive ? (isEn ? 'Active' : 'مفعل') : isEn ? 'Disabled' : 'معطل'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB: SQL MIGRATION */}
        {activeTab === 'database_sql' && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-amber-400 font-mono">
                  supabase_schema.sql (Idempotent Columns + Staff RPCs + Realtime)
                </h3>
                <p className="text-[11px] text-slate-400">
                  {isEn
                    ? 'Copy the script below and paste it into Supabase -> SQL Editor -> Run.'
                    : 'انسخ الكود بالكامل والصقه في Supabase -> SQL Editor -> Run لتفعيل المزامنة السحابية الفورية.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="px-4 py-2 text-xs font-bold rounded-lg bg-amber-500 text-slate-950 hover:opacity-90 flex items-center gap-1.5"
                >
                  {copiedSql ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>
                    {copiedSql
                      ? isEn
                        ? 'Copied All SQL!'
                        : 'تم نسخ الكود بالكامل!'
                      : isEn
                        ? 'Copy All SQL'
                        : 'نسخ الكود بالكامل'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSql}
                  className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-700 hover:bg-slate-900 flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>.sql</span>
                </button>
              </div>
            </div>
            <textarea
              readOnly
              translate="no"
              value={sqlText || SUPABASE_QUICK_GRANT_SQL}
              dir="ltr"
              onClick={(e) => (e.target as HTMLTextAreaElement).select()}
              className="notranslate w-full p-5 text-[11px] font-mono bg-slate-950 text-emerald-300 outline-none resize-none leading-relaxed min-h-[460px]"
            />
          </div>
        )}
      </main>
    </div>
  );
}
