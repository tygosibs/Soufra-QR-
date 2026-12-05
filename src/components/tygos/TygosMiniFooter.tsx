import React from 'react';
import { ArrowLeft, ArrowRight, Phone } from 'lucide-react';
import { AppLang } from '../../types/soufra';
import { TygosBrandLogo } from './TygosBrandLogo';

interface TygosMiniFooterProps {
  lang: AppLang;
  activeUnitNameAr: string;
  activeUnitNameEn: string;
  supportPhone?: string;
  onGoTygosHub: () => void;
  compact?: boolean;
}

export const TygosMiniFooter: React.FC<TygosMiniFooterProps> = ({
  lang,
  activeUnitNameAr,
  activeUnitNameEn,
  supportPhone,
  onGoTygosHub,
  compact = false,
}) => {
  const isEn = lang === 'en';
  const ArrowIcon = isEn ? ArrowRight : ArrowLeft;
  const year = new Date().getFullYear();
  const displayPhone = (supportPhone || '').trim() || '01000000000';
  const telHref = `tel:${displayPhone.replace(/\s+/g, '')}`;

  return (
    <footer className="no-print border-t border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF]/95 dark:bg-[#090D16]/95 text-[#0E1B3D] dark:text-slate-300 transition-colors overflow-x-clip">
      <div
        className={`max-w-[1440px] mx-auto px-3 sm:px-6 ${
          compact ? 'py-2' : 'py-2.5'
        } flex items-center justify-between gap-3 text-[11px] font-medium whitespace-nowrap overflow-x-auto no-scrollbar`}
      >
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onGoTygosHub}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-[#E6D9C3] dark:border-slate-700 hover:border-[#F97316] text-[#0E2356] dark:text-[#FAF6EE] font-extrabold shrink-0"
            title={isEn ? 'Open TYGOS Ecosystem' : 'الانتقال لمنصة TYGOS'}
          >
            <TygosBrandLogo variant="icon" className="!w-4 !h-4" />
            <span>{isEn ? 'TYGOS' : 'تايجوس'}</span>
            <ArrowIcon className="w-3 h-3 text-[#F97316]" />
          </button>

          <span className="hidden md:inline text-slate-400">·</span>
          <span className="hidden md:inline font-bold text-[#0E2356] dark:text-white">
            {isEn ? activeUnitNameEn : activeUnitNameAr}
          </span>
          <span className="text-slate-400">·</span>
          <span className="text-slate-600 dark:text-slate-400">
            {isEn
              ? `© ${year} TYGOS OS · Integrated Hospitality Ecosystem · All Rights Reserved`
              : `© ${year} تايجوس · جميع الحقوق محفوظة · منظومة الضيافة المتكاملة`}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={telHref}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#F97316] text-[#0E2356] dark:text-slate-100 font-bold"
          >
            <Phone className="w-3 h-3 text-[#F97316] shrink-0" />
            <span>{isEn ? 'Support' : 'الدعم الفني'}:</span>
            <span className="font-mono font-extrabold tabular-nums" dir="ltr">
              {displayPhone}
            </span>
          </a>
        </div>
      </div>
    </footer>
  );
};

