import { useState } from 'react';
import { Check, Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  isEn?: boolean;
  variant?: 'compact' | 'menu-item';
  onInstalled?: () => void;
}

export function PWAInstallButton({
  isEn = false,
  variant = 'menu-item',
  onInstalled,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIosSafari, promptInstall } = usePWAInstall();
  const [hint, setHint] = useState('');

  if (isInstalled) {
    if (variant === 'compact') {
      return null;
    }
    return (
      <div className="w-full px-3 py-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
        <Check className="w-4 h-4 shrink-0" />
        <span>{isEn ? 'TYGOS App Installed' : 'التطبيق مثبّت على جهازك'}</span>
      </div>
    );
  }

  const handleClick = async () => {
    const res = await promptInstall();
    if (res === 'accepted') {
      onInstalled?.();
      setHint(isEn ? 'Installed successfully!' : 'تم تثبيت التطبيق بنجاح!');
      return;
    }
    if (res === 'unavailable') {
      setHint(
        isIosSafari
          ? isEn
            ? 'Tap Share ↑ then "Add to Home Screen"'
            : 'في سفاري اضغط مشاركة ↑ ثم "إضافة إلى الشاشة الرئيسية"'
          : isEn
            ? 'Open browser menu ⋮ → Install TYGOS app'
            : 'من قائمة المتصفح (⋮) اختر "تثبيت التطبيق" أو Add to Home Screen',
      );
      window.setTimeout(() => setHint(''), 5000);
    }
  };

  if (variant === 'compact') {
    if (!isInstallable) return null;
    return (
      <button
        type="button"
        onClick={() => void handleClick()}
        title={isEn ? 'Install TYGOS App' : 'تثبيت تطبيق تايجوس'}
        className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm"
      >
        <Smartphone className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">{isEn ? 'Install App' : 'تثبيت التطبيق'}</span>
      </button>
    );
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => void handleClick()}
        className="w-full px-3 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-[#0E1B3D] dark:text-slate-100 flex items-center gap-2 hover:bg-[#F3EBDD] dark:hover:bg-slate-800"
      >
        <Download className="w-4 h-4 text-[#2F8F5B] shrink-0" />
        <span>
          {isInstallable
            ? isEn
              ? 'Install TYGOS App Now'
              : 'تثبيت تطبيق تايجوس الآن'
            : isEn
              ? 'Install TYGOS App (PWA)'
              : 'تثبيت تطبيق تايجوس (TYGOS)'}
        </span>
      </button>
      {hint && (
        <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-[#9A3412] dark:text-[#FDBA74] text-[11px] font-semibold text-center leading-snug">
          {hint}
        </div>
      )}
    </div>
  );
}
