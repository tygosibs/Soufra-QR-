import { compressImageFileToDataUrl } from './imageCompression';
import { isSupabaseConfigured, supabase } from './supabaseClient';

export const SUPABASE_MEDIA_BUCKET = 'tygos-media';

export interface MediaUploadOptions {
  folder:
    | 'logos'
    | 'menu-items'
    | 'categories'
    | 'offers'
    | 'platform'
    | 'backdrops'
    | 'booklets'
    | 'themes'
    | 'chat';
  restaurantId?: string;
  maxDimension?: number;
  quality?: number;
  targetMaxKb?: number;
}

export interface MediaUploadResult {
  url: string;
  usedCloudStorage: boolean;
  storagePath?: string;
  approxKb: number;
  width: number;
  height: number;
}

function sanitizeSegment(raw: string | undefined, fallback: string): string {
  const clean = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return clean.slice(0, 64) || fallback;
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: 'webp' | 'jpg'; mime: string } {
  const [header, base64] = dataUrl.split(',');
  const mime = header?.match(/data:([^;]+)/)?.[1] || 'image/webp';
  const ext: 'webp' | 'jpg' = mime.includes('webp') ? 'webp' : 'jpg';
  const binary = atob(base64 || '');
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { blob: new Blob([bytes], { type: mime }), ext, mime };
}

/**
 * Compresses an image file client-side (WebP/JPEG <= 100 KB while preserving crisp resolution)
 * and uploads it straight into the Supabase Storage bucket `tygos-media` so PostgreSQL rows only
 * store lightweight CDN URLs instead of heavy Base64 payloads.
 */
export async function uploadImageToSupabaseStorage(
  file: File,
  options: MediaUploadOptions,
): Promise<MediaUploadResult> {
  const isCompactFolder = options.folder === 'logos' || options.folder === 'categories';
  const compressed = await compressImageFileToDataUrl(file, {
    maxDimension: options.maxDimension ?? (isCompactFolder ? 480 : 720),
    quality: options.quality ?? 0.78,
    targetMaxKb: options.targetMaxKb ?? (isCompactFolder ? 22 : 36),
  });

  if (!isSupabaseConfigured || !supabase) {
    return {
      url: compressed.dataUrl,
      usedCloudStorage: false,
      approxKb: compressed.approxKb,
      width: compressed.width,
      height: compressed.height,
    };
  }

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const hasSession = Boolean(sessionData?.session?.access_token);
    if (!hasSession) {
      return {
        url: compressed.dataUrl,
        usedCloudStorage: false,
        approxKb: compressed.approxKb,
        width: compressed.width,
        height: compressed.height,
      };
    }

    const { blob, ext, mime } = dataUrlToBlob(compressed.dataUrl);
    const tenantFolder = sanitizeSegment(options.restaurantId, 'global');
    const safeFolder = sanitizeSegment(options.folder, 'general');
    const randomSuffix =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    const objectPath = `${tenantFolder}/${safeFolder}/${Date.now()}-${randomSuffix}.${ext}`;

    const { error } = await supabase.storage
      .from(SUPABASE_MEDIA_BUCKET)
      .upload(objectPath, blob, {
        contentType: mime,
        cacheControl: '31536000',
        upsert: true,
      });

    if (error) {
      return {
        url: compressed.dataUrl,
        usedCloudStorage: false,
        approxKb: compressed.approxKb,
        width: compressed.width,
        height: compressed.height,
      };
    }

    const { data: urlData } = supabase.storage
      .from(SUPABASE_MEDIA_BUCKET)
      .getPublicUrl(objectPath);

    if (urlData?.publicUrl) {
      return {
        url: urlData.publicUrl,
        usedCloudStorage: true,
        storagePath: objectPath,
        approxKb: compressed.approxKb,
        width: compressed.width,
        height: compressed.height,
      };
    }
  } catch {
    // Fall back safely to compressed local WebP data URL if bucket is not yet created
  }

  return {
    url: compressed.dataUrl,
    usedCloudStorage: false,
    approxKb: compressed.approxKb,
    width: compressed.width,
    height: compressed.height,
  };
}

/**
 * Uploads an already-compressed canvas Data URL (such as rendered PDF booklet pages)
 * straight into the `tygos-media` Supabase Storage bucket.
 */
export async function uploadDataUrlToSupabaseStorage(
  dataUrl: string,
  options: Pick<MediaUploadOptions, 'folder' | 'restaurantId'>,
): Promise<{ url: string; usedCloudStorage: boolean }> {
  if (!isSupabaseConfigured || !supabase || !dataUrl.startsWith('data:image/')) {
    return { url: dataUrl, usedCloudStorage: false };
  }
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData?.session?.access_token) {
      return { url: dataUrl, usedCloudStorage: false };
    }
    const { blob, ext, mime } = dataUrlToBlob(dataUrl);
    const tenantFolder = sanitizeSegment(options.restaurantId, 'global');
    const safeFolder = sanitizeSegment(options.folder, 'booklets');
    const randomSuffix =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    const objectPath = `${tenantFolder}/${safeFolder}/${Date.now()}-${randomSuffix}.${ext}`;

    const { error } = await supabase.storage
      .from(SUPABASE_MEDIA_BUCKET)
      .upload(objectPath, blob, {
        contentType: mime,
        cacheControl: '31536000',
        upsert: true,
      });

    if (!error) {
      const { data: urlData } = supabase.storage
        .from(SUPABASE_MEDIA_BUCKET)
        .getPublicUrl(objectPath);
      if (urlData?.publicUrl) {
        return { url: urlData.publicUrl, usedCloudStorage: true };
      }
    }
  } catch {
    // Fallback cleanly to compressed local Data URL
  }
  return { url: dataUrl, usedCloudStorage: false };
}
