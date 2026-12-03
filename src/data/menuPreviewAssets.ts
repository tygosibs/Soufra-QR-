import imgNeapolitanPizza from '../assets/images/dish_neapolitan_pizza_1795708400841.jpg';
import imgSmashBurger from '../assets/images/dish_smash_burger_1795708400580.jpg';
import imgSpecialtyLatte from '../assets/images/dish_specialty_latte_1795708401873.jpg';
import imgTrufflePasta from '../assets/images/dish_truffle_pasta_1795708399771.jpg';
import imgWagyuSteak from '../assets/images/dish_wagyu_steak_1795708400681.jpg';
import {
  HappyHourConfig,
  ThemeDensityMode,
  ThemeDisplayMode,
  ThemeImageShape,
  ThemeSurfaceStyle,
} from '../types/soufra';

export const MENU_PREVIEW_ASSETS = {
  hero: imgWagyuSteak,
  grill: imgWagyuSteak,
  burger: imgSmashBurger,
  pizza: imgNeapolitanPizza,
  pasta: imgTrufflePasta,
  coffee: imgSpecialtyLatte,
  dessert: imgTrufflePasta,
  breakfast: imgNeapolitanPizza,
} as const;

export type MenuPreviewAssetKey = keyof typeof MENU_PREVIEW_ASSETS;

export function getMenuPreviewImage(key?: string): string {
  if (key && key in MENU_PREVIEW_ASSETS) {
    return MENU_PREVIEW_ASSETS[key as MenuPreviewAssetKey];
  }
  return MENU_PREVIEW_ASSETS.hero;
}

export interface StudioColorSkin {
  id: string;
  nameAr: string;
  nameEn: string;
  mode: 'light' | 'dark';
  base100: string;
  base200: string;
  base300: string;
  baseContent: string;
  secondaryText: string;
  primary: string;
  secondary: string;
  accent: string;
}

