import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ShoppingBag,
  Bell,
  CheckCircle2,
  Send,
  X,
  ExternalLink,
  Sun,
  Moon,
  MapPin,
  Copy,
  Check,
  UserPlus,
  LogOut,
  Heart,
  RotateCcw,
  Tag,
  Flame,
  Minus,
  Plus,
  CreditCard,
  UtensilsCrossed,
  Users,
  Sparkles,
  Banknote,
  Eye,
  Calendar,
  Gift,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { DEFAULT_MENU_STUDIO, useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import { isHappyHourActive } from '../../data/menuPreviewAssets';
import { INITIAL_CATEGORIES, INITIAL_MENU_ITEMS } from '../../data/seedStore';
import {
  buildBilingualFontCssVars,
  DEFAULT_MENU_TYPOGRAPHY,
  normalizeTypographyConfig,
} from '../../data/typographyCatalog';
import { buildWhatsAppReceiptText, buildWhatsAppShareUrl } from '../../lib/thermalPrinter';
import { supabase } from '../../lib/supabaseClient';
import { CustomerProfile, ItemSize, MenuItem, OrderType, ThemeId } from '../../types/soufra';
import { resolvePolaritySafeThemeColors } from '../../lib/contrastGuard';
import { SmartMediaFrame } from '../SmartMediaFrame';
import { DishBeforeAfterPrice, DishOfferTag } from './DishOfferBadge';
import { DishMediaViewer } from './DishMediaViewer';
import { CartEntry, MenuThemeLayouts } from './MenuThemeLayouts';
import { SmartDealsRibbon } from './SmartDealsRibbon';
import {
  AGE_GROUP_OPTIONS,
  detectMenuEntrySource,
  trackMenuEvent,
} from '../../lib/menuTelemetry';

interface PublicQrMenuViewProps {
  initialTable?: string;
  initialHall?: string;
  previewMode?: boolean;
}

function phonesMatch(a?: string, b?: string): boolean {
  const da = (a || '').replace(/\D/g, '');
  const db = (b || '').replace(/\D/g, '');
  if (!da || !db) return false;
  if (da === db) return true;
  if (da.length >= 9 && db.length >= 9) {
    return da.slice(-9) === db.slice(-9);
  }
  return false;
}

export function PublicQrMenuView({
  initialTable = 'T-01',
  initialHall = 'Main Dining',
  previewMode = false,
}: PublicQrMenuViewProps) {
  const {
    lang,
    isRtl,
    platformConfig,
    allThemes,
    activeRestaurant,
    categories: tenantCategories,
    menuItems: tenantMenuItems,
    publishedCategories,
    publishedMenuItems,
    customers,
    menuOffers,
    restaurantPromos,
    registerGuestCustomer,
    lookupGuestByPhone,
    toggleGuestFavorite,
    submitOrder,
    createServiceCall,
    updateThemeSettings,
    setActiveBranchId,
    pendingSyncCount,
    forceSyncNow,
  } = useApp();
  const isEn = lang === 'en';

  const isDemoRestaurant =
    activeRestaurant.id === 'empty_placeholder' ||
    activeRestaurant.id === 'rest_saffron' ||
    activeRestaurant.id === 'rest_smash';

  const sourceCategories = previewMode ? tenantCategories : publishedCategories;
  const sourceMenuItems = previewMode ? tenantMenuItems : publishedMenuItems;

  const categories =
    sourceCategories.length > 0
      ? sourceCategories
      : isDemoRestaurant
        ? INITIAL_CATEGORIES.filter((c) => c.restaurantId === 'rest_saffron')
        : [];
  const menuItems =
    sourceMenuItems.length > 0
      ? sourceMenuItems
      : isDemoRestaurant
        ? INITIAL_MENU_ITEMS.filter((m) => m.restaurantId === 'rest_saffron')
        : [];

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [modalItem, setModalItem] = useState<MenuItem | null>(null);
  const [selectedSizeIdx, setSelectedSizeIdx] = useState<number>(0);
  const [selectedAddons, setSelectedAddons] = useState<number[]>([]);
  const [modalQty, setModalQty] = useState<number>(1);
  const [itemNotes, setItemNotes] = useState('');
  const [modalPersonName, setModalPersonName] = useState('');
  const [activePersonName, setActivePersonName] = useState('');

  // Guest session state persisted locally per restaurant
  const [guestProfile, setGuestProfile] = useState<CustomerProfile | null>(null);
  const [guestModalOpen, setGuestModalOpen] = useState(false);
  const [guestModalTab, setGuestModalTab] = useState<'register' | 'login'>('register');
  const [guestFormName, setGuestFormName] = useState('');
  const [guestFormPhone, setGuestFormPhone] = useState('');
  const [guestFormGender, setGuestFormGender] = useState<'male' | 'female' | ''>('');
  const [guestFormAgeGroup, setGuestFormAgeGroup] = useState('');
  const [guestFormBirthDate, setGuestFormBirthDate] = useState('');
  const [guestFormOrderType, setGuestFormOrderType] = useState<OrderType>('dine_in');
  const [guestFormAddress, setGuestFormAddress] = useState('');
  const [guestAuthBusy, setGuestAuthBusy] = useState(false);
  const [guestAuthError, setGuestAuthError] = useState('');
  const [preferredOfferDate, setPreferredOfferDate] = useState('');

  // Checkout state
  const [orderType, setOrderType] = useState<OrderType>('dine_in');
  const [tableNumber, setTableNumber] = useState(initialTable);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerGender, setCustomerGender] = useState<'male' | 'female' | ''>('');
  const [customerAgeGroup, setCustomerAgeGroup] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [promoFeedback, setPromoFeedback] = useState('');
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const [menuSplashDismissed, setMenuSplashDismissed] = useState(false);
  const [floatingDismissed, setFloatingDismissed] = useState(false);
  const [copiedMenuLink, setCopiedMenuLink] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [placedOrderNumber, setPlacedOrderNumber] = useState<string>('');
  const [placedShareUrl, setPlacedShareUrl] = useState<string>('');
  const [serviceToast, setServiceToast] = useState<string>('');
  const [pendingPromoAfterSignup, setPendingPromoAfterSignup] = useState<string>('');
  const menuCanvasRef = useRef<HTMLDivElement | null>(null);
  const trackedRestViewRef = useRef<string>('');

  const [guestSessionToken, setGuestSessionToken] = useState<string>('');
  const guestStorageKey = `soufra_guest_${activeRestaurant.id}`;
  const guestSessionStorageKey = `soufra_guest_session_${activeRestaurant.id}_${(tableNumber || 'GENERAL').trim().toUpperCase()}`;

  useEffect(() => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (previewMode || isDemoRestaurant || !supabase || !uuidRegex.test(activeRestaurant.id)) {
      return;
    }
    let cancelled = false;
    try {
      const raw = localStorage.getItem(guestSessionStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { token?: string; expiresAt?: string };
        const expMs = parsed.expiresAt ? Date.parse(parsed.expiresAt) : 0;
        if (parsed.token && parsed.token.length >= 16 && expMs > Date.now() + 60_000) {
          setGuestSessionToken(parsed.token);
          return;
        }
      }
    } catch {
      // ignore invalid cache
    }

    void (async () => {
      try {
        const { data, error } = await supabase.rpc('open_guest_table_session', {
          p_rest_id: activeRestaurant.id,
          p_table_number: (tableNumber || 'GENERAL').trim() || 'GENERAL',
          p_hall_name: initialHall || '',
        });
        if (cancelled || error) return;
        const row = Array.isArray(data) ? data[0] : data;
        if (row?.guest_token) {
          setGuestSessionToken(String(row.guest_token));
          try {
            localStorage.setItem(
              guestSessionStorageKey,
              JSON.stringify({
                token: String(row.guest_token),
                expiresAt: row.expires_at ? String(row.expires_at) : new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
              }),
            );
          } catch {
            // ignore storage quota
          }
        }
      } catch {
        // ignore if RPC not yet migrated
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeRestaurant.id, guestSessionStorageKey, initialHall, isDemoRestaurant, previewMode, tableNumber]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(guestStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as CustomerProfile;
        if (parsed && parsed.phone) {
          const matchedFromState = customers.find(
            (c) => c.phone.replace(/\D/g, '') === parsed.phone.replace(/\D/g, ''),
          );
          const resolved = matchedFromState || parsed;
          setGuestProfile(resolved);
          setCustomerName(resolved.fullName);
          setActivePersonName((prev) => prev || resolved.fullName);
          setCustomerPhone(resolved.phone);
          if (resolved.gender) setCustomerGender(resolved.gender);
          if (resolved.ageGroup) setCustomerAgeGroup(resolved.ageGroup);
          setOrderType(resolved.preferredOrderType || 'dine_in');
          setDeliveryAddress(resolved.address || '');
          return;
        }
      }
      setGuestProfile(null);
    } catch {
      setGuestProfile(null);
    }
  }, [guestStorageKey, customers]);

  const activeBranch =
    activeRestaurant.branches?.find((b) => b.id === activeRestaurant.activeBranchId) ||
    activeRestaurant.branches?.[0];

  useEffect(() => {
    if (previewMode || !activeRestaurant.id || activeRestaurant.id === 'empty_placeholder') return;
    const visitKey = `${activeRestaurant.id}_${activeBranch?.id || 'main'}`;
    if (trackedRestViewRef.current === visitKey) return;
    trackedRestViewRef.current = visitKey;
    const src = detectMenuEntrySource();
    if (src === 'qr') {
      trackMenuEvent({
        restaurantId: activeRestaurant.id,
        branchId: activeBranch?.id,
        eventType: 'qr_scan',
        source: 'qr',
      });
    }
    trackMenuEvent({
      restaurantId: activeRestaurant.id,
      branchId: activeBranch?.id,
      eventType: 'menu_view',
      source: src,
    });
  }, [activeBranch?.id, activeRestaurant.id, previewMode]);

  const activeThemeMeta =
    allThemes.find((t) => t.id === activeRestaurant.activeTheme) || allThemes[0];

  const menuTypographyVars = useMemo(
    () =>
      buildBilingualFontCssVars(
        normalizeTypographyConfig(activeRestaurant.menuTypography, DEFAULT_MENU_TYPOGRAPHY),
        lang,
      ),
    [activeRestaurant.menuTypography, lang],
  );

  const availableThemes = useMemo(() => {
    const visible = allThemes.filter((t) => !platformConfig.disabledThemes.includes(t.id));
    return visible.length > 0 ? visible : allThemes;
  }, [allThemes, platformConfig.disabledThemes]);

  const menuStudio = useMemo(
    () => ({ ...DEFAULT_MENU_STUDIO, ...(activeRestaurant.menuStudio || {}) }),
    [activeRestaurant.menuStudio],
  );

  const isDarkView =
    activeRestaurant.colorMode === 'dark'
      ? true
      : activeRestaurant.colorMode === 'light'
        ? false
        : activeThemeMeta.isDark;

  const resolvedPalette = resolvePolaritySafeThemeColors(
    isDarkView,
    {
      bgHex: activeThemeMeta.lightColors?.bgHex || (!activeThemeMeta.isDark ? activeThemeMeta.bgPreview : '#FAF9F6'),
      cardHex: activeThemeMeta.lightColors?.cardHex || (!activeThemeMeta.isDark ? activeThemeMeta.cardPreview : '#FFFFFF'),
      headingHex: activeThemeMeta.lightColors?.headingHex || '#0B132B',
      textHex: activeThemeMeta.lightColors?.textHex || '#334155',
      accentHex: activeRestaurant.primaryColor || activeThemeMeta.lightColors?.accentHex || activeThemeMeta.recommendedColor,
      borderHex: activeThemeMeta.lightColors?.borderHex || '#E6D9C3',
      ...(activeRestaurant.lightThemeColors || {}),
    },
    {
      bgHex: activeThemeMeta.darkColors?.bgHex || (activeThemeMeta.isDark ? activeThemeMeta.bgPreview : '#090D16'),
      cardHex: activeThemeMeta.darkColors?.cardHex || (activeThemeMeta.isDark ? activeThemeMeta.cardPreview : '#131A29'),
      headingHex: activeThemeMeta.darkColors?.headingHex || '#F8FAFC',
      textHex: activeThemeMeta.darkColors?.textHex || '#CBD5E1',
      accentHex: activeRestaurant.primaryColor || activeThemeMeta.darkColors?.accentHex || activeThemeMeta.recommendedColor,
      borderHex: activeThemeMeta.darkColors?.borderHex || '#1E293B',
      ...(activeRestaurant.darkThemeColors || {}),
    },
  );

  const accentColor = resolvedPalette.accentHex;

  const { auto86Alerts, operatingBlueprint } = useTygos();

  const blockedAuto86Ids = useMemo(() => {
    if (!operatingBlueprint.enableAuto86) return new Set<string>();
    return new Set(
      auto86Alerts.filter((a) => a.status === 'blocked').map((a) => a.menuItemId),
    );
  }, [auto86Alerts, operatingBlueprint.enableAuto86]);

  const availableItems = useMemo(
    () =>
      menuItems.filter(
        (item) =>
          item.isAvailable &&
          !item.isHidden &&
          !(activeBranch && item.disabledBranchIds?.includes(activeBranch.id)) &&
          !blockedAuto86Ids.has(item.id),
      ),
    [menuItems, activeBranch, blockedAuto86Ids],
  );

  const visibleItems = useMemo(() => {
    return availableItems.filter((item) => {
      if (favoritesOnly && guestProfile) {
        if (!guestProfile.favoriteItemIds.includes(item.id)) return false;
      }
      if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.nameAr.toLowerCase().includes(q) ||
          item.nameEn.toLowerCase().includes(q) ||
          item.descriptionAr.toLowerCase().includes(q) ||
          item.descriptionEn.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [availableItems, favoritesOnly, guestProfile, searchQuery, selectedCategory]);

  // Reveal all .rouh-reveal dish cards cleanly without ever trapping filtered cards at opacity 0
  useEffect(() => {
    const root = menuCanvasRef.current;
    if (!root) return;
    const nodes = Array.from(root.querySelectorAll<HTMLElement>('.rouh-reveal'));
    if (nodes.length === 0) return;
    if (menuStudio.motionStyle === 'none' || typeof IntersectionObserver === 'undefined') {
      nodes.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const vh = window.innerHeight || 800;
    nodes.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 1.1) {
        el.classList.add('is-visible');
      }
    });
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: '80px' },
    );
    nodes.forEach((el) => {
      if (!el.classList.contains('is-visible')) observer.observe(el);
    });
    const safetyTimer = window.setTimeout(() => {
      nodes.forEach((el) => el.classList.add('is-visible'));
    }, 380);
    return () => {
      observer.disconnect();
      window.clearTimeout(safetyTimer);
    };
  }, [
    activeRestaurant.activeTheme,
    menuStudio.motionStyle,
    selectedCategory,
    searchQuery,
    visibleItems.length,
  ]);

  const activeOffers = useMemo(
    () =>
      menuOffers.filter((o) => {
        if (!o.isActive) return false;
        if (o.targetPhone && o.targetPhone.trim().length > 0) {
          if (previewMode) return true;
          return Boolean(guestProfile && phonesMatch(o.targetPhone, guestProfile.phone));
        }
        return true;
      }),
    [menuOffers, previewMode, guestProfile],
  );
  const topOffers = activeOffers.filter((o) => o.placement === 'top');
  const aboveGridOffers = activeOffers.filter((o) => o.placement === 'above_grid');
  const inFeedOffers = activeOffers.filter((o) => o.placement === 'in_feed');
  const belowGridOffers = activeOffers.filter((o) => o.placement === 'below_grid');
  const floatingOffers = activeOffers.filter((o) => o.placement === 'floating');
  const welcomePopupOffer = activeOffers.find((o) => o.placement === 'popup_welcome');
  const fullscreenSplashOffer = activeOffers.find((o) => o.placement === 'fullscreen_splash');

  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);
  const cartSubtotal = cart.reduce((s, c) => s + c.unitPrice * c.quantity, 0);

  const appliedPromoRecord = useMemo(() => {
    if (!appliedPromoCode) return null;
    return (
      restaurantPromos.find(
        (p) => p.isActive && p.code.toUpperCase() === appliedPromoCode.toUpperCase(),
      ) || null
    );
  }, [appliedPromoCode, restaurantPromos]);

  const happyHourLive = useMemo(
    () => isHappyHourActive(menuStudio.happyHour),
    [menuStudio.happyHour],
  );

  const happyHourDiscountAmount = useMemo(() => {
    if (!happyHourLive || cartSubtotal <= 0 || !menuStudio.happyHour) return 0;
    const pct = Math.max(0, Math.min(80, menuStudio.happyHour.discountPercent || 0));
    return (cartSubtotal * pct) / 100;
  }, [happyHourLive, cartSubtotal, menuStudio.happyHour]);

  const promoDiscountAmount = useMemo(() => {
    if (!appliedPromoRecord || cartSubtotal <= 0) return 0;
    if (cartSubtotal < (appliedPromoRecord.minOrder || 0)) return 0;
    if (appliedPromoRecord.promoType === 'percent') {
      return (cartSubtotal * appliedPromoRecord.value) / 100;
    }
    if (appliedPromoRecord.promoType === 'fixed') {
      return Math.min(cartSubtotal, appliedPromoRecord.value);
    }
    return 0;
  }, [appliedPromoRecord, cartSubtotal]);

  const discountAmount = Math.min(cartSubtotal, promoDiscountAmount + happyHourDiscountAmount);

  const serviceChargeAmount = useMemo(() => {
    if (orderType !== 'dine_in') return 0;
    if (appliedPromoRecord?.promoType === 'waive_service') return 0;
    const serviceBase = Math.max(0, cartSubtotal - discountAmount);
    return (serviceBase * (activeRestaurant.serviceCharge || 0)) / 100;
  }, [activeRestaurant.serviceCharge, appliedPromoRecord, cartSubtotal, discountAmount, orderType]);

  const taxAmount = useMemo(() => {
    const taxable = Math.max(0, cartSubtotal - discountAmount);
    return (taxable * (activeRestaurant.taxRate || 0)) / 100;
  }, [activeRestaurant.taxRate, cartSubtotal, discountAmount]);

  const finalCartTotal = Math.max(0, cartSubtotal + serviceChargeAmount + taxAmount - discountAmount);

  const shareMenuUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const targetSlug = activeBranch?.menuSlug || activeRestaurant.slug;
    return `${window.location.origin}/m/${encodeURIComponent(targetSlug)}`;
  }, [activeBranch?.menuSlug, activeRestaurant.slug]);

  const handleCopyMenuLink = async () => {
    if (!shareMenuUrl) return;
    try {
      await navigator.clipboard.writeText(shareMenuUrl);
      setCopiedMenuLink(true);
      setTimeout(() => setCopiedMenuLink(false), 2500);
    } catch {
      // ignore clipboard fallback
    }
  };

  const applyPromoCodeString = (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) return;
    const found = restaurantPromos.find((p) => p.isActive && p.code.toUpperCase() === clean);
    if (!found) {
      setPromoFeedback(isEn ? 'Invalid or inactive promo code.' : 'كود الخصم غير صحيح أو غير مفعل.');
      return;
    }
    if (cartSubtotal > 0 && cartSubtotal < found.minOrder) {
      setPromoFeedback(
        isEn
          ? `Minimum order ${found.minOrder} ${activeRestaurant.currency} required.`
          : `الحد الأدنى لتطبيق الكود هو ${found.minOrder} ${activeRestaurant.currency}.`,
      );
      return;
    }
    setAppliedPromoCode(found.code);
    setPromoInput(found.code);
    const kindHint =
      found.promoType === 'free_delivery'
        ? isEn
          ? 'Free Delivery unlocked!'
          : 'تم تفعيل التوصيل المجاني!'
        : found.promoType === 'bogo'
          ? isEn
            ? 'Buy 2 Get 1 gift unlocked!'
            : 'تم تفعيل عرض اشتري 2 واحصل على 1!'
          : isEn
            ? `Promo ${found.code} applied!`
            : `تم تطبيق كود الخصم ${found.code} بنجاح ✓`;
    setPromoFeedback(kindHint);
  };

  const handleClaimOfferCta = async (offer: (typeof activeOffers)[number]) => {
    const code = (offer.promoCode || '').trim().toUpperCase();
    if (code) {
      try {
        await navigator.clipboard?.writeText(code);
      } catch {
        // ignore clipboard permission errors
      }
      if (offer.requireSignupCopyFlow && !guestProfile) {
        setPendingPromoAfterSignup(code);
        setGuestModalTab('register');
        setGuestModalOpen(true);
        setServiceToast(
          isEn
            ? `Code ${code} copied! Complete quick signup below to unlock your gift.`
            : `تم نسخ الكود ${code}! أكمل تسجيل اسمك ورقمك لتفعيل الخصم فوراً.`,
        );
        window.setTimeout(() => setServiceToast(''), 4000);
        return;
      }
      applyPromoCodeString(code);
      setServiceToast(
        isEn ? `Promo ${code} copied & applied!` : `تم نسخ وتطبيق الكود ${code} ✓`,
      );
      window.setTimeout(() => setServiceToast(''), 3200);
    } else if (offer.requireSignupCopyFlow && !guestProfile) {
      setGuestModalTab('register');
      setGuestModalOpen(true);
      return;
    }
    setCartOpen(true);
  };

  const resolveActivePerson = () => {
    const clean = (activePersonName || customerName || guestProfile?.fullName || '').trim();
    return clean || undefined;
  };

  const handleSelectCategory = (catId: string) => {
    setSelectedCategory(catId);
    if (!previewMode && catId !== 'all') {
      const cat = categories.find((c) => c.id === catId);
      trackMenuEvent({
        restaurantId: activeRestaurant.id,
        branchId: activeBranch?.id,
        eventType: 'category_click',
        categoryId: catId,
        categoryName: isEn ? cat?.nameEn || cat?.nameAr || '' : cat?.nameAr || cat?.nameEn || '',
      });
    }
  };

  const quickAddToCart = (item: MenuItem) => {
    const person = resolveActivePerson();
    const key = `${item.id}_default_${person || 'shared'}`;
    if (!previewMode) {
      trackMenuEvent({
        restaurantId: activeRestaurant.id,
        branchId: activeBranch?.id,
        eventType: 'add_to_cart',
        categoryId: item.categoryId,
        menuItemId: item.id,
        itemName: isEn ? item.nameEn : item.nameAr,
      });
    }
    setCart((prev) => {
      const found = prev.find((e) => e.key === key);
      if (found) {
        return prev.map((e) => (e.key === key ? { ...e, quantity: e.quantity + 1 } : e));
      }
      return [
        ...prev,
        {
          key,
          item,
          addonNames: [],
          unitPrice: item.basePrice,
          quantity: 1,
          guestName: person,
        },
      ];
    });
  };

  const quickAddVariantToCart = (item: MenuItem, size: ItemSize) => {
    const person = resolveActivePerson();
    const sizeName = isEn ? size.nameEn : size.nameAr;
    const key = `${item.id}_${sizeName}_${person || 'shared'}`;
    if (!previewMode) {
      trackMenuEvent({
        restaurantId: activeRestaurant.id,
        branchId: activeBranch?.id,
        eventType: 'add_to_cart',
        categoryId: item.categoryId,
        menuItemId: item.id,
        itemName: isEn ? item.nameEn : item.nameAr,
      });
    }
    setCart((prev) => {
      const found = prev.find((e) => e.key === key);
      if (found) {
        return prev.map((e) => (e.key === key ? { ...e, quantity: e.quantity + 1 } : e));
      }
      return [
        ...prev,
        {
          key,
          item,
          sizeName,
          addonNames: [],
          unitPrice: size.price,
          quantity: 1,
          guestName: person,
        },
      ];
    });
  };

  const decrementQuickCart = (itemId: string) => {
    const person = resolveActivePerson();
    const preferredKey = `${itemId}_default_${person || 'shared'}`;
    setCart((prev) => {
      const target =
        prev.find((e) => e.key === preferredKey) ||
        [...prev].reverse().find((e) => e.item.id === itemId);
      if (!target) return prev;
      return prev
        .map((e) => (e.key === target.key ? { ...e, quantity: e.quantity - 1 } : e))
        .filter((e) => e.quantity > 0);
    });
  };

  const updateCartEntryQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((e) => (e.key === key ? { ...e, quantity: e.quantity + delta } : e))
        .filter((e) => e.quantity > 0),
    );
  };

  const updateCartEntryGuestName = (key: string, guestName: string) => {
    setCart((prev) =>
      prev.map((e) => (e.key === key ? { ...e, guestName: guestName || undefined } : e)),
    );
  };

  const openCustomizeModal = (item: MenuItem) => {
    setModalItem(item);
    setSelectedSizeIdx(0);
    setSelectedAddons([]);
    setModalQty(1);
    setItemNotes('');
    setModalPersonName(activePersonName || customerName || guestProfile?.fullName || '');
    if (!previewMode) {
      trackMenuEvent({
        restaurantId: activeRestaurant.id,
        branchId: activeBranch?.id,
        eventType: 'item_click',
        categoryId: item.categoryId,
        menuItemId: item.id,
        itemName: isEn ? item.nameEn : item.nameAr,
      });
    }
  };

  const modalComputedUnitPrice = useMemo(() => {
    if (!modalItem) return 0;
    const size = modalItem.sizes[selectedSizeIdx];
    const addons = selectedAddons.map((idx) => modalItem.addons[idx]).filter(Boolean);
    return (size ? size.price : modalItem.basePrice) + addons.reduce((s, a) => s + a.price, 0);
  }, [modalItem, selectedAddons, selectedSizeIdx]);

  const confirmModalAdd = () => {
    if (!modalItem) return;
    if (!previewMode) {
      trackMenuEvent({
        restaurantId: activeRestaurant.id,
        branchId: activeBranch?.id,
        eventType: 'add_to_cart',
        categoryId: modalItem.categoryId,
        menuItemId: modalItem.id,
        itemName: isEn ? modalItem.nameEn : modalItem.nameAr,
      });
    }
    const size = modalItem.sizes[selectedSizeIdx];
    const addons = selectedAddons.map((idx) => modalItem.addons[idx]).filter(Boolean);
    const unitPrice = modalComputedUnitPrice;
    const sizeName = size ? (isEn ? size.nameEn : size.nameAr) : undefined;
    const addonNames = addons.map((a) => (isEn ? a.nameEn : a.nameAr));
    const person = modalPersonName.trim() || resolveActivePerson();
    if (modalPersonName.trim()) {
      setActivePersonName(modalPersonName.trim());
    }
    const key = `${modalItem.id}_${sizeName || 'std'}_${addonNames.join(',')}_${itemNotes}_${person || 'shared'}`;

    setCart((prev) => {
      const existing = prev.find((e) => e.key === key);
      if (existing) {
        return prev.map((e) =>
          e.key === key ? { ...e, quantity: e.quantity + modalQty } : e,
        );
      }
      return [
        ...prev,
        {
          key,
          item: modalItem,
          sizeName,
          addonNames,
          unitPrice,
          quantity: modalQty,
          notes: itemNotes,
          guestName: person,
        },
      ];
    });
    setModalItem(null);
  };

  const handleToggleFavorite = async (itemId: string) => {
    if (!guestProfile) {
      setGuestModalTab('register');
      setGuestModalOpen(true);
      setServiceToast(
        isEn
          ? 'Sign in or register as a guest to save favorites!'
          : 'سجّل اسمك ورقمك لحفظ أطباقك المفضلة والرجوع إليها في أي زيارة!',
      );
      setTimeout(() => setServiceToast(''), 3500);
      return;
    }
    const nextFavs = await toggleGuestFavorite(
      activeRestaurant.id,
      guestProfile.phone,
      itemId,
    );
    const updated = { ...guestProfile, favoriteItemIds: nextFavs };
    setGuestProfile(updated);
    try {
      localStorage.setItem(guestStorageKey, JSON.stringify(updated));
    } catch {
      // ignore storage error
    }
  };

  const handleReorderLastOrder = () => {
    if (!guestProfile || guestProfile.lastOrderItems.length === 0) return;
    const addedEntries: CartEntry[] = [];
    for (const snap of guestProfile.lastOrderItems) {
      const liveItem =
        availableItems.find((m) => m.id === snap.menuItemId) ||
        availableItems.find((m) => m.nameAr === snap.nameAr || m.nameEn === snap.nameEn);
      if (!liveItem) continue;
      addedEntries.push({
        key: `${liveItem.id}_${snap.sizeName || 'std'}_${(snap.addonNames || []).join(',')}_reorder`,
        item: liveItem,
        sizeName: snap.sizeName,
        addonNames: snap.addonNames || [],
        unitPrice: snap.unitPrice || liveItem.basePrice,
        quantity: snap.quantity || 1,
      });
    }
    if (addedEntries.length === 0) {
      setServiceToast(
        isEn
          ? 'Previous dishes are currently unavailable on the menu.'
          : 'أصناف طلبك السابق غير متوفرة حالياً في المنيو.',
      );
      setTimeout(() => setServiceToast(''), 3000);
      return;
    }
    setCart(addedEntries);
    setCartOpen(true);
    setServiceToast(
      isEn
        ? 'Loaded your previous order into the cart!'
        : 'تم تجهيز نفس طلبك السابق في السلة بنقرة واحدة!',
    );
    setTimeout(() => setServiceToast(''), 3000);
  };

  const handleGuestRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestFormName.trim() || !guestFormPhone.trim()) {
      setGuestAuthError(
        isEn ? 'Please enter your name and phone number.' : 'يرجى كتابة الاسم ورقم الهاتف.',
      );
      return;
    }
    setGuestAuthBusy(true);
    setGuestAuthError('');
    try {
      const profile = await registerGuestCustomer({
        restaurantId: activeRestaurant.id,
        fullName: guestFormName.trim(),
        phone: guestFormPhone.trim(),
        preferredOrderType: guestFormOrderType,
        gender: guestFormGender || undefined,
        ageGroup: guestFormAgeGroup || undefined,
        address: guestFormAddress.trim(),
        birthDate: guestFormBirthDate || undefined,
        branchId: activeBranch?.id,
        branchName: activeBranch ? (isEn ? activeBranch.nameEn : activeBranch.nameAr) : undefined,
      });
      if (profile) {
        setGuestProfile(profile);
        setCustomerName(profile.fullName);
        setActivePersonName((prev) => prev || profile.fullName);
        setCustomerPhone(profile.phone);
        if (profile.gender) setCustomerGender(profile.gender);
        if (profile.ageGroup) setCustomerAgeGroup(profile.ageGroup);
        setOrderType(profile.preferredOrderType);
        setDeliveryAddress(profile.address || '');
        try {
          localStorage.setItem(guestStorageKey, JSON.stringify(profile));
        } catch {
          // ignore
        }
        if (pendingPromoAfterSignup) {
          applyPromoCodeString(pendingPromoAfterSignup);
          setPendingPromoAfterSignup('');
        } else if (!profile.firstOrderDiscountUsed) {
          const welcomePromo = restaurantPromos.find(
            (p) => p.isActive && p.code.toUpperCase() === 'WELCOME10',
          );
          if (welcomePromo) {
            setAppliedPromoCode(welcomePromo.code);
            setPromoInput(welcomePromo.code);
          }
        }
        setGuestModalOpen(false);
        setServiceToast(
          isEn
            ? `Welcome ${profile.fullName}! Your guest profile is active.`
            : `أهلاً بك يا ${profile.fullName}! تم تسجيل دخولك بنجاح.`,
        );
        setTimeout(() => setServiceToast(''), 3500);
      }
    } finally {
      setGuestAuthBusy(false);
    }
  };

  const handleGuestLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestFormPhone.trim()) {
      setGuestAuthError(isEn ? 'Enter your phone number.' : 'أدخل رقم الهاتف المسجل.');
      return;
    }
    setGuestAuthBusy(true);
    setGuestAuthError('');
    try {
      const found = await lookupGuestByPhone(
        activeRestaurant.id,
        guestFormPhone.trim(),
        guestSessionToken || undefined,
      );
      if (!found) {
        setGuestAuthError(
          isEn
            ? 'Phone number not registered yet. Switch to Quick Sign Up tab!'
            : 'هذا الرقم غير مسجل لدينا بعد. اضغط على تبويب "تسجيل عميل جديد" للتسجيل في ثوانٍ!',
        );
        return;
      }
      setGuestProfile(found);
      setCustomerName(found.fullName);
      setActivePersonName((prev) => prev || found.fullName);
      setCustomerPhone(found.phone);
      setOrderType(found.preferredOrderType);
      setDeliveryAddress(found.address || '');
      try {
        localStorage.setItem(guestStorageKey, JSON.stringify(found));
      } catch {
        // ignore
      }
      setGuestModalOpen(false);
      if (pendingPromoAfterSignup) {
        applyPromoCodeString(pendingPromoAfterSignup);
        setPendingPromoAfterSignup('');
      }
      setServiceToast(
        isEn
          ? `Welcome back ${found.fullName}!`
          : `أهلاً بعودتك ${found.fullName}! تم استعادة بياناتك ومفضلاتك.`,
      );
      setTimeout(() => setServiceToast(''), 3500);
    } finally {
      setGuestAuthBusy(false);
    }
  };

  const handleGuestSignOut = () => {
    setGuestProfile(null);
    setFavoritesOnly(false);
    try {
      localStorage.removeItem(guestStorageKey);
    } catch {
      // ignore
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      const finalName = customerName.trim() || guestProfile?.fullName || (isEn ? 'Table Guest' : 'ضيف الطاولة');
      const finalPhone = customerPhone.trim() || guestProfile?.phone || '';
      const resolvedGender = customerGender || guestProfile?.gender || '';
      const resolvedAgeGroup = customerAgeGroup || guestProfile?.ageGroup || '';
      const order = await submitOrder({
        restaurantId: activeRestaurant.id,
        customerName: finalName,
        customerPhone: finalPhone,
        customerGender: resolvedGender,
        customerAgeGroup: resolvedAgeGroup,
        orderType,
        branchId: activeBranch?.id,
        branchName: activeBranch ? (isEn ? activeBranch.nameEn : activeBranch.nameAr) : undefined,
        hallName: orderType === 'dine_in' ? initialHall : undefined,
        tableNumber: orderType === 'dine_in' ? tableNumber : undefined,
        deliveryAddress: orderType === 'delivery' ? deliveryAddress : undefined,
        discountAmount,
        promoCode:
          appliedPromoRecord?.code ||
          (happyHourDiscountAmount > 0 ? 'HAPPY_HOUR' : undefined),
        items: cart.map((c) => ({
          menuItem: c.item,
          quantity: c.quantity,
          sizeName: c.sizeName,
          addonNames: c.addonNames,
          unitPrice: c.unitPrice,
          notes: c.notes,
          guestName: c.guestName,
        })),
      });
      if (!previewMode) {
        trackMenuEvent({
          restaurantId: activeRestaurant.id,
          branchId: activeBranch?.id,
          eventType: 'order_placed',
          orderType,
          gender: resolvedGender,
          ageGroup: resolvedAgeGroup,
        });
      }

      if (guestProfile) {
        const updatedGuest: CustomerProfile = {
          ...guestProfile,
          totalOrders: guestProfile.totalOrders + 1,
          firstOrderDiscountUsed: true,
          lastOrderItems: cart.map((c) => ({
            menuItemId: c.item.id,
            nameAr: c.item.nameAr,
            nameEn: c.item.nameEn,
            quantity: c.quantity,
            unitPrice: c.unitPrice,
            sizeName: c.sizeName,
            addonNames: c.addonNames,
          })),
          lastVisitAt: new Date().toISOString(),
        };
        setGuestProfile(updatedGuest);
        try {
          localStorage.setItem(guestStorageKey, JSON.stringify(updatedGuest));
        } catch {
          // ignore
        }
      }

      const targetPhone =
        activeRestaurant.whatsappConfig.sharePhone || activeRestaurant.whatsappNumber || '';
      const receiptText = buildWhatsAppReceiptText(activeRestaurant, order, lang);
      setPlacedShareUrl(buildWhatsAppShareUrl(targetPhone, receiptText));
      setPlacedOrderNumber(order.orderNumber);
      setCart([]);
      setCartOpen(false);
      setAppliedPromoCode('');
      setPromoFeedback('');
    } finally {
      setSubmitting(false);
    }
  };

  const triggerServiceCall = (
    type:
      | 'call_waiter'
      | 'clean_table'
      | 'request_napkins'
      | 'request_bill_cash'
      | 'request_bill_card'
      | 'cutlery_water'
      | 'request_menu',
  ) => {
    const baseGuestName =
      customerName || activePersonName || guestProfile?.fullName || (isEn ? 'Guest' : 'ضيف');
    const dbCallType = type === 'request_menu' ? 'call_waiter' : type;
    const displayGuestName =
      type === 'request_menu'
        ? `${baseGuestName} · ${isEn ? 'Paper Menu' : 'طلب منيو'}`
        : baseGuestName;

    createServiceCall({
      restaurantId: activeRestaurant.id,
      hallName: initialHall,
      tableNumber,
      guestName: displayGuestName,
      callType: dbCallType,
    });
    const labels: Record<typeof type, { ar: string; en: string }> = {
      call_waiter: {
        ar: `تم استدعاء الكابتن لتسجيل الأوردر — طاولة ${tableNumber}`,
        en: `Captain called to take your order — Table ${tableNumber}`,
      },
      cutlery_water: {
        ar: `تم طلب مياه وأدوات مائدة لطاولة ${tableNumber}`,
        en: `Water & cutlery requested for Table ${tableNumber}`,
      },
      request_menu: {
        ar: `تم طلب منيو ورقي لطاولة ${tableNumber}`,
        en: `Printed menu requested for Table ${tableNumber}`,
      },
      clean_table: {
        ar: `تم إرسال طلب تنظيف الطاولة ${tableNumber}`,
        en: `Table cleaning requested for Table ${tableNumber}`,
      },
      request_napkins: {
        ar: `تم طلب مناديل لطاولة ${tableNumber}`,
        en: `Napkins requested for Table ${tableNumber}`,
      },
      request_bill_cash: {
        ar: `تم طلب الشيك (كاش) لطاولة ${tableNumber}`,
        en: `Cash check requested for Table ${tableNumber}`,
      },
      request_bill_card: {
        ar: `تم طلب الشيك + ماكينة الفيزا لطاولة ${tableNumber}`,
        en: `Card check & POS requested for Table ${tableNumber}`,
      },
    };
    setServiceToast(isEn ? labels[type].en : labels[type].ar);
    setServiceModalOpen(false);
    setTimeout(() => setServiceToast(''), 3500);
  };

  const cartPeopleList = useMemo(() => {
    const seen = new Set<string>();
    for (const c of cart) {
      if (c.guestName?.trim()) seen.add(c.guestName.trim());
    }
    return Array.from(seen);
  }, [cart]);

  const perPersonBreakdown = useMemo(() => {
    const groups = new Map<string, { label: string; items: CartEntry[]; subtotal: number }>();
    for (const entry of cart) {
      const label = entry.guestName?.trim() || (isEn ? 'Table / Shared' : 'مشترك / الطاولة');
      const cur = groups.get(label) || { label, items: [], subtotal: 0 };
      cur.items.push(entry);
      cur.subtotal += entry.unitPrice * entry.quantity;
      groups.set(label, cur);
    }
    const extraRatio = cartSubtotal > 0 ? (finalCartTotal - cartSubtotal) / cartSubtotal : 0;
    return Array.from(groups.values()).map((g) => ({
      ...g,
      totalDue: Math.max(0, g.subtotal + g.subtotal * extraRatio),
    }));
  }, [cart, cartSubtotal, finalCartTotal, isEn]);

  const renderOfferCard = (offer: typeof activeOffers[number]) => {
    const title = isEn ? offer.titleEn : offer.titleAr;
    const sub = isEn ? offer.subtitleEn : offer.subtitleAr;
    const ctaText = isEn
      ? offer.ctaLabelEn || (offer.promoCode ? `Apply ${offer.promoCode}` : 'Claim Offer')
      : offer.ctaLabelAr || (offer.promoCode ? `تفعيل كود ${offer.promoCode}` : 'احصل على العرض');
    const bgOpacity = Math.min(1, Math.max(0.06, (offer.backgroundOpacity ?? 30) / 100));
    const waPhone =
      activeRestaurant.whatsappConfig.sharePhone || activeRestaurant.whatsappNumber || '';
    const dateConfirmUrl =
      offer.askPreferredDate && waPhone
        ? buildWhatsAppShareUrl(
            waPhone,
            isEn
              ? `Hi ${activeRestaurant.nameEn}! I'd like to book the birthday package "${title}"${preferredOfferDate ? ` on ${preferredOfferDate}` : ''}. Name: ${guestProfile?.fullName || customerName || ''}`
              : `مرحباً ${activeRestaurant.nameAr}! أرغب في حجز عرض "${title}"${preferredOfferDate ? ` بتاريخ ${preferredOfferDate}` : ''}. الاسم: ${guestProfile?.fullName || customerName || ''}`,
          )
        : '';

    return (
      <motion.div
        key={offer.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{
          opacity: offer.animation === 'fade' ? [0.75, 1, 0.75] : 1,
          y: offer.animation === 'bounce' ? [0, -4, 0] : 0,
        }}
        transition={
          offer.animation === 'bounce'
            ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
            : offer.animation === 'fade'
              ? { duration: 3, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.35 }
        }
        className={`relative rounded-xl px-4 py-3 overflow-hidden shadow-sm border border-white/15 ${
          offer.animation === 'orbit' ? 'ring-2 ring-amber-400/60' : ''
        }`}
        style={{ backgroundColor: offer.bgColor, color: offer.textColor }}
      >
        {/* Layer 1: Optional Translucent Background Photo */}
        {offer.backgroundImageUrl && (
          <>
            <img
              src={offer.backgroundImageUrl}
              alt=""
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover z-0"
              style={{ opacity: bgOpacity }}
            />
            <div className="pointer-events-none absolute inset-0 z-0 bg-black/25" />
          </>
        )}

        {/* Orbit Glow Ring Decoration */}
        {offer.animation === 'orbit' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -end-12 w-36 h-36 rounded-full border-2 border-dashed border-white/35 animate-soufra-orbit-ring z-0"
          />
        )}

        {/* Layer 2: Foreground Content & Optional Video */}
        <div className="relative z-10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {offer.animation === 'marquee' ? (
              <div className="flex-1 min-w-[200px] overflow-hidden">
                <div
                  className={`${
                    offer.marqueeDirection === 'rtl'
                      ? 'animate-soufra-marquee-rtl'
                      : offer.marqueeDirection === 'ltr'
                        ? 'animate-soufra-marquee-ltr'
                        : isRtl
                          ? 'animate-soufra-marquee-rtl'
                          : 'animate-soufra-marquee-ltr'
                  } gap-8 text-xs font-bold`}
                >
                  <span>
                    {title} {sub ? `— ${sub}` : ''}
                  </span>
                  <span>
                    {title} {sub ? `— ${sub}` : ''}
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-0.5 flex-1 min-w-[200px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs sm:text-sm font-bold">{title}</span>
                  {offer.packagePricePerPerson && offer.packagePricePerPerson > 0 && (
                    <span className="px-2 py-0.5 rounded bg-black/25 text-[10px] font-mono font-bold tabular-nums">
                      {offer.packagePricePerPerson} {activeRestaurant.currency} / {isEn ? 'person' : 'فرد'}
                    </span>
                  )}
                  {previewMode && offer.targetPhone && (
                    <span className="px-2 py-0.5 rounded bg-black/25 text-[10px] font-mono">
                      {isEn ? `Targeted: ${offer.targetPhone}` : `مخصص لـ: ${offer.targetPhone}`}
                    </span>
                  )}
                </div>
                {sub && <div className="text-[11px] opacity-95">{sub}</div>}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {offer.askPreferredDate && (
                <div className="flex items-center gap-1.5 bg-white/15 rounded-lg px-2 py-1">
                  <Calendar className="w-3.5 h-3.5 opacity-90" />
                  <input
                    type="date"
                    value={preferredOfferDate}
                    onChange={(e) => setPreferredOfferDate(e.target.value)}
                    aria-label={isEn ? 'Preferred date' : 'تاريخ الاحتفال المفضل'}
                    className="bg-transparent text-[11px] font-mono outline-none"
                  />
                  {dateConfirmUrl && (
                    <a
                      href={dateConfirmUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2 py-1 rounded bg-white text-slate-900 text-[10px] font-bold hover:opacity-90"
                    >
                      {isEn ? 'Confirm Date' : 'تأكيد الموعد'}
                    </a>
                  )}
                </div>
              )}

              {(offer.promoCode || offer.ctaLabelAr || offer.ctaLabelEn || offer.requireSignupCopyFlow) && (
                <button
                  type="button"
                  onClick={() => void handleClaimOfferCta(offer)}
                  className="px-3 py-1.5 rounded-lg bg-white text-slate-900 hover:opacity-90 text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 shadow-sm"
                >
                  <Tag className="w-3.5 h-3.5 text-amber-600" />
                  <span>{ctaText}</span>
                </button>
              )}
            </div>
          </div>

          {offer.videoUrl && offer.placement !== 'top' && (
            <div className="pt-1">
              <SmartMediaFrame
                url={offer.videoUrl}
                kindHint="video"
                aspectPreset={offer.aspectPreset || 'auto'}
                stagedDelayMs={420}
                lazyOnVisible
                compact={offer.placement !== 'in_feed'}
                constrainPortraitWidth
                title={title}
                isEn={isEn}
                className={offer.placement === 'in_feed' ? 'max-w-xl mx-auto' : 'max-w-sm'}
              />
            </div>
          )}
        </div>
      </motion.div>
    );
  };

  return (
    <div
      ref={menuCanvasRef}
      data-motion={menuStudio.motionStyle}
      data-tilt={menuStudio.tilt3D ? 'on' : 'off'}
      data-shine={menuStudio.shineEffect ? 'on' : 'off'}
      data-display-mode={menuStudio.displayMode || 'animated'}
      data-surface-style={menuStudio.surfaceStyle || 'bordered'}
      data-image-shape={menuStudio.imageShape || 'default'}
      data-density={menuStudio.densityMode || 'comfortable'}
      data-custom-radius="on"
      className="min-h-screen transition-colors pb-16 soufra-menu-canvas theme-canvas"
      style={{
        ...menuTypographyVars,
        backgroundColor: resolvedPalette.bgHex,
        color: resolvedPalette.headingHex,
        ['--color-base-100' as string]: resolvedPalette.bgHex,
        ['--color-base-200' as string]: resolvedPalette.cardHex,
        ['--color-base-300' as string]: resolvedPalette.borderHex,
        ['--color-base-content' as string]: resolvedPalette.headingHex,
        ['--color-primary' as string]: resolvedPalette.accentHex,
        ['--color-primary-content' as string]: '#FFFFFF',
        ['--color-secondary' as string]: resolvedPalette.accentHex,
        ['--color-accent' as string]: resolvedPalette.accentHex,
        ['--radius-box' as string]: `${menuStudio.cardRadiusPx}px`,
        ['--radius-btn' as string]: `${Math.max(4, Math.round(menuStudio.cardRadiusPx * 0.65))}px`,
        ['--soufra-bg' as string]: resolvedPalette.bgHex,
        ['--soufra-card' as string]: resolvedPalette.cardHex,
        ['--soufra-heading' as string]: resolvedPalette.headingHex,
        ['--soufra-text' as string]: resolvedPalette.textHex,
        ['--soufra-accent' as string]: resolvedPalette.accentHex,
        ['--soufra-border' as string]: resolvedPalette.borderHex,
        ['--soufra-radius' as string]: `${menuStudio.cardRadiusPx}px`,
      }}
    >
      {/* Full-Screen Entry Promotional Splash Modal (When Configured by Restaurant Owner) */}
      <AnimatePresence>
        {fullscreenSplashOffer && !menuSplashDismissed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMenuSplashDismissed(true)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 14 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl border border-white/20 max-h-[90vh] overflow-y-auto"
              style={{
                backgroundColor: fullscreenSplashOffer.bgColor || '#0E1B3D',
                color: fullscreenSplashOffer.textColor || '#FFFFFF',
              }}
            >
              {fullscreenSplashOffer.backgroundImageUrl && (
                <>
                  <img
                    src={fullscreenSplashOffer.backgroundImageUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="pointer-events-none absolute inset-0 w-full h-full object-cover z-0"
                    style={{
                      opacity: Math.min(
                        1,
                        Math.max(0.08, (fullscreenSplashOffer.backgroundOpacity ?? 35) / 100),
                      ),
                    }}
                  />
                  <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-t from-black/75 via-black/40 to-black/30" />
                </>
              )}

              <div className="relative z-10 p-6 sm:p-7 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-xs font-bold opacity-95">
                    <Gift className="w-4 h-4 text-amber-400" />
                    <span>{isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMenuSplashDismissed(true)}
                    aria-label={isEn ? 'Close offer' : 'إغلاق العرض'}
                    className="w-10 h-10 rounded-full bg-black/35 hover:bg-black/60 text-white flex items-center justify-center transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-1.5 text-center">
                  <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                    {isEn ? fullscreenSplashOffer.titleEn : fullscreenSplashOffer.titleAr}
                  </h2>
                  {(fullscreenSplashOffer.subtitleAr || fullscreenSplashOffer.subtitleEn) && (
                    <p className="text-xs sm:text-sm opacity-90 leading-relaxed max-w-md mx-auto">
                      {isEn ? fullscreenSplashOffer.subtitleEn : fullscreenSplashOffer.subtitleAr}
                    </p>
                  )}
                </div>

                {fullscreenSplashOffer.videoUrl && (
                  <SmartMediaFrame
                    url={fullscreenSplashOffer.videoUrl}
                    kindHint="video"
                    aspectPreset={fullscreenSplashOffer.aspectPreset || 'auto'}
                    stagedDelayMs={220}
                    lazyOnVisible={false}
                    constrainPortraitWidth
                    title={isEn ? fullscreenSplashOffer.titleEn : fullscreenSplashOffer.titleAr}
                    isEn={isEn}
                  />
                )}

                <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuSplashDismissed(true);
                      void handleClaimOfferCta(fullscreenSplashOffer);
                    }}
                    className="px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-extrabold shadow-lg transition-colors inline-flex items-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {isEn
                        ? fullscreenSplashOffer.ctaLabelEn ||
                          (fullscreenSplashOffer.promoCode
                            ? `Claim ${fullscreenSplashOffer.promoCode} & Order`
                            : 'Claim Gift & Browse Menu')
                        : fullscreenSplashOffer.ctaLabelAr ||
                          (fullscreenSplashOffer.promoCode
                            ? `تفعيل كود ${fullscreenSplashOffer.promoCode} وتصفح المنيو`
                            : 'احصل على الهدية وتصفح المنيو')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenuSplashDismissed(true)}
                    className="px-4 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors"
                  >
                    {isEn ? 'Browse Menu' : 'تصفح المنيو'}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fixed Corner Floating Offer Card (Opposite corner from Sanfor Assistant) */}
      {floatingOffers.length > 0 && !floatingDismissed && (
        <div className={`${previewMode ? 'sticky bottom-3 mx-3 mt-3' : 'fixed bottom-20 start-4'} z-30 max-w-[260px] rounded-2xl p-3 shadow-2xl border border-white/20 overflow-hidden`}
          style={{
            backgroundColor: floatingOffers[0].bgColor || '#0E1B3D',
            color: floatingOffers[0].textColor || '#FFFFFF',
          }}
        >
          {floatingOffers[0].backgroundImageUrl && (
            <img
              src={floatingOffers[0].backgroundImageUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover z-0"
              style={{ opacity: Math.min(1, Math.max(0.08, (floatingOffers[0].backgroundOpacity ?? 30) / 100)) }}
            />
          )}
          <div className="relative z-10 space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs font-extrabold leading-snug">
                {isEn ? floatingOffers[0].titleEn : floatingOffers[0].titleAr}
              </div>
              <button
                type="button"
                onClick={() => setFloatingDismissed(true)}
                aria-label={isEn ? 'Dismiss floating offer' : 'إخفاء العرض العائم'}
                className="p-1 rounded-full bg-black/30 hover:bg-black/50 text-white shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {(floatingOffers[0].subtitleAr || floatingOffers[0].subtitleEn) && (
              <div className="text-[11px] opacity-90 line-clamp-2">
                {isEn ? floatingOffers[0].subtitleEn : floatingOffers[0].subtitleAr}
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                if (floatingOffers[0].promoCode) {
                  applyPromoCodeString(floatingOffers[0].promoCode);
                }
                setCartOpen(true);
              }}
              className="w-full py-1.5 px-3 rounded-lg bg-white text-slate-900 text-[11px] font-bold hover:opacity-90"
            >
              {isEn
                ? floatingOffers[0].ctaLabelEn || 'Claim Now'
                : floatingOffers[0].ctaLabelAr || 'احصل على العرض الآن'}
            </button>
          </div>
        </div>
      )}

      <div className="max-w-5xl mx-auto px-4 pt-5 space-y-4">
        {/* Top Placement Animated Offers */}
        {topOffers.length > 0 && <div className="space-y-2">{topOffers.map(renderOfferCard)}</div>}

        {/* Reopen Full-Screen Welcome Offer Chip if Dismissed */}
        {fullscreenSplashOffer && menuSplashDismissed && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setMenuSplashDismissed(false)}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-amber-500/25 transition-colors"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>{isEn ? fullscreenSplashOffer.titleEn : fullscreenSplashOffer.titleAr}</span>
            </button>
          </div>
        )}

        {/* Dismissible Welcome Promo Card */}
        {welcomePopupOffer && !welcomeDismissed && !appliedPromoCode && (
          <div
            className="p-4 rounded-2xl border border-amber-500/40 shadow-sm flex flex-wrap items-center justify-between gap-3"
            style={{ backgroundColor: welcomePopupOffer.bgColor, color: welcomePopupOffer.textColor }}
          >
            <div>
              <div className="text-sm font-bold">
                {isEn ? welcomePopupOffer.titleEn : welcomePopupOffer.titleAr}
              </div>
              <div className="text-xs opacity-90">
                {isEn ? welcomePopupOffer.subtitleEn : welcomePopupOffer.subtitleAr}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {welcomePopupOffer.promoCode && (
                <button
                  type="button"
                  onClick={() => {
                    applyPromoCodeString(welcomePopupOffer.promoCode || '');
                    setWelcomeDismissed(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white text-slate-900 text-xs font-bold hover:opacity-90"
                >
                  {isEn
                    ? `Activate ${welcomePopupOffer.promoCode}`
                    : `تفعيل خصم ${welcomePopupOffer.promoCode}`}
                </button>
              )}
              <button
                type="button"
                onClick={() => setWelcomeDismissed(true)}
                className="p-1.5 rounded-lg bg-black/20 hover:bg-black/30"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Restaurant Header + Live Theme Switcher + Copy Link */}
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border shadow-sm"
          style={{
            backgroundColor: resolvedPalette.cardHex,
            color: resolvedPalette.headingHex,
            borderColor: resolvedPalette.borderHex,
          }}
        >
          <div className="flex items-center gap-3.5">
            <img
              src={activeRestaurant.logoUrl || '/assets/aistudio/soufra_QR_logo_218efa08.png'}
              alt={activeRestaurant.nameEn}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              className="w-14 h-14 rounded-xl object-cover shrink-0"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs opacity-80">
                {activeRestaurant.facilityCode && (
                  <span
                    className="px-2 py-0.5 rounded font-mono font-bold text-[10px] text-white"
                    style={{ backgroundColor: accentColor }}
                    dir="ltr"
                  >
                    {activeRestaurant.facilityCode}
                  </span>
                )}
                <span>{isEn ? activeThemeMeta.nameEn : activeThemeMeta.nameAr}</span>
                <span>· {isEn ? `Table ${tableNumber}` : `طاولة ${tableNumber}`}</span>
              </div>
              <h1 className="text-xl font-bold">
                {isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs opacity-80">
                <span>{isEn ? activeRestaurant.taglineEn : activeRestaurant.taglineAr}</span>
                {activeBranch && (
                  <span className="inline-flex items-center gap-1 opacity-90">
                    <MapPin className="w-3 h-3" />
                    {isEn ? activeBranch.nameEn : activeBranch.nameAr}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {previewMode && (
              <>
                <span className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[11px] font-bold inline-flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Owner Preview' : 'معاينة العميل'}</span>
                </span>

                <button
                  type="button"
                  onClick={handleCopyMenuLink}
                  title={isEn ? 'Copy shareable menu link' : 'نسخ رابط المنيو للمشاركة'}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300/40 hover:opacity-80 flex items-center gap-1.5"
                >
                  {copiedMenuLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedMenuLink ? (isEn ? 'Link Copied' : 'تم النسخ') : isEn ? 'Menu Link' : 'نسخ الرابط'}</span>
                </button>

                {activeRestaurant.branches && activeRestaurant.branches.length > 1 && (
                  <select
                    value={activeBranch?.id || ''}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setActiveBranchId(nextId);
                      const nextBr = activeRestaurant.branches?.find((b) => b.id === nextId);
                      if (
                        typeof window !== 'undefined' &&
                        nextBr?.menuSlug &&
                        /^\/m\/[^/?#]+/i.test(window.location.pathname)
                      ) {
                        const tailMatch = window.location.pathname.match(/^\/m\/[^/?#]+(\/table\/[^?#]*)?/i);
                        const tableTail = tailMatch?.[1] || '';
                        window.history.replaceState(
                          {},
                          '',
                          `/m/${encodeURIComponent(nextBr.menuSlug)}${tableTail}`,
                        );
                      }
                    }}
                    aria-label="Branch selector"
                    className="px-2.5 py-2 text-xs rounded-lg border border-slate-300/40 bg-black/5 dark:bg-white/10 font-medium"
                  >
                    {activeRestaurant.branches
                      .filter((b) => b.isActive)
                      .map((b) => (
                        <option key={b.id} value={b.id} className="text-slate-900">
                          {isEn ? b.nameEn : b.nameAr}
                        </option>
                      ))}
                  </select>
                )}

                <select
                  value={activeRestaurant.activeTheme}
                  onChange={(e) => {
                    const nextId = e.target.value as ThemeId;
                    const found = allThemes.find((t) => t.id === nextId);
                    updateThemeSettings(
                      nextId,
                      found?.recommendedColor || activeRestaurant.primaryColor,
                      found?.isDark ? 'dark' : 'light',
                      activeRestaurant.menuColumns,
                    );
                  }}
                  aria-label="Theme preview switcher"
                  className="px-3 py-2 text-xs rounded-lg border border-slate-300/40 bg-black/5 dark:bg-white/10 font-medium"
                >
                  {availableThemes.map((t) => (
                    <option key={t.id} value={t.id} className="text-slate-900">
                      #{t.number} · {isEn ? t.nameEn : t.nameAr}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() =>
                    updateThemeSettings(
                      activeRestaurant.activeTheme,
                      accentColor,
                      isDarkView ? 'light' : 'dark',
                      activeRestaurant.menuColumns,
                    )
                  }
                  title={isEn ? 'Toggle Light / Dark Menu Mode' : 'تبديل الوضع الفاتح / الداكن للمنيو'}
                  className="p-2 rounded-lg border border-slate-300/40 hover:opacity-80"
                >
                  {isDarkView ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>

                <div className="hidden sm:flex items-center rounded-lg border border-slate-300/40 overflow-hidden text-[11px] font-mono">
                  {([1, 2, 3] as const).map((cols) => (
                    <button
                      key={cols}
                      type="button"
                      onClick={() =>
                        updateThemeSettings(
                          activeRestaurant.activeTheme,
                          accentColor,
                          activeRestaurant.colorMode,
                          cols,
                        )
                      }
                      className={`px-2 py-1.5 font-bold ${
                        activeRestaurant.menuColumns === cols ? 'text-white' : 'opacity-70 hover:opacity-100'
                      }`}
                      style={activeRestaurant.menuColumns === cols ? { backgroundColor: accentColor } : undefined}
                    >
                      {cols}
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Unified Customer Table Service Button -> Opens Popup Modal */}
            <button
              type="button"
              onClick={() => setServiceModalOpen(true)}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300/40 hover:opacity-80 flex items-center gap-1.5"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{isEn ? 'Table Service' : 'خدمة الطاولة'}</span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="px-4 py-2 text-xs font-semibold rounded-lg text-white flex items-center gap-2 shadow-sm"
              style={{ backgroundColor: accentColor }}
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">
                {isEn ? 'Cart' : 'السلة'} ({cartCount})
              </span>
            </button>
          </div>
        </div>

        {/* Customer Session Bar: Guest Sign-In / Favorites / Reorder / Channel & Multi-Person Selector */}
        <div className="p-3.5 rounded-2xl border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {guestProfile ? (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <span className="font-bold">
                      {isEn ? `Welcome, ${guestProfile.fullName}` : `أهلاً، ${guestProfile.fullName}`}
                    </span>
                    <span className="mx-2 opacity-40">·</span>
                    <span className="font-mono opacity-80" dir="ltr">
                      {guestProfile.phone}
                    </span>
                    <span className="mx-2 opacity-40">·</span>
                    <span className="opacity-80 tabular-nums">
                      {guestProfile.totalOrders} {isEn ? 'orders' : 'طلبات'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFavoritesOnly((prev) => !prev)}
                    className={`px-3 py-1.5 rounded-lg border font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      favoritesOnly
                        ? 'bg-rose-500 border-rose-500 text-white'
                        : 'border-slate-300/40 hover:opacity-80'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${favoritesOnly ? 'fill-white' : 'text-rose-500'}`} />
                    <span className="tabular-nums">
                      {isEn ? 'Favorites' : 'المفضلة'} ({guestProfile.favoriteItemIds.length})
                    </span>
                  </button>

                  {guestProfile.lastOrderItems.length > 0 && (
                    <button
                      type="button"
                      onClick={handleReorderLastOrder}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>
                        {isEn
                          ? `Reorder Last Order (${guestProfile.lastOrderItems.length})`
                          : `تحب تطلب نفس الطلب اللي فات؟ (${guestProfile.lastOrderItems.length})`}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleGuestSignOut}
                    className="p-1.5 rounded-lg border border-slate-300/40 opacity-75 hover:opacity-100"
                    title={isEn ? 'Sign out guest' : 'تسجيل خروج العميل'}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 opacity-90">
                  <UserPlus className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                  <span>
                    {isEn
                      ? 'Register your name & phone to unlock your first-order promo, save favorite dishes, and reorder in 1 click.'
                      : 'سجّل اسمك ورقمك للحصول على كود خصم الطلب الأول WELCOME10 وحفظ مفضلاتك وطلبك السابق بنقرة واحدة.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGuestModalTab('register');
                    setGuestModalOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-lg text-white font-semibold shrink-0 hover:opacity-90"
                  style={{ backgroundColor: accentColor }}
                >
                  {isEn ? 'Guest Sign In / Register' : 'دخول / تسجيل العميل'}
                </button>
              </>
            )}
          </div>

          {/* Multi-Person Ordering Bar + Order Channel Quick Switch */}
          <div className="pt-2.5 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold opacity-85">
                <Users className="w-3.5 h-3.5" style={{ color: accentColor }} />
                <span>{isEn ? 'Ordering as:' : 'الطلب باسم:'}</span>
              </span>
              <input
                type="text"
                value={activePersonName}
                onChange={(e) => setActivePersonName(e.target.value)}
                placeholder={isEn ? 'Person name (e.g. Ahmed)' : 'اسم الشخص على الطاولة (مثال: أحمد)'}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300/50 dark:border-white/15 bg-white/80 dark:bg-slate-900/70 text-slate-900 dark:text-white text-xs w-44"
              />
              {cartPeopleList.map((person) => (
                <button
                  key={person}
                  type="button"
                  onClick={() => setActivePersonName(person)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                    activePersonName.trim() === person
                      ? 'text-white border-transparent'
                      : 'border-slate-300/40 opacity-80 hover:opacity-100'
                  }`}
                  style={
                    activePersonName.trim() === person
                      ? { backgroundColor: accentColor }
                      : undefined
                  }
                >
                  {person}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-slate-300/40 p-0.5">
              {(['dine_in', 'pickup', 'delivery'] as const).map((ot) => (
                <button
                  key={ot}
                  type="button"
                  onClick={() => setOrderType(ot)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    orderType === ot ? 'text-white' : 'opacity-75 hover:opacity-100'
                  }`}
                  style={orderType === ot ? { backgroundColor: accentColor } : undefined}
                >
                  {ot === 'dine_in'
                    ? isEn
                      ? 'Dine In'
                      : 'صالة'
                    : ot === 'pickup'
                      ? isEn
                        ? 'Pickup'
                        : 'استلام'
                      : isEn
                        ? 'Delivery'
                        : 'دليفري'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Above Grid Animated Offers */}
        {aboveGridOffers.length > 0 && (
          <div className="space-y-2">{aboveGridOffers.map(renderOfferCard)}</div>
        )}

        {/* In-Feed Featured Promo Showcase Cards */}
        {inFeedOffers.length > 0 && (
          <div className="space-y-3">{inFeedOffers.map(renderOfferCard)}</div>
        )}

        {pendingSyncCount > 0 && !previewMode && (
          <div className="p-3 rounded-xl bg-amber-500/95 text-slate-950 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 shadow-sm">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? 'Order not sent yet — retrying automatically'
                  : 'الطلب لم يُرسل — جارٍ إعادة المحاولة'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void forceSyncNow()}
              className="px-3 py-1 rounded-lg bg-slate-950 text-amber-300 font-bold inline-flex items-center gap-1.5 hover:bg-slate-900 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Try Now' : 'حاول الآن'}</span>
            </button>
          </div>
        )}

        {serviceToast && (
          <div className="p-3 rounded-xl bg-emerald-600 text-white text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{serviceToast}</span>
          </div>
        )}

        {placedOrderNumber && (
          <div className="p-4 rounded-xl bg-emerald-600 text-white text-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? `Order #${placedOrderNumber} confirmed & routed to Kitchen Stations!`
                  : `تم تأكيد الطلب #${placedOrderNumber} وإرساله مباشرة لأقسام المطبخ!`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {placedShareUrl && (
                <a
                  href={placedShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-white text-emerald-700 font-bold inline-flex items-center gap-1.5 hover:opacity-90"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Send Order via WhatsApp' : 'مشاركة الطلب عبر واتساب'}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setPlacedOrderNumber('')}
                className="underline opacity-90"
              >
                {isEn ? 'Dismiss' : 'إخفاء'}
              </button>
            </div>
          </div>
        )}

        {/* Distinct Theme Layout Renderer */}
        {availableItems.length === 0 ? (
          <div className="p-10 rounded-2xl border border-slate-200 dark:border-slate-800 text-center space-y-2">
            <UtensilsCrossed className="w-8 h-8 mx-auto opacity-50" />
            <div className="text-sm font-bold">
              {isEn ? 'No dishes added to this menu yet' : 'لم يتم إضافة أصناف لهذا المنيو بعد'}
            </div>
            <p className="text-xs opacity-70">
              {isEn
                ? 'Open Menu Management from the owner dashboard to add categories and dishes.'
                : 'افتح تبويب إدارة المنيو من لوحة الإدارة لإضافة التصنيفات والأطباق الخاصة بك.'}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <SmartDealsRibbon
              items={availableItems}
              happyHour={menuStudio.happyHour}
              currency={activeRestaurant.currency}
              isEn={isEn}
              accentColor={accentColor}
              onQuickAdd={quickAddToCart}
              onOpenCustomize={openCustomizeModal}
            />
            <MenuThemeLayouts
              themeId={activeRestaurant.activeTheme}
              customTheme={activeThemeMeta.customTheme}
              restaurant={activeRestaurant}
              categories={categories}
              items={visibleItems}
              allItems={availableItems}
              selectedCategory={selectedCategory}
              onSelectCategory={handleSelectCategory}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              cart={cart}
              cartCount={cartCount}
              cartSubtotal={cartSubtotal}
              onQuickAdd={quickAddToCart}
              onQuickAddVariant={quickAddVariantToCart}
              onQuickDecrement={decrementQuickCart}
              onOpenCustomize={openCustomizeModal}
              onOpenCart={() => setCartOpen(true)}
              favoriteIds={guestProfile?.favoriteItemIds || []}
              onToggleFavorite={(id) => void handleToggleFavorite(id)}
              isEn={isEn}
              isRtl={isRtl}
            />
          </div>
        )}

        {/* Below Grid Animated Offers */}
        {belowGridOffers.length > 0 && (
          <div className="space-y-2">{belowGridOffers.map(renderOfferCard)}</div>
        )}
      </div>

      {/* Rich Dish Preview & Customization Modal */}
      <AnimatePresence>
        {modalItem && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
            onClick={() => setModalItem(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
            >
              {/* Dish Full Header Multi-Media Carousel (Photos + Video Links) + Close + Favorite */}
              <div className="relative h-60 sm:h-64 bg-slate-900 shrink-0">
                <DishMediaViewer
                  item={modalItem}
                  isEn={isEn}
                  isRtl={isRtl}
                  variant="modal_hero"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/35 z-10" />

                <div className="pointer-events-none absolute top-3 inset-x-3 z-30 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => void handleToggleFavorite(modalItem.id)}
                    className="pointer-events-auto p-2 rounded-lg bg-black/55 text-white hover:bg-black/80 transition-colors"
                    aria-label={isEn ? 'Toggle favorite' : 'إضافة للمفضلة'}
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        guestProfile?.favoriteItemIds.includes(modalItem.id)
                          ? 'fill-rose-500 text-rose-500'
                          : 'text-white'
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalItem(null)}
                    className="pointer-events-auto p-2 rounded-lg bg-black/55 text-white hover:bg-black/80 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="pointer-events-none absolute bottom-6 inset-x-4 z-20 text-white">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-lg font-bold leading-snug">
                      {isEn ? modalItem.nameEn : modalItem.nameAr}
                    </div>
                    <DishOfferTag item={modalItem} isEn={isEn} accentColor={accentColor} compact />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] opacity-95 mt-0.5 tabular-nums">
                    <DishBeforeAfterPrice item={modalItem} currency={activeRestaurant.currency} accentColor="#FBBF24" sizeClass="text-xs" />
                    {modalItem.calories && (
                      <span>· {modalItem.calories} {isEn ? 'kcal' : 'سعرة'}</span>
                    )}
                    {modalItem.isSpicy && (
                      <span className="inline-flex items-center gap-0.5 text-rose-300">
                        · <Flame className="w-3 h-3" /> {isEn ? 'Spicy' : 'حار'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-5 space-y-4 overflow-y-auto">
                {(modalItem.descriptionAr || modalItem.descriptionEn) && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isEn ? modalItem.descriptionEn : modalItem.descriptionAr}
                  </p>
                )}

                {modalItem.sizes.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-500">
                      {isEn ? 'Choose Size' : 'اختر الحجم'}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {modalItem.sizes.map((sz, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedSizeIdx(idx)}
                          className={`p-2.5 text-xs rounded-lg border text-start transition-colors ${
                            selectedSizeIdx === idx
                              ? 'border-amber-500 bg-amber-500/10 font-semibold'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <div>{isEn ? sz.nameEn : sz.nameAr}</div>
                          <div className="font-mono text-amber-600 dark:text-amber-400 tabular-nums">
                            {sz.price} {activeRestaurant.currency}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {modalItem.addons.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-500">
                      {isEn ? 'Optional Addons' : 'إضافات اختيارية'}
                    </div>
                    {modalItem.addons.map((ad, idx) => (
                      <label
                        key={idx}
                        className="flex items-center justify-between text-xs p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer"
                      >
                        <span>{isEn ? ad.nameEn : ad.nameAr}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono tabular-nums">
                            +{ad.price} {activeRestaurant.currency}
                          </span>
                          <input
                            type="checkbox"
                            checked={selectedAddons.includes(idx)}
                            onChange={(e) =>
                              setSelectedAddons((prev) =>
                                e.target.checked ? [...prev, idx] : prev.filter((i) => i !== idx),
                              )
                            }
                          />
                        </div>
                      </label>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={modalPersonName}
                    onChange={(e) => setModalPersonName(e.target.value)}
                    placeholder={isEn ? 'Person on table (optional)' : 'اسم الشخص على الطاولة (اختياري)'}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={itemNotes}
                    onChange={(e) => setItemNotes(e.target.value)}
                    placeholder={isEn ? 'Kitchen note (optional)...' : 'ملاحظة للمطبخ (اختياري)...'}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>

                {/* Quantity Stepper + Confirm CTA */}
                <div className="flex items-center gap-3 pt-1">
                  <div className="flex items-center rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden shrink-0">
                    <button
                      type="button"
                      onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                      className="p-2.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 text-xs font-mono font-bold tabular-nums">{modalQty}</span>
                    <button
                      type="button"
                      onClick={() => setModalQty((q) => q + 1)}
                      className="p-2.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={confirmModalAdd}
                    className="flex-1 py-2.5 px-4 text-xs font-bold rounded-xl text-white hover:opacity-90 tabular-nums"
                    style={{ backgroundColor: accentColor }}
                  >
                    {isEn
                      ? `Add (${modalQty}) · ${(modalComputedUnitPrice * modalQty).toFixed(2)} ${activeRestaurant.currency}`
                      : `إضافة (${modalQty}) · ${(modalComputedUnitPrice * modalQty).toFixed(2)} ${activeRestaurant.currency}`}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Guest Sign-In & Quick Registration Modal */}
      {guestModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setGuestModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {isEn ? 'Guest Account & Benefits' : 'حساب العميل والمزايا الحصرية'}
              </h3>
              <button
                type="button"
                onClick={() => setGuestModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setGuestModalTab('register');
                  setGuestAuthError('');
                }}
                className={`py-2 rounded-lg border font-semibold ${
                  guestModalTab === 'register'
                    ? 'border-amber-500 bg-amber-500 text-slate-950'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {isEn ? 'Quick Sign Up' : 'تسجيل عميل جديد'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setGuestModalTab('login');
                  setGuestAuthError('');
                }}
                className={`py-2 rounded-lg border font-semibold ${
                  guestModalTab === 'login'
                    ? 'border-amber-500 bg-amber-500 text-slate-950'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {isEn ? 'Sign In by Phone' : 'دخول برقم الموبايل'}
              </button>
            </div>

            {guestAuthError && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs">
                {guestAuthError}
              </div>
            )}

            {guestModalTab === 'register' ? (
              <form onSubmit={handleGuestRegisterSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-500 mb-1">{isEn ? 'Full Name' : 'الاسم بالكامل'}</label>
                  <input
                    type="text"
                    required
                    value={guestFormName}
                    onChange={(e) => setGuestFormName(e.target.value)}
                    placeholder={isEn ? 'Ahmed Mohamed' : 'مثال: أحمد محمد'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">{isEn ? 'Mobile / WhatsApp' : 'رقم الموبايل / واتساب'}</label>
                  <input
                    type="tel"
                    required
                    value={guestFormPhone}
                    onChange={(e) => setGuestFormPhone(e.target.value)}
                    placeholder="01012345678"
                    dir="ltr"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">
                    {isEn ? 'Birth Date (optional — for birthday gifts)' : 'تاريخ الميلاد (اختياري — لمفاجآت عيد ميلادك)'}
                  </label>
                  <input
                    type="date"
                    value={guestFormBirthDate}
                    onChange={(e) => setGuestFormBirthDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-500 mb-1">{isEn ? 'Gender (optional)' : 'النوع (اختياري)'}</label>
                    <div className="grid grid-cols-2 gap-1">
                      {(['male', 'female'] as const).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setGuestFormGender((prev) => (prev === g ? '' : g))}
                          className={`py-1.5 rounded-lg border font-semibold ${
                            guestFormGender === g
                              ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {g === 'male' ? (isEn ? 'Male' : 'ذكر') : isEn ? 'Female' : 'أنثى'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-1">{isEn ? 'Age Group' : 'الفئة العمرية'}</label>
                    <select
                      value={guestFormAgeGroup}
                      onChange={(e) => setGuestFormAgeGroup(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                    >
                      <option value="">{isEn ? 'Optional' : 'اختياري'}</option>
                      {AGE_GROUP_OPTIONS.map((ag) => (
                        <option key={ag} value={ag}>
                          {ag}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">{isEn ? 'Preferred Order Type' : 'نوع الطلب المفضل'}</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['dine_in', 'pickup', 'delivery'] as const).map((ot) => (
                      <button
                        key={ot}
                        type="button"
                        onClick={() => setGuestFormOrderType(ot)}
                        className={`py-2 rounded-lg border font-medium ${
                          guestFormOrderType === ot
                            ? 'border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {ot === 'dine_in' ? (isEn ? 'Dine In' : 'صالة') : ot === 'pickup' ? (isEn ? 'Pickup' : 'استلام') : isEn ? 'Delivery' : 'دليفري'}
                      </button>
                    ))}
                  </div>
                </div>
                {guestFormOrderType === 'delivery' && (
                  <div>
                    <label className="block text-slate-500 mb-1">{isEn ? 'Delivery Address' : 'عنوان التوصيل'}</label>
                    <input
                      type="text"
                      value={guestFormAddress}
                      onChange={(e) => setGuestFormAddress(e.target.value)}
                      placeholder={isEn ? 'Street, Building, Apt' : 'الشارع، العمارة، الدور...'}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                )}
                <button
                  type="submit"
                  disabled={guestAuthBusy}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                >
                  {guestAuthBusy
                    ? isEn
                      ? 'Saving...'
                      : 'جارٍ الحفظ...'
                    : isEn
                      ? 'Register & Claim WELCOME10'
                      : 'تسجيل الحساب وتفعيل خصم الطلب الأول'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleGuestLoginSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-500 mb-1">{isEn ? 'Registered Phone Number' : 'رقم الموبايل المسجل'}</label>
                  <input
                    type="tel"
                    required
                    value={guestFormPhone}
                    onChange={(e) => setGuestFormPhone(e.target.value)}
                    placeholder="01012345678"
                    dir="ltr"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </div>
                <button
                  type="submit"
                  disabled={guestAuthBusy}
                  className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold hover:opacity-90"
                >
                  {guestAuthBusy
                    ? isEn
                      ? 'Looking up...'
                      : 'جارٍ البحث...'
                    : isEn
                      ? 'Sign In & Load Last Order'
                      : 'دخول واستعادة المفضلة والطلب السابق'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Cart & Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md h-full bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-5 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-base font-bold">
                  {isEn ? 'Your Order Cart' : 'سلة الطلبات'} ({cartCount})
                </h3>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {cart.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  {isEn ? 'Your cart is empty.' : 'السلة فارغة حالياً.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {cart.map((entry) => (
                    <div
                      key={entry.key}
                      className="flex flex-col gap-1.5 pb-2.5 border-b border-slate-100 dark:border-slate-800 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold truncate">
                            {isEn ? entry.item.nameEn : entry.item.nameAr}
                          </div>
                          {(entry.sizeName || entry.addonNames.length > 0) && (
                            <div className="text-[11px] text-slate-500 truncate">
                              {[entry.sizeName, ...entry.addonNames].filter(Boolean).join(' · ')}
                            </div>
                          )}
                          {entry.notes && (
                            <div className="text-[11px] text-amber-600 dark:text-amber-400">
                              * {entry.notes}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center rounded border border-slate-200 dark:border-slate-700">
                            <button
                              type="button"
                              onClick={() => updateCartEntryQty(entry.key, -1)}
                              className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2 font-mono font-bold tabular-nums">{entry.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateCartEntryQty(entry.key, 1)}
                              className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="font-mono font-semibold tabular-nums w-16 text-end">
                            {(entry.unitPrice * entry.quantity).toFixed(2)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Users className="w-3 h-3 text-slate-400 shrink-0" />
                        <input
                          type="text"
                          value={entry.guestName || ''}
                          onChange={(e) => updateCartEntryGuestName(entry.key, e.target.value)}
                          placeholder={isEn ? 'Assign person name (e.g. Sara)' : 'باسم الشخص (مثال: سارة)'}
                          className="flex-1 px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                        />
                      </div>
                    </div>
                  ))}

                  {/* Per-Person Split Check Breakdown */}
                  {perPersonBreakdown.length > 0 && (cartPeopleList.length > 0 || perPersonBreakdown.length > 1) && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                        <Users className="w-3.5 h-3.5 text-amber-500" />
                        <span>
                          {isEn ? 'Per-Person Check Breakdown' : 'تفصيل الشيك حسب كل شخص'}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {perPersonBreakdown.map((grp) => (
                          <div
                            key={grp.label}
                            className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-[11px] space-y-1"
                          >
                            <div className="flex items-center justify-between font-bold">
                              <span>{grp.label}</span>
                              <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                                {grp.totalDue.toFixed(2)} {activeRestaurant.currency}
                              </span>
                            </div>
                            <div className="text-slate-500 leading-snug">
                              {grp.items
                                .map(
                                  (it) =>
                                    `${it.quantity}× ${isEn ? it.item.nameEn : it.item.nameAr}`,
                                )
                                .join(' · ')}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <form
                onSubmit={handlePlaceOrder}
                className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3"
              >
                {/* Promo Code Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder={isEn ? 'Promo code (e.g. WELCOME10)' : 'كود الخصم (مثال: WELCOME10)'}
                      dir="ltr"
                      className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 uppercase"
                    />
                    <button
                      type="button"
                      onClick={() => applyPromoCodeString(promoInput)}
                      className="px-3 py-2 text-xs font-bold rounded-lg bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950"
                    >
                      {isEn ? 'Apply' : 'تطبيق'}
                    </button>
                  </div>
                  {promoFeedback && (
                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                      {promoFeedback}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-xs">
                  {(['dine_in', 'pickup', 'delivery'] as const).map((ot) => (
                    <button
                      key={ot}
                      type="button"
                      onClick={() => setOrderType(ot)}
                      className={`py-2 rounded-lg border font-medium ${
                        orderType === ot
                          ? 'border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {ot === 'dine_in'
                        ? isEn
                          ? 'Dine In'
                          : 'صالة'
                        : ot === 'pickup'
                          ? isEn
                            ? 'Pickup'
                            : 'استلام'
                          : isEn
                            ? 'Delivery'
                            : 'دليفري'}
                    </button>
                  ))}
                </div>

                {orderType === 'dine_in' && (
                  <input
                    type="text"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder={isEn ? 'Table Number' : 'رقم الطاولة'}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                )}

                {orderType === 'delivery' && (
                  <input
                    type="text"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder={isEn ? 'Delivery Address' : 'عنوان التوصيل'}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                )}

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={isEn ? 'Your Name' : 'الاسم'}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder={isEn ? 'WhatsApp Phone' : 'رقم واتساب للفاتورة'}
                    dir="ltr"
                    className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </div>

                {!guestProfile && (
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="grid grid-cols-2 gap-1">
                      {(['male', 'female'] as const).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setCustomerGender((prev) => (prev === g ? '' : g))}
                          className={`py-1.5 rounded-lg border font-semibold ${
                            customerGender === g
                              ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500'
                          }`}
                        >
                          {g === 'male' ? (isEn ? 'Male' : 'ذكر') : isEn ? 'Female' : 'أنثى'}
                        </button>
                      ))}
                    </div>
                    <select
                      value={customerAgeGroup}
                      onChange={(e) => setCustomerAgeGroup(e.target.value)}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-slate-600 dark:text-slate-300"
                    >
                      <option value="">{isEn ? 'Age (optional)' : 'العمر (اختياري)'}</option>
                      {AGE_GROUP_OPTIONS.map((ag) => (
                        <option key={ag} value={ag}>
                          {ag}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Price Breakdown */}
                <div className="space-y-1 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex justify-between text-slate-500">
                    <span>{isEn ? 'Subtotal' : 'المجموع الفرعي'}</span>
                    <span className="font-mono tabular-nums">
                      {cartSubtotal.toFixed(2)} {activeRestaurant.currency}
                    </span>
                  </div>
                  {serviceChargeAmount > 0 && (
                    <div className="flex justify-between text-slate-500">
                      <span>{isEn ? `Service (${activeRestaurant.serviceCharge}%)` : `الخدمة (${activeRestaurant.serviceCharge}%)`}</span>
                      <span className="font-mono tabular-nums">
                        {serviceChargeAmount.toFixed(2)} {activeRestaurant.currency}
                      </span>
                    </div>
                  )}
                  {taxAmount > 0 && (
                    <div className="flex justify-between text-slate-500">
                      <span>{isEn ? `VAT (${activeRestaurant.taxRate}%)` : `الضريبة (${activeRestaurant.taxRate}%)`}</span>
                      <span className="font-mono tabular-nums">
                        {taxAmount.toFixed(2)} {activeRestaurant.currency}
                      </span>
                    </div>
                  )}
                  {happyHourDiscountAmount > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                      <span>
                        {isEn
                          ? `Happy Hour (-${menuStudio.happyHour?.discountPercent || 0}%)`
                          : `خصم ساعة السعادة (-${menuStudio.happyHour?.discountPercent || 0}%)`}
                      </span>
                      <span className="font-mono tabular-nums">
                        -{happyHourDiscountAmount.toFixed(2)} {activeRestaurant.currency}
                      </span>
                    </div>
                  )}
                  {promoDiscountAmount > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                      <span>
                        {isEn ? `Discount (${appliedPromoRecord?.code})` : `الخصم (${appliedPromoRecord?.code})`}
                      </span>
                      <span className="font-mono tabular-nums">
                        -{promoDiscountAmount.toFixed(2)} {activeRestaurant.currency}
                      </span>
                    </div>
                  )}
                  {appliedPromoRecord?.promoType === 'free_delivery' && orderType === 'delivery' && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                      <span>{isEn ? `Delivery (${appliedPromoRecord.code})` : `التوصيل (${appliedPromoRecord.code})`}</span>
                      <span className="font-mono">{isEn ? 'FREE' : 'مجاني ✓'}</span>
                    </div>
                  )}
                  {appliedPromoRecord?.promoType === 'bogo' && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                      <span>{isEn ? `Gift Offer (${appliedPromoRecord.code})` : `عرض الهدية (${appliedPromoRecord.code})`}</span>
                      <span>{isEn ? 'Buy 2 Get 1 Active' : 'اشتري 2 واحصل على 1'}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-sm font-bold pt-1">
                    <span>{isEn ? 'Total' : 'الإجمالي النهائي'}</span>
                    <span className="font-mono tabular-nums">
                      {finalCartTotal.toFixed(2)} {activeRestaurant.currency}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {submitting
                      ? isEn
                        ? 'Sending...'
                        : 'جارٍ الإرسال...'
                      : isEn
                        ? 'Confirm Order & Prepare WhatsApp Share'
                        : 'تأكيد الطلب وتجهيز مشاركة واتساب'}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Compact Floating Table Service Bell (Accessible while scrolling) */}
      <button
        type="button"
        onClick={() => setServiceModalOpen(true)}
        aria-label={isEn ? 'Table Service' : 'خدمة الطاولة واستدعاء الكابتن'}
        className="fixed bottom-5 start-4 z-40 px-3.5 py-2.5 rounded-full bg-[#0F2354] text-[#F5EDE0] dark:bg-[#F97316] dark:text-[#081536] border border-[#F97316]/50 shadow-lg hover:scale-[1.03] active:scale-95 transition-transform flex items-center gap-2 text-xs font-extrabold no-print"
      >
        <Bell className="w-4 h-4 text-[#F97316] dark:text-[#081536] shrink-0" />
        <span className="hidden sm:inline">
          {isEn ? 'Table Service' : 'خدمة الطاولة'}
        </span>
      </button>

      {/* Table Service Popup Modal */}
      {serviceModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#081536]/75 backdrop-blur-sm p-4"
          onClick={() => setServiceModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#FCF8F0] dark:bg-[#0F2354] text-[#0B1E4B] dark:text-[#F5EDE0] border border-[#DDD0B8] dark:border-[#254185] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#EA6A10] dark:text-[#F97316]" />
                <h3 className="text-base font-extrabold">
                  {isEn ? `Table Service (${tableNumber})` : `خدمة الطاولة (${tableNumber})`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setServiceModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#ECE2D0] dark:hover:bg-[#152E6B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 text-xs">
              <button
                type="button"
                onClick={() => triggerServiceCall('call_waiter')}
                className="w-full p-3 rounded-xl border border-[#EA6A10]/40 bg-[#EA6A10]/10 hover:bg-[#F97316] hover:text-[#081536] flex items-center gap-3 font-extrabold text-start transition-colors"
              >
                <Bell className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Ready to Order · Call Captain' : 'عايز أوردر · استدعاء الكابتن'}</span>
              </button>

              <button
                type="button"
                onClick={() => triggerServiceCall('request_menu')}
                className="w-full p-3 rounded-xl border border-[#DDD0B8] dark:border-[#254185] hover:border-[#F97316] hover:bg-[#F97316]/10 flex items-center gap-3 font-semibold text-start transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[#EA6A10] dark:text-[#F97316] shrink-0" />
                <span>{isEn ? 'Request Printed Menu' : 'عايز منيو ورقي'}</span>
              </button>

              <button
                type="button"
                onClick={() => triggerServiceCall('cutlery_water')}
                className="w-full p-3 rounded-xl border border-[#DDD0B8] dark:border-[#254185] hover:border-sky-500 hover:bg-sky-500/10 flex items-center gap-3 font-semibold text-start transition-colors"
              >
                <CheckCircle2 className="w-4 h-4 text-sky-500 shrink-0" />
                <span>{isEn ? 'Water & Cutlery' : 'مياه وأدوات مائدة'}</span>
              </button>

              <button
                type="button"
                onClick={() => triggerServiceCall('clean_table')}
                className="w-full p-3 rounded-xl border border-[#DDD0B8] dark:border-[#254185] hover:border-sky-500 hover:bg-sky-500/10 flex items-center gap-3 font-semibold text-start transition-colors"
              >
                <Sparkles className="w-4 h-4 text-sky-500 shrink-0" />
                <span>{isEn ? 'Clean Table' : 'تنظيف الطاولة'}</span>
              </button>

              <button
                type="button"
                onClick={() => triggerServiceCall('request_napkins')}
                className="w-full p-3 rounded-xl border border-[#DDD0B8] dark:border-[#254185] hover:border-emerald-500 hover:bg-emerald-500/10 flex items-center gap-3 font-semibold text-start transition-colors"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>{isEn ? 'Request Napkins' : 'طلب مناديل'}</span>
              </button>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => triggerServiceCall('request_bill_cash')}
                  className="p-3 rounded-xl border border-[#DDD0B8] dark:border-[#254185] hover:border-emerald-500 hover:bg-emerald-500/10 flex items-center justify-center gap-1.5 font-semibold transition-colors"
                >
                  <Banknote className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>{isEn ? 'Check (Cash)' : 'طلب الشيك (كاش)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => triggerServiceCall('request_bill_card')}
                  className="p-3 rounded-xl border border-[#DDD0B8] dark:border-[#254185] hover:border-[#F97316] hover:bg-[#F97316]/10 flex items-center justify-center gap-1.5 font-semibold transition-colors"
                >
                  <CreditCard className="w-4 h-4 text-[#EA6A10] dark:text-[#F97316] shrink-0" />
                  <span>{isEn ? 'Check (Card)' : 'طلب الشيك (فيزا)'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
