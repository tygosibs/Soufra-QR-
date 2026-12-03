import type { CSSProperties } from 'react';
import { AppLang, TypographyConfig, TypographyPersonaId } from '../types/soufra';

export interface FontOptionSpec {
  id: string;
  label: string;
  nameAr: string;
  nameEn: string;
  tagAr: string;
  tagEn: string;
  sampleAr?: string;
  sampleEn?: string;
}

export interface TypographyPersonaSpec {
  id: TypographyPersonaId;
  nameAr: string;
  nameEn: string;
  useCaseAr: string;
  useCaseEn: string;
  arHeading: string;
  arBody: string;
  enHeading: string;
  enBody: string;
  headingWeight: number;
  bodyWeight: number;
  sampleAr: string;
  sampleEn: string;
}

export const ALL_AR_FONTS: FontOptionSpec[] = [
  {
    id: 'Cairo',
    label: 'Cairo (القاهرة — عناوين قوية)',
    nameAr: 'القاهرة (Cairo)',
    nameEn: 'Cairo',
    tagAr: 'عصري متعدد الأوزان',
    tagEn: 'Geometric Bold',
    sampleAr: 'ضيافة ذكية تجمع الأصالة بالوضوح المعاصر',
  },
  {
    id: 'IBM Plex Sans Arabic',
    label: 'IBM Plex Sans Arabic (هندسي متوازن)',
    nameAr: 'آي بي إم بليكس عربي',
    nameEn: 'IBM Plex Sans Arabic',
    tagAr: 'معماري صافي',
    tagEn: 'Balanced Neo-Grotesk',
    sampleAr: 'وضوح هندسي مثالي للقوائم والواجهات',
  },
  {
    id: 'Amiri',
    label: 'Amiri (أميري — تراثي فاخر)',
    nameAr: 'أميري (Amiri)',
    nameEn: 'Amiri',
    tagAr: 'نسخ تراثي كلاسيكي',
    tagEn: 'Heritage Editorial Naskh',
    sampleAr: 'نكهات أصيلة تُقدّم بذوق رفيع وأصالة',
  },
  {
    id: 'Noto Kufi Arabic',
    label: 'Noto Kufi Arabic (كوفي حديث)',
    nameAr: 'نوتو كوفي عربي',
    nameEn: 'Noto Kufi Arabic',
    tagAr: 'كوفي معاصر',
    tagEn: 'Modern Kufi',
    sampleAr: 'خط كوفي متوازن للمطاعم والعلامات',
  },
  {
    id: 'Noto Naskh Arabic',
    label: 'Noto Naskh Arabic (نسخ أنيق)',
    nameAr: 'نوتو نسخ عربي',
    nameEn: 'Noto Naskh Arabic',
    tagAr: 'نسخ مقروء مريح',
    tagEn: 'Classic Readable Naskh',
    sampleAr: 'قراءة مريحة لوصف الأطباق والنصوص الطويلة',
  },
  {
    id: 'Alexandria',
    label: 'Alexandria (الإسكندرية — عصري)',
    nameAr: 'الإسكندرية (Alexandria)',
    nameEn: 'Alexandria',
    tagAr: 'هندسي ناعم',
    tagEn: 'Clean Egyptian Geometric',
    sampleAr: 'أناقة معاصرة بروح مصرية أصيلة',
  },
  {
    id: 'Readex Pro',
    label: 'Readex Pro (حديث واضح)',
    nameAr: 'ريدكس برو (Readex Pro)',
    nameEn: 'Readex Pro',
    tagAr: 'مريح للعين',
    tagEn: 'High-Legibility Modern',
    sampleAr: 'تفاصيل واضحة وسلسة على كل الشاشات',
  },
  {
    id: 'Tajawal',
    label: 'Tajawal (تجول — سهل القراءة)',
    nameAr: 'تجول (Tajawal)',
    nameEn: 'Tajawal',
    tagAr: 'خفيف وهادئ',
    tagEn: 'Friendly Minimal',
    sampleAr: 'بساطة ومرونة تناسب الكافيهات والمطاعم',
  },
  {
    id: 'Changa',
    label: 'Changa (تشانجا — هندسي بارز)',
    nameAr: 'تشانجا (Changa)',
    nameEn: 'Changa',
    tagAr: 'مربع بارز',
    tagEn: 'Architectural Display',
    sampleAr: 'عناوين بارزة وحضور قوي لكل قسم',
  },
  {
    id: 'Aref Ruqaa',
    label: 'Aref Ruqaa (رقعة فنية دافئة)',
    nameAr: 'عارف رقعة (Aref Ruqaa)',
    nameEn: 'Aref Ruqaa',
    tagAr: 'خط رقعة يدوي',
    tagEn: 'Handwritten Ruqaa',
    sampleAr: 'لمسة شرقية دافئة لأرقى الموائد',
  },
  {
    id: 'Lemonada',
    label: 'Lemonada (إبداعي شبابي)',
    nameAr: 'ليمونادة (Lemonada)',
    nameEn: 'Lemonada',
    tagAr: 'حر ومرح',
    tagEn: 'Playful Expressive',
    sampleAr: 'حيوية شبابية تناسب البراندات السريعة',
  },
];

