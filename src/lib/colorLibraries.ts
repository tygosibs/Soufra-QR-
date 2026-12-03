import { flavors, type AccentName, type FlavorName } from '@catppuccin/palette';
import * as radix from '@radix-ui/colors';
import nicePalettesRaw from 'nice-color-palettes';
import openColorRaw from 'open-color';
import { ThemeColorSet } from '../types/soufra';
import {
  getContrastRatio,
  relativeLuminance,
  resolvePolaritySafeThemeColors,
} from './contrastGuard';

export interface DualPaletteSpec {
  id: string;
  library: ColorLibraryId;
  nameAr: string;
  nameEn: string;
  light: ThemeColorSet;
  dark: ThemeColorSet;
  swatches: string[];
}

export type ColorLibraryId =
  | 'heritage-curated'
  | 'rouh-50'
  | 'daisyui-35'
  | 'catppuccin'
  | 'radix-30'
  | 'tweakcn-16'
  | 'nice-1000'
  | 'open-color';

export interface ColorLibraryTabSpec {
  id: ColorLibraryId;
  nameAr: string;
  nameEn: string;
  countLabel: string;
  descAr: string;
  descEn: string;
}

export const COLOR_LIBRARY_TABS: ColorLibraryTabSpec[] = [
  {
    id: 'heritage-curated',
    nameAr: 'لوحات الهوية والتراث (١٣)',
    nameEn: 'Signature & Heritage (13)',
    countLabel: '13',
    descAr: 'لوحات فاخرة مستوحاة من الضيافة المصرية والمعارض العالمية',
    descEn: 'Signature hospitality & international exhibition palettes',
  },
  {
    id: 'rouh-50',
    nameAr: '٥٠ لوحة لونية منتقاة',
    nameEn: 'Curated 50 Palettes',
    countLabel: '50',
    descAr: '٥٠ لوحة لونية متوازنة مع اشتقاق تلقائي للنهار والليل',
    descEn: '50 curated color harmonies with automatic Light & Dark pairing',
  },
  {
    id: 'daisyui-35',
    nameAr: 'مكتبة DaisyUI الرسمية (٣٥)',
    nameEn: 'DaisyUI Official (35)',
    countLabel: '35',
    descAr: 'جميع ثيمات DaisyUI الاحترافية بنسخة محمية التباين',
    descEn: 'All 35 official DaisyUI color systems guarded for AA contrast',
  },
  {
    id: 'catppuccin',
    nameAr: 'Catppuccin (٥٦ تركيبة)',
    nameEn: 'Catppuccin (4×14)',
    countLabel: '56',
    descAr: '٤ أجواء باستيل مريحة للعين × ١٤ لون تمييز',
    descEn: '4 soothing pastel atmospheres across 14 accent colors',
  },
  {
    id: 'radix-30',
    nameAr: 'Radix UI (٣٠ مقياس)',
    nameEn: 'Radix UI (30×2)',
    countLabel: '60',
    descAr: 'نظام Radix UI الهندسي بـ ٣٠ عائلة لونية للنهار والليل',
    descEn: 'Precision Radix 12-step Light & Dark scales across 30 hues',
  },
  {
    id: 'tweakcn-16',
    nameAr: 'Tweakcn / Shadcn (١٦ ثيم)',
    nameEn: 'Tweakcn / Shadcn (16×2)',
    countLabel: '32',
    descAr: 'أشهر ١٦ طقم ألوان SaaS وتجاري جاهز بنسختي نهار وليل',
    descEn: '16 iconic dual Light/Dark SaaS & commerce color presets',
  },
  {
    id: 'nice-1000',
    nameAr: 'موسوعة ١٠٠٠ لوحة عالمية',
    nameEn: '1,000 Color Palettes',
    countLabel: '1000',
    descAr: 'أشهر ١٠٠٠ لوحة خماسية من المصممين مع تحويل ذكي للفاتح والداكن',
    descEn: '1,000 classic 5-swatch studio palettes adapted safely for Light & Dark',
  },
  {
    id: 'open-color',
    nameAr: 'Open Color (١٣٠ درجة)',
    nameEn: 'Open Color (13×10)',
    countLabel: '130',
    descAr: '١٣ عائلة صافية × ١٠ درجات لونية مضمونة القراءة',
    descEn: '13 clean hue families across 10 calibrated UI shades',
  },
];

function normalizeHex(hex: string, fallback = '#14285A'): string {
  const clean = (hex || '').trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toUpperCase()}`;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return (
      '#' +
      clean
        .split('')
        .map((c) => c + c)
        .join('')
        .toUpperCase()
    );
  }
  return fallback;
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = normalizeHex(hexA).slice(1);
  const b = normalizeHex(hexB).slice(1);
  const w = Math.max(0, Math.min(1, weightB));
  const ar = parseInt(a.slice(0, 2), 16);
  const ag = parseInt(a.slice(2, 4), 16);
  const ab = parseInt(a.slice(4, 6), 16);
  const br = parseInt(b.slice(0, 2), 16);
  const bg = parseInt(b.slice(2, 4), 16);
  const bb = parseInt(b.slice(4, 6), 16);
  const r = Math.round(ar + (br - ar) * w);
  const g = Math.round(ag + (bg - ag) * w);
  const bl = Math.round(ab + (bb - ab) * w);
  return `#${[r, g, bl].map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function buildPairedDualSets(
  rawBg: string,
  rawCard: string,
  rawHeading: string,
  rawText: string,
  rawAccent: string,
  rawBorder: string,
): { light: ThemeColorSet; dark: ThemeColorSet } {
  const isSourceDark = relativeLuminance(rawBg) < 0.34;
  if (isSourceDark) {
    const dark = resolvePolaritySafeThemeColors(
      true,
      undefined,
      {
        bgHex: normalizeHex(rawBg),
        cardHex: normalizeHex(rawCard),
        headingHex: normalizeHex(rawHeading),
        textHex: normalizeHex(rawText),
        accentHex: normalizeHex(rawAccent),
        borderHex: normalizeHex(rawBorder),
      },
    );
    // Synthesize matching warm/crisp light companion keeping the signature accent hue
    const light = resolvePolaritySafeThemeColors(
      false,
      {
        bgHex: mixHex('#FAF8F5', rawAccent, 0.04),
        cardHex: '#FFFFFF',
        headingHex: '#0E1B3D',
        textHex: '#334155',
        accentHex: normalizeHex(rawAccent),
        borderHex: mixHex('#E6D9C3', rawAccent, 0.14),
      },
      undefined,
    );
    return { light, dark };
  }

  const light = resolvePolaritySafeThemeColors(
    false,
    {
      bgHex: normalizeHex(rawBg),
      cardHex: normalizeHex(rawCard),
      headingHex: normalizeHex(rawHeading),
      textHex: normalizeHex(rawText),
      accentHex: normalizeHex(rawAccent),
      borderHex: normalizeHex(rawBorder),
    },
    undefined,
  );
  // Synthesize matching deep night companion keeping signature accent tint
  const dark = resolvePolaritySafeThemeColors(
    true,
    undefined,
    {
      bgHex: mixHex('#090D16', rawAccent, 0.08),
      cardHex: mixHex('#121826', rawAccent, 0.07),
      headingHex: '#F8FAFC',
      textHex: '#CBD5E1',
      accentHex: mixHex(rawAccent, '#FFFFFF', 0.18),
      borderHex: mixHex('#1E293B', rawAccent, 0.18),
    },
  );
  return { light, dark };
}

