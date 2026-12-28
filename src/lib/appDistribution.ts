export type AppPlatformId = 'android' | 'ios' | 'linux' | 'windows';

export const APP_DISTRIBUTION = {
  appId: 'com.tygos.ecosystem',
  nameAr: 'تايجوس',
  nameEn: 'TYGOS',
  version: '2026.12.1',
  canonicalWebUrl: 'https://saas.tygos.workers.dev',
  // Set real public CDN/R2 download URLs here ONLY after the native installers
  // (.apk / .AppImage / .exe) are actually compiled, signed, and uploaded.
  // Never expose private source repository URLs to end users.
  downloads: {
    android: '',
    ios: 'https://saas.tygos.workers.dev/',
    linux: '',
    windows: '',
  },
} as const;

export interface PlatformDownloadSpec {
  id: AppPlatformId;
  labelAr: string;
  labelEn: string;
  subtitleAr: string;
  subtitleEn: string;
  actionAr: string;
  actionEn: string;
  downloadUrl: string;
}

// Ordered exactly as requested: Android → iOS (iPhone & iPad) → Linux → Windows Desktop
export const PLATFORM_DOWNLOAD_SPECS: PlatformDownloadSpec[] = [
  {
    id: 'android',
    labelAr: 'أندرويد',
    labelEn: 'Android',
    subtitleAr: 'هواتف وتابلت أندرويد',
    subtitleEn: 'Android phones & tablets',
    actionAr: 'تنزيل أندرويد',
    actionEn: 'Download Android',
    downloadUrl: APP_DISTRIBUTION.downloads.android,
  },
  {
    id: 'ios',
    labelAr: 'آيفون وآيباد',
    labelEn: 'iPhone & iPad',
    subtitleAr: 'أجهزة أبل (iOS و iPadOS)',
    subtitleEn: 'Apple iPhone & iPad devices',
    actionAr: 'تثبيت آيفون وآيباد',
    actionEn: 'Install iPhone & iPad',
    downloadUrl: APP_DISTRIBUTION.downloads.ios,
  },
  {
    id: 'linux',
    labelAr: 'لينكس',
    labelEn: 'Linux',
    subtitleAr: 'أجهزة نقاط البيع بنظام لينكس',
    subtitleEn: 'Linux POS terminals & PCs',
    actionAr: 'تنزيل لينكس',
    actionEn: 'Download Linux',
    downloadUrl: APP_DISTRIBUTION.downloads.linux,
  },
  {
    id: 'windows',
    labelAr: 'الكمبيوتر (ويندوز)',
    labelEn: 'Desktop (Windows)',
    subtitleAr: 'أجهزة الكاشير والكمبيوتر المكتبي',
    subtitleEn: 'Desktop cashier & office PCs',
    actionAr: 'تنزيل للكمبيوتر',
    actionEn: 'Download for Windows',
    downloadUrl: APP_DISTRIBUTION.downloads.windows,
  },
];