export const ALL_EN_FONTS: FontOptionSpec[] = [
  {
    id: 'Manrope',
    label: 'Manrope (Soufra Default Geometric)',
    nameAr: 'مانروب (الخط الافتراضي)',
    nameEn: 'Manrope',
    tagAr: 'هندسي متوازن',
    tagEn: 'Crisp Hospitality Sans',
    sampleEn: 'Balanced modern clarity for menus & SaaS',
  },
  {
    id: 'Playfair Display',
    label: 'Playfair Display (Luxury Serif)',
    nameAr: 'بلايفير ديسبلاي',
    nameEn: 'Playfair Display',
    tagAr: 'سيريف فاخر',
    tagEn: 'Luxury Editorial Serif',
    sampleEn: 'Curated courses of timeless poise',
  },
  {
    id: 'Cormorant Garamond',
    label: 'Cormorant Garamond (Editorial Heritage)',
    nameAr: 'كورمورانت غاراموند',
    nameEn: 'Cormorant Garamond',
    tagAr: 'كلاسيكي راقي',
    tagEn: 'Heritage Gallery Serif',
    sampleEn: 'Fine dining heritage sculpted in detail',
  },
  {
    id: 'Plus Jakarta Sans',
    label: 'Plus Jakarta Sans (Modern Geometric)',
    nameAr: 'بلس جاكارتا سانس',
    nameEn: 'Plus Jakarta Sans',
    tagAr: 'هندسي عصري',
    tagEn: 'Modern Geometric',
    sampleEn: 'Clean lines built for contemporary dining',
  },
  {
    id: 'IBM Plex Sans',
    label: 'IBM Plex Sans (Balanced Neo-Grotesk)',
    nameAr: 'آي بي إم بليكس سانس',
    nameEn: 'IBM Plex Sans',
    tagAr: 'متوازن واحترافي',
    tagEn: 'Balanced Neo-Grotesk',
    sampleEn: 'Structured rhythm across every screen',
  },
  {
    id: 'DM Sans',
    label: 'DM Sans (Clean Minimal)',
    nameAr: 'دي إم سانس',
    nameEn: 'DM Sans',
    tagAr: 'نظيف ومباشر',
    tagEn: 'Crisp Minimal Sans',
    sampleEn: 'Minimal clarity with effortless poise',
  },
  {
    id: 'Outfit',
    label: 'Outfit (Precision Tech)',
    nameAr: 'أوتفيت',
    nameEn: 'Outfit',
    tagAr: 'تقني دقيق',
    tagEn: 'Geometric Tech',
    sampleEn: 'Bold precision for modern storefronts',
  },
  {
    id: 'Syne',
    label: 'Syne (Bold Artistic)',
    nameAr: 'ساين',
    nameEn: 'Syne',
    tagAr: 'فني عريض',
    tagEn: 'Avant-Garde Display',
    sampleEn: 'Expressive studio titles that stand out',
  },
  {
    id: 'Caveat',
    label: 'Caveat (Handcrafted Script)',
    nameAr: 'كافيات',
    nameEn: 'Caveat',
    tagAr: 'كتابة يدوية',
    tagEn: 'Handcrafted Script',
    sampleEn: 'Chef signature specials crafted daily',
  },
];

export const FONT_WEIGHT_OPTIONS: {
  value: number;
  labelAr: string;
  labelEn: string;
  forBody?: boolean;
}[] = [
  { value: 300, labelAr: 'رفيع', labelEn: 'Light', forBody: true },
  { value: 400, labelAr: 'عادي', labelEn: 'Regular', forBody: true },
  { value: 500, labelAr: 'متوسط', labelEn: 'Medium', forBody: true },
  { value: 600, labelAr: 'نصف عريض', labelEn: 'SemiBold', forBody: true },
  { value: 700, labelAr: 'عريض', labelEn: 'Bold', forBody: true },
  { value: 800, labelAr: 'سميك جداً', labelEn: 'ExtraBold', forBody: false },
];

