import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, RefreshCw } from 'lucide-react';
import { usePWAUpdate } from '../hooks/usePWAUpdate';
import { AppInstallCenterModal } from './AppInstallCenterModal';

interface PWAInstallButtonProps {
  isEn?: boolean;
  variant?: 'compact' | 'menu-item';
}

export function PWAInstallButton({
  isEn = false,
  variant = 'menu-item',
}: PWAInstallButtonProps) {
  const updateState = usePWAUpdate();
  const [modalOpen, setModalOpen] = useState(false);

  const handleOpen = () => {
    setModalOpen(true);
  };

  if (variant === 'compact') {
    return (
      <>
        {/* Automatic Download/Update indicator appears whenever a newer version is ready */}
        {updateState.updateAvailable && (
          <button
            type="button"
            disabled={updateState.updating}
            onClick={() => void updateState.applyUpdate()}
            title={
              isEn
                ? 'A new update is available — please update now'
                : 'يوجد تحديث جديد — برجاء التحديث الآن'
            }
            aria-label={
              isEn ? 'A new update is available' : 'يوجد تحديث جديد'
            }
            className="px-2.5 py-2 rounded-xl bg-[#EA6A10] text-white hover:opacity-90 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-opacity shadow-sm"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${updateState.updating ? 'animate-spin' : ''}`} />
            <span className="hidden md:inline">
              {isEn ? 'Update Ready' : 'تحديث جديد'}
            </span>
          </button>
        )}

        {/* Always-accessible Download App Icon */}
        <button
          type="button"
          onClick={handleOpen}
          title={isEn ? 'Download TYGOS App' : 'تنزيل تطبيق تايجوس'}
          aria-label={isEn ? 'Download App' : 'تنزيل التطبيق'}
          className="p-2 rounded-xl border border-[#DDD0B8] dark:border-[#254185] bg-[#F5EEE1] dark:bg-[#0F2354] text-[#0B1E4B] dark:text-[#F5EDE0] hover:border-[#EA6A10] transition-colors shrink-0 relative"
        >
          <Download className="w-4 h-4 text-[#EA6A10]" />
          {updateState.updateAvailable && (
            <span
              className="absolute -top-0.5 -end-0.5 w-2.5 h-2.5 rounded-full bg-[#EA6A10] ring-2 ring-[#FCF8F0] dark:ring-[#081536]"
              aria-hidden="true"
            />
          )}
        </button>

        <AppInstallCenterModal
          open={modalOpen}
          isEn={isEn}
          onClose={() => setModalOpen(false)}
          updateState={updateState}
        />

        {/* Floating non-intrusive update banner when a new update is ready */}
        {updateState.updateAvailable &&
          typeof document !== 'undefined' &&
          createPortal(
            <div className="fixed bottom-4 end-4 z-[85] max-w-xs p-3 rounded-2xl border border-[#EA6A10] bg-[#0F2354] text-[#F5EDE0] shadow-2xl flex items-center gap-3 no-print">
              <div className="w-9 h-9 rounded-xl bg-[#EA6A10]/20 border border-[#EA6A10]/50 flex items-center justify-center shrink-0">
                <Download className="w-4 h-4 text-[#FDBA74]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold leading-snug">
                  {isEn ? 'New update available' : 'يوجد تحديث جديد'}
                </div>
                <div className="text-[11px] text-[#C9BDA8] leading-snug">
                  {isEn ? 'Please update now.' : 'برجاء التحديث الآن.'}
                </div>
              </div>
              <button
                type="button"
                disabled={updateState.updating}
                onClick={() => void updateState.applyUpdate()}
                className="px-3 py-1.5 rounded-xl bg-[#EA6A10] text-white text-[11px] font-extrabold hover:opacity-90 disabled:opacity-60 shrink-0"
              >
                {updateState.updating
                  ? isEn
                    ? '...'
                    : '...'
                  : isEn
                    ? 'Update'
                    : 'تحديث'}
              </button>
            </div>,
            document.body,
          )}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className={`w-full px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors ${
          updateState.updateAvailable
            ? 'border-[#EA6A10] bg-[#EA6A10]/10 text-[#0B1E4B] dark:text-[#FDBA74]'
            : 'border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#0F2354] text-[#0B1E4B] dark:text-[#F5EDE0] hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]'
        }`}
      >
        <Download className="w-4 h-4 text-[#EA6A10] shrink-0" />
        <span className="truncate">
          {updateState.updateAvailable
            ? isEn
              ? 'New update available — please update'
              : 'يوجد تحديث جديد — برجاء التحديث'
            : isEn
              ? 'Download App'
              : 'تنزيل التطبيق'}
        </span>
      </button>

      <AppInstallCenterModal
        open={modalOpen}
        isEn={isEn}
        onClose={() => setModalOpen(false)}
        updateState={updateState}
      />
    </>
  );
}