// ============================================================================
// 1. 13 Signature Heritage & Exhibition Palettes
// ============================================================================
const HERITAGE_RAW: Array<{
  id: string;
  nameAr: string;
  nameEn: string;
  bg: string;
  card: string;
  heading: string;
  muted: string;
  accent: string;
  border: string;
}> = [
  { id: 'heritage-aswan', nameAr: 'طمي أسوان والدفء', nameEn: 'Aswan Terracotta & Clay', bg: '#FBF7F2', card: '#FFFFFF', heading: '#2B2118', muted: '#5E4B3E', accent: '#B85042', border: '#E8DAC8' },
  { id: 'heritage-nubia', nameAr: 'نيلي النوبة والرمال', nameEn: 'Nubian Indigo & Sand', bg: '#F3EBDD', card: '#FBF7EF', heading: '#0E1B3D', muted: '#3B4C73', accent: '#14285A', border: '#E6D9C3' },
  { id: 'heritage-fatimid', nameAr: 'القاهرة الفاطمية (ليلي ذهبي)', nameEn: 'Fatimid Midnight & Brass', bg: '#0F0E0D', card: '#1F1C19', heading: '#F5EFE6', muted: '#A69B8D', accent: '#C89D54', border: '#332D26' },
  { id: 'heritage-siwa', nameAr: 'واحة سيوة والزيتون', nameEn: 'Siwa Salt & Olive', bg: '#F4F6F1', card: '#FFFFFF', heading: '#1F2E1D', muted: '#536650', accent: '#4A7C59', border: '#D4DFCE' },
  { id: 'heritage-pharaonic', nameAr: 'البردي والذهب الملكي', nameEn: 'Papyrus & Royal Gold', bg: '#F8F4E6', card: '#FCF9F2', heading: '#1C1915', muted: '#5E5546', accent: '#9E7B2F', border: '#DFD5B8' },
  { id: 'heritage-alex', nameAr: 'الإسكندرية والبحر المتوسط', nameEn: 'Alexandria Mediterranean', bg: '#F5F9FA', card: '#FFFFFF', heading: '#16324F', muted: '#4F6D8A', accent: '#1D7874', border: '#CFE0E5' },
  { id: 'heritage-sinai', nameAr: 'سيناء والفيروز الدافئ', nameEn: 'Sinai Turquoise & Canyon', bg: '#FBF7F4', card: '#FFFFFF', heading: '#331E18', muted: '#755348', accent: '#008080', border: '#E6D3C7' },
  { id: 'global-gallery-white', nameAr: 'معرض الفن المعاصر (أبيض نقي)', nameEn: 'Minimalist White Gallery', bg: '#FFFFFF', card: '#F7F7F7', heading: '#0A0A0A', muted: '#555555', accent: '#111111', border: '#E5E5E5' },
  { id: 'global-obsidian', nameAr: 'الاستوديو الليلي (Obsidian)', nameEn: 'Obsidian Night Studio', bg: '#111113', card: '#202024', heading: '#FAFAFA', muted: '#A1A1AA', accent: '#E8833A', border: '#27272A' },
  { id: 'global-emerald', nameAr: 'الزمرد الملكي (Emerald Velvet)', nameEn: 'Emerald Velvet', bg: '#0B1915', card: '#162E27', heading: '#ECFDF5', muted: '#9CA3AF', accent: '#10B981', border: '#1F4036' },
  { id: 'global-wabi-sabi', nameAr: 'الهدوء الحجري (Wabi-Sabi)', nameEn: 'Wabi-Sabi Stone', bg: '#EFECE6', card: '#F8F6F2', heading: '#24221E', muted: '#5F5B53', accent: '#7D6E5D', border: '#DDD7CC' },
  { id: 'global-silk', nameAr: 'حرير وردي دافئ (Warm Silk)', nameEn: 'Warm Silk & Blush', bg: '#FDF8F6', card: '#FFFFFF', heading: '#2E1E1B', muted: '#6E5550', accent: '#B45353', border: '#EFE2DE' },
  { id: 'global-bronze', nameAr: 'لوجن البرونزي الداكن', nameEn: 'Lusion Dark Bronze', bg: '#0C0C0E', card: '#16161A', heading: '#F5EFE6', muted: '#A1A1AA', accent: '#C8A46B', border: '#2B2822' },
];

export const HERITAGE_CURATED_PALETTES: DualPaletteSpec[] = HERITAGE_RAW.map((r) => {
  const { light, dark } = buildPairedDualSets(r.bg, r.card, r.heading, r.muted, r.accent, r.border);
  return {
    id: r.id,
    library: 'heritage-curated',
    nameAr: r.nameAr,
    nameEn: r.nameEn,
    light,
    dark,
    swatches: [r.bg, r.card, r.accent, r.heading],
  };
});

