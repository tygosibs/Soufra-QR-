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
    <footer className="no-print border-t border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0]/95 dark:bg-[#081536]/95 text-[#0B1E4B] dark:text-[#C9BDA8] transition-colors overflow-x-clip">
      <div
        className={`max-w-[1440px] mx-auto px-3 sm:px-6 ${
          compact ? 'py-2' : 'py-2.5'
        } flex items-center justify-between gap-3 text-[11px] font-medium whitespace-nowrap overflow-x-auto no-scrollbar`}
      >
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onGoTygosHub}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#F5EEE1] dark:bg-[#0F2354] border border-[#DDD0B8] dark:border-[#254185] hover:border-[#F97316] text-[#0B1E4B] dark:text-[#F5EDE0] font-extrabold shrink-0"
            title={isEn ? 'Open TYGOS Ecosystem' : 'الانتقال لمنصة TYGOS'}
          >
            <TygosBrandLogo variant="icon" className="!w-4 !h-4" />
            <span>{isEn ? 'TYGOS' : 'تايجوس'}</span>
            <ArrowIcon className="w-3 h-3 text-[#F97316]" />
          </button>

          <span className="hidden md:inline opacity-50">·</span>
          <span className="hidden md:inline font-bold text-[#0B1E4B] dark:text-[#F5EDE0]">
            {isEn ? activeUnitNameEn : activeUnitNameAr}
          </span>
          <span className="opacity-50">·</span>
          <span className="text-[#465475] dark:text-[#C9BDA8]">
            {isEn
              ? `© ${year} TYGOS OS · Integrated Hospitality Ecosystem · All Rights Reserved`
              : `© ${year} تايجوس · جميع الحقوق محفوظة · منظومة الضيافة المتكاملة`}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={telHref}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#DDD0B8] dark:border-[#254185] bg-[#F5EEE1] dark:bg-[#0F2354] hover:border-[#F97316] text-[#0B1E4B] dark:text-[#F5EDE0] font-bold"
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

