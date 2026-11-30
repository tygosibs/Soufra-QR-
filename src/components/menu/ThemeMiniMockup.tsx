import { CustomThemeRecord, ThemeId } from '../../types/soufra';

interface ThemeMiniMockupProps {
  themeId: ThemeId;
  isEn: boolean;
  customTheme?: CustomThemeRecord;
}

export function ThemeMiniMockup({ themeId, isEn, customTheme }: ThemeMiniMockupProps) {
  if (customTheme) {
    const cfg = customTheme.layoutConfig;
    const radiusClass =
      cfg.cardRadius === 'sharp'
        ? 'rounded-md'
        : cfg.cardRadius === 'pill'
          ? 'rounded-2xl'
          : 'rounded-xl';

    return (
      <div
        className={`${radiusClass} overflow-hidden border p-2.5 text-[11px] space-y-2 shadow-sm`}
        style={{
          backgroundColor: cfg.bgHex,
          color: cfg.textHex,
          borderColor: cfg.borderHex || `${cfg.accentHex}44`,
        }}
      >
        <div
          className="px-2.5 py-1.5 rounded-lg flex items-center justify-between font-bold text-white text-[10px]"
          style={{ backgroundColor: cfg.accentHex }}
        >
          <span className="truncate">{isEn ? customTheme.nameEn : customTheme.nameAr}</span>
          <span className="font-mono opacity-90 shrink-0">#{customTheme.number}</span>
        </div>

        <div className={cfg.categoryStyle === 'side_rail' ? 'grid grid-cols-12 gap-2' : 'space-y-2'}>
          {cfg.categoryStyle === 'side_rail' && (
            <div className="col-span-4 space-y-1">
              <div
                className="px-1.5 py-1 rounded text-[9px] font-bold text-white truncate"
                style={{ backgroundColor: cfg.accentHex }}
              >
                {isEn ? 'All' : 'الكل'}
              </div>
              <div
                className="px-1.5 py-1 rounded text-[9px] truncate border"
                style={{ backgroundColor: cfg.cardHex, borderColor: cfg.borderHex || `${cfg.accentHex}33` }}
              >
                {isEn ? 'Mains' : 'الرئيسية'}
              </div>
            </div>
          )}

          <div className={cfg.categoryStyle === 'side_rail' ? 'col-span-8 space-y-1.5' : 'grid grid-cols-2 gap-1.5'}>
            <div
              className="rounded-lg p-1.5 border flex items-center gap-2"
              style={{ backgroundColor: cfg.cardHex, borderColor: cfg.borderHex || `${cfg.accentHex}33` }}
            >
              <img
                src="/src/assets/images/dish_wagyu_steak_1795708400681.jpg"
                alt="Custom Hero"
                className="w-9 h-9 rounded object-cover shrink-0"
              />
              <div className="min-w-0">
                <div className="font-bold text-[10px] truncate">{isEn ? 'Signature' : 'طبق مميز'}</div>
                <div className="font-mono text-[9px] font-bold" style={{ color: cfg.accentHex }}>
                  365 EGP
                </div>
              </div>
            </div>

            <div
              className="rounded-lg p-1.5 border flex items-center gap-2"
              style={{ backgroundColor: cfg.cardHex, borderColor: cfg.borderHex || `${cfg.accentHex}33` }}
            >
              <img
                src="/src/assets/images/dish_specialty_latte_1795708401873.jpg"
                alt="Custom Side"
                className="w-9 h-9 rounded object-cover shrink-0"
              />
              <div className="min-w-0">
                <div className="font-bold text-[10px] truncate">{isEn ? 'Drinks' : 'مشروبات'}</div>
                <div className="font-mono text-[9px] font-bold" style={{ color: cfg.accentHex }}>
                  115 EGP
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'theme-11') {
    return (
      <div className="rounded-xl overflow-hidden border border-black/15 bg-[#EFEAE2] text-[#111B21] text-[11px] shadow-sm">
        <div className="bg-[#075E54] text-white px-3 py-2 flex items-center justify-between font-semibold">
          <span>{isEn ? 'WhatsApp Chat' : 'شات واتساب'}</span>
          <span className="text-[10px] text-emerald-200">online</span>
        </div>
        <div className="p-3 space-y-2">
          <div className="bg-white rounded-lg p-2 max-w-[85%] shadow-sm">
            {isEn ? 'Welcome! Tap a dish:' : 'أهلاً بك! اختر الطبق:'}
          </div>
          <div className="bg-[#D9FDD3] rounded-lg p-2 max-w-[75%] ms-auto shadow-sm">
            {isEn ? '1x Wagyu Ribeye added' : 'تمت إضافة 1x ريب آي واغيو'}
          </div>
          <div className="bg-white rounded-lg p-2 flex items-center gap-2 shadow-sm">
            <img
              src="/src/assets/images/dish_smash_burger_1795708400580.jpg"
              alt="Burger"
              className="w-10 h-10 rounded object-cover"
            />
            <div className="flex-1">
              <div className="font-bold">{isEn ? 'Smash Burger' : 'سماش برجر'}</div>
              <div className="text-[#075E54] font-mono">285 EGP</div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-[#25D366] text-[#075E54] font-bold">
              +
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'theme-2') {
    return (
      <div className="rounded-xl overflow-hidden border border-black/15 bg-white text-slate-900 text-[11px] shadow-sm">
        <div className="bg-[#A61C1C] text-white px-3 pt-3 pb-7 rounded-b-[45%] text-center font-bold">
          {isEn ? 'Plate Wheel' : 'العجلة الدوّارة'}
        </div>
        <div className="-mt-5 flex flex-col items-center pb-3 px-3 space-y-2">
          <img
            src="/src/assets/images/dish_neapolitan_pizza_1795708400841.jpg"
            alt="Plate"
            className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-md"
          />
          <div className="font-bold">{isEn ? 'Wood-Fired Margherita' : 'بيتزا مارغريتا'}</div>
          <div className="text-[#A61C1C] font-mono font-bold">245 EGP</div>
        </div>
      </div>
    );
  }

  if (themeId === 'theme-6') {
    return (
      <div className="relative h-52 rounded-xl overflow-hidden border border-white/15 bg-zinc-950 text-white text-[11px] shadow-sm">
        <img
          src="/src/assets/images/dish_neapolitan_pizza_1795708400841.jpg"
          alt="Reels"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/50" />
        <div className="relative z-10 p-3 flex gap-1">
          <div className="h-1 flex-1 rounded bg-white" />
          <div className="h-1 flex-1 rounded bg-white/30" />
          <div className="h-1 flex-1 rounded bg-white/30" />
        </div>
        <div className="absolute bottom-3 inset-x-3 z-10 flex items-center justify-between">
          <div>
            <div className="font-bold">{isEn ? 'Reels Story Dish' : 'الريلز السينمائي'}</div>
            <div className="text-rose-400 font-mono">245 EGP</div>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-rose-600 font-bold">
            {isEn ? 'Order' : 'اطلب'}
          </span>
        </div>
      </div>
    );
  }

  if (themeId === 'theme-7') {
    return (
      <div className="rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] text-[#432C22] p-3 text-[11px] space-y-2 shadow-sm">
        <div className="text-center font-bold border-b border-[#E6DDD0] pb-1.5">
          {isEn ? 'Warm Cafe' : 'الكافيه الهادئ'}
        </div>
        {[
          { ar: 'آيس لاتيه زعفران', en: 'Iced Saffron Latte', price: '115' },
          { ar: 'كرواسون زبدة', en: 'Butter Croissant', price: '85' },
        ].map((row, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between py-1 border-b border-[#E6DDD0] last:border-0"
          >
            <span className="font-semibold">{isEn ? row.en : row.ar}</span>
            <span className="font-mono font-bold">{row.price}</span>
          </div>
        ))}
      </div>
    );
  }

  if (themeId === 'theme-8') {
    return (
      <div className="rounded-xl border border-slate-200 bg-[#F4F6F8] text-slate-900 p-2.5 text-[11px] grid grid-cols-3 gap-2 shadow-sm">
        <div className="col-span-2 rounded-lg bg-white p-2 border border-slate-200">
          <img
            src="/src/assets/images/dish_wagyu_steak_1795708400681.jpg"
            alt="Bento Hero"
            className="w-full h-20 object-cover rounded"
          />
          <div className="mt-1 font-bold">{isEn ? 'Featured Bento' : 'طبق البنتو الرئيسي'}</div>
        </div>
        <div className="rounded-lg bg-white p-2 border border-slate-200 flex flex-col justify-between">
          <img
            src="/src/assets/images/dish_specialty_latte_1795708401873.jpg"
            alt="Side"
            className="w-full h-14 object-cover rounded"
          />
          <div className="font-bold text-teal-700 font-mono">115</div>
        </div>
      </div>
    );
  }

  if (themeId === 'theme-9') {
    return (
      <div className="rounded-xl overflow-hidden border border-slate-200 bg-white text-slate-900 text-[11px] grid grid-cols-12 shadow-sm">
        <div className="col-span-4 bg-slate-100 p-2 space-y-1.5 border-e border-slate-200">
          <div className="p-1.5 rounded bg-red-600 text-white font-bold text-center">
            {isEn ? 'Burgers' : 'برجر'}
          </div>
          <div className="p-1.5 rounded bg-white border border-slate-200 text-center">
            {isEn ? 'Drinks' : 'مشروبات'}
          </div>
        </div>
        <div className="col-span-8 p-2 space-y-2">
          <div className="p-1.5 rounded border border-slate-200 flex items-center justify-between">
            <span className="font-bold">{isEn ? 'Double Smash' : 'دبل سماش'}</span>
            <span className="px-2 py-0.5 rounded bg-red-600 text-white font-bold">- 1 +</span>
          </div>
          <div className="p-1.5 rounded bg-slate-900 text-white text-center font-bold">
            {isEn ? 'Express Checkout' : 'دفع سريع'}
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'theme-3') {
    return (
      <div className="rounded-xl border border-slate-200 bg-[#F5F5F5] text-slate-900 p-2.5 text-[11px] space-y-2 shadow-sm">
        <div className="flex gap-2 justify-center">
          <div className="w-8 h-8 rounded-full bg-slate-900" />
          <div className="w-8 h-8 rounded-full bg-white border border-slate-300" />
          <div className="w-8 h-8 rounded-full bg-white border border-slate-300" />
        </div>
        <div className="p-2 rounded-lg bg-white border border-slate-200 flex items-center justify-between">
          <span className="font-bold">{isEn ? 'Truffle Tagliatelle' : 'تالياتيلي ترافل'}</span>
          <span className="font-mono">365</span>
        </div>
        <div className="mx-auto w-3/4 rounded-full bg-slate-900 text-white py-1 px-3 text-center text-[10px] font-semibold">
          {isEn ? 'Floating Dock' : 'الشريط العائم'}
        </div>
      </div>
    );
  }

  if (themeId === 'theme-5') {
    return (
      <div className="rounded-xl border border-[#D4AF37]/45 bg-[#12151C] text-[#F5F2EB] p-3 text-[11px] space-y-2.5 shadow-sm">
        <div className="text-center border-b border-[#D4AF37]/25 pb-1.5">
          <div className="text-[9px] tracking-widest text-[#D4AF37] uppercase">
            {isEn ? 'Fine Dining' : 'فاين دايننج'}
          </div>
          <div className="font-bold">{isEn ? 'Royal Gold' : 'الفخامة الذهبية'}</div>
        </div>
        <div className="p-2 rounded-lg bg-[#181C25] border border-[#D4AF37]/30 flex items-center gap-2.5">
          <img
            src="/src/assets/images/dish_wagyu_steak_1795708400681.jpg"
            alt="Wagyu"
            className="w-12 h-12 rounded object-cover border border-[#D4AF37]/40"
          />
          <div className="flex-1 min-w-0">
            <div className="font-bold truncate">{isEn ? 'Charcoal Wagyu Ribeye' : 'ريب آي واغيو'}</div>
            <div className="text-[#D4AF37] font-mono text-[10px]">890 EGP · 640 kcal</div>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'theme-4') {
    return (
      <div className="rounded-xl border border-zinc-800 bg-[#0F0F0F] text-white p-2.5 text-[11px] space-y-2 shadow-sm">
        <div className="relative h-20 rounded-lg overflow-hidden border border-amber-500/35">
          <img
            src="/src/assets/images/dish_smash_burger_1795708400580.jpg"
            alt="Grill Spotlight"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
          <div className="absolute bottom-1.5 inset-x-2 flex items-center justify-between">
            <span className="font-bold">{isEn ? 'Dark Grill Pick' : 'الجريل الداكن'}</span>
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-zinc-950 font-bold text-[10px]">
              + 285
            </span>
          </div>
        </div>
        <div className="flex gap-1.5 text-[10px]">
          <span className="px-2 py-0.5 rounded-full bg-amber-500 text-zinc-950 font-bold">
            {isEn ? 'Burgers' : 'برجر'}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-zinc-900 text-zinc-300 border border-zinc-800">
            {isEn ? 'Fries' : 'بطاطس'}
          </span>
        </div>
      </div>
    );
  }

  // Theme 1: Classic Royal
  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 bg-white text-slate-900 text-[11px] shadow-sm">
      <div className="bg-[#14285A] text-white px-3 py-2 flex items-center justify-between font-bold">
        <span>{isEn ? 'Classic Royal' : 'الكلاسيكي الملكي'}</span>
        <span className="text-[10px] text-sky-200">{isEn ? 'Sections' : 'الأقسام'}</span>
      </div>
      <div className="p-2.5 space-y-2">
        <div className="text-[10px] font-bold text-[#14285A] border-b border-[#14285A]/30 pb-0.5">
          {isEn ? 'Main Plates' : 'الأطباق الرئيسية'}
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <img
              src="/src/assets/images/dish_truffle_pasta_1795708399771.jpg"
              alt="Pasta"
              className="w-9 h-9 rounded object-cover"
            />
            <span className="font-semibold">{isEn ? 'Truffle Tagliatelle' : 'تالياتيلي ترافل'}</span>
          </div>
          <span className="px-2 py-0.5 rounded bg-[#14285A] text-white font-bold text-[10px]">
            365
          </span>
        </div>
      </div>
    </div>
  );
}
