import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Clock,
  Download,
  ExternalLink,
  Monitor,
  RefreshCw,
  Share2,
  Smartphone,
  Tablet,
  Terminal,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { PWAUpdateState } from '../hooks/usePWAUpdate';
import { APP_DISTRIBUTION, PLATFORM_DOWNLOAD_SPECS, type AppPlatformId } from '../lib/appDistribution';

interface AppInstallCenterModalProps {
  open: boolean;
  isEn: boolean;
  onClose: () => void;
  updateState: PWAUpdateState;
}

function getPlatformIcon(id: AppPlatformId) {
  switch (id) {
    case 'android':
      return Smartphone;
    case 'ios':
      return Tablet;
    case 'linux':
      return Terminal;
    case 'windows':
      return Monitor;
  }
}

export function AppInstallCenterModal({
  open,
  isEn,
  onClose,
  updateState,
}: AppInstallCenterModalProps) {
  const { isInstallable, isIosSafari, promptInstall } = usePWAInstall();
  const [showIosSteps, setShowIosSteps] = useState(isIosSafari);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#081536]/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Download App' : 'تنزيل التطبيق'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-[#FCF8F0] dark:bg-[#0F2354] text-[#0B1E4B] dark:text-[#F5EDE0] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DDD0B8] dark:border-[#254185] flex items-center justify-between gap-3 bg-[#F5EEE1] dark:bg-[#081536]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0F2354] dark:bg-[#152E6B] border border-[#2B4A96] flex items-center justify-center shrink-0">
              <Download className="w-5 h-5 text-[#F97316]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold truncate">
                {isEn ? 'Download App' : 'تنزيل التطبيق'}
              </h2>
              <p className="text-[11px] text-slate-600 dark:text-[#C9BDA8] truncate">
                {isEn
                  ? 'Automatic updates keep every device on the latest release.'
                  : 'التحديثات تصل تلقائياً لكل الأجهزة بدون حذف أو إعادة تثبيت.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'إغلاق'}
            className="p-2 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] hover:bg-white dark:hover:bg-[#152E6B] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Appears automatically ONLY when a new update is ready */}
          {updateState.updateAvailable && (
            <div className="p-3.5 rounded-2xl border border-[#EA6A10] bg-[#EA6A10]/10 dark:bg-[#F97316]/15 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-extrabold text-[#0B1E4B] dark:text-[#FDBA74]">
                  {isEn
                    ? 'A new update is available — please update now'
                    : 'يوجد تحديث جديد — برجاء التحديث الآن'}
                </div>
                <p className="text-[11px] text-slate-700 dark:text-[#EDE3D2]">
                  {isEn
                    ? 'Tap Update to refresh immediately without losing your session.'
                    : 'اضغط تحديث لتشغيل أحدث نسخة فوراً بدون حذف التطبيق.'}
                </p>
              </div>
              <button
                type="button"
                disabled={updateState.updating}
                onClick={() => void updateState.applyUpdate()}
                className="px-3.5 py-2 rounded-xl bg-[#EA6A10] text-white text-xs font-extrabold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60 shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${updateState.updating ? 'animate-spin' : ''}`} />
                <Download className="w-3.5 h-3.5" />
                <span>
                  {updateState.updating
                    ? isEn
                      ? 'Updating...'
                      : 'جارٍ التحديث...'
                    : isEn
                      ? 'Update Now'
                      : 'تحديث الآن'}
                </span>
              </button>
            </div>
          )}

          {/* 4 Unified Platforms: Android -> iPhone & iPad -> Linux -> Windows Desktop */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {PLATFORM_DOWNLOAD_SPECS.map((spec) => {
              const Icon = getPlatformIcon(spec.id);
              const isIos = spec.id === 'ios';
              const hasRealFile = Boolean(spec.downloadUrl && !isIos);

              return (
                <div
                  key={spec.id}
                  className="p-4 rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-white dark:bg-[#081536]/55 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#F5EEE1] dark:bg-[#152E6B] border border-[#DDD0B8] dark:border-[#2B4A96] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5 text-[#0F2354] dark:text-[#FDBA74]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold">
                        {isEn ? spec.labelEn : spec.labelAr}
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-[#B9AC96] leading-snug mt-0.5">
                        {isEn ? spec.subtitleEn : spec.subtitleAr}
                      </p>
                    </div>
                  </div>

                  {isIos ? (
                    <button
                      type="button"
                      onClick={() => setShowIosSteps((v) => !v)}
                      className="w-full py-2.5 px-3 rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{isEn ? spec.actionEn : spec.actionAr}</span>
                    </button>
                  ) : hasRealFile ? (
                    <a
                      href={spec.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 px-3 rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#152E6B] dark:border dark:border-[#2B4A96] dark:text-[#F5EDE0] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 hover:border-[#EA6A10] hover:opacity-95 transition-all"
                    >
                      <Download className="w-3.5 h-3.5 text-[#F97316]" />
                      <span>{isEn ? spec.actionEn : spec.actionAr}</span>
                      <ExternalLink className="w-3 h-3 opacity-60" />
                    </a>
                  ) : isInstallable ? (
                    <button
                      type="button"
                      onClick={() => void promptInstall()}
                      className="w-full py-2.5 px-3 rounded-xl bg-[#0F2354] text-[#F5EDE0] dark:bg-[#152E6B] dark:border dark:border-[#2B4A96] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 hover:border-[#EA6A10] transition-all"
                    >
                      <Download className="w-3.5 h-3.5 text-[#F97316]" />
                      <span>{isEn ? 'Install Now' : 'تثبيت الآن'}</span>
                    </button>
                  ) : (
                    <div className="w-full py-2.5 px-3 rounded-xl border border-[#DDD0B8] dark:border-[#254185] bg-[#F5EEE1]/70 dark:bg-[#0F2354] text-[11px] font-bold text-slate-600 dark:text-[#C9BDA8] inline-flex items-center justify-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#EA6A10] shrink-0" />
                      <span>{isEn ? 'Installer coming soon' : 'الملف المستقل قريباً'}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {showIosSteps && (
            <div className="p-3.5 rounded-2xl border border-[#0F2354]/20 dark:border-[#2B4A96] bg-[#F5EEE1] dark:bg-[#152E6B]/60 text-xs space-y-1.5">
              <div className="font-extrabold text-[#0B1E4B] dark:text-[#FDBA74]">
                {isEn
                  ? 'iPhone & iPad (iOS / iPadOS) Install'
                  : 'تثبيت التطبيق على آيفون وآيباد'}
              </div>
              <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-700 dark:text-[#EDE3D2] leading-relaxed">
                <li>
                  {isEn
                    ? 'Open this site in Safari.'
                    : 'افتح الموقع من متصفح سفاري.'}
                </li>
                <li>
                  {isEn
                    ? 'Tap the Share icon.'
                    : 'اضغط على أيقونة المشاركة.'}
                </li>
                <li>
                  {isEn
                    ? 'Choose Add to Home Screen, then confirm.'
                    : 'اختر إضافة إلى الشاشة الرئيسية ثم اضغط تأكيد.'}
                </li>
              </ol>
            </div>
          )}

          <div className="pt-2 border-t border-[#DDD0B8] dark:border-[#254185] flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-[#B9AC96]">
            <span>
              {isEn
                ? 'One app identity with automatic updates.'
                : 'تطبيق موحد مع تحديث تلقائي مستمر.'}
            </span>
            <span className="font-mono font-bold" dir="ltr">
              v{APP_DISTRIBUTION.version}
            </span>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
