import React, { useMemo, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import {
  Category,
  MenuItem,
  Restaurant,
} from '../../types/soufra';
import { DishBeforeAfterPrice } from './DishOfferBadge';
import {
  getCoverImage,
  getRestAddress,
  getRestHours,
  getRestPhone,
  RepoQtyControl,
} from './RepoRenderersShared';
import { getMenuPreviewImage } from '../../data/menuPreviewAssets';

interface Menu3DBrochureViewProps {
  restaurant: Restaurant;
  categories: Category[];
  items: MenuItem[];
  allItems: MenuItem[];
  getQty: (itemId: string) => number;
  onQuickAdd: (item: MenuItem) => void;
  onQuickDecrement: (itemId: string) => void;
  onOpenCustomize: (item: MenuItem) => void;
  isEn: boolean;
}

export const Menu3DBrochureView: React.FC<Menu3DBrochureViewProps> = ({
  restaurant,
  categories,
  items,
  allItems,
  getQty,
  onQuickAdd,
  onQuickDecrement,
  onOpenCustomize,
  isEn,
}) => {
  const isAr = !isEn;
  const [isOpen, setIsOpen] = useState(true);
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  const spreads = useMemo(() => {
    const sourceItems = items.length > 0 ? items : allItems;
    const populated = categories
      .map((cat) => ({
        category: cat,
        catItems: sourceItems.filter((i) => i.categoryId === cat.id),
      }))
      .filter((g) => g.catItems.length > 0);

    const chunks: Array<typeof populated> = [];
    for (let i = 0; i < populated.length; i += 2) {
      chunks.push(populated.slice(i, i + 2));
    }
    if (chunks.length === 0 && sourceItems.length > 0) {
      return [
        [
          {
            category: {
              id: 'featured',
              restaurantId: restaurant.id,
              nameAr: 'قائمة الطعام',
              nameEn: 'Full Menu',
              stationKey: 'kitchen',
              sortOrder: 0,
            },
            catItems: sourceItems,
          },
        ],
      ];
    }
    return chunks.length > 0 ? chunks : [[]];
  }, [categories, items, allItems, restaurant.id]);

  const currentSpread = spreads[spreadIndex % spreads.length] ?? [];
  const phone = getRestPhone(restaurant);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: Number((-ny * 5).toFixed(2)), ry: Number((nx * 6).toFixed(2)) });
  };

  return (
    <div
      className="flex min-h-full flex-col items-center justify-center overflow-x-hidden px-4 py-8"
      style={{
        backgroundColor: 'var(--color-base-100, var(--soufra-bg))',
        color: 'var(--color-base-content, var(--soufra-heading))',
      }}
    >
      <div className="mb-5 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold shadow-sm transition hover:opacity-95 whitespace-nowrap"
          style={{
            backgroundColor: 'var(--color-primary, var(--soufra-accent))',
            color: 'var(--color-primary-content, #FFFFFF)',
            borderRadius: 'var(--radius-btn, 10px)',
          }}
        >
          {isOpen ? <RotateCcw className="h-4 w-4" /> : <BookOpen className="h-4 w-4" />}
          <span>
            {isOpen
              ? isAr
                ? 'طي البروشور 3D'
                : 'Fold 3D Brochure'
              : isAr
                ? 'فتح المنيو الثلاثي الأبعاد'
                : 'Open 3D Menu'}
          </span>
        </button>

        {isOpen && spreads.length > 1 && (
          <div
            className="flex items-center gap-2 border px-2 py-1"
            style={{
              backgroundColor: 'var(--color-base-200, var(--soufra-card))',
              borderColor: 'var(--color-base-300, var(--soufra-border))',
              borderRadius: 'var(--radius-btn, 10px)',
            }}
          >
            <button
              type="button"
              onClick={() =>
                setSpreadIndex((prev) => (prev - 1 + spreads.length) % spreads.length)
              }
              className="inline-flex h-7 w-7 items-center justify-center rounded-md transition hover:opacity-75"
              aria-label={isAr ? 'الصفحة السابقة' : 'Previous'}
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </button>
            <span className="px-2 text-xs font-semibold tabular-nums">
              {(spreadIndex % spreads.length) + 1} / {spreads.length}
            </span>
            <button
              type="button"
              onClick={() => setSpreadIndex((prev) => (prev + 1) % spreads.length)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md transition hover:opacity-75"
              aria-label={isAr ? 'الصفحة التالية' : 'Next'}
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        )}
      </div>

      {/* 3D Perspective Tri-Fold Brochure */}
      <div
        className="perspective-1800 w-full max-w-5xl"
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
      >
        <div
          className="relative mx-auto grid w-full grid-cols-1 gap-0 overflow-hidden border shadow-2xl transition-transform duration-500 ease-out preserve-3d lg:grid-cols-3"
          style={{
            backgroundColor: 'var(--color-base-200, var(--soufra-card))',
            borderColor: 'var(--color-base-300, var(--soufra-border))',
            borderRadius: 'var(--radius-box, var(--soufra-radius, 18px))',
            transform: isOpen
              ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(1)`
              : 'rotateX(7deg) rotateY(-10deg) scale(0.94)',
          }}
        >
          {/* Left Cover Wing */}
          <div
            className="relative flex flex-col justify-between border-b p-6 text-white transition-transform duration-700 ease-out lg:border-b-0 lg:border-e"
            style={{
              backgroundColor: 'var(--color-secondary, #1E293B)',
              borderColor: 'var(--color-base-300, var(--soufra-border))',
              transformOrigin: isAr ? 'left center' : 'right center',
              transform: isOpen ? 'rotateY(0deg)' : 'rotateY(20deg)',
            }}
          >
            <div>
              <p
                className="text-[11px] font-semibold tracking-widest opacity-90"
                style={{ color: 'var(--color-accent, var(--soufra-accent))' }}
              >
                {getRestAddress(restaurant, isEn)}
              </p>
              <h2 className="mt-2 text-2xl font-extrabold leading-tight text-balance">
                {isAr ? restaurant.nameAr : restaurant.nameEn}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-white/80">
                {isAr ? restaurant.taglineAr : restaurant.taglineEn}
              </p>
            </div>

            <div className="my-5 overflow-hidden rounded-xl border border-white/15">
              <img
                src={restaurant.logoUrl || getCoverImage(restaurant, items)}
                alt={isAr ? restaurant.nameAr : restaurant.nameEn}
                referrerPolicy="no-referrer"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>

            <div className="space-y-1 border-t border-white/15 pt-3 text-xs text-white/80">
              <p>{getRestHours(restaurant, isEn)}</p>
              {phone && (
                <p
                  className="tabular-nums font-semibold"
                  style={{ color: 'var(--color-accent, #FBBF24)' }}
                >
                  {phone}
                </p>
              )}
            </div>
          </div>

          {/* Center & Right Wings */}
          {[0, 1].map((panelIdx) => {
            const section = currentSpread[panelIdx];
            return (
              <div
                key={panelIdx}
                className="flex flex-col justify-between border-b p-5 transition-transform duration-700 ease-out last:border-b-0 lg:border-b-0 lg:border-e lg:last:border-e-0"
                style={{
                  backgroundColor: 'var(--color-base-200, var(--soufra-card))',
                  borderColor: 'var(--color-base-300, var(--soufra-border))',
                  transformOrigin: isAr ? 'right center' : 'left center',
                  transform: isOpen
                    ? 'rotateY(0deg)'
                    : panelIdx === 0
                      ? 'rotateY(-14deg)'
                      : 'rotateY(-26deg)',
                }}
              >
                {section ? (
                  <div className="space-y-4">
                    <div
                      className="border-b-2 pb-2"
                      style={{ borderColor: 'var(--color-primary, var(--soufra-accent))' }}
                    >
                      <h3 className="text-lg font-extrabold">
                        {isAr ? section.category.nameAr : section.category.nameEn}
                      </h3>
                    </div>

                    <div
                      className="divide-y"
                      style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                    >
                      {section.catItems.map((item) => {
                        const title = isAr ? item.nameAr : item.nameEn;
                        const desc = isAr ? item.descriptionAr : item.descriptionEn;
                        return (
                          <div
                            key={item.id}
                            onClick={() => onOpenCustomize(item)}
                            className="group flex cursor-pointer items-center gap-3 rounded-md px-1 py-2.5 transition hover:opacity-90"
                          >
                            <img
                              src={item.imageUrl || getMenuPreviewImage('grill')}
                              alt={title}
                              referrerPolicy="no-referrer"
                              className="h-12 w-12 shrink-0 rounded-lg object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <h4 className="truncate text-sm font-bold">{title}</h4>
                                <DishBeforeAfterPrice
                                  item={item}
                                  currency={restaurant.currency}
                                  accentColor="var(--color-primary, var(--soufra-accent))"
                                  sizeClass="text-xs"
                                />
                              </div>
                              <p className="mt-0.5 line-clamp-1 text-[11px] opacity-65">
                                {desc}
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
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center opacity-60">
                    <BookOpen className="mb-2 h-6 w-6" />
                    <p className="text-xs">
                      {isAr ? restaurant.taglineAr : restaurant.taglineEn}
                    </p>
                  </div>
                )}

                <div
                  className="mt-4 flex items-center justify-between border-t pt-2 text-[11px] opacity-60"
                  style={{ borderColor: 'var(--color-base-300, var(--soufra-border))' }}
                >
                  <span>{isAr ? restaurant.nameAr : restaurant.nameEn}</span>
                  <span className="tabular-nums">0{panelIdx + 1}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
