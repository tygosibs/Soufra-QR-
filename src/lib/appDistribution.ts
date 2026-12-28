export type AppPlatformId = 'android' | 'ios' | 'linux' | 'windows';

export const APP_DISTRIBUTION = {
  appId: 'com.tygos.ecosystem',
  nameAr: 'تايجوس',
  nameEn: 'TYGOS',
  version: '2026.12.1',
  canonicalWebUrl: 'https://saas.tygos.workers.dev',
  githubRepoUrl: 'https://github.com/tygosibs/Soufra-QR-',
  githubLatestReleaseUrl: 'https://github.com/tygosibs/Soufra-QR-/releases/latest',
  // Unified permanent download links — the URL never changes between releases.
  downloads: {
    android: 'https://github.com/tygosibs/Soufra-QR-/releases/latest/download/TYGOS-Android.apk',
    ios: 'https://saas.tygos.workers.dev/',
    linux: 'https://github.com/tygosibs/Soufra-QR-/releases/latest/download/TYGOS-Linux.AppImage',
    windows: 'https://github.com/tygosibs/Soufra-QR-/releases/latest/download/TYGOS-Windows-Setup.exe',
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
  fileName?: string;
  downloadUrl: string;
}

// Ordered exactly as requested: Android → iOS (iPhone & iPad) → Linux → Windows Desktop
export const PLATFORM_DOWNLOAD_SPECS: PlatformDownloadSpec[] = [
  {
    id: 'android',
    labelAr: 'أندرويد',
    labelEn: 'Android',
    subtitleAr: 'هواتف وتابلت أندرويد للكاشير والكابتن والمطبخ',
    subtitleEn: 'Android phones & tablets for cashier, captain & kitchen',
    actionAr: 'تنزيل أندرويد',
    actionEn: 'Download Android',
    fileName: 'TYGOS-Android.apk',
    downloadUrl: APP_DISTRIBUTION.downloads.android,
  },
  {
    id: 'ios',
    labelAr: 'آيفون وآيباد',
    labelEn: 'iPhone & iPad',
    subtitleAr: 'أجهزة أبل (iOS و iPadOS) مع تحديث تلقائي مباشر',
    subtitleEn: 'Apple iPhone & iPad devices with automatic live updates',
    actionAr: 'تنزيل آيفون وآيباد',
    actionEn: 'Install on iPhone & iPad',
    downloadUrl: APP_DISTRIBUTION.downloads.ios,
  },
  {
    id: 'linux',
    labelAr: 'لينكس',
    labelEn: 'Linux',
    subtitleAr: 'أجهزة نقاط البيع ومحطات العمل بنظام لينكس',
    subtitleEn: 'Linux POS terminals & branch workstations',
    actionAr: 'تنزيل لينكس',
    actionEn: 'Download Linux',
    fileName: 'TYGOS-Linux.AppImage',
    downloadUrl: APP_DISTRIBUTION.downloads.linux,
  },
  {
    id: 'windows',
    labelAr: 'الكمبيوتر (ويندوز)',
    labelEn: 'Desktop (Windows)',
    subtitleAr: 'أجهزة الكاشير المكتبية والحواسيب المحمولة',
    subtitleEn: 'Desktop cashier stations & office PCs',
    actionAr: 'تنزيل للكمبيوتر',
    actionEn: 'Download for Windows',
    fileName: 'TYGOS-Windows-Setup.exe',
    downloadUrl: APP_DISTRIBUTION.downloads.windows,
  },
];
