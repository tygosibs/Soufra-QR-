import { Clock, Flame, Plus, Sparkles } from 'lucide-react';
import { isHappyHourActive } from '../../data/menuPreviewAssets';
import { HappyHourConfig, MenuItem } from '../../types/soufra';
import { DishBeforeAfterPrice, DishOfferTag } from './DishOfferBadge';

interface SmartDealsRibbonProps {
  items: MenuItem[];
  happyHour?: HappyHourConfig;
  currency: string;
  isEn: boolean;
  accentColor: string;
  onQuickAdd: (item: MenuItem) => void;
  onOpenCustomize: (item: MenuItem) => void;
}

export function SmartDealsRibbon({
  items,
  happyHour,
  currency,
  isEn,
  accentColor,
  onQuickAdd,
  onOpenCustomize,
}: SmartDealsRibbonProps) {
  const happyHourLive = isHappyHourActive(happyHour);

  const dealItems = items
    .filter(
      (item) =>
        Boolean(item.dailyDealActive) ||
        (item.offerKind && item.offerKind !== 'none') ||
        Boolean(item.originalPrice && item.originalPrice > item.basePrice),
    )
    .slice(0, 10);

  if (!happyHourLive && dealItems.length === 0) return null;

  return (
    <section
      aria-label={isEn ? 'Smart Deals & Happy Hour' : 'العروض الذكية وساعة السعادة'}
      className="space-y-2.5"
    >
      {/* Header Row with Happy Hour Live Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="w-7 h-7 rounded-lg flex items-center justify-center text-white shadow-sm shrink-0"
            style={{ backgroundColor: accentColor }}
          >
            <Flame className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold">
              {isEn ? "Today's Smart Deals & Highlights" : 'عروض اليوم الذكية والأصناف المميزة'}
            </h3>
            <p className="text-[11px] opacity-70">
              {isEn
                ? 'Tap to customize or add straight to your order.'
                : 'اضغط للإضافة السريعة للسلة أو لتخصيص الحجم والإضافات.'}
            </p>
          </div>
        </div>

        {happyHourLive && happyHour && (
          <div
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-extrabold text-white shadow-sm animate-pulse"
            style={{ backgroundColor: accentColor }}
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isEn ? happyHour.labelEn || 'Happy Hour Live' : happyHour.labelAr || 'ساعة السعادة نشطة الآن'}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-black/25 font-mono text-[10px] tabular-nums" dir="ltr">
              -{happyHour.discountPercent}% · {happyHour.startTime}–{happyHour.endTime}
            </span>
          </div>
        )}
      </div>

      {/* Horizontal Deal Strip */}
      {dealItems.length > 0 && (
        <div className="flex items-stretch gap-3 overflow-x-auto pb-1.5 no-scrollbar">
          {dealItems.map((item) => (
            <div
              key={`deal-${item.id}`}
              onClick={() => onOpenCustomize(item)}
              className="theme-surface shrink-0 w-64 sm:w-72 p-2.5 flex items-center gap-3 cursor-pointer hover:opacity-95 transition-all"
              style={{
                backgroundColor: 'var(--color-base-200, var(--soufra-card))',
                borderColor: 'var(--color-base-300, var(--soufra-border))',
                borderRadius: 'var(--radius-box, var(--soufra-radius, 16px))',
                borderWidth: '1px',
                borderStyle: 'solid',
              }}
            >
              <div className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-slate-200 dark:bg-slate-800">
                <img
                  src={item.imageUrl}
                  alt={isEn ? item.nameEn : item.nameAr}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
                {item.dailyDealActive && (
                  <span
                    className="absolute bottom-1 start-1 px-1 py-0.5 rounded text-[9px] font-bold text-white inline-flex items-center gap-0.5"
                    style={{ backgroundColor: accentColor }}
                  >
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>{isEn ? 'DEAL' : 'عرض'}</span>
                  </span>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-start justify-between gap-1">
                  <div className="text-xs font-extrabold truncate">
                    {isEn ? item.nameEn : item.nameAr}
                  </div>
                </div>
                <DishOfferTag item={item} isEn={isEn} accentColor={accentColor} compact />
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <DishBeforeAfterPrice
                    item={item}
                    currency={currency}
                    accentColor={accentColor}
                    sizeClass="text-xs"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (item.sizes.length > 0 || item.addons.length > 0) {
                        onOpenCustomize(item);
                      } else {
                        onQuickAdd(item);
                      }
                    }}
                    aria-label={isEn ? 'Add deal' : 'إضافة العرض'}
                    className="w-7 h-7 rounded-lg text-white flex items-center justify-center shadow-sm hover:opacity-90 shrink-0"
                    style={{ backgroundColor: accentColor }}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