// ============================================================================
// 2. 50 Curated Studio Palettes
// ============================================================================
const ROUH_50_RAW: Array<{ id: string; nameAr: string; nameEn: string; colors: string[] }> = [
  { id: 'p01', nameAr: 'تيراكوتا دافئة', nameEn: 'Warm Terracotta', colors: ['#FAF6F0', '#F0E6D8', '#E09F67', '#B85042', '#2C221E'] },
  { id: 'p02', nameAr: 'البحر المتوسط', nameEn: 'Mediterranean Sea', colors: ['#F4F9F9', '#E3F0F2', '#76C7C0', '#1D5B79', '#132A3A'] },
  { id: 'p03', nameAr: 'ذهب الصحراء الملكي', nameEn: 'Royal Desert Gold', colors: ['#FBF9F5', '#F2ECE1', '#D4AF37', '#8C6239', '#1F1A14'] },
  { id: 'p04', nameAr: 'زيتون وكتان', nameEn: 'Olive & Linen', colors: ['#F7F8F3', '#EAECE2', '#A3B18A', '#588157', '#243022'] },
  { id: 'p05', nameAr: 'مخمل منتصف الليل', nameEn: 'Midnight Velvet', colors: ['#121212', '#1E1E1E', '#BB86FC', '#03DAC6', '#F5F5F5'] },
  { id: 'p06', nameAr: 'بلاش ناعم وطين', nameEn: 'Soft Blush & Clay', colors: ['#FDF8F7', '#F6EAE8', '#E5989B', '#B5838D', '#3D2C2E'] },
  { id: 'p07', nameAr: 'سليت اسكندنافي', nameEn: 'Nordic Slate', colors: ['#F8FAFC', '#E2E8F0', '#94A3B8', '#334155', '#0F172A'] },
  { id: 'p08', nameAr: 'زعفران ونيلي', nameEn: 'Saffron & Indigo', colors: ['#FAF8F5', '#EFECE6', '#F4A261', '#264653', '#1D2D35'] },
  { id: 'p09', nameAr: 'ضباب نباتي', nameEn: 'Botanical Mist', colors: ['#F2F7F4', '#E1ECE6', '#74C69D', '#2D6A4F', '#1B3B2B'] },
  { id: 'p10', nameAr: 'إسبريسو وكريمة', nameEn: 'Espresso & Cream', colors: ['#F9F5F0', '#EDE4D8', '#B08968', '#7F5539', '#3B281E'] },
  { id: 'p11', nameAr: 'ماتشا كيوتو', nameEn: 'Kyoto Matcha', colors: ['#F6F7F2', '#E8EBDF', '#95A78D', '#4F6D4A', '#232E21'] },
  { id: 'p12', nameAr: 'شعب مرجانية', nameEn: 'Coral Reef', colors: ['#FFF9F8', '#FCECE9', '#FF8FA3', '#E05A47', '#381D1A'] },
  { id: 'p13', nameAr: 'أوبسيديان ونحاس', nameEn: 'Obsidian & Copper', colors: ['#141210', '#211D1A', '#E09F5A', '#C86D3B', '#F5EFE6'] },
  { id: 'p14', nameAr: 'لافندر بروفانس', nameEn: 'Provence Lavender', colors: ['#F9F7FB', '#EFEBF5', '#B8A9C9', '#6247AA', '#261C42'] },
  { id: 'p15', nameAr: 'غروب الوادي', nameEn: 'Canyon Sunset', colors: ['#FCF6F2', '#F5E6DC', '#F28482', '#C8553D', '#331C17'] },
  { id: 'p16', nameAr: 'جليد القطب', nameEn: 'Arctic Ice', colors: ['#F5FAFD', '#E4F1F8', '#64B5F6', '#1976D2', '#0D2B45'] },
  { id: 'p17', nameAr: 'كهرمان وفحم', nameEn: 'Amber & Charcoal', colors: ['#1A1A1A', '#262626', '#FBBF24', '#D97706', '#FAFAFA'] },
  { id: 'p18', nameAr: 'خشب الورد', nameEn: 'Rosewood Gallery', colors: ['#FAF5F6', '#F0E4E6', '#C97C86', '#8A3B46', '#2E1518'] },
  { id: 'p19', nameAr: 'حجر رملي هادئ', nameEn: 'Sandstone Minimal', colors: ['#F7F5F2', '#EBE7E0', '#C2B8A3', '#7D7463', '#2B2823'] },
  { id: 'p20', nameAr: 'قصر الزمرد', nameEn: 'Emerald Palace', colors: ['#0D1F1A', '#153028', '#D4AF37', '#10B981', '#ECFDF5'] },
  { id: 'p21', nameAr: 'أزرق إيجة', nameEn: 'Aegean Blue', colors: ['#F4F8FB', '#E3EEF6', '#5C9EAD', '#2B59C3', '#15294B'] },
  { id: 'p22', nameAr: 'مغرة وعنبر', nameEn: 'Ochre & Umber', colors: ['#FBF8F1', '#F2EAD9', '#DDA15E', '#BC6C25', '#283618'] },
  { id: 'p23', nameAr: 'نيون طوكيو الليلي', nameEn: 'Tokyo Dusk', colors: ['#12131A', '#1C1E2A', '#FF4D6D', '#7209B7', '#F8F9FA'] },
  { id: 'p24', nameAr: 'عاجي ولؤلؤ', nameEn: 'Ivory & Pearl', colors: ['#FCFBF8', '#F4F1EA', '#D4C5B3', '#8E7F6E', '#2A2622'] },
  { id: 'p25', nameAr: 'حبر أحادي', nameEn: 'Monochrome Ink', colors: ['#FFFFFF', '#F4F4F5', '#A1A1AA', '#18181B', '#09090B'] },
  { id: 'p26', nameAr: 'توابل مراكش', nameEn: 'Marrakech Spice', colors: ['#FDF7F2', '#F7E9DE', '#E76F51', '#9B2226', '#370617'] },
  { id: 'p27', nameAr: 'مريمية وأوكالبتوس', nameEn: 'Sage & Eucalyptus', colors: ['#F4F7F5', '#E4ECE7', '#84A98C', '#52796F', '#2F3E46'] },
  { id: 'p28', nameAr: 'ياقوت أزرق عميق', nameEn: 'Deep Sapphire', colors: ['#0B132B', '#1C2541', '#5BC0BE', '#3A506B', '#F0F4F8'] },
  { id: 'p29', nameAr: 'عسل وشمع', nameEn: 'Honey & Beeswax', colors: ['#FFFDF7', '#FAF3E0', '#F4D35E', '#EE964B', '#2B2118'] },
  { id: 'p30', nameAr: 'تيل وصدأ', nameEn: 'Teal & Rust', colors: ['#F7F9F9', '#E8EFEF', '#E07A5F', '#3D405B', '#1D1E2C'] },
  { id: 'p31', nameAr: 'فحم ونعناع', nameEn: 'Charcoal & Mint', colors: ['#181C1B', '#222826', '#6EE7B7', '#10B981', '#F3F4F6'] },
  { id: 'p32', nameAr: 'سيبيا كلاسيكية', nameEn: 'Vintage Sepia', colors: ['#F6F1E9', '#E8DFD1', '#B09B71', '#705C3D', '#2E2518'] },
  { id: 'p33', nameAr: 'ريش الطاووس', nameEn: 'Peacock Feather', colors: ['#F2F8F9', '#E1EFF2', '#2A9D8F', '#264653', '#14262E'] },
  { id: 'p34', nameAr: 'عنابي وذهب', nameEn: 'Burgundy & Gold', colors: ['#1C0E13', '#2B161E', '#E2B49A', '#9E1B32', '#FDF2F4'] },
  { id: 'p35', nameAr: 'مرمر وبرونز', nameEn: 'Alabaster & Bronze', colors: ['#FAF8F5', '#EFECE6', '#A98467', '#6C584C', '#2B231D'] },
  { id: 'p36', nameAr: 'زهر الربيع', nameEn: 'Spring Blossom', colors: ['#FFF9FB', '#FCEEF3', '#F4ACB7', '#D8576C', '#3D1C22'] },
  { id: 'p37', nameAr: 'أزرق فيورد', nameEn: 'Fjord Blue', colors: ['#F3F7FA', '#E2ECF2', '#6C91BF', '#2E5077', '#162638'] },
  { id: 'p38', nameAr: 'قرفة وسكر', nameEn: 'Cinnamon & Sugar', colors: ['#FBF7F4', '#F2E6DF', '#D4A373', '#9C6644', '#362216'] },
  { id: 'p39', nameAr: 'نيون سايبر جاليري', nameEn: 'Neon Cyber Gallery', colors: ['#0D0D12', '#16161F', '#00F5D4', '#F15BB5', '#FFFFFF'] },
  { id: 'p40', nameAr: 'كروم توسكانا', nameEn: 'Tuscan Vineyard', colors: ['#F9F6F7', '#EFE8EA', '#A44A3F', '#582F0E', '#241306'] },
  { id: 'p41', nameAr: 'ضباب الصباح', nameEn: 'Misty Morning', colors: ['#F6F8F9', '#E9EEF0', '#90A4AE', '#455A64', '#1C2529'] },
  { id: 'p42', nameAr: 'بابريكا وكريمة', nameEn: 'Paprika & Cream', colors: ['#FCF9F5', '#F5EDE1', '#E26D5C', '#723D46', '#2B171A'] },
  { id: 'p43', nameAr: 'يشم وعاج', nameEn: 'Jade & Ivory', colors: ['#F7FAF8', '#E8F2EC', '#52B788', '#1B4332', '#0F261C'] },
  { id: 'p44', nameAr: 'أميثيست ملكي', nameEn: 'Royal Amethyst', colors: ['#16111D', '#221A2E', '#C77DFF', '#7B2CBF', '#F8F5FC'] },
  { id: 'p45', nameAr: 'طوب الشمس', nameEn: 'Sunbaked Brick', colors: ['#FAF5F2', '#F0E3DC', '#D66853', '#7D4E57', '#211522'] },
  { id: 'p46', nameAr: 'خشب الشاطئ', nameEn: 'Coastal Driftwood', colors: ['#F7F6F2', '#EBE8E0', '#A5A58D', '#6B705C', '#282A22'] },
  { id: 'p47', nameAr: 'كوبالت وكناري', nameEn: 'Cobalt & Canary', colors: ['#F5F8FF', '#E6EEFF', '#FACC15', '#1D4ED8', '#111827'] },
  { id: 'p48', nameAr: 'ليل مخملي', nameEn: 'Velvet Night', colors: ['#101014', '#1A1A22', '#818CF8', '#4F46E5', '#F9FAFB'] },
  { id: 'p49', nameAr: 'تين وعسل', nameEn: 'Fig & Honey', colors: ['#FAF6F8', '#F0E6EB', '#E0A96D', '#5E304B', '#26131E'] },
  { id: 'p50', nameAr: 'بساطة خالصة', nameEn: 'Pure Minimalist', colors: ['#FFFFFF', '#F9FAFB', '#9CA3AF', '#111827', '#000000'] },
];

