export const CANONICAL_ORIGIN = 'https://saas.tygos.workers.dev';

export interface RouteSeoMeta {
  title: string;
  description: string;
  imageUrl: string;
  canonicalUrl: string;
}

interface UnitSeoSpec {
  unitId: string;
  titleAr: string;
  titleEn: string;
  signupTitleAr: string;
  signupTitleEn: string;
  descAr: string;
  descEn: string;
  imagePath: string;
}

const UNIT_SEO_MAP: Record<string, UnitSeoSpec> = {
  soufra: {
    unitId: 'soufra',
    titleAr: 'سفرة كيو آر (Soufra QR) | المنيو التفاعلي وطلبات الطاولات — TYGOS',
    titleEn: 'Soufra QR | Interactive QR Menu & Table Ordering — TYGOS',
    signupTitleAr: 'سجّل منشأتك في سفرة كيو آر مجاناً الآن — TYGOS',
    signupTitleEn: 'Start Free Trial: Soufra QR Menu & Ordering — TYGOS',
    descAr:
      'أكثر من 45 تصميماً تفاعلياً للمنيو، تقسيم الشيك بين ضيوف الطاولة، طلبات واتساب مجانية بدون عمولات، ومساعد سنفور الشطور.',
    descEn:
      '45+ interactive & 3D menu themes, split-table guest checks, zero-fee WhatsApp orders, and Sanfor guest assistant.',
    imagePath: '/assets/aistudio/soufra_QR_logo_218efa08.png',
  },
  'soufra-qr': {
    unitId: 'soufra',
    titleAr: 'سفرة كيو آر (Soufra QR) | المنيو التفاعلي وطلبات الطاولات — TYGOS',
    titleEn: 'Soufra QR | Interactive QR Menu & Table Ordering — TYGOS',
    signupTitleAr: 'سجّل منشأتك في سفرة كيو آر مجاناً الآن — TYGOS',
    signupTitleEn: 'Start Free Trial: Soufra QR Menu & Ordering — TYGOS',
    descAr:
      'أكثر من 45 تصميماً تفاعلياً للمنيو، تقسيم الشيك بين ضيوف الطاولة، طلبات واتساب مجانية بدون عمولات، ومساعد سنفور الشطور.',
    descEn:
      '45+ interactive & 3D menu themes, split-table guest checks, zero-fee WhatsApp orders, and Sanfor guest assistant.',
    imagePath: '/assets/aistudio/soufra_QR_logo_218efa08.png',
  },
  salaty: {
    unitId: 'salaty',
    titleAr: 'صالتي (Salaty POS) | الكاشير وخريطة الطاولات وشاشات المطبخ KDS — TYGOS',
    titleEn: 'Salaty POS | Cashier, Live Floor Plan & Kitchen KDS — TYGOS',
    signupTitleAr: 'سجّل منشأتك في صالتي POS مجاناً الآن — TYGOS',
    signupTitleEn: 'Start Free Trial: Salaty POS & Floor — TYGOS',
    descAr:
      'نقطة بيع سريعة للكاشير، خريطة طاولات حية، شاشات الكابتن والهوست، وشاشات مطبخ KDS بأربعة أعمدة وعدّ فئات الدرج.',
    descEn:
      'Multi-skin touch POS cashier, live dining floor plan, Captain/Host views, 4-column KDS & cash drawer counting.',
    imagePath: '/assets/og/og-salaty.jpg',
  },
  taklefy: {
    unitId: 'taklefy',
    titleAr: 'تكاليفي (Taklefy) | المخزون والوصفات والتكلفة الحقيقية — TYGOS',
    titleEn: 'Taklefy | Inventory, Purchasing, Recipes & True Cost — TYGOS',
    signupTitleAr: 'سجّل منشأتك في تكاليفي للمخزون والتكلفة مجاناً — TYGOS',
    signupTitleEn: 'Start Free Trial: Taklefy Stock & Cost Control — TYGOS',
    descAr:
      'وصفات معيارية بحساب التكلفة الحقيقية للوجبة، خصم فوري من المخزون مع المبيعات، تحليل الهدر والانحراف ومحاكي الأسعار.',
    descEn:
      'True product cost BOM recipes, auto POS stock depletion, supplier POs, variance diagnostics & profit simulator.',
    imagePath: '/assets/og/og-taklefy.jpg',
  },
  hesabaty: {
    unitId: 'hesabaty',
    titleAr: 'حساباتي (Hesabaty) | المحاسبة والقيود الآلية والضرائب — TYGOS',
    titleEn: 'Hesabaty | Automated Double-Entry Accounting & VAT — TYGOS',
    signupTitleAr: 'سجّل منشأتك في حساباتي للمالية والضرائب مجاناً — TYGOS',
    signupTitleEn: 'Start Free Trial: Hesabaty Hospitality Finance — TYGOS',
    descAr:
      'شجرة حسابات، قيود يومية تلقائية من المبيعات والمشتريات والرواتب، خزائن وبنوك، صافي ضريبة القيمة المضافة وقائمة الدخل.',
    descEn:
      'Chart of Accounts, auto journals from POS/PO/Payroll, cash safes, cost centers, Net VAT & live P&L reports.',
    imagePath: '/assets/og/og-hesabaty.jpg',
  },
  fareeqy: {
    unitId: 'fareeqy',
    titleAr: 'فريقي (Fareeqy HR) | الموارد البشرية والورديات والرواتب — TYGOS',
    titleEn: 'Fareeqy HR | Staff Shifts, Direct Labor & Payroll — TYGOS',
    signupTitleAr: 'سجّل منشأتك في فريقي للموارد البشرية مجاناً — TYGOS',
    signupTitleEn: 'Start Free Trial: Fareeqy Workforce & Payroll — TYGOS',
    descAr:
      'فصل العمالة المباشرة عن الإدارية، جداول الشفتات والحضور، السلف وحصة الخدمة، واعتماد الرواتب بترحيل آلي للمحاسبة.',
    descEn:
      'Direct vs Indirect labor separation, roster shifts, advances & payroll run synced directly to Hesabaty.',
    imagePath: '/assets/og/og-fareeqy.jpg',
  },
  amelai: {
    unitId: 'amelai',
    titleAr: 'عملائي (Amelai CRM) | ولاء الضيوف وحملات الواتساب — TYGOS',
    titleEn: 'Amelai CRM | Guest Loyalty Tiers, Coupons & Retention — TYGOS',
    signupTitleAr: 'سجّل منشأتك في عملائي للولاء والـ CRM مجاناً — TYGOS',
    signupTitleEn: 'Start Free Trial: Amelai Guest CRM & Loyalty — TYGOS',
    descAr:
      'ملف موحد لكل ضيف يربط سفرة وصالتي برقم الهاتف، مستويات ولاء VIP، كوبونات خصم وتنبيهات أعياد الميلاد.',
    descEn:
      'Unified guest CRM merging QR & POS orders, Platinum/Gold/Silver points tiers, promo coupons & retention campaigns.',
    imagePath: '/assets/og/og-amelai.jpg',
  },
  kayan: {
    unitId: 'kayan',
    titleAr: 'كيان (Kayan ERP) | الإدارة المركزية للفروع والمخازن — TYGOS',
    titleEn: 'Kayan ERP | Multi-Branch Enterprise Operations Hub — TYGOS',
    signupTitleAr: 'سجّل منشأتك في باقة كيان ERP الشاملة مجاناً — TYGOS',
    signupTitleEn: 'Start Free Trial: Kayan Full Enterprise ERP — TYGOS',
    descAr:
      'توحيد سفرة وصالتي وتكاليفي وحساباتي وفريقي وعملائي في منظومة ERP واحدة عبر كل الفروع بدون ازدواجية إدخال.',
    descEn:
      'All-in-one hospitality ERP connecting all outlets, central warehouses, menus, finance & CRM with zero re-entry.',
    imagePath: '/assets/aistudio/Tygos_program_logo_5b286131.png',
  },
  alqayed: {
    unitId: 'alqayed',
    titleAr: 'القائد (Al Qayed BI) | لوحة الملاك والذكاء الإداري — TYGOS',
    titleEn: 'Al Qayed BI | Executive Owner Intelligence & Diagnostics — TYGOS',
    signupTitleAr: 'سجّل منشأتك في لوحة القائد BI مجاناً الآن — TYGOS',
    signupTitleEn: 'Start Free Trial: Al Qayed Executive BI — TYGOS',
    descAr:
      'مؤشرات الربحية العليا، محرك الـ 9 أسئلة التشخيصية للأرباح والهدر، ترتيب الفروع، ومساعد تيجو الذكي للإدارة العليا.',
    descEn:
      'Executive P&L cockpit, 9-scenario margin & stock variance diagnostics, branch rankings & Tigo AI insights.',
    imagePath: '/assets/og/og-alqayed.jpg',
  },
};

