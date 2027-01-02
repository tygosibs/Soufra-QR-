import { useCallback, useEffect, useRef, useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  Phone,
  ShieldCheck,
  Store,
  KeyRound,
  ExternalLink,
  CheckCircle2,
  LogOut,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  MapPin,
  Search,
  Cake,
} from 'lucide-react';
import { createDefaultWorkShifts, useApp } from '../contexts/AppContext';
import {
  isPermissionDeniedError,
  isSuperAdminEmail,
  supabase,
} from '../lib/supabaseClient';
import { FacilityPrefix, FacilityType, ThemeId } from '../types/soufra';
import { TygosUnitId } from '../types/tygos';
import { TYGOS_UNITS_CATALOG } from '../data/tygosUnits';

interface GoogleCredentialResponse {
  credential?: string;
  select_by?: string;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: GoogleCredentialResponse) => void;
            ux_mode?: 'popup' | 'redirect';
            use_fedcm_for_button?: boolean;
            nonce?: string;
            context?: 'signin' | 'signup' | 'use';
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              width?: number | string;
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              logo_alignment?: 'left' | 'center';
              locale?: string;
            },
          ) => void;
        };
      };
    };
  }
}

async function createOAuthNonce(): Promise<{ rawNonce: string; hashedNonce: string }> {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const rawNonce = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(rawNonce);
    const hashBuf = await crypto.subtle.digest('SHA-256', encoded);
    const hashedNonce = Array.from(new Uint8Array(hashBuf), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('');
    return { rawNonce, hashedNonce };
  }
  return { rawNonce, hashedNonce: rawNonce };
}

interface AuthModalProps {
  open: boolean;
  initialTab?: 'signin' | 'register_restaurant' | 'staff_portal';
  initialUnits?: TygosUnitId[];
  initialPortalSlug?: string;
  initialPortalUsername?: string;
  onClose: () => void;
  onStaffAuthenticated?: (allowedScreens: string[], allowedStations: string[]) => void;
  onOwnerRegistered?: (registeredUnits?: TygosUnitId[]) => void;
  onSuperAdminAuthenticated?: () => void;
}

function GoogleLogoIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

