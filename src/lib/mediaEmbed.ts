import type { MediaAspectPreset } from '../types/soufra';

export type MediaPlatform =
  | 'youtube'
  | 'youtube_shorts'
  | 'tiktok'
  | 'facebook'
  | 'instagram'
  | 'direct_video'
  | 'image'
  | 'external_iframe';

export interface ParsedMediaSource {
  kind: 'image' | 'video';
  platform: MediaPlatform;
  embedUrl: string;
  originalUrl: string;
  detectedAspect: Exclude<MediaAspectPreset, 'auto'>;
  resolvedAspect: Exclude<MediaAspectPreset, 'auto'>;
  isShortenerWarning: boolean;
  platformLabelAr: string;
  platformLabelEn: string;
}

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|avif|svg)(\?.*)?$/i;
const DIRECT_VIDEO_EXT_REGEX = /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i;

function safeUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed);
  } catch {
    if (/^[a-z0-9.-]+\.[a-z]{2,}\//i.test(trimmed)) {
      try {
        return new URL(`https://${trimmed}`);
      } catch {
        return null;
      }
    }
    return null;
  }
}

function extractYouTubeInfo(url: URL): { id: string; isShorts: boolean } | null {
  const host = url.hostname.replace(/^www\./i, '').toLowerCase();
  const path = url.pathname;

  if (host === 'youtu.be') {
    const id = path.split('/').filter(Boolean)[0];
    return id ? { id, isShorts: false } : null;
  }

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    const shortsMatch = path.match(/^\/shorts\/([a-zA-Z0-9_-]{6,})/);
    if (shortsMatch?.[1]) return { id: shortsMatch[1], isShorts: true };

    const embedMatch = path.match(/^\/embed\/([a-zA-Z0-9_-]{6,})/);
    if (embedMatch?.[1]) return { id: embedMatch[1], isShorts: false };

    const liveMatch = path.match(/^\/live\/([a-zA-Z0-9_-]{6,})/);
    if (liveMatch?.[1]) return { id: liveMatch[1], isShorts: false };

    const vParam = url.searchParams.get('v');
    if (vParam && vParam.length >= 6) return { id: vParam, isShorts: false };
  }

  return null;
}

function extractTikTokVideoId(url: URL): { id: string | null; isShortener: boolean } {
  const host = url.hostname.replace(/^www\./i, '').toLowerCase();
  const path = url.pathname;

  if (host === 'vm.tiktok.com' || host === 'vt.tiktok.com') {
    return { id: null, isShortener: true };
  }
  if ((host === 'tiktok.com' || host === 'm.tiktok.com') && /^\/t\//i.test(path)) {
    return { id: null, isShortener: true };
  }

  if (host.endsWith('tiktok.com')) {
    const playerMatch = path.match(/\/player\/v1\/(\d{6,})/);
    if (playerMatch?.[1]) return { id: playerMatch[1], isShortener: false };

    const videoMatch = path.match(/\/video\/(\d{6,})/);
    if (videoMatch?.[1]) return { id: videoMatch[1], isShortener: false };

    const embedMatch = path.match(/\/embed\/(?:v2\/)?(\d{6,})/);
    if (embedMatch?.[1]) return { id: embedMatch[1], isShortener: false };
  }

  return { id: null, isShortener: false };
}

function extractInstagramInfo(url: URL): { embedUrl: string; isVertical: boolean } | null {
  const host = url.hostname.replace(/^www\./i, '').toLowerCase();
  if (host !== 'instagram.com' && host !== 'instagr.am') return null;

  const reelMatch = url.pathname.match(/^\/(?:reel|reels)\/([a-zA-Z0-9_-]+)/);
  if (reelMatch?.[1]) {
    return {
      embedUrl: `https://www.instagram.com/reel/${reelMatch[1]}/embed/`,
      isVertical: true,
    };
  }
  const postMatch = url.pathname.match(/^\/p\/([a-zA-Z0-9_-]+)/);
  if (postMatch?.[1]) {
    return {
      embedUrl: `https://www.instagram.com/p/${postMatch[1]}/embed/`,
      isVertical: false,
    };
  }
  return null;
}