export const CURATED_50_PALETTES: DualPaletteSpec[] = ROUH_50_RAW.map((item) => {
  const [bg, card, secondary, accent, text] = item.colors;
  const muted = mixHex(text, bg, 0.34);
  const border = mixHex(text, bg, 0.84);
  const { light, dark } = buildPairedDualSets(bg, card, text, muted, accent, border);
  return {
    id: `rouh-${item.id}`,
    library: 'rouh-50',
    nameAr: item.nameAr,
    nameEn: item.nameEn,
    light,
    dark,
    swatches: [bg, card, secondary, accent, text],
  };
});

// ============================================================================
// 3. DaisyUI 35 Official Themes
// ============================================================================
const DAISYUI_RAW: Array<{
  id: string;
  nameAr: string;
  nameEn: string;
  bg: string;
  card: string;
  text: string;
  muted: string;
  accent: string;
  border: string;
}> = [
  { id: 'daisyui-light', nameAr: 'لايت القياسي (Light)', nameEn: 'Light', bg: '#FFFFFF', card: '#F8FAFC', text: '#1F2937', muted: '#6B7280', accent: '#570DF8', border: '#E5E7EB' },
  { id: 'daisyui-dark', nameAr: 'دارك القياسي (Dark)', nameEn: 'Dark', bg: '#1D232A', card: '#2A323C', text: '#F3F4F6', muted: '#9CA3AF', accent: '#818CF8', border: '#38414E' },
  { id: 'daisyui-cupcake', nameAr: 'كب كيك باستيل (Cupcake)', nameEn: 'Cupcake', bg: '#FAF7F5', card: '#FFFFFF', text: '#291334', muted: '#6D5A78', accent: '#0F766E', border: '#E7E2DF' },
  { id: 'daisyui-bumblebee', nameAr: 'عسل ونحل (Bumblebee)', nameEn: 'Bumblebee', bg: '#FFFFFF', card: '#F9FAFB', text: '#18181B', muted: '#52525B', accent: '#B45309', border: '#E4E4E7' },
  { id: 'daisyui-emerald', nameAr: 'زمرد نقي (Emerald)', nameEn: 'Emerald', bg: '#FFFFFF', card: '#F3F4F6', text: '#333C4D', muted: '#667085', accent: '#15803D', border: '#E5E7EB' },
  { id: 'daisyui-corporate', nameAr: 'مؤسسي أنيق (Corporate)', nameEn: 'Corporate', bg: '#FFFFFF', card: '#F8FAFC', text: '#181A2A', muted: '#64748B', accent: '#4B6BFB', border: '#E2E8F0' },
  { id: 'daisyui-synthwave', nameAr: 'سينث ويف نيون (Synthwave)', nameEn: 'Synthwave', bg: '#1A103C', card: '#241752', text: '#F9F7FD', muted: '#C4B5FD', accent: '#E779C1', border: '#352375' },
  { id: 'daisyui-retro', nameAr: 'كلاسيك ريترو (Retro)', nameEn: 'Retro', bg: '#ECE3CA', card: '#F4EFE0', text: '#282425', muted: '#5C5355', accent: '#B45309', border: '#D6C79C' },
  { id: 'daisyui-cyberpunk', nameAr: 'سايبربانك (Cyberpunk)', nameEn: 'Cyberpunk', bg: '#FFEE00', card: '#FFF799', text: '#000000', muted: '#262626', accent: '#D61F69', border: '#CCB800' },
  { id: 'daisyui-valentine', nameAr: 'وردي رومانسي (Valentine)', nameEn: 'Valentine', bg: '#F7E8F2', card: '#FFFFFF', text: '#632C3B', muted: '#8F4D5F', accent: '#BE185D', border: '#E8C5DB' },
  { id: 'daisyui-halloween', nameAr: 'نار وليل (Halloween)', nameEn: 'Halloween', bg: '#212121', card: '#2B2B2B', text: '#F8F8F2', muted: '#A3A3A3', accent: '#F28C18', border: '#3D3D3D' },
  { id: 'daisyui-garden', nameAr: 'حديقة طبيعية (Garden)', nameEn: 'Garden', bg: '#E9E7E7', card: '#FFFFFF', text: '#100F0F', muted: '#4D4949', accent: '#4D7C5B', border: '#CFCACA' },
  { id: 'daisyui-forest', nameAr: 'غابة داكنة (Forest)', nameEn: 'Forest', bg: '#171212', card: '#211A1A', text: '#E8E3E3', muted: '#A39898', accent: '#1EB854', border: '#2E2424' },
  { id: 'daisyui-aqua', nameAr: 'بحر وأكوا (Aqua)', nameEn: 'Aqua', bg: '#223E70', card: '#2B4C88', text: '#FFFFFF', muted: '#D1E0FF', accent: '#22D3EE', border: '#3F65AC' },
  { id: 'daisyui-lofi', nameAr: 'لو-فاي أبيض وأسود (Lo-Fi)', nameEn: 'Lo-Fi', bg: '#FFFFFF', card: '#F5F5F5', text: '#0D0D0D', muted: '#595959', accent: '#0D0D0D', border: '#E6E6E6' },
  { id: 'daisyui-pastel', nameAr: 'باستيل ناعم (Pastel)', nameEn: 'Pastel', bg: '#FFFFFF', card: '#F9FAFB', text: '#374151', muted: '#6B7280', accent: '#7E22CE', border: '#E5E7EB' },
  { id: 'daisyui-fantasy', nameAr: 'خيال أرجواني (Fantasy)', nameEn: 'Fantasy', bg: '#FFFFFF', card: '#F3F4F6', text: '#1F2937', muted: '#6B7280', accent: '#6E0B75', border: '#E5E7EB' },
  { id: 'daisyui-wireframe', nameAr: 'تخطيط هندسي (Wireframe)', nameEn: 'Wireframe', bg: '#FFFFFF', card: '#F5F5F5', text: '#000000', muted: '#525252', accent: '#334155', border: '#000000' },
  { id: 'daisyui-black', nameAr: 'أسود قاتم OLED (Black)', nameEn: 'Black', bg: '#000000', card: '#141414', text: '#FFFFFF', muted: '#A3A3A3', accent: '#E8833A', border: '#262626' },
  { id: 'daisyui-luxury', nameAr: 'فخامة ذهبية (Luxury)', nameEn: 'Luxury', bg: '#09090B', card: '#171618', text: '#F5EFE6', muted: '#C4A86E', accent: '#D4AF37', border: '#2E2820' },
  { id: 'daisyui-dracula', nameAr: 'دراكولا الليلي (Dracula)', nameEn: 'Dracula', bg: '#282A36', card: '#343746', text: '#F8F8F2', muted: '#C7B8EA', accent: '#FF79C6', border: '#44475A' },
  { id: 'daisyui-cmyk', nameAr: 'طباعة فنية (CMYK)', nameEn: 'CMYK', bg: '#FFFFFF', card: '#F5F5F5', text: '#1A1A1A', muted: '#595959', accent: '#0284C7', border: '#E0E0E0' },
  { id: 'daisyui-autumn', nameAr: 'دفء الخريف (Autumn)', nameEn: 'Autumn', bg: '#F1F1F1', card: '#FFFFFF', text: '#261B14', muted: '#634B3D', accent: '#8C0327', border: '#D4D4D4' },
  { id: 'daisyui-business', nameAr: 'أعمال رسمي (Business)', nameEn: 'Business', bg: '#202020', card: '#2A2A2A', text: '#E5E7EB', muted: '#9CA3AF', accent: '#38BDF8', border: '#3A3A3A' },
  { id: 'daisyui-acid', nameAr: 'نيون جريء (Acid)', nameEn: 'Acid', bg: '#FAFAFA', card: '#FFFFFF', text: '#141414', muted: '#525252', accent: '#C026D3', border: '#E5E5E5' },
  { id: 'daisyui-lemonade', nameAr: 'ليموناضة منعشة (Lemonade)', nameEn: 'Lemonade', bg: '#FFFFFF', card: '#F8FAFC', text: '#1E293B', muted: '#64748B', accent: '#4D7C0F', border: '#E2E8F0' },
  { id: 'daisyui-night', nameAr: 'ليلي سماوي (Night)', nameEn: 'Night', bg: '#0F172A', card: '#1E293B', text: '#F8FAFC', muted: '#94A3B8', accent: '#38BDF8', border: '#334155' },
  { id: 'daisyui-coffee', nameAr: 'قهوة محمصة (Coffee)', nameEn: 'Coffee', bg: '#20161F', card: '#2B1E2A', text: '#F5EFE6', muted: '#C59F60', accent: '#DB924B', border: '#3B2939' },
  { id: 'daisyui-winter', nameAr: 'شتاء جليدي (Winter)', nameEn: 'Winter', bg: '#FFFFFF', card: '#F1F5F9', text: '#0F172A', muted: '#475569', accent: '#047AFF', border: '#E2E8F0' },
  { id: 'daisyui-dim', nameAr: 'إضاءة خافتة (Dim)', nameEn: 'Dim', bg: '#2A303C', card: '#323947', text: '#F3F4F6', muted: '#9CA3AF', accent: '#9FE88D', border: '#3E4656' },
  { id: 'daisyui-nord', nameAr: 'نورد الإسكندنافي (Nord)', nameEn: 'Nord', bg: '#ECEFF4', card: '#FFFFFF', text: '#2E3440', muted: '#4C566A', accent: '#5E81AC', border: '#D8DEE9' },
  { id: 'daisyui-sunset', nameAr: 'غروب دافئ (Sunset)', nameEn: 'Sunset', bg: '#121C22', card: '#19262E', text: '#E2E8F0', muted: '#94A3B8', accent: '#FF865B', border: '#243642' },
  { id: 'daisyui-caramellatte', nameAr: 'كراميل لاتيه (Caramel Latte)', nameEn: 'Caramel Latte', bg: '#FFF7ED', card: '#FFFFFF', text: '#422006', muted: '#7C4A21', accent: '#B45309', border: '#E8D0B8' },
  { id: 'daisyui-abyss', nameAr: 'أعماق المحيط (Abyss)', nameEn: 'Abyss', bg: '#071B22', card: '#0E2933', text: '#E6FAFC', muted: '#8CC4CC', accent: '#22D3EE', border: '#1B424F' },
  { id: 'daisyui-silk', nameAr: 'حرير ناعم (Silk)', nameEn: 'Silk', bg: '#F8F7F4', card: '#FFFFFF', text: '#1C1C1C', muted: '#66635E', accent: '#1C1C1C', border: '#DFDBD2' },
];

