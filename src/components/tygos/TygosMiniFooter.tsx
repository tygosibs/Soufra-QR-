import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { AppLang } from '../../types/soufra';
import { TygosBrandLogo } from './TygosBrandLogo';

interface TygosMiniFooterProps {
  lang: AppLang;
  activeUnitNameAr: string;
  activeUnitNameEn: string;
  onGoTygosHub: () => void;
  compact?: boolean;
}

export const TygosMiniFooter: React.FC<TygosMiniFooterProps> = ({
  lang,
  activeUnitNameAr,
  activeUnitNameEn,
  onGoTygosHub,
  compact = false,
}) => {
  const isEn = lang === 'en';
  const ArrowIcon = isEn ? ArrowRight : ArrowLeft;

  return (
    <footer className="no-print border-t border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/95 dark:bg-[#090D16]/95 text-[#0E1B3D] dark:text-slate-300 transition-colors">
      <div
        className={`max-w-[1440px] mx-auto px-4 sm:px-6 ${
          compact ? 'py-3' : 'py-4'
        } flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-[#E6D9C3] dark:border-slate-800 font-bold text-[#0E2356] dark:text-white">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F97316]" />
            <span>{isEn ? activeUnitNameEn : activeUnitNameAr}</span>
          </span>
          <span className="leading-relaxed">
            {isEn
              ? 'Part of TYGOS Hospitality OS · Built by Eng. Hossam Bassiouny & Tygos'
              : 'إحدى وحدات منظومة TYGOS للضيافة · تصميم وتطوير م. حسام بسيوني و TYGOS'}
          </span>
        </div>

        <div className="flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onGoTygosHub}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#F97316] transition-colors whitespace-nowrap shadow-xs"
          >
            <TygosBrandLogo variant="icon" className="!w-5 !h-5" />
            <span className="text-xs font-extrabold tracking-tight text-[#0E2356] dark:text-[#FAF6EE]">
              {isEn ? 'Back to TYGOS Hub' : 'العودة لمنصة TYGOS'}
            </span>
            <ArrowIcon className="w-3.5 h-3.5 text-[#F97316]" />
          </button>
        </div>
      </div>
    </footer>
  );
};
