import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDownUp,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChefHat,
  Clock,
  Flame,
  Heart,
  LayoutGrid,
  Maximize2,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Sun,
  Table2,
  X,
} from 'lucide-react';
import { BorderBeam, ShimmerHighlight } from './MagicPrimitives';
import { DishBeforeAfterPrice } from './DishOfferBadge';
import { DishMediaViewer } from './DishMediaViewer';
import { getMenuPreviewImage } from '../../data/menuPreviewAssets';
import { ItemSize, MenuItem } from '../../types/soufra';
import {
  formatMoney,
  getRepoGridColsClass,
  RepoQtyControl,
  RepoRendererProps,
} from './RepoRenderersShared';

export const RepoLayoutsCollectionB: React.FC<RepoRendererProps> = ({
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
  isEn,
  isRtl,
  displayMode = 'animated',
}) => {
  const isAr = !isEn;
  const isAnimated = displayMode !== 'static';

  const [swipeIndex, setSwipeIndex] = useState(0);
  const [orbitFocusId, setOrbitFocusId] = useState(items[0]?.id ?? allItems[0]?.id ?? '');
  const [spotlightCoord, setSpotlightCoord] = useState<{ id: string; x: number; y: number } | null>(null);
  const [diffPercent, setDiffPercent] = useState(52);
  const [tableSortKey, setTableSortKey] = useState<'price' | 'calories' | 'orders'>('price');
  const [tableSortDir, setTableSortDir] = useState<'asc' | 'desc'>('asc');
  const [tableOnlySpicy, setTableOnlySpicy] = useState(false);
  const [tableOnlyChef, setTableOnlyChef] = useState(false);
  const [tableMode, setTableMode] = useState<'table' | 'cards'>('table');
  const [bookSpreadIdx, setBookSpreadIdx] = useState(0);
  const [arItemId, setArItemId] = useState(items[0]?.id ?? allItems[0]?.id ?? '');
  const [arSurface, setArSurface] = useState<'oak' | 'marble' | 'basalt'>('basalt');
  const [arScale, setArScale] = useState<1 | 1.35 | 1.7>(1);
  const [arLight, setArLight] = useState(100);
  const [expandedCardId, setExpandedCardId] = useState<string | null>(items[0]?.id ?? null);
  const [stageSelectedId, setStageSelectedId] = useState(items[0]?.id ?? allItems[0]?.id ?? '');
  const [inlineSizes, setInlineSizes] = useState<Record<string, ItemSize>>({});

  const availableItems = useMemo(() => allItems.filter((i) => i.isAvailable), [allItems]);
  const totalSelectedCount = useMemo(
    () => allItems.reduce((s, i) => s + getQty(i.id), 0),
    [allItems, getQty]
  );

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
    backgroundColor: 'var(--color-base-200, var(--soufra-card))',
    color: 'var(--color-base-content, var(--soufra-heading))',
    borderColor: 'var(--color-base-300, var(--soufra-border))',
    borderRadius: 'var(--radius-btn, 10px)',
  };

  const renderCategoryPills = () => (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
      <button
        type="button"
        onClick={() => onSelectCategory('all')}
        className="shrink-0 border px-3.5 py-1.5 text-xs font-bold transition whitespace-nowrap"
        style={selectedCategory === 'all' ? primaryBtnStyle : inactiveTabStyle}
      >
        {isAr ? 'كل الأقسام' : 'All'}
      </button>
      {categories.map((cat) => (
        <button
          key={cat.id}
          type="button"
          onClick={() => onSelectCategory(cat.id)}
          className="shrink-0 border px-3.5 py-1.5 text-xs font-bold transition whitespace-nowrap"
          style={selectedCategory === cat.id ? primaryBtnStyle : inactiveTabStyle}
        >
          {isAr ? cat.nameAr : cat.nameEn}
        </button>
      ))}
    </div>
  );

  const renderMotionAccent = (item: MenuItem) => {
    if (!isAnimated) return null;
    if (item.badge === 'chef_choice' || item.badge === 'best_seller') return <BorderBeam />;
    if (item.dailyDealActive) return <ShimmerHighlight />;
    return null;
  };

  // =========================================================================
  // 1. SWIPE STACK DECK (tinder-swipe-deck)
  // =========================================================================
  if (layoutType === 'tinder-swipe-deck') {
    const deckList = items.length > 0 ? items : availableItems;
    const safeIdx = deckList.length > 0 ? swipeIndex % deckList.length : 0;
    const activeCard = deckList[safeIdx];
    const nextCard = deckList.length > 1 ? deckList[(safeIdx + 1) % deckList.length] : undefined;
    const thirdCard = deckList.length > 2 ? deckList[(safeIdx + 2) % deckList.length] : undefined;

    const handleSwipe = (liked: boolean) => {
      if (!activeCard) return;
      if (liked) {
        onQuickAdd(activeCard);
      }
      setSwipeIndex((prev) => prev + 1);
    };

    return (
      <div className="min-h-full overflow-x-hidden pb-16" style={pageStyle}>
        <div className="mx-auto max-w-5xl px-4 pt-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs opacity-75">
              {isAr
                ? 'اسحب الكروت يميناً للإضافة للسلة أو تخطَّ للطبق التالي'
                : 'Swipe card right to add or skip to discover next dish'}
            </p>
            <button
              type="button"
              onClick={() => setSwipeIndex(0)}
              className="inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-bold"
              style={inactiveTabStyle}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isAr ? 'إعادة الكروت' : 'Reset Deck'}</span>
            </button>
          </div>
          <div className="mt-3">{renderCategoryPills()}</div>
        </div>

        {activeCard && (
          <section className="mx-auto mt-6 max-w-md px-4">
            <div className="relative h-[370px] w-full">
              {thirdCard && (
                <div
                  className="pointer-events-none absolute inset-x-6 top-6 h-[320px] border opacity-45 shadow-lg"
                  style={{ ...surfaceStyle, transform: 'scale(0.92)' }}
                />
              )}
              {nextCard && (
                <div
                  className="pointer-events-none absolute inset-x-3 top-3 h-[335px] border opacity-75 shadow-xl"
                  style={{ ...surfaceStyle, transform: 'scale(0.96)' }}
                />
              )}

              <motion.div
                key={`${activeCard.id}-${safeIdx}`}
                drag={isAnimated ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.45}
                onDragEnd={(_, info) => {
                  if (info.offset.x > 85) handleSwipe(true);
                  else if (info.offset.x < -85) handleSwipe(false);
                }}
                initial={isAnimated ? { scale: 0.94, opacity: 0.5 } : false}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.25 }}
                className="relative flex h-[350px] cursor-grab flex-col overflow-hidden border shadow-2xl active:cursor-grabbing"
                style={{
                  ...surfaceStyle,
                  borderColor: 'var(--color-primary, var(--soufra-accent))',
                }}
              >
                <div
                  className="relative h-56 w-full cursor-pointer overflow-hidden"
                  onClick={() => onOpenCustomize(activeCard)}
                >
                  <DishMediaViewer item={activeCard} isEn={isEn} isRtl={isRtl} variant="card_cover" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/20" />
                  <span
                    className="absolute top-3 start-3 rounded-full px-2.5 py-1 text-[10px] font-black tabular-nums shadow"
                    style={primaryBtnStyle}
                  >
                    {safeIdx + 1} / {deckList.length}
                  </span>
                  <span className="absolute bottom-3 end-3 rounded-lg bg-black/75 px-2.5 py-1 text-xs font-black text-white tabular-nums backdrop-blur-xs">
                    {formatMoney(activeCard.basePrice, restaurant.currency, isEn)}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div onClick={() => onOpenCustomize(activeCard)} className="cursor-pointer">
                    <h2 className="truncate text-base font-black">
                      {isAr ? activeCard.nameAr : activeCard.nameEn}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs opacity-75">
                      {isAr ? activeCard.descriptionAr : activeCard.descriptionEn}
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>

            <div className="mt-3 flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => handleSwipe(false)}
                className="flex h-12 w-12 items-center justify-center rounded-full border shadow-md transition hover:scale-105"
                style={inactiveTabStyle}
                aria-label="Skip dish"
              >
                <X className="h-5 w-5 text-rose-500" />
              </button>
              <button
                type="button"
                onClick={() => onOpenCustomize(activeCard)}
                className="rounded-full border px-4 py-2.5 text-xs font-bold shadow-xs"
                style={inactiveTabStyle}
              >
                {isAr ? 'التفاصيل والحجم' : 'Details'}
              </button>
              <button
                type="button"
                onClick={() => handleSwipe(true)}
                className="flex h-12 w-12 items-center justify-center rounded-full text-white shadow-lg transition hover:scale-105"
                style={{ backgroundColor: 'var(--color-primary, var(--soufra-accent))' }}
                aria-label="Love and Add"
              >
                <Heart className="h-5 w-5 fill-current" />
              </button>
            </div>
          </section>
        )}

        <section className="mx-auto mt-10 max-w-5xl px-4 sm:px-6">
          <h3 className="mb-3 text-sm font-black opacity-80">
            {isAr ? `جميع الأصناف (${items.length})` : `All Menu Items (${items.length})`}
          </h3>
          <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-3`}>
            {items.map((item) => (
              <div
                key={item.id}
                onClick={() => onOpenCustomize(item)}
                className="theme-surface flex cursor-pointer items-center gap-3 border p-2.5"
                style={surfaceStyle}
              >
                <img
                  src={item.imageUrl || getMenuPreviewImage('grill')}
                  alt={isAr ? item.nameAr : item.nameEn}
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold">{isAr ? item.nameAr : item.nameEn}</p>
                  <DishBeforeAfterPrice
                    item={item}
                    currency={restaurant.currency}
                    accentColor="var(--color-primary, var(--soufra-accent))"
                    sizeClass="text-xs"
                  />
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
            ))}
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // 2. ORBITING HALO + MACOS DOCK (macos-dock-orbit)
  // =========================================================================
  if (layoutType === 'macos-dock-orbit') {
    const orbitCandidates = availableItems.slice(0, 6);
    const centerDish = availableItems.find((i) => i.id === orbitFocusId) ?? availableItems[0];

    return (
      <div className="relative min-h-full overflow-x-hidden pb-24" style={pageStyle}>
        <section
          className="border-b px-4 py-8 sm:px-6"
          style={{
            borderColor: 'var(--color-base-300, var(--soufra-border))',
            background:
              'radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--color-primary, #EA580C) 18%, transparent), transparent 70%)',
          }}
        >
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="relative mx-auto flex h-72 w-72 items-center justify-center sm:h-80 sm:w-80 lg:col-span-6">
              <div
                className="absolute inset-4 rounded-full border border-dashed opacity-45"
                style={{ borderColor: 'var(--color-primary, var(--soufra-accent))' }}
              />
              <div
                className="absolute inset-12 rounded-full border opacity-25"
                style={{ borderColor: 'var(--color-accent, var(--soufra-accent))' }}
              />
              {centerDish && (
                <button
                  type="button"
                  onClick={() => onOpenCustomize(centerDish)}
                  className="relative z-10 h-36 w-36 overflow-hidden rounded-full border-4 shadow-2xl transition-transform hover:scale-105"
                  style={{ borderColor: 'var(--color-primary, var(--soufra-accent))' }}
                >
                  <DishMediaViewer item={centerDish} isEn={isEn} isRtl={isRtl} variant="modal_hero" />
                </button>
              )}

              {orbitCandidates.map((sat, idx) => {
                const angle = (idx / Math.max(orbitCandidates.length, 1)) * Math.PI * 2 - Math.PI / 2;
                const radius = 122;
                const x = Math.cos(angle) * radius;
                const y = Math.sin(angle) * radius;
                const isSelected = sat.id === centerDish?.id;
                return (
                  <button
                    key={sat.id}
                    type="button"
                    onClick={() => setOrbitFocusId(sat.id)}
                    title={isAr ? sat.nameAr : sat.nameEn}
                    className={`absolute h-12 w-12 overflow-hidden rounded-full border-2 shadow-lg transition-transform hover:scale-125 ${
                      isSelected ? 'scale-110 ring-2 ring-white' : ''
                    }`}
                    style={{
                      transform: `translate(${x}px, ${y}px)`,
                      borderColor: isSelected
                        ? 'var(--color-accent, #FBBF24)'
                        : 'var(--color-base-300, var(--soufra-border))',
                    }}
                  >
                    <img
                      src={sat.imageUrl || getMenuPreviewImage('grill')}
                      alt={isAr ? sat.nameAr : sat.nameEn}
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>

            {centerDish && (
              <div className="space-y-4 lg:col-span-6">
                <p className="text-xs font-extrabold" style={{ color: 'var(--color-accent, var(--soufra-accent))' }}>
                  {isAr ? restaurant.nameAr : restaurant.nameEn} · ORBIT SHOWCASE
                </p>
                <h2 className="text-2xl font-black sm:text-3xl">
                  {isAr ? centerDish.nameAr : centerDish.nameEn}
                </h2>
                <p className="text-sm leading-relaxed opacity-80">
                  {isAr ? centerDish.descriptionAr : centerDish.descriptionEn}
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <DishBeforeAfterPrice
                    item={centerDish}
                    currency={restaurant.currency}
                    accentColor="var(--color-primary, var(--soufra-accent))"
                    sizeClass="text-xl"
                  />
                  <RepoQtyControl
                    item={centerDish}
                    qty={getQty(centerDish.id)}
                    isEn={isEn}
                    onQuickAdd={onQuickAdd}
                    onQuickDecrement={onQuickDecrement}
                    onOpenCustomize={onOpenCustomize}
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
          <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-4`}>
            {items.map((item) => (
              <div
                key={item.id}
                onClick={() => onOpenCustomize(item)}
                className="theme-surface soufra-tilt-card relative flex cursor-pointer flex-col overflow-hidden border"
                style={surfaceStyle}
              >
                {renderMotionAccent(item)}
                <div className="aspect-[16/10] w-full overflow-hidden">
                  <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <h3 className="text-sm font-black">{isAr ? item.nameAr : item.nameEn}</h3>
                    <p className="mt-1 line-clamp-2 text-xs opacity-70">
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

        <div
          className="sticky bottom-3 z-20 mx-auto mt-6 flex w-fit max-w-[94vw] items-center gap-1.5 overflow-x-auto rounded-2xl border px-3 py-2 shadow-2xl backdrop-blur-xl no-scrollbar"
          style={{
            borderColor: 'var(--color-base-300, var(--soufra-border))',
            backgroundColor: 'color-mix(in srgb, var(--color-base-200, #1E293B) 88%, transparent)',
          }}
        >
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className="shrink-0 rounded-xl px-3 py-1.5 text-xs font-extrabold transition-transform hover:-translate-y-1 hover:scale-110 whitespace-nowrap"
            style={selectedCategory === 'all' ? primaryBtnStyle : inactiveTabStyle}
          >
            {isAr ? 'الكل' : 'All'}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition-transform hover:-translate-y-1 hover:scale-110 whitespace-nowrap"
              style={selectedCategory === cat.id ? primaryBtnStyle : inactiveTabStyle}
            >
              {isAr ? cat.nameAr : cat.nameEn}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. SPOTLIGHT & 3D Z-DEPTH CARDS (spotlight-3d-hover)
  // =========================================================================
  if (layoutType === 'spotlight-3d-hover') {
    return (
      <div className="min-h-full overflow-x-hidden pb-16" style={pageStyle}>
        <div className="mx-auto max-w-6xl space-y-3 px-4 pt-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs opacity-75">
              {isAr
                ? 'مرر على أي بطاقة لتفعيل بؤرة الإضاءة والعمق الثلاثي الأبعاد'
                : 'Hover any card for cursor-tracked radial spotlight & Z-depth'}
            </p>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 opacity-50" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={isAr ? 'ابحث في الأصناف...' : 'Search dishes...'}
                className="w-full border py-2 ps-9 pe-3 text-xs focus:outline-none"
                style={inactiveTabStyle}
              />
            </div>
          </div>
          {renderCategoryPills()}
        </div>

        <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
          <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-5`}>
            {items.map((item) => {
              const isHovered = spotlightCoord?.id === item.id;
              return (
                <div
                  key={item.id}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setSpotlightCoord({
                      id: item.id,
                      x: e.clientX - rect.left,
                      y: e.clientY - rect.top,
                    });
                  }}
                  onMouseLeave={() => setSpotlightCoord(null)}
                  onClick={() => onOpenCustomize(item)}
                  className="theme-surface group relative cursor-pointer overflow-hidden border p-3.5 transition-transform duration-300 hover:-translate-y-1.5"
                  style={{
                    ...surfaceStyle,
                    borderColor: isHovered
                      ? 'var(--color-primary, var(--soufra-accent))'
                      : 'var(--color-base-300, var(--soufra-border))',
                  }}
                >
                  {isHovered && spotlightCoord && (
                    <div
                      className="pointer-events-none absolute inset-0 transition-opacity"
                      style={{
                        background: `radial-gradient(240px circle at ${spotlightCoord.x}px ${spotlightCoord.y}px, color-mix(in srgb, var(--color-primary, #EA580C) 24%, transparent), transparent 75%)`,
                      }}
                    />
                  )}
                  {renderMotionAccent(item)}
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg shadow-lg transition-transform duration-300 group-hover:scale-[1.02]">
                    <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
                    <span
                      className="absolute bottom-2 end-2 rounded-md px-2.5 py-1 text-xs font-black shadow-xl tabular-nums"
                      style={primaryBtnStyle}
                    >
                      {formatMoney(item.basePrice, restaurant.currency, isEn)}
                    </span>
                  </div>
                  <div className="relative z-10 mt-3.5 space-y-2">
                    <h3 className="text-base font-black">{isAr ? item.nameAr : item.nameEn}</h3>
                    <p className="line-clamp-2 text-xs opacity-75">
                      {isAr ? item.descriptionAr : item.descriptionEn}
                    </p>
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-[11px] opacity-65 tabular-nums">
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
              );
            })}
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // 4. SPLIT DIFF COMPARISON + STAT RIBBON (daisy-diff-compare)
  // =========================================================================
  if (layoutType === 'daisy-diff-compare') {
    const compareLeft = availableItems[0];
    const compareRight = availableItems[3] ?? availableItems[1] ?? availableItems[0];

    return (
      <div className="min-h-full overflow-x-hidden pb-16" style={pageStyle}>
        <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs opacity-75">
              {isAr
                ? 'اسحب الفاصل للمقارنة المباشرة بين أشهر طبقين'
                : 'Drag divider slider to compare two signature platters'}
            </p>
            <div className="flex items-center divide-x border text-xs rtl:divide-x-reverse" style={surfaceStyle}>
              <div className="px-3 py-1.5 text-center">
                <p className="text-[10px] opacity-60">{isAr ? 'الأصناف' : 'Dishes'}</p>
                <p className="font-black tabular-nums">{availableItems.length}</p>
              </div>
              <div className="px-3 py-1.5 text-center">
                <p className="text-[10px] opacity-60">{isAr ? 'التقييم' : 'Rating'}</p>
                <p className="font-black tabular-nums" style={{ color: 'var(--color-primary, var(--soufra-accent))' }}>
                  4.9★
                </p>
              </div>
            </div>
          </div>

          {compareLeft && compareRight && (
            <div
              className="relative h-56 w-full overflow-hidden border shadow-lg select-none sm:h-72"
              style={surfaceStyle}
            >
              <img
                src={compareRight.imageUrl || getMenuPreviewImage('pizza')}
                alt={isAr ? compareRight.nameAr : compareRight.nameEn}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - diffPercent}% 0 0)` }}
              >
                <img
                  src={compareLeft.imageUrl || getMenuPreviewImage('grill')}
                  alt={isAr ? compareLeft.nameAr : compareLeft.nameEn}
                  className="h-full w-full object-cover"
                />
              </div>
              <div
                className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-white shadow-xl"
                style={{ left: `${diffPercent}%` }}
              >
                <div
                  className="absolute top-1/2 -start-4 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-xs font-black text-white shadow-lg"
                  style={{ backgroundColor: 'var(--color-primary, var(--soufra-accent))' }}
                >
                  ⇄
                </div>
              </div>
              <input
                type="range"
                min={8}
                max={92}
                value={diffPercent}
                onChange={(e) => setDiffPercent(Number(e.target.value))}
                aria-label="Compare dishes slider"
                className="absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
              />
              <div className="pointer-events-none absolute bottom-3 start-3 z-10 rounded-lg bg-black/75 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-xs">
                {isAr ? compareLeft.nameAr : compareLeft.nameEn} ·{' '}
                {formatMoney(compareLeft.basePrice, restaurant.currency, isEn)}
              </div>
              <div className="pointer-events-none absolute bottom-3 end-3 z-10 rounded-lg bg-black/75 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-xs">
                {isAr ? compareRight.nameAr : compareRight.nameEn} ·{' '}
                {formatMoney(compareRight.basePrice, restaurant.currency, isEn)}
              </div>
            </div>
          )}

          <div className="mt-5">{renderCategoryPills()}</div>

          <div className={`mt-5 ${getRepoGridColsClass(restaurant.menuColumns)} gap-4`}>
            {items.map((item) => {
              const activeSize = inlineSizes[item.id] ?? item.sizes?.[0];
              return (
                <div
                  key={item.id}
                  onClick={() => onOpenCustomize(item)}
                  className="theme-surface flex cursor-pointer flex-col gap-3 border p-3.5 sm:flex-row"
                  style={surfaceStyle}
                >
                  <img
                    src={item.imageUrl || getMenuPreviewImage('grill')}
                    alt={isAr ? item.nameAr : item.nameEn}
                    className="h-32 w-full shrink-0 rounded-lg object-cover sm:h-28 sm:w-28"
                  />
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-black">{isAr ? item.nameAr : item.nameEn}</h3>
                        <span
                          className="shrink-0 text-sm font-black tabular-nums"
                          style={{ color: 'var(--color-primary, var(--soufra-accent))' }}
                        >
                          {formatMoney(activeSize ? activeSize.price : item.basePrice, restaurant.currency, isEn)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs opacity-70">
                        {isAr ? item.descriptionAr : item.descriptionEn}
                      </p>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
                      {item.sizes && item.sizes.length > 0 ? (
                        <div
                          className="inline-flex overflow-hidden rounded-lg border"
                          style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                        >
                          {item.sizes.slice(0, 3).map((s) => {
                            const selected = activeSize?.nameAr === s.nameAr && activeSize?.nameEn === s.nameEn;
                            return (
                              <button
                                key={s.nameEn}
                                type="button"
                                onClick={() => setInlineSizes((p) => ({ ...p, [item.id]: s }))}
                                className="px-2 py-1 text-[10px] font-bold"
                                style={{
                                  backgroundColor: selected
                                    ? 'var(--color-secondary, #0F172A)'
                                    : 'transparent',
                                  color: selected ? '#FFFFFF' : 'var(--color-base-content, var(--soufra-heading))',
                                }}
                              >
                                {isAr ? s.nameAr : s.nameEn}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="text-[11px] opacity-60">
                          {item.calories ? `${item.calories} kcal` : `${item.ordersCount}+`}
                        </span>
                      )}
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
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // 5. SORTABLE DATA TABLE WORKBENCH (shadcn-sheet-table)
  // =========================================================================
  if (layoutType === 'shadcn-sheet-table') {
    const sortedRows = [...items]
      .filter((item) => {
        if (tableOnlySpicy && !item.isSpicy) return false;
        if (tableOnlyChef && item.badge === 'none') return false;
        return true;
      })
      .sort((a, b) => {
        const av =
          tableSortKey === 'price'
            ? a.basePrice
            : tableSortKey === 'calories'
              ? (a.calories ?? 450)
              : a.ordersCount;
        const bv =
          tableSortKey === 'price'
            ? b.basePrice
            : tableSortKey === 'calories'
              ? (b.calories ?? 450)
              : b.ordersCount;
        return tableSortDir === 'asc' ? av - bv : bv - av;
      });

    const toggleSort = (key: 'price' | 'calories' | 'orders') => {
      if (tableSortKey === key) setTableSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
      else {
        setTableSortKey(key);
        setTableSortDir('asc');
      }
    };

    return (
      <div className="min-h-full overflow-x-hidden pb-16" style={pageStyle}>
        <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-52">
                <Search className="pointer-events-none absolute top-1/2 start-2.5 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={isAr ? 'بحث سريع...' : 'Quick filter...'}
                  className="w-full border py-1.5 ps-8 pe-3 text-xs focus:outline-none"
                  style={inactiveTabStyle}
                />
              </div>
              <button
                type="button"
                onClick={() => setTableOnlySpicy((v) => !v)}
                className="inline-flex items-center gap-1 border px-2.5 py-1.5 text-xs font-bold"
                style={tableOnlySpicy ? primaryBtnStyle : inactiveTabStyle}
              >
                <Flame className="h-3.5 w-3.5" />
                <span>{isAr ? 'حار' : 'Spicy'}</span>
              </button>
              <button
                type="button"
                onClick={() => setTableOnlyChef((v) => !v)}
                className="inline-flex items-center gap-1 border px-2.5 py-1.5 text-xs font-bold"
                style={tableOnlyChef ? primaryBtnStyle : inactiveTabStyle}
              >
                <ChefHat className="h-3.5 w-3.5" />
                <span>{isAr ? 'مميز' : 'Featured'}</span>
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTableMode('table')}
                className="inline-flex items-center gap-1 border px-2.5 py-1.5 text-xs font-bold"
                style={tableMode === 'table' ? primaryBtnStyle : inactiveTabStyle}
              >
                <Table2 className="h-3.5 w-3.5" />
                <span>{isAr ? 'جدول' : 'Table'}</span>
              </button>
              <button
                type="button"
                onClick={() => setTableMode('cards')}
                className="inline-flex items-center gap-1 border px-2.5 py-1.5 text-xs font-bold"
                style={tableMode === 'cards' ? primaryBtnStyle : inactiveTabStyle}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>{isAr ? 'كروت' : 'Cards'}</span>
              </button>
            </div>
          </div>

          <div className="mt-3">{renderCategoryPills()}</div>

          {tableMode === 'table' ? (
            <div className="mt-5 overflow-x-auto border" style={surfaceStyle}>
              <table className="w-full text-start text-xs">
                <thead className="border-b text-[11px] uppercase opacity-75" style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}>
                  <tr>
                    <th className="px-4 py-3 text-start">{isAr ? 'الصنف' : 'Dish'}</th>
                    <th className="hidden px-3 py-3 text-start sm:table-cell">{isAr ? 'القسم' : 'Section'}</th>
                    <th className="px-3 py-3 text-start">
                      <button type="button" onClick={() => toggleSort('orders')} className="inline-flex items-center gap-1 font-bold hover:underline">
                        <span>{isAr ? 'الشعبية' : 'Orders'}</span>
                        <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="hidden px-3 py-3 text-start md:table-cell">
                      <button type="button" onClick={() => toggleSort('calories')} className="inline-flex items-center gap-1 font-bold hover:underline">
                        <span>{isAr ? 'السعرات' : 'kcal'}</span>
                        <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-3 py-3 text-start">
                      <button type="button" onClick={() => toggleSort('price')} className="inline-flex items-center gap-1 font-bold hover:underline">
                        <span>{isAr ? 'السعر' : 'Price'}</span>
                        <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-end">{isAr ? 'إضافة' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}>
                  {sortedRows.map((item) => {
                    const cat = categories.find((c) => c.id === item.categoryId);
                    return (
                      <tr key={item.id} className="transition hover:bg-black/5">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <button type="button" onClick={() => onOpenCustomize(item)} className="h-10 w-10 shrink-0 overflow-hidden rounded-md">
                              <img src={item.imageUrl || getMenuPreviewImage('grill')} alt="" className="h-full w-full object-cover" />
                            </button>
                            <button type="button" onClick={() => onOpenCustomize(item)} className="text-start font-bold hover:underline">
                              {isAr ? item.nameAr : item.nameEn}
                            </button>
                          </div>
                        </td>
                        <td className="hidden px-3 py-2.5 opacity-70 sm:table-cell">
                          {cat ? (isAr ? cat.nameAr : cat.nameEn) : '—'}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums opacity-75">{item.ordersCount}+</td>
                        <td className="hidden px-3 py-2.5 tabular-nums opacity-75 md:table-cell">{item.calories ?? 450}</td>
                        <td className="px-3 py-2.5 font-black tabular-nums" style={{ color: 'var(--color-primary, var(--soufra-accent))' }}>
                          {formatMoney(item.basePrice, restaurant.currency, isEn)}
                        </td>
                        <td className="px-4 py-2.5 text-end">
                          <RepoQtyControl
                            item={item}
                            qty={getQty(item.id)}
                            isEn={isEn}
                            onQuickAdd={onQuickAdd}
                            onQuickDecrement={onQuickDecrement}
                            onOpenCustomize={onOpenCustomize}
                            compact
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={`mt-5 ${getRepoGridColsClass(restaurant.menuColumns)} gap-3`}>
              {sortedRows.map((item) => (
                <div key={item.id} onClick={() => onOpenCustomize(item)} className="theme-surface flex cursor-pointer items-center gap-3 border p-3" style={surfaceStyle}>
                  <img src={item.imageUrl || getMenuPreviewImage('grill')} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold">{isAr ? item.nameAr : item.nameEn}</p>
                    <p className="mt-1 text-xs font-black tabular-nums" style={{ color: 'var(--color-primary, var(--soufra-accent))' }}>
                      {formatMoney(item.basePrice, restaurant.currency, isEn)}
                    </p>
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
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 6. OPEN BOOK FLIPPER (book-flip-pages)
  // =========================================================================
  if (layoutType === 'book-flip-pages') {
    const spreads: Array<[typeof categories[number], typeof categories[number] | undefined]> = [];
    for (let i = 0; i < categories.length; i += 2) {
      spreads.push([categories[i], categories[i + 1]]);
    }
    const safeSpread = spreads[bookSpreadIdx % Math.max(spreads.length, 1)];

    return (
      <div className="min-h-full overflow-x-hidden pb-16" style={pageStyle}>
        <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <BookOpen className="h-5 w-5" style={{ color: 'var(--color-primary, var(--soufra-accent))' }} />
              <p className="text-xs font-bold opacity-75">
                {isAr ? `صفحة ${bookSpreadIdx + 1} من ${Math.max(spreads.length, 1)}` : `Spread ${bookSpreadIdx + 1} of ${Math.max(spreads.length, 1)}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={bookSpreadIdx === 0}
                onClick={() => setBookSpreadIdx((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 border px-3 py-1.5 text-xs font-bold disabled:opacity-40"
                style={inactiveTabStyle}
              >
                {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
                <span>{isAr ? 'الصفحة السابقة' : 'Prev Spread'}</span>
              </button>
              <button
                type="button"
                disabled={bookSpreadIdx >= spreads.length - 1}
                onClick={() => setBookSpreadIdx((p) => Math.min(spreads.length - 1, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold disabled:opacity-40"
                style={primaryBtnStyle}
              >
                <span>{isAr ? 'اقلب الصفحة' : 'Flip Page'}</span>
                {isAr ? <ArrowLeft className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {safeSpread && (
            <motion.div
              key={bookSpreadIdx}
              initial={isAnimated ? { rotateY: isAr ? -14 : 14, opacity: 0.65 } : false}
              animate={{ rotateY: 0, opacity: 1 }}
              transition={{ duration: 0.4 }}
              className="grid grid-cols-1 overflow-hidden border shadow-2xl lg:grid-cols-2"
              style={surfaceStyle}
            >
              {safeSpread.map((pageCat, pageIdx) => {
                if (!pageCat) return null;
                const pageItems = availableItems.filter((it) => it.categoryId === pageCat.id);
                return (
                  <div
                    key={pageCat.id}
                    className={`p-5 sm:p-7 ${pageIdx === 0 ? 'border-b lg:border-b-0 lg:border-e' : ''}`}
                    style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                  >
                    <div
                      className="mb-4 flex items-baseline justify-between border-b-2 pb-2"
                      style={{ borderColor: 'var(--color-primary, var(--soufra-accent))' }}
                    >
                      <h2 className="text-lg font-black" style={{ color: 'var(--color-primary, var(--soufra-accent))' }}>
                        {isAr ? pageCat.nameAr : pageCat.nameEn}
                      </h2>
                      <span className="text-xs font-bold opacity-60 tabular-nums">
                        {isAr ? `ص ${bookSpreadIdx * 2 + pageIdx + 1}` : `P.${bookSpreadIdx * 2 + pageIdx + 1}`}
                      </span>
                    </div>
                    <div className="space-y-3">
                      {pageItems.map((item) => (
                        <div
                          key={item.id}
                          onClick={() => onOpenCustomize(item)}
                          className="flex cursor-pointer items-center gap-3 border-b border-dotted pb-3 last:border-b-0"
                          style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                        >
                          <img
                            src={item.imageUrl || getMenuPreviewImage('grill')}
                            alt=""
                            className="h-14 w-14 shrink-0 rounded-lg border object-cover"
                            style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold">{isAr ? item.nameAr : item.nameEn}</p>
                            <p className="line-clamp-1 text-[11px] opacity-70">{isAr ? item.descriptionAr : item.descriptionEn}</p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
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
                );
              })}
            </motion.div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 7. NEEDLE AR TABLE PLACER (needle-ar-table-view)
  // =========================================================================
  if (layoutType === 'needle-ar-table-view') {
    const activePlate = availableItems.find((i) => i.id === arItemId) ?? availableItems[0];
    const surfaceBg =
      arSurface === 'oak'
        ? 'linear-gradient(135deg, #5C3D28 0%, #3E2616 100%)'
        : arSurface === 'marble'
          ? 'linear-gradient(135deg, #F3F4F6 0%, #D1D5DB 100%)'
          : 'linear-gradient(135deg, #161A20 0%, #0A0C0F 100%)';

    return (
      <div className="min-h-full overflow-x-hidden pb-16" style={pageStyle}>
        <section className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
          <div
            className="grid grid-cols-1 overflow-hidden border shadow-2xl lg:grid-cols-12"
            style={{ ...surfaceStyle, borderColor: 'var(--color-primary, var(--soufra-accent))' }}
          >
            <div
              className="relative flex min-h-[290px] items-center justify-center overflow-hidden p-6 lg:col-span-7"
              style={{ background: surfaceBg, filter: `brightness(${arLight}%)` }}
            >
              <div className="pointer-events-none absolute inset-4 rounded-xl border border-dashed border-white/25" />
              <span className="pointer-events-none absolute top-6 start-6 rounded bg-black/65 px-2 py-0.5 text-[10px] font-black text-white">
                AR SCALE: {arScale}x · Ø {Math.round(28 * arScale)} cm
              </span>
              {activePlate && (
                <div
                  className="relative overflow-hidden rounded-full border-4 border-white/80 shadow-[0_28px_60px_rgba(0,0,0,0.65)] transition-transform duration-300"
                  style={{ width: 185, height: 185, transform: `scale(${arScale})` }}
                >
                  <img src={activePlate.imageUrl || getMenuPreviewImage('grill')} alt="" className="h-full w-full object-cover" />
                </div>
              )}
            </div>

            {activePlate && (
              <div className="flex flex-col justify-between gap-4 p-5 lg:col-span-5">
                <div className="space-y-3">
                  <p className="text-[11px] font-black" style={{ color: 'var(--color-primary, var(--soufra-accent))' }}>
                    AR TABLE SIMULATOR
                  </p>
                  <h2 className="text-xl font-black">{isAr ? activePlate.nameAr : activePlate.nameEn}</h2>
                  <p className="text-xs opacity-75">{isAr ? activePlate.descriptionAr : activePlate.descriptionEn}</p>

                  <div className="space-y-2 pt-2">
                    <p className="text-[11px] font-bold opacity-75">{isAr ? 'خامة سطح الطاولة:' : 'Table Surface:'}</p>
                    <div className="grid grid-cols-3 gap-1.5 text-xs font-bold">
                      {(['basalt', 'oak', 'marble'] as const).map((surf) => (
                        <button
                          key={surf}
                          type="button"
                          onClick={() => setArSurface(surf)}
                          className="border py-1.5"
                          style={arSurface === surf ? primaryBtnStyle : inactiveTabStyle}
                        >
                          {surf === 'basalt' ? (isAr ? 'بازلت' : 'Basalt') : surf === 'oak' ? (isAr ? 'بلوط' : 'Oak') : (isAr ? 'رخام' : 'Marble')}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <p className="mb-1 text-[11px] font-bold opacity-75">
                        <Maximize2 className="me-1 inline h-3 w-3" />
                        {isAr ? 'الحجم' : 'Scale'}
                      </p>
                      <div className="flex gap-1 text-[11px] font-bold">
                        {([1, 1.35, 1.7] as const).map((sc) => (
                          <button
                            key={sc}
                            type="button"
                            onClick={() => setArScale(sc)}
                            className="flex-1 border py-1"
                            style={arScale === sc ? primaryBtnStyle : inactiveTabStyle}
                          >
                            {sc}x
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="mb-1 text-[11px] font-bold opacity-75">
                        <Sun className="me-1 inline h-3 w-3" />
                        {isAr ? 'الإضاءة' : 'Light'}
                      </p>
                      <input
                        type="range"
                        min={65}
                        max={125}
                        value={arLight}
                        onChange={(e) => setArLight(Number(e.target.value))}
                        className="w-full accent-teal-400"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t pt-3" style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}>
                  <DishBeforeAfterPrice
                    item={activePlate}
                    currency={restaurant.currency}
                    accentColor="var(--color-primary, var(--soufra-accent))"
                    sizeClass="text-lg"
                  />
                  <RepoQtyControl
                    item={activePlate}
                    qty={getQty(activePlate.id)}
                    isEn={isEn}
                    onQuickAdd={onQuickAdd}
                    onQuickDecrement={onQuickDecrement}
                    onOpenCustomize={onOpenCustomize}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="mt-6">{renderCategoryPills()}</div>
          <div className={`mt-4 ${getRepoGridColsClass(restaurant.menuColumns, 4)} gap-3`}>
            {items.map((item) => (
              <div
                key={item.id}
                onClick={() => setArItemId(item.id)}
                className="theme-surface cursor-pointer overflow-hidden border transition hover:-translate-y-0.5"
                style={{
                  ...surfaceStyle,
                  borderColor:
                    activePlate?.id === item.id
                      ? 'var(--color-primary, var(--soufra-accent))'
                      : 'var(--color-base-300, var(--soufra-border))',
                }}
              >
                <div className="aspect-[16/10] w-full overflow-hidden">
                  <img src={item.imageUrl || getMenuPreviewImage('grill')} alt="" className="h-full w-full object-cover" />
                </div>
                <div className="flex items-center justify-between gap-2 p-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">{isAr ? item.nameAr : item.nameEn}</p>
                    <p className="text-[11px] font-black tabular-nums" style={{ color: 'var(--color-primary, var(--soufra-accent))' }}>
                      {formatMoney(item.basePrice, restaurant.currency, isEn)}
                    </p>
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
            ))}
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // 8. SELF-SERVICE TOUCH KIOSK (self-order-kiosk)
  // =========================================================================
  if (layoutType === 'self-order-kiosk') {
    const activeCatObj = categories.find((c) => c.id === selectedCategory);
    return (
      <div className="flex min-h-full flex-col overflow-x-hidden" style={pageStyle}>
        <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-12 gap-3 px-3 py-4 sm:gap-5 sm:px-6">
          <aside className="col-span-4 space-y-2 sm:col-span-3">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="flex w-full flex-col items-center gap-1.5 border p-2.5 text-center transition"
              style={selectedCategory === 'all' ? primaryBtnStyle : inactiveTabStyle}
            >
              <img src={getMenuPreviewImage('hero')} alt="" className="h-11 w-11 rounded-full object-cover" />
              <span className="text-[11px] font-black">{isAr ? 'كل الأقسام' : 'All'}</span>
            </button>
            {categories.map((cat) => {
              const catImg = allItems.find((i) => i.categoryId === cat.id)?.imageUrl ?? getMenuPreviewImage('grill');
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className="flex w-full flex-col items-center gap-1.5 border p-2.5 text-center transition"
                  style={selectedCategory === cat.id ? primaryBtnStyle : inactiveTabStyle}
                >
                  <img src={catImg} alt="" className="h-11 w-11 rounded-full object-cover" />
                  <span className="line-clamp-2 text-[11px] font-bold">{isAr ? cat.nameAr : cat.nameEn}</span>
                </button>
              );
            })}
          </aside>

          <main className="col-span-8 space-y-4 sm:col-span-9">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-black sm:text-2xl">
                {activeCatObj
                  ? isAr
                    ? activeCatObj.nameAr
                    : activeCatObj.nameEn
                  : isAr
                    ? restaurant.nameAr
                    : restaurant.nameEn}
              </h2>
              <span
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-extrabold tabular-nums"
                style={{
                  borderColor: 'var(--color-primary, var(--soufra-accent))',
                  color: 'var(--color-primary, var(--soufra-accent))',
                }}
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>{totalSelectedCount} {isAr ? 'بالسلة' : 'in bag'}</span>
              </span>
            </div>

            <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-3`}>
              {items.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onOpenCustomize(item)}
                  className="theme-surface flex cursor-pointer flex-col justify-between overflow-hidden border shadow-xs"
                  style={surfaceStyle}
                >
                  <div className="aspect-[16/10] w-full overflow-hidden">
                    <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
                  </div>
                  <div className="p-3">
                    <p className="truncate text-sm font-black">{isAr ? item.nameAr : item.nameEn}</p>
                    <div className="mt-2.5 flex items-center justify-between gap-2">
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
      </div>
    );
  }

  // =========================================================================
  // 9. KINETIC DUAL MARQUEE CARDS (kinetic-ticker-cards)
  // =========================================================================
  if (layoutType === 'kinetic-ticker-cards') {
    const marqueeLabels = categories.map((c) => (isAr ? c.nameAr : c.nameEn));
    return (
      <div className="min-h-full overflow-x-hidden pb-16" style={pageStyle}>
        {marqueeLabels.length > 0 && (
          <div
            className="overflow-hidden border-b py-2"
            style={{
              borderColor: 'var(--color-base-300, var(--soufra-border))',
              backgroundColor: 'var(--color-primary, var(--soufra-accent))',
              color: 'var(--color-primary-content, #FFFFFF)',
            }}
          >
            <div className={`flex w-max gap-8 whitespace-nowrap text-xs font-black ${isAnimated ? (isAr ? 'animate-ticker-rtl' : 'animate-ticker-ltr') : ''}`}>
              {[...marqueeLabels, ...marqueeLabels].map((lbl, idx) => (
                <span key={idx} className="inline-flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{lbl}</span>
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">{renderCategoryPills()}</div>
        <main className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
          <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-4`}>
            {items.map((item) => (
              <motion.div
                key={item.id}
                whileHover={isAnimated ? { y: -6, scale: 1.015 } : undefined}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                onClick={() => onOpenCustomize(item)}
                className="theme-surface relative flex cursor-pointer flex-col overflow-hidden border"
                style={surfaceStyle}
              >
                {renderMotionAccent(item)}
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
                  {item.badge !== 'none' && (
                    <span
                      className="absolute top-2.5 start-2.5 animate-pulse rounded-md px-2 py-0.5 text-[10px] font-black shadow"
                      style={{ backgroundColor: 'var(--color-accent, #FBBF24)', color: '#111827' }}
                    >
                      HOT ★
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <h3 className="text-base font-black">{isAr ? item.nameAr : item.nameEn}</h3>
                    <p className="mt-1 line-clamp-2 text-xs opacity-75">
                      {isAr ? item.descriptionAr : item.descriptionEn}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between pt-2">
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
              </motion.div>
            ))}
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // 10. SWISS BAUHAUS ARCHITECTURAL POSTER (swiss-bauhaus-grid)
  // =========================================================================
  if (layoutType === 'swiss-bauhaus-grid') {
    return (
      <div className="min-h-full overflow-x-hidden pb-16" style={pageStyle}>
        <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
          <div className="grid grid-cols-12 border-2" style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}>
            <div className="col-span-12 border-b-2 p-5 sm:col-span-8 sm:border-b-0 sm:border-e-2" style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}>
              <p className="text-[11px] font-black tracking-widest uppercase" style={{ color: 'var(--color-primary, var(--soufra-accent))' }}>
                SWISS EDITORIAL EDITION
              </p>
              <h2 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">
                {isAr ? restaurant.nameAr : restaurant.nameEn}
              </h2>
              <p className="mt-1 text-xs opacity-80">{isAr ? restaurant.taglineAr : restaurant.taglineEn}</p>
            </div>
            <div className="col-span-12 flex flex-col justify-center p-5 sm:col-span-4" style={primaryBtnStyle}>
              <p className="text-3xl font-black tabular-nums">{String(availableItems.length).padStart(2, '0')}</p>
              <p className="text-xs font-bold uppercase">{isAr ? 'أصناف المنيو الكاملة' : 'CURATED PLATES'}</p>
            </div>
          </div>

          <div className="mt-6 space-y-8">
            {categories.map((cat, idx) => {
              const catItems = items.filter((i) => i.categoryId === cat.id);
              if (catItems.length === 0) return null;
              return (
                <section key={cat.id} className="border-2" style={surfaceStyle}>
                  <div className="flex items-center justify-between border-b-2 px-4 py-3" style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}>
                    <div className="flex items-center gap-3">
                      <span className="px-2 py-0.5 text-lg font-black tabular-nums" style={primaryBtnStyle}>
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <h3 className="text-lg font-black">{isAr ? cat.nameAr : cat.nameEn}</h3>
                    </div>
                    <span className="text-xs font-bold opacity-60 tabular-nums">{catItems.length}×</span>
                  </div>
                  <div className={`${getRepoGridColsClass(restaurant.menuColumns)} divide-y sm:divide-x sm:divide-y-0 rtl:sm:divide-x-reverse`} style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}>
                    {catItems.map((item) => (
                      <div key={item.id} onClick={() => onOpenCustomize(item)} className="flex cursor-pointer items-center gap-3 border-b p-3.5" style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}>
                        <img src={item.imageUrl || getMenuPreviewImage('grill')} alt="" className="h-16 w-16 shrink-0 border object-cover" style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-black">{isAr ? item.nameAr : item.nameEn}</p>
                          <p className="line-clamp-1 text-[11px] opacity-70">{isAr ? item.descriptionAr : item.descriptionEn}</p>
                        </div>
                        <div className="flex flex-col items-end gap-1.5">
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
                </section>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 11. MORPHING EXPAND CARDS (morphing-expand-cards)
  // =========================================================================
  if (layoutType === 'morphing-expand-cards') {
    return (
      <div className="min-h-full overflow-x-hidden pb-16" style={pageStyle}>
        <div className="mx-auto max-w-5xl px-4 pt-5 sm:px-6">
          <p className="mb-3 text-xs opacity-75">
            {isAr
              ? 'اضغط على أي كارت لتمديده وعرض التفاصيل الكاملة في مكانه'
              : 'Tap any plate card to expand inline with full options'}
          </p>
          {renderCategoryPills()}
        </div>

        <main className="mx-auto mt-6 max-w-5xl px-4 sm:px-6">
          <div className={`${getRepoGridColsClass(restaurant.menuColumns)} gap-3`}>
            {items.map((item) => {
              const isExpanded = expandedCardId === item.id;
              return (
                <motion.div
                  key={item.id}
                  layout={isAnimated}
                  className={`theme-surface overflow-hidden border transition-shadow ${
                    isExpanded ? 'sm:col-span-full shadow-xl' : 'shadow-xs'
                  }`}
                  style={{
                    ...surfaceStyle,
                    borderColor: isExpanded
                      ? 'var(--color-primary, var(--soufra-accent))'
                      : 'var(--color-base-300, var(--soufra-border))',
                  }}
                >
                  <div
                    onClick={() => setExpandedCardId(isExpanded ? null : item.id)}
                    className={`flex cursor-pointer items-center gap-3 p-3 ${isExpanded ? 'border-b' : ''}`}
                    style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                  >
                    <div className={`${isExpanded ? 'h-24 w-32' : 'h-16 w-16'} shrink-0 overflow-hidden rounded-xl transition-all`}>
                      <img src={item.imageUrl || getMenuPreviewImage('grill')} alt="" className="h-full w-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-black">{isAr ? item.nameAr : item.nameEn}</h3>
                      <DishBeforeAfterPrice
                        item={item}
                        currency={restaurant.currency}
                        accentColor="var(--color-primary, var(--soufra-accent))"
                        sizeClass="text-xs"
                      />
                      {!isExpanded && (
                        <p className="mt-0.5 text-[11px] opacity-60">{isAr ? 'اضغط للتفاصيل ▾' : 'Tap to expand ▾'}</p>
                      )}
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
                  {isExpanded && (
                    <div className="space-y-3 p-4">
                      <p className="text-xs leading-relaxed opacity-85">
                        {isAr ? item.descriptionAr : item.descriptionEn}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-2 opacity-70 tabular-nums">
                          <Clock className="h-3.5 w-3.5" />
                          {item.calories ? `${item.calories} kcal` : `${item.ordersCount}+ ${isAr ? 'طلب' : 'orders'}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenCustomize(item)}
                          className="border px-3 py-1 text-xs font-bold"
                          style={{
                            borderColor: 'var(--color-primary, var(--soufra-accent))',
                            color: 'var(--color-primary, var(--soufra-accent))',
                            borderRadius: 'var(--radius-btn, 8px)',
                          }}
                        >
                          {isAr ? 'فتح خيارات الإضافات الكاملة' : 'Open Full Add-ons'}
                        </button>
                      </div>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // 12. SPLIT STAGE SPOTLIGHT + RAPID LIST (carousel-split-showcase)
  // =========================================================================
  const focalDish =
    availableItems.find((i) => i.id === stageSelectedId) ?? items[0] ?? availableItems[0];

  return (
    <div className="min-h-full overflow-x-hidden pb-16" style={pageStyle}>
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <div className="mb-4">{renderCategoryPills()}</div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {focalDish && (
            <div className="lg:sticky lg:top-20 lg:col-span-6 lg:self-start">
              <div className="theme-surface overflow-hidden border shadow-2xl" style={surfaceStyle}>
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  <DishMediaViewer item={focalDish} isEn={isEn} isRtl={isRtl} variant="modal_hero" />
                  <span
                    className="absolute bottom-3 end-3 rounded-lg px-3 py-1.5 text-sm font-black shadow-xl tabular-nums"
                    style={primaryBtnStyle}
                  >
                    {formatMoney(focalDish.basePrice, restaurant.currency, isEn)}
                  </span>
                </div>
                <div className="space-y-3 p-5">
                  <h2 className="text-xl font-black">{isAr ? focalDish.nameAr : focalDish.nameEn}</h2>
                  <p className="text-xs leading-relaxed opacity-80">
                    {isAr ? focalDish.descriptionAr : focalDish.descriptionEn}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <span className="text-xs opacity-70 tabular-nums">
                      {focalDish.calories ? `${focalDish.calories} kcal` : `${focalDish.ordersCount}+ ${isAr ? 'طلب' : 'orders'}`}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenCustomize(focalDish)}
                        className="border px-3 py-1.5 text-xs font-bold"
                        style={inactiveTabStyle}
                      >
                        {isAr ? 'خيارات الطبق' : 'Options'}
                      </button>
                      <RepoQtyControl
                        item={focalDish}
                        qty={getQty(focalDish.id)}
                        isEn={isEn}
                        onQuickAdd={onQuickAdd}
                        onQuickDecrement={onQuickDecrement}
                        onOpenCustomize={onOpenCustomize}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2.5 lg:col-span-6">
            {items.map((item) => {
              const active = focalDish?.id === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setStageSelectedId(item.id)}
                  className="theme-surface flex cursor-pointer items-center gap-3 border p-2.5 transition"
                  style={{
                    ...surfaceStyle,
                    borderColor: active
                      ? 'var(--color-primary, var(--soufra-accent))'
                      : 'var(--color-base-300, var(--soufra-border))',
                  }}
                >
                  <img src={item.imageUrl || getMenuPreviewImage('grill')} alt="" className="h-16 w-20 shrink-0 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{isAr ? item.nameAr : item.nameEn}</p>
                    <DishBeforeAfterPrice
                      item={item}
                      currency={restaurant.currency}
                      accentColor="var(--color-primary, var(--soufra-accent))"
                      sizeClass="text-xs"
                    />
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
        </div>
      </div>
    </div>
  );
};