export const DAISYUI_PALETTES: DualPaletteSpec[] = DAISYUI_RAW.map((d) => {
  const { light, dark } = buildPairedDualSets(d.bg, d.card, d.text, d.muted, d.accent, d.border);
  return {
    id: d.id,
    library: 'daisyui-35',
    nameAr: d.nameAr,
    nameEn: d.nameEn,
    light,
    dark,
    swatches: [d.bg, d.card, d.accent, d.text],
  };
});

// ============================================================================
// 4. Catppuccin (4 Flavors x 14 Accents = 56)
// ============================================================================
export const CATPPUCCIN_FLAVORS: Array<{
  id: FlavorName;
  nameAr: string;
  nameEn: string;
  mode: 'light' | 'dark';
}> = [
  { id: 'latte', nameAr: 'لاتيه (نهاري دافئ)', nameEn: 'Latte (Light)', mode: 'light' },
  { id: 'frappe', nameAr: 'فرابيه (داكن هادئ)', nameEn: 'Frappé (Muted Dark)', mode: 'dark' },
  { id: 'macchiato', nameAr: 'ماكياتو (ليلي متوسط)', nameEn: 'Macchiato (Deep Dark)', mode: 'dark' },
  { id: 'mocha', nameAr: 'موكا (ليلي غني)', nameEn: 'Mocha (Rich Dark)', mode: 'dark' },
];

export const CATPPUCCIN_ACCENTS: Array<{ id: AccentName; nameAr: string; nameEn: string }> = [
  { id: 'mauve', nameAr: 'بنفسجي ناعم', nameEn: 'Mauve' },
  { id: 'peach', nameAr: 'خوخي', nameEn: 'Peach' },
  { id: 'lavender', nameAr: 'لافندر', nameEn: 'Lavender' },
  { id: 'blue', nameAr: 'أزرق', nameEn: 'Blue' },
  { id: 'sapphire', nameAr: 'ياقوتي', nameEn: 'Sapphire' },
  { id: 'teal', nameAr: 'فيروزي', nameEn: 'Teal' },
  { id: 'green', nameAr: 'أخضر', nameEn: 'Green' },
  { id: 'yellow', nameAr: 'ذهبي فاتح', nameEn: 'Yellow' },
  { id: 'flamingo', nameAr: 'فلامنجو', nameEn: 'Flamingo' },
  { id: 'rosewater', nameAr: 'ماء الورد', nameEn: 'Rosewater' },
  { id: 'pink', nameAr: 'وردي', nameEn: 'Pink' },
  { id: 'red', nameAr: 'أحمر', nameEn: 'Red' },
  { id: 'maroon', nameAr: 'عنابي', nameEn: 'Maroon' },
  { id: 'sky', nameAr: 'سماوي', nameEn: 'Sky' },
];

export function buildCatppuccinDualPalette(
  flavorId: FlavorName,
  accentId: AccentName,
): DualPaletteSpec {
  const lightFlavor = flavors.latte;
  const targetFlavor = flavors[flavorId] || flavors.mocha;
  const accentName = CATPPUCCIN_ACCENTS.find((a) => a.id === accentId);
  const flavorSpec = CATPPUCCIN_FLAVORS.find((f) => f.id === flavorId);

  const darkFlavor = targetFlavor.dark ? targetFlavor : flavors.mocha;

  const light = resolvePolaritySafeThemeColors(
    false,
    {
      bgHex: lightFlavor.colors.base.hex,
      cardHex: '#FFFFFF',
      headingHex: lightFlavor.colors.text.hex,
      textHex: lightFlavor.colors.subtext0.hex,
      accentHex: lightFlavor.colors[accentId].hex,
      borderHex: lightFlavor.colors.surface1.hex,
    },
    undefined,
  );

  const dark = resolvePolaritySafeThemeColors(
    true,
    undefined,
    {
      bgHex: darkFlavor.colors.base.hex,
      cardHex: darkFlavor.colors.surface0.hex,
      headingHex: darkFlavor.colors.text.hex,
      textHex: darkFlavor.colors.subtext0.hex,
      accentHex: darkFlavor.colors[accentId].hex,
      borderHex: darkFlavor.colors.surface1.hex,
    },
  );

  const previewColors = targetFlavor.dark ? dark : light;
  return {
    id: `catppuccin-${flavorId}-${accentId}`,
    library: 'catppuccin',
    nameAr: `${flavorSpec?.nameAr || flavorId} · ${accentName?.nameAr || accentId}`,
    nameEn: `${flavorSpec?.nameEn || flavorId} · ${accentName?.nameEn || accentId}`,
    light,
    dark,
    swatches: [previewColors.bgHex, previewColors.cardHex, previewColors.accentHex, previewColors.headingHex],
  };
}

