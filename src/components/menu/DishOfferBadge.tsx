import { Sparkles, Tag } from 'lucide-react';
import { MenuItem } from '../../types/soufra';

interface DishOfferBadgeProps {
  item: MenuItem;
  isEn: boolean;
  accentColor: string;
  compact?: boolean;
}

export function getItemOfferLabel(item: MenuItem, isEn: boolean): string | null {
  if (item.offerLabelAr || item.offerLabelEn) {
    return isEn ? item.offerLabelEn || item.offerLabelAr || null : item.offerLabelAr || item.offerLabelEn || null;
  }
  if (item.badge === 'bogo' || item.offerKind === 'bogo') {
    return isEn ? 'Buy 2 Get 1' : 'اشتري 2 واحصل على 1';
  }
  if (item.offerKind === 'daily_special' || item.dailyDealActive) {
    return isEn ? 'Today’s Deal' : 'عرض اليوم';
  }
  if (item.originalPrice && item.originalPrice > item.basePrice) {
    const pct = Math.round(((item.originalPrice - item.basePrice) / item.originalPrice) * 100);
    if (pct > 0) {
      return isEn ? `${pct}% OFF` : `خصم ${pct}%`;
    }
  }
  if (item.offerKind === 'percent') return isEn ? 'Special Discount' : 'خصم خاص';
  if (item.offerKind === 'fixed') return isEn ? 'Price Drop' : 'تخفيض مباشر';
  return null;
}

export function DishOfferTag({ item, isEn, accentColor, compact = false }: DishOfferBadgeProps) {
  const label = getItemOfferLabel(item, isEn);
  if (!label) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 font-extrabold rounded-md text-white shadow-xs ${
        compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
      }`}
      style={{ backgroundColor: item.badge === 'bogo' || item.offerKind === 'bogo' ? '#059669' : accentColor }}
    >
      {item.dailyDealActive ? <Sparkles className="w-2.5 h-2.5" /> : <Tag className="w-2.5 h-2.5" />}
      <span>{label}</span>
    </span>
  );
}

interface DishBeforeAfterPriceProps {
  item: MenuItem;
  currency: string;
  accentColor: string;
  sizeClass?: string;
}

export function DishBeforeAfterPrice({
  item,
  currency,
  accentColor,
  sizeClass = 'text-sm',
}: DishBeforeAfterPriceProps) {
  const hasDiscount = Boolean(item.originalPrice && item.originalPrice > item.basePrice);
  return (
    <span className="inline-flex items-baseline gap-1.5 font-mono tabular-nums">
      {hasDiscount && (
        <span className="text-[11px] line-through opacity-55">
          {item.originalPrice}
        </span>
      )}
      <span className={`${sizeClass} font-extrabold`} style={{ color: accentColor }}>
        {item.basePrice} {currency}
      </span>
    </span>
  );
}