export const TYPOGRAPHY_PERSONAS: TypographyPersonaSpec[] = [
  {
    id: 'minimal-tech',
    nameAr: 'التقني فائق الوضوح (سفرة الافتراضي)',
    nameEn: 'Precision Hospitality SaaS',
    useCaseAr: 'للمنصة الرئيسية، الكاشير، والبراندات السريعة الواضحة',
    useCaseEn: 'Platform hero, QSR menus & high-legibility interfaces',
    arHeading: 'Cairo',
    arBody: 'IBM Plex Sans Arabic',
    enHeading: 'Manrope',
    enBody: 'Plus Jakarta Sans',
    headingWeight: 800,
    bodyWeight: 500,
    sampleAr: 'منظومة تشغيل ذكية ومنيو يتحدث بلغة ضيوفك',
    sampleEn: 'Crisp digital dining engineered for speed',
  },
  {
    id: 'heritage',
    nameAr: 'الأصالة والتراث المصري',
    nameEn: 'Egyptian Heritage',
    useCaseAr: 'للمطاعم التراثية، المشويات، والموائد الشرقية',
    useCaseEn: 'Oriental grills, heritage kitchens & regional dining',
    arHeading: 'Amiri',
    arBody: 'IBM Plex Sans Arabic',
    enHeading: 'Cormorant Garamond',
    enBody: 'IBM Plex Sans',
    headingWeight: 700,
    bodyWeight: 400,
    sampleAr: 'أصالة المائدة المصرية بروح عصرية راقية',
    sampleEn: 'Culinary heritage crafted with warm poise',
  },
  {
    id: 'luxury',
    nameAr: 'الفخامة العالمية (Fine Dining)',
    nameEn: 'Global Luxury Fine Dining',
    useCaseAr: 'لمطاعم الفاين دايننج، الفنادق، وصالات الـ VIP',
    useCaseEn: 'Fine dining salons, boutique hotels & tasting menus',
    arHeading: 'Amiri',
    arBody: 'Alexandria',
    enHeading: 'Playfair Display',
    enBody: 'Plus Jakarta Sans',
    headingWeight: 700,
    bodyWeight: 400,
    sampleAr: 'قائمة تذوق استثنائية بذوق عالمي رفيع',
    sampleEn: 'Curated tasting courses of timeless elegance',
  },
  {
    id: 'modern',
    nameAr: 'الحداثة والعصرية (Architectural)',
    nameEn: 'Modern Architectural',
    useCaseAr: 'للكافيهات الحديثة، البيسترو، وسلاسل البراندات',
    useCaseEn: 'Specialty cafes, contemporary bistros & chains',
    arHeading: 'Readex Pro',
    arBody: 'IBM Plex Sans Arabic',
    enHeading: 'Plus Jakarta Sans',
    enBody: 'DM Sans',
    headingWeight: 700,
    bodyWeight: 500,
    sampleAr: 'خطوط هندسية متزنة لقراءة سريعة من الموبايل',
    sampleEn: 'Balanced geometry built for modern hospitality',
  },
  {
    id: 'handmade',
    nameAr: 'الدفء اليدوي والمخابز',
    nameEn: 'Warm Artisan & Bakery',
    useCaseAr: 'للمخابز المختصة، الحلويات، ومحامص القهوة',
    useCaseEn: 'Artisan bakeries, patisseries & coffee roasteries',
    arHeading: 'Aref Ruqaa',
    arBody: 'Cairo',
    enHeading: 'Caveat',
    enBody: 'DM Sans',
    headingWeight: 700,
    bodyWeight: 400,
    sampleAr: 'مخبوزات طازجة تُحضّر باليد يومياً بكل حب',
    sampleEn: 'Handcrafted recipes baked fresh every morning',
  },
  {
    id: 'artistic',
    nameAr: 'الجرأة الشبابية المعاصرة',
    nameEn: 'Bold Contemporary Street',
    useCaseAr: 'للسماش برجر، الفود تراك، والبراندات الشبابية',
    useCaseEn: 'Smash burgers, street food & expressive youth lounges',
    arHeading: 'Lemonada',
    arBody: 'Alexandria',
    enHeading: 'Syne',
    enBody: 'IBM Plex Sans',
    headingWeight: 800,
    bodyWeight: 500,
    sampleAr: 'نكهات جريئة وحضور بصري يلفت الأنظار فوراً',
    sampleEn: 'Bold flavour identity that commands attention',
  },
  {
    id: 'editorial',
    nameAr: 'التحريري والمجلة الذكية',
    nameEn: 'Editorial Lookbook',
    useCaseAr: 'لقوائم الحكايات، الأطباق الموسمية، وقصص الشيف',
    useCaseEn: 'Chef storybooks, seasonal lookbooks & lounges',
    arHeading: 'Cairo',
    arBody: 'Tajawal',
    enHeading: 'Playfair Display',
    enBody: 'DM Sans',
    headingWeight: 700,
    bodyWeight: 400,
    sampleAr: 'حكاية كل طبق مكتوبة بوضوح مريح للعين',
    sampleEn: 'Every seasonal plate presented with poise',
  },
  {
    id: 'gallery-classic',
    nameAr: 'صالات العرض الكلاسيكية',
    nameEn: 'Museum Plinth Classic',
    useCaseAr: 'للضيافة المعمارية الفاخرة والفعاليات الخاصة',
    useCaseEn: 'Architectural venues, galleries & private dining',
    arHeading: 'Changa',
    arBody: 'Readex Pro',
    enHeading: 'Cormorant Garamond',
    enBody: 'Plus Jakarta Sans',
    headingWeight: 700,
    bodyWeight: 400,
    sampleAr: 'حضور معماري رصين يبرز قيمة الضيافة',
    sampleEn: 'Architectural poise for signature hospitality',
  },
];