// ============================================================================
// 5. Radix UI Colors (30 Light/Dark Families)
// ============================================================================
export type RadixNeutralName = 'gray' | 'mauve' | 'slate' | 'sage' | 'olive' | 'sand';

export const RADIX_SCALES: Array<{
  id: string;
  nameAr: string;
  nameEn: string;
  neutral: RadixNeutralName;
}> = [
  { id: 'gray', nameAr: 'رمادي قياسي', nameEn: 'Gray', neutral: 'gray' },
  { id: 'mauve', nameAr: 'رمادي بنفسجي', nameEn: 'Mauve', neutral: 'mauve' },
  { id: 'slate', nameAr: 'سليت هندسي', nameEn: 'Slate', neutral: 'slate' },
  { id: 'sage', nameAr: 'مريمية هادئ', nameEn: 'Sage', neutral: 'sage' },
  { id: 'olive', nameAr: 'زيتوني', nameEn: 'Olive', neutral: 'olive' },
  { id: 'sand', nameAr: 'رملي دافئ', nameEn: 'Sand', neutral: 'sand' },
  { id: 'bronze', nameAr: 'برونزي', nameEn: 'Bronze', neutral: 'sand' },
  { id: 'gold', nameAr: 'ذهبي', nameEn: 'Gold', neutral: 'sand' },
  { id: 'brown', nameAr: 'بني خشبي', nameEn: 'Brown', neutral: 'sand' },
  { id: 'orange', nameAr: 'برتقالي', nameEn: 'Orange', neutral: 'sand' },
  { id: 'amber', nameAr: 'كهرماني', nameEn: 'Amber', neutral: 'sand' },
  { id: 'yellow', nameAr: 'أصفر مشرق', nameEn: 'Yellow', neutral: 'sand' },
  { id: 'tomato', nameAr: 'تيراكوتا مشرق', nameEn: 'Tomato', neutral: 'sand' },
  { id: 'red', nameAr: 'أحمر', nameEn: 'Red', neutral: 'mauve' },
  { id: 'ruby', nameAr: 'ياقوتي أحمر', nameEn: 'Ruby', neutral: 'mauve' },
  { id: 'crimson', nameAr: 'قرمزي', nameEn: 'Crimson', neutral: 'mauve' },
  { id: 'pink', nameAr: 'وردي', nameEn: 'Pink', neutral: 'mauve' },
  { id: 'plum', nameAr: 'برقوقي', nameEn: 'Plum', neutral: 'mauve' },
  { id: 'purple', nameAr: 'أرجواني', nameEn: 'Purple', neutral: 'mauve' },
  { id: 'violet', nameAr: 'بنفسجي', nameEn: 'Violet', neutral: 'mauve' },
  { id: 'iris', nameAr: 'سوسني (Iris)', nameEn: 'Iris', neutral: 'slate' },
  { id: 'indigo', nameAr: 'نيلي عميق', nameEn: 'Indigo', neutral: 'slate' },
  { id: 'blue', nameAr: 'أزرق قياسي', nameEn: 'Blue', neutral: 'slate' },
  { id: 'sky', nameAr: 'سماوي', nameEn: 'Sky', neutral: 'slate' },
  { id: 'cyan', nameAr: 'سيان', nameEn: 'Cyan', neutral: 'slate' },
  { id: 'teal', nameAr: 'تركواز', nameEn: 'Teal', neutral: 'sage' },
  { id: 'mint', nameAr: 'نعناعي', nameEn: 'Mint', neutral: 'sage' },
  { id: 'jade', nameAr: 'يشم (Jade)', nameEn: 'Jade', neutral: 'sage' },
  { id: 'green', nameAr: 'أخضر', nameEn: 'Green', neutral: 'sage' },
  { id: 'grass', nameAr: 'عشبي', nameEn: 'Grass', neutral: 'olive' },
];

export const RADIX_PALETTES: DualPaletteSpec[] = RADIX_SCALES.map((spec) => {
  const paletteMap = radix as unknown as Record<string, Record<string, string>>;
  const buildMode = (mode: 'light' | 'dark'): ThemeColorSet => {
    const accentKey = mode === 'dark' ? `${spec.id}Dark` : spec.id;
    const neutralKey = mode === 'dark' ? `${spec.neutral}Dark` : spec.neutral;
    const accentObj = paletteMap[accentKey] || paletteMap.indigo;
    const neutralObj = paletteMap[neutralKey] || paletteMap.slate;
    const step = (obj: Record<string, string>, baseName: string, num: number) =>
      obj?.[`${baseName}${num}`] || (mode === 'dark' ? '#131A29' : '#FFFFFF');
    return resolvePolaritySafeThemeColors(
      mode === 'dark',
      mode === 'light'
        ? {
            bgHex: step(neutralObj, spec.neutral, 2),
            cardHex: step(neutralObj, spec.neutral, 1),
            headingHex: step(neutralObj, spec.neutral, 12),
            textHex: step(neutralObj, spec.neutral, 11),
            accentHex: step(accentObj, spec.id, 9),
            borderHex: step(neutralObj, spec.neutral, 6),
          }
        : undefined,
      mode === 'dark'
        ? {
            bgHex: step(neutralObj, spec.neutral, 1),
            cardHex: step(neutralObj, spec.neutral, 2),
            headingHex: step(neutralObj, spec.neutral, 12),
            textHex: step(neutralObj, spec.neutral, 11),
            accentHex: step(accentObj, spec.id, 9),
            borderHex: step(neutralObj, spec.neutral, 6),
          }
        : undefined,
    );
  };
  const light = buildMode('light');
  const dark = buildMode('dark');
  return {
    id: `radix-${spec.id}`,
    library: 'radix-30',
    nameAr: `${spec.nameAr} (Radix)`,
    nameEn: `${spec.nameEn} (Radix)`,
    light,
    dark,
    swatches: [light.bgHex, dark.bgHex, light.accentHex, light.headingHex],
  };
});

