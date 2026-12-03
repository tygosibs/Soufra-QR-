import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Film, Loader2, Play } from 'lucide-react';
import { getAspectCssClass, parseMediaSource } from '../lib/mediaEmbed';
import type { MediaAspectPreset } from '../types/soufra';

interface SmartMediaFrameProps {
  url: string;
  kindHint?: 'image' | 'video';
  aspectPreset?: MediaAspectPreset;
  stagedDelayMs?: number;
  lazyOnVisible?: boolean;
  compact?: boolean;
  constrainPortraitWidth?: boolean;
  title?: string;
  isEn?: boolean;
  className?: string;
  roundedClass?: string;
  onImageError?: () => void;
}

export function SmartMediaFrame({
  url,
  kindHint,
  aspectPreset = 'auto',
  stagedDelayMs = 320,
  lazyOnVisible = true,
  compact = false,
  constrainPortraitWidth = true,
  title = 'Media showcase',
  isEn = false,
  className = '',
  roundedClass = 'rounded-2xl',
  onImageError,
}: SmartMediaFrameProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [inViewport, setInViewport] = useState(!lazyOnVisible);
  const [stagedReady, setStagedReady] = useState(stagedDelayMs <= 0);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [detectedVideoRatio, setDetectedVideoRatio] = useState<Exclude<MediaAspectPreset, 'auto'> | null>(null);

  const parsed = useMemo(
    () => parseMediaSource(url, aspectPreset, kindHint),
    [url, aspectPreset, kindHint],
  );

  useEffect(() => {
    setIframeLoaded(false);
    setImgFailed(false);
    setDetectedVideoRatio(null);
  }, [url, aspectPreset]);

  useEffect(() => {
    if (!lazyOnVisible || inViewport) return;
    const node = hostRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '160px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [lazyOnVisible, inViewport]);

  useEffect(() => {
    if (!inViewport) return;
    if (stagedDelayMs <= 0) {
      setStagedReady(true);
      return;
    }
    setStagedReady(false);
    const timer = window.setTimeout(() => {
      setStagedReady(true);
    }, stagedDelayMs);
    return () => window.clearTimeout(timer);
  }, [inViewport, stagedDelayMs, url]);

  if (!parsed) {
    return (
      <div
        className={`flex items-center justify-center bg-slate-900/80 text-slate-300 text-xs p-6 ${roundedClass} ${className}`}
      >
        <span>{isEn ? 'Enter a valid photo or video URL' : 'أدخل رابط صورة أو فيديو صحيح'}</span>
      </div>
    );
  }

  const effectiveAspect =
    aspectPreset === 'auto' && detectedVideoRatio
      ? detectedVideoRatio
      : parsed.resolvedAspect;

  const isPortrait = effectiveAspect === '9:16' || effectiveAspect === '4:5';
  const aspectClass = getAspectCssClass(effectiveAspect);
  const widthConstraint =
    constrainPortraitWidth && isPortrait
      ? compact
        ? 'max-w-[230px] mx-auto'
        : 'max-w-[290px] sm:max-w-[330px] mx-auto'
      : 'w-full';

  if (parsed.kind === 'image') {
    return (
      <div
        ref={hostRef}
        className={`relative overflow-hidden bg-slate-900/10 dark:bg-slate-900/40 ${roundedClass} ${widthConstraint} ${aspectClass} ${className}`}
      >
        {!imgFailed ? (
          <img
            src={parsed.embedUrl}
            alt={title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => {
              setImgFailed(true);
              onImageError?.();
            }}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-slate-800/80 text-slate-300 text-xs">
            <span>{isEn ? 'Image unavailable' : 'تعذر تحميل الصورة'}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      className={`relative overflow-hidden bg-[#090D16] border border-white/10 shadow-lg ${roundedClass} ${widthConstraint} ${aspectClass} ${className}`}
    >
      {!stagedReady ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0E1B3D] to-[#090D16] text-[#FBF7EF] p-4 text-center">
          <div className="w-11 h-11 rounded-full bg-[#E8833A]/20 border border-[#E8833A]/50 flex items-center justify-center text-[#E8833A]">
            <Play className="w-5 h-5 fill-current" />
          </div>
          <div className="text-[11px] font-bold">
            {isEn ? parsed.platformLabelEn : parsed.platformLabelAr}
          </div>
          <div className="text-[10px] text-slate-400 inline-flex items-center gap-1">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>{isEn ? 'Preparing player...' : 'جارٍ تجهيز العرض...'}</span>
          </div>
        </div>
      ) : parsed.platform === 'direct_video' ? (
        <video
          src={parsed.embedUrl}
          autoPlay
          muted
          loop
          playsInline
          controls
          preload="metadata"
          onLoadedMetadata={(e) => {
            const vid = e.currentTarget;
            if (vid.videoWidth && vid.videoHeight) {
              const r = vid.videoWidth / vid.videoHeight;
              if (r < 0.72) setDetectedVideoRatio('9:16');
              else if (r < 0.92) setDetectedVideoRatio('4:5');
              else if (r < 1.15) setDetectedVideoRatio('1:1');
              else setDetectedVideoRatio('16:9');
            }
          }}
          className="w-full h-full object-cover"
        />
      ) : parsed.isShortenerWarning ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-4 text-center bg-slate-950 text-white">
          <Film className="w-7 h-7 text-[#E8833A]" />
          <div className="text-xs font-bold">
            {isEn ? parsed.platformLabelEn : parsed.platformLabelAr}
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed max-w-[240px]">
            {isEn
              ? 'Use the full direct video link (/video/ID or /reel/ID) for isolated inline autoplay.'
              : 'يفضّل نسخ رابط الفيديو المباشر (/video/ID أو /reel/ID) للتشغيل التلقائي داخل الإطار بدون أي أزرار إضافية.'}
          </p>
          <a
            href={parsed.originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg bg-[#E8833A] text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{isEn ? 'Watch Video' : 'فتح الفيديو'}</span>
          </a>
        </div>
      ) : (
        <>
          {!iframeLoaded && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[#0E1B3D]/90 text-white/90 text-[11px] z-10">
              <Loader2 className="w-4 h-4 animate-spin text-[#E8833A]" />
              <span>{isEn ? parsed.platformLabelEn : parsed.platformLabelAr}</span>
            </div>
          )}
          <iframe
            src={parsed.embedUrl}
            title={title}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => setIframeLoaded(true)}
            className="w-full h-full border-0 bg-black"
          />
        </>
      )}

      {/* Subtle Platform Badge */}
      {!compact && (
        <div className="pointer-events-none absolute top-2.5 start-2.5 z-20 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-sm text-[10px] font-bold text-white inline-flex items-center gap-1">
          <Film className="w-3 h-3 text-[#E8833A]" />
          <span>{isEn ? parsed.platformLabelEn : parsed.platformLabelAr}</span>
        </div>
      )}
    </div>
  );
}