export const STUDIO_COLOR_SKINS: StudioColorSkin[] = [
  {
    id: 'skin-aseel-amber',
    nameAr: 'الأصيل الذهبي',
    nameEn: 'Al-Aseel Amber',
    mode: 'light',
    base100: '#FAF8F5',
    base200: '#FFFFFF',
    base300: '#E7E0D6',
    baseContent: '#1C1917',
    secondaryText: '#57534E',
    primary: '#D97706',
    secondary: '#92400E',
    accent: '#059669',
  },
  {
    id: 'skin-obsidian-gold',
    nameAr: 'رويال نوار ذهبي',
    nameEn: 'Obsidian Royal Gold',
    mode: 'dark',
    base100: '#0B0B0D',
    base200: '#141418',
    base300: '#27272E',
    baseContent: '#F5F2EA',
    secondaryText: '#CBD5E1',
    primary: '#D4AF37',
    secondary: '#A16207',
    accent: '#FDE047',
  },
  {
    id: 'skin-matcha-zen',
    nameAr: 'ماتشا نباتي',
    nameEn: 'Matcha Botanical',
    mode: 'light',
    base100: '#F4F7F4',
    base200: '#FFFFFF',
    base300: '#DAE4DA',
    baseContent: '#14261C',
    secondaryText: '#3F6212',
    primary: '#15803D',
    secondary: '#166534',
    accent: '#84CC16',
  },
  {
    id: 'skin-cyber-neon',
    nameAr: 'نيون سايبر داكن',
    nameEn: 'Midnight Cyber Neon',
    mode: 'dark',
    base100: '#09090E',
    base200: '#13131D',
    base300: '#28283E',
    baseContent: '#F8FAFC',
    secondaryText: '#CBD5E1',
    primary: '#A855F7',
    secondary: '#EC4899',
    accent: '#22D3EE',
  },
  {
    id: 'skin-bordeaux-bistro',
    nameAr: 'بوردو فرنسي فاخر',
    nameEn: 'Bordeaux Velvet',
    mode: 'light',
    base100: '#FDF7F7',
    base200: '#FFFFFF',
    base300: '#EDD7D7',
    baseContent: '#2C1215',
    secondaryText: '#7F1D1D',
    primary: '#9F1239',
    secondary: '#4C0519',
    accent: '#F59E0B',
  },
  {
    id: 'skin-coastal-aegean',
    nameAr: 'ساحلي بحري',
    nameEn: 'Aegean Seafront',
    mode: 'light',
    base100: '#F2F8FC',
    base200: '#FFFFFF',
    base300: '#D4E6F2',
    baseContent: '#0F2537',
    secondaryText: '#334155',
    primary: '#0284C7',
    secondary: '#0369A1',
    accent: '#14B8A6',
  },
  {
    id: 'skin-espresso-roast',
    nameAr: 'إسبريسو محمّص',
    nameEn: 'Dark Espresso Roast',
    mode: 'dark',
    base100: '#140F0D',
    base200: '#1E1613',
    base300: '#352721',
    baseContent: '#F5EFEA',
    secondaryText: '#D7CCC8',
    primary: '#E07A5F',
    secondary: '#81523F',
    accent: '#F2CC8F',
  },
  {
    id: 'skin-sakura-atelier',
    nameAr: 'ساكورا ووردي ناعم',
    nameEn: 'Sakura Rose Atelier',
    mode: 'light',
    base100: '#FDF7F9',
    base200: '#FFFFFF',
    base300: '#F3DCE4',
    baseContent: '#2E1620',
    secondaryText: '#831843',
    primary: '#DB2777',
    secondary: '#9D174D',
    accent: '#FBBF24',
  },
  {
    id: 'skin-smoked-coral',
    nameAr: 'فحم ومرجاني سريع',
    nameEn: 'Smoked Flame Coral',
    mode: 'dark',
    base100: '#121010',
    base200: '#1D1918',
    base300: '#332B29',
    baseContent: '#FAFAFA',
    secondaryText: '#D4D4D8',
    primary: '#EA580C',
    secondary: '#DC2626',
    accent: '#FACC15',
  },
  {
    id: 'skin-nordic-minimal',
    nameAr: 'اسكندنافي ناصع',
    nameEn: 'Nordic Pure Minimal',
    mode: 'light',
    base100: '#F8FAFC',
    base200: '#FFFFFF',
    base300: '#E2E8F0',
    baseContent: '#0F172A',
    secondaryText: '#475569',
    primary: '#0F172A',
    secondary: '#475569',
    accent: '#3B82F6',
  },
  {
    id: 'skin-izakaya-emerald',
    nameAr: 'إزاكايا زمردي داكن',
    nameEn: 'Night Emerald Jade',
    mode: 'dark',
    base100: '#0B1310',
    base200: '#13201B',
    base300: '#22382F',
    baseContent: '#ECFDF5',
    secondaryText: '#A7F3D0',
    primary: '#10B981',
    secondary: '#047857',
    accent: '#34D399',
  },
  {
    id: 'skin-terracotta-sun',
    nameAr: 'تيراكوتا دافئة',
    nameEn: 'Desert Terracotta',
    mode: 'light',
    base100: '#FBF6F1',
    base200: '#FFFFFF',
    base300: '#EBD9CA',
    baseContent: '#2E1A10',
    secondaryText: '#7C2D12',
    primary: '#C2410C',
    secondary: '#7C2D12',
    accent: '#D97706',
  },
  {
    id: 'skin-midnight-cobalt',
    nameAr: 'أزرق ملكي ليلي',
    nameEn: 'Midnight Royal Cobalt',
    mode: 'dark',
    base100: '#090D18',
    base200: '#11182B',
    base300: '#1E2A4A',
    baseContent: '#F1F5F9',
    secondaryText: '#CBD5E1',
    primary: '#38BDF8',
    secondary: '#6366F1',
    accent: '#22D3EE',
  },
  {
    id: 'skin-pistachio-cream',
    nameAr: 'فستقي وكريمي',
    nameEn: 'Pistachio Gelato',
    mode: 'light',
    base100: '#F6F9F0',
    base200: '#FFFFFF',
    base300: '#DFEAD0',
    baseContent: '#1F2A16',
    secondaryText: '#3F6212',
    primary: '#65A30D',
    secondary: '#3F6212',
    accent: '#F59E0B',
  },
  {
    id: 'skin-indigo-plum',
    nameAr: 'خوخي وبنفسجي داكن',
    nameEn: 'Deep Plum & Violet',
    mode: 'dark',
    base100: '#110C18',
    base200: '#1A1326',
    base300: '#302345',
    baseContent: '#F5F3FF',
    secondaryText: '#DDD6FE',
    primary: '#8B5CF6',
    secondary: '#C026D3',
    accent: '#F472B6',
  },
  {
    id: 'skin-copper-atelier',
    nameAr: 'نحاسي وكاكاو',
    nameEn: 'Roasted Copper Cocoa',
    mode: 'light',
    base100: '#FAF5F2',
    base200: '#FFFFFF',
    base300: '#E6D8D0',
    baseContent: '#2B1B14',
    secondaryText: '#78350F',
    primary: '#B45309',
    secondary: '#78350F',
    accent: '#EA580C',
  },
];