// ============================================================================
// 6. Tweakcn 16 Dual Light/Dark Themes
// ============================================================================
const TWEAKCN_RAW: Array<{
  id: string;
  nameAr: string;
  nameEn: string;
  light: ThemeColorSet;
  dark: ThemeColorSet;
}> = [
  {
    id: 'tweakcn-modern-minimal',
    nameAr: 'مودرن مينيمال (Modern Minimal)',
    nameEn: 'Modern Minimal',
    light: { bgHex: '#F9FAFB', cardHex: '#FFFFFF', headingHex: '#111827', textHex: '#4B5563', accentHex: '#2563EB', borderHex: '#E5E7EB' },
    dark: { bgHex: '#111827', cardHex: '#1F2937', headingHex: '#F9FAFB', textHex: '#CBD5E1', accentHex: '#60A5FA', borderHex: '#374151' },
  },
  {
    id: 'tweakcn-claude',
    nameAr: 'ورقي دافئ (Claude Editorial)',
    nameEn: 'Claude Editorial',
    light: { bgHex: '#FAF9F5', cardHex: '#FFFFFF', headingHex: '#3D3929', textHex: '#6A6351', accentHex: '#C96442', borderHex: '#E6E2D6' },
    dark: { bgHex: '#201F1D', cardHex: '#2B2A27', headingHex: '#ECEAE2', textHex: '#C2BDB0', accentHex: '#D97757', borderHex: '#3E3E3A' },
  },
  {
    id: 'tweakcn-vercel',
    nameAr: 'فيرسل الأحادي (Vercel)',
    nameEn: 'Vercel Monochrome',
    light: { bgHex: '#FAFAFA', cardHex: '#FFFFFF', headingHex: '#0A0A0A', textHex: '#525252', accentHex: '#0A0A0A', borderHex: '#EAEAEA' },
    dark: { bgHex: '#000000', cardHex: '#0F0F12', headingHex: '#EDEDED', textHex: '#A1A1A1', accentHex: '#E8833A', borderHex: '#262626' },
  },
  {
    id: 'tweakcn-t3',
    nameAr: 'أرجواني أنيق (T3 Chat)',
    nameEn: 'T3 Chat Violet',
    light: { bgHex: '#FAF5FA', cardHex: '#FFFFFF', headingHex: '#351C3B', textHex: '#6E4B78', accentHex: '#A84370', borderHex: '#E6D3E8' },
    dark: { bgHex: '#1B141E', cardHex: '#261D2B', headingHex: '#F4EBF5', textHex: '#C8B2D1', accentHex: '#E879A9', borderHex: '#382B3E' },
  },
  {
    id: 'tweakcn-supabase',
    nameAr: 'سوبابيس الزمردي (Supabase)',
    nameEn: 'Supabase Emerald',
    light: { bgHex: '#F8FAFC', cardHex: '#FFFFFF', headingHex: '#171717', textHex: '#52525B', accentHex: '#059669', borderHex: '#E4E4E7' },
    dark: { bgHex: '#121212', cardHex: '#1A1A1C', headingHex: '#EDEDED', textHex: '#A1A1AA', accentHex: '#3ECF8E', borderHex: '#2E2E2E' },
  },
  {
    id: 'tweakcn-amber',
    nameAr: 'كهرمان هادئ (Amber Minimal)',
    nameEn: 'Amber Minimal',
    light: { bgHex: '#FEFCE8', cardHex: '#FFFFFF', headingHex: '#262626', textHex: '#57534E', accentHex: '#D97706', borderHex: '#EAE2C6' },
    dark: { bgHex: '#171717', cardHex: '#232326', headingHex: '#FAFAFA', textHex: '#CBD5E1', accentHex: '#F59E0B', borderHex: '#333333' },
  },
  {
    id: 'tweakcn-twitter',
    nameAr: 'أزرق سماوي (Social Blue)',
    nameEn: 'Social Blue',
    light: { bgHex: '#F7F9F9', cardHex: '#FFFFFF', headingHex: '#0F1419', textHex: '#536471', accentHex: '#1D9BF0', borderHex: '#E5EBEE' },
    dark: { bgHex: '#090D12', cardHex: '#16181C', headingHex: '#E7E9EA', textHex: '#9BA1A6', accentHex: '#38BDF8', borderHex: '#2F3336' },
  },
  {
    id: 'tweakcn-solar-dusk',
    nameAr: 'شفق الشمس (Solar Dusk)',
    nameEn: 'Solar Dusk',
    light: { bgHex: '#FDFBF7', cardHex: '#FFFFFF', headingHex: '#4A3B32', textHex: '#7A6458', accentHex: '#B45309', borderHex: '#E7DACB' },
    dark: { bgHex: '#1C1917', cardHex: '#292524', headingHex: '#F5F5F4', textHex: '#D6D3D1', accentHex: '#FB923C', borderHex: '#44403C' },
  },
  {
    id: 'tweakcn-rose-pine',
    nameAr: 'روز باين (Rosé Pine)',
    nameEn: 'Rosé Pine',
    light: { bgHex: '#FAF4ED', cardHex: '#FFFAF3', headingHex: '#575279', textHex: '#797593', accentHex: '#B4637A', borderHex: '#DFDAD9' },
    dark: { bgHex: '#191724', cardHex: '#211F30', headingHex: '#E0DEF4', textHex: '#A6A2C4', accentHex: '#EBBCBA', borderHex: '#302D46' },
  },
  {
    id: 'tweakcn-caffeine',
    nameAr: 'كافيين القهوة (Caffeine)',
    nameEn: 'Caffeine Espresso',
    light: { bgHex: '#F7F5F2', cardHex: '#FFFFFF', headingHex: '#202020', textHex: '#5E5854', accentHex: '#644A40', borderHex: '#DEDAD5' },
    dark: { bgHex: '#111111', cardHex: '#1D1B1A', headingHex: '#EEEEEE', textHex: '#C2BCB7', accentHex: '#E5B285', borderHex: '#2E2B29' },
  },
  {
    id: 'tweakcn-nature',
    nameAr: 'الطبيعة والمريمية (Nature)',
    nameEn: 'Nature Sage',
    light: { bgHex: '#F4F7F2', cardHex: '#FFFFFF', headingHex: '#243022', textHex: '#556651', accentHex: '#2E7D32', borderHex: '#D6E2D1' },
    dark: { bgHex: '#131A13', cardHex: '#1B251B', headingHex: '#E8F0E6', textHex: '#B4C9B1', accentHex: '#66BB6A', borderHex: '#2A392A' },
  },
  {
    id: 'tweakcn-cosmic',
    nameAr: 'ليلة كونية (Cosmic Night)',
    nameEn: 'Cosmic Night',
    light: { bgHex: '#F5F5FF', cardHex: '#FFFFFF', headingHex: '#1E1B4B', textHex: '#5B5694', accentHex: '#4F46E5', borderHex: '#DAD9FA' },
    dark: { bgHex: '#0F0F1A', cardHex: '#171728', headingHex: '#E2E2F5', textHex: '#B1B1D4', accentHex: '#818CF8', borderHex: '#272742' },
  },
  {
    id: 'tweakcn-luxury-gold',
    nameAr: 'فخامة ذهبية (Luxury Gold)',
    nameEn: 'Shadcn Gold Serif',
    light: { bgHex: '#FCFAF7', cardHex: '#FFFFFF', headingHex: '#1C1917', textHex: '#6B6257', accentHex: '#A16207', borderHex: '#E5DCCD' },
    dark: { bgHex: '#12100E', cardHex: '#1C1915', headingHex: '#F5EFE6', textHex: '#C2B7A7', accentHex: '#D4AF37', borderHex: '#2F2A22' },
  },
  {
    id: 'tweakcn-graphite',
    nameAr: 'جرافيت معماري (Graphite)',
    nameEn: 'Graphite',
    light: { bgHex: '#F4F4F5', cardHex: '#FFFFFF', headingHex: '#18181B', textHex: '#52525B', accentHex: '#3F3F46', borderHex: '#E4E4E7' },
    dark: { bgHex: '#18181B', cardHex: '#27272A', headingHex: '#FAFAFA', textHex: '#D4D4D8', accentHex: '#E8833A', borderHex: '#3F3F46' },
  },
  {
    id: 'tweakcn-notebook',
    nameAr: 'دفتر ورق دافئ (Notebook)',
    nameEn: 'Notebook Paper',
    light: { bgHex: '#FBFBF9', cardHex: '#FFFFFF', headingHex: '#2C2B28', textHex: '#6B6862', accentHex: '#5A5852', borderHex: '#E2E0D8' },
    dark: { bgHex: '#1D1D1B', cardHex: '#262623', headingHex: '#EAE9E4', textHex: '#B8B5AD', accentHex: '#C8C5BA', borderHex: '#363632' },
  },
  {
    id: 'tweakcn-doom64',
    nameAr: 'قرمزي حاد (Crimson Mono)',
    nameEn: 'Crimson Studio',
    light: { bgHex: '#F4F4F4', cardHex: '#FFFFFF', headingHex: '#1A1A1A', textHex: '#525252', accentHex: '#B91C1C', borderHex: '#D4D4D4' },
    dark: { bgHex: '#181818', cardHex: '#242424', headingHex: '#EDEDED', textHex: '#B5B5B5', accentHex: '#F87171', borderHex: '#383838' },
  },
];

