import { getMenuPreviewImage } from '../../data/menuPreviewAssets';
import { MENU_THEMES_BY_ID } from '../../data/themes';
import { CustomThemeRecord, ThemeId, ThemeMeta } from '../../types/soufra';

interface ThemeMiniMockupProps {
  themeId: ThemeId;
  isEn: boolean;
  customTheme?: CustomThemeRecord;
  layoutType?: string;
  themeMeta?: ThemeMeta;
  compact?: boolean;
}

export function ThemeMiniMockup({
  themeId,
  isEn,
  customTheme,
  layoutType,
  themeMeta,
  compact = false,
}: ThemeMiniMockupProps) {
  const isAr = !isEn;
  const meta = themeMeta || MENU_THEMES_BY_ID.get(themeId);
  const resolvedLayout = layoutType || meta?.layoutType;

  const hero = getMenuPreviewImage(meta?.previewImageKey || 'hero');
  const imgGrill = getMenuPreviewImage('grill');
  const imgPizza = getMenuPreviewImage('pizza');
  const imgCoffee = getMenuPreviewImage('coffee');
  const imgDessert = getMenuPreviewImage('dessert');
  const imgPasta = getMenuPreviewImage('pasta');

  const accent = meta?.recommendedColor || '#EA580C';
  const baseBg = meta?.bgPreview || '#0F172A';
  const baseText = meta?.textPreview || '#F8FAFC';

  const brandName = isEn ? 'Al-Aseel Grill' : 'سفرة الأصيل';
  const d1 = isEn ? 'Charcoal Grill' : 'مشويات فحم';
  const d2 = isEn ? 'Truffle Pizza' : 'بيتزا ترافل';
  const d3 = isEn ? 'Truffle Pasta' : 'باستا ترافل';
  const cur = isEn ? 'EGP' : 'ج.م';

  const hClass = compact ? 'h-24' : 'h-40';

  if (customTheme) {
    const cfg = customTheme.layoutConfig;
    return (
      <div
        className={`relative ${hClass} w-full overflow-hidden rounded-xl border text-[11px] shadow-sm`}
        style={{
          backgroundColor: cfg.bgHex,
          color: cfg.textHex,
          borderColor: cfg.borderHex || `${cfg.accentHex}44`,
        }}
      >
        <img
          src={hero}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover opacity-80"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/35" />
        <div
          className="absolute inset-x-2 top-2 flex items-center justify-between rounded-lg px-2 py-0.5 text-[9px] font-bold text-white shadow"
          style={{ backgroundColor: cfg.accentHex }}
        >
          <span className="truncate">{isEn ? customTheme.nameEn : customTheme.nameAr}</span>
          <span className="font-mono shrink-0">#{customTheme.number}</span>
        </div>
        <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between text-white">
          <div className="flex items-center gap-1.5 min-w-0">
            {!compact && (
              <img src={imgGrill} alt="" className="h-8 w-8 rounded-md object-cover border border-white/30 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-[10px] font-bold truncate">{d1}</p>
              <p className="text-[9px] opacity-85 tabular-nums">365 {cur}</p>
            </div>
          </div>
          <span
            className="rounded-md px-1.5 py-0.5 text-[9px] font-extrabold text-white shrink-0"
            style={{ backgroundColor: cfg.accentHex }}
          >
            + {isEn ? 'Order' : 'أضف'}
          </span>
        </div>
      </div>
    );
  }

  // Architectural photographic blueprints for repo layoutTypes (theme-16..45)
  if (resolvedLayout) {
    switch (resolvedLayout) {
      case 'brochure-3d':
        return (
          <div className={`relative grid ${hClass} w-full grid-cols-3 gap-0 overflow-hidden rounded-xl border border-black/15 bg-black shadow-sm`}>
            {[
              { img: hero, title: brandName, sub: '3D Cover' },
              { img: imgGrill, title: d1, sub: `295 ${cur}` },
              { img: imgDessert, title: d3, sub: `115 ${cur}` },
            ].map((wing, idx) => (
              <div key={idx} className="relative h-full overflow-hidden">
                <img src={wing.img} alt="" loading="lazy" className="h-full w-full object-cover" />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      idx === 0
                        ? 'linear-gradient(90deg, transparent 70%, rgba(0,0,0,0.45) 100%)'
                        : idx === 1
                          ? 'linear-gradient(90deg, rgba(0,0,0,0.35) 0%, transparent 18%, transparent 82%, rgba(0,0,0,0.35) 100%)'
                          : 'linear-gradient(90deg, rgba(0,0,0,0.45) 0%, transparent 30%)',
                  }}
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/85 to-transparent" />
                <div className="absolute inset-x-1.5 bottom-1.5 text-white">
                  <p className="truncate text-[9px] font-black">{wing.title}</p>
                  <p className="text-[8px] font-bold truncate" style={{ color: accent }}>
                    {wing.sub}
                  </p>
                </div>
              </div>
            ))}
          </div>
        );

      case 'ar-spatial-3d':
        return (
          <div className={`relative ${hClass} w-full overflow-hidden rounded-xl border border-black/15 shadow-sm`}>
            <img src={imgPizza} alt="" loading="lazy" className="h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/35" />
            <span className="pointer-events-none absolute top-2 start-2 h-3 w-3 border-t-2 border-s-2" style={{ borderColor: accent }} />
            <span className="pointer-events-none absolute top-2 end-2 h-3 w-3 border-t-2 border-e-2" style={{ borderColor: accent }} />
            <span className="pointer-events-none absolute bottom-6 start-2 h-3 w-3 border-b-2 border-s-2" style={{ borderColor: accent }} />
            <span className="pointer-events-none absolute bottom-6 end-2 h-3 w-3 border-b-2 border-e-2" style={{ borderColor: accent }} />
            <div className="absolute top-2 start-1/2 -translate-x-1/2 rounded-full bg-black/75 px-2 py-0.5 text-[8px] font-black text-white rtl:translate-x-1/2 whitespace-nowrap">
              WebGL 360°
            </div>
            <div className="absolute inset-x-2.5 bottom-1.5 flex items-center justify-between text-white">
              <span className="text-[10px] font-black truncate">{d2}</span>
              <span className="rounded px-1.5 py-0.5 text-[8px] font-black text-white shrink-0" style={{ backgroundColor: accent }}>
                {isAr ? 'دوران 3D' : 'Orbit 3D'}
              </span>
            </div>
          </div>
        );

      case 'interactive-stories':
        return (
          <div className={`relative grid ${hClass} w-full grid-cols-3 gap-0.5 overflow-hidden rounded-xl border border-black/15 bg-black shadow-sm`}>
            {[
              { img: imgPasta, lbl: d3 },
              { img: imgGrill, lbl: d1 },
              { img: imgDessert, lbl: isAr ? 'حلويات' : 'Desserts' },
            ].map((story, idx) => (
              <div key={idx} className="relative h-full overflow-hidden">
                <img src={story.img} alt="" loading="lazy" className="h-full w-full object-cover" />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/35" />
                <div className="absolute inset-x-1.5 top-1.5 h-0.5 overflow-hidden rounded-full bg-white/35">
                  <div className="h-full rounded-full" style={{ width: idx === 0 ? '100%' : idx === 1 ? '65%' : '25%', backgroundColor: accent }} />
                </div>
                <p className="absolute inset-x-1 bottom-1.5 truncate text-center text-[9px] font-black text-white">
                  {story.lbl}
                </p>
              </div>
            ))}
          </div>
        );

      case 'tinder-swipe-deck':
        return (
          <div className={`relative ${hClass} w-full overflow-hidden rounded-xl border border-black/15 bg-zinc-900 p-2 shadow-sm`}>
            <div className="mx-auto flex h-full w-4/5 flex-col overflow-hidden rounded-lg border shadow-xl" style={{ borderColor: accent }}>
              <div className="relative flex-1 overflow-hidden">
                <img src={imgGrill} alt="" loading="lazy" className="h-full w-full object-cover" />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                <div className="absolute inset-x-2 bottom-1.5 flex items-center justify-between text-white">
                  <span className="text-[10px] font-black truncate">{d1}</span>
                  <span className="rounded-full px-1.5 py-0.5 text-[8px] font-black text-white shrink-0" style={{ backgroundColor: accent }}>
                    {isAr ? 'اسحب' : 'Swipe'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        );

      case 'macos-dock-orbit':
        return (
          <div className={`relative ${hClass} w-full overflow-hidden rounded-xl border border-black/15 shadow-sm`}>
            <img src={imgCoffee} alt="" loading="lazy" className="h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-0 bg-black/35" />
            <div className={`absolute inset-x-2 ${compact ? 'top-1.5' : 'top-3'} flex justify-center`}>
              <div
                className={`flex ${compact ? 'h-10 w-10' : 'h-16 w-16'} items-center justify-center rounded-full border-2 border-dashed p-0.5`}
                style={{ borderColor: accent }}
              >
                <img src={imgGrill} alt="" className="h-full w-full rounded-full object-cover" />
              </div>
            </div>
            <div className="absolute inset-x-3 bottom-1.5 flex items-center justify-center gap-1 rounded-lg bg-black/75 px-2 py-1 backdrop-blur-md">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: accent }} />
              <span className="h-3.5 w-3.5 rounded-full bg-white/30" />
              <span className="h-3 w-3 rounded-full bg-white/25" />
              <span className="text-[8px] font-bold text-white ms-1">Dock Orbit</span>
            </div>
          </div>
        );

      case 'daisy-diff-compare':
        return (
          <div className={`relative ${hClass} w-full overflow-hidden rounded-xl border border-black/15 shadow-sm`}>
            <img src={imgPizza} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 overflow-hidden" style={{ clipPath: 'inset(0 48% 0 0)' }}>
              <img src={imgGrill} alt="" loading="lazy" className="h-full w-full object-cover" />
            </div>
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 left-[52%] w-0.5 bg-white shadow">
              <span className="absolute top-1/2 -start-2.5 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-[9px] font-black text-white shadow" style={{ backgroundColor: accent }}>
                ⇄
              </span>
            </div>
            <span className="absolute bottom-1.5 start-2 text-[9px] font-black text-white">{d1}</span>
            <span className="absolute bottom-1.5 end-2 text-[9px] font-black text-white">{d2}</span>
          </div>
        );

      case 'needle-ar-table-view':
        return (
          <div className={`relative ${hClass} w-full overflow-hidden rounded-xl border border-black/15 bg-zinc-900 shadow-sm`}>
            <img src={hero} alt="" loading="lazy" className="h-full w-full object-cover opacity-60" />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className={`${compact ? 'h-14 w-14 border-2' : 'h-24 w-24 border-4'} overflow-hidden rounded-full border-white/85 shadow-2xl`}>
                <img src={imgGrill} alt="" className="h-full w-full object-cover" />
              </div>
            </div>
            <span className="absolute top-2 start-2 rounded bg-black/70 px-1.5 py-0.5 text-[8px] font-black text-white">
              AR 360°
            </span>
          </div>
        );

      case 'book-flip-pages':
        return (
          <div className={`relative grid ${hClass} w-full grid-cols-2 gap-0.5 overflow-hidden rounded-xl border border-black/15 bg-black shadow-sm`}>
            <div className="relative h-full">
              <img src={imgPasta} alt="" loading="lazy" className="h-full w-full object-cover" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
              <span className="absolute bottom-1.5 start-1.5 text-[8px] font-black text-white truncate max-w-[90%]">P.01 · {d3}</span>
            </div>
            <div className="relative h-full">
              <img src={imgGrill} alt="" loading="lazy" className="h-full w-full object-cover" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
              <span className="absolute bottom-1.5 end-1.5 text-[8px] font-black text-white truncate max-w-[90%]">P.02 · {d1}</span>
            </div>
          </div>
        );

      case 'bento-showcase':
        return (
          <div className={`relative grid ${hClass} w-full grid-cols-12 gap-0.5 overflow-hidden rounded-xl border border-black/15 bg-black shadow-sm`}>
            <div className="relative col-span-7 h-full overflow-hidden">
              <img src={hero} alt="" loading="lazy" className="h-full w-full object-cover" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
              <p className="absolute bottom-1.5 start-2 text-[9px] font-black text-white truncate">{d1}</p>
            </div>
            <div className="col-span-5 grid h-full min-h-0 grid-rows-2 gap-0.5">
              <div className="relative h-full min-h-0 overflow-hidden">
                <img src={imgPizza} alt="" loading="lazy" className="h-full w-full object-cover" />
              </div>
              <div className="relative h-full min-h-0 overflow-hidden">
                <img src={imgDessert} alt="" loading="lazy" className="h-full w-full object-cover" />
              </div>
            </div>
          </div>
        );

      case 'split-sidebar-menu':
      case 'self-order-kiosk':
        return (
          <div className={`relative ${hClass} w-full overflow-hidden rounded-xl border border-black/15 shadow-sm`}>
            <img src={hero} alt="" loading="lazy" className="h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
            <div
              className="absolute inset-y-0 start-0 flex w-[38%] flex-col justify-between border-e border-white/15 p-1.5 backdrop-blur-md"
              style={{ backgroundColor: `${baseBg}DF`, color: baseText }}
            >
              <p className="truncate text-[9px] font-black">{brandName}</p>
              <div className="space-y-0.5 text-[8px] font-bold">
                <div className="truncate rounded px-1 py-0.5 text-white" style={{ backgroundColor: accent }}>
                  {isAr ? 'مشويات' : 'Grills'}
                </div>
                {!compact && (
                  <div className="truncate px-1 opacity-75">{isAr ? 'بيتزا' : 'Pizza'}</div>
                )}
              </div>
              <span className="text-[7px] opacity-65">{resolvedLayout === 'self-order-kiosk' ? 'KIOSK' : 'SIDE RAIL'}</span>
            </div>
            <div className="absolute bottom-1.5 end-2 text-end text-white">
              <p className="text-[10px] font-black">{d1}</p>
              <p className="text-[9px] font-bold tabular-nums">295 {cur}</p>
            </div>
          </div>
        );

      case 'swiss-bauhaus-grid':
      case 'shadcn-sheet-table':
      case 'compact-receipt-pos':
        return (
          <div className={`relative ${hClass} w-full overflow-hidden rounded-xl border border-black/15 shadow-sm`}>
            <img src={hero} alt="" loading="lazy" className="h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
            <div
              className="absolute inset-x-2 bottom-2 flex items-center justify-between rounded-lg border px-2 py-1 backdrop-blur-md"
              style={{ borderColor: accent, backgroundColor: `${baseBg}EA`, color: baseText }}
            >
              <div className="text-[9px] font-black truncate">
                {resolvedLayout === 'swiss-bauhaus-grid' ? 'SWISS GRID' : resolvedLayout === 'shadcn-sheet-table' ? 'DATA SHEET' : 'EXPRESS POS'}
              </div>
              <span className="rounded px-1.5 py-0.5 text-[8px] font-black text-white shrink-0" style={{ backgroundColor: accent }}>
                295 {cur}
              </span>
            </div>
          </div>
        );

      default:
        return (
          <div className={`relative ${hClass} w-full overflow-hidden rounded-xl border border-black/15 shadow-sm`}>
            <img src={hero} alt="" loading="lazy" className="h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/30" />
            <div className="absolute inset-x-2 top-2 flex items-center justify-between text-white">
              <span className="rounded bg-black/65 px-1.5 py-0.5 text-[8px] font-black backdrop-blur-xs truncate max-w-[80%]">
                {meta ? (isAr ? meta.nameAr : meta.nameEn) : brandName}
              </span>
              <span className="h-2 w-2 rounded-full border border-white/50 shrink-0" style={{ backgroundColor: accent }} />
            </div>
            <div className="absolute inset-x-2 bottom-2 flex items-center justify-between text-white">
              <div>
                <p className="text-[10px] font-black">{d1}</p>
                <p className="text-[8px] opacity-85 tabular-nums">295 {cur}</p>
              </div>
              <span className="rounded px-2 py-0.5 text-[8px] font-black text-white shadow" style={{ backgroundColor: accent }}>
                + {isAr ? 'أضف' : 'Add'}
              </span>
            </div>
          </div>
        );
    }
  }

  // =========================================================================
  // Upgraded Photographic Blueprints for Built-in Themes 1..15
  // =========================================================================
  if (themeId === 'theme-10') {
    return (
      <div className={`${hClass} rounded-xl overflow-hidden border border-[#E6D9C3] bg-[#F3EBDD] text-[#0E1B3D] text-[10px] shadow-sm flex flex-col justify-between`}>
        <div className="px-2.5 py-1.5 bg-[#FBF7EF] border-b border-[#E6D9C3] flex items-center justify-between">
          <span className="font-extrabold truncate">{isEn ? 'Gadaana Booklet' : 'منيو الجدعنة'}</span>
          <span className="font-mono text-[8px] text-[#E8833A] font-bold shrink-0">010-123</span>
        </div>
        <div className="p-2 space-y-1.5">
          {!compact && (
            <div className="flex gap-1 text-[8px]">
              <span className="px-1.5 py-0.5 rounded bg-[#E8833A] text-white font-bold">{isEn ? 'Grills' : 'مشويات'}</span>
              <span className="px-1.5 py-0.5 rounded bg-white border border-[#E6D9C3]">{isEn ? 'Pasta' : 'مكرونات'}</span>
            </div>
          )}
          <div className="rounded-lg bg-white border border-[#E6D9C3] px-2 py-1.5 flex items-center justify-between shadow-inner">
            <span className="text-[9px] font-bold">‹ {isEn ? 'Page 1/12' : 'صفحة ١/١٢'}</span>
            <span className="px-1.5 py-0.5 rounded bg-[#25D366] text-slate-950 text-[8px] font-extrabold">
              {isEn ? 'Flip' : 'تقليب ›'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'theme-12') {
    return (
      <div className={`${hClass} rounded-xl overflow-hidden border border-[#EAD8C5] bg-[#FBF5EE] text-[#2C1810] text-[10px] shadow-sm flex flex-col`}>
        <div className="relative flex-1 min-h-0">
          <img src={imgGrill} alt="Editorial" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
          <div className="absolute bottom-1 inset-x-2 flex items-center justify-between text-white">
            <span className="font-extrabold truncate">{isEn ? 'Editorial Lookbook' : 'المجلة الفاخرة'}</span>
            <span className="px-1 py-0.5 rounded bg-[#B45309] text-[8px] font-bold shrink-0">25% OFF</span>
          </div>
        </div>
        {!compact && (
          <div className="p-2 flex items-center justify-between bg-white text-[10px]">
            <span className="font-bold">{isEn ? 'Chef Signature Steak' : 'ستيك الشيف الخاص'}</span>
            <span className="font-mono font-bold text-[#B45309]">480 EGP</span>
          </div>
        )}
      </div>
    );
  }

  if (themeId === 'theme-6') {
    return (
      <div className={`relative ${hClass} rounded-xl overflow-hidden border border-white/15 bg-zinc-950 text-white text-[10px] shadow-sm`}>
        <img src={imgPizza} alt="Reels" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/50" />
        <div className="relative z-10 p-2 flex gap-1">
          <div className="h-0.5 flex-1 rounded bg-white" />
          <div className="h-0.5 flex-1 rounded bg-white/30" />
          <div className="h-0.5 flex-1 rounded bg-white/30" />
        </div>
        <div className="absolute bottom-2 inset-x-2.5 z-10 flex items-center justify-between">
          <div className="min-w-0">
            <div className="font-bold truncate">{isEn ? 'Reels Story Dish' : 'الريلز السينمائي'}</div>
            <div className="text-rose-400 font-mono text-[9px]">245 EGP</div>
          </div>
          <span className="px-2 py-0.5 rounded bg-rose-600 font-bold text-[8px] shrink-0">{isEn ? 'Order' : 'اطلب'}</span>
        </div>
      </div>
    );
  }

  if (themeId === 'theme-11') {
    return (
      <div className={`${hClass} rounded-xl overflow-hidden border border-black/15 bg-[#EFEAE2] text-[#111B21] text-[10px] shadow-sm flex flex-col justify-between`}>
        <div className="bg-[#075E54] text-white px-2.5 py-1 flex items-center justify-between font-semibold">
          <span className="truncate">{isEn ? 'WhatsApp Chat' : 'شات واتساب'}</span>
          <span className="text-[8px] text-emerald-200 shrink-0">online</span>
        </div>
        <div className="p-1.5 space-y-1">
          {!compact && (
            <div className="bg-white rounded-lg p-1 max-w-[85%] shadow-sm text-[9px] truncate">
              {isEn ? 'Welcome! Tap a dish:' : 'أهلاً بك! اختر الطبق:'}
            </div>
          )}
          <div className="bg-white rounded-lg p-1 flex items-center gap-1.5 shadow-sm">
            <img src={imgDessert} alt="Burger" className={`${compact ? 'w-6 h-6' : 'w-8 h-8'} rounded object-cover shrink-0`} />
            <div className="flex-1 min-w-0">
              <div className="font-bold truncate text-[9px]">{d1}</div>
              <div className="text-[#075E54] font-mono text-[8px]">285 EGP</div>
            </div>
            <span className="px-1.5 py-0.5 rounded-full bg-[#25D366] text-[#075E54] font-bold text-[9px] shrink-0">+</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative ${hClass} w-full overflow-hidden rounded-xl border shadow-sm`} style={{ borderColor: `${accent}55`, backgroundColor: baseBg }}>
      <img src={hero} alt="" loading="lazy" className="h-full w-full object-cover" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/30" />
      <div className="absolute inset-x-2 top-2 flex items-center justify-between text-white">
        <span className="rounded px-1.5 py-0.5 text-[8px] font-black text-white shadow truncate max-w-[78%]" style={{ backgroundColor: accent }}>
          {meta ? (isEn ? meta.nameEn : meta.nameAr) : brandName}
        </span>
        <span className="rounded bg-black/60 px-1 py-0.5 font-mono text-[8px] text-white/90 shrink-0">
          #{meta?.number ?? 1}
        </span>
      </div>
      <div className="absolute inset-x-2 bottom-2 flex items-center justify-between text-white">
        <div className="flex items-center gap-1.5 min-w-0">
          {!compact && (
            <img src={imgPasta} alt="" className="h-8 w-8 rounded-md object-cover border border-white/30 shrink-0" />
          )}
          <div className="min-w-0">
            <p className="text-[10px] font-black truncate">{d3}</p>
            <p className="text-[8px] opacity-85 tabular-nums">365 {cur}</p>
          </div>
        </div>
        <span className="rounded-lg px-2 py-0.5 text-[8px] font-black text-white shrink-0" style={{ backgroundColor: accent }}>
          + {isEn ? 'Order' : 'أضف'}
        </span>
      </div>
    </div>
  );
}
