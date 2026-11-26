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
  Home,
  LayoutGrid,
  Minus,
  Plus,
  Search,
  Send,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { BuiltinThemeId, Category, MenuItem, Restaurant } from '../../types/soufra';

export interface CartEntry {
  key: string;
  item: MenuItem;
  sizeName?: string;
  addonNames: string[];
  unitPrice: number;
  quantity: number;
  notes?: string;
}

interface MenuThemeLayoutsProps {
  themeId: BuiltinThemeId;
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
  onQuickDecrement: (itemId: string) => void;
  onOpenCustomize: (item: MenuItem) => void;
  onOpenCart: () => void;
  isEn: boolean;
  isRtl: boolean;
}

export function MenuThemeLayouts({
  themeId,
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
  onQuickDecrement,
  onOpenCustomize,
  onOpenCart,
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

    return (
      <div className="max-w-2xl mx-auto rounded-2xl overflow-hidden border border-black/15 shadow-lg bg-[#EFEAE2] text-[#111B21]">
        {/* WhatsApp Top Chat Bar */}
        <div className="bg-[#075E54] text-white px-4 py-3 flex items-center justify-between">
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
            className="px-3 py-1.5 rounded-full bg-[#25D366] text-[#075E54] text-xs font-bold flex items-center gap-1.5"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span className="tabular-nums">{cartCount}</span>
          </button>
        </div>

        {/* Chat Thread Canvas */}
        <div className="p-4 space-y-4 max-h-[680px] overflow-y-auto">
          {/* Welcome Bot Bubble */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl rounded-ts-none p-3.5 shadow-sm max-w-[88%] space-y-2 text-xs"
          >
            <div className="font-bold text-[#075E54]">
              {isEn ? restaurant.nameEn : restaurant.nameAr}
            </div>
            <p className="leading-relaxed">
              {isEn
                ? 'Welcome! Pick a category below or tap any dish card to add it directly in our chat.'
                : 'أهلاً بك! اختر القسم المناسب أو اضغط على أي طبق لإضافته مباشرة داخل المحادثة.'}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onSelectCategory('all')}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-[#075E54] text-white border-[#075E54]'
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
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                    selectedCategory === cat.id
                      ? 'bg-[#075E54] text-white border-[#075E54]'
                      : 'bg-[#F0F2F5] text-[#111B21] border-slate-200'
                  }`}
                >
                  {isEn ? cat.nameEn : cat.nameAr}
                </button>
              ))}
            </div>
          </motion.div>

          {/* Dish Cards inside Chat Bubbles */}
          <div className="space-y-2.5">
            {items.map((item) => {
              const qty = getQty(item.id);
              return (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white rounded-xl p-2.5 shadow-sm flex items-center gap-3 max-w-[92%]"
                >
                  <img
                    src={item.imageUrl}
                    alt={isEn ? item.nameEn : item.nameAr}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-lg object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold truncate">
                      {isEn ? item.nameEn : item.nameAr}
                    </div>
                    <div className="text-[11px] text-slate-500 line-clamp-1">
                      {isEn ? item.descriptionEn : item.descriptionAr}
                    </div>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="text-xs font-bold text-[#075E54] font-mono tabular-nums">
                        {item.basePrice} {restaurant.currency}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenCustomize(item)}
                          className="px-2 py-1 text-[10px] rounded bg-slate-100 hover:bg-slate-200 font-medium"
                        >
                          {isEn ? 'Options' : 'خيارات'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleChatAdd(item)}
                          className="px-2.5 py-1 text-[11px] rounded-full bg-[#25D366] text-[#075E54] font-bold flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{qty > 0 ? `(${qty})` : isEn ? 'Add' : 'أضف'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Interactive Conversation History */}
          {chatHistory.map((msg, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`flex ${msg.from === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`px-3.5 py-2 rounded-2xl text-xs max-w-[80%] shadow-sm flex items-end gap-1.5 ${
                  msg.from === 'user' ? 'bg-[#D9FDD3] text-[#111B21]' : 'bg-white text-[#111B21]'
                }`}
              >
                <span>{msg.text}</span>
                {msg.from === 'user' && <CheckCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />}
              </div>
            </motion.div>
          ))}
        </div>

        {/* WhatsApp Bottom Reply / Checkout Bar */}
        <div className="bg-[#F0F2F5] px-4 py-3 border-t border-black/10 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-600 font-mono tabular-nums">
            {cartCount > 0
              ? `${cartCount} ${isEn ? 'items' : 'أصناف'} · ${cartSubtotal.toFixed(0)} ${restaurant.currency}`
              : isEn
                ? 'Tap a dish to start ordering...'
                : 'اختر طبقاً للبدء في الطلب...'}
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
  // THEME 2: CURVED WHEEL INTERACTIVE (Split Crimson Arch + Rotating Plate Carousel)
  // ============================================================================
  if (themeId === 'theme-2') {
    return (
      <div className="rounded-3xl overflow-hidden border border-black/10 bg-white text-slate-900 shadow-lg">
        {/* Dramatic Curved Upper Arch */}
        <div
          className="relative px-6 pt-8 pb-20 text-white rounded-b-[48%]"
          style={{ backgroundColor: restaurant.primaryColor || '#A61C1C' }}
        >
          <div className="max-w-3xl mx-auto text-center space-y-2">
            <h2 className="text-2xl font-bold">
              {isEn ? restaurant.nameEn : restaurant.nameAr}
            </h2>
            <p className="text-xs opacity-90">
              {isEn ? 'Interactive Curved Wheel Menu' : 'قائمة العجلة المقوّسة التفاعلية'}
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
                  ? 'bg-white text-slate-900 border-amber-300 scale-110 shadow-md'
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
                className={`px-3 w-20 h-16 rounded-full flex items-center justify-center text-center text-[10px] font-bold shrink-0 border-2 transition-transform ${
                  selectedCategory === cat.id
                    ? 'bg-white text-slate-900 border-amber-300 scale-110 shadow-md'
                    : 'bg-black/20 text-white border-white/40'
                }`}
              >
                <span className="line-clamp-2">{isEn ? cat.nameEn : cat.nameAr}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Centered Rotating Plate Showcase */}
        {activeWheelItem && (
          <div className="-mt-14 px-6 pb-8 max-w-2xl mx-auto text-center space-y-5">
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() =>
                  setWheelIndex(
                    (i) => (i - 1 + safeReelItems.length) % Math.max(1, safeReelItems.length),
                  )
                }
                className="w-10 h-10 rounded-full border border-slate-300 bg-white shadow flex items-center justify-center hover:bg-slate-50"
              >
                {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
              </button>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeWheelItem.id}
                  initial={{ opacity: 0, rotate: -12, scale: 0.9 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 12, scale: 0.9 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="w-48 h-48 sm:w-56 sm:h-56 rounded-full p-2 bg-white shadow-2xl border-4 border-slate-100 overflow-hidden"
                >
                  <img
                    src={activeWheelItem.imageUrl}
                    alt={isEn ? activeWheelItem.nameEn : activeWheelItem.nameAr}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover"
                  />
                </motion.div>
              </AnimatePresence>

              <button
                type="button"
                onClick={() =>
                  setWheelIndex((i) => (i + 1) % Math.max(1, safeReelItems.length))
                }
                className="w-10 h-10 rounded-full border border-slate-300 bg-white shadow flex items-center justify-center hover:bg-slate-50"
              >
                {isRtl ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="text-xl font-bold text-slate-900">
                {isEn ? activeWheelItem.nameEn : activeWheelItem.nameAr}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {isEn ? activeWheelItem.descriptionEn : activeWheelItem.descriptionAr}
              </p>
              <div
                className="text-lg font-bold font-mono tabular-nums"
                style={{ color: restaurant.primaryColor || '#A61C1C' }}
              >
                {activeWheelItem.basePrice} {restaurant.currency}
              </div>
              <div className="pt-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenCustomize(activeWheelItem)}
                  className="px-4 py-2 text-xs rounded-full border border-slate-300 font-semibold"
                >
                  {isEn ? 'Customize' : 'تخصيص'}
                </button>
                <button
                  type="button"
                  onClick={() => onQuickAdd(activeWheelItem)}
                  className="px-5 py-2 text-xs rounded-full text-white font-bold shadow"
                  style={{ backgroundColor: restaurant.primaryColor || '#A61C1C' }}
                >
                  {isEn ? 'Add Plate' : 'إضافة الطبق'}
                </button>
              </div>
            </div>

            {/* Thumbnail Wheel Strip */}
            <div className="flex items-center justify-center gap-2.5 pt-2 overflow-x-auto">
              {safeReelItems.map((it, idx) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => setWheelIndex(idx)}
                  className={`w-12 h-12 rounded-full overflow-hidden border-2 transition-transform shrink-0 ${
                    idx === wheelIndex % safeReelItems.length
                      ? 'border-amber-500 scale-110'
                      : 'border-transparent opacity-60'
                  }`}
                >
                  <img
                    src={it.imageUrl}
                    alt={it.nameEn}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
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
    return (
      <div className="max-w-md mx-auto">
        <div className="relative h-[590px] rounded-3xl overflow-hidden border border-white/15 bg-zinc-950 text-white shadow-2xl">
          <AnimatePresence mode="wait">
            <motion.img
              key={activeReelItem.id}
              src={activeReelItem.imageUrl}
              alt={isEn ? activeReelItem.nameEn : activeReelItem.nameAr}
              referrerPolicy="no-referrer"
              initial={{ opacity: 0.4, scale: 1.06 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0.3 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0 w-full h-full object-cover"
            />
          </AnimatePresence>

          {/* Scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-black/60" />

          {/* Top Stories Progress Bars */}
          <div className="relative z-10 p-4 space-y-3">
            <div className="flex gap-1.5">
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
              <span className="font-mono opacity-80">
                {(reelIndex % safeReelItems.length) + 1} / {safeReelItems.length}
              </span>
            </div>
          </div>

          {/* Right/Left Vertical Navigation Stack */}
          <div className="absolute end-4 top-1/2 -translate-y-1/2 z-10 flex flex-col gap-2">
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

          {/* Bottom Dish Details & Instant Order */}
          <div className="absolute bottom-0 inset-x-0 z-10 p-5 space-y-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold">
                  {isEn ? activeReelItem.nameEn : activeReelItem.nameAr}
                </h3>
                <p className="text-xs text-white/80 line-clamp-2 mt-1">
                  {isEn ? activeReelItem.descriptionEn : activeReelItem.descriptionAr}
                </p>
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-rose-400 shrink-0">
                {activeReelItem.basePrice} {restaurant.currency}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onQuickAdd(activeReelItem)}
                className="flex-1 py-3 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
              >
                {isEn ? 'Order This Dish' : 'اطلب هذا الطبق الآن'}
              </button>
              <button
                type="button"
                onClick={() => onOpenCustomize(activeReelItem)}
                className="px-4 py-3 rounded-xl bg-white/15 backdrop-blur text-white text-xs font-semibold"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenCart}
                className="px-4 py-3 rounded-xl bg-white text-slate-950 text-xs font-bold tabular-nums"
              >
                {cartCount}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // THEME 7: WARM CAFE & BAKERY MINIMAL (Editorial Cream Paper + Hairline Rows)
  // ============================================================================
  if (themeId === 'theme-7') {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl bg-[#FAF7F2] text-[#432C22] border border-[#E6DDD0] p-6 sm:p-8 space-y-6">
        <div className="text-center pb-5 border-b border-[#E6DDD0] space-y-1.5">
          <h2 className="text-2xl font-bold tracking-tight">
            {isEn ? restaurant.nameEn : restaurant.nameAr}
          </h2>
          <p className="text-xs text-[#7D6356]">
            {isEn ? 'Artisanal Editorial Menu' : 'منيو الكافيه والمخبوزات التحريري'}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 text-xs border-b border-[#E6DDD0] pb-4">
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className={`pb-1 border-b-2 transition-colors ${
              selectedCategory === 'all'
                ? 'border-[#5C4033] font-bold'
                : 'border-transparent text-[#8B7366]'
            }`}
          >
            {isEn ? 'All Selections' : 'كل المختارات'}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`pb-1 border-b-2 transition-colors ${
                selectedCategory === cat.id
                  ? 'border-[#5C4033] font-bold'
                  : 'border-transparent text-[#8B7366]'
              }`}
            >
              {isEn ? cat.nameEn : cat.nameAr}
            </button>
          ))}
        </div>

        <div className="divide-y divide-[#E6DDD0]">
          {items.map((item) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-4 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4 min-w-0">
                <img
                  src={item.imageUrl}
                  alt={isEn ? item.nameEn : item.nameAr}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-full object-cover border border-[#E6DDD0] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold">
                    {isEn ? item.nameEn : item.nameAr}
                  </div>
                  <p className="text-xs text-[#7D6356] line-clamp-2 mt-0.5">
                    {isEn ? item.descriptionEn : item.descriptionAr}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="text-sm font-bold font-mono tabular-nums">
                  {item.basePrice} {restaurant.currency}
                </span>
                <button
                  type="button"
                  onClick={() => onQuickAdd(item)}
                  className="w-8 h-8 rounded-full bg-[#5C4033] text-[#FAF7F2] flex items-center justify-center hover:opacity-90"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    );
  }

  // ============================================================================
  // THEME 8: MODERN BENTO BOX GRID (Asymmetric 2-Col Featured + Compact Tiles)
  // ============================================================================
  if (themeId === 'theme-8') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-xl ${
              selectedCategory === 'all'
                ? 'bg-teal-700 text-white'
                : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            {isEn ? 'All Bento' : 'كل الأصناف'}
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectCategory(c.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-xl ${
                selectedCategory === c.id
                  ? 'bg-teal-700 text-white'
                  : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              {isEn ? c.nameEn : c.nameAr}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {items.map((item, idx) => {
            const isHeroTile = idx === 0 || item.badge === 'best_seller';
            return (
              <motion.div
                key={item.id}
                layout
                whileHover={{ y: -3 }}
                className={`rounded-2xl overflow-hidden bg-white text-slate-900 border border-slate-200 shadow-sm flex flex-col justify-between ${
                  isHeroTile ? 'md:col-span-2' : ''
                }`}
              >
                <div className={`${isHeroTile ? 'h-60' : 'h-40'} overflow-hidden`}>
                  <img
                    src={item.imageUrl}
                    alt={isEn ? item.nameEn : item.nameAr}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold">
                      {isEn ? item.nameEn : item.nameAr}
                    </div>
                    <div className="text-xs text-slate-500 line-clamp-1">
                      {isEn ? item.descriptionEn : item.descriptionAr}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickAdd(item)}
                    className="px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold shrink-0 font-mono tabular-nums"
                  >
                    + {item.basePrice} {restaurant.currency}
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
    return (
      <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white text-slate-900 shadow-md">
        <div className="grid grid-cols-12 min-h-[520px]">
          {/* Vertical Side Category Rail */}
          <aside className="col-span-4 sm:col-span-3 border-e border-slate-200 bg-slate-50 p-2.5 space-y-2">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className={`w-full p-3 rounded-xl text-xs font-bold text-start transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-red-600 text-white shadow'
                  : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              {isEn ? 'All Items' : 'كل القائمة'}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`w-full p-3 rounded-xl text-xs font-bold text-start transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-red-600 text-white shadow'
                    : 'bg-white text-slate-700 border border-slate-200'
                }`}
              >
                {isEn ? cat.nameEn : cat.nameAr}
              </button>
            ))}
          </aside>

          {/* High-Speed Kiosk Grid */}
          <div className="col-span-8 sm:col-span-9 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
            {items.map((item) => {
              const qty = getQty(item.id);
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between gap-3"
                >
                  <div className="flex gap-3">
                    <img
                      src={item.imageUrl}
                      alt={isEn ? item.nameEn : item.nameAr}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">
                        {isEn ? item.nameEn : item.nameAr}
                      </div>
                      <div className="text-xs font-bold text-red-600 font-mono tabular-nums mt-1">
                        {item.basePrice} {restaurant.currency}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenCustomize(item)}
                      className="text-[11px] underline text-slate-600"
                    >
                      {isEn ? 'Customize' : 'تخصيص'}
                    </button>

                    <div className="flex items-center gap-2">
                      {qty > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => onQuickDecrement(item.id)}
                            className="w-8 h-8 rounded-lg bg-slate-200 text-slate-900 flex items-center justify-center font-bold"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-bold tabular-nums">{qty}</span>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => onQuickAdd(item)}
                        className="w-8 h-8 rounded-lg bg-red-600 text-white flex items-center justify-center font-bold"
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
        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
          <div className="text-xs font-mono tabular-nums">
            {cartCount} {isEn ? 'Items' : 'أصناف'} · {cartSubtotal.toFixed(2)} {restaurant.currency}
          </div>
          <button
            type="button"
            onClick={onOpenCart}
            className="px-5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700"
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
            <span className="text-[11px] font-semibold text-slate-800">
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
                  selectedCategory === cat.id ? 'border-slate-900 scale-105' : 'border-slate-200'
                }`}
              >
                <img
                  src={allItems[idx % Math.max(1, allItems.length)]?.imageUrl}
                  alt={cat.nameEn}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="text-[11px] font-semibold text-slate-800">
                {isEn ? cat.nameEn : cat.nameAr}
              </span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-sm flex items-center gap-3.5"
            >
              <img
                src={item.imageUrl}
                alt={isEn ? item.nameEn : item.nameAr}
                referrerPolicy="no-referrer"
                className="w-24 h-24 rounded-xl object-cover shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-1">
                <div className="text-sm font-bold truncate">
                  {isEn ? item.nameEn : item.nameAr}
                </div>
                <p className="text-xs text-slate-500 line-clamp-2">
                  {isEn ? item.descriptionEn : item.descriptionAr}
                </p>
                <div className="pt-1 flex items-center justify-between">
                  <span className="text-sm font-bold font-mono tabular-nums">
                    {item.basePrice} {restaurant.currency}
                  </span>
                  <button
                    type="button"
                    onClick={() => onQuickAdd(item)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                  >
                    + {isEn ? 'Add' : 'أضف'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Floating Black Bottom Dock */}
        <div className="fixed bottom-4 inset-x-0 z-30 flex justify-center px-4 pointer-events-none">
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
              className="flex items-center gap-1.5 font-bold text-amber-400"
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
    return (
      <div className="rounded-3xl bg-[#12151C] text-[#F5F2EB] border border-[#D4AF37]/40 p-6 sm:p-8 space-y-7 shadow-2xl">
        {/* Fine-Dining Crest Header */}
        <div className="text-center space-y-2 pb-6 border-b border-[#D4AF37]/25">
          <div className="inline-flex items-center gap-2 text-[#D4AF37] text-xs font-semibold tracking-widest uppercase">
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
              className={`px-4 py-1.5 text-xs border transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-[#D4AF37] text-[#12151C] border-[#D4AF37] font-bold'
                  : 'border-[#D4AF37]/30 text-[#F5F2EB]/80 hover:border-[#D4AF37]'
              }`}
            >
              {isEn ? 'Tasting Menu' : 'كافة الأطباق'}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`px-4 py-1.5 text-xs border transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-[#D4AF37] text-[#12151C] border-[#D4AF37] font-bold'
                    : 'border-[#D4AF37]/30 text-[#F5F2EB]/80 hover:border-[#D4AF37]'
                }`}
              >
                {isEn ? cat.nameEn : cat.nameAr}
              </button>
            ))}
          </div>
        </div>

        {/* Fine-Dining Split Framed Tasting Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {items.map((item) => (
            <motion.div
              key={item.id}
              layout
              whileHover={{ y: -3 }}
              className="rounded-xl bg-[#181C25] border border-[#D4AF37]/30 p-3.5 flex gap-4 items-center"
            >
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-lg overflow-hidden border border-[#D4AF37]/40 shrink-0">
                <img
                  src={item.imageUrl}
                  alt={isEn ? item.nameEn : item.nameAr}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-[#D4AF37] flex items-center gap-1">
                    <Award className="w-3 h-3" />
                    <span>{item.calories ? `${item.calories} kcal` : isEn ? 'Chef Choice' : 'اختيار الشيف'}</span>
                  </span>
                  <span className="text-sm font-bold font-mono tabular-nums text-[#D4AF37]">
                    {item.basePrice} {restaurant.currency}
                  </span>
                </div>
                <h3 className="text-sm font-bold truncate">
                  {isEn ? item.nameEn : item.nameAr}
                </h3>
                <p className="text-[11px] text-[#F5F2EB]/70 line-clamp-2">
                  {isEn ? item.descriptionEn : item.descriptionAr}
                </p>
                <div className="pt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onQuickAdd(item)}
                    className="px-3 py-1 bg-[#D4AF37] text-[#12151C] text-[11px] font-bold rounded hover:opacity-90"
                  >
                    + {isEn ? 'Select Course' : 'إضافة للطلب'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCustomize(item)}
                    className="text-[11px] text-[#D4AF37] underline"
                  >
                    {isEn ? 'Preferences' : 'تخصيص'}
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    );
  }

  // ============================================================================
  // THEME 4: MIDNIGHT BURGER DARK (Obsidian Grillhouse + Spotlight Strip + Dark Grid)
  // ============================================================================
  if (themeId === 'theme-4') {
    const spotlightItems = items.slice(0, 3);
    return (
      <div className="rounded-3xl bg-[#0F0F0F] text-white border border-zinc-800 p-5 sm:p-6 space-y-6 shadow-2xl">
        {/* Top Grillhouse Search & Flame Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className={`px-3.5 py-2 rounded-full text-xs font-bold shrink-0 flex items-center gap-1.5 ${
                selectedCategory === 'all'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{isEn ? 'Hot & Popular' : 'الأكثر طلباً'}</span>
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-bold shrink-0 ${
                  selectedCategory === cat.id
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
                }`}
              >
                {isEn ? cat.nameEn : cat.nameAr}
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
              className="ps-8 pe-3 py-2 text-xs rounded-full bg-zinc-900 border border-zinc-800 text-white w-full sm:w-52"
            />
          </div>
        </div>

        {/* Horizontal Flame Spotlight Strip */}
        {spotlightItems.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isEn ? 'Grillmaster Picks' : 'مختارات الشواية'}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {spotlightItems.map((it) => (
                <motion.div
                  key={`spot-${it.id}`}
                  whileHover={{ scale: 1.02 }}
                  className="relative h-36 rounded-2xl overflow-hidden border border-amber-500/30"
                >
                  <img
                    src={it.imageUrl}
                    alt={isEn ? it.nameEn : it.nameAr}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                  <div className="absolute bottom-2.5 inset-x-3 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">
                        {isEn ? it.nameEn : it.nameAr}
                      </div>
                      <div className="text-xs font-mono text-amber-400 font-bold">
                        {it.basePrice} {restaurant.currency}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onQuickAdd(it)}
                      className="w-8 h-8 rounded-full bg-amber-500 text-zinc-950 flex items-center justify-center shrink-0 font-bold"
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-2xl bg-[#1A1A1A] border border-zinc-800 flex items-center gap-3.5"
            >
              <img
                src={item.imageUrl}
                alt={isEn ? item.nameEn : item.nameAr}
                referrerPolicy="no-referrer"
                className="w-20 h-20 rounded-xl object-cover shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-bold truncate">
                    {isEn ? item.nameEn : item.nameAr}
                  </h3>
                  {item.isSpicy && <Flame className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                </div>
                <p className="text-[11px] text-zinc-400 line-clamp-1">
                  {isEn ? item.descriptionEn : item.descriptionAr}
                </p>
                <div className="pt-1 flex items-center justify-between">
                  <span className="text-sm font-bold text-amber-400 font-mono tabular-nums">
                    {item.basePrice} {restaurant.currency}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenCustomize(item)}
                      className="px-2 py-1 text-[10px] rounded bg-zinc-800 text-zinc-200"
                    >
                      {isEn ? 'Custom' : 'إضافات'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickAdd(item)}
                      className="px-3 py-1 text-xs font-bold rounded-lg bg-amber-500 text-zinc-950"
                    >
                      + {isEn ? 'Add' : 'أضف'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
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
    <div className="rounded-3xl overflow-hidden border border-slate-200 bg-white text-slate-900 shadow-lg">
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
      <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md shrink-0 transition-colors ${
            selectedCategory === 'all'
              ? 'text-white'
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
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md shrink-0 transition-colors ${
              selectedCategory === cat.id
                ? 'text-white'
                : 'bg-white text-slate-700 border border-slate-200'
            }`}
            style={selectedCategory === cat.id ? { backgroundColor: accentHex } : undefined}
          >
            {isEn ? cat.nameEn : cat.nameAr}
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
                <h3 className="text-base font-bold" style={{ color: accentHex }}>
                  {isEn ? cat.nameEn : cat.nameAr}
                </h3>
                <span className="text-xs font-mono text-slate-500">
                  {sectionItems.length} {isEn ? 'dishes' : 'أطباق'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {sectionItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border border-slate-200 hover:border-slate-400 transition-colors flex items-center gap-3.5"
                  >
                    <img
                      src={item.imageUrl}
                      alt={isEn ? item.nameEn : item.nameAr}
                      referrerPolicy="no-referrer"
                      className="w-20 h-20 rounded-lg object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-bold truncate">
                          {isEn ? item.nameEn : item.nameAr}
                        </h4>
                        <span
                          className="text-xs font-bold font-mono tabular-nums shrink-0"
                          style={{ color: accentHex }}
                        >
                          {item.basePrice} {restaurant.currency}
                        </span>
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
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenCustomize(item)}
                            className="text-[11px] underline text-slate-600"
                          >
                            {isEn ? 'Options' : 'خيارات'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickAdd(item)}
                            className="px-3 py-1 rounded text-white text-xs font-semibold"
                            style={{ backgroundColor: accentHex }}
                          >
                            + {isEn ? 'Order' : 'طلب'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
