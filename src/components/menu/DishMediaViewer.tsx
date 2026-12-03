import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Film, Play, UtensilsCrossed } from 'lucide-react';
import type { DishMediaEntry, MediaAspectPreset, MenuItem } from '../../types/soufra';
import { SmartMediaFrame } from '../SmartMediaFrame';

export interface DishSlideItem {
  id: string;
  type: 'image' | 'video';
  url: string;
  aspectPreset?: MediaAspectPreset;
}

export function buildDishSlides(item: Pick<MenuItem, 'imageUrl' | 'mediaGallery'>): DishSlideItem[] {
  const slides: DishSlideItem[] = [];
  const seen = new Set<string>();
  const primary = (item.imageUrl || '').trim();
  if (primary) {
    seen.add(primary);
    slides.push({
      id: 'primary_img',
      type: 'image',
      url: primary,
      aspectPreset: 'auto',
    });
  }
  const extra: DishMediaEntry[] = Array.isArray(item.mediaGallery) ? item.mediaGallery : [];
  for (let i = 0; i < extra.length; i += 1) {
    const entry = extra[i];
    const url = (entry?.url || '').trim();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    slides.push({
      id: entry.id || `media_${i}`,
      type: entry.type === 'video' ? 'video' : 'image',
      url,
      aspectPreset: entry.aspectPreset || 'auto',
    });
  }
  return slides;
}

interface DishMediaViewerProps {
  item: Pick<MenuItem, 'nameAr' | 'nameEn' | 'imageUrl' | 'mediaGallery'>;
  isEn: boolean;
  isRtl?: boolean;
  variant?: 'card_cover' | 'card_thumb' | 'modal_hero';
  imgClassName?: string;
  containerClassName?: string;
  autoPlayActiveVideoInModal?: boolean;
}

