import type { MainRoute } from '../components/TopNav';
import type { DashboardTab } from '../components/dashboard/RestaurantDashboard';
import type {
  AppLang,
  Category,
  CustomerProfile,
  DrawerExpense,
  Hall,
  LandingCustomSection,
  LandingOfferBanner,
  LandingSplashPromoConfig,
  MenuItem,
  MenuOffer,
  Order,
  PrepStation,
  Restaurant,
  RestaurantPromoCode,
  RestaurantTable,
  SanforKnowledgeItem,
  SanforKnowledgeScope,
  ServiceCall,
  StaffMember,
  WorkShiftRecord,
} from '../types/soufra';

export type SanforContextMode =
  | 'landing'
  | 'menu'
  | 'superadmin'
  | 'kds'
  | 'cashier'
  | 'captain'
  | 'host'
  | 'owner';

export interface SanforQuickReply {
  label: string;
  query: string;
}

export interface SanforReply {
  text: string;
  quickReplies: SanforQuickReply[];
  capturedVisitorName?: string;
  matchedKbId?: string;
  alertCount?: number;
}

export interface SanforBrainInput {
  lang: AppLang;
  route: MainRoute;
  dashboardTab: DashboardTab;
  isAuthenticated: boolean;
  isSuperAdmin: boolean;
  activeStaffUser: StaffMember | null;
  activeRestaurant: Restaurant;
  restaurantsCount: number;
  categories: Category[];
  menuItems: MenuItem[];
  orders: Order[];
  tables: RestaurantTable[];
  halls: Hall[];
  staff: StaffMember[];
  stations: PrepStation[];
  shifts: WorkShiftRecord[];
  drawerExpenses: DrawerExpense[];
  customers: CustomerProfile[];
  serviceCalls: ServiceCall[];
  menuOffers: MenuOffer[];
  restaurantPromos: RestaurantPromoCode[];
  sanforKnowledge: SanforKnowledgeItem[];
  showLandingOffers?: boolean;
  landingOffers?: LandingOfferBanner[];
  landingSplashOffer?: LandingSplashPromoConfig;
  heroMediaMode?: string;
  landingCustomSections?: LandingCustomSection[];
  visitorName?: string;
  expectingName?: boolean;
}

const VISITOR_COOKIE_KEY = 'soufra_sanfor_visitor_name';