export function toAbsoluteMediaUrl(rawUrl: string, origin = CANONICAL_ORIGIN): string {
  const base = (origin || CANONICAL_ORIGIN).replace(/\/+$/, '');
  const clean = (rawUrl || '').trim();
  if (!clean || clean.startsWith('data:')) {
    return `${base}/assets/aistudio/Tygos_program_logo_5b286131.png`;
  }
  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    return clean;
  }
  return `${base}${clean.startsWith('/') ? '' : '/'}${clean}`;
}

export function getRouteSeoMeta(
  pathname: string,
  origin = CANONICAL_ORIGIN,
  lang: 'ar' | 'en' = 'ar',
  customOverride?: Partial<RouteSeoMeta>,
): RouteSeoMeta {
  const base = (origin || CANONICAL_ORIGIN).replace(/\/+$/, '');
  const cleanPath = (pathname || '/').split('?')[0].split('#')[0] || '/';
  const normalizedPath = cleanPath === '/' ? '/' : cleanPath.replace(/\/+$/, '');
  const isEn = lang === 'en';

  let meta: RouteSeoMeta = {
    title: isEn
      ? 'TYGOS — Connected Hospitality OS for Restaurants, Cafes & Resorts'
      : 'TYGOS (تايجوس) — منظومة إدارة المطاعم والكافيهات والقرى السياحية',
    description: isEn
      ? '8 connected modules in one account: Soufra QR Menu, Salaty POS, Taklefy Stock, Hesabaty Finance, Fareeqy HR, Amelai CRM, Kayan ERP & Al Qayed BI.'
      : 'منظومة TYGOS (تايجوس) المعيارية: سفرة كيو آر، صالتي للكاشير والصالة، تكاليفي، حساباتي، فريقي، عملائي، كيان، والقائد BI بحساب واحد.',
    imageUrl: toAbsoluteMediaUrl('/assets/aistudio/Tygos_program_logo_5b286131.png', base),
    canonicalUrl: `${base}${normalizedPath}`,
  };

  if (normalizedPath.toLowerCase() === '/soufra-qr') {
    const u = UNIT_SEO_MAP['soufra-qr'];
    meta = {
      title: isEn ? u.titleEn : u.titleAr,
      description: isEn ? u.descEn : u.descAr,
      imageUrl: toAbsoluteMediaUrl(u.imagePath, base),
      canonicalUrl: `${base}/soufra-qr`,
    };
  } else if (/^\/u\/([^/]+)(\/signup)?$/i.test(normalizedPath)) {
    const match = normalizedPath.match(/^\/u\/([^/]+)(\/signup)?$/i);
    const key = (match?.[1] || '').toLowerCase();
    const isSignup = Boolean(match?.[2]);
    const spec = UNIT_SEO_MAP[key];
    if (spec) {
      meta = {
        title: isSignup
          ? isEn
            ? spec.signupTitleEn
            : spec.signupTitleAr
          : isEn
            ? spec.titleEn
            : spec.titleAr,
        description: isEn ? spec.descEn : spec.descAr,
        imageUrl: toAbsoluteMediaUrl(spec.imagePath, base),
        canonicalUrl: `${base}${normalizedPath}`,
      };
    }
  } else if (/^\/m\/([^/]+)/i.test(normalizedPath)) {
    const match = normalizedPath.match(/^\/m\/([^/]+)/i);
    let slug = match?.[1] || '';
    try {
      slug = decodeURIComponent(slug);
    } catch {
      // keep raw
    }
    meta = {
      title: isEn
        ? `${slug} — Digital Menu | Soufra QR by TYGOS`
        : `منيو ${slug} الإلكتروني | سفرة كيو آر — TYGOS`,
      description: isEn
        ? 'Browse dishes, customize modifiers, split table checks and order instantly via Soufra QR & TYGOS.'
        : 'تصفّح الأصناف والعروض، خصّص طلبك واطلب مباشرة من طاولتك عبر سفرة كيو آر من تايجوس (TYGOS).',
      imageUrl: toAbsoluteMediaUrl('/assets/aistudio/soufra_QR_logo_218efa08.png', base),
      canonicalUrl: `${base}${normalizedPath}`,
    };
  } else if (/^\/portal\/([^/]+)/i.test(normalizedPath)) {
    const match = normalizedPath.match(/^\/portal\/([^/]+)/i);
    let code = match?.[1] || '';
    try {
      code = decodeURIComponent(code);
    } catch {
      // keep raw
    }
    meta = {
      title: isEn
        ? `Staff Portal (${code}) — TYGOS`
        : `بوابة دخول الموظفين (${code}) — منظومة TYGOS`,
      description: isEn
        ? 'Direct staff workspace access for Cashier, Captain, Host & Kitchen Display screens.'
        : 'دخول مباشر لفريق العمل: شاشات الكاشير، الكابتن، الهوست والمطبخ KDS على منظومة تايجوس.',
      imageUrl: toAbsoluteMediaUrl('/assets/aistudio/Tygos_icon_9e90f87f.png', base),
      canonicalUrl: `${base}${normalizedPath}`,
    };
  } else if (normalizedPath.toLowerCase() === '/login') {
    meta = {
      title: isEn ? 'Sign In — TYGOS Hospitality OS' : 'دخول أصحاب المنشآت — منظومة TYGOS',
      description: isEn
        ? 'Access your TYGOS restaurant, cafe or resort dashboard across all active modules.'
        : 'سجّل الدخول لإدارة منشأتك وفروعك وباقاتك المترابطة في منظومة تايجوس (TYGOS).',
      imageUrl: toAbsoluteMediaUrl('/assets/aistudio/Tygos_icon_9e90f87f.png', base),
      canonicalUrl: `${base}/login`,
    };
  } else if (normalizedPath.toLowerCase() === '/signup') {
    meta = {
      title: isEn ? 'Register Establishment Free — TYGOS' : 'تسجيل منشأة جديدة مجاناً — منظومة TYGOS',
      description: isEn
        ? 'Create your establishment account on TYGOS free for a limited time and activate any package.'
        : 'أنشئ حساب منشأتك مجاناً لفترة محدودة وفعّل أي باقة من منظومة تايجوس (TYGOS) بدون تعقيد.',
      imageUrl: toAbsoluteMediaUrl('/assets/aistudio/Tygos_program_logo_5b286131.png', base),
      canonicalUrl: `${base}/signup`,
    };
  }

  if (customOverride) {
    meta = {
      title: customOverride.title || meta.title,
      description: customOverride.description || meta.description,
      imageUrl: customOverride.imageUrl
        ? toAbsoluteMediaUrl(customOverride.imageUrl, base)
        : meta.imageUrl,
      canonicalUrl: customOverride.canonicalUrl || meta.canonicalUrl,
    };
  }

  return meta;
}

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function replaceOrInsertMeta(
  html: string,
  attrType: 'name' | 'property',
  attrValue: string,
  content: string,
): string {
  const escaped = escapeHtmlAttr(content);
  const tagRegex = new RegExp(
    `<meta\\b[^>]*${attrType}=["']${attrValue}["'][^>]*>`,
    'is',
  );
  const replacement = `<meta ${attrType}="${attrValue}" content="${escaped}" />`;
  if (tagRegex.test(html)) {
    return html.replace(tagRegex, replacement);
  }
  return html.replace('</head>', `    ${replacement}\n  </head>`);
}

