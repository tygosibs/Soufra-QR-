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
  GripVertical,
  ArrowUp,
  ArrowDown,
  PauseCircle,
  PlayCircle,
  Send,
  RotateCcw,
  Upload,
  Image as ImageIcon,
  Film,
} from 'lucide-react';
import { normalizeMenuSlug, useApp } from '../../contexts/AppContext';
import { uploadImageToSupabaseStorage } from '../../lib/supabaseStorage';
import { Category, DishMediaEntry, ItemAddon, ItemSize, MediaAspectPreset, MenuItem } from '../../types/soufra';
import { PublicQrMenuView } from '../menu/PublicQrMenuView';

export function MenuBuilderTab() {
  const {
    lang,
    activeRestaurant,
    categories,
    menuItems,
    stations,
    hasUnpublishedMenuChanges,
    publishMenuChanges,
    discardMenuDraft,
    addCategory,
    updateCategory,
    reorderCategories,
    addMenuItem,
    updateMenuItem,
    reorderMenuItems,
    toggleItemAvailability,
    toggleItemHidden,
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
  const [catImageUrl, setCatImageUrl] = useState('');
  const [catImgInfo, setCatImgInfo] = useState('');
  const [catStationKey, setCatStationKey] = useState(
    stations.find((s) => s.screenType !== 'captain')?.stationKey || stations[0]?.stationKey || 'kitchen',
  );

  // Edit Category Modal state
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [editCatNameAr, setEditCatNameAr] = useState('');
  const [editCatNameEn, setEditCatNameEn] = useState('');
  const [editCatStationKey, setEditCatStationKey] = useState('kitchen');
  const [editCatImageUrl, setEditCatImageUrl] = useState('');
  const [editCatImgInfo, setEditCatImgInfo] = useState('');

  // Add Item state
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [descAr, setDescAr] = useState('');
  const [descEn, setDescEn] = useState('');
  const [price, setPrice] = useState('180');
  const [itemImageUrl, setItemImageUrl] = useState('');
  const [itemImgInfo, setItemImgInfo] = useState('');
  const [itemMediaGallery, setItemMediaGallery] = useState<DishMediaEntry[]>([]);
  const [catId, setCatId] = useState(categories[0]?.id || '');
  const [stationKey, setStationKey] = useState(
    stations.find((s) => s.screenType !== 'captain')?.stationKey || stations[0]?.stationKey || 'kitchen',
  );
  const [originalPrice, setOriginalPrice] = useState('');
  const [offerKind, setOfferKind] = useState<NonNullable<MenuItem['offerKind']>>('none');
  const [offerLabelAr, setOfferLabelAr] = useState('');
  const [offerLabelEn, setOfferLabelEn] = useState('');
  const [dailyDealActive, setDailyDealActive] = useState(false);
  const [itemBadge, setItemBadge] = useState<MenuItem['badge']>('new');

  // Edit Existing Item Modal state
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [editNameAr, setEditNameAr] = useState('');
  const [editNameEn, setEditNameEn] = useState('');
  const [editDescAr, setEditDescAr] = useState('');
  const [editDescEn, setEditDescEn] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editOriginalPrice, setEditOriginalPrice] = useState('');
  const [editOfferKind, setEditOfferKind] = useState<NonNullable<MenuItem['offerKind']>>('none');
  const [editOfferLabelAr, setEditOfferLabelAr] = useState('');
  const [editOfferLabelEn, setEditOfferLabelEn] = useState('');
  const [editDailyDealActive, setEditDailyDealActive] = useState(false);
  const [editBadge, setEditBadge] = useState<MenuItem['badge']>('none');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editImgInfo, setEditImgInfo] = useState('');
  const [editMediaGallery, setEditMediaGallery] = useState<DishMediaEntry[]>([]);
  const [editCalories, setEditCalories] = useState('');
  const [editSpicy, setEditSpicy] = useState(false);
  const [editSizes, setEditSizes] = useState<ItemSize[]>([]);
  const [editAddons, setEditAddons] = useState<ItemAddon[]>([]);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [dragCatId, setDragCatId] = useState<string | null>(null);
  const [dragItemId, setDragItemId] = useState<string | null>(null);

  const visibleItems =
    selectedCat === 'all'
      ? menuItems
      : menuItems.filter((item) => item.categoryId === selectedCat);

  const handleMoveCategory = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const ids = categories.map((c) => c.id);
    const fromIdx = ids.indexOf(fromId);
    const toIdx = ids.indexOf(toId);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...ids];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    reorderCategories(next);
  };

  const handleMoveCategoryByStep = (catIdToMove: string, delta: -1 | 1) => {
    const ids = categories.map((c) => c.id);
    const idx = ids.indexOf(catIdToMove);
    const targetIdx = idx + delta;
    if (idx < 0 || targetIdx < 0 || targetIdx >= ids.length) return;
    const next = [...ids];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    reorderCategories(next);
  };

  const handleReorderCategoryItems = (categoryId: string, fromItemId: string, toItemId: string) => {
    if (fromItemId === toItemId) return;
    const catItems = menuItems.filter((m) => m.categoryId === categoryId);
    const ids = catItems.map((m) => m.id);
    const fromIdx = ids.indexOf(fromItemId);
    const toIdx = ids.indexOf(toItemId);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...ids];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    reorderMenuItems(categoryId, next);
  };

  const handleMoveItemByStep = (item: MenuItem, delta: -1 | 1) => {
    const catItems = menuItems.filter((m) => m.categoryId === item.categoryId);
    const ids = catItems.map((m) => m.id);
    const idx = ids.indexOf(item.id);
    const targetIdx = idx + delta;
    if (idx < 0 || targetIdx < 0 || targetIdx >= ids.length) return;
    const next = [...ids];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    reorderMenuItems(item.categoryId, next);
  };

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
      imageUrl: catImageUrl.trim() || undefined,
      stationKey: catStationKey,
      sortOrder: categories.length + 1,
    });
    setCatNameAr('');
    setCatNameEn('');
    setCatImageUrl('');
    setCatImgInfo('');
    setShowAddCatForm(false);
  };

  const openEditCategoryModal = (cat: Category) => {
    setEditingCat(cat);
    setEditCatNameAr(cat.nameAr);
    setEditCatNameEn(cat.nameEn);
    setEditCatStationKey(cat.stationKey);
    setEditCatImageUrl(cat.imageUrl || '');
    setEditCatImgInfo('');
  };

  const handleSaveEditCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat) return;
    updateCategory(editingCat.id, {
      nameAr: editCatNameAr.trim() || editingCat.nameAr,
      nameEn: editCatNameEn.trim() || editingCat.nameEn,
      stationKey: editCatStationKey,
      imageUrl: editCatImageUrl.trim() || undefined,
    });
    setEditingCat(null);
  };

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim() && !nameEn.trim()) return;
    const parsedOrig = Number(originalPrice);
    addMenuItem({
      categoryId: catId || categories[0]?.id || '',
      nameAr: nameAr.trim() || nameEn.trim(),
      nameEn: nameEn.trim() || nameAr.trim(),
      descriptionAr: descAr.trim() || 'صنف محضر طازجاً حسب الطلب.',
      descriptionEn: descEn.trim() || 'Freshly prepared to order.',
      basePrice: Number(price) || 100,
      originalPrice: parsedOrig > 0 ? parsedOrig : undefined,
      offerKind,
      offerLabelAr: offerLabelAr.trim() || undefined,
      offerLabelEn: offerLabelEn.trim() || undefined,
      dailyDealActive,
      imageUrl: itemImageUrl.trim() || '/src/assets/images/dish_wagyu_steak_1795708400681.jpg',
      mediaGallery: itemMediaGallery.filter((m) => m.url.trim()),
      isSpicy: false,
      isAvailable: true,
      sizes: [],
      addons: [],
      badge: offerKind === 'bogo' ? 'bogo' : itemBadge,
      stationKey,
      sortOrder: menuItems.length + 1,
    });
    setNameAr('');
    setNameEn('');
    setDescAr('');
    setDescEn('');
    setOriginalPrice('');
    setOfferKind('none');
    setOfferLabelAr('');
    setOfferLabelEn('');
    setDailyDealActive(false);
    setItemBadge('new');
    setItemImageUrl('');
    setItemImgInfo('');
    setItemMediaGallery([]);
    setShowAddForm(false);
  };

  const openEditModal = (item: MenuItem) => {
    setEditingItem(item);
    setEditNameAr(item.nameAr);
    setEditNameEn(item.nameEn);
    setEditDescAr(item.descriptionAr);
    setEditDescEn(item.descriptionEn);
    setEditPrice(String(item.basePrice));
    setEditOriginalPrice(item.originalPrice ? String(item.originalPrice) : '');
    setEditOfferKind(item.offerKind || 'none');
    setEditOfferLabelAr(item.offerLabelAr || '');
    setEditOfferLabelEn(item.offerLabelEn || '');
    setEditDailyDealActive(Boolean(item.dailyDealActive));
    setEditBadge(item.badge || 'none');
    setEditImageUrl(item.imageUrl || '');
    setEditImgInfo('');
    setEditMediaGallery((item.mediaGallery || []).map((m) => ({ ...m })));
    setEditCalories(item.calories ? String(item.calories) : '');
    setEditSpicy(item.isSpicy);
    setEditSizes(item.sizes.map((s) => ({ ...s })));
    setEditAddons(item.addons.map((a) => ({ ...a })));
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const parsedOrig = Number(editOriginalPrice);
    updateMenuItem(editingItem.id, {
      nameAr: editNameAr.trim() || editingItem.nameAr,
      nameEn: editNameEn.trim() || editingItem.nameEn,
      descriptionAr: editDescAr.trim(),
      descriptionEn: editDescEn.trim(),
      basePrice: Number(editPrice) || editingItem.basePrice,
      originalPrice: parsedOrig > 0 ? parsedOrig : undefined,
      offerKind: editOfferKind,
      offerLabelAr: editOfferLabelAr.trim() || undefined,
      offerLabelEn: editOfferLabelEn.trim() || undefined,
      dailyDealActive: editDailyDealActive,
      badge: editOfferKind === 'bogo' ? 'bogo' : editBadge,
      imageUrl: editImageUrl.trim() || editingItem.imageUrl,
      mediaGallery: editMediaGallery.filter((m) => m.url.trim()),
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
            onClick={() => setShowPreviewModal(true)}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{isEn ? 'Preview Customer View' : 'معاينة شكل العميل'}</span>
          </button>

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

      {/* Draft -> Preview -> Publish Bar */}
      {hasUnpublishedMenuChanges && (
        <div className="sticky top-16 z-30 p-3.5 rounded-2xl border border-amber-500 bg-amber-500/15 backdrop-blur-md flex flex-wrap items-center justify-between gap-3 shadow-md">
          <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
            {isEn
              ? 'You have unpublished draft menu changes. Preview first, then Publish so live customers see the update.'
              : 'لديك تعديلات غير منشورة (مسودة). عاين شكل المنيو أولاً ثم اضغط "نشر التعديلات للجميع" ليظهر للعملاء.'}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPreviewModal(true)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-600/40 bg-white dark:bg-slate-900 text-slate-800 dark:text-white flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5 text-amber-500" />
              <span>{isEn ? 'Preview Customer View' : 'معاينة شكل العميل'}</span>
            </button>
            <button
              type="button"
              onClick={discardMenuDraft}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10 flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Discard Draft' : 'تراجع عن التعديلات'}</span>
            </button>
            <button
              type="button"
              onClick={publishMenuChanges}
              className="px-4 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isEn ? 'Publish Changes to Customers' : 'نشر التعديلات للجميع'}</span>
            </button>
          </div>
        </div>
      )}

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
          className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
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
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            {catImageUrl && (
              <img
                src={catImageUrl}
                alt="Category thumbnail"
                className="w-10 h-10 rounded-lg object-cover border border-slate-300 dark:border-slate-700 shrink-0"
              />
            )}
            <div className="flex-1 min-w-[200px]">
              <input
                type="text"
                dir="ltr"
                value={catImageUrl}
                onChange={(e) => {
                  setCatImageUrl(e.target.value);
                  setCatImgInfo('');
                }}
                placeholder={isEn ? 'Category thumbnail URL (optional)' : 'رابط صورة مصغرة للقسم (اختياري) أو ارفع من الجهاز...'}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
            <label className="px-3 py-2 text-xs font-semibold rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 cursor-pointer inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              <span>{isEn ? 'Upload Photo' : 'رفع صورة القسم'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    const uploaded = await uploadImageToSupabaseStorage(file, {
                      folder: 'categories',
                      restaurantId: activeRestaurant.id,
                      maxDimension: 512,
                      quality: 0.8,
                    });
                    setCatImageUrl(uploaded.url);
                    setCatImgInfo(
                      uploaded.usedCloudStorage
                        ? isEn
                          ? 'Saved to Cloud Storage'
                          : 'تم الحفظ في Storage'
                        : isEn
                          ? 'Uploaded'
                          : 'تم الرفع',
                    );
                  } catch {
                    setCatImgInfo(isEn ? 'Invalid image' : 'تعذر قراءة الصورة');
                  }
                }}
              />
            </label>
            {catImgInfo && (
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                {catImgInfo}
              </span>
            )}
          </div>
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

          {/* Per-Dish Before/After Offer & Daily Deal Options */}
          <div className="sm:col-span-2 lg:col-span-5 grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs items-end">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                {isEn ? 'Original Price (Before)' : 'السعر قبل العرض (اختياري)'}
              </label>
              <input
                type="number"
                min={0}
                value={originalPrice}
                onChange={(e) => setOriginalPrice(e.target.value)}
                placeholder="240"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                {isEn ? 'Dish Offer Type' : 'نوع العرض على الصنف'}
              </label>
              <select
                value={offerKind}
                onChange={(e) => setOfferKind(e.target.value as NonNullable<MenuItem['offerKind']>)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="none">{isEn ? 'No Offer' : 'بدون عرض'}</option>
                <option value="percent">{isEn ? '% Discount' : 'خصم نسبة %'}</option>
                <option value="fixed">{isEn ? 'Price Cut' : 'سعر بعد الخصم'}</option>
                <option value="bogo">{isEn ? 'Buy 1 Get 1 (BOGO)' : 'اشترِ ١ واحصل على ١'}</option>
                <option value="daily_special">{isEn ? 'Daily Special' : 'عرض اليوم الخاص'}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                {isEn ? 'Offer Tag (AR)' : 'شارة العرض (عربي)'}
              </label>
              <input
                type="text"
                value={offerLabelAr}
                onChange={(e) => setOfferLabelAr(e.target.value)}
                placeholder="خصم ٢٥٪ اليوم"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                {isEn ? 'Dish Badge' : 'وسام الصنف'}
              </label>
              <select
                value={itemBadge}
                onChange={(e) => setItemBadge(e.target.value as MenuItem['badge'])}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              >
                <option value="new">{isEn ? 'New' : 'جديد'}</option>
                <option value="best_seller">{isEn ? 'Best Seller' : 'الأكثر مبيعاً'}</option>
                <option value="chef_choice">{isEn ? 'Chef Choice' : 'ترشيح الشيف'}</option>
                <option value="bogo">{isEn ? '1+1 Offer' : 'عرض ١+١'}</option>
                <option value="none">{isEn ? 'None' : 'بدون وسام'}</option>
              </select>
            </div>
            <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 cursor-pointer font-semibold text-amber-800 dark:text-amber-300">
              <input
                type="checkbox"
                checked={dailyDealActive}
                onChange={(e) => setDailyDealActive(e.target.checked)}
                className="accent-amber-500"
              />
              <span>{isEn ? 'Daily Deal' : 'عرض اليوم'}</span>
            </label>
          </div>

          <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            {itemImageUrl && (
              <img
                src={itemImageUrl}
                alt="Item preview"
                className="w-11 h-11 rounded-lg object-cover border border-slate-300 dark:border-slate-700 shrink-0"
              />
            )}
            <div className="relative flex-1 min-w-[200px]">
              <ImageIcon className="w-4 h-4 text-slate-400 absolute top-2 start-3" />
              <input
                type="text"
                dir="ltr"
                value={itemImageUrl}
                onChange={(e) => {
                  setItemImageUrl(e.target.value);
                  setItemImgInfo('');
                }}
                placeholder={isEn ? 'Dish Image URL or upload photo...' : 'رابط صورة الصنف أو ارفع صورة من الجهاز...'}
                className="w-full ps-9 pe-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
            <label className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 cursor-pointer inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              <span>{isEn ? 'Upload Dish Photo' : 'رفع صورة الصنف'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    const uploaded = await uploadImageToSupabaseStorage(file, {
                      folder: 'menu-items',
                      restaurantId: activeRestaurant.id,
                      maxDimension: 800,
                      quality: 0.82,
                    });
                    setItemImageUrl(uploaded.url);
                    setItemImgInfo(
                      uploaded.usedCloudStorage
                        ? isEn
                          ? 'Saved to Cloud Storage'
                          : 'تم الحفظ في Storage'
                        : isEn
                          ? 'Uploaded'
                          : 'تم الرفع',
                    );
                  } catch {
                    setItemImgInfo(isEn ? 'Invalid image' : 'تعذر قراءة الصورة');
                  }
                }}
              />
            </label>
            {itemImgInfo && (
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                {itemImgInfo}
              </span>
            )}
          </div>

          {/* Extra Media Links (Photos & Embedded Dish Videos) */}
          <div className="sm:col-span-2 lg:col-span-5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {isEn
                    ? 'Dish Extra Photos & Video Links (Light URL Embeds)'
                    : 'معرض صور وفيديوهات الصنف (روابط خفيفة لا تثقل الموقع)'}
                </span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setItemMediaGallery((prev) => [
                      ...prev,
                      { id: `med_${Date.now()}_${prev.length}`, type: 'image', url: '', aspectPreset: 'auto' },
                    ])
                  }
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-200"
                >
                  + {isEn ? 'Photo URL' : 'رابط صورة'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setItemMediaGallery((prev) => [
                      ...prev,
                      { id: `med_${Date.now()}_${prev.length}`, type: 'video', url: '', aspectPreset: 'auto' },
                    ])
                  }
                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold"
                >
                  + {isEn ? 'Video Link' : 'رابط فيديو'}
                </button>
              </div>
            </div>
            {itemMediaGallery.map((entry, mIdx) => (
              <div key={entry.id} className="grid grid-cols-12 gap-2 items-center">
                <select
                  value={entry.type}
                  onChange={(e) =>
                    setItemMediaGallery((prev) =>
                      prev.map((m, i) =>
                        i === mIdx ? { ...m, type: e.target.value as 'image' | 'video' } : m,
                      ),
                    )
                  }
                  className="col-span-3 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="image">{isEn ? 'Photo' : 'صورة'}</option>
                  <option value="video">{isEn ? 'Video' : 'فيديو'}</option>
                </select>
                <input
                  type="text"
                  dir="ltr"
                  value={entry.url}
                  onChange={(e) =>
                    setItemMediaGallery((prev) =>
                      prev.map((m, i) => (i === mIdx ? { ...m, url: e.target.value } : m)),
                    )
                  }
                  placeholder={entry.type === 'video' ? 'YouTube / TikTok / Facebook / MP4' : 'https://...'}
                  className="col-span-6 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                />
                <select
                  value={entry.aspectPreset || 'auto'}
                  onChange={(e) =>
                    setItemMediaGallery((prev) =>
                      prev.map((m, i) =>
                        i === mIdx
                          ? { ...m, aspectPreset: e.target.value as MediaAspectPreset }
                          : m,
                      ),
                    )
                  }
                  className="col-span-2 px-1.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="auto">Auto</option>
                  <option value="16:9">16:9</option>
                  <option value="9:16">9:16</option>
                  <option value="4:5">4:5</option>
                  <option value="1:1">1:1</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setItemMediaGallery((prev) => prev.filter((_, i) => i !== mIdx))
                  }
                  className="col-span-1 text-rose-500 flex justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </form>
      )}

      {/* Draggable Category Filter & Order Bar */}
      <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          {isEn
            ? 'Categories Order (Drag & Drop or arrows to reorder how customers browse categories):'
            : 'ترتيب التصنيفات (اسحب وأفلت أو استخدم الأسهم لتغيير ترتيب ظهور الأقسام للعميل):'}
        </div>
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
          {categories.map((cat, idx) => (
            <div
              key={cat.id}
              draggable
              onDragStart={() => setDragCatId(cat.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragCatId) {
                  handleMoveCategory(dragCatId, cat.id);
                  setDragCatId(null);
                }
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-lg border transition-colors cursor-grab active:cursor-grabbing ${
                selectedCat === cat.id
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-slate-950'
                  : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950'
              }`}
            >
              <GripVertical className="w-3.5 h-3.5 opacity-60 shrink-0" />
              {cat.imageUrl && (
                <img
                  src={cat.imageUrl}
                  alt={isEn ? cat.nameEn : cat.nameAr}
                  className="w-5 h-5 rounded object-cover shrink-0 border border-black/10"
                />
              )}
              <button
                type="button"
                onClick={() => setSelectedCat(cat.id)}
                className="px-1 font-semibold"
              >
                {isEn ? cat.nameEn : cat.nameAr}
              </button>
              <button
                type="button"
                onClick={() => openEditCategoryModal(cat)}
                className="p-0.5 opacity-75 hover:opacity-100 hover:text-amber-500"
                title={isEn ? 'Edit Category & Image' : 'تعديل التصنيف والصورة'}
              >
                <Pencil className="w-3 h-3" />
              </button>
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => handleMoveCategoryByStep(cat.id, -1)}
                className="p-0.5 opacity-70 hover:opacity-100 disabled:opacity-25"
                title={isEn ? 'Move Earlier' : 'تقديم'}
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                disabled={idx === categories.length - 1}
                onClick={() => handleMoveCategoryByStep(cat.id, 1)}
                className="p-0.5 opacity-70 hover:opacity-100 disabled:opacity-25"
                title={isEn ? 'Move Later' : 'تأخير'}
              >
                <ArrowDown className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Items Table (Drag & Drop + Pause vs Hide separation) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3 py-3 text-start font-medium">{isEn ? 'Order' : 'ترتيب'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Dish' : 'الصنف'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Station Routing' : 'توجيه القسم'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Price' : 'السعر'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Status' : 'التوفر والظهور'}</th>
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
                const isHidden = Boolean(item.isHidden);
                const catSiblings = menuItems.filter((m) => m.categoryId === item.categoryId);
                const posInCat = catSiblings.findIndex((m) => m.id === item.id);

                return (
                <tr
                  key={item.id}
                  draggable
                  onDragStart={() => setDragItemId(item.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragItemId && dragItemId !== item.id) {
                      const dragged = menuItems.find((m) => m.id === dragItemId);
                      if (dragged && dragged.categoryId === item.categoryId) {
                        handleReorderCategoryItems(item.categoryId, dragItemId, item.id);
                      }
                    }
                    setDragItemId(null);
                  }}
                  className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${isHidden ? 'opacity-65' : ''}`}
                >
                  <td className="px-3 py-3 whitespace-nowrap">
                    <div className="inline-flex items-center gap-1 text-slate-400">
                      <GripVertical className="w-4 h-4 cursor-grab" />
                      <button
                        type="button"
                        disabled={posInCat <= 0}
                        onClick={() => handleMoveItemByStep(item, -1)}
                        className="p-0.5 hover:text-amber-500 disabled:opacity-25"
                        title={isEn ? 'Move Up' : 'لأعلى'}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={posInCat >= catSiblings.length - 1}
                        onClick={() => handleMoveItemByStep(item, 1)}
                        className="p-0.5 hover:text-amber-500 disabled:opacity-25"
                        title={isEn ? 'Move Down' : 'لأسفل'}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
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
                    <div>
                      {item.originalPrice && item.originalPrice > item.basePrice && (
                        <span className="line-through text-slate-400 text-[11px] me-1.5">
                          {item.originalPrice.toFixed(0)}
                        </span>
                      )}
                      <span>
                        {item.basePrice.toFixed(2)} {activeRestaurant.currency}
                      </span>
                    </div>
                    {(item.dailyDealActive || (item.offerKind && item.offerKind !== 'none')) && (
                      <div className="text-[10px] font-sans font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                        {isEn
                          ? item.offerLabelEn || (item.offerKind === 'bogo' ? 'Buy 1 Get 1' : 'Daily Deal')
                          : item.offerLabelAr || (item.offerKind === 'bogo' ? '١ + ١ مجاناً' : 'عرض خاص')}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 space-y-0.5">
                    <div
                      className={`font-semibold ${
                        effectivelyAvailable
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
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
                            ? 'Paused (Out of Stock)'
                            : 'متوقف مؤقتاً'}
                    </div>
                    {isHidden && (
                      <div className="text-[11px] font-bold text-rose-500">
                        {isEn ? 'Hidden from Customers' : 'مخفي تماماً عن العملاء'}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-end">
                    <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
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
                        className="px-2.5 py-1.5 rounded-lg border border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 disabled:opacity-45 inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        {effectivelyAvailable ? (
                          <PauseCircle className="w-3.5 h-3.5" />
                        ) : (
                          <PlayCircle className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {scopedBranch
                            ? disabledInScopedBranch
                              ? isEn
                                ? 'Resume Branch'
                                : 'تشغيل بالفرع'
                              : isEn
                                ? 'Pause Branch'
                                : 'إيقاف بالفرع'
                            : item.isAvailable
                              ? isEn
                                ? 'Pause'
                                : 'إيقاف مؤقت'
                              : isEn
                                ? 'Resume'
                                : 'تشغيل'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleItemHidden(item.id)}
                        className={`px-2.5 py-1.5 rounded-lg border inline-flex items-center gap-1 whitespace-nowrap ${
                          isHidden
                            ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10'
                            : 'border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10'
                        }`}
                      >
                        {isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>
                          {isHidden
                            ? isEn
                              ? 'Unhide'
                              : 'إظهار'
                            : isEn
                              ? 'Hide'
                              : 'إخفاء'}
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

            {/* Edit Dish Before/After Price & Offer Tag */}
            <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-2.5">
              <div className="font-bold text-amber-800 dark:text-amber-300">
                {isEn ? 'Dish Offer & Before/After Pricing' : 'عرض الصنف والسعر قبل وبعد الخصم'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Original Price (Before)' : 'السعر قبل الخصم'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editOriginalPrice}
                    onChange={(e) => setEditOriginalPrice(e.target.value)}
                    placeholder="240"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Offer Kind' : 'نوع العرض'}
                  </label>
                  <select
                    value={editOfferKind}
                    onChange={(e) => setEditOfferKind(e.target.value as NonNullable<MenuItem['offerKind']>)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="none">{isEn ? 'No Offer' : 'بدون عرض'}</option>
                    <option value="percent">{isEn ? '% Discount' : 'خصم نسبة %'}</option>
                    <option value="fixed">{isEn ? 'Fixed Cut' : 'سعر قبل وبعد'}</option>
                    <option value="bogo">{isEn ? 'Buy 1 Get 1' : 'اشترِ ١ واحصل على ١'}</option>
                    <option value="daily_special">{isEn ? 'Daily Special' : 'عرض اليوم الخاص'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Badge' : 'الوسام'}
                  </label>
                  <select
                    value={editBadge}
                    onChange={(e) => setEditBadge(e.target.value as MenuItem['badge'])}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="none">{isEn ? 'None' : 'بدون'}</option>
                    <option value="best_seller">{isEn ? 'Best Seller' : 'الأكثر مبيعاً'}</option>
                    <option value="chef_choice">{isEn ? 'Chef Choice' : 'ترشيح الشيف'}</option>
                    <option value="new">{isEn ? 'New' : 'جديد'}</option>
                    <option value="bogo">{isEn ? '1+1 Offer' : '١+١'}</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                <input
                  type="text"
                  value={editOfferLabelAr}
                  onChange={(e) => setEditOfferLabelAr(e.target.value)}
                  placeholder={isEn ? 'Offer label (AR)' : 'شارة العرض بالعربية...'}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={editOfferLabelEn}
                  onChange={(e) => setEditOfferLabelEn(e.target.value)}
                  placeholder="Offer label (EN)"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <label className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={editDailyDealActive}
                    onChange={(e) => setEditDailyDealActive(e.target.checked)}
                    className="accent-amber-500"
                  />
                  <span>{isEn ? 'Pin as Daily Deal' : 'تفعيل كعرض اليوم'}</span>
                </label>
              </div>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Dish Image (Upload Compressed or URL)' : 'صورة الصنف (رفع مضغوط أو رابط)'}
                </label>
                {editImgInfo && (
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {editImgInfo}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {editImageUrl && (
                  <img
                    src={editImageUrl}
                    alt={editNameAr || 'Dish'}
                    className="w-12 h-12 rounded-lg object-cover border border-slate-300 dark:border-slate-700 shrink-0"
                  />
                )}
                <input
                  type="text"
                  dir="ltr"
                  value={editImageUrl}
                  onChange={(e) => {
                    setEditImageUrl(e.target.value);
                    setEditImgInfo('');
                  }}
                  placeholder="https://..."
                  className="flex-1 min-w-[160px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
                <label className="px-3 py-2 rounded-lg bg-amber-500 text-slate-950 font-bold cursor-pointer inline-flex items-center gap-1.5 hover:opacity-90">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Upload' : 'رفع صورة'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        const uploaded = await uploadImageToSupabaseStorage(file, {
                          folder: 'menu-items',
                          restaurantId: activeRestaurant.id,
                          maxDimension: 800,
                          quality: 0.82,
                        });
                        setEditImageUrl(uploaded.url);
                        setEditImgInfo(
                          uploaded.usedCloudStorage
                            ? isEn
                              ? 'Saved to Cloud Storage'
                              : 'تم الحفظ في Storage'
                            : isEn
                              ? 'Uploaded'
                              : 'تم الرفع',
                        );
                      } catch {
                        setEditImgInfo(isEn ? 'Invalid image' : 'تعذر قراءة الصورة');
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            {/* Dish Multi-Media Gallery Editor (Photos & Video Links) */}
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                  <Film className="w-3.5 h-3.5 text-amber-500" />
                  <span>
                    {isEn
                      ? 'Multi-Media Gallery (Extra Photos & Video Links)'
                      : 'معرض الصنف متعدد الوسائط (صور وفيديوهات للطبق)'}
                  </span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setEditMediaGallery((prev) => [
                        ...prev,
                        { id: `med_${Date.now()}_${prev.length}`, type: 'image', url: '', aspectPreset: 'auto' },
                      ])
                    }
                    className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-bold"
                  >
                    + {isEn ? 'Photo' : 'صورة'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEditMediaGallery((prev) => [
                        ...prev,
                        { id: `med_${Date.now()}_${prev.length}`, type: 'video', url: '', aspectPreset: 'auto' },
                      ])
                    }
                    className="px-2 py-1 rounded bg-amber-500 text-slate-950 font-bold"
                  >
                    + {isEn ? 'Video Link' : 'فيديو'}
                  </button>
                </div>
              </div>

              {editMediaGallery.length === 0 ? (
                <div className="text-[11px] text-slate-500">
                  {isEn
                    ? 'Add YouTube/TikTok/Facebook video links or extra photo links so guests can flip through them directly on the dish card.'
                    : 'أضف روابط صور إضافية أو روابط فيديو (يوتيوب / تيك توك / فيسبوك / MP4) ليقلب الضيف بينها داخل نفس بطاقة الصنف.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {editMediaGallery.map((entry, mIdx) => (
                    <div key={entry.id} className="grid grid-cols-12 gap-1.5 items-center">
                      <select
                        value={entry.type}
                        onChange={(e) =>
                          setEditMediaGallery((prev) =>
                            prev.map((m, i) =>
                              i === mIdx ? { ...m, type: e.target.value as 'image' | 'video' } : m,
                            ),
                          )
                        }
                        className="col-span-3 px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="image">{isEn ? 'Photo' : 'صورة'}</option>
                        <option value="video">{isEn ? 'Video' : 'فيديو'}</option>
                      </select>
                      <input
                        type="text"
                        dir="ltr"
                        value={entry.url}
                        onChange={(e) =>
                          setEditMediaGallery((prev) =>
                            prev.map((m, i) => (i === mIdx ? { ...m, url: e.target.value } : m)),
                          )
                        }
                        placeholder={entry.type === 'video' ? 'YouTube / TikTok / FB / MP4' : 'https://...'}
                        className="col-span-6 px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                      />
                      <select
                        value={entry.aspectPreset || 'auto'}
                        onChange={(e) =>
                          setEditMediaGallery((prev) =>
                            prev.map((m, i) =>
                              i === mIdx
                                ? { ...m, aspectPreset: e.target.value as MediaAspectPreset }
                                : m,
                            ),
                          )
                        }
                        className="col-span-2 px-1 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="auto">Auto</option>
                        <option value="16:9">16:9</option>
                        <option value="9:16">9:16</option>
                        <option value="4:5">4:5</option>
                        <option value="1:1">1:1</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setEditMediaGallery((prev) => prev.filter((_, i) => i !== mIdx))
                        }
                        className="col-span-1 text-rose-500 flex justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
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

      {/* Edit Category Modal (Name, Station & Thumbnail Image) */}
      {editingCat && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setEditingCat(null)}
        >
          <form
            onSubmit={handleSaveEditCategory}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isEn ? 'Edit Category & Thumbnail' : 'تعديل التصنيف وصورة القسم'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCat(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-slate-500 mb-1">
                  {isEn ? 'Category Name (AR)' : 'اسم القسم بالعربية'}
                </label>
                <input
                  type="text"
                  required
                  value={editCatNameAr}
                  onChange={(e) => setEditCatNameAr(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">
                  {isEn ? 'Category Name (EN)' : 'اسم القسم بالإنجليزية'}
                </label>
                <input
                  type="text"
                  value={editCatNameEn}
                  onChange={(e) => setEditCatNameEn(e.target.value)}
                  dir="ltr"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">
                  {isEn ? 'Default Station' : 'قسم التحضير الافتراضي'}
                </label>
                <select
                  value={editCatStationKey}
                  onChange={(e) => setEditCatStationKey(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  {stations.map((s) => (
                    <option key={s.id} value={s.stationKey}>
                      {isEn ? s.nameEn : s.nameAr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Category Thumbnail' : 'الصورة المصغرة للقسم'}
                  </span>
                  {editCatImgInfo && (
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {editCatImgInfo}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {editCatImageUrl && (
                    <img
                      src={editCatImageUrl}
                      alt={editCatNameAr}
                      className="w-11 h-11 rounded-lg object-cover border border-slate-300 dark:border-slate-700 shrink-0"
                    />
                  )}
                  <input
                    type="text"
                    dir="ltr"
                    value={editCatImageUrl}
                    onChange={(e) => {
                      setEditCatImageUrl(e.target.value);
                      setEditCatImgInfo('');
                    }}
                    placeholder="https://..."
                    className="flex-1 min-w-[140px] px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                  <label className="px-3 py-2 rounded-lg bg-amber-500 text-slate-950 font-bold cursor-pointer inline-flex items-center gap-1 hover:opacity-90">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Upload' : 'رفع'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const uploaded = await uploadImageToSupabaseStorage(file, {
                            folder: 'categories',
                            restaurantId: activeRestaurant.id,
                            maxDimension: 512,
                            quality: 0.8,
                          });
                          setEditCatImageUrl(uploaded.url);
                          setEditCatImgInfo(
                            uploaded.usedCloudStorage
                              ? isEn
                                ? 'Saved to Cloud Storage'
                                : 'تم الحفظ في Storage'
                              : isEn
                                ? 'Uploaded'
                                : 'تم الرفع',
                          );
                        } catch {
                          setEditCatImgInfo(isEn ? 'Invalid image' : 'تعذر قراءة الصورة');
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditingCat(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
              >
                {isEn ? 'Save Category' : 'حفظ التعديلات'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Full Customer Preview Modal (Draft Preview before Publishing) */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex flex-col">
          <div className="px-4 sm:px-6 py-3 bg-slate-900 border-b border-slate-800 text-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Eye className="w-4 h-4 text-amber-400" />
              <span>
                {isEn
                  ? 'Live Customer View Preview (Draft)'
                  : 'معاينة شكل المنيو كما سيظهر للعميل (شاملة المسودة الحالية)'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {hasUnpublishedMenuChanges && (
                <button
                  type="button"
                  onClick={() => {
                    publishMenuChanges();
                    setShowPreviewModal(false);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Publish Live Now' : 'اعتماد ونشر للعملاء الآن'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-semibold hover:bg-slate-800 flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>{isEn ? 'Close Preview' : 'إغلاق المعاينة'}</span>
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-950">
            <PublicQrMenuView previewMode />
          </div>
        </div>
      )}
    </div>
  );
}
