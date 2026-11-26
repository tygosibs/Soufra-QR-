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
  Copy,
  Check,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { MENU_THEMES } from '../data/themes';
import { isSuperAdminEmail } from '../lib/supabaseClient';
import { BuiltinThemeId } from '../types/soufra';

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
  initialPortalSlug?: string;
  initialPortalUsername?: string;
  onClose: () => void;
  onStaffAuthenticated?: (allowedScreens: string[], allowedStations: string[]) => void;
  onOwnerRegistered?: () => void;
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
    restaurants,
    activeRestaurant,
    signInWithSupabase,
    signUpWithSupabase,
    getGoogleOAuthUrl,
    signInWithGoogle,
    signInWithGoogleIdToken,
    signOutSupabase,
    registerNewRestaurantOwner,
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
  const [email, setEmail] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Step 2: Restaurant Details (shown after account creation/login)
  const [restNameAr, setRestNameAr] = useState('');
  const [restNameEn, setRestNameEn] = useState('');
  const [restSlug, setRestSlug] = useState('');
  const [restWhatsapp, setRestWhatsapp] = useState('');
  const [restTheme, setRestTheme] = useState<BuiltinThemeId>('theme-5');

  // Staff Portal Login
  const [portalSlug, setPortalSlug] = useState(initialPortalSlug || activeRestaurant.slug);
  const [staffUsername, setStaffUsername] = useState(initialPortalUsername || '');
  const [staffPassword, setStaffPassword] = useState('');
  const [showStaffPassword, setShowStaffPassword] = useState(false);
  const [pendingStaffId, setPendingStaffId] = useState<string | null>(null);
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
  const [originCopied, setOriginCopied] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const accountModeRef = useRef(accountMode);
  const wantsRestaurantRef = useRef(wantsRestaurantAfterAuth);
  const userHasOwnedRestaurantRef = useRef(false);

  accountModeRef.current = accountMode;
  wantsRestaurantRef.current = wantsRestaurantAfterAuth;

  const inIframe = typeof window !== 'undefined' && window.self !== window.top;
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const ownerSessionActive = Boolean(isAuthenticated && authEmail && !activeStaffUser);
  const userHasOwnedRestaurant = Boolean(
    authUserId && restaurants.some((r) => r.ownerId === authUserId),
  );
  userHasOwnedRestaurantRef.current = userHasOwnedRestaurant;

  useEffect(() => {
    if (!open) return;
    setError(authError || '');
    setNotice('');
    if (initialTab === 'staff_portal') {
      setPortalTab('staff_portal');
    } else {
      setPortalTab('owner');
      const wantsCreate = initialTab === 'register_restaurant';
      setWantsRestaurantAfterAuth(wantsCreate);
      setAccountMode(wantsCreate ? 'signup' : 'signin');
      if (ownerSessionActive) {
        setOwnerStep(wantsCreate || (!isSuperAdmin && !userHasOwnedRestaurant) ? 'restaurant' : 'ready');
      } else {
        setOwnerStep('account');
      }
    }
    if (initialPortalSlug) setPortalSlug(initialPortalSlug);
    if (initialPortalUsername) setStaffUsername(initialPortalUsername);
  }, [open, initialTab, initialPortalSlug, initialPortalUsername, authError]);

  // Fetch public Google OAuth Client ID + OAuth URL when owner sign-in view is open
  useEffect(() => {
    if (!open || portalTab !== 'owner' || ownerSessionActive || !supabaseReady) return;
    let cancelled = false;
    setGoogleLoading(true);

    Promise.all([
      fetch('/api/auth/google-client-id')
        .then((r) => (r.ok ? r.json() : { clientId: null }))
        .catch(() => ({ clientId: null })),
      !inIframe ? Promise.resolve({ url: '' }) : getGoogleOAuthUrl().catch(() => ({ url: '' })),
    ])
      .then(([cidRes, oauthRes]) => {
        if (cancelled) return;
        if (cidRes?.clientId) setGoogleClientId(cidRes.clientId);
        if (oauthRes?.url) setGoogleAuthUrl(oauthRes.url);
      })
      .finally(() => {
        if (!cancelled) setGoogleLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, portalTab, ownerSessionActive, supabaseReady, inIframe, getGoogleOAuthUrl]);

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
        if (signedEmail && isSuperAdminEmail(signedEmail)) {
          onSuperAdminAuthenticated?.();
          onClose();
          return;
        }
        if (
          accountModeRef.current === 'signup' ||
          wantsRestaurantRef.current ||
          !userHasOwnedRestaurantRef.current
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
          void handleGoogleGsiCredential(response?.credential, rawNonce);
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
    };

    void mountGsiButton().then((mounted) => {
      if (mounted || cancelled) return;
      let attempts = 0;
      pollTimer = window.setInterval(() => {
        attempts += 1;
        void mountGsiButton().then((ok) => {
          if ((ok || attempts >= 40) && pollTimer) {
            window.clearInterval(pollTimer);
            pollTimer = undefined;
          }
        });
      }, 150);
    });

    return () => {
      cancelled = true;
      if (pollTimer) window.clearInterval(pollTimer);
    };
  }, [
    open,
    portalTab,
    ownerSessionActive,
    supabaseReady,
    googleClientId,
    accountMode,
    isEn,
    handleGoogleGsiCredential,
  ]);

  if (!open) return null;

  const portalRest =
    restaurants.find((r) => r.slug.toLowerCase() === portalSlug.toLowerCase()) || activeRestaurant;

  const saveOAuthIntent = (intent: 'signin' | 'register_restaurant') => {
    try {
      localStorage.setItem('soufra_oauth_intent', intent);
    } catch {
      // ignore storage errors
    }
  };

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    clearAuthError();

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) return;

    if (accountMode === 'signup') {
      if (!fullName.trim() || !phone.trim()) {
        setError(
          isEn
            ? 'Please enter your full name and phone number.'
            : 'يرجى كتابة الاسم الكامل ورقم الهاتف.',
        );
        return;
      }
      if (cleanEmail.toLowerCase() !== confirmEmail.trim().toLowerCase()) {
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
        const res = await signUpWithSupabase(cleanEmail, password, fullName.trim(), phone.trim());
        if (!res.ok) {
          setError(res.error || (isEn ? 'Could not create account' : 'تعذر إنشاء الحساب'));
          return;
        }
        if (res.needsEmailConfirm) {
          setNotice(
            isEn
              ? 'Confirmation email sent! Note: if your Supabase project has "Confirm email" ON, turn it OFF in Supabase Auth → Providers → Email for instant login without 403 preview redirects.'
              : 'تم إرسال رسالة تأكيد لبريدك. ملاحظة مهمة: رابط المعاينة الحالي (ais-dev) محمي من جوجل وقد يعطي 403 عند فتحه من تطبيق Gmail — لتسجيل الدخول الفوري بدون تأكيد بريد، عطّل خيار Confirm email من لوحة Supabase → Authentication → Providers → Email.',
          );
          setAccountMode('signin');
          return;
        }

        if (isSuperAdminEmail(cleanEmail)) {
          onSuperAdminAuthenticated?.();
          onClose();
          return;
        }

        // Automatically move straight to Step 2: Restaurant Details!
        if (!restWhatsapp) setRestWhatsapp(phone.trim());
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
      if (isSuperAdminEmail(cleanEmail)) {
        onSuperAdminAuthenticated?.();
        onClose();
        return;
      }
      if (wantsRestaurantAfterAuth) {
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
    if (!restNameAr.trim() || !restSlug.trim()) {
      setError(
        isEn
          ? 'Please enter restaurant name and link slug.'
          : 'يرجى كتابة اسم المطعم والرابط المختصر (Slug).',
      );
      return;
    }

    setLoading(true);
    setError('');
    setNotice('');
    try {
      const res = await registerNewRestaurantOwner({
        ownerName: fullName.trim() || authEmail.split('@')[0],
        email: authEmail,
        password,
        nameAr: restNameAr.trim(),
        nameEn: restNameEn.trim() || restNameAr.trim(),
        slug: restSlug.trim(),
        whatsappNumber: (restWhatsapp || phone).trim(),
        activeTheme: restTheme,
        useExistingSession: true,
      });
      if (!res.ok) {
        setError(res.error || (isEn ? 'Could not create restaurant' : 'تعذر إنشاء المطعم'));
        return;
      }
      onOwnerRegistered?.();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleStaffLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = loginStaffWithUsername(portalSlug, staffUsername, staffPassword);
    if (!res.ok || !res.staff) {
      setError(res.error || (isEn ? 'Invalid credentials' : 'بيانات الدخول غير صحيحة'));
      return;
    }
    if (res.mustChangePassword) {
      setPendingStaffId(res.staff.id);
      setPendingStaffScreens(res.staff.allowedScreens);
      setPendingStaffStations(res.staff.allowedStations);
      return;
    }
    onStaffAuthenticated?.(res.staff.allowedScreens, res.staff.allowedStations);
    onClose();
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
    changeStaffPassword(pendingStaffId, newPassword.trim());
    onStaffAuthenticated?.(pendingStaffScreens, pendingStaffStations);
    setPendingStaffId(null);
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

  const copyCurrentOrigin = async () => {
    if (!currentOrigin) return;
    try {
      await navigator.clipboard.writeText(currentOrigin);
      setOriginCopied(true);
      window.setTimeout(() => setOriginCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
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
        {/* Google Identity Services Popup Button (direct inside iframe — no ais-dev redirect 403) */}
        {supabaseReady && googleClientId && (
          <div className="w-full flex flex-col items-center">
            <div
              ref={googleBtnRef}
              className={`w-full flex justify-center min-h-[42px] ${loading ? 'pointer-events-none opacity-60' : ''}`}
            />
          </div>
        )}

        {/* Fallback button if GSI hasn't mounted or outside GSI context */}
        {!gsiReady &&
          (inIframe && googleAuthUrl ? (
            <a
              href={googleAuthUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => saveOAuthIntent(intent)}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2.5 transition-colors"
            >
              <GoogleLogoIcon />
              <span>{label}</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </a>
          ) : (
            <button
              type="button"
              disabled={loading || googleLoading}
              onClick={handleGoogleTopLevel}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
            >
              <GoogleLogoIcon />
              <span>
                {googleLoading
                  ? isEn
                    ? 'Preparing Google Sign-In...'
                    : 'جاري تجهيز تسجيل جوجل...'
                  : label}
              </span>
            </button>
          ))}

        {/* Compact Authorized JavaScript Origin helper for Google Cloud OAuth */}
        {supabaseReady && currentOrigin && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 px-3 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Google Cloud Authorized JavaScript origin:'
                  : 'أضف هذا الرابط في Authorized JavaScript origins بـ Google Cloud:'}
              </div>
              <div className="text-[10px] font-mono text-slate-700 dark:text-slate-300 truncate" dir="ltr">
                {currentOrigin}
              </div>
            </div>
            <button
              type="button"
              onClick={copyCurrentOrigin}
              className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[10px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
            >
              {originCopied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-500" />
                  <span>{isEn ? 'Copied' : 'تم النسخ'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>{isEn ? 'Copy' : 'نسخ'}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/soufra_QR_logo_3920b39d.png"
              alt="Soufra QR"
              className="w-9 h-9 rounded-lg object-cover"
            />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {portalTab === 'staff_portal'
                  ? isEn
                    ? `Employee Portal — ${portalRest.nameEn}`
                    : `بوابة الموظفين — ${portalRest.nameAr}`
                  : ownerStep === 'restaurant' && ownerSessionActive
                    ? isEn
                      ? 'Step 2: Your Restaurant Details'
                      : 'الخطوة ٢: بيانات مطعمك الجديد'
                    : accountMode === 'signup'
                      ? isEn
                        ? 'Create Owner Account'
                        : 'إنشاء حساب جديد على سفرة QR'
                      : isEn
                        ? 'Sign In to Soufra QR'
                        : 'تسجيل الدخول إلى سفرة QR'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {portalTab === 'staff_portal'
                  ? isEn
                    ? 'Sign in with your restaurant username & password'
                    : 'سجّل الدخول باسم المستخدم وكلمة المرور الخاصة بمطعمك'
                  : ownerStep === 'restaurant' && ownerSessionActive
                    ? isEn
                      ? 'Enter restaurant info to launch your dashboard & QR menu'
                      : 'أدخل بيانات المطعم لفتح لوحة الإدارة والمنيو فوراً'
                    : isEn
                      ? 'Step 1: Account → Step 2: Restaurant Setup'
                      : 'الخطوة ١: الحساب ← الخطوة ٢: بيانات المطعم'}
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
                  <form onSubmit={handleCreateRestaurantStep2} className="space-y-3">
                    <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        <div className="text-xs truncate">
                          <span className="font-bold text-emerald-700 dark:text-emerald-300">
                            {isEn ? 'Account Verified: ' : 'الحساب مفعل: '}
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="relative">
                        <Store className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                        <input
                          type="text"
                          value={restNameAr}
                          onChange={(e) => {
                            setRestNameAr(e.target.value);
                            if (!restSlug) {
                              setRestSlug(
                                e.target.value
                                  .toLowerCase()
                                  .replace(/[^a-z0-9]+/g, '-')
                                  .replace(/^-|-$/g, '') || `rest-${Date.now().toString().slice(-4)}`,
                              );
                            }
                          }}
                          placeholder={isEn ? 'Restaurant Name (AR)' : 'اسم المطعم بالعربي'}
                          required
                          className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                      </div>
                      <input
                        type="text"
                        value={restNameEn}
                        onChange={(e) => setRestNameEn(e.target.value)}
                        placeholder={isEn ? 'Restaurant Name (EN)' : 'اسم المطعم بالإنجليزي'}
                        className="px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={restSlug}
                        onChange={(e) => setRestSlug(e.target.value)}
                        placeholder="horus-restaurant"
                        dir="ltr"
                        required
                        className="px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
                      />
                      <input
                        type="text"
                        value={restWhatsapp || phone}
                        onChange={(e) => setRestWhatsapp(e.target.value)}
                        placeholder={isEn ? 'WhatsApp (e.g. 2010...)' : 'واتساب المطعم (2010...)'}
                        dir="ltr"
                        className="px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        {isEn ? 'Starting Menu Theme' : 'الثيم المبدئي للمنيو'}
                      </label>
                      <select
                        value={restTheme}
                        onChange={(e) => setRestTheme(e.target.value as BuiltinThemeId)}
                        className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                      >
                        {MENU_THEMES.map((t) => (
                          <option key={t.id} value={t.id}>
                            #{t.number} · {isEn ? t.nameEn : t.nameAr}
                          </option>
                        ))}
                      </select>
                    </div>

                    {error && (
                      <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-xs text-rose-500 leading-relaxed">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 text-xs font-bold rounded-xl bg-amber-500 text-slate-950 hover:opacity-90 disabled:opacity-60"
                    >
                      {loading
                        ? isEn
                          ? 'Creating Restaurant...'
                          : 'جاري إنشاء المطعم...'
                        : isEn
                          ? 'Save Restaurant & Open Dashboard'
                          : 'حفظ المطعم وفتح لوحة الإدارة'}
                    </button>
                  </form>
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
                              ? 'Open Restaurant Dashboard'
                              : 'فتح لوحة إدارة المطعم'}
                        </span>
                        <ArrowIcon className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setOwnerStep('restaurant');
                        }}
                        className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2"
                      >
                        <Store className="w-4 h-4 text-amber-500" />
                        <span>{isEn ? 'Add / Create New Restaurant' : 'إنشاء مطعم جديد بهذا الحساب'}</span>
                      </button>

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

                  {renderGoogleAction()}

                  <div className="flex items-center gap-3 text-[11px] text-slate-400">
                    <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
                    <span>{isEn ? 'or with email & password' : 'أو بالإيميل وكلمة المرور'}</span>
                    <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
                  </div>

                  <form onSubmit={handleAccountSubmit} className="space-y-3">
                    {accountMode === 'signup' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                      </div>
                    )}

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

          {/* TAB 2: STAFF PORTAL */}
          {portalTab === 'staff_portal' && !pendingStaffId && (
            <form onSubmit={handleStaffLogin} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  {isEn ? 'Restaurant Portal' : 'المطعم التابع له الموظف'}
                </label>
                {restaurants.length === 0 ? (
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    {isEn
                      ? 'No restaurants registered yet.'
                      : 'لا توجد مطاعم مسجلة بعد — أنشئ حساب مطعم أولاً.'}
                  </div>
                ) : (
                  <select
                    value={portalSlug}
                    onChange={(e) => setPortalSlug(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  >
                    {restaurants.map((r) => (
                      <option key={r.id} value={r.slug}>
                        {isEn ? r.nameEn : r.nameAr} ({r.slug})
                      </option>
                    ))}
                  </select>
                )}
              </div>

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
                  placeholder={isEn ? 'Password (default temp: 123456)' : 'كلمة المرور (المؤقتة: 123456)'}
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

              {error && <div className="text-xs text-rose-500">{error}</div>}

              <button
                type="submit"
                disabled={restaurants.length === 0}
                className="w-full py-2.5 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {isEn ? 'Enter My Assigned Screens Only' : 'دخول إلى شاشاتي المصرح بها فقط'}
              </button>
            </form>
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