export const DISPLAY_MODES: Array<{ id: ThemeDisplayMode; ar: string; en: string }> = [
  { id: 'static', ar: 'ثابت وأنيق', en: 'Static Clean' },
  { id: 'animated', ar: 'متحرك انسيابي', en: 'Motion Live' },
  { id: '3d-flip', ar: 'تفاعل 3D متقدم', en: '3D Flip Stage' },
];

export const SURFACE_STYLES: Array<{ id: ThemeSurfaceStyle; ar: string; en: string }> = [
  { id: 'bordered', ar: 'بحدود واضحة', en: 'Bordered' },
  { id: 'elevated', ar: 'بارزة بظلال', en: 'Elevated' },
  { id: 'flat', ar: 'مسطحة نظيفة', en: 'Flat' },
  { id: 'glass', ar: 'زجاجية شفيفة', en: 'Glass' },
];

export const IMAGE_SHAPES: Array<{ id: ThemeImageShape; ar: string; en: string }> = [
  { id: 'default', ar: 'طبيعي', en: 'Natural' },
  { id: 'square', ar: 'مربع 1:1', en: 'Square' },
  { id: 'circle', ar: 'دائري ناعم', en: 'Circle' },
  { id: 'tall', ar: 'طولي 3:4', en: 'Portrait' },
];

export const DENSITY_MODES: Array<{ id: ThemeDensityMode; ar: string; en: string }> = [
  { id: 'compact', ar: 'مضغوط سريع', en: 'Compact' },
  { id: 'comfortable', ar: 'متوازن', en: 'Comfortable' },
  { id: 'spacious', ar: 'واسع فاخر', en: 'Spacious' },
];

export const RADIUS_PRESETS: Array<{ id: string; ar: string; en: string; px: number }> = [
  { id: 'sharp', ar: 'حادة 2px', en: 'Sharp', px: 2 },
  { id: 'soft', ar: 'ناعمة 10px', en: 'Soft', px: 10 },
  { id: 'rounded', ar: 'مستديرة 18px', en: 'Rounded', px: 18 },
  { id: 'pill', ar: 'كبسولي 28px', en: 'Pill', px: 28 },
];

export const DEFAULT_HAPPY_HOUR: HappyHourConfig = {
  enabled: false,
  startTime: '14:00',
  endTime: '17:00',
  discountPercent: 15,
  labelAr: 'ساعة السعادة — خصم فوري',
  labelEn: 'Happy Hour — Instant Off',
};

export function isHappyHourActive(cfg?: HappyHourConfig, now = new Date()): boolean {
  if (!cfg || !cfg.enabled || !cfg.startTime || !cfg.endTime || (cfg.discountPercent || 0) <= 0) {
    return false;
  }
  const toMinutes = (hhmm: string): number | null => {
    const parts = hhmm.split(':').map(Number);
    if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return null;
    return parts[0] * 60 + parts[1];
  };
  const start = toMinutes(cfg.startTime);
  const end = toMinutes(cfg.endTime);
  if (start === null || end === null) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  if (start === end) return true;
  if (start < end) {
    return cur >= start && cur < end;
  }
  // Overnight wrap (e.g. 22:00 -> 02:00)
  return cur >= start || cur < end;
}
