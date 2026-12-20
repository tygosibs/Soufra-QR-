import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Flame,
  Heart,
  Home,
  LayoutGrid,
  Minus,
  Plus,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { resolvePolaritySafeThemeColors } from '../../lib/contrastGuard';
import { MENU_THEMES_BY_ID } from '../../data/themes';
import { BuiltinThemeId, Category, CustomThemeRecord, ItemSize, MenuItem, Restaurant, ThemeId } from '../../types/soufra';
import { DishBeforeAfterPrice, DishOfferTag } from './DishOfferBadge';
import { DishMediaViewer } from './DishMediaViewer';
import { GadaanaBookletView } from './GadaanaBookletView';
import { RepoMenuThemeRenderers } from './RepoMenuThemeRenderers';

export interface CartEntry {
  key: string;
  item: MenuItem;
  sizeName?: string;
  addonNames: string[];
  unitPrice: number;
  quantity: number;
  notes?: string;
  guestName?: string;
}

function scopeCustomCss(cssCode: string | undefined, scopeClass: string): string {
  if (!cssCode || !cssCode.trim()) return '';
  const cleaned = cssCode
    .replace(/<\/?style[^>]*>/gi, '')
    .replace(/@import[^;]+;/gi, '')
    .trim();
  if (!cleaned) return '';
  if (cleaned.includes(`.${scopeClass}`)) return cleaned;
  // Prefix top-level CSS selectors safely so custom CSS never leaks outside the menu container
  return cleaned.replace(/(^|\})\s*([^@{}][^{]+)\{/g, (_match, brace, selector) => {
    const trimmed = String(selector).trim();
    if (!trimmed) return `${brace} `;
    const scopedSelectors = trimmed
      .split(',')
      .map((s) => {
        const part = s.trim();
        if (!part) return '';
        if (part.startsWith(':root') || part.startsWith('body')) return `.${scopeClass}`;
        return `.${scopeClass} ${part}`;
      })
      .filter(Boolean)
      .join(', ');
    return `${brace}\n${scopedSelectors} {`;
  });
}

interface MenuThemeLayoutsProps {
  themeId: ThemeId;
  customTheme?: CustomThemeRecord;
  restaurant: Restaurant;
  categories: Category[];
  items: MenuItem[];
  allItems: MenuItem[];
  selectedCategory: string;
  onSelectCategory: (catId: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  cart: CartEntry[];
  cartCount: number;
  cartSubtotal: number;
  onQuickAdd: (item: MenuItem) => void;
  onQuickAddVariant?: (item: MenuItem, size: ItemSize) => void;
  onQuickDecrement: (itemId: string) => void;
  onOpenCustomize: (item: MenuItem) => void;
  onOpenCart: () => void;
  favoriteIds?: string[];
  onToggleFavorite?: (itemId: string) => void;
  isEn: boolean;
  isRtl: boolean;
}

export function MenuThemeLayouts({
  themeId,
  customTheme,
  restaurant,
  categories,
  items,
  allItems,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  cart,
  cartCount,
  cartSubtotal,
  onQuickAdd,
  onQuickAddVariant,
  onQuickDecrement,
  onOpenCustomize,
  onOpenCart,
  favoriteIds = [],
  onToggleFavorite,
  isEn,
  isRtl,
}: MenuThemeLayoutsProps) {
  const [wheelIndex, setWheelIndex] = useState(0);
  const [reelIndex, setReelIndex] = useState(0);
  const [chatHistory, setChatHistory] = useState<Array<{ from: 'bot' | 'user'; text: string }>>([]);

  const getQty = (itemId: string) =>
    cart.filter((c) => c.item.id === itemId).reduce((s, c) => s + c.quantity, 0);

  const safeReelItems = items.length > 0 ? items : allItems;
  const activeReelItem = safeReelItems[reelIndex % Math.max(1, safeReelItems.length)];
  const activeWheelItem = safeReelItems[wheelIndex % Math.max(1, safeReelItems.length)];

  const cols = restaurant.menuColumns || 2;
  const gridColsClass =
    cols === 1
      ? 'grid-cols-1'
      : cols === 3
        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        : 'grid-cols-1 md:grid-cols-2';
  const forceDark = restaurant.colorMode === 'dark';
  const forceLight = restaurant.colorMode === 'light';

  // ============================================================================
  // CUSTOM INJECTED THEME ENGINE (100% Native React Interactivity + Blueprints)
  // ============================================================================
  if (customTheme) {
    const cfg = customTheme.layoutConfig;
    const isCustomDark = forceDark ? true : forceLight ? false : cfg.isDark;
    const guarded = resolvePolaritySafeThemeColors(
      isCustomDark,
      {
        bgHex: !cfg.isDark ? cfg.bgHex : '#FAF9F6',
        cardHex: !cfg.isDark ? cfg.cardHex : '#FFFFFF',
        headingHex: !cfg.isDark ? cfg.textHex : '#0B132B',
        textHex: !cfg.isDark ? cfg.mutedTextHex || '#334155' : '#334155',
        accentHex: restaurant.primaryColor || cfg.accentHex,
        borderHex: cfg.borderHex || '#E6D9C3',
        ...(restaurant.lightThemeColors || {}),
      },
      {
        bgHex: cfg.isDark ? cfg.bgHex : '#090D16',
        cardHex: cfg.isDark ? cfg.cardHex : '#131A29',
        headingHex: cfg.isDark ? cfg.textHex : '#F8FAFC',
        textHex: cfg.isDark ? cfg.mutedTextHex || '#CBD5E1' : '#CBD5E1',
        accentHex: restaurant.primaryColor || cfg.accentHex,
        borderHex: cfg.borderHex || '#1E293B',
        ...(restaurant.darkThemeColors || {}),
      },
    );
    const bgHex = guarded.bgHex;
    const cardHex = guarded.cardHex;
    const textHex = guarded.headingHex;
    const mutedHex = guarded.textHex;
    const accentHex = guarded.accentHex;
    const borderHex = guarded.borderHex;
    const radiusClass =
      cfg.cardRadius === 'sharp' ? 'rounded-lg' : cfg.cardRadius === 'pill' ? 'rounded-3xl' : 'rounded-2xl';
    const scopeClass = `soufra-ct-${customTheme.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const scopedCss = scopeCustomCss(customTheme.cssCode, scopeClass);
    const featuredItem = items[0];

    const renderCategoryButtons = (vertical = false) => (
      <div className={vertical ? 'space-y-2' : 'flex items-center gap-2 overflow-x-auto pb-1'}>
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className={`${vertical ? 'w-full text-start px-3 py-2.5' : 'px-3.5 py-2 shrink-0'} text-xs font-bold transition-colors ${
            cfg.categoryStyle === 'minimal_underline' && !vertical
              ? 'border-b-2 pb-1.5 rounded-none'
              : cfg.categoryStyle === 'pills'
                ? 'rounded-full border'
                : 'rounded-xl border'
          }`}
          style={
            selectedCategory === 'all'
              ? cfg.categoryStyle === 'minimal_underline' && !vertical
                ? { borderColor: accentHex, color: accentHex }
                : { backgroundColor: accentHex, color: '#FFFFFF', borderColor: accentHex }
              : {
                  backgroundColor: cfg.categoryStyle === 'minimal_underline' && !vertical ? 'transparent' : cardHex,
                  color: textHex,
                  borderColor: cfg.categoryStyle === 'minimal_underline' && !vertical ? 'transparent' : borderHex,
                }
          }
        >
          {isEn ? 'All Menu' : 'كل المنيو'}
        </button>

        {categories.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`${vertical ? 'w-full text-start px-3 py-2.5' : 'px-3.5 py-2 shrink-0'} text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                cfg.categoryStyle === 'minimal_underline' && !vertical
                  ? 'border-b-2 pb-1.5 rounded-none'
                  : cfg.categoryStyle === 'pills'
                    ? 'rounded-full border'
                    : 'rounded-xl border'
              }`}
              style={
                active
                  ? cfg.categoryStyle === 'minimal_underline' && !vertical
                    ? { borderColor: accentHex, color: accentHex }
                    : { backgroundColor: accentHex, color: '#FFFFFF', borderColor: accentHex }
                  : {
                      backgroundColor: cfg.categoryStyle === 'minimal_underline' && !vertical ? 'transparent' : cardHex,
                      color: textHex,
                      borderColor: cfg.categoryStyle === 'minimal_underline' && !vertical ? 'transparent' : borderHex,
                    }
              }
            >
              {cat.imageUrl && (
                <img src={cat.imageUrl} alt="" className="w-4 h-4 rounded-full object-cover shrink-0" />
              )}
              <span className="truncate">{isEn ? cat.nameEn : cat.nameAr}</span>
            </button>
          );
        })}
      </div>
    );

    const renderCustomCard = (item: MenuItem, idx: number) => {
      const qty = getQty(item.id);
      const isFav = favoriteIds.includes(item.id);
      const isBentoHero = cfg.archetype === 'bento_spotlight' && cols >= 2 && idx === 0;
      const isEditorialGrid = cfg.archetype === 'editorial_magazine' || cfg.archetype === 'neon_bistro' || isBentoHero;

      return (
        <div
          key={item.id}
          onClick={() => onOpenCustomize(item)}
          className={`soufra-ct-card soufra-tilt-card rouh-reveal cursor-pointer ${radiusClass} border overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 ${
            isBentoHero ? 'md:col-span-2' : ''
          } ${isEditorialGrid ? 'flex flex-col justify-between' : 'p-3.5 flex items-center gap-3.5'}`}
          style={{
            backgroundColor: cardHex,
            color: textHex,
            borderColor: borderHex,
          }}
        >
          {isEditorialGrid ? (
            <>
              <div className={`${isBentoHero ? 'h-56' : 'h-40'} relative overflow-hidden`}>
                <DishMediaViewer
                  item={item}
                  isEn={isEn}
                  isRtl={isRtl}
                  variant="card_cover"
                  imgClassName="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                {onToggleFavorite && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(item.id);
                    }}
                    className="absolute top-2.5 end-2.5 z-20 w-8 h-8 rounded-full bg-black/50 backdrop-blur flex items-center justify-center text-white"
                    aria-label="Favorite"
                  >
                    <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : 'text-white'}`} />
                  </button>
                )}
              </div>
              <div className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <h3 className="text-sm font-bold leading-snug">
                      {isEn ? item.nameEn : item.nameAr}
                    </h3>
                    <DishOfferTag item={item} isEn={isEn} accentColor={accentHex} compact />
                  </div>
                  <div className="shrink-0">
                    <DishBeforeAfterPrice item={item} currency={restaurant.currency} accentColor={accentHex} />
                  </div>
                </div>
                {cfg.showDescription !== false && (
                  <p className="text-xs line-clamp-2" style={{ color: mutedHex }}>
                    {isEn ? item.descriptionEn : item.descriptionAr}
                  </p>
                )}
                <div className="pt-1 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono tabular-nums" style={{ color: mutedHex }}>
                    {cfg.showCalories && item.calories
                      ? `${item.calories} kcal`
                      : item.sizes.length > 0 || item.addons.length > 0
                        ? isEn
                          ? 'Tap for options'
                          : 'اضغط للخيارات'
                        : ''}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {qty > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onQuickDecrement(item.id);
                          }}
                          className="w-7 h-7 rounded-lg border flex items-center justify-center font-bold"
                          style={{ borderColor: borderHex }}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-bold font-mono tabular-nums px-1">{qty}</span>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickAdd(item);
                      }}
                      className="px-3 py-1.5 rounded-lg text-white text-xs font-bold flex items-center gap-1"
                      style={{ backgroundColor: accentHex }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Add' : 'أضف'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div
                className={`w-20 h-20 overflow-hidden shrink-0 ${
                  cfg.archetype === 'cafe_minimal' ? 'rounded-full' : 'rounded-xl'
                }`}
              >
                <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_thumb" />
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h3 className="text-sm font-bold truncate">
                      {isEn ? item.nameEn : item.nameAr}
                    </h3>
                    <DishOfferTag item={item} isEn={isEn} accentColor={accentHex} compact />
                  </div>
                  {onToggleFavorite && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item.id);
                      }}
                      className="p-1 rounded-full hover:bg-black/10 shrink-0"
                      aria-label="Favorite"
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : 'opacity-50'}`} />
                    </button>
                  )}
                </div>
                {cfg.showDescription !== false && (
                  <p className="text-[11px] line-clamp-2" style={{ color: mutedHex }}>
                    {isEn ? item.descriptionEn : item.descriptionAr}
                  </p>
                )}
                <div className="pt-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <DishBeforeAfterPrice item={item} currency={restaurant.currency} accentColor={accentHex} />
                    {cfg.showCalories && item.calories && (
                      <span className="text-[10px] font-mono tabular-nums" style={{ color: mutedHex }}>
                        · {item.calories} kcal
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {qty > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onQuickDecrement(item.id);
                          }}
                          className="w-7 h-7 rounded-lg border flex items-center justify-center font-bold"
                          style={{ borderColor: borderHex }}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-bold font-mono tabular-nums px-0.5">{qty}</span>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickAdd(item);
                      }}
                      className="px-3 py-1.5 rounded-lg text-white text-xs font-bold flex items-center gap-1"
                      style={{ backgroundColor: accentHex }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Add' : 'أضف'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      );
    };

    return (
      <div
        className={`${scopeClass} ${radiusClass} border p-5 sm:p-6 space-y-6 shadow-xl`}
        style={{ backgroundColor: bgHex, color: textHex, borderColor: borderHex }}
      >
        {scopedCss && <style>{scopedCss}</style>}

        {/* Theme Hero Header */}
        <div
          className={`pb-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            cfg.heroStyle === 'crest_header' ? 'text-center sm:text-start' : ''
          }`}
          style={{ borderColor: borderHex }}
        >
          <div className="space-y-1">
            <div className="text-[11px] font-bold tracking-wide uppercase flex items-center gap-1.5" style={{ color: accentHex }}>
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isEn ? cfg.badgeEn || customTheme.nameEn : cfg.badgeAr || customTheme.nameAr}</span>
              <span className="opacity-70 font-mono">#{customTheme.number}</span>
            </div>
            <h2 className="text-2xl font-bold">{isEn ? restaurant.nameEn : restaurant.nameAr}</h2>
            {(customTheme.descriptionAr || customTheme.descriptionEn) && (
              <p className="text-xs" style={{ color: mutedHex }}>
                {isEn ? customTheme.descriptionEn : customTheme.descriptionAr}
              </p>
            )}
          </div>

          {cfg.showSearch !== false && (
            <div className="relative shrink-0">
              <Search className="w-3.5 h-3.5 opacity-60 absolute top-2.5 start-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={isEn ? 'Search menu...' : 'ابحث في المنيو...'}
                className="ps-8 pe-3 py-2 text-xs rounded-xl border w-full sm:w-56 outline-none"
                style={{ backgroundColor: cardHex, color: textHex, borderColor: borderHex }}
              />
            </div>
          )}
        </div>

        {/* Optional Split Feature Spotlight */}
        {cfg.heroStyle === 'split_feature' && featuredItem && (
          <div
            onClick={() => onOpenCustomize(featuredItem)}
            className={`cursor-pointer ${radiusClass} border overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-center`}
            style={{ backgroundColor: cardHex, borderColor: borderHex }}
          >
            <div className="sm:col-span-5 w-full h-44 relative overflow-hidden">
              <DishMediaViewer item={featuredItem} isEn={isEn} isRtl={isRtl} variant="card_cover" />
            </div>
            <div className="sm:col-span-7 p-5 space-y-2">
              <span className="text-[11px] font-bold uppercase" style={{ color: accentHex }}>
                {isEn ? 'Chef Spotlight' : 'ترشيح الشيف'}
              </span>
              <h3 className="text-lg font-bold">{isEn ? featuredItem.nameEn : featuredItem.nameAr}</h3>
              <p className="text-xs line-clamp-2" style={{ color: mutedHex }}>
                {isEn ? featuredItem.descriptionEn : featuredItem.descriptionAr}
              </p>
              <div className="pt-1 flex items-center justify-between gap-2">
                <DishBeforeAfterPrice item={featuredItem} currency={restaurant.currency} accentColor={accentHex} sizeClass="text-base" />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickAdd(featuredItem);
                  }}
                  className="px-4 py-2 rounded-xl text-white text-xs font-bold"
                  style={{ backgroundColor: accentHex }}
                >
                  + {isEn ? 'Quick Add' : 'إضافة سريعة'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Categories + Dish Grid (Side Rail or Top Rail) */}
        {cfg.categoryStyle === 'side_rail' ? (
          <div className="grid grid-cols-12 gap-4 items-start">
            <aside className="col-span-4 sm:col-span-3">{renderCategoryButtons(true)}</aside>
            <div className={`col-span-8 sm:col-span-9 grid ${gridColsClass} gap-3.5`}>
              {items.map((item, idx) => renderCustomCard(item, idx))}
            </div>
          </div>
        ) : (
          <>
            {renderCategoryButtons(false)}
            <div className={`grid ${gridColsClass} gap-4`}>
              {items.map((item, idx) => renderCustomCard(item, idx))}
            </div>
          </>
        )}

        {/* Sticky/Inline Checkout Footer */}
        {cartCount > 0 && (
          <div
            className="p-3.5 rounded-2xl border flex items-center justify-between gap-3"
            style={{ backgroundColor: cardHex, borderColor: borderHex }}
          >
            <div className="text-xs font-mono font-bold tabular-nums">
              {cartCount} {isEn ? 'Items' : 'أصناف'} · {cartSubtotal.toFixed(0)} {restaurant.currency}
            </div>
            <button
              type="button"
              onClick={onOpenCart}
              className="px-4 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-1.5"
              style={{ backgroundColor: accentHex }}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{isEn ? 'View Cart' : 'عرض السلة'}</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // REPO ARCHITECTURAL & 3D THEME ENGINE (theme-16 .. theme-45)
  // ============================================================================
  const matchedMeta = MENU_THEMES_BY_ID.get(themeId);
  if (matchedMeta && matchedMeta.number >= 16 && matchedMeta.layoutType) {
    return (
      <RepoMenuThemeRenderers
        layoutType={matchedMeta.layoutType}
        restaurant={restaurant}
        categories={categories}
        items={items}
        allItems={allItems}
        selectedCategory={selectedCategory}
        onSelectCategory={onSelectCategory}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        getQty={getQty}
        onQuickAdd={onQuickAdd}
        onQuickAddVariant={onQuickAddVariant}
        onQuickDecrement={onQuickDecrement}
        onOpenCustomize={onOpenCustomize}
        favoriteIds={favoriteIds}
        onToggleFavorite={onToggleFavorite}
        isEn={isEn}
        isRtl={isRtl}
        displayMode={restaurant.menuStudio?.displayMode || 'animated'}
      />
    );
  }

  // Silence unused import warning for BuiltinThemeId if referenced via ThemeId
  void (undefined as unknown as BuiltinThemeId);

  // ============================================================================
  // THEME 10: GADAANA INSTANT FLIPBOOK & PDF BOOKLET MENU (منيو الجدعنة)
  // ============================================================================
  if (themeId === 'theme-10') {
    return (
      <GadaanaBookletView
        restaurant={restaurant}
        categories={categories}
        items={allItems}
        onQuickAdd={onQuickAdd}
        onOpenCustomize={onOpenCustomize}
        onOpenCart={onOpenCart}
        cartCount={cartCount}
        isEn={isEn}
        isRtl={isRtl}
      />
    );
  }

  // ============================================================================
  // THEME 12: EDITORIAL LOOKBOOK (المجلة الفاخرة)
  // ============================================================================
  if (themeId === 'theme-12') {
    const edAccent = restaurant.primaryColor || '#BE185D';
    const featureDish = items[0];
    const remainingDishes = items.slice(1);
    return (
      <div
        className={`rounded-3xl border p-5 sm:p-7 space-y-6 shadow-xl ${
          forceDark ? 'bg-[#120F17] text-slate-100 border-white/10' : 'bg-[#FFFDF9] text-[#1C1917] border-[#EFE5D8]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-current/15">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-widest flex items-center gap-1.5" style={{ color: edAccent }}>
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isEn ? 'Editorial Lookbook Edition' : 'إصدار المجلة الفاخرة'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black mt-1">
              {isEn ? restaurant.nameEn : restaurant.nameAr}
            </h2>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 border transition-colors"
              style={
                selectedCategory === 'all'
                  ? { backgroundColor: edAccent, borderColor: edAccent, color: '#FFFFFF' }
                  : { borderColor: 'rgba(148,163,184,0.35)' }
              }
            >
              {isEn ? 'All Stories' : 'كل المختارات'}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 border transition-colors inline-flex items-center gap-1.5"
                style={
                  selectedCategory === cat.id
                    ? { backgroundColor: edAccent, borderColor: edAccent, color: '#FFFFFF' }
                    : { borderColor: 'rgba(148,163,184,0.35)' }
                }
              >
                {cat.imageUrl && <img src={cat.imageUrl} alt="" className="w-4 h-4 rounded-full object-cover" />}
                <span>{isEn ? cat.nameEn : cat.nameAr}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Hero Editorial Feature Spread */}
        {featureDish && (
          <div
            onClick={() => onOpenCustomize(featureDish)}
            className={`soufra-tilt-card rouh-reveal cursor-pointer rounded-3xl border overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-md ${
              forceDark ? 'bg-[#1B1622] border-white/10' : 'bg-white border-[#EFE5D8]'
            }`}
          >
            <div className="lg:col-span-7 h-56 sm:h-72 relative overflow-hidden">
              <DishMediaViewer item={featureDish} isEn={isEn} isRtl={isRtl} variant="card_cover" />
            </div>
            <div className="lg:col-span-5 p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: edAccent }}>
                    {isEn ? 'Cover Feature' : 'طبق العدد المختار'}
                  </span>
                  <DishOfferTag item={featureDish} isEn={isEn} accentColor={edAccent} />
                </div>
                <h3 className="text-xl sm:text-2xl font-black">
                  {isEn ? featureDish.nameEn : featureDish.nameAr}
                </h3>
                <p className="text-xs opacity-75 leading-relaxed line-clamp-3">
                  {isEn ? featureDish.descriptionEn : featureDish.descriptionAr}
                </p>
              </div>
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-current/10">
                <DishBeforeAfterPrice item={featureDish} currency={restaurant.currency} accentColor={edAccent} sizeClass="text-lg" />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickAdd(featureDish);
                  }}
                  className="px-4 py-2.5 rounded-xl text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                  style={{ backgroundColor: edAccent }}
                >
                  <Plus className="w-4 h-4" />
                  <span>{isEn ? 'Order Dish' : 'اطلب الطبق'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Gallery Grid */}
        <div className={`grid ${gridColsClass} gap-4`}>
          {remainingDishes.map((item) => {
            const isFav = favoriteIds.includes(item.id);
            const qty = getQty(item.id);
            return (
              <div
                key={item.id}
                onClick={() => onOpenCustomize(item)}
                className={`soufra-tilt-card rouh-reveal cursor-pointer rounded-2xl border overflow-hidden flex flex-col justify-between ${
                  forceDark ? 'bg-[#1B1622] border-white/10' : 'bg-white border-[#EFE5D8]'
                }`}
              >
                <div className="h-44 relative overflow-hidden">
                  <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
                  {onToggleFavorite && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item.id);
                      }}
                      className="absolute top-2.5 end-2.5 z-20 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center"
                      aria-label="Favorite"
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : 'text-white'}`} />
                    </button>
                  )}
                </div>
                <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-extrabold leading-snug">
                        {isEn ? item.nameEn : item.nameAr}
                      </h3>
                      <DishOfferTag item={item} isEn={isEn} accentColor={edAccent} compact />
                    </div>
                    <p className="text-xs opacity-70 line-clamp-2">
                      {isEn ? item.descriptionEn : item.descriptionAr}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-current/10 flex items-center justify-between gap-2">
                    <DishBeforeAfterPrice item={item} currency={restaurant.currency} accentColor={edAccent} />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickAdd(item);
                      }}
                      className="px-3.5 py-1.5 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1"
                      style={{ backgroundColor: edAccent }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{qty > 0 ? `(${qty})` : isEn ? 'Add' : 'أضف'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ============================================================================
  // THEME 13: FLOATING EXPRESS (الشرائح السريعة)
  // ============================================================================
  if (themeId === 'theme-13') {
    const expAccent = restaurant.primaryColor || '#F97316';
    return (
      <div className="space-y-4 pb-20">
        {/* Sticky Floating Category Thumbnails Strip */}
        <div
          className={`p-3 rounded-2xl border flex items-center gap-2.5 overflow-x-auto shadow-sm ${
            forceDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-orange-100'
          }`}
        >
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold shrink-0 transition-all ${
              selectedCategory === 'all' ? 'text-white shadow' : 'bg-black/5 dark:bg-white/5'
            }`}
            style={selectedCategory === 'all' ? { backgroundColor: expAccent } : undefined}
          >
            {isEn ? 'All Fast' : 'الكل سريع'}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 inline-flex items-center gap-2 transition-all ${
                selectedCategory === cat.id ? 'text-white shadow' : 'bg-black/5 dark:bg-white/5'
              }`}
              style={selectedCategory === cat.id ? { backgroundColor: expAccent } : undefined}
            >
              {cat.imageUrl && (
                <img src={cat.imageUrl} alt="" className="w-5 h-5 rounded-md object-cover shrink-0" />
              )}
              <span>{isEn ? cat.nameEn : cat.nameAr}</span>
            </button>
          ))}
        </div>

        <div className={`grid ${gridColsClass} gap-3`}>
          {items.map((item) => {
            const qty = getQty(item.id);
            return (
              <div
                key={item.id}
                onClick={() => onOpenCustomize(item)}
                className={`soufra-tilt-card rouh-reveal cursor-pointer p-3 rounded-2xl border flex items-center gap-3.5 shadow-xs ${
                  forceDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-orange-100 text-slate-900'
                }`}
              >
                <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0">
                  <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_thumb" />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold truncate">{isEn ? item.nameEn : item.nameAr}</h3>
                    <DishOfferTag item={item} isEn={isEn} accentColor={expAccent} compact />
                  </div>
                  <p className="text-[11px] opacity-70 line-clamp-1">
                    {isEn ? item.descriptionEn : item.descriptionAr}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <DishBeforeAfterPrice item={item} currency={restaurant.currency} accentColor={expAccent} />
                    <div className="flex items-center gap-1.5">
                      {qty > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onQuickDecrement(item.id);
                            }}
                            className="w-8 h-8 rounded-lg border border-current/20 flex items-center justify-center font-bold"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-mono font-extrabold tabular-nums px-1">{qty}</span>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onQuickAdd(item);
                        }}
                        className="w-9 h-9 rounded-xl text-white flex items-center justify-center shadow-xs"
                        style={{ backgroundColor: expAccent }}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {cartCount > 0 && (
          <div className="sticky bottom-3 inset-x-0 z-30 mt-4 flex justify-center px-4 pointer-events-none">
            <button
              type="button"
              onClick={onOpenCart}
              className="pointer-events-auto px-6 py-3 rounded-2xl text-white text-xs font-extrabold shadow-2xl flex items-center gap-3"
              style={{ backgroundColor: expAccent }}
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="font-mono tabular-nums">
                {cartCount} {isEn ? 'Items' : 'أصناف'} · {cartSubtotal.toFixed(0)} {restaurant.currency}
              </span>
              <span>· {isEn ? 'Checkout' : 'إتمام الطلب'}</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // THEME 14: 3D SPOTLIGHT GRID (بطاقات 3D التفاعلية)
  // ============================================================================
  if (themeId === 'theme-14') {
    const emeraldAccent = restaurant.primaryColor || '#10B981';
    const spotlightItem = items.find((i) => i.dailyDealActive || (i.originalPrice && i.originalPrice > i.basePrice)) || items[0];
    return (
      <div
        className={`rounded-3xl border p-5 sm:p-7 space-y-6 shadow-2xl ${
          forceDark ? 'bg-[#070B14] text-slate-100 border-slate-800' : 'bg-[#F0FDF4] text-slate-900 border-emerald-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-current/10">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider" style={{ color: emeraldAccent }}>
            <Sparkles className="w-4 h-4" />
            <span>{isEn ? '3D Interactive Spotlight Stage' : 'منصة البطاقات ثلاثية الأبعاد'}</span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="px-3 py-1.5 rounded-xl text-xs font-bold border shrink-0"
              style={
                selectedCategory === 'all'
                  ? { backgroundColor: emeraldAccent, borderColor: emeraldAccent, color: '#070B14' }
                  : { borderColor: 'rgba(148,163,184,0.3)' }
              }
            >
              {isEn ? 'All 3D Cards' : 'الكل'}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold border shrink-0"
                style={
                  selectedCategory === cat.id
                    ? { backgroundColor: emeraldAccent, borderColor: emeraldAccent, color: '#070B14' }
                    : { borderColor: 'rgba(148,163,184,0.3)' }
                }
              >
                {isEn ? cat.nameEn : cat.nameAr}
              </button>
            ))}
          </div>
        </div>

        {spotlightItem && (
          <div
            onClick={() => onOpenCustomize(spotlightItem)}
            className={`soufra-tilt-card rouh-reveal cursor-pointer rounded-3xl border p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center shadow-lg ${
              forceDark ? 'bg-[#101829] border-emerald-500/30' : 'bg-white border-emerald-200'
            }`}
          >
            <div className="md:col-span-5 h-48 rounded-2xl overflow-hidden">
              <DishMediaViewer item={spotlightItem} isEn={isEn} isRtl={isRtl} variant="card_cover" />
            </div>
            <div className="md:col-span-7 space-y-2.5">
              <DishOfferTag item={spotlightItem} isEn={isEn} accentColor={emeraldAccent} />
              <h3 className="text-xl font-black">{isEn ? spotlightItem.nameEn : spotlightItem.nameAr}</h3>
              <p className="text-xs opacity-75 line-clamp-2">
                {isEn ? spotlightItem.descriptionEn : spotlightItem.descriptionAr}
              </p>
              <div className="pt-1 flex items-center justify-between">
                <DishBeforeAfterPrice item={spotlightItem} currency={restaurant.currency} accentColor={emeraldAccent} sizeClass="text-lg" />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickAdd(spotlightItem);
                  }}
                  className="px-4 py-2 rounded-xl text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
                  style={{ backgroundColor: emeraldAccent }}
                >
                  <Plus className="w-4 h-4" />
                  <span>{isEn ? 'Add Spotlight' : 'أضف للطلب'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div className={`grid ${gridColsClass} gap-4`}>
          {items.map((item) => {
            const isFav = favoriteIds.includes(item.id);
            const qty = getQty(item.id);
            return (
              <div
                key={item.id}
                onClick={() => onOpenCustomize(item)}
                className={`soufra-tilt-card rouh-reveal cursor-pointer rounded-2xl border overflow-hidden flex flex-col justify-between ${
                  forceDark ? 'bg-[#101829] border-slate-800' : 'bg-white border-emerald-200'
                }`}
              >
                <div className="h-40 relative overflow-hidden">
                  <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
                  {onToggleFavorite && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item.id);
                      }}
                      className="absolute top-2.5 end-2.5 z-20 w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center"
                      aria-label="Favorite"
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : 'text-white'}`} />
                    </button>
                  )}
                </div>
                <div className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-extrabold">{isEn ? item.nameEn : item.nameAr}</h4>
                    <DishOfferTag item={item} isEn={isEn} accentColor={emeraldAccent} compact />
                  </div>
                  <p className="text-[11px] opacity-70 line-clamp-2">
                    {isEn ? item.descriptionEn : item.descriptionAr}
                  </p>
                  <div className="pt-1 flex items-center justify-between">
                    <DishBeforeAfterPrice item={item} currency={restaurant.currency} accentColor={emeraldAccent} />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickAdd(item);
                      }}
                      className="px-3.5 py-1.5 rounded-xl text-slate-950 text-xs font-extrabold"
                      style={{ backgroundColor: emeraldAccent }}
                    >
                      + {qty > 0 ? `(${qty})` : isEn ? 'Add' : 'أضف'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ============================================================================
  // THEME 15: COMPACT PRICE BOARD (قائمة الأسعار المدمجة)
  // ============================================================================
  if (themeId === 'theme-15') {
    const boardAccent = restaurant.primaryColor || '#0D9488';
    const visibleCategories =
      selectedCategory === 'all' ? categories : categories.filter((c) => c.id === selectedCategory);
    return (
      <div
        className={`max-w-4xl mx-auto rounded-2xl border p-5 sm:p-7 space-y-5 shadow-md ${
          forceDark ? 'bg-[#0F172A] text-slate-100 border-slate-800' : 'bg-[#F8FAFC] text-[#0F172A] border-[#CBD5E1]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-current/15">
          <div>
            <h2 className="text-xl font-black">{isEn ? restaurant.nameEn : restaurant.nameAr}</h2>
            <p className="text-xs opacity-70">
              {isEn ? 'Fast Tabular Price Board' : 'لوحة الأسعار والطلبات السريعة'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold border"
              style={
                selectedCategory === 'all'
                  ? { backgroundColor: boardAccent, borderColor: boardAccent, color: '#FFFFFF' }
                  : { borderColor: 'rgba(148,163,184,0.35)' }
              }
            >
              {isEn ? 'All' : 'الكل'}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold border"
                style={
                  selectedCategory === cat.id
                    ? { backgroundColor: boardAccent, borderColor: boardAccent, color: '#FFFFFF' }
                    : { borderColor: 'rgba(148,163,184,0.35)' }
                }
              >
                {isEn ? cat.nameEn : cat.nameAr}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          {visibleCategories.map((cat) => {
            const catDishes = items.filter((i) => i.categoryId === cat.id);
            if (catDishes.length === 0) return null;
            return (
              <section key={cat.id} className="space-y-2">
                <div
                  className="flex items-center justify-between px-3 py-2 rounded-xl border font-extrabold text-xs"
                  style={{ borderColor: `${boardAccent}55`, color: boardAccent }}
                >
                  <span>{isEn ? cat.nameEn : cat.nameAr}</span>
                  <span className="font-mono">{catDishes.length}</span>
                </div>
                <div className={`grid ${cols > 1 ? gridColsClass : 'grid-cols-1'} gap-2`}>
                  {catDishes.map((item) => {
                    const qty = getQty(item.id);
                    return (
                      <div
                        key={item.id}
                        onClick={() => onOpenCustomize(item)}
                        className={`soufra-tilt-card rouh-reveal cursor-pointer px-3 py-2.5 rounded-xl border flex items-center justify-between gap-3 ${
                          forceDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={item.imageUrl}
                            alt={isEn ? item.nameEn : item.nameAr}
                            className="w-11 h-11 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold truncate">
                                {isEn ? item.nameEn : item.nameAr}
                              </span>
                              <DishOfferTag item={item} isEn={isEn} accentColor={boardAccent} compact />
                            </div>
                            <p className="text-[11px] opacity-65 truncate">
                              {isEn ? item.descriptionEn : item.descriptionAr}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <DishBeforeAfterPrice item={item} currency={restaurant.currency} accentColor={boardAccent} sizeClass="text-xs" />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onQuickAdd(item);
                            }}
                            className="px-2.5 py-1.5 rounded-lg text-white text-xs font-bold inline-flex items-center gap-1 min-h-[34px]"
                            style={{ backgroundColor: boardAccent }}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            {qty > 0 && <span className="font-mono">{qty}</span>}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  // ============================================================================
  // THEME 11: WHATSAPP INTERACTIVE CHAT MENU
  // ============================================================================
  if (themeId === 'theme-11') {
    const handleChatAdd = (item: MenuItem) => {
      onQuickAdd(item);
      setChatHistory((prev) => [
        ...prev.slice(-4),
        {
          from: 'user',
          text: `${isEn ? 'Add' : 'أضف'}: ${isEn ? item.nameEn : item.nameAr}`,
        },
        {
          from: 'bot',
          text: isEn
            ? `Added ${item.nameEn} (${item.basePrice} ${restaurant.currency}). Tap "Send Order" below whenever you're ready!`
            : `تمت إضافة ${item.nameAr} (${item.basePrice} ${restaurant.currency}) لسلتك. اضغط تأكيد الطلب بالأسفل عندما تكون جاهزاً!`,
        },
      ]);
    };

    const waAccent = restaurant.primaryColor || '#25D366';
    return (
      <div
        className={`max-w-3xl mx-auto rounded-2xl overflow-hidden border shadow-lg ${
          forceDark
            ? 'border-white/15 bg-[#0B141A] text-slate-100'
            : 'border-black/15 bg-[#EFEAE2] text-[#111B21]'
        }`}
      >
        {/* WhatsApp Top Chat Bar */}
        <div
          className="text-white px-4 py-3 flex items-center justify-between"
          style={{ backgroundColor: forceDark ? '#1F2C34' : '#075E54' }}
        >
          <div className="flex items-center gap-3">
            <img
              src={restaurant.logoUrl}
              alt={restaurant.nameEn}
              className="w-10 h-10 rounded-full object-cover border border-white/30"
            />
            <div>
              <div className="text-sm font-bold">
                {isEn ? restaurant.nameEn : restaurant.nameAr}
              </div>
              <div className="text-[11px] text-emerald-200">
                {isEn ? 'online · WhatsApp Interactive Menu' : 'متصل الآن · منيو واتساب التفاعلي'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCart}
            className="px-3 py-1.5 rounded-full text-white text-xs font-bold flex items-center gap-1.5"
            style={{ backgroundColor: waAccent }}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span className="tabular-nums">{cartCount}</span>
          </button>
        </div>

        {/* Chat Thread Canvas */}
        <div className="p-4 space-y-4 max-h-[680px] overflow-y-auto">
          {/* Welcome Bot Bubble */}
          <div
            className={`rounded-2xl rounded-ts-none p-3.5 shadow-sm max-w-[88%] space-y-2 text-xs ${
              forceDark ? 'bg-[#1F2C34] text-slate-100' : 'bg-white text-[#111B21]'
            }`}
          >
            <div className={`font-bold ${forceDark ? 'text-emerald-400' : 'text-[#075E54]'}`}>
              {isEn ? restaurant.nameEn : restaurant.nameAr}
            </div>
            <p className="leading-relaxed">
              {isEn
                ? 'Welcome! Pick a category below or tap any dish card to view details & customize.'
                : 'أهلاً بك! اختر القسم المناسب أو اضغط على أي طبق لعرض التفاصيل والإضافات.'}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onSelectCategory('all')}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-[#075E54] text-white border-[#075E54]'
                    : forceDark
                      ? 'bg-[#2A3942] text-slate-200 border-white/10'
                      : 'bg-[#F0F2F5] text-[#111B21] border-slate-200'
                }`}
              >
                {isEn ? 'All Menu' : 'كل المنيو'}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors inline-flex items-center gap-1.5 ${
                    selectedCategory === cat.id
                      ? 'bg-[#075E54] text-white border-[#075E54]'
                      : forceDark
                        ? 'bg-[#2A3942] text-slate-200 border-white/10'
                        : 'bg-[#F0F2F5] text-[#111B21] border-slate-200'
                  }`}
                >
                  {cat.imageUrl && (
                    <img src={cat.imageUrl} alt="" className="w-4 h-4 rounded-full object-cover shrink-0" />
                  )}
                  <span>{isEn ? cat.nameEn : cat.nameAr}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Dish Cards inside Chat Bubbles */}
          <div className={`grid ${gridColsClass} gap-2.5`}>
            {items.map((item) => {
              const qty = getQty(item.id);
              const isFav = favoriteIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  onClick={() => onOpenCustomize(item)}
                  className={`soufra-tilt-card rouh-reveal cursor-pointer rounded-xl p-2.5 shadow-sm flex items-center gap-3 transition-transform duration-150 hover:-translate-y-0.5 ${
                    forceDark ? 'bg-[#1F2C34] text-slate-100' : 'bg-white text-[#111B21]'
                  }`}
                >
                  <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0">
                    <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_thumb" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <div className="text-xs font-bold truncate">
                          {isEn ? item.nameEn : item.nameAr}
                        </div>
                        <DishOfferTag item={item} isEn={isEn} accentColor={waAccent} compact />
                      </div>
                      {onToggleFavorite && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(item.id);
                          }}
                          className="p-1 rounded-full hover:bg-black/10 shrink-0"
                          aria-label="Favorite"
                        >
                          <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : 'opacity-50'}`} />
                        </button>
                      )}
                    </div>
                    <div className={`text-[11px] line-clamp-1 ${forceDark ? 'text-slate-300' : 'text-slate-500'}`}>
                      {isEn ? item.descriptionEn : item.descriptionAr}
                    </div>
                    <div className="mt-1 flex items-center justify-between">
                      <DishBeforeAfterPrice
                        item={item}
                        currency={restaurant.currency}
                        accentColor={forceDark ? '#34D399' : '#075E54'}
                        sizeClass="text-xs"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleChatAdd(item);
                        }}
                        className="px-2.5 py-1 text-[11px] rounded-full text-white font-bold flex items-center gap-1"
                        style={{ backgroundColor: waAccent }}
                      >
                        <Plus className="w-3 h-3" />
                        <span>{qty > 0 ? `(${qty})` : isEn ? 'Add' : 'أضف'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Conversation History */}
          {chatHistory.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.from === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`px-3.5 py-2 rounded-2xl text-xs max-w-[80%] shadow-sm flex items-end gap-1.5 ${
                  msg.from === 'user'
                    ? forceDark
                      ? 'bg-[#005C4B] text-white'
                      : 'bg-[#D9FDD3] text-[#111B21]'
                    : forceDark
                      ? 'bg-[#1F2C34] text-slate-100'
                      : 'bg-white text-[#111B21]'
                }`}
              >
                <span>{msg.text}</span>
                {msg.from === 'user' && <CheckCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
              </div>
            </div>
          ))}
        </div>

        {/* WhatsApp Bottom Reply / Checkout Bar */}
        <div
          className={`px-4 py-3 border-t flex items-center justify-between gap-3 ${
            forceDark ? 'bg-[#1F2C34] border-white/10 text-slate-200' : 'bg-[#F0F2F5] border-black/10 text-slate-600'
          }`}
        >
          <div className="text-xs font-mono tabular-nums">
            {cartCount > 0
              ? `${cartCount} ${isEn ? 'items' : 'أصناف'} · ${cartSubtotal.toFixed(0)} ${restaurant.currency}`
              : isEn
                ? 'Tap any dish to customize or add...'
                : 'اضغط على أي طبق لعرضه أو إضافته...'}
          </div>
          <button
            type="button"
            onClick={onOpenCart}
            className="px-4 py-2 rounded-full bg-[#075E54] text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isEn ? 'Review & Send' : 'مراجعة وإرسال'}</span>
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // THEME 2: CURVED WHEEL INTERACTIVE (Split Crimson Arch + Rotating Plate + Grid)
  // ============================================================================
  if (themeId === 'theme-2') {
    const wheelAccent = restaurant.primaryColor || '#A61C1C';
    return (
      <div
        className={`rounded-3xl overflow-hidden border shadow-lg ${
          forceDark ? 'border-slate-800 bg-slate-900 text-slate-100' : 'border-black/10 bg-white text-slate-900'
        }`}
      >
        {/* Dramatic Curved Upper Arch */}
        <div
          className="relative px-6 pt-8 pb-20 text-white rounded-b-[44%]"
          style={{ backgroundColor: wheelAccent }}
        >
          <div className="max-w-3xl mx-auto text-center space-y-2">
            <h2 className="text-2xl font-bold">
              {isEn ? restaurant.nameEn : restaurant.nameAr}
            </h2>
            <p className="text-xs opacity-90">
              {isEn ? 'Plate Wheel Menu · Tap any dish to customize' : 'قائمة العجلة الدوّارة · اضغط على أي طبق للتفاصيل'}
            </p>
          </div>

          {/* Circular Category Wheel */}
          <div className="mt-6 flex items-center justify-center gap-3 overflow-x-auto pb-2">
            <button
              type="button"
              onClick={() => {
                onSelectCategory('all');
                setWheelIndex(0);
              }}
              className={`w-16 h-16 rounded-full flex flex-col items-center justify-center text-[10px] font-bold shrink-0 border-2 transition-transform ${
                selectedCategory === 'all'
                  ? 'bg-white text-slate-900 border-amber-300 scale-105 shadow-md'
                  : 'bg-black/20 text-white border-white/40'
              }`}
            >
              <UtensilsCrossed className="w-4 h-4 mb-0.5" />
              <span>{isEn ? 'All' : 'الكل'}</span>
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  onSelectCategory(cat.id);
                  setWheelIndex(0);
                }}
                className={`px-3 w-20 h-16 rounded-full flex flex-col items-center justify-center gap-0.5 text-center text-[10px] font-bold shrink-0 border-2 transition-transform ${
                  selectedCategory === cat.id
                    ? 'bg-white text-slate-900 border-amber-300 scale-105 shadow-md'
                    : 'bg-black/20 text-white border-white/40'
                }`}
              >
                {cat.imageUrl && (
                  <img src={cat.imageUrl} alt="" className="w-5 h-5 rounded-full object-cover shrink-0" />
                )}
                <span className="line-clamp-2">{isEn ? cat.nameEn : cat.nameAr}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Centered Rotating Plate Showcase (Full Area Clickable) */}
        {activeWheelItem && (
          <div className="-mt-14 px-5 sm:px-7 pb-8 space-y-6">
            <div className="max-w-2xl mx-auto text-center space-y-4">
              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() =>
                    setWheelIndex(
                      (i) => (i - 1 + safeReelItems.length) % Math.max(1, safeReelItems.length),
                    )
                  }
                  className={`w-10 h-10 rounded-full border shadow flex items-center justify-center ${
                    forceDark ? 'bg-slate-800 border-slate-700 hover:bg-slate-700' : 'bg-white border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
                </button>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeWheelItem.id}
                    initial={{ opacity: 0, rotate: -8, scale: 0.94 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={{ opacity: 0, rotate: 8, scale: 0.94 }}
                    transition={{ duration: 0.2 }}
                    onClick={() => onOpenCustomize(activeWheelItem)}
                    className="cursor-pointer w-44 h-44 sm:w-52 sm:h-52 rounded-full p-2 bg-white shadow-2xl border-4 border-slate-100 overflow-hidden"
                  >
                    <div className="w-full h-full rounded-full overflow-hidden">
                      <DishMediaViewer item={activeWheelItem} isEn={isEn} isRtl={isRtl} variant="card_thumb" />
                    </div>
                  </motion.div>
                </AnimatePresence>

                <button
                  type="button"
                  onClick={() =>
                    setWheelIndex((i) => (i + 1) % Math.max(1, safeReelItems.length))
                  }
                  className={`w-10 h-10 rounded-full border shadow flex items-center justify-center ${
                    forceDark ? 'bg-slate-800 border-slate-700 hover:bg-slate-700' : 'bg-white border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {isRtl ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                </button>
              </div>

              <div
                onClick={() => onOpenCustomize(activeWheelItem)}
                className="cursor-pointer space-y-2 rounded-2xl p-3 transition-colors hover:bg-black/5 dark:hover:bg-white/5"
              >
                <h3 className="text-xl font-bold">
                  {isEn ? activeWheelItem.nameEn : activeWheelItem.nameAr}
                </h3>
                <p className="text-xs opacity-70 max-w-md mx-auto">
                  {isEn ? activeWheelItem.descriptionEn : activeWheelItem.descriptionAr}
                </p>
                <div className="flex justify-center">
                  <DishBeforeAfterPrice item={activeWheelItem} currency={restaurant.currency} accentColor={wheelAccent} sizeClass="text-lg" />
                </div>
                <div className="pt-1 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickAdd(activeWheelItem);
                    }}
                    className="px-6 py-2 text-xs rounded-full text-white font-bold shadow"
                    style={{ backgroundColor: wheelAccent }}
                  >
                    + {isEn ? 'Add Plate' : 'إضافة الطبق'}
                  </button>
                </div>
              </div>
            </div>

            {/* Full Browsable Dish Grid Below Wheel (Every Card Clickable -> Modal) */}
            <div className="pt-4 border-t border-black/10 dark:border-white/10">
              <div className={`grid ${gridColsClass} gap-3`}>
                {safeReelItems.map((it, idx) => {
                  const qty = getQty(it.id);
                  const isFav = favoriteIds.includes(it.id);
                  const isFocused = idx === wheelIndex % safeReelItems.length;
                  return (
                    <div
                      key={it.id}
                      onClick={() => {
                        setWheelIndex(idx);
                        onOpenCustomize(it);
                      }}
                      className={`soufra-tilt-card rouh-reveal cursor-pointer p-3 rounded-2xl border flex items-center gap-3 transition-transform duration-150 hover:-translate-y-0.5 ${
                        forceDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                      } ${isFocused ? 'ring-1 ring-amber-500/60' : ''}`}
                    >
                      <div className="w-16 h-16 rounded-full overflow-hidden shrink-0 border-2 border-white shadow-sm">
                        <DishMediaViewer item={it} isEn={isEn} isRtl={isRtl} variant="card_thumb" />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1 min-w-0">
                            <div className="text-xs font-bold truncate">
                              {isEn ? it.nameEn : it.nameAr}
                            </div>
                            <DishOfferTag item={it} isEn={isEn} accentColor={wheelAccent} compact />
                          </div>
                          {onToggleFavorite && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite(it.id);
                              }}
                              className="p-1 rounded-full hover:bg-black/10 shrink-0"
                              aria-label="Favorite"
                            >
                              <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : 'opacity-45'}`} />
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] opacity-70 line-clamp-1">
                          {isEn ? it.descriptionEn : it.descriptionAr}
                        </p>
                        <div className="flex items-center justify-between pt-0.5">
                          <DishBeforeAfterPrice item={it} currency={restaurant.currency} accentColor={wheelAccent} sizeClass="text-xs" />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onQuickAdd(it);
                            }}
                            className="px-3 py-1 rounded-full text-white text-[11px] font-bold"
                            style={{ backgroundColor: wheelAccent }}
                          >
                            + {qty > 0 ? `(${qty})` : isEn ? 'Add' : 'أضف'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // THEME 6: FULL-SCREEN REELS / STORIES VERTICAL SHOWCASE
  // ============================================================================
  if (themeId === 'theme-6' && activeReelItem) {
    const reelAccent = restaurant.primaryColor || '#E11D48';
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Category Quick Filter Rail */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              onSelectCategory('all');
              setReelIndex(0);
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 border ${
              selectedCategory === 'all'
                ? 'text-white border-transparent'
                : forceLight
                  ? 'bg-white text-slate-700 border-slate-200'
                  : 'bg-zinc-900 text-zinc-300 border-zinc-800'
            }`}
            style={selectedCategory === 'all' ? { backgroundColor: reelAccent } : undefined}
          >
            {isEn ? 'All Stories' : 'كل الأصناف'}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                onSelectCategory(cat.id);
                setReelIndex(0);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 border inline-flex items-center gap-1.5 ${
                selectedCategory === cat.id
                  ? 'text-white border-transparent'
                  : forceLight
                    ? 'bg-white text-slate-700 border-slate-200'
                    : 'bg-zinc-900 text-zinc-300 border-zinc-800'
              }`}
              style={selectedCategory === cat.id ? { backgroundColor: reelAccent } : undefined}
            >
              {cat.imageUrl && (
                <img src={cat.imageUrl} alt="" className="w-4 h-4 rounded-full object-cover shrink-0" />
              )}
              <span>{isEn ? cat.nameEn : cat.nameAr}</span>
            </button>
          ))}
        </div>

        <div className="max-w-md mx-auto">
          <div
            className={`relative h-[540px] rounded-3xl overflow-hidden border shadow-2xl ${
              forceLight
                ? 'border-slate-200 bg-slate-900 text-white'
                : 'border-white/15 bg-zinc-950 text-white'
            }`}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeReelItem.id}
                onClick={() => onOpenCustomize(activeReelItem)}
                initial={{ opacity: 0.45, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.35 }}
                transition={{ duration: 0.2 }}
                className="cursor-pointer absolute inset-0"
              >
                <DishMediaViewer item={activeReelItem} isEn={isEn} isRtl={isRtl} variant="card_cover" />
              </motion.div>
            </AnimatePresence>

            {/* Scrim */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-black/60" />

            {/* Top Stories Progress Bars */}
            <div className="pointer-events-none relative z-10 p-4 space-y-3">
              <div className="pointer-events-auto flex gap-1.5">
                {safeReelItems.map((it, idx) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setReelIndex(idx)}
                    className={`h-1 flex-1 rounded-full transition-colors ${
                      idx === reelIndex % safeReelItems.length ? 'bg-white' : 'bg-white/30'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold">
                  {isEn ? restaurant.nameEn : restaurant.nameAr}
                </span>
                <span className="font-mono opacity-80 tabular-nums">
                  {(reelIndex % safeReelItems.length) + 1} / {safeReelItems.length}
                </span>
              </div>
            </div>

            {/* Right/Left Vertical Navigation Stack */}
            <div className="absolute end-3 top-20 z-30 flex flex-col gap-2">
              <button
                type="button"
                onClick={() =>
                  setReelIndex(
                    (i) => (i - 1 + safeReelItems.length) % Math.max(1, safeReelItems.length),
                  )
                }
                className="w-10 h-10 rounded-full bg-black/50 backdrop-blur border border-white/20 flex items-center justify-center hover:bg-black/80"
              >
                <ChevronUp className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setReelIndex((i) => (i + 1) % Math.max(1, safeReelItems.length))
                }
                className="w-10 h-10 rounded-full bg-black/50 backdrop-blur border border-white/20 flex items-center justify-center hover:bg-black/80"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>

            {/* Bottom Dish Details & Instant Order (Details Block Clickable -> Modal) */}
            <div className="absolute bottom-0 inset-x-0 z-10 p-5 space-y-3">
              <div
                onClick={() => onOpenCustomize(activeReelItem)}
                className="cursor-pointer flex items-end justify-between gap-3 rounded-xl p-2 -mx-2 hover:bg-white/10 transition-colors"
              >
                <div>
                  <h3 className="text-xl font-bold">
                    {isEn ? activeReelItem.nameEn : activeReelItem.nameAr}
                  </h3>
                  <p className="text-xs text-white/80 line-clamp-2 mt-1">
                    {isEn ? activeReelItem.descriptionEn : activeReelItem.descriptionAr}
                  </p>
                </div>
                <div className="shrink-0">
                  <DishBeforeAfterPrice item={activeReelItem} currency={restaurant.currency} accentColor={reelAccent} sizeClass="text-lg" />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onQuickAdd(activeReelItem)}
                  className="flex-1 py-3 rounded-xl text-white text-xs font-bold hover:opacity-90"
                  style={{ backgroundColor: reelAccent }}
                >
                  {isEn ? 'Order This Dish' : 'اطلب هذا الطبق الآن'}
                </button>
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="px-4 py-3 rounded-xl bg-white text-slate-950 text-xs font-bold tabular-nums"
                >
                  <ShoppingBag className="w-4 h-4 inline me-1" />
                  {cartCount}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Clickable Reel Thumbnails Strip Below Story */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {safeReelItems.map((it, idx) => (
            <div
              key={it.id}
              onClick={() => {
                setReelIndex(idx);
                onOpenCustomize(it);
              }}
              className={`soufra-tilt-card rouh-reveal cursor-pointer p-2.5 rounded-xl border flex items-center gap-2.5 transition-transform duration-150 hover:-translate-y-0.5 ${
                forceLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-zinc-900 border-zinc-800 text-white'
              } ${idx === reelIndex % safeReelItems.length ? 'ring-1 ring-rose-500' : ''}`}
            >
              <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0">
                <DishMediaViewer item={it} isEn={isEn} isRtl={isRtl} variant="card_thumb" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <div className="text-xs font-bold truncate">{isEn ? it.nameEn : it.nameAr}</div>
                  <DishOfferTag item={it} isEn={isEn} accentColor={reelAccent} compact />
                </div>
                <DishBeforeAfterPrice item={it} currency={restaurant.currency} accentColor={reelAccent} sizeClass="text-[11px]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ============================================================================
  // THEME 7: WARM CAFE & BAKERY MINIMAL (Editorial Cream Paper + Hairline Rows)
  // ============================================================================
  if (themeId === 'theme-7') {
    const cafeAccent = restaurant.primaryColor || '#5C4033';
    return (
      <div
        className={`max-w-4xl mx-auto rounded-2xl border p-6 sm:p-8 space-y-6 ${
          forceDark
            ? 'bg-stone-950 text-stone-100 border-stone-800'
            : 'bg-[#FAF7F2] text-[#432C22] border-[#E6DDD0]'
        }`}
      >
        <div
          className={`text-center pb-5 border-b space-y-1.5 ${
            forceDark ? 'border-stone-800' : 'border-[#E6DDD0]'
          }`}
        >
          <h2 className="text-2xl font-bold tracking-tight">
            {isEn ? restaurant.nameEn : restaurant.nameAr}
          </h2>
          <p className={`text-xs ${forceDark ? 'text-stone-400' : 'text-[#7D6356]'}`}>
            {isEn ? 'Artisanal Editorial Menu' : 'منيو الكافيه والمخبوزات التحريري'}
          </p>
        </div>

        <div
          className={`flex flex-wrap items-center justify-center gap-4 text-xs border-b pb-4 ${
            forceDark ? 'border-stone-800' : 'border-[#E6DDD0]'
          }`}
        >
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className={`pb-1 border-b-2 transition-colors ${
              selectedCategory === 'all'
                ? 'font-bold'
                : forceDark
                  ? 'border-transparent text-stone-400'
                  : 'border-transparent text-[#8B7366]'
            }`}
            style={selectedCategory === 'all' ? { borderColor: cafeAccent } : undefined}
          >
            {isEn ? 'All Selections' : 'كل المختارات'}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`pb-1 border-b-2 transition-colors inline-flex items-center gap-1.5 ${
                selectedCategory === cat.id
                  ? 'font-bold'
                  : forceDark
                    ? 'border-transparent text-stone-400'
                    : 'border-transparent text-[#8B7366]'
              }`}
              style={selectedCategory === cat.id ? { borderColor: cafeAccent } : undefined}
            >
              {cat.imageUrl && (
                <img src={cat.imageUrl} alt="" className="w-5 h-5 rounded-full object-cover shrink-0" />
              )}
              <span>{isEn ? cat.nameEn : cat.nameAr}</span>
            </button>
          ))}
        </div>

        <div className={cols > 1 ? `grid ${gridColsClass} gap-4` : forceDark ? 'divide-y divide-stone-800' : 'divide-y divide-[#E6DDD0]'}>
          {items.map((item) => {
            const isFav = favoriteIds.includes(item.id);
            return (
              <div
                key={item.id}
                onClick={() => onOpenCustomize(item)}
                className={`soufra-tilt-card rouh-reveal cursor-pointer py-4 flex items-center justify-between gap-4 transition-transform duration-150 hover:-translate-y-0.5 ${
                  cols > 1
                    ? `px-3.5 rounded-xl border ${
                        forceDark ? 'border-stone-800 bg-stone-900/50' : 'border-[#E6DDD0] bg-white/60'
                      }`
                    : 'px-2 rounded-lg hover:bg-black/[0.02] dark:hover:bg-white/[0.02]'
                }`}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div
                    className={`w-16 h-16 rounded-full overflow-hidden border shrink-0 ${
                      forceDark ? 'border-stone-700' : 'border-[#E6DDD0]'
                    }`}
                  >
                    <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_thumb" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <div className="text-sm font-bold truncate">
                        {isEn ? item.nameEn : item.nameAr}
                      </div>
                      <DishOfferTag item={item} isEn={isEn} accentColor={cafeAccent} compact />
                    </div>
                    <p className={`text-xs line-clamp-2 mt-0.5 ${forceDark ? 'text-stone-400' : 'text-[#7D6356]'}`}>
                      {isEn ? item.descriptionEn : item.descriptionAr}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {onToggleFavorite && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item.id);
                      }}
                      className="p-1.5 rounded-full hover:bg-black/10"
                      aria-label="Favorite"
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : 'opacity-50'}`} />
                    </button>
                  )}
                  <DishBeforeAfterPrice item={item} currency={restaurant.currency} accentColor={cafeAccent} />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickAdd(item);
                    }}
                    className="w-8 h-8 rounded-full text-white flex items-center justify-center hover:opacity-90"
                    style={{ backgroundColor: cafeAccent }}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ============================================================================
  // THEME 8: MODERN BENTO BOX GRID (Asymmetric Featured + Dynamic Columns)
  // ============================================================================
  if (themeId === 'theme-8') {
    const bentoAccent = restaurant.primaryColor || '#0F766E';
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-xl border ${
              selectedCategory === 'all'
                ? 'text-white border-transparent'
                : forceDark
                  ? 'bg-slate-900 text-slate-200 border-slate-700'
                  : 'bg-white text-slate-700 border-slate-200'
            }`}
            style={selectedCategory === 'all' ? { backgroundColor: bentoAccent } : undefined}
          >
            {isEn ? 'All Bento' : 'كل الأصناف'}
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectCategory(c.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-xl border inline-flex items-center gap-1.5 ${
                selectedCategory === c.id
                  ? 'text-white border-transparent'
                  : forceDark
                    ? 'bg-slate-900 text-slate-200 border-slate-700'
                    : 'bg-white text-slate-700 border-slate-200'
              }`}
              style={selectedCategory === c.id ? { backgroundColor: bentoAccent } : undefined}
            >
              {c.imageUrl && (
                <img src={c.imageUrl} alt="" className="w-5 h-5 rounded-md object-cover shrink-0" />
              )}
              <span>{isEn ? c.nameEn : c.nameAr}</span>
            </button>
          ))}
        </div>

        <div className={`grid ${gridColsClass} gap-4`}>
          {items.map((item, idx) => {
            const isHeroTile = cols >= 2 && (idx === 0 || item.badge === 'best_seller');
            const isFav = favoriteIds.includes(item.id);
            return (
              <motion.div
                key={item.id}
                layout
                whileHover={{ y: -3 }}
                onClick={() => onOpenCustomize(item)}
                className={`soufra-tilt-card rouh-reveal cursor-pointer rounded-2xl overflow-hidden border shadow-sm flex flex-col justify-between ${
                  forceDark
                    ? 'bg-slate-900 text-white border-slate-800'
                    : 'bg-white text-slate-900 border-slate-200'
                } ${isHeroTile ? 'md:col-span-2' : ''}`}
              >
                <div className={`${isHeroTile ? 'h-60' : 'h-40'} overflow-hidden relative`}>
                  <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_cover" />
                  {onToggleFavorite && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item.id);
                      }}
                      className="absolute top-2.5 end-2.5 z-20 w-8 h-8 rounded-full bg-black/45 backdrop-blur flex items-center justify-center text-white"
                      aria-label="Favorite"
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : 'text-white'}`} />
                    </button>
                  )}
                </div>
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <div className="text-sm font-bold truncate">
                        {isEn ? item.nameEn : item.nameAr}
                      </div>
                      <DishOfferTag item={item} isEn={isEn} accentColor={bentoAccent} compact />
                    </div>
                    <div className="text-xs opacity-70 line-clamp-1">
                      {isEn ? item.descriptionEn : item.descriptionAr}
                    </div>
                    <DishBeforeAfterPrice item={item} currency={restaurant.currency} accentColor={bentoAccent} sizeClass="text-xs" />
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickAdd(item);
                    }}
                    className="px-3.5 py-2 rounded-xl text-white text-xs font-bold shrink-0 font-mono tabular-nums"
                    style={{ backgroundColor: bentoAccent }}
                  >
                    + {isEn ? 'Add' : 'أضف'}
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    );
  }

  // ============================================================================
  // THEME 9: FAST-FOOD KIOSK EXPRESS (Side Category Rail + Instant +/- Steppers)
  // ============================================================================
  if (themeId === 'theme-9') {
    const kioskAccent = restaurant.primaryColor || '#DC2626';
    return (
      <div
        className={`rounded-2xl overflow-hidden border shadow-md ${
          forceDark
            ? 'border-slate-800 bg-slate-900 text-white'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        <div className="grid grid-cols-12 min-h-[520px]">
          {/* Vertical Side Category Rail */}
          <aside
            className={`col-span-4 sm:col-span-3 border-e p-2.5 space-y-2 ${
              forceDark
                ? 'border-slate-800 bg-slate-950'
                : 'border-slate-200 bg-slate-50'
            }`}
          >
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className={`w-full p-3 rounded-xl text-xs font-bold text-start transition-colors ${
                selectedCategory === 'all'
                  ? 'text-white shadow'
                  : forceDark
                    ? 'bg-slate-900 text-slate-300 border border-slate-800'
                    : 'bg-white text-slate-700 border border-slate-200'
              }`}
              style={selectedCategory === 'all' ? { backgroundColor: kioskAccent } : undefined}
            >
              {isEn ? 'All Items' : 'كل القائمة'}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`w-full p-3 rounded-xl text-xs font-bold text-start transition-colors flex items-center gap-2 ${
                  selectedCategory === cat.id
                    ? 'text-white shadow'
                    : forceDark
                      ? 'bg-slate-900 text-slate-300 border border-slate-800'
                      : 'bg-white text-slate-700 border border-slate-200'
                }`}
                style={selectedCategory === cat.id ? { backgroundColor: kioskAccent } : undefined}
              >
                {cat.imageUrl && (
                  <img src={cat.imageUrl} alt="" className="w-6 h-6 rounded-md object-cover shrink-0" />
                )}
                <span className="truncate">{isEn ? cat.nameEn : cat.nameAr}</span>
              </button>
            ))}
          </aside>

          {/* High-Speed Kiosk Grid */}
          <div className={`col-span-8 sm:col-span-9 p-4 grid ${gridColsClass} gap-3 content-start`}>
            {items.map((item) => {
              const qty = getQty(item.id);
              const isFav = favoriteIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  onClick={() => onOpenCustomize(item)}
                  className={`soufra-tilt-card rouh-reveal cursor-pointer p-3 rounded-xl border flex flex-col justify-between gap-3 transition-transform duration-150 hover:-translate-y-0.5 ${
                    forceDark
                      ? 'border-slate-800 bg-slate-950'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex gap-3">
                    <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0">
                      <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_thumb" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-1">
                        <div className="text-xs font-bold truncate">
                          {isEn ? item.nameEn : item.nameAr}
                        </div>
                        {onToggleFavorite && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFavorite(item.id);
                            }}
                            className="p-0.5 rounded-full hover:bg-black/10 shrink-0"
                            aria-label="Favorite"
                          >
                            <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : 'opacity-45'}`} />
                          </button>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <DishBeforeAfterPrice item={item} currency={restaurant.currency} accentColor={kioskAccent} sizeClass="text-xs" />
                        <DishOfferTag item={item} isEn={isEn} accentColor={kioskAccent} compact />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[10px] ${forceDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {item.sizes.length > 0 || item.addons.length > 0
                        ? isEn
                          ? 'Tap card for options'
                          : 'اضغط للخيارات'
                        : isEn
                          ? 'Tap for details'
                          : 'اضغط للتفاصيل'}
                    </span>

                    <div className="flex items-center gap-2">
                      {qty > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onQuickDecrement(item.id);
                            }}
                            className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                              forceDark
                                ? 'bg-slate-800 text-white'
                                : 'bg-slate-200 text-slate-900'
                            }`}
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-bold tabular-nums">{qty}</span>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onQuickAdd(item);
                        }}
                        className="w-8 h-8 rounded-lg text-white flex items-center justify-center font-bold"
                        style={{ backgroundColor: kioskAccent }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Express Kiosk Bottom Checkout Bar */}
        <div className="px-5 py-3.5 bg-slate-950 text-white flex items-center justify-between border-t border-white/10">
          <div className="text-xs font-mono tabular-nums">
            {cartCount} {isEn ? 'Items' : 'أصناف'} · {cartSubtotal.toFixed(2)} {restaurant.currency}
          </div>
          <button
            type="button"
            onClick={onOpenCart}
            className="px-5 py-2 rounded-xl text-white text-xs font-bold hover:opacity-90"
            style={{ backgroundColor: kioskAccent }}
          >
            {isEn ? 'Checkout Now' : 'إتمام الطلب الآن'}
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // THEME 3: MODERN LIGHT FLOATING (Circular Category Rail + Floating Dark Bottom Dock)
  // ============================================================================
  if (themeId === 'theme-3') {
    return (
      <div className="space-y-6 pb-20">
        <div className="flex items-center gap-4 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className="flex flex-col items-center gap-1.5 shrink-0"
          >
            <div
              className={`w-14 h-14 rounded-full flex items-center justify-center border-2 ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              <LayoutGrid className="w-5 h-5" />
            </div>
            <span className={`text-[11px] font-semibold ${forceDark ? 'text-slate-200' : 'text-slate-800'}`}>
              {isEn ? 'All' : 'الكل'}
            </span>
          </button>

          {categories.map((cat, idx) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="flex flex-col items-center gap-1.5 shrink-0"
            >
              <div
                className={`w-14 h-14 rounded-full overflow-hidden border-2 ${
                  selectedCategory === cat.id ? 'border-slate-900 dark:border-amber-400 scale-105' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <img
                  src={cat.imageUrl || allItems[idx % Math.max(1, allItems.length)]?.imageUrl}
                  alt={cat.nameEn}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <span className={`text-[11px] font-semibold ${forceDark ? 'text-slate-200' : 'text-slate-800'}`}>
                {isEn ? cat.nameEn : cat.nameAr}
              </span>
            </button>
          ))}
        </div>

        <div className={`grid ${gridColsClass} gap-4`}>
          {items.map((item) => {
            const isFav = favoriteIds.includes(item.id);
            return (
              <div
                key={item.id}
                onClick={() => onOpenCustomize(item)}
                className={`soufra-tilt-card rouh-reveal cursor-pointer p-3 rounded-2xl border shadow-sm flex items-center gap-3.5 transition-transform duration-150 hover:-translate-y-0.5 ${
                  forceDark
                    ? 'bg-slate-900 text-white border-slate-800'
                    : 'bg-white text-slate-900 border-slate-200'
                }`}
              >
                <div className="w-24 h-24 rounded-xl overflow-hidden shrink-0">
                  <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_thumb" />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <div className="text-sm font-bold truncate">
                        {isEn ? item.nameEn : item.nameAr}
                      </div>
                      <DishOfferTag item={item} isEn={isEn} accentColor={restaurant.primaryColor || '#0F172A'} compact />
                    </div>
                    {onToggleFavorite && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(item.id);
                        }}
                        className="p-1 rounded-full hover:bg-black/10 shrink-0"
                        aria-label="Favorite"
                      >
                        <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : 'opacity-45'}`} />
                      </button>
                    )}
                  </div>
                  <p className="text-xs opacity-70 line-clamp-2">
                    {isEn ? item.descriptionEn : item.descriptionAr}
                  </p>
                  <div className="pt-1 flex items-center justify-between">
                    <DishBeforeAfterPrice item={item} currency={restaurant.currency} accentColor={restaurant.primaryColor || '#0F172A'} />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickAdd(item);
                      }}
                      className="px-3 py-1.5 rounded-lg text-white text-xs font-semibold"
                      style={{ backgroundColor: restaurant.primaryColor || '#0F172A' }}
                    >
                      + {isEn ? 'Add' : 'أضف'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Floating Black Bottom Dock */}
        <div className="sticky bottom-3 inset-x-0 z-30 mt-4 flex justify-center px-4 pointer-events-none">
          <div className="pointer-events-auto bg-slate-900 text-white rounded-full px-5 py-2.5 shadow-2xl flex items-center gap-6 text-xs">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="flex items-center gap-1.5 opacity-90 hover:opacity-100"
            >
              <Home className="w-4 h-4" />
              <span>{isEn ? 'Home' : 'الرئيسية'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenCart}
              className="flex items-center gap-1.5 font-bold"
              style={{ color: restaurant.primaryColor || '#F59E0B' }}
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">
                {cartCount} · {cartSubtotal.toFixed(0)} {restaurant.currency}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // THEME 5: LUXURY LOUNGE GOLD (Fine-Dining Tasting Crest + Gold Hairline Frames)
  // ============================================================================
  if (themeId === 'theme-5') {
    const goldAccent = restaurant.primaryColor || '#D4AF37';
    return (
      <div
        className={`rounded-3xl p-6 sm:p-8 space-y-7 shadow-2xl border ${
          forceLight
            ? 'bg-[#FCFBF7] text-[#1A1A1A] border-[#D4AF37]/50'
            : 'bg-[#12151C] text-[#F5F2EB] border-[#D4AF37]/40'
        }`}
      >
        {/* Fine-Dining Crest Header */}
        <div className="text-center space-y-2 pb-6 border-b border-current/15">
          <div
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase"
            style={{ color: goldAccent }}
          >
            <Crown className="w-4 h-4" />
            <span>{isEn ? 'Signature Fine Dining' : 'قائمة الضيافة الفاخرة'}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold">
            {isEn ? restaurant.nameEn : restaurant.nameAr}
          </h2>
          <div className="flex flex-wrap justify-center gap-2 pt-3">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="px-4 py-1.5 text-xs border transition-colors"
              style={
                selectedCategory === 'all'
                  ? { backgroundColor: goldAccent, color: '#12151C', borderColor: goldAccent, fontWeight: 700 }
                  : { borderColor: `${goldAccent}55` }
              }
            >
              {isEn ? 'Tasting Menu' : 'كافة الأطباق'}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className="px-4 py-1.5 text-xs border transition-colors inline-flex items-center gap-1.5"
                style={
                  selectedCategory === cat.id
                    ? { backgroundColor: goldAccent, color: '#12151C', borderColor: goldAccent, fontWeight: 700 }
                    : { borderColor: `${goldAccent}55` }
                }
              >
                {cat.imageUrl && (
                  <img src={cat.imageUrl} alt="" className="w-4 h-4 rounded-sm object-cover shrink-0" />
                )}
                <span>{isEn ? cat.nameEn : cat.nameAr}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Fine-Dining Split Framed Tasting Cards */}
        <div className={`grid ${gridColsClass} gap-5`}>
          {items.map((item) => {
            const isFav = favoriteIds.includes(item.id);
            return (
              <div
                key={item.id}
                onClick={() => onOpenCustomize(item)}
                className={`soufra-tilt-card rouh-reveal cursor-pointer rounded-xl border p-3.5 flex gap-4 items-center transition-transform duration-150 hover:-translate-y-0.5 ${
                  forceLight ? 'bg-white' : 'bg-[#181C25]'
                }`}
                style={{ borderColor: `${goldAccent}4D` }}
              >
                <div
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-lg overflow-hidden border shrink-0"
                  style={{ borderColor: `${goldAccent}66` }}
                >
                  <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_thumb" />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] flex items-center gap-1" style={{ color: goldAccent }}>
                      <Award className="w-3 h-3" />
                      <span>{item.calories ? `${item.calories} kcal` : isEn ? 'Chef Choice' : 'اختيار الشيف'}</span>
                      <DishOfferTag item={item} isEn={isEn} accentColor={goldAccent} compact />
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onToggleFavorite && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(item.id);
                          }}
                          className="p-1 rounded-full hover:bg-white/10"
                          aria-label="Favorite"
                        >
                          <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : 'opacity-50'}`} />
                        </button>
                      )}
                      <DishBeforeAfterPrice item={item} currency={restaurant.currency} accentColor={goldAccent} />
                    </div>
                  </div>
                  <h3 className="text-sm font-bold truncate">
                    {isEn ? item.nameEn : item.nameAr}
                  </h3>
                  <p className="text-[11px] opacity-70 line-clamp-2">
                    {isEn ? item.descriptionEn : item.descriptionAr}
                  </p>
                  <div className="pt-1 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickAdd(item);
                      }}
                      className="px-3.5 py-1.5 text-[#12151C] text-[11px] font-bold rounded hover:opacity-90"
                      style={{ backgroundColor: goldAccent }}
                    >
                      + {isEn ? 'Select Course' : 'إضافة للطلب'}
                    </button>
                    <span className="text-[10px] opacity-60">
                      {isEn ? 'Tap card for options' : 'اضغط للتفاصيل'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ============================================================================
  // THEME 4: MIDNIGHT BURGER DARK (Obsidian Grillhouse + Spotlight Strip + Dark Grid)
  // ============================================================================
  if (themeId === 'theme-4') {
    const spotlightItems = items.slice(0, 3);
    const flameAccent = restaurant.primaryColor || '#F59E0B';
    return (
      <div
        className={`rounded-3xl border p-5 sm:p-6 space-y-6 shadow-2xl ${
          forceLight
            ? 'bg-zinc-50 text-zinc-950 border-zinc-200'
            : 'bg-[#0F0F0F] text-white border-zinc-800'
        }`}
      >
        {/* Top Grillhouse Search & Flame Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-current/15">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className={`px-3.5 py-2 rounded-full text-xs font-bold shrink-0 flex items-center gap-1.5 ${
                selectedCategory === 'all'
                  ? 'text-zinc-950'
                  : forceLight
                    ? 'bg-white text-zinc-700 border border-zinc-200'
                    : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
              }`}
              style={selectedCategory === 'all' ? { backgroundColor: flameAccent } : undefined}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{isEn ? 'Hot & Popular' : 'الأكثر طلباً'}</span>
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-bold shrink-0 inline-flex items-center gap-1.5 ${
                  selectedCategory === cat.id
                    ? 'text-zinc-950'
                    : forceLight
                      ? 'bg-white text-zinc-700 border border-zinc-200'
                      : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
                }`}
                style={selectedCategory === cat.id ? { backgroundColor: flameAccent } : undefined}
              >
                {cat.imageUrl && (
                  <img src={cat.imageUrl} alt="" className="w-4 h-4 rounded-full object-cover shrink-0" />
                )}
                <span>{isEn ? cat.nameEn : cat.nameAr}</span>
              </button>
            ))}
          </div>

          <div className="relative shrink-0">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute top-2.5 start-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={isEn ? 'Find burger or grill...' : 'ابحث عن وجبة...'}
              className={`ps-8 pe-3 py-2 text-xs rounded-full border w-full sm:w-52 ${
                forceLight
                  ? 'bg-white border-zinc-300 text-zinc-900'
                  : 'bg-zinc-900 border-zinc-800 text-white'
              }`}
            />
          </div>
        </div>

        {/* Horizontal Flame Spotlight Strip */}
        {spotlightItems.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: flameAccent }}>
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isEn ? 'Grillmaster Picks' : 'مختارات الشواية'}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {spotlightItems.map((it) => (
                <motion.div
                  key={`spot-${it.id}`}
                  whileHover={{ scale: 1.02 }}
                  onClick={() => onOpenCustomize(it)}
                  className="soufra-tilt-card rouh-reveal cursor-pointer relative h-36 rounded-2xl overflow-hidden border"
                  style={{ borderColor: `${flameAccent}4D` }}
                >
                  <div className="absolute inset-0">
                    <DishMediaViewer item={it} isEn={isEn} isRtl={isRtl} variant="card_thumb" />
                  </div>
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                  <div className="absolute bottom-2.5 inset-x-3 z-10 flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">
                        {isEn ? it.nameEn : it.nameAr}
                      </div>
                      <DishBeforeAfterPrice item={it} currency={restaurant.currency} accentColor={flameAccent} sizeClass="text-xs" />
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickAdd(it);
                      }}
                      className="w-8 h-8 rounded-full text-zinc-950 flex items-center justify-center shrink-0 font-bold"
                      style={{ backgroundColor: flameAccent }}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* Bold Obsidian Compact Cards */}
        <div className={`grid ${gridColsClass} gap-3.5`}>
          {items.map((item) => {
            const isFav = favoriteIds.includes(item.id);
            return (
              <div
                key={item.id}
                onClick={() => onOpenCustomize(item)}
                className={`soufra-tilt-card rouh-reveal cursor-pointer p-3 rounded-2xl border flex items-center gap-3.5 transition-transform duration-150 hover:-translate-y-0.5 ${
                  forceLight
                    ? 'bg-white border-zinc-200'
                    : 'bg-[#1A1A1A] border-zinc-800'
                }`}
              >
                <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0">
                  <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_thumb" />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h3 className="text-sm font-bold truncate">
                        {isEn ? item.nameEn : item.nameAr}
                      </h3>
                      {item.isSpicy && <Flame className="w-3.5 h-3.5 shrink-0" style={{ color: flameAccent }} />}
                      <DishOfferTag item={item} isEn={isEn} accentColor={flameAccent} compact />
                    </div>
                    {onToggleFavorite && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(item.id);
                        }}
                        className="p-1 rounded-full hover:bg-black/10 shrink-0"
                        aria-label="Favorite"
                      >
                        <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : 'opacity-45'}`} />
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] opacity-70 line-clamp-1">
                    {isEn ? item.descriptionEn : item.descriptionAr}
                  </p>
                  <div className="pt-1 flex items-center justify-between">
                    <DishBeforeAfterPrice item={item} currency={restaurant.currency} accentColor={flameAccent} />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickAdd(item);
                      }}
                      className="px-3 py-1 text-xs font-bold rounded-lg text-zinc-950"
                      style={{ backgroundColor: flameAccent }}
                    >
                      + {isEn ? 'Add' : 'أضف'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ============================================================================
  // THEME 1: CLASSIC ROYAL NAVY (Navy Heritage Banner + Grouped Section Index)
  // ============================================================================
  const accentHex = restaurant.primaryColor || '#14285A';
  const groupedCategories =
    selectedCategory === 'all'
      ? categories
      : categories.filter((c) => c.id === selectedCategory);

  return (
    <div
      className={`rounded-3xl overflow-hidden border shadow-lg ${
        forceDark
          ? 'border-slate-800 bg-slate-900 text-slate-100'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      {/* Classic Royal Navy Top Ribbon */}
      <div
        className="px-6 py-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{ backgroundColor: accentHex }}
      >
        <div className="flex items-center gap-3">
          <BookOpen className="w-5 h-5 text-sky-200 shrink-0" />
          <div>
            <div className="text-sm font-bold">
              {isEn ? 'Classic Royal Menu Index' : 'الفهرس الكلاسيكي للمطعم'}
            </div>
            <div className="text-[11px] text-sky-100/80">
              {isEn ? 'Structured by kitchen section' : 'مرتّب حسب أقسام المنيو الرسمية'}
            </div>
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute top-2.5 start-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={isEn ? 'Search dishes...' : 'ابحث في الأطباق...'}
            className="ps-8 pe-3 py-2 text-xs rounded-lg bg-white text-slate-900 w-full sm:w-56"
          />
        </div>
      </div>

      {/* Horizontal Index Tabs */}
      <div
        className={`px-6 py-3 border-b flex items-center gap-2 overflow-x-auto ${
          forceDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md shrink-0 transition-colors ${
            selectedCategory === 'all'
              ? 'text-white'
              : forceDark
                ? 'bg-slate-900 text-slate-300 border border-slate-700'
                : 'bg-white text-slate-700 border border-slate-200'
          }`}
          style={selectedCategory === 'all' ? { backgroundColor: accentHex } : undefined}
        >
          {isEn ? 'Full Menu' : 'كل الأقسام'}
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelectCategory(cat.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md shrink-0 transition-colors inline-flex items-center gap-1.5 ${
              selectedCategory === cat.id
                ? 'text-white'
                : forceDark
                  ? 'bg-slate-900 text-slate-300 border border-slate-700'
                  : 'bg-white text-slate-700 border border-slate-200'
            }`}
            style={selectedCategory === cat.id ? { backgroundColor: accentHex } : undefined}
          >
            {cat.imageUrl && (
              <img src={cat.imageUrl} alt="" className="w-4 h-4 rounded object-cover shrink-0" />
            )}
            <span>{isEn ? cat.nameEn : cat.nameAr}</span>
          </button>
        ))}
      </div>

      {/* Section-Grouped Classical Rows */}
      <div className="p-6 space-y-8">
        {groupedCategories.map((cat) => {
          const sectionItems = items.filter((i) => i.categoryId === cat.id);
          if (sectionItems.length === 0) return null;
          return (
            <section key={cat.id} className="space-y-3">
              <div className="flex items-center justify-between border-b-2 pb-2" style={{ borderColor: accentHex }}>
                <h3 className="text-base font-bold" style={{ color: forceDark ? '#93C5FD' : accentHex }}>
                  {isEn ? cat.nameEn : cat.nameAr}
                </h3>
                <span className="text-xs font-mono text-slate-500">
                  {sectionItems.length} {isEn ? 'dishes' : 'أطباق'}
                </span>
              </div>

              <div className={`grid ${gridColsClass} gap-3.5`}>
                {sectionItems.map((item) => {
                  const isFav = favoriteIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      onClick={() => onOpenCustomize(item)}
                      className={`soufra-tilt-card rouh-reveal cursor-pointer p-3 rounded-xl border transition-transform duration-150 hover:-translate-y-0.5 flex items-center gap-3.5 ${
                        forceDark
                          ? 'border-slate-800 hover:border-slate-600'
                          : 'border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <div className="w-20 h-20 rounded-lg overflow-hidden shrink-0">
                        <DishMediaViewer item={item} isEn={isEn} isRtl={isRtl} variant="card_thumb" />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <h4 className="text-sm font-bold truncate">
                              {isEn ? item.nameEn : item.nameAr}
                            </h4>
                            <DishOfferTag item={item} isEn={isEn} accentColor={forceDark ? '#93C5FD' : accentHex} compact />
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {onToggleFavorite && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleFavorite(item.id);
                                }}
                                className="p-1 rounded-full hover:bg-black/10"
                                aria-label="Favorite"
                              >
                                <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : 'opacity-45'}`} />
                              </button>
                            )}
                            <DishBeforeAfterPrice
                              item={item}
                              currency={restaurant.currency}
                              accentColor={forceDark ? '#93C5FD' : accentHex}
                              sizeClass="text-xs"
                            />
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-2">
                          {isEn ? item.descriptionEn : item.descriptionAr}
                        </p>
                        <div className="pt-1 flex items-center justify-between">
                          <span className="text-[10px] text-slate-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>
                              {item.calories
                                ? `${item.calories} kcal`
                                : `${item.ordersCount}+ ${isEn ? 'orders' : 'طلب'}`}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onQuickAdd(item);
                            }}
                            className="px-3 py-1 rounded text-white text-xs font-semibold"
                            style={{ backgroundColor: accentHex }}
                          >
                            + {isEn ? 'Order' : 'طلب'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