export function injectOgMetaIntoHtml(
  html: string,
  pathname: string,
  origin = CANONICAL_ORIGIN,
  customOverride?: Partial<RouteSeoMeta>,
): string {
  const meta = getRouteSeoMeta(pathname, origin, 'ar', customOverride);
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeUrl = escapeHtmlAttr(meta.canonicalUrl);

  let next = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  next = replaceOrInsertMeta(next, 'name', 'description', meta.description);
  next = replaceOrInsertMeta(next, 'property', 'og:site_name', 'TYGOS | تايجوس');
  next = replaceOrInsertMeta(next, 'property', 'og:title', meta.title);
  next = replaceOrInsertMeta(next, 'property', 'og:description', meta.description);
  next = replaceOrInsertMeta(next, 'property', 'og:url', meta.canonicalUrl);
  next = replaceOrInsertMeta(next, 'property', 'og:image', meta.imageUrl);
  next = replaceOrInsertMeta(next, 'property', 'og:image:width', '1280');
  next = replaceOrInsertMeta(next, 'property', 'og:image:height', '720');
  next = replaceOrInsertMeta(next, 'name', 'twitter:title', meta.title);
  next = replaceOrInsertMeta(next, 'name', 'twitter:description', meta.description);
  next = replaceOrInsertMeta(next, 'name', 'twitter:image', meta.imageUrl);

  if (/<link\b[^>]*rel=["']canonical["'][^>]*>/i.test(next)) {
    next = next.replace(
      /<link\b[^>]*rel=["']canonical["'][^>]*>/i,
      `<link rel="canonical" href="${safeUrl}" />`,
    );
  } else {
    next = next.replace('</head>', `    <link rel="canonical" href="${safeUrl}" />\n  </head>`);
  }

  return next;
}