export function AuthModal({
  open,
  initialTab = 'signin',
  initialUnits,
  initialPortalSlug = '',
  initialPortalUsername = '',
  onClose,
  onStaffAuthenticated,
  onOwnerRegistered,
  onSuperAdminAuthenticated,
}: AuthModalProps) {
  const {
    lang,
    isRtl,
    supabaseReady,
    authUserId,
    authEmail,
    authError,
    clearAuthError,
    isAuthenticated,
    isSuperAdmin,
    activeStaffUser,
    allThemes,
    platformConfig,
    restaurants,
    activeRestaurant,
    signInWithSupabase,
    signUpWithSupabase,
    getGoogleOAuthUrl,
    signInWithGoogle,
    signInWithGoogleIdToken,
    signOutSupabase,
    registerNewRestaurantOwner,
    verifyFacilityByCode,
    loginStaffWithUsername,
    changeStaffPassword,
    setRoleMode,
  } = useApp();
  const isEn = lang === 'en';
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  // Two clean top-level tabs: Owner Account (SignIn / SignUp -> Step 2 Restaurant) & Staff Portal
  const [portalTab, setPortalTab] = useState<'owner' | 'staff_portal'>(
    initialTab === 'staff_portal' ? 'staff_portal' : 'owner',
  );
  const [accountMode, setAccountMode] = useState<'signin' | 'signup'>(
    initialTab === 'register_restaurant' ? 'signup' : 'signin',
  );
  const [ownerStep, setOwnerStep] = useState<'account' | 'restaurant' | 'ready'>(
    initialTab === 'register_restaurant' ? 'restaurant' : 'account',
  );
  const [wantsRestaurantAfterAuth, setWantsRestaurantAfterAuth] = useState<boolean>(
    initialTab === 'register_restaurant',
  );

  // Step 1: Account fields (Name, Phone, Email x2, Password x2 with Eye toggle)
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [ownerBirthDate, setOwnerBirthDate] = useState('');
  const [ownerLoginMethod, setOwnerLoginMethod] = useState<'email' | 'phone'>('email');
  const [authPhone, setAuthPhone] = useState('');
  const [email, setEmail] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Step 2: Establishment & Main Branch Details (1 account = 1 establishment + unlimited branches)
  const [facilityType, setFacilityType] = useState<FacilityType>('restaurant');
  const [restNameAr, setRestNameAr] = useState('');
  const [restNameEn, setRestNameEn] = useState('');
  const [restSlug, setRestSlug] = useState('');
  const [restWhatsapp, setRestWhatsapp] = useState('');
  const [mainBranchNameAr, setMainBranchNameAr] = useState('الفرع الرئيسي');
  const [mainBranchAddress, setMainBranchAddress] = useState('');
  const [shiftCount, setShiftCount] = useState<1 | 2 | 3>(3);
  const [restTheme, setRestTheme] = useState<ThemeId>('theme-5');
  const [selectedUnits, setSelectedUnits] = useState<TygosUnitId[]>(() =>
    initialUnits && initialUnits.length > 0 ? initialUnits : ['soufra', 'salaty'],
  );
  const [showAllUnitPicker, setShowAllUnitPicker] = useState(false);

  // Staff Portal Login (2 ways: QR/Invite URL OR Prefix + Serial Verify -> Name/Logo -> Username & Password)
  const [portalSlug, setPortalSlug] = useState(initialPortalSlug || '');
  const [staffPrefix, setStaffPrefix] = useState<FacilityPrefix>('RE');
  const [staffSerialInput, setStaffSerialInput] = useState('');
  const [verifyingFacility, setVerifyingFacility] = useState(false);
  const [verifiedFacility, setVerifiedFacility] = useState<{
    slug: string;
    facilityCode: string;
    nameAr: string;
    nameEn: string;
    logoUrl: string;
    branches?: Array<{
      id: string;
      nameAr: string;
      nameEn: string;
      menuSlug?: string;
      isMain: boolean;
      isActive: boolean;
    }>;
  } | null>(null);
  const [selectedStaffBranchId, setSelectedStaffBranchId] = useState('');
  const [staffUsername, setStaffUsername] = useState(initialPortalUsername || '');
  const [staffPassword, setStaffPassword] = useState('');
  const [showStaffPassword, setShowStaffPassword] = useState(false);
  const [pendingStaffId, setPendingStaffId] = useState<string | null>(null);
  const [pendingStaffOldPass, setPendingStaffOldPass] = useState<string>('');
  const [pendingStaffScreens, setPendingStaffScreens] = useState<string[]>([]);
  const [pendingStaffStations, setPendingStaffStations] = useState<string[]>([]);
  const [newPassword, setNewPassword] = useState('');
  const [showNewStaffPassword, setShowNewStaffPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [googleAuthUrl, setGoogleAuthUrl] = useState('');
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [gsiReady, setGsiReady] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleFallbackNotice, setGoogleFallbackNotice] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSubmitted, setForgotSubmitted] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotErrorCode, setForgotErrorCode] = useState('');

  const handleResetPasswordRequest = async () => {
    const clean = forgotEmail.trim();
    if (!clean) return;
    setForgotError('');
    setForgotErrorCode('');
    if (!supabase) {
      setForgotError('خدمة استعادة كلمة السر غير مهيأة حالياً.');
      setForgotErrorCode('supabase_not_configured');
      return;
    }
    setForgotLoading(true);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(clean, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetErr) {
        const meta = resetErr as { code?: string; status?: number; message?: string };
        const code = meta.code || (meta.status ? `HTTP_${meta.status}` : '');
        const msg = (meta.message || '').trim();
        const isRateLimit =
          meta.status === 429 || /rate limit|too many requests|over_email_send/i.test(`${code} ${msg}`);
        setForgotError(
          isRateLimit
            ? 'تم تجاوز الحد المسموح لإرسال رسائل إعادة التعيين. انتظر قليلًا ثم حاول مرة أخرى.'
            : 'تعذر إرسال رابط إعادة التعيين. راجع الرسالة بالأسفل وحاول مرة أخرى.',
        );
        setForgotErrorCode(code && msg ? `${code}: ${msg}` : code || msg || 'reset_request_failed');
        return;
      }
      setForgotSubmitted(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || 'unknown_error');
      setForgotError('تعذر الاتصال بخدمة إرسال رابط إعادة التعيين. حاول مرة أخرى.');
      setForgotErrorCode(msg);
    } finally {
      setForgotLoading(false);
    }
  };

  const renderForgotPanel = () => (
    <div
      dir="rtl"
      className="p-3.5 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-[#FCF8F0] dark:bg-[#081536] space-y-2.5 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
          إعادة تعيين كلمة السر
        </span>
        <button
          type="button"
          onClick={() => {
            setForgotOpen(false);
            setForgotSubmitted(false);
            setForgotError('');
            setForgotErrorCode('');
          }}
          className="text-[11px] font-bold text-slate-500 hover:text-[#EA6A10]"
        >
          إغلاق
        </button>
      </div>
      {forgotSubmitted ? (
        <div className="space-y-2">
          <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 leading-relaxed font-medium">
            لو الإيميل ده مسجّل عندنا، هيوصلك لينك لإعادة تعيين كلمة السر.
          </div>
          <button
            type="button"
            onClick={() => {
              setForgotOpen(false);
              setForgotSubmitted(false);
              setForgotError('');
              setForgotErrorCode('');
            }}
            className="text-[11px] font-bold text-[#0F2354] dark:text-[#FDBA74] hover:underline"
          >
            رجوع لتسجيل الدخول
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-[11px] text-slate-600 dark:text-[#B9AC96]">
            اكتب بريدك الإلكتروني وهنبعتلك رابط لإعادة تعيين كلمة السر.
          </p>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
            <input
              type="email"
              value={forgotEmail}
              onChange={(e) => {
                setForgotEmail(e.target.value);
                if (forgotError) {
                  setForgotError('');
                  setForgotErrorCode('');
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleResetPasswordRequest();
                }
              }}
              placeholder="name@domain.com"
              dir="ltr"
              className="w-full ps-9 pe-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>
          {forgotError && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-700 dark:text-rose-300 space-y-1">
              <div className="text-[11px] font-bold leading-relaxed">{forgotError}</div>
              {forgotErrorCode && (
                <div dir="ltr" className="text-[10px] font-mono break-all opacity-90">
                  {forgotErrorCode}
                </div>
              )}
            </div>
          )}
          <button
            type="button"
            disabled={forgotLoading || !forgotEmail.trim()}
            onClick={() => void handleResetPasswordRequest()}
            className="w-full py-2 px-3 rounded-xl bg-[#0F2354] dark:bg-[#F97316] text-[#F5EDE0] dark:text-[#081536] text-xs font-bold hover:opacity-90 disabled:opacity-50"
          >
            {forgotLoading ? 'جاري الإرسال...' : 'إرسال رابط إعادة التعيين'}
          </button>
        </div>
      )}
    </div>
  );

  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const accountModeRef = useRef(accountMode);
  const wantsRestaurantRef = useRef(wantsRestaurantAfterAuth);
  const userHasOwnedRestaurantRef = useRef(false);
  const wasOpenRef = useRef(false);
  const prevInitialTabRef = useRef(initialTab);
  const gsiCallbackRef = useRef<(cred: string | undefined, rawNonce: string) => Promise<void>>(async () => {});

  accountModeRef.current = accountMode;
  wantsRestaurantRef.current = wantsRestaurantAfterAuth;

  const inIframe = typeof window !== 'undefined' && window.self !== window.top;
  const ownerSessionActive = Boolean(isAuthenticated && authEmail && !activeStaffUser);
  const ownedRestaurant = authUserId
    ? restaurants.find((r) => r.ownerId === authUserId) || null
    : null;
  const userHasOwnedRestaurant = Boolean(ownedRestaurant);
  userHasOwnedRestaurantRef.current = userHasOwnedRestaurant;

  const initialUnitsKey = (initialUnits || []).join(',');

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    const justOpened = !wasOpenRef.current;
    const tabChanged = prevInitialTabRef.current !== initialTab;
    wasOpenRef.current = true;
    prevInitialTabRef.current = initialTab;

    if (initialUnits && initialUnits.length > 0) {
      setSelectedUnits(initialUnits);
    }

    if (justOpened || tabChanged) {
      setError(authError || '');
      setNotice('');
      setShowAllUnitPicker(!(initialUnits && initialUnits.length === 1));
      if (initialTab === 'staff_portal') {
        setPortalTab('staff_portal');
      } else {
        setPortalTab('owner');
        const wantsCreate = initialTab === 'register_restaurant';
        setWantsRestaurantAfterAuth(wantsCreate);
        setAccountMode(wantsCreate ? 'signup' : 'signin');
        if (ownerSessionActive) {
          setOwnerStep(
            !isSuperAdmin && !userHasOwnedRestaurant
              ? 'restaurant'
              : wantsCreate && isSuperAdmin
                ? 'restaurant'
                : 'ready',
          );
        } else {
          setOwnerStep('account');
        }
      }
    } else if (authError) {
      setError(authError);
    }

    if (initialPortalSlug && (justOpened || tabChanged)) {
      setPortalSlug(initialPortalSlug);
      const upper = initialPortalSlug.trim().toUpperCase();
      const matchCode = upper.match(/^(RE|CO|RC)-(\d+)$/);
      const localMatch = restaurants.find(
        (r) =>
          r.slug.toLowerCase() === initialPortalSlug.toLowerCase() ||
          (r.facilityCode && r.facilityCode.toUpperCase() === upper),
      );
      if (localMatch) {
        const activeBranches = (localMatch.branches || []).filter((b) => b.isActive !== false);
        setVerifiedFacility({
          slug: localMatch.slug,
          facilityCode: localMatch.facilityCode || localMatch.slug,
          nameAr: localMatch.nameAr,
          nameEn: localMatch.nameEn,
          logoUrl: localMatch.logoUrl,
          branches: activeBranches,
        });
        setSelectedStaffBranchId(activeBranches[0]?.id || '');
        if (localMatch.facilityPrefix) setStaffPrefix(localMatch.facilityPrefix);
        if (localMatch.facilitySerial) setStaffSerialInput(String(localMatch.facilitySerial));
      } else if (matchCode) {
        const pfx = matchCode[1] as FacilityPrefix;
        const ser = Number(matchCode[2]);
        setStaffPrefix(pfx);
        setStaffSerialInput(matchCode[2]);
        void verifyFacilityByCode(pfx, ser).then((res) => {
          if (res.ok && res.previewInfo) {
            const activeBranches = (res.previewInfo.branches || []).filter((b) => b.isActive !== false);
            setVerifiedFacility({
              slug: res.previewInfo.slug,
              facilityCode: res.previewInfo.facilityCode,
              nameAr: res.previewInfo.nameAr,
              nameEn: res.previewInfo.nameEn,
              logoUrl: res.previewInfo.logoUrl,
              branches: activeBranches,
            });
            setSelectedStaffBranchId(activeBranches[0]?.id || '');
          }
        });
      }
    }
    if (initialPortalUsername && (justOpened || tabChanged)) setStaffUsername(initialPortalUsername);
  }, [
    open,
    initialTab,
    initialUnits,
    initialUnitsKey,
    initialPortalSlug,
    initialPortalUsername,
    authError,
    ownerSessionActive,
    isSuperAdmin,
    userHasOwnedRestaurant,
    restaurants,
    verifyFacilityByCode,
  ]);

  // Fetch public Google OAuth Client ID + OAuth URL when owner sign-in view is open
  useEffect(() => {
    if (!open || portalTab !== 'owner' || ownerSessionActive || !supabaseReady) return;
    let cancelled = false;
    const controller = new AbortController();
    setGoogleLoading(true);
    setGoogleFallbackNotice('');

    const timeoutId = window.setTimeout(() => {
      if (!cancelled) {
        controller.abort();
        setGoogleLoading(false);
        setGoogleFallbackNotice(
          isEn
            ? 'Google Sign-In is unavailable right now. Please sign in with Email or Phone.'
            : 'تسجيل الدخول عبر جوجل غير متاح حالياً. يمكنك الدخول بالبريد الإلكتروني أو رقم الهاتف.',
        );
      }
    }, 3000);

    Promise.all([
      fetch('/api/auth/google-client-id', { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : { clientId: null }))
        .catch(() => ({ clientId: null })),
      !inIframe ? Promise.resolve({ url: '' }) : getGoogleOAuthUrl().catch(() => ({ url: '' })),
    ])
      .then(([cidRes, oauthRes]) => {
        if (cancelled) return;
        window.clearTimeout(timeoutId);
        if (cidRes?.clientId) {
          setGoogleClientId(cidRes.clientId);
          setGoogleFallbackNotice('');
        } else {
          console.warn('[TYGOS Auth] /api/auth/google-client-id returned null. Check VITE_SUPABASE_URL and Google provider in Supabase Auth.');
          setGoogleFallbackNotice(
            isEn
              ? 'Google Sign-In button could not initialize. Use Email/Phone or check Supabase Google Provider settings.'
              : 'تعذّر تجهيز زر جوجل حالياً. يمكنك الدخول بالبريد أو الهاتف، أو مراجعة إعداد مزوّد Google في Supabase.',
          );
        }
        if (oauthRes?.url) setGoogleAuthUrl(oauthRes.url);
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
        if (!cancelled) setGoogleLoading(false);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [open, portalTab, ownerSessionActive, supabaseReady, inIframe, getGoogleOAuthUrl, isEn]);

  const handleGoogleGsiCredential = useCallback(
    async (credential: string | undefined, rawNonce: string) => {
      if (!credential) {
        setError(
          isEn
            ? 'Google sign-in did not return an ID token. Check Authorized JavaScript origins in Google Cloud Console.'
            : 'لم يُرجع جوجل رمز التحقق. تأكد من إضافة رابط المعاينة في Authorized JavaScript origins داخل Google Cloud.',
        );
        return;
      }
      setLoading(true);
      setError('');
      setNotice('');
      clearAuthError();
      try {
        const res = await signInWithGoogleIdToken(credential, rawNonce);
        if (!res.ok) {
          setError(res.error || (isEn ? 'Google sign-in failed' : 'فشل تسجيل الدخول بجوجل'));
          return;
        }
        const signedEmail = res.email || '';
        if (res.isSuper || (signedEmail && isSuperAdminEmail(signedEmail))) {
          onSuperAdminAuthenticated?.();
          onClose();
          return;
        }
        const alreadyOwnsEstablishment = Boolean(res.hasOwnedRestaurant);
        if (
          !alreadyOwnsEstablishment &&
          (accountModeRef.current === 'signup' || wantsRestaurantRef.current || !alreadyOwnsEstablishment)
        ) {
          setOwnerStep('restaurant');
        } else {
          onOwnerRegistered?.();
          onClose();
        }
      } finally {
        setLoading(false);
      }
    },
    [
      isEn,
      clearAuthError,
      signInWithGoogleIdToken,
      onSuperAdminAuthenticated,
      onOwnerRegistered,
      onClose,
    ],
  );

  gsiCallbackRef.current = handleGoogleGsiCredential;

  // Initialize & render in-frame Google Identity Services button (popup -> ID token -> Supabase fetch, zero redirect 403)
  useEffect(() => {
    if (!open || portalTab !== 'owner' || ownerSessionActive || !supabaseReady || !googleClientId) {
      setGsiReady(false);
      return;
    }

    let cancelled = false;
    let pollTimer: number | undefined;

    const mountGsiButton = async () => {
      const container = googleBtnRef.current;
      const gsi = window.google?.accounts?.id;
      if (!container || !gsi) return false;

      try {
        const { rawNonce, hashedNonce } = await createOAuthNonce();
        if (cancelled || !googleBtnRef.current) return true;

        googleBtnRef.current.innerHTML = '';
        gsi.initialize({
          client_id: googleClientId,
          ux_mode: 'popup',
          use_fedcm_for_button: false,
          nonce: hashedNonce,
          context: accountMode === 'signup' ? 'signup' : 'signin',
          callback: (response) => {
            void gsiCallbackRef.current(response?.credential, rawNonce);
          },
        });

        const targetWidth = Math.min(Math.max(googleBtnRef.current.clientWidth || 360, 260), 420);
        gsi.renderButton(googleBtnRef.current, {
          theme: 'outline',
          size: 'large',
          width: targetWidth,
          shape: 'rectangular',
          text: accountMode === 'signup' ? 'signup_with' : 'continue_with',
          logo_alignment: 'left',
          locale: isEn ? 'en' : 'ar',
        });

        setGsiReady(true);
        return true;
      } catch {
        return false;
      }
    };

    void mountGsiButton().then((mounted) => {
      if (mounted || cancelled) return;
      let attempts = 0;
      pollTimer = window.setInterval(() => {
        attempts += 1;
        void mountGsiButton().then((ok) => {
          if ((ok || attempts >= 25) && pollTimer) {
            window.clearInterval(pollTimer);
            pollTimer = undefined;
          }
        });
      }, 200);
    });

    return () => {
      cancelled = true;
      if (pollTimer) window.clearInterval(pollTimer);
    };
  }, [open, portalTab, ownerSessionActive, supabaseReady, googleClientId, accountMode, isEn]);

  if (!open) return null;

  const portalDisplayName = verifiedFacility
    ? isEn
      ? verifiedFacility.nameEn
      : verifiedFacility.nameAr
    : restaurants.length > 0 && portalSlug
      ? (() => {
          const found = restaurants.find(
            (r) =>
              r.slug.toLowerCase() === portalSlug.toLowerCase() ||
              (r.facilityCode && r.facilityCode.toLowerCase() === portalSlug.toLowerCase()),
          );
          return found ? (isEn ? found.nameEn : found.nameAr) : isEn ? 'Staff Portal' : 'بوابة الموظفين';
        })()
      : isEn
        ? 'Staff Portal'
        : 'بوابة الموظفين';

  const saveOAuthIntent = (intent: 'signin' | 'register_restaurant') => {
    try {
      localStorage.setItem('soufra_oauth_intent', intent);
      if (intent === 'register_restaurant' && selectedUnits.length > 0) {
        localStorage.setItem('tygos_oauth_units', JSON.stringify(selectedUnits));
      }
    } catch {
      // ignore storage errors
    }
  };

  const normalizePhoneToAuthEmail = (raw: string): string | null => {
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) return null;
    return `p${digits}@phone.tygos.app`;
  };

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    clearAuthError();

    const isPhoneAuth = ownerLoginMethod === 'phone';
    const rawPhoneInput = (isPhoneAuth ? authPhone : phone).trim();
    const cleanEmail = isPhoneAuth
      ? normalizePhoneToAuthEmail(authPhone) || ''
      : email.trim();

    if (isPhoneAuth && !cleanEmail) {
      setError(
        isEn
          ? 'Please enter a valid phone number (8–15 digits).'
          : 'يرجى إدخال رقم هاتف صحيح مكوّن من 8 إلى 15 رقماً.',
      );
      return;
    }
    if (!cleanEmail || !password) return;

    if (accountMode === 'signup') {
      if (!fullName.trim() || !rawPhoneInput) {
        setError(
          isEn
            ? 'Please enter your full name and phone number.'
            : 'يرجى كتابة الاسم الكامل ورقم الهاتف.',
        );
        return;
      }
      if (!isPhoneAuth && cleanEmail.toLowerCase() !== confirmEmail.trim().toLowerCase()) {
        setError(
          isEn
            ? 'Email addresses do not match. Please check both fields.'
            : 'البريد الإلكتروني غير متطابق في الخانتين. يرجى التأكد.',
        );
        return;
      }
      if (password.length < 6) {
        setError(
          isEn
            ? 'Password must be at least 6 characters.'
            : 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.',
        );
        return;
      }
      if (password !== confirmPassword) {
        setError(
          isEn
            ? 'Passwords do not match. Please enter the same password twice.'
            : 'كلمتا المرور غير متطابقتين. يرجى كتابة نفس كلمة المرور في الخانتين.',
        );
        return;
      }

      setLoading(true);
      try {
        const res = await signUpWithSupabase(cleanEmail, password, fullName.trim(), rawPhoneInput);
        if (!res.ok) {
          setError(res.error || (isEn ? 'Could not create account' : 'تعذر إنشاء الحساب'));
          return;
        }
        if (res.needsEmailConfirm) {
          setNotice(
            isEn
              ? 'Confirmation email sent. If you want instant sign-in without email verification, turn off "Confirm email" inside Supabase Auth email settings.'
              : 'تم إرسال رسالة تأكيد لبريدك. لتسجيل الدخول الفوري بدون انتظار رابط التأكيد، عطّل خيار تأكيد البريد من إعدادات المصادقة في قاعدة البيانات.',
          );
          setAccountMode('signin');
          return;
        }

        if (isSuperAdminEmail(cleanEmail)) {
          onSuperAdminAuthenticated?.();
          onClose();
          return;
        }

        // Sync real phone into Step 2 fields
        if (!phone && rawPhoneInput) setPhone(rawPhoneInput);
        if (!restWhatsapp && rawPhoneInput) setRestWhatsapp(rawPhoneInput);
        setOwnerStep('restaurant');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Sign In mode
    setLoading(true);
    try {
      const res = await signInWithSupabase(cleanEmail, password);
      if (!res.ok) {
        setError(res.error || (isEn ? 'Authentication failed' : 'تعذر تسجيل الدخول'));
        return;
      }
      if (res.isSuper || isSuperAdminEmail(cleanEmail)) {
        onSuperAdminAuthenticated?.();
        onClose();
        return;
      }
      if (wantsRestaurantAfterAuth && !res.hasOwnedRestaurant) {
        if (isPhoneAuth && rawPhoneInput) {
          if (!phone) setPhone(rawPhoneInput);
          if (!restWhatsapp) setRestWhatsapp(rawPhoneInput);
        }
        setOwnerStep('restaurant');
        return;
      }
      onOwnerRegistered?.();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRestaurantStep2 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError(
        isEn
          ? 'Please enter the owner / manager full name.'
          : 'يرجى كتابة اسم المالك / المسئول بالكامل.',
      );
      return;
    }
    if (!phone.trim()) {
      setError(
        isEn
          ? 'Please enter the owner personal phone number.'
          : 'يرجى كتابة رقم الهاتف الشخصي للمالك.',
      );
      return;
    }
    if (!restNameAr.trim()) {
      setError(
        isEn
          ? 'Please enter your establishment name.'
          : 'يرجى كتابة اسم المنشأة.',
      );
      return;
    }

    const baseEnglish = (restNameEn.trim() || restNameAr.trim())
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const generatedSlug =
      restSlug.trim() ||
      (baseEnglish ? `${baseEnglish}-${Date.now().toString().slice(-4)}` : `soufra-${Date.now().toString().slice(-5)}`);

    const resolvedOwnerPhone = phone.trim();
    const resolvedFacilityPhone = restWhatsapp.trim() || resolvedOwnerPhone;

    const finalUnits: TygosUnitId[] =
      selectedUnits.length > 0 ? selectedUnits : ['soufra'];

    setLoading(true);
    setError('');
    setNotice('');
    try {
      const res = await registerNewRestaurantOwner({
        ownerName: fullName.trim(),
        ownerPhone: resolvedOwnerPhone,
        email: authEmail,
        password,
        nameAr: restNameAr.trim(),
        nameEn: restNameEn.trim() || restNameAr.trim(),
        slug: generatedSlug,
        whatsappNumber: resolvedFacilityPhone,
        ownerBirthDate: ownerBirthDate || undefined,
        activeTheme: restTheme,
        facilityType,
        mainBranchNameAr: mainBranchNameAr.trim() || 'الفرع الرئيسي',
        mainBranchNameEn: mainBranchNameAr.trim() || 'Main Branch',
        mainBranchAddress: mainBranchAddress.trim(),
        initialShifts: createDefaultWorkShifts(shiftCount),
        subscribedUnits: finalUnits,
        salatyUiStyle: 'navy_cream',
        useExistingSession: true,
      });
      if (!res.ok) {
        if (isPermissionDeniedError(res.error) && !isSuperAdmin) {
          setError(
            isEn
              ? 'Temporarily unable to save right now. Please try again in a moment or contact platform support.'
              : 'تعذر إتمام التسجيل حالياً بسبب إعدادات الخادم. يرجى المحاولة بعد قليل أو التواصل مع إدارة المنصة.',
          );
        } else {
          setError(res.error || (isEn ? 'Could not create establishment' : 'تعذر تسجيل المنشأة'));
        }
        return;
      }
      try {
        localStorage.removeItem('tygos_oauth_units');
      } catch {
        // ignore
      }
      onOwnerRegistered?.(finalUnits);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyFacility = async (e: React.FormEvent) => {
    e.preventDefault();
    const serialNum = Number(staffSerialInput.replace(/[^\d]/g, ''));
    if (!serialNum) {
      setError(
        isEn
          ? 'Please enter a valid facility serial number (e.g. 1001).'
          : 'يرجى إدخال الرقم التسلسلي للمنشأة (مثال: 1001).',
      );
      return;
    }
    setError('');
    setVerifyingFacility(true);
    try {
      const res = await verifyFacilityByCode(staffPrefix, serialNum);
      if (!res.ok || !res.previewInfo) {
        setVerifiedFacility(null);
        setError(
          res.error ||
            (isEn
              ? `No establishment found with code ${staffPrefix}-${serialNum}.`
              : `لم يتم العثور على منشأة بالكود ${staffPrefix}-${serialNum}.`),
        );
        return;
      }
      const activeBranches = (res.previewInfo.branches || []).filter((b) => b.isActive !== false);
      setVerifiedFacility({
        slug: res.previewInfo.slug,
        facilityCode: res.previewInfo.facilityCode,
        nameAr: res.previewInfo.nameAr,
        nameEn: res.previewInfo.nameEn,
        logoUrl: res.previewInfo.logoUrl,
        branches: activeBranches,
      });
      setSelectedStaffBranchId(activeBranches[0]?.id || '');
      setPortalSlug(res.previewInfo.facilityCode || res.previewInfo.slug);
    } finally {
      setVerifyingFacility(false);
    }
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPortal = verifiedFacility?.facilityCode || verifiedFacility?.slug || portalSlug;
    if (!targetPortal) {
      setError(
        isEn
          ? 'Please verify your establishment code first.'
          : 'يرجى التحقق من كود المنشأة أولاً.',
      );
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await loginStaffWithUsername(
        targetPortal,
        staffUsername,
        staffPassword,
        selectedStaffBranchId || undefined,
      );
      if (!res.ok || !res.staff) {
        setError(res.error || (isEn ? 'Invalid credentials' : 'بيانات الدخول غير صحيحة'));
        return;
      }
      if (res.mustChangePassword) {
        setPendingStaffId(res.staff.id);
        setPendingStaffOldPass(staffPassword);
        setPendingStaffScreens(res.staff.allowedScreens);
        setPendingStaffStations(res.staff.allowedStations);
        return;
      }
      onStaffAuthenticated?.(res.staff.allowedScreens, res.staff.allowedStations);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNewPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingStaffId || newPassword.trim().length < 4) {
      setError(
        isEn
          ? 'Password must be at least 4 characters.'
          : 'كلمة المرور الجديدة يجب أن تكون 4 أحرف على الأقل.',
      );
      return;
    }
    changeStaffPassword(pendingStaffId, newPassword.trim(), pendingStaffOldPass);
    onStaffAuthenticated?.(pendingStaffScreens, pendingStaffStations);
    setPendingStaffId(null);
    setPendingStaffOldPass('');
    setNewPassword('');
    onClose();
  };

  const handleGoogleTopLevel = async () => {
    const intent =
      accountMode === 'signup' || wantsRestaurantAfterAuth ? 'register_restaurant' : 'signin';
    setLoading(true);
    setError('');
    setNotice('');
    clearAuthError();
    saveOAuthIntent(intent);
    try {
      const res = await signInWithGoogle();
      if (!res.ok) {
        setError(res.error || 'Google Sign-In error');
        return;
      }
      if (res.authUrl) {
        setGoogleAuthUrl(res.authUrl);
      }
    } finally {
      setLoading(false);
    }
  };

  const quickDemoOwner = async () => {
    await signInWithSupabase('owner@saffronhouse.com', 'preview');
    setRoleMode('owner');
    onOwnerRegistered?.();
    onClose();
  };

  const renderGoogleAction = () => {
    const intent =
      accountMode === 'signup' || wantsRestaurantAfterAuth ? 'register_restaurant' : 'signin';
    const label =
      accountMode === 'signup'
        ? isEn
          ? 'Sign Up with Google'
          : 'إنشاء حساب والمتابعة بجوجل (Google)'
        : isEn
          ? 'Continue with Google'
          : 'تسجيل الدخول بجوجل (Google)';

    return (
      <div className="space-y-2">
        {/* Google Identity Services Popup Button */}
        {supabaseReady && googleClientId && (
          <div className="w-full flex flex-col items-center">
            <div
              ref={googleBtnRef}
              className={`w-full flex justify-center min-h-[42px] ${loading ? 'pointer-events-none opacity-60' : ''}`}
            />
          </div>
        )}

        {/* Direct OAuth Fallback (top-level launch avoids iframe storage partitioning & Google 403 block) */}
        {inIframe ? (
          <a
            href={
              selectedUnits.length === 1
                ? `${window.location.origin}/u/${selectedUnits[0] === 'soufra' ? 'soufra-qr' : selectedUnits[0]}${accountMode === 'signup' ? '/signup' : ''}`
                : `${window.location.origin}/${accountMode === 'signup' ? 'signup' : 'login'}`
            }
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => saveOAuthIntent(intent)}
            className={`w-full px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2.5 transition-colors ${
              gsiReady ? 'py-2 text-[11px] opacity-90' : 'py-2.5 text-xs'
            }`}
          >
            <GoogleLogoIcon />
            <span>
              {gsiReady
                ? isEn
                  ? 'Or open Google Sign-In in new window'
                  : 'أو فتح تسجيل جوجل في نافذة مستقلة'
                : isEn
                  ? 'Continue with Google in new window'
                  : 'المتابعة بجوجل في نافذة جديدة'}
            </span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </a>
        ) : (
          <button
            type="button"
            disabled={loading || googleLoading}
            onClick={handleGoogleTopLevel}
            className={`w-full px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60 ${
              gsiReady ? 'py-2 text-[11px] opacity-90' : 'py-2.5 text-xs'
            }`}
          >
            <GoogleLogoIcon />
            <span>
              {googleLoading
                ? isEn
                  ? 'Preparing Google Sign-In...'
                  : 'جاري تجهيز تسجيل جوجل...'
                : gsiReady
                  ? isEn
                    ? 'Or sign in via direct Google redirect'
                    : 'أو تسجيل الدخول عبر رابط جوجل المباشر'
                  : label}
            </span>
          </button>
        )}
        {googleFallbackNotice && !googleClientId && (
          <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5 text-center">
            {googleFallbackNotice}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1B3D]/75 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[#E6D9C3] dark:border-slate-800 bg-[#FBF7EF] dark:bg-[#0F1624] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E6D9C3] dark:border-slate-800 flex items-center justify-between bg-[#F3EBDD]/70 dark:bg-slate-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/assets/aistudio/Tygos_icon_9e90f87f.png"
              alt="TYGOS"
              className="w-10 h-10 object-contain bg-transparent shrink-0"
            />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {portalTab === 'staff_portal'
                  ? isEn
                    ? `Employee Portal — ${portalDisplayName}`
                    : `بوابة الموظفين — ${portalDisplayName}`
                  : ownerStep === 'restaurant' && ownerSessionActive
                    ? isEn
                      ? 'Step 2: Establishment & Main Branch'
                      : 'الخطوة ٢: تسجيل المنشأة والفرع الرئيسي'
                    : accountMode === 'signup'
                      ? isEn
                        ? 'Create Account on TYGOS'
                        : 'إنشاء حساب جديد على منظومة TYGOS'
                      : isEn
                        ? 'Sign In to TYGOS Platform'
                        : 'تسجيل الدخول إلى منظومة TYGOS'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {portalTab === 'staff_portal'
                  ? isEn
                    ? 'Sign in with your establishment username & password'
                    : 'سجّل الدخول باسم المستخدم وكلمة المرور الخاصة بمنشأتك'
                  : ownerStep === 'restaurant' && ownerSessionActive
                    ? isEn
                      ? 'Enter establishment info to launch your TYGOS units & dashboard'
                      : 'أدخل بيانات المنشأة لتفعيل وحدات TYGOS ولوحة التحكم فوراً'
                    : isEn
                      ? 'Step 1: Account → Step 2: Establishment Setup'
                      : 'الخطوة ١: الحساب ← الخطوة ٢: تجهيز المنشأة'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              clearAuthError();
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean 2-Tab Header: Owner Account vs Staff Portal */}
        <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setPortalTab('owner');
              setError('');
              setNotice('');
            }}
            className={`py-2.5 border-b-2 transition-colors ${
              portalTab === 'owner'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500'
            }`}
          >
            {isEn ? 'Owner / Admin Account' : 'حساب الإدارة / تسجيل جديد'}
          </button>
          <button
            type="button"
            onClick={() => {
              setPortalTab('staff_portal');
              setError('');
              setNotice('');
            }}
            className={`py-2.5 border-b-2 transition-colors ${
              portalTab === 'staff_portal'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500'
            }`}
          >
            {isEn ? 'Staff Portal' : 'دخول الموظفين'}
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto">
          {/* TAB 1: OWNER UNIFIED FLOW */}
          {portalTab === 'owner' && (
            <>
              {/* Already Signed In -> Either Step 2 (Restaurant Details) or Ready Workspace */}
              {ownerSessionActive ? (
                ownerStep === 'restaurant' ? (
                  !isSuperAdmin && ownedRestaurant ? (
                    <div className="space-y-4">
                      <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {isEn ? ownedRestaurant.nameEn : ownedRestaurant.nameAr}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-mono text-[11px] font-bold" dir="ltr">
                            {ownedRestaurant.facilityCode}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {isEn
                            ? `Each account manages one establishment with multiple branches (${ownedRestaurant.branches?.length || 1} branches currently). Add new branches directly from your Establishment Dashboard.`
                            : `كل حساب يُسجِّل منشأة واحدة ويمكنك إضافة فروع متعددة لها (عدد الفروع حالياً: ${ownedRestaurant.branches?.length || 1}). أضف فروعك الجديدة من داخل لوحة التحكم.`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onOwnerRegistered?.();
                          onClose();
                        }}
                        className="w-full py-2.5 px-4 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold hover:opacity-90 flex items-center justify-center gap-2"
                      >
                        <span>
                          {isEn ? 'Open Establishment Dashboard & Branches' : 'فتح لوحة المنشأة وإدارة الفروع'}
                        </span>
                        <ArrowIcon className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleCreateRestaurantStep2} className="space-y-3">
                      <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          <div className="text-xs truncate">
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">
                              {isEn ? 'Account Active: ' : 'الحساب مفعل فوراً: '}
                            </span>
                            <span className="font-mono text-slate-800 dark:text-slate-200" dir="ltr">
                              {authEmail}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            void signOutSupabase();
                            setOwnerStep('account');
                          }}
                          className="text-[11px] font-semibold text-rose-500 hover:underline shrink-0"
                        >
                          {isEn ? 'Sign Out' : 'خروج'}
                        </button>
                      </div>

                      {/* Facility Type Selector (RE / CO / RC) */}
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                          {isEn
                            ? 'Establishment Type (Auto-generates Staff Login Prefix + Serial)'
                            : 'نوع المنشأة (يحدد رمز وكود دخول الموظفين تلقائياً)'}
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {([
                            { type: 'restaurant' as const, code: 'RE', ar: 'مطعم', en: 'Restaurant' },
                            { type: 'cafe' as const, code: 'CO', ar: 'كافيه', en: 'Cafe' },
                            { type: 'restaurant_cafe' as const, code: 'RC', ar: 'مطعم وكافيه', en: 'Rest. & Cafe' },
                          ]).map((opt) => {
                            const selected = facilityType === opt.type;
                            return (
                              <button
                                key={opt.type}
                                type="button"
                                onClick={() => setFacilityType(opt.type)}
                                className={`p-2.5 rounded-xl border text-center transition-all ${
                                  selected
                                    ? 'border-amber-500 bg-amber-500/15 text-slate-900 dark:text-white'
                                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                                }`}
                              >
                                <div className="font-mono text-xs font-extrabold text-amber-600 dark:text-amber-400">
                                  {opt.code}
                                </div>
                                <div className="text-[11px] font-bold mt-0.5">
                                  {isEn ? opt.en : opt.ar}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Required Owner Name + Personal Phone (handles both Email & Google Sign-In smoothly) */}
                      <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-2.5">
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          {isEn
                            ? 'Owner / Manager Contact Details'
                            : 'بيانات المالك / المسئول عن المنشأة'}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="relative">
                            <User className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                            <input
                              type="text"
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              placeholder={isEn ? 'Owner Full Name *' : 'اسم المالك بالكامل *'}
                              required
                              className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                            />
                          </div>
                          <div className="relative">
                            <Phone className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                            <input
                              type="tel"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              placeholder={isEn ? 'Owner Personal Phone *' : 'رقم الهاتف الشخصي للمالك *'}
                              dir="ltr"
                              required
                              className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="relative">
                          <Store className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                          <input
                            type="text"
                            value={restNameAr}
                            onChange={(e) => setRestNameAr(e.target.value)}
                            placeholder={isEn ? 'Establishment Name (AR) *' : 'اسم المنشأة بالعربي *'}
                            required
                            className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                          />
                        </div>
                        <input
                          type="text"
                          value={restNameEn}
                          onChange={(e) => setRestNameEn(e.target.value)}
                          placeholder={isEn ? 'Establishment Name (EN - optional)' : 'اسم المنشأة بالإنجليزي (اختياري)'}
                          className="px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="relative">
                          <MapPin className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                          <input
                            type="text"
                            value={mainBranchNameAr}
                            onChange={(e) => setMainBranchNameAr(e.target.value)}
                            placeholder={isEn ? 'Main Branch Name' : 'اسم الفرع الرئيسي'}
                            className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                          />
                        </div>
                        <input
                          type="text"
                          value={mainBranchAddress}
                          onChange={(e) => setMainBranchAddress(e.target.value)}
                          placeholder={isEn ? 'Branch Address (e.g. Shubra, Cairo)' : 'عنوان الفرع (مثال: شبرا مصر، القاهرة)'}
                          className="px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <input
                            type="tel"
                            value={restWhatsapp}
                            onChange={(e) => setRestWhatsapp(e.target.value)}
                            placeholder={
                              isEn
                                ? 'Facility / WhatsApp Phone (optional)'
                                : 'هاتف / واتساب المنشأة (اختياري — افتراضياً الشخصي)'
                            }
                            dir="ltr"
                            className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
                          />
                        </div>

                        <div>
                          <select
                            value={restTheme}
                            onChange={(e) => setRestTheme(e.target.value as ThemeId)}
                            className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                          >
                            {allThemes
                              .filter((t) => !platformConfig.disabledThemes.includes(t.id))
                              .map((t) => (
                                <option key={t.id} value={t.id}>
                                  #{t.number} · {isEn ? t.nameEn : t.nameAr}
                                </option>
                              ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70">
                        <Cake className="w-4 h-4 text-amber-500 shrink-0" />
                        <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                          {isEn ? 'Owner Birth Date (optional):' : 'تاريخ ميلاد المالك (اختياري):'}
                        </label>
                        <input
                          type="date"
                          value={ownerBirthDate}
                          onChange={(e) => setOwnerBirthDate(e.target.value)}
                          dir="ltr"
                          className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      </div>

                      {/* Shifts count selector (1, 2, or 3 shifts — editable per branch in settings) */}
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                          {isEn ? 'Daily Work Shifts (editable per branch in Settings)' : 'عدد ورديات العمل اليومية (يمكن تعديل ساعاتها لكل فرع من الإعدادات)'}
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {([1, 2, 3] as const).map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() => setShiftCount(cnt)}
                              className={`py-2 px-3 rounded-xl border text-xs font-bold transition-colors ${
                                shiftCount === cnt
                                  ? 'border-amber-500 bg-amber-500/15 text-slate-900 dark:text-white'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                              }`}
                            >
                              {cnt === 1
                                ? isEn
                                  ? '1 Shift'
                                  : 'وردية واحدة'
                                : cnt === 2
                                  ? isEn
                                    ? '2 Shifts'
                                    : 'ورديتين'
                                  : isEn
                                    ? '3 Shifts (Default)'
                                    : '3 ورديات (الافتراضي)'}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Focused TYGOS Unit Selection */}
                      <div className="p-3 rounded-xl border border-emerald-500/35 bg-emerald-500/8 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <div className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                              {selectedUnits.length === 1
                                ? isEn
                                  ? `Focused Single Package: ${TYGOS_UNITS_CATALOG.find((u) => u.id === selectedUnits[0])?.nameEn || selectedUnits[0]}`
                                  : `الباقة المختارة للتشغيل الحصري: ${TYGOS_UNITS_CATALOG.find((u) => u.id === selectedUnits[0])?.nameAr || selectedUnits[0]}`
                                : isEn
                                  ? `Selected Modules (${selectedUnits.length})`
                                  : `الباقات المختارة للتفعيل (${selectedUnits.length})`}
                            </div>
                            <p className="text-[10px] text-slate-600 dark:text-slate-300">
                              {isEn
                                ? 'You will work strictly inside your chosen package. Activate extra packages anytime from your dashboard with instant cloud sync.'
                                : 'ستظهر لك شاشات هذه الباقة فقط للتركيز الكامل، ويمكنك تفعيل أي باقة أخرى لاحقاً في ثانية مع مزامنة فورية لبياناتك.'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowAllUnitPicker((prev) => !prev)}
                            className="px-2.5 py-1 rounded-lg border border-emerald-500/40 bg-white dark:bg-slate-900 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:border-amber-500 shrink-0"
                          >
                            {showAllUnitPicker
                              ? isEn
                                ? 'Hide Modules'
                                : 'إخفاء باقي الباقات'
                              : isEn
                                ? 'Customize / Add More'
                                : 'تغيير أو إضافة باقات'}
                          </button>
                        </div>

                        {showAllUnitPicker && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                            {TYGOS_UNITS_CATALOG.map((u) => {
                              const active = selectedUnits.includes(u.id);
                              return (
                                <button
                                  key={u.id}
                                  type="button"
                                  onClick={() =>
                                    setSelectedUnits((prev) => {
                                      if (u.id === 'kayan') {
                                        return prev.includes('kayan')
                                          ? ['soufra']
                                          : TYGOS_UNITS_CATALOG.map((x) => x.id);
                                      }
                                      const next = prev.includes(u.id)
                                        ? prev.filter((x) => x !== u.id && x !== 'kayan')
                                        : [...prev, u.id];
                                      return next.length > 0 ? next : [u.id];
                                    })
                                  }
                                  className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold truncate transition-colors ${
                                    active
                                      ? 'border-amber-500 bg-amber-500/15 text-slate-900 dark:text-white'
                                      : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {isEn ? u.nameEn : u.nameAr}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {error && (
                        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-xs text-rose-500 leading-relaxed">
                          <div>{error}</div>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-2.5 text-xs font-bold rounded-xl bg-amber-500 text-slate-950 hover:opacity-90 disabled:opacity-60"
                      >
                        {loading
                          ? isEn
                            ? 'Activating Establishment...'
                            : 'جاري التفعيل التلقائي...'
                          : isEn
                            ? 'Activate Instantly & Open Dashboard'
                            : 'تفعيل المنشأة تلقائياً وفتح لوحة الإدارة'}
                      </button>
                    </form>
                  )
                ) : (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          {isEn ? 'Signed In Successfully' : 'تم تسجيل الدخول بنجاح'}
                        </div>
                        <div className="text-xs font-mono text-slate-800 dark:text-slate-200 truncate" dir="ltr">
                          {authEmail}
                        </div>
                        {ownedRestaurant && (
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 pt-1">
                            {isEn ? ownedRestaurant.nameEn : ownedRestaurant.nameAr} ·{' '}
                            <span className="font-mono font-bold">{ownedRestaurant.facilityCode}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (isSuperAdmin) {
                            onSuperAdminAuthenticated?.();
                          } else {
                            onOwnerRegistered?.();
                          }
                          onClose();
                        }}
                        className="w-full py-2.5 px-4 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold hover:opacity-90 flex items-center justify-center gap-2"
                      >
                        <span>
                          {isSuperAdmin
                            ? isEn
                              ? 'Open Super Admin Console'
                              : 'فتح لوحة تحكم السوبر أدمن'
                            : isEn
                              ? 'Open Establishment Dashboard & Branches'
                              : 'فتح لوحة المنشأة والفروع'}
                        </span>
                        <ArrowIcon className="w-4 h-4" />
                      </button>

                      {(isSuperAdmin || !userHasOwnedRestaurant) && (
                        <button
                          type="button"
                          onClick={() => {
                            setError('');
                            setOwnerStep('restaurant');
                          }}
                          className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2"
                        >
                          <Store className="w-4 h-4 text-amber-500" />
                          <span>
                            {isEn ? 'Register Establishment' : 'تسجيل المنشأة الآن'}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          void signOutSupabase();
                          setOwnerStep('account');
                        }}
                        className="w-full py-2 px-4 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 flex items-center justify-center gap-1.5"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Sign Out / Switch Account' : 'تسجيل الخروج / تبديل الحساب'}</span>
                      </button>
                    </div>
                  </div>
                )
              ) : (
                /* Step 1: Sign In OR Create Account (Name, Phone, Email x2, Password x2 + Eye) */
                <>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMode('signin');
                        setError('');
                        setNotice('');
                      }}
                      className={`py-2 rounded-lg transition-colors ${
                        accountMode === 'signin'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      {isEn ? 'Sign In' : 'تسجيل الدخول'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMode('signup');
                        setError('');
                        setNotice('');
                      }}
                      className={`py-2 rounded-lg transition-colors ${
                        accountMode === 'signup'
                          ? 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      {isEn ? 'Create New Account' : 'إنشاء حساب جديد'}
                    </button>
                  </div>

                  {accountMode === 'signup' && selectedUnits.length === 1 && (
                    <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 flex items-center justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-[11px] font-extrabold text-[#0E2356] dark:text-[#FDBA74]">
                          {isEn
                            ? `Registering for: ${TYGOS_UNITS_CATALOG.find((u) => u.id === selectedUnits[0])?.nameEn}`
                            : `التسجيل المباشر في باقة: ${TYGOS_UNITS_CATALOG.find((u) => u.id === selectedUnits[0])?.nameAr}`}
                        </div>
                        <p className="text-[10px] text-slate-600 dark:text-slate-300">
                          {isEn
                            ? 'Starts free with this package only. Expand anytime with instant live sync.'
                            : 'تبدأ مجاناً على هذه الباقة فقط — ويمكنك إضافة باقي الباقات في أي وقت بمزامنة فورية.'}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-white text-[10px] font-black shrink-0">
                        {isEn ? 'FREE' : 'مجاني'}
                      </span>
                    </div>
                  )}

                  <form onSubmit={handleAccountSubmit} className="space-y-3">
                    {/* Auth Identifier Switcher: Email or Phone + Password */}
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => {
                          setOwnerLoginMethod('email');
                          setError('');
                        }}
                        className={`py-1.5 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors ${
                          ownerLoginMethod === 'email'
                            ? 'bg-[#0F2354] text-[#F5EDE0] shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Email' : 'البريد الإلكتروني'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOwnerLoginMethod('phone');
                          setError('');
                        }}
                        className={`py-1.5 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors ${
                          ownerLoginMethod === 'phone'
                            ? 'bg-[#0F2354] text-[#F5EDE0] shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Phone Number' : 'رقم الهاتف'}</span>
                      </button>
                    </div>

                    {accountMode === 'signup' && (
                      <div className="space-y-2.5">
                        <div className={`grid grid-cols-1 ${ownerLoginMethod === 'email' ? 'sm:grid-cols-2' : ''} gap-3`}>
                          <div className="relative">
                            <User className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                            <input
                              type="text"
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              placeholder={isEn ? 'Full Name *' : 'الاسم الكامل *'}
                              required
                              className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                            />
                          </div>
                          {ownerLoginMethod === 'email' && (
                            <div className="relative">
                              <Phone className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                              <input
                                type="tel"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder={isEn ? 'Phone / WhatsApp *' : 'رقم الهاتف / واتساب *'}
                                dir="ltr"
                                required
                                className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
                              />
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                          <Cake className="w-4 h-4 text-amber-500 shrink-0" />
                          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                            {isEn ? 'Birth Date (optional):' : 'تاريخ الميلاد (اختياري للتهاني):'}
                          </span>
                          <input
                            type="date"
                            value={ownerBirthDate}
                            onChange={(e) => setOwnerBirthDate(e.target.value)}
                            dir="ltr"
                            className="flex-1 px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                    )}

                    {ownerLoginMethod === 'phone' ? (
                      <div className="space-y-1.5">
                        <div className="relative">
                          <Phone className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                          <input
                            type="tel"
                            value={authPhone}
                            onChange={(e) => setAuthPhone(e.target.value)}
                            placeholder={isEn ? 'Phone number (e.g. 201001234567) *' : 'رقم الهاتف مع كود الدولة (مثال: 201001234567) *'}
                            dir="ltr"
                            required
                            className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
                          />
                        </div>
                        <p className="text-[10px] text-amber-700 dark:text-amber-300 px-1">
                          {isEn
                            ? 'Note: Phone + Password login works without SMS OTP (number is not SMS-verified). For verified recovery, use Email or Google.'
                            : 'ملاحظة: الدخول بالهاتف وكلمة المرور يعمل بدون رسالة OTP (الرقم غير مُوثَّق برسالة). لاستعادة الحساب بأمان نوصي بالبريد الإلكتروني أو جوجل.'}
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder={isEn ? 'Email address *' : 'البريد الإلكتروني *'}
                            dir="ltr"
                            required
                            className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                          />
                        </div>

                        {accountMode === 'signup' && (
                          <div className="relative">
                            <Mail className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                            <input
                              type="email"
                              value={confirmEmail}
                              onChange={(e) => setConfirmEmail(e.target.value)}
                              placeholder={isEn ? 'Confirm Email Address *' : 'تأكيد البريد الإلكتروني *'}
                              dir="ltr"
                              required
                              className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                            />
                          </div>
                        )}
                      </>
                    )}

                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={
                          accountMode === 'signup'
                            ? isEn
                              ? 'Password (min 6 chars) *'
                              : 'كلمة المرور (6 أحرف على الأقل) *'
                            : isEn
                              ? 'Password *'
                              : 'كلمة المرور *'
                        }
                        dir="ltr"
                        required
                        className="w-full ps-9 pe-10 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute top-2.5 end-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {accountMode === 'signin' && (
                      <div className="space-y-2">
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setForgotEmail((prev) => prev || email.trim());
                              setForgotSubmitted(false);
                              setForgotOpen((v) => !v);
                            }}
                            className="text-[11px] font-bold text-[#0F2354] dark:text-[#FDBA74] hover:text-[#EA6A10] hover:underline"
                          >
                            نسيت كلمة المرور؟
                          </button>
                        </div>
                        {forgotOpen && renderForgotPanel()}
                      </div>
                    )}

                    {accountMode === 'signup' && (
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder={isEn ? 'Confirm Password *' : 'تأكيد كلمة المرور *'}
                          dir="ltr"
                          required
                          className="w-full ps-9 pe-10 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                          className="absolute top-2.5 end-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    )}

                    {notice && (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">
                        {notice}
                      </div>
                    )}
                    {error && (
                      <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-xs text-rose-500 leading-relaxed">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 text-xs font-bold rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 disabled:opacity-60"
                    >
                      {loading
                        ? isEn
                          ? 'Please wait...'
                          : 'جاري التنفيذ...'
                        : accountMode === 'signup'
                          ? isEn
                            ? 'Create Account & Continue to Restaurant Setup'
                            : 'إنشاء الحساب والانتقال لبيانات المطعم'
                          : isEn
                            ? 'Sign In'
                            : 'دخول'}
                    </button>
                  </form>

                  <div className="flex items-center gap-3 text-[11px] text-slate-400">
                    <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
                    <span>{isEn ? 'or continue with Google' : 'أو المتابعة بجوجل (Google)'}</span>
                    <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
                  </div>

                  {renderGoogleAction()}

                  {!supabaseReady && (
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
                        <span>{isEn ? 'Demo Workspace:' : 'معاينة سريعة للوحة مطعم:'}</span>
                      </div>
                      <button
                        type="button"
                        onClick={quickDemoOwner}
                        className="w-full py-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {isEn ? 'Enter Demo Restaurant Owner Dashboard' : 'معاينة لوحة صاحب مطعم تجريبي'}
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* TAB 2: STAFF PORTAL (2 Ways: QR/Link OR Prefix RE/CO/RC + Serial Verify) */}
          {portalTab === 'staff_portal' && !pendingStaffId && (
            <div className="space-y-4">
              {!verifiedFacility ? (
                <form onSubmit={handleVerifyFacility} className="space-y-3">
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isEn
                      ? 'Select your establishment type (RE / CO / RC) and enter its serial number, then tap Verify — or scan your personal QR code directly.'
                      : 'اختر نوع المنشأة (RE للمطعم / CO للكافيه / RC مطعم وكافيه) واكتب الرقم التسلسلي ثم اضغط تحقق — أو افتح رابط / QR الموظف مباشرة.'}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                      {isEn ? '1. Establishment Type Code' : '١. اختصار نوع المنشأة'}
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {([
                        { prefix: 'RE' as const, ar: 'مطعم', en: 'Restaurant' },
                        { prefix: 'CO' as const, ar: 'كافيه', en: 'Cafe' },
                        { prefix: 'RC' as const, ar: 'مطعم وكافيه', en: 'Rest. & Cafe' },
                      ]).map((opt) => (
                        <button
                          key={opt.prefix}
                          type="button"
                          onClick={() => {
                            setStaffPrefix(opt.prefix);
                            setError('');
                          }}
                          className={`p-2.5 rounded-xl border text-center transition-all ${
                            staffPrefix === opt.prefix
                              ? 'border-amber-500 bg-amber-500/15 text-slate-900 dark:text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <div className="font-mono text-xs font-extrabold text-amber-600 dark:text-amber-400">
                            {opt.prefix}
                          </div>
                          <div className="text-[11px] font-bold mt-0.5">
                            {isEn ? opt.en : opt.ar}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      {isEn ? '2. Facility Serial Number' : '٢. الرقم التسلسلي للمنشأة'}
                    </label>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <div
                          className="px-3 py-2.5 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-[#F3EBDD] dark:bg-slate-800 text-xs font-mono font-extrabold text-[#14285A] dark:text-[#E8833A] shrink-0"
                          dir="ltr"
                        >
                          {staffPrefix} -
                        </div>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={staffSerialInput}
                          onChange={(e) => setStaffSerialInput(e.target.value.replace(/[^\d]/g, ''))}
                          placeholder="1001"
                          dir="ltr"
                          required
                          className="w-28 sm:w-32 min-w-0 px-3 py-2.5 text-center text-xs rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-950 text-[#0E1B3D] dark:text-white font-mono font-bold"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={verifyingFacility || !staffSerialInput.trim()}
                        className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
                      >
                        <Search className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {verifyingFacility
                            ? isEn
                              ? 'Checking...'
                              : 'جاري التحقق...'
                            : isEn
                              ? 'Verify'
                              : 'تحقق'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-xs text-rose-500">
                      {error}
                    </div>
                  )}
                </form>
              ) : (
                <form onSubmit={handleStaffLogin} className="space-y-3">
                  {/* Verified Establishment Preview Card (Logo + Name + Facility Code) */}
                  <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={verifiedFacility.logoUrl}
                        alt={verifiedFacility.nameEn}
                        className="w-11 h-11 rounded-xl object-cover border border-white/30 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {isEn ? verifiedFacility.nameEn : verifiedFacility.nameAr}
                          </span>
                          <span
                            className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-mono text-[10px] font-bold shrink-0"
                            dir="ltr"
                          >
                            {verifiedFacility.facilityCode}
                          </span>
                        </div>
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center gap-1 mt-0.5">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isEn ? 'Establishment Verified' : 'تم التحقق من المنشأة بنجاح'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setVerifiedFacility(null);
                        setSelectedStaffBranchId('');
                        setError('');
                      }}
                      className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 underline shrink-0"
                    >
                      {isEn ? 'Change' : 'تغيير المنشأة'}
                    </button>
                  </div>

                  {verifiedFacility.branches && verifiedFacility.branches.length > 0 && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        {isEn ? 'Select Branch' : 'اختر الفرع'}
                      </label>
                      <div className="relative">
                        <MapPin className="w-4 h-4 text-amber-500 absolute top-3 start-3 pointer-events-none" />
                        <select
                          value={selectedStaffBranchId}
                          onChange={(e) => setSelectedStaffBranchId(e.target.value)}
                          className="w-full ps-9 pe-3 py-2.5 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                        >
                          {verifiedFacility.branches.map((br) => (
                            <option key={br.id} value={br.id}>
                              {isEn ? br.nameEn : br.nameAr}
                              {br.isMain ? (isEn ? ' (Main)' : ' (الرئيسي)') : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                    <input
                      type="text"
                      value={staffUsername}
                      onChange={(e) => setStaffUsername(e.target.value)}
                      placeholder={isEn ? 'Username (e.g. hossam.grill)' : 'اسم المستخدم (مثال: hossam.grill)'}
                      dir="ltr"
                      required
                      className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
                    />
                  </div>

                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                    <input
                      type={showStaffPassword ? 'text' : 'password'}
                      value={staffPassword}
                      onChange={(e) => setStaffPassword(e.target.value)}
                      placeholder={isEn ? 'Password' : 'كلمة المرور'}
                      dir="ltr"
                      required
                      className="w-full ps-9 pe-10 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowStaffPassword((v) => !v)}
                      aria-label={showStaffPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-2.5 end-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                    >
                      {showStaffPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setForgotSubmitted(false);
                          setForgotOpen((v) => !v);
                        }}
                        className="text-[11px] font-bold text-[#0F2354] dark:text-[#FDBA74] hover:text-[#EA6A10] hover:underline"
                      >
                        نسيت كلمة المرور؟
                      </button>
                    </div>
                    {forgotOpen && renderForgotPanel()}
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-xs text-rose-500">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {loading
                      ? isEn
                        ? 'Signing In...'
                        : 'جاري الدخول...'
                      : isEn
                        ? 'Enter My Assigned Screens Only'
                        : 'دخول إلى شاشاتي المصرح بها فقط'}
                  </button>
                </form>
              )}
            </div>
          )}

          {portalTab === 'staff_portal' && pendingStaffId && (
            <form onSubmit={handleSaveNewPassword} className="space-y-3">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>
                  {isEn
                    ? 'First login detected: please set your personal password before accessing your workspace.'
                    : 'أول تسجيل دخول: يرجى تغيير كلمة المرور المؤقتة إلى كلمة مرور خاصة بك الآن.'}
                </span>
              </div>

              <div className="relative">
                <input
                  type={showNewStaffPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={isEn ? 'New Personal Password' : 'كلمة المرور الجديدة'}
                  dir="ltr"
                  required
                  className="w-full px-3 pe-10 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowNewStaffPassword((v) => !v)}
                  aria-label={showNewStaffPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-2.5 end-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                >
                  {showNewStaffPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {error && <div className="text-xs text-rose-500">{error}</div>}

              <button
                type="submit"
                className="w-full py-2.5 text-xs font-bold rounded-xl bg-amber-500 text-slate-950 hover:opacity-90"
              >
                {isEn ? 'Save Password & Enter Workspace' : 'حفظ كلمة المرور والدخول لشاشاتي'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