export const DEFAULT_SOUFRA_TYPOGRAPHY: TypographyConfig = {
  personaId: 'minimal-tech',
  arHeadingFont: 'Cairo',
  arBodyFont: 'IBM Plex Sans Arabic',
  enHeadingFont: 'Manrope',
  enBodyFont: 'Manrope',
  headingWeight: 800,
  bodyWeight: 500,
  headingScale: 100,
  bodyScale: 100,
};

export const DEFAULT_MENU_TYPOGRAPHY: TypographyConfig = {
  personaId: 'modern',
  arHeadingFont: 'Cairo',
  arBodyFont: 'IBM Plex Sans Arabic',
  enHeadingFont: 'Plus Jakarta Sans',
  enBodyFont: 'DM Sans',
  headingWeight: 700,
  bodyWeight: 400,
  headingScale: 100,
  bodyScale: 100,
};

export function normalizeTypographyConfig(
  raw?: Partial<TypographyConfig> | null,
  fallback: TypographyConfig = DEFAULT_SOUFRA_TYPOGRAPHY,
): TypographyConfig {
  const safeHeadingScale = Math.min(
    140,
    Math.max(80, Number(raw?.headingScale ?? fallback.headingScale) || 100),
  );
  const safeBodyScale = Math.min(
    125,
    Math.max(85, Number(raw?.bodyScale ?? fallback.bodyScale) || 100),
  );
  return {
    personaId: raw?.personaId || fallback.personaId,
    arHeadingFont: raw?.arHeadingFont || fallback.arHeadingFont,
    arBodyFont: raw?.arBodyFont || fallback.arBodyFont,
    enHeadingFont: raw?.enHeadingFont || fallback.enHeadingFont,
    enBodyFont: raw?.enBodyFont || fallback.enBodyFont,
    headingWeight: Number(raw?.headingWeight ?? fallback.headingWeight) || 700,
    bodyWeight: Number(raw?.bodyWeight ?? fallback.bodyWeight) || 400,
    headingScale: safeHeadingScale,
    bodyScale: safeBodyScale,
  };
}

export function buildBilingualFontCssVars(
  typography: TypographyConfig,
  lang: AppLang,
): CSSProperties {
  const arHeadingStack = `'${typography.arHeadingFont}', '${typography.enHeadingFont}', system-ui, sans-serif`;
  const arBodyStack = `'${typography.arBodyFont}', '${typography.enBodyFont}', system-ui, sans-serif`;
  const enHeadingStack = `'${typography.enHeadingFont}', '${typography.arHeadingFont}', system-ui, sans-serif`;
  const enBodyStack = `'${typography.enBodyFont}', '${typography.arBodyFont}', system-ui, sans-serif`;

  const isAr = lang === 'ar';
  const hScale = (typography.headingScale ?? 100) / 100;
  const bScale = (typography.bodyScale ?? 100) / 100;

  return {
    '--soufra-heading-font': isAr ? arHeadingStack : enHeadingStack,
    '--soufra-body-font': isAr ? arBodyStack : enBodyStack,
    '--soufra-heading-weight': String(typography.headingWeight ?? 700),
    '--soufra-body-weight': String(typography.bodyWeight ?? 400),
    '--soufra-heading-scale': String(hScale),
    '--soufra-body-scale': String(bScale),
    fontFamily: isAr ? arBodyStack : enBodyStack,
  } as CSSProperties;
}