export function getSanforVisitorName(): string {
  if (typeof window === 'undefined') return '';
  try {
    const cookieMatch = document.cookie.match(
      new RegExp(`(?:^|; )${VISITOR_COOKIE_KEY}=([^;]*)`),
    );
    if (cookieMatch && cookieMatch[1]) {
      const decoded = decodeURIComponent(cookieMatch[1]).trim();
      if (decoded) return decoded;
    }
  } catch {
    // ignore cookie errors
  }
  try {
    return (localStorage.getItem(VISITOR_COOKIE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setSanforVisitorName(rawName: string): string {
  const clean = rawName.replace(/[<>"';]/g, '').trim().slice(0, 40);
  if (!clean || typeof window === 'undefined') return '';
  try {
    document.cookie = `${VISITOR_COOKIE_KEY}=${encodeURIComponent(clean)}; max-age=31536000; path=/; SameSite=Lax`;
  } catch {
    // ignore cookie errors
  }
  try {
    localStorage.setItem(VISITOR_COOKIE_KEY, clean);
  } catch {
    // ignore storage errors
  }
  return clean;
}

export function clearSanforVisitorName(): void {
  if (typeof window === 'undefined') return;
  try {
    document.cookie = `${VISITOR_COOKIE_KEY}=; max-age=0; path=/; SameSite=Lax`;
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(VISITOR_COOKIE_KEY);
  } catch {
    // ignore
  }
}

export function normalizeFuzzyText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/(.)\1{2,}/g, '$1$1')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeFuzzy(text: string): string[] {
  const norm = normalizeFuzzyText(text);
  if (!norm) return [];
  return norm.split(' ').filter((t) => t.length >= 2);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[b.length];
}

function tokenFuzzyMatches(queryToken: string, keyword: string): boolean {
  const qt = normalizeFuzzyText(queryToken);
  const kw = normalizeFuzzyText(keyword);
  if (!qt || !kw) return false;
  if (qt === kw) return true;
  if (qt.length >= 3 && kw.length >= 3 && (qt.includes(kw) || kw.includes(qt))) return true;
  const maxDist = Math.min(qt.length, kw.length) >= 5 ? 2 : Math.min(qt.length, kw.length) >= 3 ? 1 : 0;
  if (maxDist === 0) return false;
  return levenshtein(qt, kw) <= maxDist;
}

export function matchesAnyIntent(query: string, keywords: string[]): boolean {
  const normQuery = normalizeFuzzyText(query);
  if (!normQuery) return false;
  const queryTokens = tokenizeFuzzy(query);
  for (const rawKw of keywords) {
    const kw = normalizeFuzzyText(rawKw);
    if (!kw) continue;
    if (normQuery.includes(kw)) return true;
    const kwTokens = kw.split(' ');
    if (kwTokens.length === 1) {
      if (queryTokens.some((qt) => tokenFuzzyMatches(qt, kw))) return true;
    } else if (kwTokens.every((kt) => queryTokens.some((qt) => tokenFuzzyMatches(qt, kt)))) {
      return true;
    }
  }
  return false;
}

const NAME_STOPWORDS = new Set(
  [
    'عايز',
    'عاوزه',
    'ممكن',
    'بسال',
    'اسال',
    'اشوف',
    'محتاج',
    'جاي',
    'هنا',
    'تمام',
    'اهلا',
    'سلام',
    'السلام',
    'صباح',
    'مساء',
    'شكرا',
    'طيب',
    'ماشي',
    'الكاشير',
    'المطبخ',
    'المنيو',
    'الاسعار',
    'الباقات',
    'مشروب',
    'مشروبات',
    'اكل',
    'عرض',
    'عروض',
    'شوربه',
    'سلطه',
    'تشكيله',
    'قهوه',
    'شاي',
    'here',
    'looking',
    'asking',
    'want',
    'need',
    'hello',
    'hi',
    'hey',
    'menu',
    'price',
    'pricing',
    'cashier',
    'kitchen',
    'drinks',
    'food',
    'offers',
    'yes',
    'no',
  ].map(normalizeFuzzyText),
);

export function extractVisitorNameFromText(text: string, expectingName = false): string | null {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 48) return null;

  const patterns = [
    /(?:اسمي|ناديني|معاك|انا اسمي|أنا اسمي|اسمي هو)\s+([^\d,.!؟?\n]{2,28})/i,
    /(?:my name is|call me|i am|i'm|im|this is)\s+([a-zA-Z\u0600-\u06FF\s]{2,28})/i,
    /^انا\s+([^\d,.!؟?\n]{2,22})$/i,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m && m[1]) {
      const candidate = m[1]
        .replace(/^(الأستاذ|الاستاذ|استاذ|دكتور|المهندس|كابتن|mr|ms|mrs|dr)\.?\s+/i, '')
        .split(/\s+/)
        .slice(0, 2)
        .join(' ')
        .trim();
      if (candidate.length >= 2 && !NAME_STOPWORDS.has(normalizeFuzzyText(candidate))) {
        return candidate;
      }
    }
  }

  if (expectingName) {
    const words = trimmed.replace(/[؟?!.,،]/g, '').trim().split(/\s+/);
    if (words.length >= 1 && words.length <= 2 && !/\d/.test(trimmed)) {
      const joined = words.join(' ');
      if (joined.length >= 2 && joined.length <= 24 && !NAME_STOPWORDS.has(normalizeFuzzyText(joined))) {
        return joined;
      }
    }
  }

  return null;
}

export function detectSanforContextMode(input: SanforBrainInput): SanforContextMode {
  if (input.route === 'landing') return 'landing';
  if (input.route === 'menu') return 'menu';
  if (input.route === 'superadmin' && input.isSuperAdmin) return 'superadmin';
  if (input.route === 'kds') return 'kds';

  // Route is 'admin'
  const staffUser = input.activeStaffUser;
  if (staffUser) {
    if (staffUser.role === 'cashier') return 'cashier';
    if (staffUser.role === 'captain') return 'captain';
    if (staffUser.role === 'host') return 'host';
    if (['kitchen', 'bar', 'pastry', 'station_staff'].includes(staffUser.role)) return 'kds';
    if (['owner', 'general_manager', 'manager', 'branch_manager', 'accountant', 'hall_manager'].includes(staffUser.role)) {
      if (input.dashboardTab === 'cashier_pos') return 'cashier';
      if (input.dashboardTab === 'captain_floor') return 'captain';
      if (input.dashboardTab === 'host_floor') return 'host';
      return 'owner';
    }
  }

  if (input.dashboardTab === 'cashier_pos') return 'cashier';
  if (input.dashboardTab === 'captain_floor') return 'captain';
  if (input.dashboardTab === 'host_floor') return 'host';
  return 'owner';
}

export function getSanforScopeLabel(mode: SanforContextMode, lang: AppLang): string {
  const isEn = lang === 'en';
  switch (mode) {
    case 'landing':
      return isEn ? 'Platform Guide' : 'دليل المنصة';
    case 'menu':
      return isEn ? 'Guest Menu Guide' : 'مرشد المنيو للضيف';
    case 'superadmin':
      return isEn ? 'Super Admin Brain' : 'إدارة السوبر أدمن';
    case 'kds':
      return isEn ? 'Kitchen KDS Scope' : 'نطاق شاشة المطبخ';
    case 'cashier':
      return isEn ? 'Cashier & Drawer Scope' : 'نطاق الكاشير والدرج';
    case 'captain':
      return isEn ? 'Captain Floor Scope' : 'نطاق شاشة الكابتن';
    case 'host':
      return isEn ? 'Host Reception Scope' : 'نطاق الهوست والاستقبال';
    case 'owner':
      return isEn ? 'Owner & Analytics Scope' : 'نطاق الإدارة والتحليلات';
  }
}

function getAllowedKbScope(mode: SanforContextMode): SanforKnowledgeScope {
  if (mode === 'landing') return 'landing';
  if (mode === 'menu') return 'menu';
  return 'dashboard';
}

function findMatchingKnowledgeItem(
  query: string,
  mode: SanforContextMode,
  kb: SanforKnowledgeItem[],
): SanforKnowledgeItem | null {
  const allowedScope = getAllowedKbScope(mode);
  const candidates = kb.filter(
    (item) => item.isActive && (item.scope === 'all' || item.scope === allowedScope),
  );
  if (candidates.length === 0) return null;

  const qTokens = tokenizeFuzzy(query);
  let best: { item: SanforKnowledgeItem; score: number } | null = null;

  for (const item of candidates) {
    let score = 0;
    const kwList = [...item.keywords, ...tokenizeFuzzy(item.questionAr), ...tokenizeFuzzy(item.questionEn)];
    const normQuery = normalizeFuzzyText(query);

    for (const kw of item.keywords) {
      const nkw = normalizeFuzzyText(kw);
      if (!nkw) continue;
      if (normQuery.includes(nkw)) score += 4;
      else if (qTokens.some((qt) => tokenFuzzyMatches(qt, nkw))) score += 2.5;
    }

    const qWords = new Set([...tokenizeFuzzy(item.questionAr), ...tokenizeFuzzy(item.questionEn)]);
    for (const qt of qTokens) {
      if (qt.length < 3) continue;
      for (const qw of qWords) {
        if (tokenFuzzyMatches(qt, qw)) {
          score += 1.2;
          break;
        }
      }
    }

    if (normalizeFuzzyText(item.questionAr) === normQuery || normalizeFuzzyText(item.questionEn) === normQuery) {
      score += 10;
    }

    if (score >= 2.5 && (!best || score > best.score)) {
      best = { item, score };
    }
    void kwList;
  }

  return best ? best.item : null;
}

function getActorDisplayName(input: SanforBrainInput): string {
  if (input.activeStaffUser?.name) return input.activeStaffUser.name;
  if (input.visitorName) return input.visitorName;
  if (input.isSuperAdmin) return input.lang === 'en' ? 'Boss' : 'المدير العام';
  return '';
}

function getOverdueOpenChecks(orders: Order[], minMinutes = 10): Array<{ order: Order; minutes: number }> {
  const now = Date.now();
  return orders
    .filter((o) => o.status === 'pending' || o.status === 'preparing')
    .map((order) => {
      const minutes = Math.max(0, Math.floor((now - new Date(order.createdAt).getTime()) / 60000));
      return { order, minutes };
    })
    .filter((x) => x.minutes >= minMinutes)
    .sort((a, b) => b.minutes - a.minutes);
}

function getVisibleGuestMenuItems(input: SanforBrainInput): MenuItem[] {
  const branchId = input.activeRestaurant.activeBranchId;
  return input.menuItems.filter((item) => {
    if (!item.isAvailable || item.isHidden) return false;
    if (branchId && Array.isArray(item.disabledBranchIds) && item.disabledBranchIds.includes(branchId)) {
      return false;
    }
    return true;
  });
}

function isSameDay(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export function getSanforAlertCount(input: SanforBrainInput): number {
  const mode = detectSanforContextMode(input);
  if (mode === 'cashier' || mode === 'owner') {
    const overdueChecks = getOverdueOpenChecks(input.orders, 10).length;
    const pendingBills = input.serviceCalls.filter(
      (c) => c.status === 'pending' && (c.callType === 'request_bill_cash' || c.callType === 'request_bill_card'),
    ).length;
    return overdueChecks + pendingBills;
  }
  if (mode === 'captain') {
    const calls = input.serviceCalls.filter((c) => c.status === 'pending').length;
    const ready = input.orders.reduce(
      (sum, o) => sum + o.items.filter((it) => it.prepState === 'ready').length,
      0,
    );
    return calls + ready;
  }
  if (mode === 'kds') {
    const allowed = new Set(input.activeStaffUser?.allowedStations || []);
    return input.orders.reduce(
      (sum, o) =>
        sum +
        (o.status === 'pending' || o.status === 'preparing'
          ? o.items.filter(
              (it) =>
                (allowed.size === 0 || allowed.has(it.stationKey)) &&
                (it.prepState === 'pending' || it.prepState === 'preparing'),
            ).length
          : 0),
      0,
    );
  }
  if (mode === 'menu') {
    const activeOffers = input.menuOffers.filter((o) => o.isActive).length;
    const activePromos = input.restaurantPromos.filter((p) => p.isActive).length;
    return activeOffers + activePromos > 0 ? 1 : 0;
  }
  return 0;
}

export function generateSanforGreeting(input: SanforBrainInput): SanforReply {
  const isEn = input.lang === 'en';
  const mode = detectSanforContextMode(input);
  const actor = getActorDisplayName(input);
  const currency = input.activeRestaurant.currency || 'EGP';
  const restName = isEn ? input.activeRestaurant.nameEn : input.activeRestaurant.nameAr;

  if (mode === 'landing') {
    if (actor) {
      return {
        text: isEn
          ? `Hey ${actor}! I'm Sanfor El-Shatoor, your smart Soufra QR companion. Ask me anything about POS, Kitchen KDS, QR Themes, or launching your venue in minutes!`
          : `أهلاً بيك يا ${actor} نورتني! أنا سنفور الشطور، مساعدك في منصة سفرة QR. اسألني عن أي حاجة: الكاشير، الكابتن، شاشات المطبخ، ثيمات المنيو، أو الباقات والبدء الفوري!`,
        quickReplies: isEn
          ? [
              { label: 'How do I start?', query: 'How do I register my restaurant?' },
              { label: 'Cashier & Kitchen KDS', query: 'Explain Cashier and Kitchen screens' },
              { label: '15 Themes & PDF Menu', query: 'Tell me about Menu Themes and WhatsApp' },
              { label: 'Pricing & Commissions', query: 'What are the pricing and WhatsApp fees?' },
            ]
          : [
              { label: 'إزاي أبدأ بمطعمي؟', query: 'إزاي أبدأ وأسجل مطعمي؟' },
              { label: 'الكاشير وشاشات المطبخ', query: 'احكيلي عن شاشة الكاشير والمطبخ' },
              { label: '١٥ ثيم ومنيو الجدعنة PDF', query: 'قولي عن ثيمات المنيو والواتساب' },
              { label: 'الأسعار والعمولات', query: 'الأسعار والباقات كام؟' },
            ],
      };
    }

    return {
      text: isEn
        ? `Hey there! I'm Sanfor El-Shatoor, your smart Soufra QR assistant. Before we dive in, what should I call you?`
        : `أهلاً وسهلاً يا فندم! أنا سنفور الشطور، مساعدك الذكي في سفرة QR. قبل ما نبدأ نتكلم عن النظام، أتشرف باسم حضرتك إيه عشان نبقى صحاب؟`,
      quickReplies: isEn
        ? [
            { label: 'Explore Features', query: 'What features does Soufra QR offer?' },
            { label: 'Cashier & Staff Roles', query: 'Explain Cashier, Captain, and Staff roles' },
            { label: 'Pricing & Free Trial', query: 'What is the pricing and free trial?' },
          ]
        : [
            { label: 'إيه مميزات سفرة QR؟', query: 'إيه مميزات برنامج سفرة QR؟' },
            { label: 'الكاشير وتوزيع الموظفين', query: 'ازاي شاشة الكاشير والكابتن شغالة؟' },
            { label: 'الأسعار والتجربة المجانية', query: 'إيه الأسعار والباقات؟' },
          ],
    };
  }

  if (mode === 'menu') {
    const activeOffers = input.menuOffers.filter((o) => o.isActive);
    const activePromos = input.restaurantPromos.filter((p) => p.isActive);
    const promoHintAr =
      activePromos.length > 0
        ? `وعلى فكرة، مطعم ${restName} عامل كود خصم شغال دلوقتي (${activePromos[0].code})! `
        : activeOffers.length > 0
          ? `وبقولك إيه، مطعم ${restName} عنده عرض حلو شغال دلوقتي (${activeOffers[0].titleAr})! `
          : '';
    const promoHintEn =
      activePromos.length > 0
        ? `By the way, ${restName} has an active promo code right now (${activePromos[0].code})! `
        : activeOffers.length > 0
          ? `Heads up — ${restName} has an active offer running right now (${activeOffers[0].titleEn})! `
          : '';

    return {
      text: isEn
        ? `Welcome${actor ? `, ${actor}` : ''} to ${restName}! I'm Sanfor El-Shatoor. ${promoHintEn}Tell me what mood you're in — hot/cold drinks, grills, salads, soups — or let me build you a custom combo!`
        : `أهلاً بيك${actor ? ` يا ${actor}` : ''} في ${restName}! أنا سنفور الشطور تحت أمرك. ${promoHintAr}قولي مزاجك في إيه النهاردة — مشروبات ساخنة ولا باردة، مشويات، سلطات، شوربة — ولا تحب أعملك تشكيلة على مزاجي؟`,
      quickReplies: isEn
        ? [
            { label: 'Build a Chef Combo', query: 'Build me a combo on your taste' },
            { label: 'Active Offers & Promos', query: 'Show active offers and promo codes' },
            { label: 'Hot Drinks', query: 'Suggest hot drinks' },
            { label: 'Cold Drinks', query: 'Suggest cold drinks' },
            { label: 'Salads & Soups', query: 'Suggest salads or soups' },
          ]
        : [
            { label: 'اعمل لي تشكيلة على مزاجك', query: 'اعمل لي تشكيلة أكل وشرب على مزاجك' },
            { label: 'عروض وكود خصم النهاردة', query: 'إيه العروض وكود الخصم المتاح؟' },
            { label: 'مشروبات ساخنة', query: 'اقترحلي مشروب ساخن' },
            { label: 'مشروبات باردة', query: 'عايز مشروب بارد منعش' },
            { label: 'سلطات وشوربة', query: 'إيه السلطات والشوربة الموجودة؟' },
          ],
      alertCount: getSanforAlertCount(input),
    };
  }

  if (mode === 'cashier') {
    const overdue = getOverdueOpenChecks(input.orders, 10);
    const pendingBills = input.serviceCalls.filter(
      (c) => c.status === 'pending' && (c.callType === 'request_bill_cash' || c.callType === 'request_bill_card'),
    );
    const openShift = input.shifts.find((s) => s.status === 'open');
    const nameCall = actor || (isEn ? 'Cashier' : 'معلم');

    let alertLineAr = 'الدنيا تمام ومفيش شيكات متأخرة أكتر من ١٠ دقايق حالياً.';
    let alertLineEn = 'All clear — no open checks idle over 10 minutes right now.';
    if (overdue.length > 0) {
      const top = overdue[0];
      const tblLabel = top.order.tableNumber ? `ترابيزة #${top.order.tableNumber}` : `أوردر #${top.order.orderNumber}`;
      alertLineAr = `إيه يا عم ${nameCall}، ${tblLabel} (شيك #${top.order.orderNumber} · ${top.order.total.toFixed(0)} ${currency}) مفتوح بقاله ${top.minutes} دقيقة ولسه متقفلش — شوف فلوسك يا معلم!`;
      alertLineEn = `Heads up ${nameCall}! Check #${top.order.orderNumber} (${top.order.tableNumber ? `Table ${top.order.tableNumber}` : 'Order'} · ${top.order.total.toFixed(0)} ${currency}) has been open for ${top.minutes} mins — check your cash!`;
    }

    return {
      text: isEn
        ? `Hey ${nameCall}! Sanfor here in your Cashier & Drawer scope for ${restName}. ${alertLineEn} Pending bill requests: ${pendingBills.length}${openShift ? ` · Expected drawer cash: ${openShift.expectedCash.toFixed(2)} ${currency}` : ''}.`
        : `أهلاً يا ${nameCall}! أنا سنفور الشطور معاك في شاشة الكاشير لـ ${restName}. ${alertLineAr} طلبات الشيك المعلقة: ${pendingBills.length}${openShift ? ` · المتوقع في الدرج: ${openShift.expectedCash.toFixed(0)} ${currency}` : ''}.`,
      quickReplies: isEn
        ? [
            { label: 'Overdue Open Checks (>10m)', query: 'Check overdue open checks' },
            { label: 'Drawer & Expenses Balance', query: 'What is my drawer balance and expenses?' },
            { label: 'Pending Bill Requests', query: 'Any pending bill requests?' },
          ]
        : [
            { label: 'الشيكات المتأخرة (+١٠ د)', query: 'راجع الشيكات المفتوحة المتأخرة' },
            { label: 'رصيد الدرج والمصروفات', query: 'الدرج والمصروفات فيها كام؟' },
            { label: 'طلبات الشيك المعلقة', query: 'في حد طالب الشيك دلوقتي؟' },
          ],
      alertCount: overdue.length + pendingBills.length,
    };
  }

  if (mode === 'captain') {
    const pendingCalls = input.serviceCalls.filter((c) => c.status === 'pending');
    const readyCount = input.orders.reduce(
      (s, o) => s + o.items.filter((i) => i.prepState === 'ready').length,
      0,
    );
    return {
      text: isEn
        ? `Hey Captain ${actor || ''}! Sanfor is synced with your floor. Live status: ${pendingCalls.length} pending guest service calls and ${readyCount} dishes ready for pickup.`
        : `أهلاً يا كابتن ${actor || 'بطل'}! سنفور الشطور متابع الصالة معاك. دلوقتي عندك ${pendingCalls.length} نداء خدمة منتظر و${readyCount} أطباق جاهزة للتسليم من المطبخ.`,
      quickReplies: isEn
        ? [
            { label: 'Pending Service Calls', query: 'Show pending service calls' },
            { label: 'Dishes Ready to Serve', query: 'Which dishes are ready to serve?' },
            { label: 'My Hall Assignment', query: 'What are my assigned halls today?' },
          ]
        : [
            { label: 'نداءات الخدمة المنتظرة', query: 'إيه طلبات الخدمة من الترابيزات؟' },
            { label: 'الأطباق الجاهزة للتقديم', query: 'إيه الأكل اللي خلص وجاهز؟' },
            { label: 'توزيعة الصالات النهاردة', query: 'أنا ماسك صالة إيه النهاردة؟' },
          ],
      alertCount: pendingCalls.length + readyCount,
    };
  }

  if (mode === 'host') {
    const emptyCount = input.tables.filter((t) => t.status === 'empty').length;
    const occupiedCount = input.tables.filter((t) => t.status !== 'empty').length;
    const overdueTables = input.tables.filter((t) => t.status === 'overdue').length;
    return {
      text: isEn
        ? `Welcome ${actor || 'Host'}! Sanfor floor reception view: ${emptyCount} open tables, ${occupiedCount} occupied, and ${overdueTables} overdue turnover alerts.`
        : `أهلاً يا ${actor || 'نجم الاستقبال'}! موقف الصالات قدامك مع سنفور: ${emptyCount} ترابيزة فاضية جاهزة للضيوف، ${occupiedCount} مشغولة، و${overdueTables} تنبيه تأخير وقت.`,
      quickReplies: isEn
        ? [
            { label: 'Available Empty Tables', query: 'Which tables are empty now?' },
            { label: 'Overdue Table Turnover', query: 'Any overdue tables?' },
          ]
        : [
            { label: 'الترابيزات الفاضية المتاحة', query: 'إيه الترابيزات الفاضية دلوقتي؟' },
            { label: 'الترابيزات المتأخرة', query: 'في ترابيزات عدت الوقت؟' },
          ],
    };
  }

  if (mode === 'kds') {
    const allowed = new Set(input.activeStaffUser?.allowedStations || []);
    const pendingItems = input.orders.reduce(
      (s, o) =>
        s +
        (o.status === 'pending' || o.status === 'preparing'
          ? o.items.filter(
              (i) =>
                (allowed.size === 0 || allowed.has(i.stationKey)) &&
                (i.prepState === 'pending' || i.prepState === 'preparing'),
            ).length
          : 0),
      0,
    );
    return {
      text: isEn
        ? `Chef ${actor || ''}! Sanfor KDS view scoped strictly to your stations: ${pendingItems} active items currently in queue.`
        : `يا شيف ${actor || 'المعلم'}! سنفور معاك في نطاق محطاتك بس: فيه دلوقتي ${pendingItems} صنف قيد التحضير أو الانتظار في شاشتك.`,
      quickReplies: isEn
        ? [
            { label: 'My Pending Queue', query: 'Show my kitchen queue' },
            { label: 'Delayed Tickets', query: 'Any delayed kitchen tickets?' },
          ]
        : [
            { label: 'الطلبات اللي في دوري', query: 'إيه الطلبات اللي عندي في المطبخ؟' },
            { label: 'التذاكر المتأخرة', query: 'في تذاكر اتأخرت في التحضير؟' },
          ],
      alertCount: pendingItems,
    };
  }

  if (mode === 'superadmin') {
    return {
      text: isEn
        ? `Welcome Boss! Sanfor Super Admin brain active across ${input.restaurantsCount} registered venues and ${input.sanforKnowledge.length} custom Knowledge Feed entries.`
        : `أهلاً يا ريس! سنفور الشطور جاهز معاك في لوحة السوبر أدمن — متابع ${input.restaurantsCount} مطعم/كافيه مسجلين و${input.sanforKnowledge.length} معلومة تدريب مخصصة لسنفور.`,
      quickReplies: isEn
        ? [
            { label: 'Platform Overview', query: 'Give me platform summary' },
            { label: 'How to Train Sanfor', query: 'How do I feed Sanfor new answers?' },
          ]
        : [
            { label: 'ملخص حالة المنصة', query: 'اديني ملخص عن المطاعم والمنصة' },
            { label: 'إزاي أغذي سنفور؟', query: 'إزاي أضيف معلومات جديدة لسنفور؟' },
          ],
    };
  }

  // Owner / Manager / Accountant
  const todayOrders = input.orders.filter((o) => isSameDay(o.createdAt) && o.status !== 'cancelled');
  const todayRevenue = todayOrders.reduce((s, o) => s + o.total, 0);
  const overdue = getOverdueOpenChecks(input.orders, 10);

  return {
    text: isEn
      ? `Hey ${actor || 'Boss'}! I'm Sanfor El-Shatoor inside ${restName}. Today so far: ${todayOrders.length} active/closed orders totaling ${todayRevenue.toFixed(0)} ${currency}${overdue.length > 0 ? ` · Note: ${overdue.length} open check(s) exceed 10 mins` : ''}. Ask for best sellers, slow items, expenses, or staff alerts!`
      : `أهلاً يا ${actor || 'كبير'}! أنا سنفور الشطور معاك في إدارة ${restName}. لغاية دلوقتي النهاردة فيه ${todayOrders.length} أوردر بإجمالي ${todayRevenue.toFixed(0)} ${currency}${overdue.length > 0 ? ` · وخد بالك فيه ${overdue.length} شيك مفتوح عدّى ١٠ دقايق` : ''}. اسألني عن الأعلى مبيعاً، الأصناف الركود، المصروفات، أو حالة الموظفين!`,
    quickReplies: isEn
      ? [
          { label: 'Sales & Drawer Summary', query: 'Give me today sales and expenses report' },
          { label: 'Top & Low Selling Items', query: 'Which items sell best and which are slow?' },
          { label: 'Overdue Open Checks', query: 'Are there overdue open checks?' },
          { label: 'Staff & Floor Status', query: 'How are staff and tables doing?' },
        ]
      : [
          { label: 'تقرير مبيعات ومصروفات اليوم', query: 'قولي مبيعات ومصروفات النهاردة' },
          { label: 'الأعلى مبيعاً والركود', query: 'إيه أكتر أصناف بتتباع وإيه الأصناف اللي مش شغالة؟' },
          { label: 'تنبيهات الشيكات المتأخرة', query: 'في شيكات مفتوحة متأخرة؟' },
          { label: 'حالة الصالة والموظفين', query: 'أخبار الصالة والموظفين إيه؟' },
        ],
    alertCount: overdue.length,
  };
}

function formatDishList(items: MenuItem[], isEn: boolean, currency: string, limit = 4): string {
  return items
    .slice(0, limit)
    .map((i) => `• ${isEn ? i.nameEn : i.nameAr} (${i.basePrice} ${currency})`)
    .join('\n');
}

function handleGuestMenuConversation(
  query: string,
  input: SanforBrainInput,
): SanforReply {
  const isEn = input.lang === 'en';
  const currency = input.activeRestaurant.currency || 'EGP';
  const restName = isEn ? input.activeRestaurant.nameEn : input.activeRestaurant.nameAr;
  const actor = getActorDisplayName(input);
  const availableItems = getVisibleGuestMenuItems(input);
  const categoryMap = new Map(input.categories.map((c) => [c.id, c]));

  const textForItem = (it: MenuItem) => {
    const cat = categoryMap.get(it.categoryId);
    return normalizeFuzzyText(
      `${it.nameAr} ${it.nameEn} ${it.descriptionAr} ${it.descriptionEn} ${cat?.nameAr || ''} ${cat?.nameEn || ''}`,
    );
  };

  // 1. Active offers / promos inquiry
  if (
    matchesAnyIntent(query, [
      'عرض',
      'عروض',
      'خصم',
      'كود',
      'برومو',
      'تخفيض',
      'بلاش',
      'offer',
      'offers',
      'promo',
      'discount',
      'coupon',
      'deal',
    ])
  ) {
    const activeOffers = input.menuOffers.filter((o) => o.isActive);
    const activePromos = input.restaurantPromos.filter((p) => p.isActive);
    if (activeOffers.length === 0 && activePromos.length === 0) {
      return {
        text: isEn
          ? `Right now ${restName} has no special promo banner active, but I can still build you the best-value meal combo from the menu!`
          : `حالياً مفيش عروض أو أكواد خصم منشورة في ${restName}، بس أقدر أرشحلك أحلى أطباق بسعر ممتاز أو أعملك تشكيلة على مزاجي!`,
        quickReplies: isEn
          ? [
              { label: 'Build Chef Combo', query: 'Build me a combo on your taste' },
              { label: 'Best Sellers', query: 'Show best seller dishes' },
            ]
          : [
              { label: 'اعمل لي تشكيلة على مزاجك', query: 'اعمل لي تشكيلة على مزاجك' },
              { label: 'الأطباق الأكثر طلباً', query: 'إيه أشهر الأطباق عندكم؟' },
            ],
      };
    }

    const offerLines = activeOffers
      .slice(0, 3)
      .map((o) => `• ${isEn ? o.titleEn : o.titleAr}${o.promoCode ? ` (${isEn ? 'Code' : 'كود'}: ${o.promoCode})` : ''}`)
      .join('\n');
    const promoLines = activePromos
      .slice(0, 3)
      .map(
        (p) =>
          `• ${isEn ? 'Code' : 'كود'} ${p.code}: ${
            p.promoType === 'percent'
              ? `${p.value}% ${isEn ? 'OFF' : 'خصم'}`
              : p.promoType === 'fixed'
                ? `${p.value} ${currency} ${isEn ? 'OFF' : 'خصم'}`
                : p.promoType === 'free_delivery'
                  ? isEn
                    ? 'Free Delivery'
                    : 'توصيل مجاني'
                  : p.promoType === 'bogo'
                    ? isEn
                      ? 'Buy 1 Get 1'
                      : '١ + ١ مجاناً'
                    : isEn
                      ? 'Waive Service Charge'
                      : 'إلغاء رسوم الخدمة'
          }`,
      )
      .join('\n');

    return {
      text: isEn
        ? `Awesome news${actor ? `, ${actor}` : ''}! Register your phone before checkout to grab these live deals at ${restName}:\n${[offerLines, promoLines].filter(Boolean).join('\n')}`
        : `بص يا سيدي${actor ? ` يا ${actor}` : ''}! سجل رقمك قبل الطلب عشان تستفيد بالعروض الشغالة في ${restName}:\n${[offerLines, promoLines].filter(Boolean).join('\n')}`,
      quickReplies: isEn
        ? [
            { label: 'Build a Chef Combo', query: 'Build me a combo on your taste' },
            { label: 'Hot or Cold Drinks?', query: 'Suggest drinks' },
          ]
        : [
            { label: 'اعمل لي تشكيلة مع العرض', query: 'اعمل لي تشكيلة على مزاجك' },
            { label: 'رشحلي مشروبات', query: 'إيه المشروبات الموجودة؟' },
          ],
    };
  }

  // 2. Build a Chef Combo / Surprise Me ("تشكيلة على مزاجي")
  if (
    matchesAnyIntent(query, [
      'تشكيله',
      'علي مزاجك',
      'مزاجي',
      'اقترحلي وجبه',
      'وجبه كامله',
      'كومبو',
      'مش عارف اطلب',
      'محتار',
      'اختارلي',
      'رشحلي اكل',
      'combo',
      'surprise',
      'your taste',
      'chef pick',
      'recommend meal',
      'confused',
    ])
  ) {
    const mains = availableItems.filter((i) =>
      /مشوي|كباب|كفته|فراخ|دجاج|ستيك|برجر|باستا|بيتزا|سمك|جمبري|لحم|طاجن|شيش|grill|steak|chicken|burger|pasta|pizza|seafood|fish|main|plate/i.test(
        textForItem(i),
      ),
    );
    const sides = availableItems.filter((i) =>
      /سلطه|شوربه|مقبلات|طحينه|بابا|سمبوسك|بطاطس|salad|soup|starter|appetizer|mezze/i.test(
        textForItem(i),
      ),
    );
    const drinksOrSweets = availableItems.filter((i) =>
      /قهوه|شاي|عصير|موهيتو|لاتيه|اسبريسو|مشروب|حلو|كنافه|كيك|تيراميسو|coffee|tea|juice|drink|beverage|mojito|latte|dessert|sweet|cake/i.test(
        textForItem(i),
      ),
    );

    const picked: MenuItem[] = [];
    if (mains[0]) picked.push(mains[0]);
    if (sides[0] && !picked.some((p) => p.id === sides[0].id)) picked.push(sides[0]);
    if (drinksOrSweets[0] && !picked.some((p) => p.id === drinksOrSweets[0].id)) picked.push(drinksOrSweets[0]);
    if (picked.length < 2) {
      for (const it of availableItems) {
        if (!picked.some((p) => p.id === it.id)) picked.push(it);
        if (picked.length >= 3) break;
      }
    }

    if (picked.length === 0) {
      return {
        text: isEn
          ? 'This menu currently has no published items yet. Check back shortly!'
          : 'المنيو حالياً مفيش فيه أصناف متاحة، جرب تسأل الكابتن!',
        quickReplies: [],
      };
    }

    const total = picked.reduce((s, i) => s + i.basePrice, 0);
    return {
      text: isEn
        ? `Leave it to Sanfor! Here's my hand-picked combo from ${restName}:\n${formatDishList(picked, true, currency)}\nApprox. Combo Total: ${total} ${currency}. Want me to focus on grills, chicken, seafood, or lighter salads?`
        : `سيبها على سنفور الشطور! دي تشكيلة ملوكي اخترتهالك على مزاجي من ${restName}:\n${formatDishList(picked, false, currency)}\nالإجمالي التقريبي: ${total} ${currency}. تحب نبدّل حاجة، ولا عايز تركّز على المشويات أو الفراخ أو حاجة خفيفة؟`,
      quickReplies: isEn
        ? [
            { label: 'Grills & Meat', query: 'Show grills and meat dishes' },
            { label: 'Salads & Soups', query: 'Show salads and soups' },
            { label: 'Drinks Menu', query: 'Show hot and cold drinks' },
          ]
        : [
            { label: 'رشحلي مشويات ولحوم', query: 'إيه المشويات واللحوم المتاحة؟' },
            { label: 'فراخ أو سي فود', query: 'عندكم فراخ ولا سي فود؟' },
            { label: 'سلطات وشوربة زيادة', query: 'وريني السلطات والشوربة' },
            { label: 'مشروبات تحبس بيها', query: 'عايز مشروب حلو بعد الأكل' },
          ],
    };
  }

  // 3. Hot vs Cold Drinks distinction
  const asksHotDrink = matchesAnyIntent(query, [
    'مشروب ساخن',
    'ساخن',
    'دافي',
    'سخن',
    'قهوه',
    'شاي',
    'كابتشينو',
    'اسبريسو',
    'لاتيه',
    'تركش',
    'تركي',
    'نسكافيه',
    'سحلب',
    'ينسون',
    'قرفه',
    'هوت شوكليت',
    'كافيين',
    'hot drink',
    'hot coffee',
    'coffee',
    'espresso',
    'latte',
    'cappuccino',
    'tea',
    'caffeine',
    'warm',
  ]);
  const asksColdDrink = matchesAnyIntent(query, [
    'مشروب بارد',
    'بارد',
    'ساقع',
    'مثلج',
    'منعش',
    'عصير',
    'فريش',
    'سموزي',
    'موهيتو',
    'ميلك شيك',
    'ايس كوفي',
    'ايسد',
    'صودا',
    'ليمون',
    'مانجا',
    'فراوله',
    'cold drink',
    'iced',
    'juice',
    'fresh',
    'smoothie',
    'mojito',
    'milkshake',
    'soda',
    'refreshing',
  ]);
  const asksDrinksGeneral = matchesAnyIntent(query, [
    'مشروب',
    'مشروبات',
    'شرب',
    'اشرب',
    'حاجه اشربها',
    'drink',
    'drinks',
    'beverage',
    'beverages',
    'thirsty',
  ]);

  if (asksHotDrink || asksColdDrink || asksDrinksGeneral) {
    const hotPattern = /قهوه|شاي|اسبريسو|لاتيه|كابتشينو|موكا|سحلب|ينسون|نعناع|قرفه|هوت|ساخن|coffee|espresso|latte|cappuccino|tea|hot|chai|mocha/i;
    const coldPattern = /عصير|سموزي|موهيتو|ايس|مثلج|بارد|فريش|ليمون|مانجا|ميلك|صودا|بيبسي|كولا|مياه|juice|smoothie|mojito|iced|ice|cold|shake|lemon|soda|cola|water/i;

    if (asksDrinksGeneral && !asksHotDrink && !asksColdDrink) {
      return {
        text: isEn
          ? `Sure! Would you prefer something hot to wake you up (coffee/tea) or something cold and refreshing (juices/iced drinks)?`
          : `عيني ليك${actor ? ` يا ${actor}` : ''}! تحب حاجة ساخنة تفوقك (قهوة أو شاي)، ولا مشروب بارد ساقع ينعشك في الجو ده؟`,
        quickReplies: isEn
          ? [
              { label: 'Hot Drinks & Coffee', query: 'Suggest hot drinks and coffee' },
              { label: 'Cold & Refreshing Drinks', query: 'Suggest cold refreshing drinks' },
            ]
          : [
              { label: 'مشروبات ساخنة وكافيين', query: 'اقترحلي مشروب ساخن' },
              { label: 'مشروبات باردة وعصاير', query: 'اقترحلي مشروب بارد' },
            ],
      };
    }

    const hotMatches = availableItems.filter((i) => hotPattern.test(textForItem(i)));
    const coldMatches = availableItems.filter((i) => coldPattern.test(textForItem(i)));
    const chosen = asksHotDrink ? hotMatches : coldMatches;

    if (chosen.length > 0) {
      const sweetOrLight = availableItems.filter((i) =>
        /حلو|كيك|كنافه|بقلاوه|تشيز|sweet|cake|dessert|pastry|cookie/i.test(textForItem(i)),
      );
      return {
        text: isEn
          ? `Here are the best ${asksHotDrink ? 'hot drinks' : 'cold & refreshing drinks'} on ${restName}'s menu right now:\n${formatDishList(chosen, true, currency, 5)}${sweetOrLight[0] ? `\nWant a dessert on the side like ${sweetOrSuggName(sweetOrLight[0], true)}?` : ''}`
          : `أحلى ${asksHotDrink ? 'مشروبات ساخنة تظبط مزاجك' : 'مشروبات باردة منعشة'} موجودة حالياً في ${restName}:\n${formatDishList(chosen, false, currency, 5)}${sweetOrLight[0] ? `\nتاخد معاها حاجة حلوة زي ${sweetOrSuggName(sweetOrLight[0], false)}؟` : ''}`,
        quickReplies: isEn
          ? [
              { label: asksHotDrink ? 'Try Cold Drinks' : 'Try Hot Drinks', query: asksHotDrink ? 'Suggest cold drinks' : 'Suggest hot drinks' },
              { label: 'Desserts & Sweets', query: 'Show desserts' },
              { label: 'Build Full Combo', query: 'Build me a combo on your taste' },
            ]
          : [
              { label: asksHotDrink ? 'شوف المشروبات الباردة' : 'شوف المشروبات الساخنة', query: asksHotDrink ? 'عايز مشروب بارد' : 'عايز مشروب ساخن' },
              { label: 'الحلويات المتاحة', query: 'عندكم حلويات إيه؟' },
              { label: 'اعمل لي تشكيلة كاملة', query: 'اعمل لي تشكيلة على مزاجك' },
            ],
      };
    }

    return {
      text: isEn
        ? `I scanned ${restName}'s live menu and didn't see ${asksHotDrink ? 'hot drinks' : 'cold drinks'} listed under that label right now — try checking our full categories or let me suggest top dishes!`
        : `دورت في منيو ${restName} حالياً وملقتش ${asksHotDrink ? 'مشروبات ساخنة' : 'مشروبات باردة'} مضافة دلوقتي — تحب أوريك أشهر الأصناف المتاحة في المنيو؟`,
      quickReplies: isEn
        ? [{ label: 'Top Menu Picks', query: 'Build me a combo on your taste' }]
        : [{ label: 'أشهر الأصناف المتاحة', query: 'اعمل لي تشكيلة على مزاجك' }],
    };
  }

  // 4. Salads & Soups
  if (
    matchesAnyIntent(query, [
      'سلطه',
      'سلطات',
      'شوربه',
      'مقبلات',
      'فتوش',
      'تبوله',
      'سيزر',
      'طحينه',
      'عدس',
      'لسان عصفور',
      'salad',
      'salads',
      'soup',
      'soups',
      'starter',
      'appetizer',
    ])
  ) {
    const matches = availableItems.filter((i) =>
      /سلطه|شوربه|مقبلات|فتوش|سيزر|طحينه|بابا|عدس|salad|soup|starter|appetizer|mezze/i.test(
        textForItem(i),
      ),
    );
    if (matches.length > 0) {
      return {
        text: isEn
          ? `Great choice to start light! Here are the fresh salads & soups at ${restName}:\n${formatDishList(matches, true, currency, 5)}\nWant a grill or main dish to go with them?`
          : `اختيار رايق وخفيف! دي السلطات والشوربة والمقبلات المتاحة دلوقتي:\n${formatDishList(matches, false, currency, 5)}\nتحب أرشحلك طبق رئيسي يليق معاهم؟`,
        quickReplies: isEn
          ? [
              { label: 'Grills & Mains', query: 'Show grills and meats' },
              { label: 'Build a Full Combo', query: 'Build me a combo on your taste' },
            ]
          : [
              { label: 'رشحلي أطباق رئيسية', query: 'إيه المشويات واللحوم؟' },
              { label: 'اعمل لي تشكيلة كاملة', query: 'اعمل لي تشكيلة على مزاجك' },
            ],
      };
    }
  }

  // 5. Meats / Chicken / Seafood / Pasta / Desserts keyword search
  const categoryQueries: Array<{ keys: string[]; regex: RegExp; labelAr: string; labelEn: string }> = [
    {
      keys: ['لحم', 'لحمه', 'مشوي', 'مشويات', 'كباب', 'كفته', 'ريش', 'ستيك', 'برجر', 'طاجن', 'meat', 'grill', 'steak', 'burger', 'kebab', 'kofta'],
      regex: /لحم|مشوي|كباب|كفته|ريش|ستيك|برجر|طاجن|meat|grill|steak|burger|kebab|kofta/i,
      labelAr: 'المشويات واللحوم',
      labelEn: 'Grills & Meat Dishes',
    },
    {
      keys: ['فراخ', 'دجاج', 'شيش', 'بانيه', 'زنجر', 'كرسبي', 'chicken', 'shish', 'crispy', 'poultry'],
      regex: /فراخ|دجاج|شيش|بانيه|زنجر|كرسبي|chicken|shish|crispy/i,
      labelAr: 'أطباق الدجاج والفراخ',
      labelEn: 'Chicken Dishes',
    },
    {
      keys: ['سمك', 'جمبري', 'سي فود', 'سلمون', 'كاليماري', 'بحري', 'fish', 'seafood', 'shrimp', 'salmon'],
      regex: /سمك|جمبري|سي فود|سلمون|كاليماري|fish|seafood|shrimp|salmon/i,
      labelAr: 'المأكولات البحرية',
      labelEn: 'Seafood',
    },
    {
      keys: ['مكرونه', 'باستا', 'بيتزا', 'ساندوتش', 'سندوتش', 'pasta', 'pizza', 'sandwich', 'wrap'],
      regex: /مكرونه|باستا|بيتزا|ساندوتش|pasta|pizza|sandwich/i,
      labelAr: 'الباستا والبيتزا',
      labelEn: 'Pasta & Pizza',
    },
    {
      keys: ['حلو', 'حلويات', 'كنافه', 'بسبوسه', 'كيك', 'تشيز', 'وافل', 'كريب', 'dessert', 'sweet', 'cake', 'kunafa', 'waffle'],
      regex: /حلو|حلويات|كنافه|بسبوسه|كيك|تشيز|وافل|كريب|dessert|sweet|cake|kunafa|waffle/i,
      labelAr: 'الحلويات',
      labelEn: 'Desserts & Sweets',
    },
  ];

  for (const cq of categoryQueries) {
    if (matchesAnyIntent(query, cq.keys)) {
      const matched = availableItems.filter((i) => cq.regex.test(textForItem(i)));
      if (matched.length > 0) {
        const saladOrSoup = availableItems.find((i) => /سلطه|شوربه|salad|soup/i.test(textForItem(i)));
        return {
          text: isEn
            ? `Here are the top ${cq.labelEn} from ${restName}:\n${formatDishList(matched, true, currency, 5)}${saladOrSoup ? `\nWould you like to add ${saladOrSoup.nameEn} on the side, or want me to build a complete combo?` : ''}`
            : `أحلى اختيارات في ${cq.labelAr} من منيو ${restName}:\n${formatDishList(matched, false, currency, 5)}${saladOrSoup ? `\nتاخد معاها ${saladOrSoup.nameAr}؟ ولا تحب أعملك تشكيلة على مزاجي؟` : '\nتحب أعملك تشكيلة كاملة على مزاجي؟'}`,
          quickReplies: isEn
            ? [
                { label: 'Salads & Soups', query: 'Show salads and soups' },
                { label: 'Build a Chef Combo', query: 'Build me a combo on your taste' },
                { label: 'Drinks', query: 'Suggest drinks' },
              ]
            : [
                { label: 'أضف سلطة أو شوربة', query: 'إيه السلطات والشوربة المتاحة؟' },
                { label: 'اعمل لي تشكيلة على مزاجي', query: 'اعمل لي تشكيلة على مزاجك' },
                { label: 'رشحلي مشروب', query: 'عايز مشروب مع الأكل' },
              ],
        };
      }
    }
  }

  // 6. Direct dish token search across restaurant menu
  const tokens = tokenizeFuzzy(query).filter((t) => t.length >= 3);
  if (tokens.length > 0) {
    const directMatches = availableItems.filter((item) => {
      const itemText = textForItem(item);
      const itemWords = itemText.split(' ');
      return tokens.some((qt) => itemWords.some((iw) => tokenFuzzyMatches(qt, iw)));
    });
    if (directMatches.length > 0) {
      return {
        text: isEn
          ? `Found these matching dishes in ${restName}:\n${formatDishList(directMatches, true, currency, 5)}\nWant a side salad, soup, or drink to pair with it?`
          : `لقيتلك الأصناف دي في منيو ${restName}:\n${formatDishList(directMatches, false, currency, 5)}\nتاخد معاها سلطة أو شوربة، ولا تحب أرشحلك مشروب؟`,
        quickReplies: isEn
          ? [
              { label: 'Salads & Soups', query: 'Show salads and soups' },
              { label: 'Build Chef Combo', query: 'Build me a combo on your taste' },
            ]
          : [
              { label: 'سلطات وشوربة', query: 'إيه السلطات والشوربة؟' },
              { label: 'اعمل لي تشكيلة على مزاجك', query: 'اعمل لي تشكيلة على مزاجك' },
            ],
      };
    }
  }

  // 7. Best sellers / default guest menu response
  const topMenu = [...availableItems].sort((a, b) => b.ordersCount - a.ordersCount).slice(0, 4);
  return {
    text: isEn
      ? `Here are the top popular dishes at ${restName}:\n${formatDishList(topMenu, true, currency)}\nTell me what you feel like eating or drinking (hot/cold drinks, grills, chicken, seafood, salads) or let me build a custom combo!`
      : `دي أشهر أطباق الناس بتحبها في ${restName}:\n${formatDishList(topMenu, false, currency)}\nقولي مزاجك في إيه (أكل معين، مشروب ساخن أو بارد، سلطة، شوربة) أو دوس تحت وأنا أعملك تشكيلة على مزاجي!`,
    quickReplies: isEn
      ? [
          { label: 'Build Chef Combo', query: 'Build me a combo on your taste' },
          { label: 'Active Offers & Deals', query: 'Show active offers' },
          { label: 'Hot Drinks', query: 'Suggest hot drinks' },
          { label: 'Cold Drinks', query: 'Suggest cold drinks' },
        ]
      : [
          { label: 'اعمل لي تشكيلة على مزاجك', query: 'اعمل لي تشكيلة على مزاجك' },
          { label: 'عروض وخصومات النهاردة', query: 'إيه العروض المتاحة؟' },
          { label: 'مشروبات ساخنة', query: 'اقترحلي مشروب ساخن' },
          { label: 'مشروبات باردة', query: 'اقترحلي مشروب بارد' },
        ],
  };
}

function sweetOrSuggName(item: MenuItem, isEn: boolean): string {
  return `${isEn ? item.nameEn : item.nameAr} (${item.basePrice})`;
}

function detectSanforEffectiveIsEn(query: string, fallbackLang: AppLang): boolean {
  const hasArabic = /[\u0600-\u06FF]/.test(query);
  const hasLatin = /[a-zA-Z]{2,}/.test(query);
  if (hasArabic) return false;
  if (hasLatin) return true;
  return fallbackLang === 'en';
}

export function generateSanforReply(rawQuery: string, input: SanforBrainInput): SanforReply {
  const query = rawQuery.trim();
  const isEn = detectSanforEffectiveIsEn(query, input.lang);
  const effectiveInput: SanforBrainInput = { ...input, lang: isEn ? 'en' : 'ar' };
  const mode = detectSanforContextMode(effectiveInput);
  const currency = effectiveInput.activeRestaurant.currency || 'EGP';
  const restName = isEn ? effectiveInput.activeRestaurant.nameEn : effectiveInput.activeRestaurant.nameAr;

  // Step 0: Capture visitor name politely if shared (on Landing or Menu)
  const extractedName = extractVisitorNameFromText(query, Boolean(input.expectingName && !input.visitorName));
  if (extractedName && (mode === 'landing' || mode === 'menu')) {
    const saved = setSanforVisitorName(extractedName);
    if (saved) {
      const updatedInput: SanforBrainInput = { ...input, visitorName: saved };
      // If message only introduced their name, greet warmly by name immediately
      const wordCount = query.split(/\s+/).length;
      if (wordCount <= 4) {
        const greeted = generateSanforGreeting(updatedInput);
        return {
          ...greeted,
          capturedVisitorName: saved,
          text: isEn
            ? `Nice to meet you, ${saved}! I saved your name so we're friends now. ${mode === 'landing' ? 'Ask me about any feature in Soufra QR — POS, Kitchen KDS, Menu Themes, or Pricing!' : `Welcome to ${restName} — what are you craving today?`}`
            : `عاشت الأسامي يا ${saved}! خلاص سجلت اسمك عندي وبقينا صحاب. ${mode === 'landing' ? 'اسألني بقى عن أي ميزة في سفرة QR: الكاشير، المطبخ، ثيمات المنيو، ولا الأسعار والبدء المجاني!' : `نورت ${restName} — قولي بقى نفسك تاكل أو تشرب إيه النهاردة؟`}`,
        };
      }
      input = updatedInput;
    }
  }

  // Step 1: Check Super Admin Dynamic Knowledge Feed (strictly scoped to route group)
  const kbHit = findMatchingKnowledgeItem(query, mode, input.sanforKnowledge || []);
  if (kbHit) {
    return {
      text: isEn ? kbHit.answerEn : kbHit.answerAr,
      quickReplies: (isEn ? kbHit.quickRepliesEn || [] : kbHit.quickRepliesAr || []).map((q) => ({
        label: q,
        query: q,
      })),
      capturedVisitorName: extractedName ? setSanforVisitorName(extractedName) : undefined,
      matchedKbId: kbHit.id,
      alertCount: getSanforAlertCount(input),
    };
  }

  const actor = getActorDisplayName(input);

  // Step 2: Strict Guest QR Menu Isolation (never reads sales/orders/staff/expenses)
  if (mode === 'menu') {
    const res = handleGuestMenuConversation(query, input);
    if (extractedName) res.capturedVisitorName = extractedName;
    return res;
  }

  // Step 3: Landing Platform Guide (never reads tenant DB figures, auto-synced with SuperAdmin CMS)
  if (mode === 'landing') {
    const activeLandingOffers =
      (input.showLandingOffers ?? true)
        ? (input.landingOffers || []).filter((o) => o.isActive)
        : [];
    const activeCustomSections = (input.landingCustomSections || []).filter((c) => c.visible);

    // Auto-match any Super Admin Custom Landing Section by query keywords
    if (activeCustomSections.length > 0) {
      const matchedCustom = activeCustomSections.find((sec) => {
        const words = tokenizeFuzzy(
          `${sec.navLabelAr} ${sec.navLabelEn} ${sec.titleAr} ${sec.titleEn} ${sec.highlightAr || ''} ${sec.highlightEn || ''}`,
        );
        return words.length > 0 && matchesAnyIntent(query, words);
      });
      if (matchedCustom) {
        return {
          text: isEn
            ? `${matchedCustom.titleEn}\n${matchedCustom.bodyEn}`
            : `${matchedCustom.titleAr}\n${matchedCustom.bodyAr}`,
          quickReplies: isEn
            ? [
                { label: 'Active Launch Offers', query: 'What offers are available for owners?' },
                { label: 'Cashier & Kitchen Screens', query: 'Explain Cashier and Kitchen KDS' },
              ]
            : [
                { label: 'عروض أصحاب المطاعم', query: 'إيه عروض إطلاق المطاعم المتاحة؟' },
                { label: 'الكاشير وشاشات المطبخ', query: 'احكيلي عن الكاشير والمطبخ' },
              ],
        };
      }
    }

    // Creator / Founder recognition (Eng. Hossam Bassiouny & Tygos)
    if (
      matchesAnyIntent(query, [
        'مصمم',
        'مطور',
        'برمج',
        'صنع',
        'انشا',
        'مؤسس',
        'تايجوس',
        'حسام',
        'بسيوني',
        'creator',
        'designer',
        'developer',
        'founder',
        'hossam',
        'bassiouny',
        'tygos',
        'who made',
        'روابط',
        'رابط',
        'لينك',
        'وحدات',
        'links',
        'modules',
      ])
    ) {
      return {
        text: isEn
          ? `Soufra QR is part of the TYGOS Hospitality OS designed and engineered by Eng. Hossam Bassiouny and Tygos Studio. Alongside Soufra QR (/soufra-qr and /u/soufra-qr with 75+ interactive & 3D menu themes), TYGOS includes Salaty POS (/u/salaty), Taklefy Stock & BOM (/u/taklefy), Hesabaty Finance (/u/hesabaty), Fareeqy HR (/u/fareeqy), Amelai CRM (/u/amelai), Kayan Unified ERP (/u/kayan), and Al Qayed BI (/u/alqayed) — all synced under one account!`
          : `وحدة سفرة كيو آر (Soufra QR) هي إحدى وحدات منظومة TYGOS (تايجوس) للضيافة من تصميم وتطوير المهندس حسام بسيوني وشركة تايجوس (TYGOS)!\nتقدر تفتح معارض سفرة التفاعلية (أكتر من ٧٥ ثيم و3D) من /u/soufra-qr أو /soufra-qr، وكمان تستكشف باقي الوحدات المترابطة بحساب واحد: صالتي (/u/salaty)، تكاليفي (/u/taklefy)، حساباتي (/u/hesabaty)، فريقي (/u/fareeqy)، عملائي (/u/amelai)، كيان (/u/kayan)، والقائد (/u/alqayed).`,
        quickReplies: isEn
          ? [
              { label: 'Explore 75+ Menu Themes', query: 'Tell me about Menu Themes and 3D studio' },
              { label: 'Offers & Free Start', query: 'What offers and pricing are active?' },
            ]
          : [
              { label: 'استكشف الـ ٧٥+ ثيم و3D', query: 'قولي عن ثيمات المنيو واستوديو الـ 3D' },
              { label: 'العروض والبداية المجانية', query: 'إيه العروض والأسعار المتاحة؟' },
            ],
      };
    }

    // Auto-surface dynamic Owner Launch Offers + Pricing/Trial
    if (
      matchesAnyIntent(query, [
        'عرض',
        'عروض',
        'خصم',
        'سعر',
        'اسعار',
        'باقه',
        'باقات',
        'تفعيل',
        'مجاني',
        'مجانا',
        'تسجيل',
        'ابدا',
        'بدايه',
        'كود',
        'offer',
        'offers',
        'price',
        'pricing',
        'plan',
        'trial',
        'free',
        'register',
        'start',
        'discount',
        'promo',
      ])
    ) {
      const splashGiftAr =
        input.landingSplashOffer?.enabled
          ? `\n🎁 هدية الدخول الحصرية: ${input.landingSplashOffer.titleAr}${
              input.landingSplashOffer.promoCode ? ` (كود: ${input.landingSplashOffer.promoCode})` : ''
            }`
          : '';
      const splashGiftEn =
        input.landingSplashOffer?.enabled
          ? `\n🎁 Exclusive Welcome Gift: ${input.landingSplashOffer.titleEn}${
              input.landingSplashOffer.promoCode ? ` (Code: ${input.landingSplashOffer.promoCode})` : ''
            }`
          : '';
      const offerSummaryAr =
        activeLandingOffers.length > 0 || splashGiftAr
          ? `${splashGiftAr}${
              activeLandingOffers.length > 0
                ? `\n\n🎁 عروض التفعيل الشغالة دلوقتي:\n${activeLandingOffers
                    .slice(0, 3)
                    .map(
                      (o) =>
                        `• ${o.titleAr}${o.promoCode ? ` (كود: ${o.promoCode})` : ''} — ${o.subtitleAr}`,
                    )
                    .join('\n')}`
                : ''
            }`
          : '';
      const offerSummaryEn =
        activeLandingOffers.length > 0 || splashGiftEn
          ? `${splashGiftEn}${
              activeLandingOffers.length > 0
                ? `\n\n🎁 Active Launch Offers right now:\n${activeLandingOffers
                    .slice(0, 3)
                    .map(
                      (o) =>
                        `• ${o.titleEn}${o.promoCode ? ` (Code: ${o.promoCode})` : ''} — ${o.subtitleEn}`,
                    )
                    .join('\n')}`
                : ''
            }`
          : '';

      return {
        text: isEn
          ? `You can start free today with 1 branch, unlimited menu items, all 45+ interactive & 3D themes (including WebGL 3D Dish Stage, Tri-Fold Brochure, and Gadaana PDF Flipbook!), 16 Color Skins, Happy Hour automation, and zero commission on WhatsApp orders! Pro Hospitality OS is 490 EGP/mo covering Cashier Vault, Captain, Host, Accountant, Split Thermal Print, and KDS.${offerSummaryEn}`
          : `تقدر تبدأ دلوقتي مجاناً بفرع واحد وأصناف غير محدودة وكل الـ ٤٥+ ثيم للمنيو (منهم مسرح أطباق WebGL 3D والبروشور الثلاثي المطوي ومنيو الجدعنة PDF!) + ١٦ باقة ألوان معممة + ساعة السعادة التلقائية + ٠٪ عمولة على الواتساب! والباقة الاحترافية بـ ٤٩٠ ج.م شهرياً شاملة الكاشير والخزنة والكابتن والاستقبال والمحاسب وشاشات المطبخ والطباعة الحرارية.${offerSummaryAr}`,
        quickReplies: isEn
          ? [
              { label: 'Cashier Simulator & POS', query: 'Explain Cashier and Drawer POS' },
              { label: 'Theme Gallery & WhatsApp', query: 'Tell me about Menu Themes and WhatsApp' },
              { label: 'Cloudflare Speed & Setup', query: 'How fast is the Cloudflare setup?' },
            ]
          : [
              { label: 'شاشة الكاشير والمحاكاة الحية', query: 'احكيلي عن شاشة الكاشير' },
              { label: 'معرض الثيمات والواتساب', query: 'قولي عن ثيمات المنيو والواتساب' },
              { label: 'سرعة كلاودفلير وتسجيل المنشأة', query: 'إزاي الشغل شغال على كلاودفلير؟' },
            ],
      };
    }

    if (matchesAnyIntent(query, ['كاشير', 'درج', 'ورديه', 'حساب', 'شيك', 'مصاريف', 'محاكاه', 'cashier', 'drawer', 'pos', 'shift', 'simulator'])) {
      return {
        text: isEn
          ? `The Cashier & Drawer screen lets you open shifts with an opening float, log petty-cash drawer expenses, split payments (Cash + Visa), print thermal 58/80mm checks, and test it directly in the interactive Cashier POS simulator right inside our hero section!`
          : `شاشة الكاشير في سفرة QR منفصلة تماماً وبسيطة: بتفتح الوردية برصيد الدرج، تسجّل مصروفات الدرج النثرية لحظياً، تقسّم الدفع كاش وفيزا، تطبع حراري 58 أو 80mm، وتقدر تجربها فوراً دلوقتي في محاكاة الكاشير الحية في بداية الصفحة!`,
        quickReplies: isEn
          ? [
              { label: 'How do Captain & Kitchen work?', query: 'Explain Captain and Kitchen KDS' },
              { label: 'Menu Themes & WhatsApp', query: 'Tell me about Menu Themes and WhatsApp' },
              { label: 'Offers & Pricing', query: 'What offers and pricing do you have?' },
            ]
          : [
              { label: 'وشاشات الكابتن والمطبخ؟', query: 'احكيلي عن الكابتن والمطبخ' },
              { label: 'ثيمات المنيو والواتساب', query: 'قولي عن ثيمات المنيو والواتساب' },
              { label: 'العروض والأسعار', query: 'إيه العروض والأسعار المتاحة؟' },
            ],
      };
    }

    if (matchesAnyIntent(query, ['مطبخ', 'كابتن', 'هوست', 'صاله', 'ترابيزه', 'طابعه', 'حراري', 'kitchen', 'kds', 'captain', 'host', 'printer', 'thermal'])) {
      return {
        text: isEn
          ? `Every team member gets their own isolated screen: Captains handle assigned halls, split guest bills, and table service calls; Host manages table seating & turnover; Kitchen Chefs see live color-coded KDS stations with overdue timers & split 58/80mm thermal chits!`
          : `كل واحد في الفريق ليه شاشته المستقلة: الكابتن بيدير صالاته وطلبات الضيوف (نداء، تنظيف، مناديل، شيك) وفصل حساب كل شخص على نفس الترابيزة، الهوست بيشوف الترابيزات الفاضية والمشغولة، وشيف المطبخ ليه شاشة KDS بألوان المحطات وتنبيه التأخير وطباعة البون المقسم لكل محطة تلقائياً!`,
        quickReplies: isEn
          ? [
              { label: 'Staff Permissions (RBAC)', query: 'How do staff permissions work?' },
              { label: 'Cashier & Accountant', query: 'Explain Cashier and Accountant screens' },
              { label: 'Offers & Free Trial', query: 'What offers and pricing are live?' },
            ]
          : [
              { label: 'إزاي أتحكم في صلاحيات الموظفين؟', query: 'احكيلي عن صلاحيات الموظفين' },
              { label: 'الكاشير والمحاسب', query: 'احكيلي عن الكاشير والمحاسب' },
              { label: 'العروض والتسجيل المجاني', query: 'إيه العروض والأسعار؟' },
            ],
      };
    }

    if (matchesAnyIntent(query, ['ثيم', 'ثيمات', 'تصميم', 'الوان', 'داكن', 'فاتح', 'منيو', 'فيديو', 'تيك توك', 'يوتيوب', 'ريلز', 'صور', 'معرض', 'خط', 'خطوط', 'استوديو', 'واجهه', 'واجهات', 'ثلاثي', 'حركه', 'جدعنه', 'كتاب', 'pdf', 'سعاده', 'تفاعلي', 'theme', 'themes', 'design', 'menu', 'dark', 'light', 'video', 'gallery', 'font', 'fonts', 'studio', 'skin', '3d', 'palette', 'gadaana', 'flipbook', 'webgl', 'happy hour', 'kiosk'])) {
      return {
        text: isEn
          ? `Soufra QR packs a next-gen 3D & Interactive Menu Studio: Super Admins control 29 Landing UI Skins + govern all 45+ Menu Themes (including WebGL 3D Stage, 3D Tri-Fold Brochure, 3D Open Book Flip, Tinder Swipe Deck, Needle AR Table, macOS Dock, Self-Order Kiosk & Gadaana PDF Flipbook!). Restaurant Owners get Live Mobile/Tablet/Desktop Device Preview, 16 Color Skins Store + 8 Color Encyclopedias, Surface/Shape/Density controls, Smart Deals Ribbon, and Happy Hour automatic discounts!`
          : `منصة سفرة QR بقى فيها أقوى استوديو منيو و3D: السوبر أدمن بيتحكم في ٢٩ واجهة هبوط وكل الـ ٤٥+ ثيم للمنيو (زي مسرح الأطباق WebGL 3D، البروشور المطوي 3D، الكتاب المتصفح 3D، السحب باللمس، طاولة AR، الكشك الذاتي ومنيو الجدعنة PDF!). وصاحب المطعم عنده معاينة حية للموبايل والتابلت والديسكتوب، ومتجر ١٦ باقة ألوان معممة + ٨ موسوعات ألوان، وتحكم كامل في الأسطح والأشكال والكثافة، مع شريط العروض الذكي وساعة السعادة التلقائية Happy Hour!`,
        quickReplies: isEn
          ? [
              { label: 'WhatsApp Ordering Fees?', query: 'Are there fees on WhatsApp ordering?' },
              { label: 'Cashier & Kitchen Screens', query: 'Explain Cashier and Kitchen KDS' },
            ]
          : [
              { label: 'إيه نظام الواتساب والعمولات؟', query: 'هل الواتساب عليه عمولة أو رسوم؟' },
              { label: 'شاشات الكاشير والمطبخ', query: 'احكيلي عن الكاشير والمطبخ' },
            ],
      };
    }

    if (matchesAnyIntent(query, ['سريع', 'كلاود', 'دومين', 'تحميل', 'تثبيت', 'اكورديون', 'اعدادات', 'ترس', 'cloudflare', 'speed', 'domain', 'pwa', 'accordion', 'settings'])) {
      return {
        text: isEn
          ? `Soufra QR runs at edge speed on Cloudflare (saas.tygos.workers.dev) with instant asset caching, installable PWA mode inside the top-bar Settings gear, and an interactive Accordion Feature Explorer with Single-Open Focus Mode!`
          : `منصة سفرة QR شغالة بسرعة فائقة على شبكة Cloudflare Edge (saas.tygos.workers.dev) مع كاش ذكي للصور والأصول، وتقدر تثبّت التطبيق PWA أو تغيّر اللغة والمظهر أو تدخل كبوابة ملاك/موظفين من أيقونة الترس في الشريط العلوي الثابت، وتستكشف المميزات بأسلوب الفتح والغلق السلس (أكورديون)!`,
        quickReplies: isEn
          ? [
              { label: 'Launch Offers & Pricing', query: 'What offers and pricing are active?' },
              { label: 'Cashier Simulator', query: 'Explain Cashier and Drawer POS' },
            ]
          : [
              { label: 'عروض التشغيل والأسعار', query: 'إيه العروض والأسعار المتاحة؟' },
              { label: 'شاشة الكاشير والمحاكاة', query: 'احكيلي عن شاشة الكاشير' },
            ],
      };
    }

    if (matchesAnyIntent(query, ['فروع', 'فرع', 'محاسب', 'مراجعه', 'صلاحيه', 'صلاحيات', 'branch', 'branches', 'accountant', 'rbac', 'audit', 'pdf'])) {
      return {
        text: isEn
          ? `Soufra QR supports unlimited branches with separate menu links (/m/branch-slug) & 1–3 shifts each, 21 granular staff permissions, an Accountant audit view for closed check logs, and instant PDF shift/analytics exports!`
          : `سفرة QR بيدعم فروع متعددة (كل فرع بلينك منيو مستقل و١ إلى ٣ ورديات يومياً)، و٢١ صلاحية مفصّلة لكل موظف، وشاشة محاسب بتدقق الشيكات المغلقة والورديات، مع تصدير تقارير PDF بضغطة زر!`,
        quickReplies: isEn
          ? [
              { label: 'Offers & Register Free', query: 'How do I start and what offers exist?' },
              { label: 'Menu Themes & WhatsApp', query: 'Tell me about Menu Themes and WhatsApp' },
            ]
          : [
              { label: 'العروض وتسجيل المطعم', query: 'إيه العروض وإزاي أبدأ؟' },
              { label: 'ثيمات المنيو والواتساب', query: 'قولي عن ثيمات المنيو' },
            ],
      };
    }

    // Ambiguous / broad landing query -> offer clarification chips
    return {
      text: isEn
        ? `${actor ? `Got you, ${actor}! ` : ''}Which part of Soufra QR would you like me to clarify first — Launch Offers & Pricing, POS Cashier Simulator, Captain & Kitchen KDS, or our 45+ 3D Menu Themes, 16 Color Skins & Happy Hour Studio?`
        : `${actor ? `من عيني يا ${actor}! ` : ''}تحب أشرحلك أنهي جزء الأول في سفرة QR: عروض التفعيل والأسعار، ولا شاشة الكاشير والمحاكاة الحية، ولا الكابتن والمطبخ KDS، ولا استوديو الـ ٤٥+ ثيم 3D والـ ١٦ باقة ألوان وساعة السعادة؟`,
      quickReplies: isEn
        ? [
            { label: 'Offers & Free Start', query: 'What offers and pricing are active?' },
            { label: 'Cashier & POS Simulator', query: 'Explain Cashier and Drawer POS' },
            { label: 'Captain & Kitchen KDS', query: 'Explain Captain and Kitchen KDS' },
            { label: '45+ 3D Themes & Studio', query: 'Tell me about Menu Themes and WhatsApp' },
          ]
        : [
            { label: 'العروض والأسعار المجانية', query: 'إيه العروض والأسعار المتاحة؟' },
            { label: 'شاشة الكاشير والمحاكاة', query: 'احكيلي عن شاشة الكاشير' },
            { label: 'الكابتن وشاشات المطبخ', query: 'احكيلي عن الكابتن والمطبخ' },
            { label: '٤٥+ ثيم 3D واستوديو الألوان', query: 'قولي عن ثيمات المنيو والواتساب' },
          ],
    };
  }

  // Step 4: Cashier Scope (Strictly isolated to open checks >= 10m, drawer, expenses, bill calls)
  if (mode === 'cashier') {
    const overdue = getOverdueOpenChecks(input.orders, 10);
    const pendingBills = input.serviceCalls.filter(
      (c) => c.status === 'pending' && (c.callType === 'request_bill_cash' || c.callType === 'request_bill_card'),
    );
    const openShift = input.shifts.find((s) => s.status === 'open');
    const shiftExpenses = openShift
      ? input.drawerExpenses.filter((e) => e.shiftId === openShift.id)
      : input.drawerExpenses;
    const expensesSum = shiftExpenses.reduce((s, e) => s + e.amount, 0);
    const nameCall = actor || (isEn ? 'Cashier' : 'معلم');

    if (matchesAnyIntent(query, ['متاخر', 'شيك', 'مفتوح', 'طاوله', 'ترابيزه', 'فواتير', 'overdue', 'open check', 'bill', 'pending'])) {
      if (overdue.length === 0 && pendingBills.length === 0) {
        return {
          text: isEn
            ? `Clean slate, ${nameCall}! No open checks idle >= 10 minutes and 0 pending guest bill calls.`
            : `كله تمام يا عم ${nameCall}! مفيش أي شيك مفتوح عدّى ١٠ دقايق ولا طلبات شيك مستنية دلوقتي.`,
          quickReplies: isEn
            ? [{ label: 'Drawer Balance', query: 'What is my drawer balance?' }]
            : [{ label: 'رصيد الدرج والمصروفات', query: 'الدرج والمصروفات فيها كام؟' }],
        };
      }
      const list = overdue
        .slice(0, 5)
        .map(
          ({ order, minutes }) =>
            `• ${order.tableNumber ? (isEn ? `Table ${order.tableNumber}` : `ترابيزة #${order.tableNumber}`) : `#${order.orderNumber}`} — #${order.orderNumber} (${order.total.toFixed(0)} ${currency}) · ${minutes} ${isEn ? 'mins open' : 'دقيقة'}`,
        )
        .join('\n');
      const billList = pendingBills
        .slice(0, 3)
        .map(
          (b) =>
            `• ${isEn ? 'Table' : 'ترابيزة'} #${b.tableNumber} (${b.callType === 'request_bill_cash' ? (isEn ? 'Cash' : 'كاش') : 'Visa'})`,
        )
        .join('\n');

      return {
        text: isEn
          ? `Hey ${nameCall}, watch your cash!${list ? `\nOpen checks >= 10 mins:\n${list}` : ''}${billList ? `\nGuests waiting for the bill:\n${billList}` : ''}`
          : `إيه يا عم ${nameCall}، شوف فلوسك يا معلم!${list ? `\nشيكات مفتوحة أكتر من ١٠ دقايق ولسه متقفلتش:\n${list}` : ''}${billList ? `\nطاولات مستنية الشيك دلوقتي:\n${billList}` : ''}`,
        quickReplies: isEn
          ? [{ label: 'Drawer Balance & Expenses', query: 'What is my drawer balance?' }]
          : [{ label: 'رصيد الدرج والمصروفات', query: 'الدرج والمصروفات فيها كام؟' }],
        alertCount: overdue.length + pendingBills.length,
      };
    }

    if (matchesAnyIntent(query, ['درج', 'مصروف', 'مصاريف', 'كاش', 'فيزا', 'عهد', 'ورديه', 'drawer', 'expense', 'cash', 'visa', 'shift', 'balance'])) {
      if (!openShift) {
        return {
          text: isEn
            ? `Hey ${nameCall}, no shift is currently open! Start a shift with your opening drawer float from the Cashier tab first.`
            : `يا عم ${nameCall} مفيش وردية مفتوحة حالياً! افتح وردية برصيد العهدة من شاشة الكاشير عشان أتابع معاك الدرج أول بأول.`,
          quickReplies: isEn
            ? [{ label: 'Overdue Checks', query: 'Check overdue open checks' }]
            : [{ label: 'الشيكات المفتوحة المتأخرة', query: 'راجع الشيكات المفتوحة المتأخرة' }],
        };
      }
      return {
        text: isEn
          ? `Shift "${openShift.slotName}" (${openShift.cashierName}):\n• Opening Float: ${openShift.openingFloat.toFixed(0)} ${currency}\n• Cash Sales: ${openShift.cashSales.toFixed(0)} ${currency}\n• Visa Sales: ${openShift.visaSales.toFixed(0)} ${currency}\n• Drawer Expenses (${shiftExpenses.length}): -${expensesSum.toFixed(0)} ${currency}\n• Expected Cash in Drawer: ${openShift.expectedCash.toFixed(0)} ${currency}`
          : `ملخص وردية "${openShift.slotName}" (${openShift.cashierName}):\n• العهدة الافتتاحية: ${openShift.openingFloat.toFixed(0)} ${currency}\n• مبيعات الكاش: ${openShift.cashSales.toFixed(0)} ${currency}\n• مبيعات الفيزا: ${openShift.visaSales.toFixed(0)} ${currency}\n• مصروفات الدرج (${shiftExpenses.length}): -${expensesSum.toFixed(0)} ${currency}\n• الصافي المتوقع في الدرج: ${openShift.expectedCash.toFixed(0)} ${currency}`,
        quickReplies: isEn
          ? [{ label: 'Check Overdue Checks', query: 'Check overdue open checks' }]
          : [{ label: 'الشيكات المتأخرة (+١٠ د)', query: 'راجع الشيكات المفتوحة المتأخرة' }],
      };
    }

    return {
      text: isEn
        ? `Hey ${nameCall}, I'm strictly scoped to your Cashier screen here. Right now: ${overdue.length} open check(s) over 10 mins and ${pendingBills.length} bill request(s). Need the drawer balance or overdue check details?`
        : `أنا سنفور معاك في نطاق شاشة الكاشير بس يا ${nameCall}. حالياً عندك ${overdue.length} شيك مفتوح عدّى ١٠ دقايق و${pendingBills.length} طلب شيك منتظر. تحب أعرضلك تفاصيلهم ولا رصيد الدرج؟`,
      quickReplies: isEn
        ? [
            { label: 'Overdue Open Checks', query: 'Check overdue open checks' },
            { label: 'Drawer Balance & Expenses', query: 'What is my drawer balance?' },
          ]
        : [
            { label: 'تفاصيل الشيكات المتأخرة', query: 'راجع الشيكات المفتوحة المتأخرة' },
            { label: 'رصيد الدرج والمصروفات', query: 'الدرج والمصروفات فيها كام؟' },
          ],
      alertCount: overdue.length + pendingBills.length,
    };
  }

  // Step 5: Captain Scope
  if (mode === 'captain') {
    const pendingCalls = input.serviceCalls.filter((c) => c.status === 'pending');
    const readyItems: Array<{ table: string; item: string }> = [];
    for (const o of input.orders) {
      for (const it of o.items) {
        if (it.prepState === 'ready') {
          readyItems.push({
            table: o.tableNumber || `#${o.orderNumber}`,
            item: isEn ? it.nameEn : it.nameAr,
          });
        }
      }
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    const assignments = (input.activeRestaurant.dailyHallAssignments || []).filter(
      (a) => a.date === todayStr && (!actor || a.captainName === actor),
    );

    if (matchesAnyIntent(query, ['جاهز', 'خلص', 'اوردرات', 'مطبخ', 'تقديم', 'ready', 'serve', 'dishes', 'kitchen'])) {
      return {
        text:
          readyItems.length > 0
            ? isEn
              ? `Ready dishes waiting for table delivery:\n${readyItems.slice(0, 6).map((r) => `• Table ${r.table}: ${r.item}`).join('\n')}`
              : `الأطباق الجاهزة للتقديم حالياً:\n${readyItems.slice(0, 6).map((r) => `• ترابيزة ${r.table}: ${r.item}`).join('\n')}`
            : isEn
              ? `No dishes are marked "Ready" at this second — your tables are caught up!`
              : `مفيش أطباق واقفة في التسليم دلوقتي، كل اللي خلص اتسلّم تمام!`,
        quickReplies: isEn
          ? [{ label: 'Pending Service Calls', query: 'Show pending service calls' }]
          : [{ label: 'نداءات الخدمة المنتظرة', query: 'إيه طلبات الخدمة من الترابيزات؟' }],
      };
    }

    if (matchesAnyIntent(query, ['توزيعه', 'صاله', 'صالات', 'مكاني', 'مسئول', 'hall', 'halls', 'assign', 'assignment'])) {
      const hallNames = assignments.map((a) => {
        const h = input.halls.find((hl) => hl.id === a.hallId);
        return h ? (isEn ? h.nameEn : h.nameAr) : a.hallId === 'all' ? (isEn ? 'All Halls' : 'كل الصالات') : a.hallId;
      });
      return {
        text:
          assignments.length > 0
            ? isEn
              ? `Today's hall roster for you: ${hallNames.join(', ')}.`
              : `توزيعتك النهاردة يا كابتن: ${hallNames.join('، ')}.`
            : isEn
              ? `No specific hall filter is locked on your account today — monitor general service calls in your Captain Floor tab.`
              : `مفيش صالة مقفولة عليك لوحدك النهاردة — تابع الصالات الظاهرة في شاشة الكابتن.`,
        quickReplies: isEn
          ? [{ label: 'Pending Service Calls', query: 'Show pending service calls' }]
          : [{ label: 'طلبات الخدمة المنتظرة', query: 'إيه طلبات الخدمة من الترابيزات؟' }],
      };
    }

    return {
      text:
        pendingCalls.length > 0
          ? isEn
            ? `Active guest service calls:\n${pendingCalls.slice(0, 5).map((c) => `• Table ${c.tableNumber} (${c.guestName}): ${c.callType.replace(/_/g, ' ')}`).join('\n')}`
            : `نداءات الضيوف المنتظرة حالياً:\n${pendingCalls.slice(0, 5).map((c) => `• ترابيزة ${c.tableNumber} (${c.guestName}): ${c.callType === 'call_waiter' ? 'استدعاء كابتن' : c.callType === 'clean_table' ? 'تنظيف الطاولة' : c.callType === 'request_napkins' ? 'طلب مناديل' : 'طلب الشيك'}`).join('\n')}`
          : isEn
            ? `Zero pending service calls right now — smooth sailing on the floor!`
            : `مفيش نداءات خدمة معلقة دلوقتي على الصالة، كله متظبط يا كابتن!`,
      quickReplies: isEn
        ? [
            { label: 'Ready Dishes', query: 'Which dishes are ready to serve?' },
            { label: 'My Hall Roster', query: 'What are my assigned halls today?' },
          ]
        : [
            { label: 'الأطباق الجاهزة للتقديم', query: 'إيه الأكل اللي خلص وجاهز؟' },
            { label: 'توزيعة الصالة', query: 'أنا ماسك صالة إيه النهاردة؟' },
          ],
    };
  }

  // Step 6: Host Scope
  if (mode === 'host') {
    const emptyTables = input.tables.filter((t) => t.status === 'empty');
    const overdueTables = input.tables.filter((t) => t.status === 'overdue');
    if (matchesAnyIntent(query, ['متاخر', 'وقت', 'overdue', 'turnover', 'waiting'])) {
      return {
        text:
          overdueTables.length > 0
            ? isEn
              ? `Overdue tables needing check-in:\n${overdueTables.map((t) => `• Table ${t.tableNumber} (${t.hallNameEn})`).join('\n')}`
              : `الترابيزات اللي عدت الوقت المحدد:\n${overdueTables.map((t) => `• ترابيزة ${t.tableNumber} (${t.hallNameAr})`).join('\n')}`
            : isEn
              ? `No overdue tables at the moment.`
              : `مفيش أي ترابيزات متأخرة حالياً.`,
        quickReplies: isEn
          ? [{ label: 'Empty Tables', query: 'Which tables are empty now?' }]
          : [{ label: 'الترابيزات الفاضية', query: 'إيه الترابيزات الفاضية دلوقتي؟' }],
      };
    }
    return {
      text:
        emptyTables.length > 0
          ? isEn
            ? `Available open tables (${emptyTables.length}):\n${emptyTables.slice(0, 6).map((t) => `• Table ${t.tableNumber} (${t.hallNameEn} · ${t.seats} seats)`).join('\n')}`
            : `الترابيزات الفاضية حالياً (${emptyTables.length}):\n${emptyTables.slice(0, 6).map((t) => `• ترابيزة ${t.tableNumber} (${t.hallNameAr} · ${t.seats} كراسي)`).join('\n')}`
          : isEn
            ? `Full house! All ${input.tables.length} tables are currently occupied.`
            : `الصالة ما شاء الله كومبليه! كل الترابيزات (${input.tables.length}) مشغولة دلوقتي.`,
      quickReplies: isEn
        ? [{ label: 'Overdue Tables', query: 'Any overdue tables?' }]
        : [{ label: 'الترابيزات المتأخرة', query: 'في ترابيزات عدت الوقت؟' }],
    };
  }

  // Step 7: KDS Kitchen Scope (strictly scoped to allowedStations)
  if (mode === 'kds') {
    const allowed = new Set(input.activeStaffUser?.allowedStations || []);
    const activeOrders = input.orders.filter((o) => o.status === 'pending' || o.status === 'preparing');
    const queueItems: Array<{ orderNum: string; table?: string; name: string; qty: number; state: string; mins: number }> = [];
    const now = Date.now();
    for (const o of activeOrders) {
      const mins = Math.max(0, Math.floor((now - new Date(o.createdAt).getTime()) / 60000));
      for (const it of o.items) {
        if (allowed.size > 0 && !allowed.has(it.stationKey)) continue;
        if (it.prepState === 'pending' || it.prepState === 'preparing') {
          queueItems.push({
            orderNum: o.orderNumber,
            table: o.tableNumber,
            name: isEn ? it.nameEn : it.nameAr,
            qty: it.quantity,
            state: it.prepState,
            mins,
          });
        }
      }
    }
    const delayed = queueItems.filter((q) => q.mins >= 10);
    if (matchesAnyIntent(query, ['متاخر', 'تاخير', 'delay', 'overdue', 'late'])) {
      return {
        text:
          delayed.length > 0
            ? isEn
              ? `Delayed dishes (>=10 mins) in your stations:\n${delayed.slice(0, 5).map((d) => `• #${d.orderNum}: ${d.qty}× ${d.name} (${d.mins}m)`).join('\n')}`
              : `أصناف اتأخرت (+١٠ دقايق) في محطاتك:\n${delayed.slice(0, 5).map((d) => `• أوردر #${d.orderNum}: ${d.qty}× ${d.name} (${d.mins} د)`).join('\n')}`
            : isEn
              ? `Zero delayed tickets in your stations — great speed Chef!`
              : `عاش يا شيف! مفيش أي تذكرة متأخرة في محطاتك.`,
        quickReplies: isEn
          ? [{ label: 'All Queue Items', query: 'Show my kitchen queue' }]
          : [{ label: 'كل الأصناف اللي في دوري', query: 'إيه الطلبات اللي عندي في المطبخ؟' }],
      };
    }

    return {
      text:
        queueItems.length > 0
          ? isEn
            ? `Active prep queue in your stations (${queueItems.length} items):\n${queueItems.slice(0, 6).map((q) => `• #${q.orderNum}${q.table ? ` (T${q.table})` : ''}: ${q.qty}× ${q.name} [${q.mins}m]`).join('\n')}`
            : `الطلبات النشطة في محطاتك (${queueItems.length} صنف):\n${queueItems.slice(0, 6).map((q) => `• أوردر #${q.orderNum}${q.table ? ` (ترابيزة ${q.table})` : ''}: ${q.qty}× ${q.name} [${q.mins} د]`).join('\n')}`
          : isEn
            ? `Station queue is completely clear right now, Chef!`
            : `الشاشة رايقة ومفيش أي أصناف مستنية التحضير في قسمك دلوقتي يا شيف!`,
      quickReplies: isEn
        ? [{ label: 'Check Delayed Tickets', query: 'Any delayed kitchen tickets?' }]
        : [{ label: 'شوف التذاكر المتأخرة', query: 'في تذاكر اتأخرت في التحضير؟' }],
    };
  }

  // Step 8: SuperAdmin Scope
  if (mode === 'superadmin') {
    const openAcrossDb = input.orders.filter((o) => o.status === 'pending' || o.status === 'preparing').length;
    return {
      text: isEn
        ? `Platform snapshot: ${input.restaurantsCount} registered venues, ${input.sanforKnowledge.filter((k) => k.isActive).length} active Sanfor knowledge entries, and ${openAcrossDb} open orders in the inspected tenant (${restName}). Use the "Sanfor Knowledge Feed" tab to teach me new answers anytime!`
        : `ملخص المنصة قدامك يا ريس: عندنا ${input.restaurantsCount} منشأة مسجلة، و${input.sanforKnowledge.filter((k) => k.isActive).length} معلومة تدريب شغالة لسنفور، والمطعم المحدد حالياً (${restName}) فيه ${openAcrossDb} طلب مفتوح. تقدر تضيفلي أي معلومات أو أسئلة غريبة من تبويب "تغذية وتدريب سنفور"!`,
      quickReplies: isEn
        ? [{ label: 'Knowledge Feed Tips', query: 'How do I feed Sanfor new answers?' }]
        : [{ label: 'إزاي أغذي سنفور؟', query: 'إزاي أضيف معلومات جديدة لسنفور؟' }],
    };
  }

  // Step 9: Owner / General Manager / Accountant Scope (Strictly activeRestaurant)
  const todayOrders = input.orders.filter((o) => isSameDay(o.createdAt) && o.status !== 'cancelled');
  const todayRevenue = todayOrders.reduce((s, o) => s + o.total, 0);
  const cashTotal = todayOrders.reduce(
    (s, o) => s + (o.paymentMethod === 'cash' ? o.total : o.cashPaidAmount || 0),
    0,
  );
  const visaTotal = todayOrders.reduce(
    (s, o) => s + (o.paymentMethod === 'visa' ? o.total : o.visaPaidAmount || 0),
    0,
  );
  const expensesToday = input.drawerExpenses
    .filter((e) => isSameDay(e.createdAt))
    .reduce((s, e) => s + e.amount, 0);
  const overdue = getOverdueOpenChecks(input.orders, 10);

  // Best & Slow selling calculation from actual restaurant orders + menuItems
  const itemSalesMap = new Map<string, number>();
  for (const item of input.menuItems) {
    itemSalesMap.set(item.id, 0);
  }
  for (const o of input.orders) {
    if (o.status === 'cancelled') continue;
    for (const oi of o.items) {
      itemSalesMap.set(oi.menuItemId, (itemSalesMap.get(oi.menuItemId) || 0) + oi.quantity);
    }
  }
  const rankedItems = input.menuItems.map((m) => ({
    item: m,
    qty: (itemSalesMap.get(m.id) || 0) + (m.ordersCount || 0),
  }));
  const topSellers = [...rankedItems].sort((a, b) => b.qty - a.qty).slice(0, 3);
  const slowSellers = [...rankedItems]
    .filter((x) => x.item.isAvailable && !x.item.isHidden)
    .sort((a, b) => a.qty - b.qty)
    .slice(0, 3);

  if (
    matchesAnyIntent(query, [
      'اعلي',
      'اكتر',
      'مبيع',
      'ركود',
      'مش شغال',
      'اصناف',
      'ضعيف',
      'تحليل',
      'best',
      'top',
      'slow',
      'low',
      'items',
      'selling',
    ])
  ) {
    return {
      text: isEn
        ? `Menu velocity for ${restName}:\n🔥 Top Performers:\n${topSellers.map((x) => `• ${x.item.nameEn} (${x.qty} sold)`).join('\n')}\n🧊 Slowest Moving (consider promos or smaller prep):\n${slowSellers.map((x) => `• ${x.item.nameEn} (${x.qty} sold)`).join('\n')}`
        : `تحليل حركة الأصناف في ${restName}:\n🔥 الأعلى مبيعاً وإقبالاً:\n${topSellers.map((x) => `• ${x.item.nameAr} (${x.qty} مرة)`).join('\n')}\n🧊 أصناف حركتها قليلة (تقدر تعمل عليها عرض أو تقلل تحضيرها):\n${slowSellers.map((x) => `• ${x.item.nameAr} (${x.qty} مرة)`).join('\n')}`,
      quickReplies: isEn
        ? [
            { label: 'Sales & Expenses Report', query: 'Give me today sales and expenses report' },
            { label: 'Overdue Checks', query: 'Are there overdue open checks?' },
          ]
        : [
            { label: 'تقرير مبيعات ومصروفات اليوم', query: 'قولي مبيعات ومصروفات النهاردة' },
            { label: 'الشيكات المتأخرة', query: 'في شيكات مفتوحة متأخرة؟' },
          ],
    };
  }

  if (matchesAnyIntent(query, ['متاخر', 'شيك', 'مفتوح', 'overdue', 'open check'])) {
    return {
      text:
        overdue.length > 0
          ? isEn
            ? `Alert: ${overdue.length} open check(s) idle >= 10 minutes in ${restName}:\n${overdue.slice(0, 5).map(({ order, minutes }) => `• Check #${order.orderNumber}${order.tableNumber ? ` (Table ${order.tableNumber})` : ''} — ${order.total.toFixed(0)} ${currency} · ${minutes} mins`).join('\n')}`
            : `تنبيه مهم في ${restName} — فيه ${overdue.length} شيك مفتوح عدّى ١٠ دقايق ولسه متقفلش:\n${overdue.slice(0, 5).map(({ order, minutes }) => `• شيك #${order.orderNumber}${order.tableNumber ? ` (ترابيزة ${order.tableNumber})` : ''} — ${order.total.toFixed(0)} ${currency} · ${minutes} دقيقة`).join('\n')}`
          : isEn
            ? `Zero open checks overdue beyond 10 minutes in ${restName}!`
            : `كله متظبط في ${restName} — مفيش ولا شيك مفتوح متأخر أكتر من ١٠ دقايق.`,
      quickReplies: isEn
        ? [{ label: 'Today Sales Summary', query: 'Give me today sales report' }]
        : [{ label: 'تقرير مبيعات اليوم', query: 'قولي مبيعات النهاردة' }],
    };
  }

  if (matchesAnyIntent(query, ['موظف', 'موظفين', 'طاوله', 'طاولات', 'صاله', 'طاقم', 'staff', 'team', 'tables', 'halls'])) {
    const activeStaff = input.staff.filter((s) => s.isActive && !s.suspendedType).length;
    const occupiedTables = input.tables.filter((t) => t.status !== 'empty').length;
    return {
      text: isEn
        ? `Team & Floor status for ${restName}: ${activeStaff}/${input.staff.length} active staff members, ${occupiedTables}/${input.tables.length} tables currently occupied across ${input.halls.length} halls, and ${input.stations.length} KDS prep stations.`
        : `وضع الفريق والصالة في ${restName}: ${activeStaff} من أصل ${input.staff.length} موظف شغالين، ${occupiedTables} من ${input.tables.length} ترابيزة مشغولة حالياً في ${input.halls.length} صالة، و${input.stations.length} محطة تحضير KDS.`,
      quickReplies: isEn
        ? [
            { label: 'Best & Slow Items', query: 'Which items sell best and which are slow?' },
            { label: 'Sales & Expenses', query: 'Give me today sales report' },
          ]
        : [
            { label: 'الأعلى مبيعاً والركود', query: 'إيه أكتر أصناف بتتباع؟' },
            { label: 'مبيعات ومصروفات اليوم', query: 'قولي مبيعات ومصروفات النهاردة' },
          ],
    };
  }

  // Default Owner Sales + Expenses + Health snapshot
  return {
    text: isEn
      ? `Daily snapshot for ${restName}:\n• Orders Today: ${todayOrders.length} (${todayRevenue.toFixed(0)} ${currency})\n• Cash vs Visa: ${cashTotal.toFixed(0)} ${currency} Cash · ${visaTotal.toFixed(0)} ${currency} Visa\n• Drawer Expenses Today: ${expensesToday.toFixed(0)} ${currency}\n• Overdue Checks (>10m): ${overdue.length}`
      : `ملخص النهاردة في ${restName}:\n• الطلبات: ${todayOrders.length} طلب بإجمالي ${todayRevenue.toFixed(0)} ${currency}\n• التوزيع: ${cashTotal.toFixed(0)} ${currency} كاش · ${visaTotal.toFixed(0)} ${currency} فيزا\n• مصروفات الدرج اليوم: ${expensesToday.toFixed(0)} ${currency}\n• شيكات مفتوحة عدت ١٠ دقايق: ${overdue.length}`,
    quickReplies: isEn
      ? [
          { label: 'Top & Low Selling Items', query: 'Which items sell best and which are slow?' },
          { label: 'Overdue Open Checks', query: 'Are there overdue open checks?' },
          { label: 'Staff & Floor Status', query: 'How are staff and tables doing?' },
        ]
      : [
          { label: 'الأعلى مبيعاً والركود', query: 'إيه أكتر أصناف بتتباع وإيه الأصناف اللي مش شغالة؟' },
          { label: 'تفاصيل الشيكات المتأخرة', query: 'في شيكات مفتوحة متأخرة؟' },
          { label: 'حالة الصالة والموظفين', query: 'أخبار الصالة والموظفين إيه؟' },
        ],
    alertCount: overdue.length,
  };
}