function isFacebookVideoUrl(url: URL): { isFb: boolean; isVertical: boolean; isShortener: boolean } {
  const host = url.hostname.replace(/^www\./i, '').replace(/^m\./i, '').toLowerCase();
  const path = url.pathname.toLowerCase();
  if (host === 'fb.watch') {
    return { isFb: true, isVertical: false, isShortener: true };
  }
  if (host === 'facebook.com' || host === 'web.facebook.com') {
    const isReel = path.includes('/reel/') || path.includes('/share/r/');
    const isShare = path.includes('/share/');
    return { isFb: true, isVertical: isReel, isShortener: isShare };
  }
  return { isFb: false, isVertical: false, isShortener: false };
}

export function getAspectRatioNumeric(aspect: Exclude<MediaAspectPreset, 'auto'>): number {
  if (aspect === '9:16') return 9 / 16;
  if (aspect === '4:5') return 4 / 5;
  if (aspect === '1:1') return 1;
  return 16 / 9;
}

export function getAspectCssClass(aspect: Exclude<MediaAspectPreset, 'auto'>): string {
  if (aspect === '9:16') return 'aspect-[9/16]';
  if (aspect === '4:5') return 'aspect-[4/5]';
  if (aspect === '1:1') return 'aspect-square';
  return 'aspect-video';
}

