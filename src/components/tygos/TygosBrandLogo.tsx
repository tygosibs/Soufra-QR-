import React from 'react';

export type TygosLogoVariant = 'icon' | 'compact' | 'program' | 'full';

interface TygosBrandLogoProps {
  variant?: TygosLogoVariant;
  className?: string;
  showSubtitle?: boolean;
  subtitle?: string;
}

const APP_ICON_SRC = '/assets/aistudio/Tygos_icon_9e90f87f.png';
const PROGRAM_LOGO_SRC = '/assets/aistudio/Tygos_program_logo_5b286131.png';

export const TygosBrandLogo: React.FC<TygosBrandLogoProps> = ({
  variant = 'compact',
  className = '',
  showSubtitle = false,
  subtitle,
}) => {
  if (variant === 'icon') {
    return (
      <img
        src={APP_ICON_SRC}
        alt="TYGOS"
        referrerPolicy="no-referrer"
        className={`w-9 h-9 object-contain select-none shrink-0 ${className}`}
      />
    );
  }

  if (variant === 'program') {
    return (
      <div className={`inline-flex flex-col items-center ${className}`}>
        <img
          src={PROGRAM_LOGO_SRC}
          alt="TYGOS Hospitality Ecosystem"
          referrerPolicy="no-referrer"
          className="w-36 h-36 object-contain select-none"
        />
        {showSubtitle && subtitle && (
          <span className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            {subtitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <img
        src={APP_ICON_SRC}
        alt="TYGOS"
        referrerPolicy="no-referrer"
        className="w-9 h-9 sm:w-10 sm:h-10 object-contain select-none shrink-0"
      />
      <div className="flex flex-col leading-tight text-start">
        <span className="text-base sm:text-lg font-black tracking-tight text-[#0E2356] dark:text-[#FAF6EE] whitespace-nowrap">
          TYGOS
        </span>
        {showSubtitle && subtitle && (
          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate max-w-[180px]">
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
};