export function DishMediaViewer({
  item,
  isEn,
  isRtl = !isEn,
  variant = 'card_cover',
  imgClassName = 'w-full h-full object-cover',
  containerClassName = '',
  autoPlayActiveVideoInModal = true,
}: DishMediaViewerProps) {
  const slides = useMemo(() => buildDishSlides(item), [item]);
  const [slideIdx, setSlideIdx] = useState(0);
  const [playingInline, setPlayingInline] = useState(false);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  const safeIdx = slides.length > 0 ? slideIdx % slides.length : 0;
  const activeSlide = slides[safeIdx];
  const hasMultiple = slides.length > 1;
  const hasVideo = slides.some((s) => s.type === 'video');

  const goPrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (slides.length <= 1) return;
    setPlayingInline(false);
    setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (slides.length <= 1) return;
    setPlayingInline(false);
    setSlideIdx((prev) => (prev + 1) % slides.length);
  };

  const title = isEn ? item.nameEn : item.nameAr;

  if (!activeSlide) {
    return (
      <div
        className={`w-full h-full flex items-center justify-center bg-gradient-to-br from-amber-500/20 to-slate-900 text-amber-500 ${containerClassName}`}
      >
        <UtensilsCrossed className="w-8 h-8" />
      </div>
    );
  }

  const shouldRenderActiveVideoPlayer =
    activeSlide.type === 'video' &&
    ((variant === 'modal_hero' && autoPlayActiveVideoInModal) || playingInline);

  return (
    <div className={`relative w-full h-full overflow-hidden ${containerClassName}`}>
      {shouldRenderActiveVideoPlayer ? (
        <div
          className="w-full h-full bg-black flex items-center justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          <SmartMediaFrame
            url={activeSlide.url}
            kindHint="video"
            aspectPreset={activeSlide.aspectPreset || 'auto'}
            stagedDelayMs={0}
            lazyOnVisible={false}
            compact={variant !== 'modal_hero'}
            constrainPortraitWidth={variant === 'modal_hero'}
            title={title}
            isEn={isEn}
            roundedClass="rounded-none"
            className={variant === 'modal_hero' ? 'h-full w-auto max-h-full' : 'w-full h-full'}
          />
        </div>
      ) : activeSlide.type === 'video' ? (
        <div
          onClick={(e) => {
            if (variant === 'card_thumb') return;
            e.stopPropagation();
            setPlayingInline(true);
          }}
          className="relative w-full h-full bg-gradient-to-br from-[#0E1B3D] via-slate-900 to-[#090D16] text-white flex flex-col items-center justify-center gap-1.5 cursor-pointer"
        >
          {item.imageUrl && !failedUrls[item.imageUrl] && (
            <img
              src={item.imageUrl}
              alt={title}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
          )}
          <div className="relative z-10 w-9 h-9 rounded-full bg-[#E8833A] text-slate-950 flex items-center justify-center shadow-lg">
            <Play className="w-4 h-4 fill-current" />
          </div>
          {variant !== 'card_thumb' && (
            <span className="relative z-10 text-[10px] font-bold bg-black/55 px-2 py-0.5 rounded">
              {isEn ? 'Play Video' : 'تشغيل الفيديو'}
            </span>
          )}
        </div>
      ) : !failedUrls[activeSlide.url] ? (
        <img
          src={activeSlide.url}
          alt={title}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() =>
            setFailedUrls((prev) => ({
              ...prev,
              [activeSlide.url]: true,
            }))
          }
          className={imgClassName}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-amber-500/20 to-slate-900 text-amber-500">
          <UtensilsCrossed className="w-7 h-7" />
        </div>
      )}

      {/* Subtle multi-media / video indicator for compact thumbs */}
      {hasVideo && variant !== 'modal_hero' && !shouldRenderActiveVideoPlayer && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            const vIdx = slides.findIndex((s) => s.type === 'video');
            if (vIdx >= 0) {
              setSlideIdx(vIdx);
              setPlayingInline(true);
            }
          }}
          title={isEn ? 'Play dish video' : 'تشغيل فيديو الصنف'}
          className="absolute top-1.5 start-1.5 z-10 px-1.5 py-0.5 rounded bg-black/65 text-white text-[9px] font-bold inline-flex items-center gap-1 hover:bg-[#E8833A] hover:text-slate-950 transition-colors"
        >
          <Film className="w-2.5 h-2.5" />
          {variant !== 'card_thumb' && <span>{isEn ? 'Video' : 'فيديو'}</span>}
        </button>
      )}

      {/* Slide Prev/Next Controls when gallery has 2+ items */}
      {hasMultiple && variant !== 'card_thumb' && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label={isEn ? 'Previous media' : 'الوسائط السابقة'}
            className="absolute top-1/2 -translate-y-1/2 start-1.5 z-20 w-7 h-7 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center transition-colors"
          >
            {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label={isEn ? 'Next media' : 'الوسائط التالية'}
            className="absolute top-1/2 -translate-y-1/2 end-1.5 z-20 w-7 h-7 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center transition-colors"
          >
            {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>

          {/* Dots */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-2 inset-x-0 z-20 flex items-center justify-center gap-1"
          >
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPlayingInline(false);
                  setSlideIdx(idx);
                }}
                aria-label={`Slide ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  idx === safeIdx
                    ? 'w-4 bg-[#E8833A]'
                    : s.type === 'video'
                      ? 'w-2 bg-white/80'
                      : 'w-1.5 bg-white/55'
                }`}
              />
            ))}
          </div>
        </>
      )}

      {/* Compact badge for square thumbnails with multiple slides */}
      {hasMultiple && variant === 'card_thumb' && (
        <button
          type="button"
          onClick={goNext}
          title={isEn ? 'Next photo / video' : 'التالي (صورة / فيديو)'}
          className="absolute bottom-1 end-1 z-10 px-1.5 py-0.5 rounded bg-black/70 text-white font-mono text-[9px] font-bold"
        >
          {safeIdx + 1}/{slides.length}
        </button>
      )}
    </div>
  );
}
