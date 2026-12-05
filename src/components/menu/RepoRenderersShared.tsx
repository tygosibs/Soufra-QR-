import React from 'react';
import { Heart, Minus, Plus } from 'lucide-react';
import { getMenuPreviewImage } from '../../data/menuPreviewAssets';
import {
  Category,
  ItemSize,
  MenuItem,
  Restaurant,
  ThemeDisplayMode,
} from '../../types/soufra';

export interface RepoRendererProps {
  layoutType: string;
  restaurant: Restaurant;
  categories: Category[];
  items: MenuItem[];
  allItems: MenuItem[];
  selectedCategory: string;
  onSelectCategory: (catId: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  getQty: (itemId: string) => number;
  onQuickAdd: (item: MenuItem) => void;
  onQuickAddVariant?: (item: MenuItem, size: ItemSize) => void;
  onQuickDecrement: (itemId: string) => void;
  onOpenCustomize: (item: MenuItem) => void;
  favoriteIds: string[];
  onToggleFavorite?: (itemId: string) => void;
  isEn: boolean;
  isRtl: boolean;
  displayMode?: ThemeDisplayMode;
}

export function getRestAddress(restaurant: Restaurant, isEn: boolean): string {
  const activeBranch =
    restaurant.branches?.find((b) => b.id === restaurant.activeBranchId) ||
    restaurant.branches?.find((b) => b.isMain) ||
    restaurant.branches?.[0];
  if (isEn) {
    return (
      restaurant.gadaanaMenu?.addressEn ||
      activeBranch?.address ||
      restaurant.taglineEn ||
      'Fine Culinary Experience'
    );
  }
  return (
    restaurant.gadaanaMenu?.addressAr ||
    activeBranch?.address ||
    restaurant.taglineAr ||
    'تجربة ضيافة ومذاق أصيل'
  );
}

export function getRestHours(restaurant: Restaurant, isEn: boolean): string {
  const shift = restaurant.defaultShifts?.[0];
  if (shift) {
    return isEn
      ? `${shift.startTime} – ${shift.endTime}`
      : `يومياً ${shift.startTime} – ${shift.endTime}`;
  }
  return isEn ? 'Open Daily · 10:00 AM – 12:00 AM' : 'مفتوح يومياً · ١٠ صباحاً – ١٢ منتصف الليل';
}

export function getRestPhone(restaurant: Restaurant): string {
  return (
    restaurant.whatsappConfig?.sharePhone ||
    restaurant.whatsappNumber ||
    restaurant.gadaanaMenu?.contactPhones?.[0] ||
    restaurant.branches?.[0]?.phone ||
    ''
  );
}

export function getCoverImage(restaurant: Restaurant, items: MenuItem[], fallbackKey = 'hero'): string {
  return items[0]?.imageUrl || getMenuPreviewImage(fallbackKey);
}

export function getItemVideoUrl(item: MenuItem): string | undefined {
  return item.mediaGallery?.find((m) => m.type === 'video')?.url;
}

export function formatMoney(amount: number, currency: string, isEn: boolean): string {
  return `${Math.round(amount * 100) / 100} ${currency || (isEn ? 'EGP' : 'ج.م')}`;
}

export function getRepoGridColsClass(
  menuColumns?: 1 | 2 | 3,
  maxDesktopCols: 3 | 4 = 3,
): string {
  if (menuColumns === 1) return 'grid grid-cols-1';
  if (menuColumns === 2) return 'grid grid-cols-1 sm:grid-cols-2';
  if (maxDesktopCols === 4) return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
  return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
}

export const RepoQtyControl: React.FC<{
  item: MenuItem;
  qty: number;
  isEn: boolean;
  chosenSize?: ItemSize;
  onQuickAdd: (item: MenuItem) => void;
  onQuickAddVariant?: (item: MenuItem, size: ItemSize) => void;
  onQuickDecrement: (itemId: string) => void;
  onOpenCustomize: (item: MenuItem) => void;
  compact?: boolean;
}> = ({
  item,
  qty,
  isEn,
  chosenSize,
  onQuickAdd,
  onQuickAddVariant,
  onQuickDecrement,
  onOpenCustomize,
  compact = false,
}) => {
  if (!item.isAvailable) {
    return (
      <span className="text-[11px] font-bold opacity-55">
        {isEn ? 'Unavailable' : 'غير متوفر'}
      </span>
    );
  }

  if (qty > 0) {
    return (
      <div
        className="inline-flex items-center gap-1 border px-1 py-0.5"
        style={{
          backgroundColor: 'var(--color-base-100, var(--soufra-bg))',
          borderColor: 'var(--color-primary, var(--soufra-accent))',
          borderRadius: 'var(--radius-btn, 10px)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => onQuickDecrement(item.id)}
          className="inline-flex h-7 w-7 items-center justify-center rounded transition hover:opacity-75"
          aria-label="Decrease"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-5 text-center text-xs font-extrabold tabular-nums">
          {qty}
        </span>
        <button
          type="button"
          onClick={() => {
            if (chosenSize && onQuickAddVariant) {
              onQuickAddVariant(item, chosenSize);
            } else {
              onQuickAdd(item);
            }
          }}
          className="inline-flex h-7 w-7 items-center justify-center rounded transition hover:opacity-75"
          style={{ color: 'var(--color-primary, var(--soufra-accent))' }}
          aria-label="Increase"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (chosenSize && onQuickAddVariant) {
          onQuickAddVariant(item, chosenSize);
        } else if (item.sizes && item.sizes.length > 0 && !chosenSize) {
          onOpenCustomize(item);
        } else {
          onQuickAdd(item);
        }
      }}
      className={`theme-btn-primary inline-flex items-center gap-1 ${
        compact ? 'h-8 w-8 justify-center p-0' : 'px-3 py-1.5 text-xs font-semibold'
      } transition hover:opacity-95 whitespace-nowrap`}
      style={{
        backgroundColor: 'var(--color-primary, var(--soufra-accent))',
        color: 'var(--color-primary-content, #FFFFFF)',
        borderRadius: 'var(--radius-btn, var(--soufra-radius, 10px))',
      }}
      aria-label={isEn ? 'Add to bag' : 'أضف للسلة'}
    >
      <Plus className="h-3.5 w-3.5" />
      {!compact && <span>{isEn ? 'Add' : 'أضف'}</span>}
    </button>
  );
};

export const FavHeartButton: React.FC<{
  itemId: string;
  favoriteIds: string[];
  onToggleFavorite?: (itemId: string) => void;
  overlay?: boolean;
}> = ({ itemId, favoriteIds, onToggleFavorite, overlay = false }) => {
  if (!onToggleFavorite) return null;
  const isFav = favoriteIds.includes(itemId);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggleFavorite(itemId);
      }}
      aria-label="Favorite"
      className={
        overlay
          ? 'flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition hover:scale-105'
          : 'rounded-full p-1 transition hover:bg-black/10'
      }
    >
      <Heart className={`h-4 w-4 ${isFav ? 'fill-rose-500 text-rose-500' : overlay ? 'text-white' : 'opacity-50'}`} />
    </button>
  );
};