export function parseMediaSource(
  rawUrl: string,
  preferredAspect: MediaAspectPreset = 'auto',
  hintKind?: 'image' | 'video',
): ParsedMediaSource | null {
  const cleaned = rawUrl.trim();
  if (!cleaned) return null;

  if (cleaned.startsWith('data:image/') || cleaned.startsWith('/assets/') || cleaned.startsWith('/src/assets/')) {
    const resolved = preferredAspect === 'auto' ? '16:9' : preferredAspect;
    return {
      kind: 'image',
      platform: 'image',
      embedUrl: cleaned,
      originalUrl: cleaned,
      detectedAspect: resolved,
      resolvedAspect: resolved,
      isShortenerWarning: false,
      platformLabelAr: 'صورة',
      platformLabelEn: 'Image',
    };
  }

  if (cleaned.startsWith('data:video/') || DIRECT_VIDEO_EXT_REGEX.test(cleaned)) {
    const resolved = preferredAspect === 'auto' ? '16:9' : preferredAspect;
    return {
      kind: 'video',
      platform: 'direct_video',
      embedUrl: cleaned,
      originalUrl: cleaned,
      detectedAspect: resolved,
      resolvedAspect: resolved,
      isShortenerWarning: false,
      platformLabelAr: 'فيديو مباشر',
      platformLabelEn: 'Direct Video',
    };
  }

  if (hintKind === 'image' || IMAGE_EXT_REGEX.test(cleaned)) {
    const resolved = preferredAspect === 'auto' ? '16:9' : preferredAspect;
    return {
      kind: 'image',
      platform: 'image',
      embedUrl: cleaned,
      originalUrl: cleaned,
      detectedAspect: resolved,
      resolvedAspect: resolved,
      isShortenerWarning: false,
      platformLabelAr: 'صورة',
      platformLabelEn: 'Image',
    };
  }

  const parsed = safeUrl(cleaned);
  if (!parsed) {
    return null;
  }

  // 1. YouTube / YouTube Shorts
  const yt = extractYouTubeInfo(parsed);
  if (yt) {
    const detected: Exclude<MediaAspectPreset, 'auto'> = yt.isShorts ? '9:16' : '16:9';
    const resolved = preferredAspect === 'auto' ? detected : preferredAspect;
    const params = new URLSearchParams({
      autoplay: '1',
      mute: '1',
      loop: '1',
      playlist: yt.id,
      playsinline: '1',
      rel: '0',
      modestbranding: '1',
    });
    return {
      kind: 'video',
      platform: yt.isShorts ? 'youtube_shorts' : 'youtube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${yt.id}?${params.toString()}`,
      originalUrl: cleaned,
      detectedAspect: detected,
      resolvedAspect: resolved,
      isShortenerWarning: false,
      platformLabelAr: yt.isShorts ? 'يوتيوب شورتس' : 'يوتيوب',
      platformLabelEn: yt.isShorts ? 'YouTube Shorts' : 'YouTube',
    };
  }

  // 2. TikTok (isolated single-video player/v1 — zero prev/next feed arrows!)
  const tt = extractTikTokVideoId(parsed);
  if (tt.id || tt.isShortener) {
    const detected: Exclude<MediaAspectPreset, 'auto'> = '9:16';
    const resolved = preferredAspect === 'auto' ? detected : preferredAspect;
    const embedUrl = tt.id
      ? `https://www.tiktok.com/player/v1/${tt.id}?autoplay=1&loop=1&controls=1&rel=0&music_info=0&description=0`
      : cleaned;
    return {
      kind: 'video',
      platform: 'tiktok',
      embedUrl,
      originalUrl: cleaned,
      detectedAspect: detected,
      resolvedAspect: resolved,
      isShortenerWarning: tt.isShortener && !tt.id,
      platformLabelAr: 'تيك توك',
      platformLabelEn: 'TikTok',
    };
  }

  // 3. Facebook Videos & Reels
  const fb = isFacebookVideoUrl(parsed);
  if (fb.isFb) {
    const detected: Exclude<MediaAspectPreset, 'auto'> = fb.isVertical ? '9:16' : '16:9';
    const resolved = preferredAspect === 'auto' ? detected : preferredAspect;
    const pluginParams = new URLSearchParams({
      href: parsed.toString(),
      show_text: 'false',
      autoplay: '1',
      mute: '1',
      allowfullscreen: 'true',
    });
    return {
      kind: 'video',
      platform: 'facebook',
      embedUrl: `https://www.facebook.com/plugins/video.php?${pluginParams.toString()}`,
      originalUrl: cleaned,
      detectedAspect: detected,
      resolvedAspect: resolved,
      isShortenerWarning: fb.isShortener,
      platformLabelAr: fb.isVertical ? 'فيسبوك ريلز' : 'فيديو فيسبوك',
      platformLabelEn: fb.isVertical ? 'Facebook Reel' : 'Facebook Video',
    };
  }

  // 4. Instagram Reels / Posts
  const ig = extractInstagramInfo(parsed);
  if (ig) {
    const detected: Exclude<MediaAspectPreset, 'auto'> = ig.isVertical ? '9:16' : '4:5';
    const resolved = preferredAspect === 'auto' ? detected : preferredAspect;
    return {
      kind: 'video',
      platform: 'instagram',
      embedUrl: ig.embedUrl,
      originalUrl: cleaned,
      detectedAspect: detected,
      resolvedAspect: resolved,
      isShortenerWarning: false,
      platformLabelAr: 'إنستجرام',
      platformLabelEn: 'Instagram',
    };
  }

  // Fallback external iframe video or image
  const detected: Exclude<MediaAspectPreset, 'auto'> = '16:9';
  const resolved = preferredAspect === 'auto' ? detected : preferredAspect;
  if (hintKind === 'video') {
    return {
      kind: 'video',
      platform: 'external_iframe',
      embedUrl: parsed.toString(),
      originalUrl: cleaned,
      detectedAspect: detected,
      resolvedAspect: resolved,
      isShortenerWarning: false,
      platformLabelAr: 'فيديو مدمج',
      platformLabelEn: 'Embedded Video',
    };
  }

  return {
    kind: 'image',
    platform: 'image',
    embedUrl: parsed.toString(),
    originalUrl: cleaned,
    detectedAspect: resolved,
    resolvedAspect: resolved,
    isShortenerWarning: false,
    platformLabelAr: 'صورة',
    platformLabelEn: 'Image',
  };
}
