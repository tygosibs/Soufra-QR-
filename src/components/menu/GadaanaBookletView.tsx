import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  ShoppingBag,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { buildWhatsAppShareUrl } from '../../lib/thermalPrinter';
import { Category, GadaanaBookletPage, MenuItem, Restaurant } from '../../types/soufra';
import { DishBeforeAfterPrice, DishOfferTag } from './DishOfferBadge';

interface GadaanaBookletViewProps {
  restaurant: Restaurant;
  categories: Category[];
  items: MenuItem[];
  onQuickAdd: (item: MenuItem) => void;
  onOpenCustomize: (item: MenuItem) => void;
  onOpenCart: () => void;
  cartCount: number;
  isEn: boolean;
  isRtl: boolean;
}

export function GadaanaBookletView({
  restaurant,
  categories,
  items,
  onQuickAdd,
  onOpenCustomize,
  onOpenCart,
  cartCount,
  isEn,
  isRtl,
}: GadaanaBookletViewProps) {
  const accentHex = restaurant.lightThemeColors?.accentHex || restaurant.primaryColor || '#E8833A';
  const isDark = restaurant.colorMode === 'dark';
  const cardBg = isDark
    ? restaurant.darkThemeColors?.cardHex || '#131E3A'
    : restaurant.lightThemeColors?.cardHex || '#FBF7EF';
  const borderHex = isDark
    ? restaurant.darkThemeColors?.borderHex || '#24355E'
    : restaurant.lightThemeColors?.borderHex || '#E6D9C3';
  const headingHex = isDark
    ? restaurant.darkThemeColors?.headingHex || '#F8FAFC'
    : restaurant.lightThemeColors?.headingHex || '#0E1B3D';
  const textHex = isDark
    ? restaurant.darkThemeColors?.textHex || '#CBD5E1'
    : restaurant.lightThemeColors?.textHex || '#334155';

  const gadaana = restaurant.gadaanaMenu;
  const activeBranch =
    restaurant.branches?.find((b) => b.id === restaurant.activeBranchId) || restaurant.branches?.[0];

  const uploadedPages: GadaanaBookletPage[] = useMemo(() => {
    const raw = gadaana?.pages || [];
    return [...raw]
      .filter((p) => p && p.imageUrl)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }, [gadaana?.pages]);

  const hasCustomPages = uploadedPages.length > 0;
  const totalVirtualPages = hasCustomPages
    ? uploadedPages.length
    : Math.max(1, categories.length);

  const [pageIndex, setPageIndex] = useState(0);
  const [flipDirection, setFlipDirection] = useState<1 | -1>(1);
  const [zoomScale, setZoomScale] = useState(1);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const safeIndex = Math.min(pageIndex, Math.max(0, totalVirtualPages - 1));

  const phones = useMemo(() => {
    const configured = (gadaana?.contactPhones || []).filter((p) => p.trim());
    if (configured.length > 0) return configured;
    const fallbacks = [activeBranch?.phone, restaurant.whatsappNumber].filter(
      (p): p is string => Boolean(p && p.trim()),
    );
    return Array.from(new Set(fallbacks));
  }, [activeBranch?.phone, gadaana?.contactPhones, restaurant.whatsappNumber]);

  const whatsappNum =
    gadaana?.whatsappPhone ||
    restaurant.whatsappConfig.sharePhone ||
    restaurant.whatsappNumber ||
    phones[0] ||
    '';

  const addressText = isEn
    ? gadaana?.addressEn || gadaana?.addressAr || activeBranch?.address || ''
    : gadaana?.addressAr || gadaana?.addressEn || activeBranch?.address || '';

  const bookletSubtitle = isEn
    ? gadaana?.bookletSubtitleEn || restaurant.taglineEn
    : gadaana?.bookletSubtitleAr || restaurant.taglineAr;

  const goToPage = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= totalVirtualPages || nextIdx === safeIndex) return;
    setFlipDirection(nextIdx > safeIndex ? 1 : -1);
    setPageIndex(nextIdx);
    setZoomScale(1);
  };

  const stepPage = (delta: 1 | -1) => {
    const next = (safeIndex + delta + totalVirtualPages) % totalVirtualPages;
    setFlipDirection(delta);
    setPageIndex(next);
    setZoomScale(1);
  };

  const currentUploadedPage = hasCustomPages ? uploadedPages[safeIndex] : null;
  const currentFallbackCat = !hasCustomPages ? categories[safeIndex] || categories[0] : null;
  const currentFallbackItems = useMemo(() => {
    if (hasCustomPages || !currentFallbackCat) return [];
    return items.filter((it) => it.categoryId === currentFallbackCat.id);
  }, [currentFallbackCat, hasCustomPages, items]);

  return (
    <div
      className="rounded-3xl border shadow-xl overflow-hidden soufra-tilt-card rouh-reveal"
      style={{ backgroundColor: cardBg, borderColor: borderHex, color: headingHex }}
    >
      {/* Gadaana Header: Logo + Restaurant Name + Hotline Phones + WhatsApp + Address */}
      <div
        className="px-5 py-4 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        style={{ borderColor: borderHex }}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src={restaurant.logoUrl || '/assets/aistudio/soufra_QR_logo_218efa08.png'}
            alt={restaurant.nameEn}
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border shrink-0 shadow-sm"
            style={{ borderColor: accentHex }}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold" style={{ color: accentHex }}>
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Gadaana Instant Flip Menu' : 'منيو الجدعنة · تصفح فوري بدون تحميل'}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold truncate">
              {isEn ? restaurant.nameEn : restaurant.nameAr}
            </h2>
            {bookletSubtitle && (
              <p className="text-xs opacity-80 truncate" style={{ color: textHex }}>
                {bookletSubtitle}
              </p>
            )}
          </div>
        </div>

        {/* Direct Call, WhatsApp & Address Strip */}
        <div className="flex flex-wrap items-center gap-2">
          {phones.map((phone, idx) => (
            <a
              key={`${phone}-${idx}`}
              href={`tel:${phone.replace(/[^+\d]/g, '')}`}
              className="px-3 py-2 rounded-xl border text-xs font-mono font-bold inline-flex items-center gap-1.5 hover:opacity-85 transition-opacity min-h-[40px]"
              style={{ borderColor: borderHex, color: headingHex }}
              dir="ltr"
            >
              <Phone className="w-3.5 h-3.5 shrink-0" style={{ color: accentHex }} />
              <span>{phone}</span>
            </a>
          ))}

          {whatsappNum && (
            <a
              href={buildWhatsAppShareUrl(
                whatsappNum,
                isEn
                  ? `Hello ${restaurant.nameEn}, I am browsing Gadaana Booklet Menu and would like to order:`
                  : `أهلاً ${restaurant.nameAr}، أتصفح منيو الجدعنة وأود الطلب:`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-[#25D366] text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 hover:opacity-90 min-h-[40px]"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Order WhatsApp' : 'اطلب واتساب'}</span>
            </a>
          )}

          {addressText && (
            <div
              className="px-3 py-2 rounded-xl border text-[11px] font-medium inline-flex items-center gap-1.5 max-w-xs truncate"
              style={{ borderColor: borderHex, color: textHex }}
              title={addressText}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: accentHex }} />
              <span className="truncate">{addressText}</span>
            </div>
          )}
        </div>
      </div>

      {/* Named Page Tabs Bar (Jump Directly to Named Menu Section Page) */}
      <div
        className="px-4 py-3 border-b flex items-center gap-2 overflow-x-auto"
        style={{ borderColor: borderHex }}
      >
        <span
          className="text-[11px] font-mono font-bold shrink-0 px-2 py-1 rounded-lg border tabular-nums"
          style={{ borderColor: borderHex, color: accentHex }}
        >
          {safeIndex + 1} / {totalVirtualPages}
        </span>

        {hasCustomPages
          ? uploadedPages.map((pg, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => goToPage(idx)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 border transition-all min-h-[40px]"
                  style={
                    active
                      ? { backgroundColor: accentHex, borderColor: accentHex, color: '#FFFFFF' }
                      : { backgroundColor: 'transparent', borderColor: borderHex, color: headingHex }
                  }
                >
                  {isEn ? pg.nameEn || pg.nameAr : pg.nameAr || pg.nameEn}
                </button>
              );
            })
          : categories.map((cat, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => goToPage(idx)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 border transition-all min-h-[40px] inline-flex items-center gap-1.5"
                  style={
                    active
                      ? { backgroundColor: accentHex, borderColor: accentHex, color: '#FFFFFF' }
                      : { backgroundColor: 'transparent', borderColor: borderHex, color: headingHex }
                  }
                >
                  {cat.imageUrl && (
                    <img src={cat.imageUrl} alt="" className="w-4 h-4 rounded object-cover shrink-0" />
                  )}
                  <span>{isEn ? cat.nameEn : cat.nameAr}</span>
                </button>
              );
            })}
      </div>

      {/* Interactive Flipbook Stage (Swipe Left / Right + Prev/Next Flip Controls) */}
      <div className="p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="font-bold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" style={{ color: accentHex }} />
            <span>
              {currentUploadedPage
                ? isEn
                  ? currentUploadedPage.nameEn || currentUploadedPage.nameAr
                  : currentUploadedPage.nameAr || currentUploadedPage.nameEn
                : currentFallbackCat
                  ? isEn
                    ? currentFallbackCat.nameEn
                    : currentFallbackCat.nameAr
                  : isEn
                    ? 'Booklet Page'
                    : 'صفحة المنيو'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {hasCustomPages && (
              <>
                <button
                  type="button"
                  onClick={() => setZoomScale((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                  aria-label="Zoom out"
                  className="p-2 rounded-lg border hover:opacity-80 min-w-[36px] min-h-[36px] flex items-center justify-center"
                  style={{ borderColor: borderHex }}
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomScale((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
                  aria-label="Zoom in"
                  className="p-2 rounded-lg border hover:opacity-80 min-w-[36px] min-h-[36px] flex items-center justify-center"
                  style={{ borderColor: borderHex }}
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => stepPage(-1)}
              className="px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1 hover:opacity-85 min-h-[40px]"
              style={{ borderColor: borderHex }}
            >
              {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              <span>{isEn ? 'Prev' : 'السابق'}</span>
            </button>

            <button
              type="button"
              onClick={() => stepPage(1)}
              className="px-3 py-2 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1 hover:opacity-90 min-h-[40px]"
              style={{ backgroundColor: accentHex }}
            >
              <span>{isEn ? 'Next' : 'التالي'}</span>
              {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Booklet Page Canvas */}
        <div
          className="relative rounded-2xl border overflow-hidden shadow-inner"
          style={{ borderColor: borderHex, backgroundColor: isDark ? '#080D1A' : '#FFFFFF' }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={currentUploadedPage ? currentUploadedPage.id : `fb-${safeIndex}`}
              initial={{
                opacity: 0,
                rotateY: flipDirection * (isRtl ? -8 : 8),
                x: flipDirection * (isRtl ? -28 : 28),
              }}
              animate={{ opacity: 1, rotateY: 0, x: 0 }}
              exit={{
                opacity: 0,
                rotateY: flipDirection * (isRtl ? 8 : -8),
                x: flipDirection * (isRtl ? 28 : -28),
              }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.18}
              onDragEnd={(_e, info) => {
                if (info.offset.x < -55) stepPage(isRtl ? -1 : 1);
                else if (info.offset.x > 55) stepPage(isRtl ? 1 : -1);
              }}
              className="cursor-grab active:cursor-grabbing"
            >
              {currentUploadedPage ? (
                <div className="overflow-auto max-h-[75vh] flex items-center justify-center p-2 sm:p-4">
                  <img
                    src={currentUploadedPage.imageUrl}
                    alt={isEn ? currentUploadedPage.nameEn : currentUploadedPage.nameAr}
                    onClick={() => setLightboxOpen(true)}
                    className="w-full max-w-3xl rounded-xl shadow-md object-contain cursor-zoom-in transition-transform duration-200 select-none"
                    style={{ transform: `scale(${zoomScale})`, transformOrigin: 'top center' }}
                  />
                </div>
              ) : (
                /* Instant Printable Booklet Spread Fallback built from Restaurant Dishes until PDF/Photos are uploaded */
                <div className="p-5 sm:p-8 space-y-5 max-w-3xl mx-auto">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: borderHex }}>
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: accentHex }}>
                        {isEn ? `Booklet Page ${safeIndex + 1}` : `صفحة المنيو رقم ${safeIndex + 1}`}
                      </div>
                      <h3 className="text-xl font-black">
                        {currentFallbackCat
                          ? isEn
                            ? currentFallbackCat.nameEn
                            : currentFallbackCat.nameAr
                          : isEn
                            ? 'Full Menu Spread'
                            : 'قائمة الطعام'}
                      </h3>
                    </div>
                    <span className="text-[11px] opacity-75" style={{ color: textHex }}>
                      {isEn
                        ? 'Upload PDF or Photos in Theme Studio anytime'
                        : 'يمكنك رفع ملف PDF أو صور صفحات المنيو من استوديو الثيمات'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {currentFallbackItems.map((it) => (
                      <div
                        key={it.id}
                        onClick={() => onOpenCustomize(it)}
                        className="p-3 rounded-xl border flex items-center gap-3 cursor-pointer hover:opacity-95 transition-opacity"
                        style={{ borderColor: borderHex, backgroundColor: cardBg }}
                      >
                        <img
                          src={it.imageUrl}
                          alt={isEn ? it.nameEn : it.nameAr}
                          className="w-16 h-16 rounded-lg object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-sm font-bold truncate">
                              {isEn ? it.nameEn : it.nameAr}
                            </span>
                            <DishOfferTag item={it} isEn={isEn} accentColor={accentHex} compact />
                          </div>
                          <div className="text-[11px] opacity-75 line-clamp-1" style={{ color: textHex }}>
                            {isEn ? it.descriptionEn : it.descriptionAr}
                          </div>
                          <div className="flex items-center justify-between pt-0.5">
                            <DishBeforeAfterPrice
                              item={it}
                              currency={restaurant.currency}
                              accentColor={accentHex}
                              sizeClass="text-xs"
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onQuickAdd(it);
                              }}
                              className="px-2.5 py-1 rounded-lg text-white text-[11px] font-bold inline-flex items-center gap-1"
                              style={{ backgroundColor: accentHex }}
                            >
                              <Plus className="w-3 h-3" />
                              <span>{isEn ? 'Order' : 'أضف'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Mini Page Thumbnails / Dots Strip */}
        {hasCustomPages && uploadedPages.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {uploadedPages.map((pg, idx) => (
              <button
                key={`thumb-${pg.id}`}
                type="button"
                onClick={() => goToPage(idx)}
                className={`shrink-0 rounded-xl border p-1 transition-all flex flex-col items-center gap-1 ${
                  idx === safeIndex ? 'ring-2 scale-[1.02]' : 'opacity-70 hover:opacity-100'
                }`}
                style={{
                  borderColor: idx === safeIndex ? accentHex : borderHex,
                  ['--tw-ring-color' as string]: accentHex,
                }}
              >
                <img
                  src={pg.imageUrl}
                  alt={isEn ? pg.nameEn : pg.nameAr}
                  className="w-12 h-16 rounded-lg object-cover"
                />
                <span className="text-[10px] font-bold max-w-[60px] truncate">
                  {isEn ? pg.nameEn || pg.nameAr : pg.nameAr || pg.nameEn}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Quick Order Strip Toggle if owner has interactive items AND uploaded pages */}
        {hasCustomPages && items.length > 0 && (
          <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-2 text-xs" style={{ borderColor: borderHex }}>
            <span style={{ color: textHex }}>
              {isEn
                ? 'Swipe booklet pages left/right or tap any named tab above.'
                : 'اسحب صفحات المنيو يميناً ويساراً أو اختر اسم القسم من الشريط العلوي.'}
            </span>
            {cartCount > 0 && (
              <button
                type="button"
                onClick={onOpenCart}
                className="px-3.5 py-2 rounded-xl text-white font-bold inline-flex items-center gap-1.5"
                style={{ backgroundColor: accentHex }}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>
                  {isEn ? `Open Cart (${cartCount})` : `عرض السلة (${cartCount})`}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox for Uploaded Page Zoom */}
      {lightboxOpen && currentUploadedPage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex flex-col p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <div className="flex items-center justify-between text-white pb-3">
            <span className="text-sm font-bold">
              {isEn
                ? currentUploadedPage.nameEn || currentUploadedPage.nameAr
                : currentUploadedPage.nameAr || currentUploadedPage.nameEn}{' '}
              ({safeIndex + 1}/{totalVirtualPages})
            </span>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="p-2 rounded-full bg-white/15 hover:bg-white/25"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex-1 overflow-auto flex items-center justify-center"
          >
            <img
              src={currentUploadedPage.imageUrl}
              alt={isEn ? currentUploadedPage.nameEn : currentUploadedPage.nameAr}
              className="max-h-full max-w-full object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