export const TWEAKCN_PALETTES: DualPaletteSpec[] = TWEAKCN_RAW.map((item) => ({
  id: item.id,
  library: 'tweakcn-16',
  nameAr: item.nameAr,
  nameEn: item.nameEn,
  light: resolvePolaritySafeThemeColors(false, item.light, undefined),
  dark: resolvePolaritySafeThemeColors(true, undefined, item.dark),
  swatches: [item.light.bgHex, item.dark.bgHex, item.light.accentHex, item.dark.accentHex],
}));

// ============================================================================
// 7. Nice Color Palettes (1,000 Curated 5-Swatch Harmonies)
// ============================================================================
export const NICE_PALETTES_1000: string[][] = nicePalettesRaw as string[][];

export function buildNiceDualPalette(index: number, accentSlot = 0): DualPaletteSpec {
  const idx = Math.max(0, Math.min(NICE_PALETTES_1000.length - 1, index));
  const raw = (NICE_PALETTES_1000[idx] || ['#F3EBDD', '#FBF7EF', '#E8833A', '#14285A', '#0E1B3D']).map((h) =>
    normalizeHex(h),
  );
  const byLum = [...raw].sort((a, b) => relativeLuminance(a) - relativeLuminance(b));
  const darkest = byLum[0];
  const lightest = byLum[byLum.length - 1];
  const chosenAccent = raw[((accentSlot % raw.length) + raw.length) % raw.length];

  const lightBg = relativeLuminance(lightest) >= 0.62 ? lightest : mixHex(lightest, '#FAF8F4', 0.85);
  const lightCard = mixHex(lightBg, '#FFFFFF', 0.72);
  let lightAccent = chosenAccent;
  if (getContrastRatio(lightCard, lightAccent) < 2.8) {
    lightAccent = byLum[1] || mixHex(chosenAccent, '#14285A', 0.45);
  }

  const darkBg = relativeLuminance(darkest) <= 0.08 ? darkest : mixHex(darkest, '#090D16', 0.82);
  const darkCard = mixHex(darkBg, '#1E293B', 0.42);
  let darkAccent = chosenAccent;
  if (getContrastRatio(darkCard, darkAccent) < 3.2) {
    darkAccent = byLum[byLum.length - 2] || mixHex(chosenAccent, '#FFFFFF', 0.45);
  }

  const light = resolvePolaritySafeThemeColors(
    false,
    {
      bgHex: lightBg,
      cardHex: lightCard,
      headingHex: darkest,
      textHex: mixHex(darkest, lightCard, 0.25),
      accentHex: lightAccent,
      borderHex: mixHex(lightBg, darkest, 0.14),
    },
    undefined,
  );

  const dark = resolvePolaritySafeThemeColors(
    true,
    undefined,
    {
      bgHex: darkBg,
      cardHex: darkCard,
      headingHex: '#F8FAFC',
      textHex: '#CBD5E1',
      accentHex: darkAccent,
      borderHex: mixHex(darkCard, '#FFFFFF', 0.16),
    },
  );

  return {
    id: `nice-${idx + 1}-s${accentSlot}`,
    library: 'nice-1000',
    nameAr: `لوحة عالمية #${idx + 1}`,
    nameEn: `Global Palette #${idx + 1}`,
    light,
    dark,
    swatches: raw,
  };
}

// ============================================================================
// 8. Open Color (13 Families x 10 Shades)
// ============================================================================
export type OpenColorFamily =
  | 'gray'
  | 'red'
  | 'pink'
  | 'grape'
  | 'violet'
  | 'indigo'
  | 'blue'
  | 'cyan'
  | 'teal'
  | 'green'
  | 'lime'
  | 'yellow'
  | 'orange';

export const OPEN_COLOR_FAMILIES: Array<{
  id: OpenColorFamily;
  nameAr: string;
  nameEn: string;
}> = [
  { id: 'gray', nameAr: 'رمادي محايد', nameEn: 'Gray' },
  { id: 'red', nameAr: 'أحمر', nameEn: 'Red' },
  { id: 'pink', nameAr: 'وردي', nameEn: 'Pink' },
  { id: 'grape', nameAr: 'عنبي', nameEn: 'Grape' },
  { id: 'violet', nameAr: 'بنفسجي', nameEn: 'Violet' },
  { id: 'indigo', nameAr: 'نيلي', nameEn: 'Indigo' },
  { id: 'blue', nameAr: 'أزرق', nameEn: 'Blue' },
  { id: 'cyan', nameAr: 'سيان', nameEn: 'Cyan' },
  { id: 'teal', nameAr: 'تركواز', nameEn: 'Teal' },
  { id: 'green', nameAr: 'أخضر', nameEn: 'Green' },
  { id: 'lime', nameAr: 'لايم', nameEn: 'Lime' },
  { id: 'yellow', nameAr: 'أصفر', nameEn: 'Yellow' },
  { id: 'orange', nameAr: 'برتقالي', nameEn: 'Orange' },
];

export const OPEN_COLOR_DATA: Record<OpenColorFamily, string[]> = {
  gray: openColorRaw.gray,
  red: openColorRaw.red,
  pink: openColorRaw.pink,
  grape: openColorRaw.grape,
  violet: openColorRaw.violet,
  indigo: openColorRaw.indigo,
  blue: openColorRaw.blue,
  cyan: openColorRaw.cyan,
  teal: openColorRaw.teal,
  green: openColorRaw.green,
  lime: openColorRaw.lime,
  yellow: openColorRaw.yellow,
  orange: openColorRaw.orange,
};

export function buildOpenColorDualPalette(
  family: OpenColorFamily,
  shadeIndex = 7,
): DualPaletteSpec {
  const shades = OPEN_COLOR_DATA[family];
  const grays = OPEN_COLOR_DATA.gray;
  const famMeta = OPEN_COLOR_FAMILIES.find((f) => f.id === family);
  const idx = Math.max(0, Math.min(9, shadeIndex));
  const picked = normalizeHex(shades[idx]);
  const darkAccent = normalizeHex(shades[Math.min(9, Math.max(4, idx - 2))]);

  const light = resolvePolaritySafeThemeColors(
    false,
    {
      bgHex: grays[0],
      cardHex: '#FFFFFF',
      headingHex: grays[9],
      textHex: grays[7],
      accentHex: picked,
      borderHex: grays[2],
    },
    undefined,
  );

  const dark = resolvePolaritySafeThemeColors(
    true,
    undefined,
    {
      bgHex: grays[9],
      cardHex: grays[8],
      headingHex: grays[0],
      textHex: grays[3],
      accentHex: darkAccent,
      borderHex: grays[7],
    },
  );

  return {
    id: `oc-${family}-${idx}`,
    library: 'open-color',
    nameAr: `${famMeta?.nameAr || family} (${idx})`,
    nameEn: `${famMeta?.nameEn || family} · ${idx}`,
    light,
    dark,
    swatches: [shades[2], shades[5], shades[7], shades[9]],
  };
}
