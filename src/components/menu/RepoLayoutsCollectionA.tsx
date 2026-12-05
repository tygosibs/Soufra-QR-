import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  BellRing,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Flame,
  Grid3X3,
  Layers,
  MapPin,
  Menu as MenuIcon,
  MessageCircle,
  Phone,
  RotateCw,
  Search,
  Sparkles,
  Users,
  UtensilsCrossed,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DishWebGLStage } from './DishWebGLStage';
import { BorderBeam, ShimmerHighlight } from './MagicPrimitives';
import { DishBeforeAfterPrice, DishOfferTag } from './DishOfferBadge';
import { DishMediaViewer } from './DishMediaViewer';
import { getMenuPreviewImage } from '../../data/menuPreviewAssets';
import { ItemSize, MenuItem } from '../../types/soufra';
import {
  FavHeartButton,
  formatMoney,
  getCoverImage,
  getRepoGridColsClass,
  getRestAddress,
  getRestHours,
  getRestPhone,
  RepoQtyControl,
  RepoRendererProps,
} from './RepoRenderersShared';

export const RepoLayoutsCollectionA: React.FC<RepoRendererProps> = ({
  layoutType,
  restaurant,
  categories,
  items,
  allItems,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  getQty,
  onQuickAdd,
  onQuickAddVariant,
  onQuickDecrement,
  onOpenCustomize,
  favoriteIds,
  onToggleFavorite,
  isEn,
  isRtl,
  displayMode = 'animated',
}) => {
  const isAr = !isEn;
  const isAnimated = displayMode !== 'static';
  const showBeams = isAnimated && layoutType === 'neon-cyber-grid';
  const phone = getRestPhone(restaurant);
  const address = getRestAddress(restaurant, isEn);
  const hours = getRestHours(restaurant, isEn);
  const coverImg = getCoverImage(restaurant, allItems, 'hero');

  // Local interactive states for specific layouts
  const [storyIndex, setStoryIndex] = useState<number | null>(null);
  const [gateEntered, setGateEntered] = useState(false);
  const [bottomDrawerOpen, setBottomDrawerOpen] = useState(false);
  const [expandedCatIds, setExpandedCatIds] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    categories.slice(0, 2).forEach((c) => {
      init[c.id] = true;
    });
    return init;
  });
  const [commandModalOpen, setCommandModalOpen] = useState(false);
  const [activeFilterTag, setActiveFilterTag] = useState<'all' | 'featured' | 'spicy' | 'deal'>('all');
  const [serviceMsg, setServiceMsg] = useState<string | null>(null);
  const [copiedPromo, setCopiedPromo] = useState(false);
  const [inlineSizes, setInlineSizes] = useState<Record<string, ItemSize>>({});
  const [reserveName, setReserveName] = useState('');
  const [reserveGuests, setReserveGuests] = useState('4');
  const [reserveTime, setReserveTime] = useState('20:30');
  const [reserveConfirmed, setReserveConfirmed] = useState(false);

  // AR Spatial 3D Stage
  const [stageItemId, setStageItemId] = useState<string>(items[0]?.id ?? allItems[0]?.id ?? '');
  const [stageEngine, setStageEngine] = useState<'webgl' | 'ar-card'>('webgl');
  const [stageAngle, setStageAngle] = useState<number>(12);
  const [stageZoom, setStageZoom] = useState<boolean>(false);
  const [showArGrid, setShowArGrid] = useState<boolean>(true);

  const displayedItems = useMemo(() => {
    return items.filter((item) => {
      if (activeFilterTag === 'featured' && item.badge === 'none') return false;
      if (activeFilterTag === 'spicy' && !item.isSpicy) return false;
      if (
        activeFilterTag === 'deal' &&
        !(item.dailyDealActive || (item.originalPrice && item.originalPrice > item.basePrice))
      ) {
        return false;
      }
      return true;
    });
  }, [items, activeFilterTag]);

  const pageStyle: React.CSSProperties = {
    backgroundColor: 'var(--color-base-100, var(--soufra-bg))',
    color: 'var(--color-base-content, var(--soufra-heading))',
  };

  const surfaceStyle: React.CSSProperties = {
    backgroundColor: 'var(--color-base-200, var(--soufra-card))',
    borderColor: 'var(--color-base-300, var(--soufra-border))',
    borderRadius: 'var(--radius-box, var(--soufra-radius, 14px))',
  };

  const primaryBtnStyle: React.CSSProperties = {
    backgroundColor: 'var(--color-primary, var(--soufra-accent))',
    color: 'var(--color-primary-content, #FFFFFF)',
    borderRadius: 'var(--radius-btn, 10px)',
  };

  const inactiveTabStyle: React.CSSProperties = {
    backgroundColor: 'var(--color-base-100, var(--soufra-bg))',
    color: 'var(--color-base-content, var(--soufra-heading))',
    border: '1px solid var(--color-base-300, var(--soufra-border))',
    borderRadius: 'var(--radius-btn, 10px)',
  };

  const SearchBox = (
    <div className="relative w-full sm:w-60">
      <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 opacity-50" />
      <input
        type="search"
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder={isAr ? 'ابحث في الأصناف...' : 'Search dishes...'}
        className="w-full border py-2 ps-9 pe-3 text-xs focus:outline-none"
        style={{
          backgroundColor: 'var(--color-base-100, var(--soufra-bg))',
          borderColor: 'var(--color-base-300, var(--soufra-border))',
          borderRadius: 'var(--radius-btn, 10px)',
        }}
      />
    </div>
  );

  const CategoryTabs = (
    <div className="flex items-center gap-2 overflow-x-auto overscroll-x-contain pb-1 no-scrollbar">
      <button
        type="button"
        onClick={() => onSelectCategory('all')}
        className="shrink-0 px-3.5 py-2 text-xs font-bold whitespace-nowrap transition"
        style={selectedCategory === 'all' ? primaryBtnStyle : inactiveTabStyle}
      >
        {isAr ? 'كل الأقسام' : 'All'}
      </button>
      {categories.map((cat) => (
        <button
          key={cat.id}
          type="button"
          onClick={() => onSelectCategory(cat.id)}
          className="shrink-0 px-3.5 py-2 text-xs font-bold whitespace-nowrap transition"
          style={selectedCategory === cat.id ? primaryBtnStyle : inactiveTabStyle}
        >
          {isAr ? cat.nameAr : cat.nameEn}
        </button>
      ))}
    </div>
  );

  // =========================================================================
  // 1. AR SPATIAL 3D TURNTABLE (ar-spatial-3d)
  // =========================================================================
  if (layoutType === 'ar-spatial-3d') {
    const stageItem =
      allItems.find((i) => i.id === stageItemId) ?? displayedItems[0] ?? allItems[0];

    return (
      <div className="min-h-full overflow-x-hidden" style={pageStyle}>
        {stageItem && (
          <section
            className="border-b px-4 py-6 sm:px-6 sm:py-8"
            style={{
              backgroundColor: 'var(--color-base-200, var(--soufra-card))',
              borderColor: 'var(--color-base-300, var(--soufra-border))',
            }}
          >
            <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-6 lg:grid-cols-12">
              <div className="space-y-2.5 lg:col-span-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold opacity-75">
                    {isAr ? 'وضع المعاينة الثلاثية:' : '3D Inspection Engine:'}
                  </span>
                  <div
                    className="inline-flex rounded-lg border p-0.5"
                    style={{
                      borderColor: 'var(--color-base-300, var(--soufra-border))',
                      backgroundColor: 'var(--color-base-100, var(--soufra-bg))',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setStageEngine('webgl')}
                      className="rounded-md px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap"
                      style={stageEngine === 'webgl' ? primaryBtnStyle : undefined}
                    >
                      {isAr ? 'مجسم 3D WebGL' : '3D WebGL Model'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStageEngine('ar-card')}
                      className="rounded-md px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap"
                      style={stageEngine === 'ar-card' ? primaryBtnStyle : undefined}
                    >
                      {isAr ? 'صورة AR 3D' : 'AR Photo Stage'}
                    </button>
                  </div>
                </div>

                {stageEngine === 'webgl' ? (
                  <DishWebGLStage item={stageItem} isEn={isEn} />
                ) : (
                  <div className="perspective-1800">
                    <div
                      className="relative overflow-hidden border p-4 sm:p-6"
                      style={{
                        backgroundColor: 'var(--color-base-100, var(--soufra-bg))',
                        borderColor: 'var(--color-base-300, var(--soufra-border))',
                        borderRadius: 'var(--radius-box, 16px)',
                      }}
                    >
                      {showArGrid && (
                        <div
                          className="pointer-events-none absolute inset-0 opacity-20"
                          style={{
                            backgroundImage:
                              'linear-gradient(to right, var(--color-primary) 1px, transparent 1px), linear-gradient(to bottom, var(--color-primary) 1px, transparent 1px)',
                            backgroundSize: '28px 28px',
                            transform: 'perspective(500px) rotateX(45deg) scale(1.3)',
                          }}
                        />
                      )}
                      <div className="relative z-10 flex flex-col items-center">
                        <div
                          className="w-full max-w-sm overflow-hidden border shadow-2xl transition-transform duration-300 ease-out"
                          style={{
                            borderColor: 'var(--color-primary, var(--soufra-accent))',
                            borderRadius: 'var(--radius-box, 16px)',
                            transform: `rotateX(8deg) rotateY(${stageAngle}deg) scale(${
                              stageZoom ? 1.07 : 1
                            })`,
                          }}
                        >
                          <img
                            src={stageItem.imageUrl || getMenuPreviewImage('pizza')}
                            alt={isAr ? stageItem.nameAr : stageItem.nameEn}
                            referrerPolicy="no-referrer"
                            className="aspect-[4/3] w-full object-cover"
                          />
                        </div>

                        <div className="mt-4 flex w-full max-w-sm flex-wrap items-center justify-between gap-2">
                          <label className="flex flex-1 items-center gap-2 text-xs">
                            <RotateCw
                              className="h-3.5 w-3.5 shrink-0"
                              style={{ color: 'var(--color-primary, var(--soufra-accent))' }}
                            />
                            <input
                              type="range"
                              min={-28}
                              max={28}
                              value={stageAngle}
                              onChange={(e) => setStageAngle(Number(e.target.value))}
                              aria-label="3D Angle"
                              className="w-full accent-amber-500"
                            />
                          </label>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setShowArGrid((g) => !g)}
                              className="inline-flex h-8 w-8 items-center justify-center border text-xs transition"
                              style={
                                showArGrid
                                  ? primaryBtnStyle
                                  : {
                                      borderColor: 'var(--color-base-300, var(--soufra-border))',
                                      borderRadius: 'var(--radius-btn, 8px)',
                                    }
                              }
                              title={isAr ? 'شبكة AR' : 'AR Spatial Grid'}
                            >
                              <Grid3X3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setStageZoom((z) => !z)}
                              className="inline-flex h-8 w-8 items-center justify-center border text-xs transition"
                              style={{
                                borderColor: 'var(--color-base-300, var(--soufra-border))',
                                borderRadius: 'var(--radius-btn, 8px)',
                              }}
                              title={isAr ? 'تكبير 3D' : 'Toggle Zoom'}
                            >
                              {stageZoom ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-4 lg:col-span-6">
                <p
                  className="inline-flex items-center gap-1.5 text-xs font-bold"
                  style={{ color: 'var(--color-accent, var(--soufra-accent))' }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{isAr ? 'معاينة الطبق ثلاثية الأبعاد' : '3D Spatial Dish Stage'}</span>
                </p>
                <h2 className="text-2xl font-black sm:text-3xl">
                  {isAr ? stageItem.nameAr : stageItem.nameEn}
                </h2>
                <p className="text-sm leading-relaxed opacity-75">
                  {isAr ? stageItem.descriptionAr : stageItem.descriptionEn}
                </p>

                <div className="flex flex-wrap items-center gap-4 text-xs opacity-75 tabular-nums">
                  {stageItem.calories && (
                    <span className="inline-flex items-center gap-1">
                      <Flame className="h-3.5 w-3.5" />
                      {stageItem.calories} {isAr ? 'سعرة' : 'kcal'}
                    </span>
                  )}
                  <DishOfferTag item={stageItem} isEn={isEn} accentColor="var(--color-primary, var(--soufra-accent))" compact />
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <DishBeforeAfterPrice
                    item={stageItem}
                    currency={restaurant.currency}
                    accentColor="var(--color-primary, var(--soufra-accent))"
                    sizeClass="text-xl"
                  />
                  <RepoQtyControl
                    item={stageItem}
                    qty={getQty(stageItem.id)}
                    isEn={isEn}
                    onQuickAdd={onQuickAdd}
                    onQuickDecrement={onQuickDecrement}
                    onOpenCustomize={onOpenCustomize}
                  />
                  <button
                    type="button"
                    onClick={() => onOpenCustomize(stageItem)}
                    className="border px-3.5 py-1.5 text-xs font-bold"
                    style={inactiveTabStyle}
                  >
                    {isAr ? 'خيارات وإضافات' : 'Customize'}
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {CategoryTabs}
            {SearchBox}
          </div>

          <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-4`}>
            {displayedItems.map((item) => {
              const onStage = stageItem?.id === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setStageItemId(item.id)}
                  className="theme-surface soufra-tilt-card relative flex cursor-pointer items-center gap-3.5 overflow-hidden border p-3 transition hover:-translate-y-0.5"
                  style={{
                    ...surfaceStyle,
                    borderColor: onStage ? 'var(--color-primary, var(--soufra-accent))' : 'var(--color-base-300, var(--soufra-border))',
                  }}
                >
                  {onStage && <BorderBeam />}
                  <img
                    src={item.imageUrl || getMenuPreviewImage('grill')}
                    alt={isAr ? item.nameAr : item.nameEn}
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-bold">
                      {isAr ? item.nameAr : item.nameEn}
                    </h3>
                    <div className="mt-0.5">
                      <DishBeforeAfterPrice
                        item={item}
                        currency={restaurant.currency}
                        accentColor="var(--color-primary, var(--soufra-accent))"
                        sizeClass="text-xs"
                      />
                    </div>
                  </div>
                  <div onClick={(e) => e.stopPropagation()}>
                    <RepoQtyControl
                      item={item}
                      qty={getQty(item.id)}
                      isEn={isEn}
                      onQuickAdd={onQuickAdd}
                      onQuickDecrement={onQuickDecrement}
                      onOpenCustomize={onOpenCustomize}
                      compact
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // 2. INTERACTIVE STORIES (interactive-stories)
  // =========================================================================
  if (layoutType === 'interactive-stories') {
    const storyItems = (() => {
      const highlighted = allItems.filter(
        (i) => i.badge !== 'none' || i.dailyDealActive
      );
      return highlighted.length > 0 ? highlighted.slice(0, 10) : allItems.slice(0, 8);
    })();
    const activeStory = storyIndex !== null ? storyItems[storyIndex] ?? null : null;

    return (
      <div className="min-h-full overflow-x-hidden" style={pageStyle}>
        {storyItems.length > 0 && (
          <section
            className="border-b px-4 py-4 sm:px-6"
            style={{
              backgroundColor: 'var(--color-base-200, var(--soufra-card))',
              borderColor: 'var(--color-base-300, var(--soufra-border))',
            }}
          >
            <div className="mx-auto max-w-6xl">
              <p className="mb-3 text-xs font-bold opacity-75">
                {isAr ? 'ستوريز الشيف والعروض السريعة ✨' : 'Chef Stories & Highlights ✨'}
              </p>
              <div className="flex items-start gap-4 overflow-x-auto overscroll-x-contain pb-1 no-scrollbar">
                {storyItems.map((story, idx) => {
                  const label = isAr ? story.nameAr : story.nameEn;
                  return (
                    <button
                      key={story.id}
                      type="button"
                      onClick={() => setStoryIndex(idx)}
                      className="group flex w-20 shrink-0 flex-col items-center gap-1.5 text-center"
                    >
                      <div
                        className="rounded-full p-[2.5px] transition-transform duration-200 group-hover:scale-105"
                        style={{
                          background:
                            'linear-gradient(135deg, var(--color-primary, #E11D48), var(--color-accent, #F59E0B))',
                        }}
                      >
                        <div className="h-16 w-16 overflow-hidden rounded-full border-2 border-white bg-zinc-900">
                          <img
                            src={story.imageUrl || getMenuPreviewImage('grill')}
                            alt={label}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      </div>
                      <span className="line-clamp-2 text-[11px] font-semibold leading-tight opacity-85">
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6">
          {CategoryTabs}
          {SearchBox}
        </div>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-5`}>
            {displayedItems.map((item) => {
              const title = isAr ? item.nameAr : item.nameEn;
              const desc = isAr ? item.descriptionAr : item.descriptionEn;
              return (
                <article
                  key={item.id}
                  onClick={() => onOpenCustomize(item)}
                  className="theme-surface soufra-tilt-card rouh-reveal group flex cursor-pointer flex-col overflow-hidden border transition hover:-translate-y-0.5"
                  style={surfaceStyle}
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
                    <div className="absolute top-2.5 end-2.5 z-20">
                      <FavHeartButton
                        itemId={item.id}
                        favoriteIds={favoriteIds}
                        onToggleFavorite={onToggleFavorite}
                        overlay
                      />
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold">{title}</h3>
                        <DishOfferTag item={item} isEn={isEn} accentColor="var(--color-primary, var(--soufra-accent))" compact />
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs opacity-75">{desc}</p>
                    </div>
                    <div
                      className="mt-4 flex items-center justify-between border-t pt-3"
                      style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                    >
                      <DishBeforeAfterPrice
                        item={item}
                        currency={restaurant.currency}
                        accentColor="var(--color-primary, var(--soufra-accent))"
                      />
                      <RepoQtyControl
                        item={item}
                        qty={getQty(item.id)}
                        isEn={isEn}
                        onQuickAdd={onQuickAdd}
                        onQuickDecrement={onQuickDecrement}
                        onOpenCustomize={onOpenCustomize}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </main>

        {activeStory && storyIndex !== null && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-3 backdrop-blur-md"
            onClick={() => setStoryIndex(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="relative flex w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 text-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex gap-1.5 px-3 pt-3">
                {storyItems.map((s, idx) => (
                  <div key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: idx <= storyIndex ? '100%' : '0%',
                        backgroundColor: 'var(--color-primary, #E11D48)',
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <span className="truncate text-xs font-semibold text-zinc-200">
                  {isAr ? restaurant.nameAr : restaurant.nameEn}
                </span>
                <button
                  type="button"
                  onClick={() => setStoryIndex(null)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="relative aspect-[3/4]">
                <DishMediaViewer item={activeStory} isEn={isEn} isRtl={isRtl} variant="modal_hero" />
                <button
                  type="button"
                  onClick={() =>
                    setStoryIndex((storyIndex - 1 + storyItems.length) % storyItems.length)
                  }
                  className="absolute top-1/2 start-2 z-20 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/80"
                >
                  <ChevronLeft className="h-5 w-5 rtl:rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() => setStoryIndex((storyIndex + 1) % storyItems.length)}
                  className="absolute top-1/2 end-2 z-20 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/80"
                >
                  <ChevronRight className="h-5 w-5 rtl:rotate-180" />
                </button>
              </div>
              <div className="space-y-3 bg-zinc-900 p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-bold">
                    {isAr ? activeStory.nameAr : activeStory.nameEn}
                  </h3>
                  <DishBeforeAfterPrice
                    item={activeStory}
                    currency={restaurant.currency}
                    accentColor="var(--color-accent, #FBBF24)"
                  />
                </div>
                <p className="line-clamp-2 text-xs text-zinc-300">
                  {isAr ? activeStory.descriptionAr : activeStory.descriptionEn}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onQuickAdd(activeStory);
                    setStoryIndex(null);
                  }}
                  className="w-full rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95"
                  style={{ backgroundColor: 'var(--color-primary, #E11D48)' }}
                >
                  {isAr ? 'أضف للطلب الآن' : 'Add to Order'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 3. NEON CYBER GRID (neon-cyber-grid)
  // =========================================================================
  if (layoutType === 'neon-cyber-grid') {
    return (
      <div className="min-h-full overflow-x-hidden" style={pageStyle}>
        <section
          className="relative overflow-hidden border-b px-4 py-5 sm:px-6"
          style={{
            backgroundColor: 'var(--color-base-200, var(--soufra-card))',
            borderColor: 'var(--color-base-300, var(--soufra-border))',
          }}
        >
          {isAnimated && <ShimmerHighlight />}
          <div className="relative z-10 mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <div>
              <p
                className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase"
                style={{ color: 'var(--color-accent, var(--soufra-accent))' }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{hours}</span>
              </p>
              <h2 className="mt-0.5 text-xl font-black tracking-tight sm:text-2xl">
                {isAr ? restaurant.nameAr : restaurant.nameEn}
              </h2>
            </div>
            {SearchBox}
          </div>
          <div className="relative z-10 mx-auto mt-4 max-w-6xl">{CategoryTabs}</div>
        </section>

        <main className={`mx-auto ${getRepoGridColsClass(restaurant.menuColumns)} max-w-6xl gap-5 px-4 py-6 sm:px-6`}>
          {displayedItems.map((item) => (
            <article
              key={item.id}
              onClick={() => onOpenCustomize(item)}
              className="theme-surface soufra-tilt-card rouh-reveal group relative flex cursor-pointer flex-col overflow-hidden border transition hover:-translate-y-1"
              style={surfaceStyle}
            >
              {(showBeams || item.badge !== 'none') && <BorderBeam />}
              <div className="relative aspect-[4/3] overflow-hidden">
                <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
              </div>
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold">
                      {isAr ? item.nameAr : item.nameEn}
                    </h3>
                    <FavHeartButton
                      itemId={item.id}
                      favoriteIds={favoriteIds}
                      onToggleFavorite={onToggleFavorite}
                    />
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs opacity-70">
                    {isAr ? item.descriptionAr : item.descriptionEn}
                  </p>
                </div>
                <div
                  className="mt-4 flex items-center justify-between border-t pt-3"
                  style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                >
                  <DishBeforeAfterPrice
                    item={item}
                    currency={restaurant.currency}
                    accentColor="var(--color-primary, var(--soufra-accent))"
                  />
                  <RepoQtyControl
                    item={item}
                    qty={getQty(item.id)}
                    isEn={isEn}
                    onQuickAdd={onQuickAdd}
                    onQuickDecrement={onQuickDecrement}
                    onOpenCustomize={onOpenCustomize}
                  />
                </div>
              </div>
            </article>
          ))}
        </main>
      </div>
    );
  }

  // =========================================================================
  // 4. SPLIT SIDEBAR MENU (split-sidebar-menu)
  // =========================================================================
  if (layoutType === 'split-sidebar-menu') {
    return (
      <div className="min-h-full overflow-x-hidden" style={pageStyle}>
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 md:grid-cols-12">
          <aside className="md:col-span-3 space-y-3">
            {SearchBox}
            <div className="flex gap-2 overflow-x-auto overscroll-x-contain pb-2 no-scrollbar md:sticky md:top-20 md:flex-col md:overflow-visible">
              <button
                type="button"
                onClick={() => onSelectCategory('all')}
                className="flex shrink-0 items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-bold whitespace-nowrap transition"
                style={selectedCategory === 'all' ? primaryBtnStyle : inactiveTabStyle}
              >
                <span>{isAr ? 'كل الأقسام' : 'All Menu'}</span>
                <span className="tabular-nums opacity-75">{allItems.length}</span>
              </button>
              {categories.map((cat) => {
                const count = allItems.filter((i) => i.categoryId === cat.id).length;
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className="flex shrink-0 items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap transition"
                    style={active ? primaryBtnStyle : inactiveTabStyle}
                  >
                    <span className="truncate">{isAr ? cat.nameAr : cat.nameEn}</span>
                    <span className="tabular-nums opacity-75">{count}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          <main className="space-y-5 md:col-span-9">
            <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-4`}>
              {displayedItems.map((item) => (
                <article
                  key={item.id}
                  onClick={() => onOpenCustomize(item)}
                  className="theme-surface soufra-tilt-card rouh-reveal relative flex cursor-pointer flex-col overflow-hidden border transition hover:-translate-y-0.5"
                  style={surfaceStyle}
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <div>
                      <h3 className="text-sm font-bold leading-snug">
                        {isAr ? item.nameAr : item.nameEn}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-[11px] opacity-70">
                        {isAr ? item.descriptionAr : item.descriptionEn}
                      </p>
                    </div>
                    <div
                      className="mt-3 flex items-center justify-between border-t pt-2.5"
                      style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                    >
                      <DishBeforeAfterPrice
                        item={item}
                        currency={restaurant.currency}
                        accentColor="var(--color-primary, var(--soufra-accent))"
                        sizeClass="text-xs"
                      />
                      <RepoQtyControl
                        item={item}
                        qty={getQty(item.id)}
                        isEn={isEn}
                        onQuickAdd={onQuickAdd}
                        onQuickDecrement={onQuickDecrement}
                        onOpenCustomize={onOpenCustomize}
                        compact
                      />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </main>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 5. TASTING TIMELINE (tasting-timeline)
  // =========================================================================
  if (layoutType === 'tasting-timeline') {
    const groups = categories
      .map((cat) => ({
        category: cat,
        catItems: displayedItems.filter((i) => i.categoryId === cat.id),
      }))
      .filter((g) => g.catItems.length > 0);

    return (
      <div className="min-h-full overflow-x-hidden" style={pageStyle}>
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6">
          <p className="text-xs font-semibold opacity-75">
            <MapPin className="me-1 inline h-3.5 w-3.5" />
            {address}
          </p>
          {SearchBox}
        </div>
        <main className="mx-auto max-w-4xl px-5 py-8 sm:px-6">
          <div
            className="relative space-y-8 border-s-2 ps-6 sm:ps-8"
            style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
          >
            {groups.map(({ category, catItems }, stepIdx) => (
              <section key={category.id} className="relative space-y-4">
                <span
                  className="absolute -start-[35px] top-0 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold sm:-start-[43px]"
                  style={primaryBtnStyle}
                >
                  {stepIdx + 1}
                </span>
                <div className="flex items-baseline justify-between">
                  <h2 className="text-lg font-extrabold">
                    {isAr ? category.nameAr : category.nameEn}
                  </h2>
                  <span className="text-xs opacity-60 tabular-nums">{catItems.length}</span>
                </div>
                <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-3.5`}>
                  {catItems.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => onOpenCustomize(item)}
                      className="theme-surface flex cursor-pointer items-center gap-3 border p-3 transition hover:-translate-y-0.5"
                      style={surfaceStyle}
                    >
                      <img
                        src={item.imageUrl || getMenuPreviewImage('grill')}
                        alt={isAr ? item.nameAr : item.nameEn}
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-bold">
                          {isAr ? item.nameAr : item.nameEn}
                        </h3>
                        <p className="mt-0.5 line-clamp-1 text-[11px] opacity-65">
                          {isAr ? item.descriptionAr : item.descriptionEn}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <DishBeforeAfterPrice
                            item={item}
                            currency={restaurant.currency}
                            accentColor="var(--color-primary, var(--soufra-accent))"
                            sizeClass="text-xs"
                          />
                          <RepoQtyControl
                            item={item}
                            qty={getQty(item.id)}
                            isEn={isEn}
                            onQuickAdd={onQuickAdd}
                            onQuickDecrement={onQuickDecrement}
                            onOpenCustomize={onOpenCustomize}
                            compact
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // 6. WELCOME COVER GATE & ARCH CARDS (street-grill)
  // =========================================================================
  if (layoutType === 'street-grill') {
    const cleanWhatsapp = phone.replace(/[^\d]/g, '');
    if (!gateEntered) {
      return (
        <div
          className="relative flex min-h-[70dvh] flex-col items-center justify-center overflow-hidden px-5 py-12 text-center"
          style={pageStyle}
        >
          <img
            src={coverImg}
            alt={isAr ? restaurant.nameAr : restaurant.nameEn}
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/60 via-black/40 to-black/80" />
          <div
            className="relative z-10 w-full max-w-lg space-y-5 border p-7 shadow-2xl backdrop-blur-md sm:p-10"
            style={{
              ...surfaceStyle,
              borderColor: 'var(--color-primary, var(--soufra-accent))',
            }}
          >
            <div
              className="mx-auto h-24 w-24 overflow-hidden rounded-t-full rounded-b-xl border-2 p-1"
              style={{ borderColor: 'var(--color-primary, var(--soufra-accent))' }}
            >
              <img
                src={restaurant.logoUrl || getMenuPreviewImage('grill')}
                alt={isAr ? restaurant.nameAr : restaurant.nameEn}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-t-full rounded-b-lg object-cover"
              />
            </div>
            <div className="space-y-2">
              <p
                className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase"
                style={{ color: 'var(--color-accent, var(--soufra-accent))' }}
              >
                <Flame className="h-3.5 w-3.5" />
                <span>{hours}</span>
              </p>
              <h2 className="text-3xl font-black sm:text-4xl">
                {isAr ? restaurant.nameAr : restaurant.nameEn}
              </h2>
              <p className="text-sm opacity-75">
                {isAr ? restaurant.taglineAr : restaurant.taglineEn}
              </p>
              <p className="text-xs opacity-60">
                <MapPin className="me-1 inline h-3.5 w-3.5" />
                {address}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setGateEntered(true)}
              className="flex w-full items-center justify-center gap-2 py-3.5 text-sm font-black shadow-lg transition hover:scale-[1.01] hover:opacity-95"
              style={primaryBtnStyle}
            >
              <UtensilsCrossed className="h-4 w-4" />
              <span>
                {isAr
                  ? `تصفح المنيو الكامل (${allItems.length} صنف)`
                  : `Open Full Menu (${allItems.length} Items)`}
              </span>
            </button>
            {cleanWhatsapp && (
              <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
                <a
                  href={`tel:${phone}`}
                  className="inline-flex items-center justify-center gap-1.5 border py-2 font-semibold"
                  style={inactiveTabStyle}
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>{isAr ? 'اتصال' : 'Call'}</span>
                </a>
                <a
                  href={`https://wa.me/${cleanWhatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 border py-2 font-semibold"
                  style={inactiveTabStyle}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
                </a>
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-full overflow-x-hidden" style={pageStyle}>
        <div
          className="border-b px-4 py-4 sm:px-6"
          style={{
            backgroundColor: 'var(--color-base-200, var(--soufra-card))',
            borderColor: 'var(--color-base-300, var(--soufra-border))',
          }}
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setGateEntered(false)}
              className="border px-3 py-1.5 text-xs font-bold"
              style={inactiveTabStyle}
            >
              {isAr ? '‹ بوابة الغلاف' : '‹ Cover Gate'}
            </button>
            {SearchBox}
          </div>
          <div className="mx-auto mt-3 max-w-6xl">{CategoryTabs}</div>
        </div>

        <main className={`mx-auto ${getRepoGridColsClass(restaurant.menuColumns)} max-w-6xl gap-6 px-4 py-7 sm:px-6`}>
          {displayedItems.map((item) => (
            <div
              key={item.id}
              onClick={() => onOpenCustomize(item)}
              className="theme-surface soufra-tilt-card group flex cursor-pointer flex-col overflow-hidden border p-4 transition hover:-translate-y-0.5"
              style={surfaceStyle}
            >
              <div
                className="aspect-[4/3] overflow-hidden rounded-t-full rounded-b-xl border"
                style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
              >
                <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
              </div>
              <div className="mt-4 flex flex-1 flex-col justify-between text-center">
                <div>
                  <h3 className="text-base font-extrabold">{isAr ? item.nameAr : item.nameEn}</h3>
                  <p className="mt-1 line-clamp-2 text-xs opacity-70">
                    {isAr ? item.descriptionAr : item.descriptionEn}
                  </p>
                </div>
                <div
                  className="mt-4 flex items-center justify-between border-t pt-3"
                  style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                >
                  <DishBeforeAfterPrice
                    item={item}
                    currency={restaurant.currency}
                    accentColor="var(--color-primary, var(--soufra-accent))"
                  />
                  <RepoQtyControl
                    item={item}
                    qty={getQty(item.id)}
                    isEn={isEn}
                    onQuickAdd={onQuickAdd}
                    onQuickDecrement={onQuickDecrement}
                    onOpenCustomize={onOpenCustomize}
                  />
                </div>
              </div>
            </div>
          ))}
        </main>
      </div>
    );
  }

  // =========================================================================
  // 7. FLOATING BOTTOM DOCK + CATEGORY DRAWER (patisserie-atelier)
  // =========================================================================
  if (layoutType === 'patisserie-atelier') {
    const activeCatObj = categories.find((c) => c.id === selectedCategory);
    return (
      <div className="relative min-h-full overflow-x-hidden pb-24" style={pageStyle}>
        <div className="mx-auto max-w-md px-4 pt-5">{SearchBox}</div>
        <main className={`mx-auto ${getRepoGridColsClass(restaurant.menuColumns)} max-w-5xl gap-5 px-4 py-6 sm:px-6`}>
          {displayedItems.map((item) => (
            <div
              key={item.id}
              onClick={() => onOpenCustomize(item)}
              className="theme-surface group flex cursor-pointer items-center gap-4 border p-4 transition hover:-translate-y-0.5"
              style={surfaceStyle}
            >
              <div
                className="h-24 w-24 shrink-0 overflow-hidden rounded-full border-2 sm:h-28 sm:w-28"
                style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
              >
                <img
                  src={item.imageUrl || getMenuPreviewImage('dessert')}
                  alt={isAr ? item.nameAr : item.nameEn}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div>
                  <h3 className="truncate text-base font-bold">{isAr ? item.nameAr : item.nameEn}</h3>
                  <p className="mt-1 line-clamp-2 text-xs opacity-65">
                    {isAr ? item.descriptionAr : item.descriptionEn}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <DishBeforeAfterPrice
                    item={item}
                    currency={restaurant.currency}
                    accentColor="var(--color-primary, var(--soufra-accent))"
                  />
                  <RepoQtyControl
                    item={item}
                    qty={getQty(item.id)}
                    isEn={isEn}
                    onQuickAdd={onQuickAdd}
                    onQuickDecrement={onQuickDecrement}
                    onOpenCustomize={onOpenCustomize}
                  />
                </div>
              </div>
            </div>
          ))}
        </main>

        <div
          className="sticky bottom-4 z-30 mx-auto flex w-fit max-w-[92vw] items-center gap-2 rounded-full border px-3 py-2 shadow-2xl backdrop-blur-md"
          style={{
            backgroundColor: 'var(--color-base-200, var(--soufra-card))',
            borderColor: 'var(--color-primary, var(--soufra-accent))',
          }}
        >
          <button
            type="button"
            onClick={() => setBottomDrawerOpen(true)}
            className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold"
            style={primaryBtnStyle}
          >
            <MenuIcon className="h-4 w-4" />
            <span>
              {activeCatObj
                ? isAr
                  ? activeCatObj.nameAr
                  : activeCatObj.nameEn
                : isAr
                  ? 'كل الأقسام'
                  : 'All Sections'}
            </span>
          </button>
          <span className="px-2 text-xs font-bold tabular-nums opacity-75">
            {displayedItems.length} {isAr ? 'أصناف' : 'dishes'}
          </span>
        </div>

        {bottomDrawerOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs"
            onClick={() => setBottomDrawerOpen(false)}
          >
            <div
              className="w-full max-w-xl rounded-t-3xl border-t p-6 shadow-2xl"
              style={{
                backgroundColor: 'var(--color-base-200, var(--soufra-card))',
                borderColor: 'var(--color-base-300, var(--soufra-border))',
                color: 'var(--color-base-content, var(--soufra-heading))',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-extrabold">
                  {isAr ? 'اختر قسم المنيو' : 'Choose Menu Section'}
                </h2>
                <button
                  type="button"
                  onClick={() => setBottomDrawerOpen(false)}
                  className="rounded-full p-1.5 hover:opacity-75"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory('all');
                    setBottomDrawerOpen(false);
                  }}
                  className="rounded-xl border px-3 py-2.5 text-start text-xs font-bold"
                  style={selectedCategory === 'all' ? primaryBtnStyle : inactiveTabStyle}
                >
                  {isAr ? 'الكل' : 'All'} ({allItems.length})
                </button>
                {categories.map((cat) => {
                  const count = allItems.filter((i) => i.categoryId === cat.id).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat.id);
                        setBottomDrawerOpen(false);
                      }}
                      className="rounded-xl border px-3 py-2.5 text-start text-xs font-bold"
                      style={selectedCategory === cat.id ? primaryBtnStyle : inactiveTabStyle}
                    >
                      {isAr ? cat.nameAr : cat.nameEn} ({count})
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 8. COLLAPSIBLE ACCORDION CHAPTERS (asian-izakaya)
  // =========================================================================
  if (layoutType === 'asian-izakaya') {
    const expandAll = () => {
      const next: Record<string, boolean> = {};
      categories.forEach((c) => {
        next[c.id] = true;
      });
      setExpandedCatIds(next);
    };
    const collapseAll = () => setExpandedCatIds({});

    return (
      <div className="min-h-full overflow-x-hidden" style={pageStyle}>
        <div
          className="border-b px-4 py-4 sm:px-6"
          style={{
            backgroundColor: 'var(--color-base-200, var(--soufra-card))',
            borderColor: 'var(--color-base-300, var(--soufra-border))',
          }}
        >
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
            {SearchBox}
            <div className="flex items-center gap-2">
              <button type="button" onClick={expandAll} className="border px-3 py-1.5 text-xs font-bold" style={inactiveTabStyle}>
                {isAr ? 'فتح الكل' : 'Expand All'}
              </button>
              <button type="button" onClick={collapseAll} className="border px-3 py-1.5 text-xs font-bold" style={inactiveTabStyle}>
                {isAr ? 'طي الكل' : 'Collapse'}
              </button>
            </div>
          </div>
        </div>

        <main className="mx-auto max-w-5xl space-y-3 px-4 py-6 sm:px-6">
          {categories.map((cat) => {
            const catItems = displayedItems.filter((i) => i.categoryId === cat.id);
            if (catItems.length === 0) return null;
            const isOpen = searchQuery.trim().length > 0 ? true : Boolean(expandedCatIds[cat.id]);
            return (
              <section
                key={cat.id}
                className="overflow-hidden border"
                style={{
                  ...surfaceStyle,
                  borderColor: isOpen
                    ? 'var(--color-primary, var(--soufra-accent))'
                    : 'var(--color-base-300, var(--soufra-border))',
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedCatIds((prev) => ({ ...prev, [cat.id]: !prev[cat.id] }))
                  }
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-start transition hover:opacity-90"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={catItems[0].imageUrl || getMenuPreviewImage('grill')}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 shrink-0 rounded object-cover"
                    />
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-extrabold">
                        {isAr ? cat.nameAr : cat.nameEn}
                      </h2>
                      <p className="text-[11px] opacity-65 tabular-nums">
                        {catItems.length} {isAr ? 'أصناف متوفرة' : 'available plates'}
                      </p>
                    </div>
                  </div>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    style={{ color: 'var(--color-primary, var(--soufra-accent))' }}
                  />
                </button>
                {isOpen && (
                  <div
                    className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-3 border-t p-4`}
                    style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                  >
                    {catItems.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => onOpenCustomize(item)}
                        className="flex cursor-pointer gap-3.5 border p-3 transition hover:-translate-y-0.5"
                        style={{
                          backgroundColor: 'var(--color-base-100, var(--soufra-bg))',
                          borderColor: 'var(--color-base-300, var(--soufra-border))',
                          borderRadius: 'var(--radius-btn, 10px)',
                        }}
                      >
                        <img
                          src={item.imageUrl || getMenuPreviewImage('grill')}
                          alt={isAr ? item.nameAr : item.nameEn}
                          referrerPolicy="no-referrer"
                          className="h-20 w-20 shrink-0 rounded object-cover"
                        />
                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <div className="flex items-baseline justify-between gap-2">
                              <h3 className="truncate text-sm font-bold">
                                {isAr ? item.nameAr : item.nameEn}
                              </h3>
                              <DishBeforeAfterPrice
                                item={item}
                                currency={restaurant.currency}
                                accentColor="var(--color-primary, var(--soufra-accent))"
                                sizeClass="text-xs"
                              />
                            </div>
                            <p className="mt-1 line-clamp-1 text-xs opacity-65">
                              {isAr ? item.descriptionAr : item.descriptionEn}
                            </p>
                          </div>
                          <div className="mt-2 flex items-center justify-between pt-1">
                            <span className="text-[11px] opacity-60 tabular-nums">
                              {item.calories ? `${item.calories} kcal` : `${item.ordersCount}+`}
                            </span>
                            <RepoQtyControl
                              item={item}
                              qty={getQty(item.id)}
                              isEn={isEn}
                              onQuickAdd={onQuickAdd}
                              onQuickDecrement={onQuickDecrement}
                              onOpenCustomize={onOpenCustomize}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </main>
      </div>
    );
  }

  // =========================================================================
  // 9. FLOATING COMMAND INDEX MODAL (rooftop-lounge)
  // =========================================================================
  if (layoutType === 'rooftop-lounge') {
    const activeCatLabel =
      selectedCategory === 'all'
        ? isAr
          ? 'كل الأقسام'
          : 'All Sections'
        : (() => {
            const c = categories.find((cat) => cat.id === selectedCategory);
            return c ? (isAr ? c.nameAr : c.nameEn) : 'Menu';
          })();

    return (
      <div className="relative min-h-full overflow-x-hidden pb-20" style={pageStyle}>
        <section className="relative overflow-hidden border-b" style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}>
          <img
            src={coverImg}
            alt={restaurant.nameEn}
            referrerPolicy="no-referrer"
            className="h-44 w-full object-cover opacity-45"
          />
          <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/90 via-black/45 to-transparent p-5 text-white">
            <div className="mx-auto flex w-full max-w-6xl flex-wrap items-end justify-between gap-4">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--color-accent, #FBBF24)' }}>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{hours}</span>
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-white">
                  {isAr ? restaurant.nameAr : restaurant.nameEn}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCommandModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold shadow-lg"
                style={primaryBtnStyle}
              >
                <Compass className="h-4 w-4" />
                <span>{isAr ? `فهرس المنيو: ${activeCatLabel}` : `Index: ${activeCatLabel}`}</span>
              </button>
            </div>
          </div>
        </section>

        <main className={`mx-auto ${getRepoGridColsClass(restaurant.menuColumns)} max-w-6xl gap-5 px-4 py-7 sm:px-6`}>
          {displayedItems.map((item) => (
            <div
              key={item.id}
              onClick={() => onOpenCustomize(item)}
              className="theme-surface soufra-tilt-card group flex cursor-pointer flex-col overflow-hidden border backdrop-blur-sm transition hover:-translate-y-0.5"
              style={surfaceStyle}
            >
              <div className="aspect-[4/3] overflow-hidden">
                <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
              </div>
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="text-base font-bold">{isAr ? item.nameAr : item.nameEn}</h3>
                  <p className="mt-1 line-clamp-2 text-xs opacity-70">
                    {isAr ? item.descriptionAr : item.descriptionEn}
                  </p>
                </div>
                <div
                  className="mt-4 flex items-center justify-between border-t pt-3"
                  style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                >
                  <DishBeforeAfterPrice
                    item={item}
                    currency={restaurant.currency}
                    accentColor="var(--color-primary, var(--soufra-accent))"
                  />
                  <RepoQtyControl
                    item={item}
                    qty={getQty(item.id)}
                    isEn={isEn}
                    onQuickAdd={onQuickAdd}
                    onQuickDecrement={onQuickDecrement}
                    onOpenCustomize={onOpenCustomize}
                  />
                </div>
              </div>
            </div>
          ))}
        </main>

        <button
          type="button"
          onClick={() => setCommandModalOpen(true)}
          className="sticky bottom-5 ms-5 z-30 inline-flex items-center gap-2 rounded-full px-5 py-3 text-xs font-extrabold shadow-2xl transition hover:scale-105"
          style={primaryBtnStyle}
        >
          <Layers className="h-4 w-4" />
          <span>{isAr ? 'تصفح الأقسام السريع' : 'Quick Section Jump'}</span>
        </button>

        {commandModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => setCommandModalOpen(false)}
          >
            <div
              className="w-full max-w-md space-y-4 border p-5 shadow-2xl"
              style={{
                ...surfaceStyle,
                borderColor: 'var(--color-primary, var(--soufra-accent))',
                color: 'var(--color-base-content, var(--soufra-heading))',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold">
                  {isAr ? 'الانتقال المباشر للأقسام والبحث' : 'Command Menu Navigator'}
                </h2>
                <button
                  type="button"
                  onClick={() => setCommandModalOpen(false)}
                  className="rounded-lg p-1 hover:opacity-75"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {SearchBox}
              <div className="max-h-72 space-y-1.5 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory('all');
                    setCommandModalOpen(false);
                  }}
                  className="flex w-full items-center justify-between border px-3.5 py-2.5 text-xs font-bold"
                  style={selectedCategory === 'all' ? primaryBtnStyle : inactiveTabStyle}
                >
                  <span>{isAr ? 'كل الأقسام' : 'All'}</span>
                  <span className="tabular-nums">{allItems.length}</span>
                </button>
                {categories.map((cat) => {
                  const count = allItems.filter((i) => i.categoryId === cat.id).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat.id);
                        setCommandModalOpen(false);
                      }}
                      className="flex w-full items-center justify-between border px-3.5 py-2.5 text-xs font-bold"
                      style={selectedCategory === cat.id ? primaryBtnStyle : inactiveTabStyle}
                    >
                      <span className="flex items-center gap-2">
                        <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
                        {isAr ? cat.nameAr : cat.nameEn}
                      </span>
                      <span className="tabular-nums">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 10. CLASSIC RESERVE SHEET (classic-reserve-sheet)
  // =========================================================================
  if (layoutType === 'classic-reserve-sheet') {
    const cleanWa = phone.replace(/[^\d]/g, '');
    const waReserveUrl = cleanWa
      ? `https://wa.me/${cleanWa}?text=${encodeURIComponent(
          isAr
            ? `حجز طاولة في ${restaurant.nameAr}: الاسم ${reserveName || 'ضيف'} · عدد الأفراد ${reserveGuests} · الساعة ${reserveTime}`
            : `Table Reservation at ${restaurant.nameEn}: Name ${reserveName || 'Guest'} · Guests ${reserveGuests} · Time ${reserveTime}`
        )}`
      : '#';

    return (
      <div className="min-h-full overflow-x-hidden" style={pageStyle}>
        <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">{CategoryTabs}</div>
        <main className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-7 sm:px-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-4`}>
              {displayedItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onOpenCustomize(item)}
                  className="flex cursor-pointer items-start justify-between gap-3 border-b pb-3.5 transition hover:opacity-90"
                  style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                >
                  <img
                    src={item.imageUrl || getMenuPreviewImage('grill')}
                    alt={isAr ? item.nameAr : item.nameEn}
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="truncate text-sm font-bold">{isAr ? item.nameAr : item.nameEn}</h3>
                      <DishBeforeAfterPrice
                        item={item}
                        currency={restaurant.currency}
                        accentColor="var(--color-primary, var(--soufra-accent))"
                        sizeClass="text-xs"
                      />
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs opacity-70">
                      {isAr ? item.descriptionAr : item.descriptionEn}
                    </p>
                    <div className="mt-2 flex justify-end">
                      <RepoQtyControl
                        item={item}
                        qty={getQty(item.id)}
                        isEn={isEn}
                        onQuickAdd={onQuickAdd}
                        onQuickDecrement={onQuickDecrement}
                        onOpenCustomize={onOpenCustomize}
                        compact
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <aside className="lg:col-span-4">
            <div className="sticky top-20 space-y-4 border p-5" style={surfaceStyle}>
              <div className="space-y-1">
                <h2 className="text-lg font-extrabold">
                  {isAr ? 'احجز طاولتك الآن' : 'Reserve Your Table'}
                </h2>
                <p className="text-xs opacity-70">
                  {isAr
                    ? 'أكد حجزك مباشرة مع المطعم بدون أي انتظار.'
                    : 'Send your table booking directly to our host stand.'}
                </p>
              </div>
              <div className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-semibold">{isAr ? 'الاسم' : 'Name'}</span>
                  <input
                    type="text"
                    value={reserveName}
                    onChange={(e) => setReserveName(e.target.value)}
                    placeholder={isAr ? 'الاسم الكريم' : 'Your full name'}
                    className="w-full border px-3 py-2 focus:outline-none"
                    style={inactiveTabStyle}
                  />
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Users className="h-3.5 w-3.5" />
                      {isAr ? 'عدد الضيوف' : 'Guests'}
                    </span>
                    <select
                      value={reserveGuests}
                      onChange={(e) => setReserveGuests(e.target.value)}
                      className="w-full border px-2.5 py-2 focus:outline-none tabular-nums"
                      style={inactiveTabStyle}
                    >
                      {['1', '2', '3', '4', '6', '8', '10+'].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {isAr ? 'الموعد' : 'Time'}
                    </span>
                    <input
                      type="time"
                      value={reserveTime}
                      onChange={(e) => setReserveTime(e.target.value)}
                      className="w-full border px-2.5 py-2 focus:outline-none tabular-nums"
                      style={inactiveTabStyle}
                    />
                  </label>
                </div>
                <a
                  href={waReserveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setReserveConfirmed(true)}
                  className="flex w-full items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold transition hover:opacity-95"
                  style={primaryBtnStyle}
                >
                  <span>{isAr ? 'تأكيد الحجز عبر واتساب' : 'Book Table via WhatsApp'}</span>
                </a>
                {reserveConfirmed && (
                  <p className="text-[11px] font-semibold" style={{ color: 'var(--color-primary, var(--soufra-accent))' }}>
                    {isAr ? 'تم تجهيز رسالة الحجز بنجاح.' : 'Your table request is ready in WhatsApp.'}
                  </p>
                )}
              </div>
            </div>
          </aside>
        </main>
      </div>
    );
  }

  // =========================================================================
  // 11. BLOOM EDITORIAL LOUNGE (bloom-editorial-lounge)
  // =========================================================================
  if (layoutType === 'bloom-editorial-lounge') {
    const signatureItems = allItems.filter((i) => i.badge !== 'none').slice(0, 3);
    const grouped = (selectedCategory === 'all'
      ? categories
      : categories.filter((c) => c.id === selectedCategory)
    )
      .map((cat) => ({
        category: cat,
        catItems: displayedItems.filter((i) => i.categoryId === cat.id),
      }))
      .filter((g) => g.catItems.length > 0);

    return (
      <div className="min-h-full overflow-x-hidden" style={pageStyle}>
        {signatureItems.length > 0 && (
          <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
            <h2 className="mb-4 text-xl font-bold">{isAr ? 'اختيارات الشيف' : "Chef's Signatures"}</h2>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {signatureItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onOpenCustomize(item)}
                  className="theme-surface soufra-tilt-card relative flex cursor-pointer flex-col overflow-hidden border transition hover:-translate-y-0.5"
                  style={surfaceStyle}
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
                  </div>
                  <div className="p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="truncate text-base font-bold">{isAr ? item.nameAr : item.nameEn}</h3>
                      <DishBeforeAfterPrice
                        item={item}
                        currency={restaurant.currency}
                        accentColor="var(--color-primary, var(--soufra-accent))"
                        sizeClass="text-xs"
                      />
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs opacity-70">
                      {isAr ? item.descriptionAr : item.descriptionEn}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">{CategoryTabs}</section>
        <main className="mx-auto max-w-6xl space-y-10 px-4 py-7 sm:px-6">
          {grouped.map(({ category, catItems }) => (
            <div key={category.id} className="space-y-4">
              <div
                className="flex items-baseline justify-between border-b pb-2"
                style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
              >
                <h2 className="text-2xl font-bold" style={{ color: 'var(--color-primary, var(--soufra-accent))' }}>
                  {isAr ? category.nameAr : category.nameEn}
                </h2>
                <span className="text-xs opacity-60 tabular-nums">{catItems.length}</span>
              </div>
              <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-4`}>
                {catItems.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => onOpenCustomize(item)}
                    className="theme-surface flex cursor-pointer items-center justify-between gap-3 border p-3 transition hover:opacity-95"
                    style={surfaceStyle}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={item.imageUrl || getMenuPreviewImage('coffee')}
                        alt={isAr ? item.nameAr : item.nameEn}
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold">{isAr ? item.nameAr : item.nameEn}</h3>
                        <p className="mt-0.5 line-clamp-2 text-xs opacity-70">
                          {isAr ? item.descriptionAr : item.descriptionEn}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <DishBeforeAfterPrice
                        item={item}
                        currency={restaurant.currency}
                        accentColor="var(--color-primary, var(--soufra-accent))"
                        sizeClass="text-xs"
                      />
                      <RepoQtyControl
                        item={item}
                        qty={getQty(item.id)}
                        isEn={isEn}
                        onQuickAdd={onQuickAdd}
                        onQuickDecrement={onQuickDecrement}
                        onOpenCustomize={onOpenCustomize}
                        compact
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </main>
      </div>
    );
  }

  // =========================================================================
  // 12. BENTO SHOWCASE (bento-showcase)
  // =========================================================================
  if (layoutType === 'bento-showcase') {
    const heroDish = displayedItems[0];
    const restDishes = displayedItems.slice(1);
    return (
      <div className="min-h-full overflow-x-hidden" style={pageStyle}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6">
          {CategoryTabs}
          {SearchBox}
        </div>
        <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
          {heroDish && (
            <div
              onClick={() => onOpenCustomize(heroDish)}
              className="theme-surface grid cursor-pointer grid-cols-1 overflow-hidden border md:grid-cols-12"
              style={surfaceStyle}
            >
              <div className="md:col-span-7 aspect-[16/9] md:aspect-auto">
                <DishMediaViewer item={heroDish} isEn={isEn} isRtl={isRtl} variant="modal_hero" />
              </div>
              <div className="flex flex-col justify-between p-6 md:col-span-5">
                <div className="space-y-2">
                  <p className="text-xs font-semibold" style={{ color: 'var(--color-primary, var(--soufra-accent))' }}>
                    {isAr ? 'الطبق المميز اليوم' : 'Chef Spotlight'}
                  </p>
                  <h2 className="text-2xl font-extrabold leading-tight">
                    {isAr ? heroDish.nameAr : heroDish.nameEn}
                  </h2>
                  <p className="text-sm leading-relaxed opacity-75">
                    {isAr ? heroDish.descriptionAr : heroDish.descriptionEn}
                  </p>
                </div>
                <div
                  className="mt-6 flex items-center justify-between border-t pt-4"
                  style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                >
                  <DishBeforeAfterPrice
                    item={heroDish}
                    currency={restaurant.currency}
                    accentColor="var(--color-primary, var(--soufra-accent))"
                    sizeClass="text-lg"
                  />
                  <RepoQtyControl
                    item={heroDish}
                    qty={getQty(heroDish.id)}
                    isEn={isEn}
                    onQuickAdd={onQuickAdd}
                    onQuickDecrement={onQuickDecrement}
                    onOpenCustomize={onOpenCustomize}
                  />
                </div>
              </div>
            </div>
          )}

          <div className={`${getRepoGridColsClass(restaurant.menuColumns, 4)} gap-4`}>
            {restDishes.map((item) => (
              <div
                key={item.id}
                onClick={() => onOpenCustomize(item)}
                className="theme-surface soufra-tilt-card group flex cursor-pointer flex-col overflow-hidden border"
                style={surfaceStyle}
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
                </div>
                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div>
                    <h3 className="text-sm font-bold leading-snug">{isAr ? item.nameAr : item.nameEn}</h3>
                    <p className="mt-1 line-clamp-2 text-[11px] opacity-65">
                      {isAr ? item.descriptionAr : item.descriptionEn}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between pt-2">
                    <DishBeforeAfterPrice
                      item={item}
                      currency={restaurant.currency}
                      accentColor="var(--color-primary, var(--soufra-accent))"
                      sizeClass="text-xs"
                    />
                    <RepoQtyControl
                      item={item}
                      qty={getQty(item.id)}
                      isEn={isEn}
                      onQuickAdd={onQuickAdd}
                      onQuickDecrement={onQuickDecrement}
                      onOpenCustomize={onOpenCustomize}
                      compact
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // 13. MASONRY GALLERY (masonry-gallery)
  // =========================================================================
  if (layoutType === 'masonry-gallery') {
    return (
      <div className="min-h-full overflow-x-hidden" style={pageStyle}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6">
          {CategoryTabs}
          {SearchBox}
        </div>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-4`}>
            {displayedItems.map((item, idx) => (
              <motion.article
                key={item.id}
                whileHover={isAnimated ? { y: -4, scale: 1.01 } : undefined}
                onClick={() => onOpenCustomize(item)}
                className="group relative cursor-pointer overflow-hidden border"
                style={surfaceStyle}
              >
                <div className={`relative ${idx % 3 === 0 ? 'aspect-square' : 'aspect-[4/3]'}`}>
                  <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                  <div className="absolute top-3 end-3 z-20">
                    <FavHeartButton
                      itemId={item.id}
                      favoriteIds={favoriteIds}
                      onToggleFavorite={onToggleFavorite}
                      overlay
                    />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-2 p-4 text-white">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold">{isAr ? item.nameAr : item.nameEn}</h3>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-white/80">
                        {isAr ? item.descriptionAr : item.descriptionEn}
                      </p>
                      <div className="mt-1">
                        <DishBeforeAfterPrice
                          item={item}
                          currency={restaurant.currency}
                          accentColor="var(--color-accent, #FBBF24)"
                          sizeClass="text-sm"
                        />
                      </div>
                    </div>
                    <RepoQtyControl
                      item={item}
                      qty={getQty(item.id)}
                      isEn={isEn}
                      onQuickAdd={onQuickAdd}
                      onQuickDecrement={onQuickDecrement}
                      onOpenCustomize={onOpenCustomize}
                      compact
                    />
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // 14. DIGITAL INTERACTIVE PRO (digital-interactive-pro)
  // =========================================================================
  if (layoutType === 'digital-interactive-pro') {
    return (
      <div className="min-h-full overflow-x-hidden" style={pageStyle}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6">
          {CategoryTabs}
          {SearchBox}
        </div>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-5`}>
            {displayedItems.map((item) => {
              const sizes = item.sizes ?? [];
              const activeSize = inlineSizes[item.id] ?? sizes[0];
              const livePrice = activeSize ? activeSize.price : item.basePrice;

              return (
                <article
                  key={item.id}
                  onClick={() => onOpenCustomize(item)}
                  className="theme-surface soufra-tilt-card relative flex cursor-pointer flex-col overflow-hidden border transition hover:-translate-y-0.5"
                  style={surfaceStyle}
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div className="space-y-2.5">
                      <div>
                        <h3 className="text-base font-bold">{isAr ? item.nameAr : item.nameEn}</h3>
                        <p className="mt-1 line-clamp-2 text-xs opacity-70">
                          {isAr ? item.descriptionAr : item.descriptionEn}
                        </p>
                      </div>

                      {sizes.length > 0 && (
                        <div className="flex flex-wrap gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {sizes.map((s) => {
                            const active = activeSize?.nameAr === s.nameAr && activeSize?.nameEn === s.nameEn;
                            return (
                              <button
                                key={`${s.nameEn}-${s.price}`}
                                type="button"
                                onClick={() =>
                                  setInlineSizes((prev) => ({ ...prev, [item.id]: s }))
                                }
                                className="border px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap"
                                style={active ? primaryBtnStyle : inactiveTabStyle}
                              >
                                {isAr ? s.nameAr : s.nameEn}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {item.addons && item.addons.length > 0 && (
                        <p className="text-[11px] font-medium opacity-65">
                          <Layers className="me-1 inline h-3 w-3" />
                          {item.addons.length}{' '}
                          {isAr ? 'إضافات متاحة عند الضغط' : 'custom add-ons available'}
                        </p>
                      )}
                    </div>

                    <div
                      className="mt-4 flex items-center justify-between border-t pt-3"
                      style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                    >
                      <span
                        className="text-base font-extrabold tabular-nums"
                        style={{ color: 'var(--color-primary, var(--soufra-accent))' }}
                      >
                        {formatMoney(livePrice, restaurant.currency, isEn)}
                      </span>
                      <RepoQtyControl
                        item={item}
                        qty={getQty(item.id)}
                        isEn={isEn}
                        chosenSize={activeSize}
                        onQuickAdd={onQuickAdd}
                        onQuickAddVariant={onQuickAddVariant}
                        onQuickDecrement={onQuickDecrement}
                        onOpenCustomize={onOpenCustomize}
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // 15. COMBO DEAL BUILDER (combo-deal-builder)
  // =========================================================================
  if (layoutType === 'combo-deal-builder') {
    const dealDish =
      allItems.find((i) => i.dailyDealActive || (i.originalPrice && i.originalPrice > i.basePrice)) ||
      allItems[0];

    return (
      <div className="min-h-full overflow-x-hidden" style={pageStyle}>
        <section
          className="relative overflow-hidden border-b px-4 py-6 sm:px-6"
          style={{
            backgroundColor: 'var(--color-base-200, var(--soufra-card))',
            borderColor: 'var(--color-base-300, var(--soufra-border))',
          }}
        >
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
            <div className="flex flex-col justify-center space-y-3 lg:col-span-7">
              <p className="text-xs font-bold" style={{ color: 'var(--color-primary, var(--soufra-accent))' }}>
                {hours}
              </p>
              <h2 className="text-2xl font-black leading-tight sm:text-3xl">
                {isAr ? restaurant.nameAr : restaurant.nameEn}
              </h2>
              <p className="max-w-xl text-sm opacity-75">
                {isAr ? restaurant.taglineAr : restaurant.taglineEn}
              </p>
              {dealDish && (
                <div
                  className="flex flex-wrap items-center justify-between gap-3 border p-3"
                  style={surfaceStyle}
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">
                      {isAr ? dealDish.nameAr : dealDish.nameEn}
                    </p>
                    <p className="truncate text-[11px] opacity-70">
                      {isAr ? 'عرض التوفير الخاص' : 'Signature Value Offer'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText('SOUFRA20').catch(() => {});
                      setCopiedPromo(true);
                      window.setTimeout(() => setCopiedPromo(false), 1800);
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap"
                    style={primaryBtnStyle}
                  >
                    {copiedPromo ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedPromo ? (isAr ? 'تم النسخ!' : 'Copied!') : 'SOUFRA20'}</span>
                  </button>
                </div>
              )}
            </div>
            <div className="lg:col-span-5">
              <div className="overflow-hidden border lg:h-full" style={surfaceStyle}>
                <img
                  src={dealDish?.imageUrl || coverImg}
                  alt={isAr ? restaurant.nameAr : restaurant.nameEn}
                  referrerPolicy="no-referrer"
                  className="aspect-[16/10] w-full object-cover lg:h-full"
                />
              </div>
            </div>
          </div>

          <div className="mx-auto mt-5 flex max-w-6xl flex-wrap items-center justify-between gap-3">
            {CategoryTabs}
            {SearchBox}
          </div>
        </section>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-5`}>
            {displayedItems.map((item) => (
              <article
                key={item.id}
                onClick={() => onOpenCustomize(item)}
                className="theme-surface soufra-tilt-card relative flex cursor-pointer flex-col overflow-hidden border transition hover:-translate-y-0.5"
                style={surfaceStyle}
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] opacity-65 tabular-nums">
                      <DishOfferTag item={item} isEn={isEn} accentColor="var(--color-primary, var(--soufra-accent))" compact />
                      {item.calories && <span>{item.calories} kcal</span>}
                    </div>
                    <h3 className="mt-1 text-base font-extrabold leading-snug">
                      {isAr ? item.nameAr : item.nameEn}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs opacity-70">
                      {isAr ? item.descriptionAr : item.descriptionEn}
                    </p>
                  </div>
                  <div
                    className="mt-4 flex items-center justify-between border-t pt-3"
                    style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                  >
                    <DishBeforeAfterPrice
                      item={item}
                      currency={restaurant.currency}
                      accentColor="var(--color-primary, var(--soufra-accent))"
                    />
                    <RepoQtyControl
                      item={item}
                      qty={getQty(item.id)}
                      isEn={isEn}
                      onQuickAdd={onQuickAdd}
                      onQuickDecrement={onQuickDecrement}
                      onOpenCustomize={onOpenCustomize}
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // 16. ATLAS QR HUB (atlas-qr-hub)
  // =========================================================================
  if (layoutType === 'atlas-qr-hub') {
    const triggerCall = (msg: string) => {
      setServiceMsg(msg);
      window.setTimeout(() => setServiceMsg(null), 3000);
    };
    return (
      <div className="min-h-full overflow-x-hidden" style={pageStyle}>
        <section
          className="border-b px-4 py-4 sm:px-6"
          style={{
            backgroundColor: 'var(--color-base-200, var(--soufra-card))',
            borderColor: 'var(--color-base-300, var(--soufra-border))',
          }}
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  triggerCall(
                    isAr ? 'استخدم زر خدمة الطاولة بالأعلى لإرسال إشعار فوري للكابتن' : 'Use the top Service Call bar to notify your waiter instantly'
                  )
                }
                className="inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-semibold"
                style={inactiveTabStyle}
              >
                <BellRing className="h-3.5 w-3.5" style={{ color: 'var(--color-primary, var(--soufra-accent))' }} />
                <span>{isAr ? 'نداء الويتر' : 'Call Waiter'}</span>
              </button>
              {(['all', 'featured', 'spicy', 'deal'] as const).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveFilterTag(tag)}
                  className="border px-2.5 py-1.5 text-[11px] font-bold"
                  style={activeFilterTag === tag ? primaryBtnStyle : inactiveTabStyle}
                >
                  {tag === 'all'
                    ? isAr
                      ? 'الكل'
                      : 'All'
                    : tag === 'featured'
                      ? isAr
                        ? 'المميز'
                        : 'Featured'
                      : tag === 'spicy'
                        ? isAr
                          ? 'حار 🌶️'
                          : 'Spicy 🌶️'
                        : isAr
                          ? 'عروض'
                          : 'Deals'}
                </button>
              ))}
            </div>
            {SearchBox}
          </div>
          {serviceMsg && (
            <div
              className="mx-auto mt-3 flex max-w-6xl items-center gap-2 border px-3.5 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--color-base-100, var(--soufra-bg))',
                borderColor: 'var(--color-primary, var(--soufra-accent))',
                borderRadius: 'var(--radius-btn, 8px)',
              }}
            >
              <Check className="h-4 w-4 shrink-0" style={{ color: 'var(--color-primary, var(--soufra-accent))' }} />
              <span>{serviceMsg}</span>
            </div>
          )}
          <div className="mx-auto mt-3 max-w-6xl">{CategoryTabs}</div>
        </section>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-4`}>
            {displayedItems.map((item) => (
              <div
                key={item.id}
                onClick={() => onOpenCustomize(item)}
                className="theme-surface soufra-tilt-card relative flex cursor-pointer items-center gap-3.5 overflow-hidden border p-3 transition hover:-translate-y-0.5"
                style={surfaceStyle}
              >
                <img
                  src={item.imageUrl || getMenuPreviewImage('grill')}
                  alt={isAr ? item.nameAr : item.nameEn}
                  referrerPolicy="no-referrer"
                  className="h-24 w-24 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="truncate text-sm font-bold sm:text-base">
                      {isAr ? item.nameAr : item.nameEn}
                    </h3>
                    <DishBeforeAfterPrice
                      item={item}
                      currency={restaurant.currency}
                      accentColor="var(--color-primary, var(--soufra-accent))"
                      sizeClass="text-xs"
                    />
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs opacity-70">
                    {isAr ? item.descriptionAr : item.descriptionEn}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="text-[11px] opacity-60 tabular-nums">
                      {item.calories ? `${item.calories} kcal` : `${item.ordersCount}+`}
                    </span>
                    <RepoQtyControl
                      item={item}
                      qty={getQty(item.id)}
                      isEn={isEn}
                      onQuickAdd={onQuickAdd}
                      onQuickDecrement={onQuickDecrement}
                      onOpenCustomize={onOpenCustomize}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // 17. COMPACT RECEIPT / POS COUNTER (compact-receipt-pos)
  // =========================================================================
  return (
    <div className="min-h-full overflow-x-hidden" style={pageStyle}>
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6">
        {CategoryTabs}
        {SearchBox}
      </div>
      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6">
        {displayedItems.length === 0 ? (
          <div className="border border-dashed p-10 text-center" style={surfaceStyle}>
            <UtensilsCrossed className="mx-auto mb-2 h-7 w-7 opacity-50" />
            <p className="text-sm font-bold">{isAr ? 'لا توجد أصناف مطابقة' : 'No matching items'}</p>
          </div>
        ) : (
          <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-2.5`}>
            {displayedItems.map((item) => (
              <div
                key={item.id}
                onClick={() => onOpenCustomize(item)}
                className="theme-surface flex cursor-pointer items-center justify-between gap-3 border p-2.5 transition hover:opacity-95"
                style={surfaceStyle}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={item.imageUrl || getMenuPreviewImage('grill')}
                    alt={isAr ? item.nameAr : item.nameEn}
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold">{isAr ? item.nameAr : item.nameEn}</h3>
                    <p className="line-clamp-1 text-[11px] opacity-65">
                      {isAr ? item.descriptionAr : item.descriptionEn}
                    </p>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] opacity-55 tabular-nums">
                      <Clock className="h-3 w-3" />
                      <span>{item.calories ? `${item.calories} kcal` : 'POS Ready'}</span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <DishBeforeAfterPrice
                    item={item}
                    currency={restaurant.currency}
                    accentColor="var(--color-primary, var(--soufra-accent))"
                    sizeClass="text-xs"
                  />
                  <RepoQtyControl
                    item={item}
                    qty={getQty(item.id)}
                    isEn={isEn}
                    onQuickAdd={onQuickAdd}
                    onQuickDecrement={onQuickDecrement}
                    onOpenCustomize={onOpenCustomize}
                    compact
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
