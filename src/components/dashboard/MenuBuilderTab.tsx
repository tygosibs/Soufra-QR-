import { useEffect, useState } from 'react';
import {
  Plus,
  Eye,
  EyeOff,
  Copy,
  Check,
  Pencil,
  X,
  FolderPlus,
  Trash2,
  Link2,
  MapPin,
} from 'lucide-react';
import { normalizeMenuSlug, useApp } from '../../contexts/AppContext';
import { ItemAddon, ItemSize, MenuItem } from '../../types/soufra';

export function MenuBuilderTab() {
  const {
    lang,
    activeRestaurant,
    categories,
    menuItems,
    stations,
    addCategory,
    addMenuItem,
    updateMenuItem,
    toggleItemAvailability,
    toggleItemBranchAvailability,
    updateItemStation,
    checkMenuSlugAvailability,
    updateRestaurantMenuSlug,
    updateBranchMenuSlug,
    setActiveBranchId,
  } = useApp();
  const isEn = lang === 'en';
  const branches = activeRestaurant.branches || [];

  const [menuScope, setMenuScope] = useState<'all' | string>('all');
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showAddCatForm, setShowAddCatForm] = useState(false);
  const [copiedMenuUrl, setCopiedMenuUrl] = useState(false);

  const scopedBranch =
    menuScope !== 'all' ? branches.find((b) => b.id === menuScope) || null : null;
  const activeSavedSlug = scopedBranch
    ? scopedBranch.menuSlug || activeRestaurant.slug
    : activeRestaurant.slug;

  const [slugInput, setSlugInput] = useState(activeSavedSlug);
  const [slugCheckMsg, setSlugCheckMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingSlug, setSavingSlug] = useState(false);

  useEffect(() => {
    setSlugInput(activeSavedSlug);
    setSlugCheckMsg(null);
  }, [activeSavedSlug, menuScope, activeRestaurant.id]);

  // Quick Add Category state
  const [catNameAr, setCatNameAr] = useState('');
  const [catNameEn, setCatNameEn] = useState('');
  const [catStationKey, setCatStationKey] = useState(
    stations.find((s) => s.screenType !== 'captain')?.stationKey || stations[0]?.stationKey || 'kitchen',
  );

  // Add Item state
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [descAr, setDescAr] = useState('');
  const [descEn, setDescEn] = useState('');
  const [price, setPrice] = useState('180');
  const [catId, setCatId] = useState(categories[0]?.id || '');
  const [stationKey, setStationKey] = useState(
    stations.find((s) => s.screenType !== 'captain')?.stationKey || stations[0]?.stationKey || 'kitchen',
  );

  // Edit Existing Item Modal state
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [editNameAr, setEditNameAr] = useState('');
  const [editNameEn, setEditNameEn] = useState('');
  const [editDescAr, setEditDescAr] = useState('');
  const [editDescEn, setEditDescEn] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCalories, setEditCalories] = useState('');
  const [editSpicy, setEditSpicy] = useState(false);
  const [editSizes, setEditSizes] = useState<ItemSize[]>([]);
  const [editAddons, setEditAddons] = useState<ItemAddon[]>([]);

  const visibleItems =
    selectedCat === 'all'
      ? menuItems
      : menuItems.filter((item) => item.categoryId === selectedCat);

  const normalizedDraftSlug = normalizeMenuSlug(slugInput);
  const previewSlug = normalizedDraftSlug || activeSavedSlug;
  const shareMenuUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/m/${encodeURIComponent(activeSavedSlug)}`
      : '';

  const handleCopyMenuUrl = async () => {
    if (!shareMenuUrl) return;
    try {
      await navigator.clipboard.writeText(shareMenuUrl);
      setCopiedMenuUrl(true);
      setTimeout(() => setCopiedMenuUrl(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleCheckSlugAvailability = async () => {
    const clean = normalizeMenuSlug(slugInput);
    if (!clean) {
      setSlugCheckMsg({
        ok: false,
        text: isEn ? 'Enter English letters, numbers, or dashes (-).' : 'اكتب حروف إنجليزية وأرقام أو شرطة (-) فقط.',
      });
      return;
    }
    const res = await checkMenuSlugAvailability(
      clean,
      scopedBranch ? scopedBranch.id : undefined,
      scopedBranch ? undefined : activeRestaurant.id,
    );
    if (res.available) {
      setSlugCheckMsg({
        ok: true,
        text: isEn ? `"/m/${res.normalized}" is available!` : `الرابط "/m/${res.normalized}" متاح للاستخدام ✓`,
      });
    } else {
      setSlugCheckMsg({
        ok: false,
        text: res.reason || (isEn ? 'Already taken.' : 'هذا الرابط مستخدم بالفعل.'),
      });
    }
  };

  const handleSaveMenuSlug = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeMenuSlug(slugInput);
    if (!clean) return;
    setSavingSlug(true);
    try {
      const res = scopedBranch
        ? await updateBranchMenuSlug(scopedBranch.id, clean)
        : await updateRestaurantMenuSlug(activeRestaurant.id, clean);
      if (res.ok && res.slug) {
        setSlugInput(res.slug);
        setSlugCheckMsg({
          ok: true,
          text: isEn
            ? `Saved live link: /m/${res.slug}`
            : `تم حفظ وتفعيل الرابط: /m/${res.slug} ✓`,
        });
      } else {
        setSlugCheckMsg({
          ok: false,
          text: res.error || (isEn ? 'Could not update menu link.' : 'تعذر حفظ رابط المنيو.'),
        });
      }
    } finally {
      setSavingSlug(false);
    }
  };

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catNameAr.trim() && !catNameEn.trim()) return;
    addCategory({
      nameAr: catNameAr.trim() || catNameEn.trim(),
      nameEn: catNameEn.trim() || catNameAr.trim(),
      stationKey: catStationKey,
      sortOrder: categories.length + 1,
    });
    setCatNameAr('');
    setCatNameEn('');
    setShowAddCatForm(false);
  };

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim() && !nameEn.trim()) return;
    addMenuItem({
      categoryId: catId || categories[0]?.id || '',
      nameAr: nameAr.trim() || nameEn.trim(),
      nameEn: nameEn.trim() || nameAr.trim(),
      descriptionAr: descAr.trim() || 'صنف محضر طازجاً حسب الطلب.',
      descriptionEn: descEn.trim() || 'Freshly prepared to order.',
      basePrice: Number(price) || 100,
      imageUrl: '/src/assets/images/dish_wagyu_steak_1795708400681.jpg',
      isSpicy: false,
      isAvailable: true,
      sizes: [],
      addons: [],
      badge: 'new',
      stationKey,
      sortOrder: menuItems.length + 1,
    });
    setNameAr('');
    setNameEn('');
    setDescAr('');
    setDescEn('');
    setShowAddForm(false);
  };

  const openEditModal = (item: MenuItem) => {
    setEditingItem(item);
    setEditNameAr(item.nameAr);
    setEditNameEn(item.nameEn);
    setEditDescAr(item.descriptionAr);
    setEditDescEn(item.descriptionEn);
    setEditPrice(String(item.basePrice));
    setEditCalories(item.calories ? String(item.calories) : '');
    setEditSpicy(item.isSpicy);
    setEditSizes(item.sizes.map((s) => ({ ...s })));
    setEditAddons(item.addons.map((a) => ({ ...a })));
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    updateMenuItem(editingItem.id, {
      nameAr: editNameAr.trim() || editingItem.nameAr,
      nameEn: editNameEn.trim() || editingItem.nameEn,
      descriptionAr: editDescAr.trim(),
      descriptionEn: editDescEn.trim(),
      basePrice: Number(editPrice) || editingItem.basePrice,
      calories: editCalories ? Number(editCalories) : undefined,
      isSpicy: editSpicy,
      sizes: editSizes.filter((s) => s.nameAr.trim() || s.nameEn.trim()),
      addons: editAddons.filter((a) => a.nameAr.trim() || a.nameEn.trim()),
    });
    setEditingItem(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEn ? 'Menu & Kitchen Department Routing' : 'إدارة المنيو وربط الأصناف بالأقسام'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Assign dishes to kitchen screens, customize descriptions & sizes, and copy your shareable customer menu link.'
              : 'إدارة التصنيفات والأطباق وتفاصيلها وتوجيهها لأقسام التحضير مع نسخ رابط المنيو المباشر للعملاء.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyMenuUrl}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
          >
            {copiedMenuUrl ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>
              {copiedMenuUrl
                ? isEn
                  ? 'Menu Link Copied ✓'
                  : 'تم نسخ رابط المنيو ✓'
                : isEn
                  ? 'Copy Customer Menu Link'
                  : 'نسخ رابط المنيو للعملاء'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddCatForm((prev) => !prev)}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>{isEn ? 'Add Category' : 'إضافة تصنيف'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{isEn ? 'Add Menu Item' : 'إضافة صنف جديد'}</span>
          </button>
        </div>
      </div>

      {/* Scope Switcher (Master Menu vs Specific Branch) + Custom /m/<slug> Short Link Editor */}
      <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
            <MapPin className="w-4 h-4 text-amber-500 shrink-0" />
            <span>
              {isEn ? 'Menu Scope & Branch Availability:' : 'نطاق تعديل المنيو وحالة الأصناف:'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMenuScope('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                menuScope === 'all'
                  ? 'border-amber-500 bg-amber-500 text-slate-950'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {isEn ? 'Master Menu (All Branches)' : 'المنيو العام (كل الفروع)'}
            </button>
            {branches.map((br) => (
              <button
                key={br.id}
                type="button"
                onClick={() => {
                  setMenuScope(br.id);
                  setActiveBranchId(br.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  menuScope === br.id
                    ? 'border-amber-500 bg-amber-500 text-slate-950'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {isEn ? br.nameEn : br.nameAr}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSaveMenuSlug}
          className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
        >
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Link2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>
                {scopedBranch
                  ? isEn
                    ? `Custom Branch Menu Link (${scopedBranch.nameEn})`
                    : `رابط المنيو المخصص لـ (${scopedBranch.nameAr})`
                  : isEn
                    ? 'Custom Master Menu Link'
                    : 'رابط المنيو العام المخصص للعملاء'}
              </span>
            </div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate" dir="ltr">
              {typeof window !== 'undefined' ? window.location.origin : ''}/m/{previewSlug}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 overflow-hidden" dir="ltr">
              <span className="px-2.5 py-2 text-[11px] font-mono text-slate-500 border-e border-slate-200 dark:border-slate-800 select-none">
                /m/
              </span>
              <input
                type="text"
                value={slugInput}
                onChange={(e) => {
                  setSlugInput(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                  setSlugCheckMsg(null);
                }}
                placeholder="my-restaurant"
                className="w-40 sm:w-48 px-2.5 py-2 text-xs font-mono bg-transparent text-slate-900 dark:text-white focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleCheckSlugAvailability}
              className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {isEn ? 'Check' : 'فحص التوفر'}
            </button>

            <button
              type="submit"
              disabled={savingSlug || !normalizedDraftSlug}
              className="px-3.5 py-2 text-xs font-bold rounded-xl bg-amber-500 text-slate-950 hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
            >
              {savingSlug
                ? isEn
                  ? 'Saving...'
                  : 'جاري الحفظ...'
                : isEn
                  ? 'Save Link'
                  : 'حفظ الرابط'}
            </button>
          </div>
        </form>

        {slugCheckMsg && (
          <div
            className={`text-xs font-semibold ${
              slugCheckMsg.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
            }`}
          >
            {slugCheckMsg.text}
          </div>
        )}
      </div>

      {/* Add Category Quick Form */}
      {showAddCatForm && (
        <form
          onSubmit={handleCreateCategory}
          className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Category Name (AR)' : 'اسم التصنيف بالعربية'}
            </label>
            <input
              type="text"
              required
              value={catNameAr}
              onChange={(e) => setCatNameAr(e.target.value)}
              placeholder="مثال: المشروبات الباردة"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Category Name (EN)' : 'اسم التصنيف بالإنجليزية'}
            </label>
            <input
              type="text"
              value={catNameEn}
              onChange={(e) => setCatNameEn(e.target.value)}
              placeholder="Cold Drinks"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Default Station' : 'قسم التحضير الافتراضي'}
            </label>
            <select
              value={catStationKey}
              onChange={(e) => setCatStationKey(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              {stations.map((s) => (
                <option key={s.id} value={s.stationKey}>
                  {isEn ? s.nameEn : s.nameAr}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
          >
            {isEn ? 'Save Category' : 'حفظ التصنيف'}
          </button>
        </form>
      )}

      {/* Add Menu Item Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateItem}
          className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Name (AR)' : 'الاسم بالعربية'}
            </label>
            <input
              type="text"
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              placeholder="مثال: ستيك مشوي"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Name (EN)' : 'الاسم بالإنجليزية'}
            </label>
            <input
              type="text"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="Grilled Ribeye"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Category' : 'التصنيف'}
            </label>
            <select
              value={catId}
              onChange={(e) => setCatId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {isEn ? c.nameEn : c.nameAr}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              {isEn ? 'Target Station' : 'قسم التحضير'}
            </label>
            <select
              value={stationKey}
              onChange={(e) => setStationKey(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            >
              {stations.map((s) => (
                <option key={s.id} value={s.stationKey}>
                  {isEn ? s.nameEn : s.nameAr}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="block text-xs text-slate-500 mb-1">
                {isEn ? 'Price' : 'السعر'}
              </label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap"
            >
              {isEn ? 'Save' : 'حفظ'}
            </button>
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <input
              type="text"
              value={descAr}
              onChange={(e) => setDescAr(e.target.value)}
              placeholder={isEn ? 'Description (AR)' : 'وصف الطبق ومكوناته بالعربية...'}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div className="sm:col-span-2">
            <input
              type="text"
              value={descEn}
              onChange={(e) => setDescEn(e.target.value)}
              placeholder={isEn ? 'Description (EN)' : 'وصف الطبق بالإنجليزية...'}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
        </form>
      )}

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedCat('all')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
            selectedCat === 'all'
              ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-slate-950'
              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          {isEn ? 'All Categories' : 'كل الأقسام'} ({menuItems.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCat(cat.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              selectedCat === cat.id
                ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-slate-950'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {isEn ? cat.nameEn : cat.nameAr}
          </button>
        ))}
      </div>

      {/* Items Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Dish' : 'الصنف'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Station Routing' : 'توجيه القسم'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Price' : 'السعر'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Status' : 'التوفر'}</th>
                <th className="px-4 py-3 text-end font-medium">{isEn ? 'Control' : 'تحكم'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleItems.map((item) => {
                const disabledInScopedBranch = Boolean(
                  scopedBranch && item.disabledBranchIds?.includes(scopedBranch.id),
                );
                const effectivelyAvailable = scopedBranch
                  ? item.isAvailable && !disabledInScopedBranch
                  : item.isAvailable;

                return (
                <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={item.imageUrl}
                        alt={isEn ? item.nameEn : item.nameAr}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-lg object-cover bg-slate-100 dark:bg-slate-800 shrink-0"
                      />
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {isEn ? item.nameEn : item.nameAr}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 line-clamp-1">
                          {isEn ? item.descriptionEn : item.descriptionAr}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={item.stationKey}
                      onChange={(e) => updateItemStation(item.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                    >
                      {stations.map((s) => (
                        <option key={s.id} value={s.stationKey}>
                          {isEn ? s.nameEn : s.nameAr}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {item.basePrice.toFixed(2)} {activeRestaurant.currency}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`font-semibold ${
                        effectivelyAvailable
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {scopedBranch
                        ? !item.isAvailable
                          ? isEn
                            ? 'Paused in Master Menu'
                            : 'متوقف في المنيو العام'
                          : disabledInScopedBranch
                            ? isEn
                              ? 'Paused in This Branch'
                              : 'متوقف في هذا الفرع'
                            : isEn
                              ? 'Available in Branch'
                              : 'متاح في الفرع'
                        : item.isAvailable
                          ? isEn
                            ? 'Available'
                            : 'متاح'
                          : isEn
                            ? 'Paused'
                            : 'متوقف مؤقتاً'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-end">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Edit' : 'تعديل'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          scopedBranch
                            ? toggleItemBranchAvailability(item.id, scopedBranch.id)
                            : toggleItemAvailability(item.id)
                        }
                        disabled={Boolean(scopedBranch && !item.isAvailable)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        {effectivelyAvailable ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {scopedBranch
                            ? disabledInScopedBranch
                              ? isEn
                                ? 'Enable in Branch'
                                : 'تفعيل في الفرع'
                              : isEn
                                ? 'Pause in Branch'
                                : 'إيقاف في الفرع'
                            : item.isAvailable
                              ? isEn
                                ? 'Pause'
                                : 'إيقاف'
                              : isEn
                                ? 'Resume'
                                : 'تفعيل'}
                        </span>
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Item Full Details Modal (Sizes, Addons, Calories, Descriptions) */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setEditingItem(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isEn ? 'Edit Dish Details & Options' : 'تعديل تفاصيل وخيارات الصنف'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">{isEn ? 'Name (AR)' : 'الاسم بالعربية'}</label>
                <input
                  type="text"
                  value={editNameAr}
                  onChange={(e) => setEditNameAr(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">{isEn ? 'Name (EN)' : 'الاسم بالإنجليزية'}</label>
                <input
                  type="text"
                  value={editNameEn}
                  onChange={(e) => setEditNameEn(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">{isEn ? 'Base Price' : 'السعر الأساسي'}</label>
                <input
                  type="number"
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">{isEn ? 'Calories' : 'السعرات الحرارية'}</label>
                <input
                  type="number"
                  value={editCalories}
                  onChange={(e) => setEditCalories(e.target.value)}
                  placeholder="450"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-slate-500">{isEn ? 'Description (AR)' : 'الوصف بالعربية'}</label>
              <textarea
                rows={2}
                value={editDescAr}
                onChange={(e) => setEditDescAr(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <label className="block text-slate-500">{isEn ? 'Description (EN)' : 'الوصف بالإنجليزية'}</label>
              <textarea
                rows={2}
                value={editDescEn}
                onChange={(e) => setEditDescEn(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={editSpicy}
                onChange={(e) => setEditSpicy(e.target.checked)}
              />
              <span>{isEn ? 'Mark as Spicy dish' : 'طبق حار / سبايسي'}</span>
            </label>

            {/* Sizes Editor */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="font-bold">{isEn ? 'Sizes' : 'الأحجام المتاحة'}</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditSizes((prev) => [...prev, { nameAr: '', nameEn: '', price: Number(editPrice) || 100 }])
                  }
                  className="text-amber-600 dark:text-amber-400 font-semibold"
                >
                  + {isEn ? 'Add Size' : 'إضافة حجم'}
                </button>
              </div>
              {editSizes.map((sz, idx) => (
                <div key={idx} className="grid grid-cols-7 gap-2 items-center">
                  <input
                    type="text"
                    value={sz.nameAr}
                    onChange={(e) =>
                      setEditSizes((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, nameAr: e.target.value } : s)),
                      )
                    }
                    placeholder="وسط"
                    className="col-span-2 px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={sz.nameEn}
                    onChange={(e) =>
                      setEditSizes((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, nameEn: e.target.value } : s)),
                      )
                    }
                    placeholder="Medium"
                    className="col-span-2 px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    type="number"
                    value={sz.price}
                    onChange={(e) =>
                      setEditSizes((prev) =>
                        prev.map((s, i) => (i === idx ? { ...s, price: Number(e.target.value) } : s)),
                      )
                    }
                    className="col-span-2 px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setEditSizes((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Addons Editor */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="font-bold">{isEn ? 'Optional Addons' : 'الإضافات الاختيارية'}</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditAddons((prev) => [...prev, { nameAr: '', nameEn: '', price: 20 }])
                  }
                  className="text-amber-600 dark:text-amber-400 font-semibold"
                >
                  + {isEn ? 'Add Addon' : 'إضافة خيار'}
                </button>
              </div>
              {editAddons.map((ad, idx) => (
                <div key={idx} className="grid grid-cols-7 gap-2 items-center">
                  <input
                    type="text"
                    value={ad.nameAr}
                    onChange={(e) =>
                      setEditAddons((prev) =>
                        prev.map((a, i) => (i === idx ? { ...a, nameAr: e.target.value } : a)),
                      )
                    }
                    placeholder="إكسترا جبنة"
                    className="col-span-2 px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={ad.nameEn}
                    onChange={(e) =>
                      setEditAddons((prev) =>
                        prev.map((a, i) => (i === idx ? { ...a, nameEn: e.target.value } : a)),
                      )
                    }
                    placeholder="Extra Cheese"
                    className="col-span-2 px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    type="number"
                    value={ad.price}
                    onChange={(e) =>
                      setEditAddons((prev) =>
                        prev.map((a, i) => (i === idx ? { ...a, price: Number(e.target.value) } : a)),
                      )
                    }
                    className="col-span-2 px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setEditAddons((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
              >
                {isEn ? 'Save Changes' : 'حفظ التعديلات'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
