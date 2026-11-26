import { useEffect, useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  ShieldCheck,
  Store,
  KeyRound,
  ExternalLink,
  CheckCircle2,
  LogOut,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { MENU_THEMES } from '../data/themes';
import { isSuperAdminEmail } from '../lib/supabaseClient';
import { BuiltinThemeId } from '../types/soufra';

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
    signOutSupabase,
    registerNewRestaurantOwner,
    loginStaffWithUsername,
    changeStaffPassword,
    setRoleMode,
  } = useApp();
  const isEn = lang === 'en';
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const [tab, setTab] = useState<'signin' | 'register_restaurant' | 'staff_portal'>(initialTab);
  const [emailAuthMode, setEmailAuthMode] = useState<'signin' | 'signup'>('signin');
  const [regAuthMode, setRegAuthMode] = useState<'signup' | 'signin'>('signup');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Self-service Restaurant Registration
  const [ownerName, setOwnerName] = useState('');
  const [restNameAr, setRestNameAr] = useState('');
  const [restNameEn, setRestNameEn] = useState('');
  const [restSlug, setRestSlug] = useState('');
  const [restWhatsapp, setRestWhatsapp] = useState('2010');
  const [restTheme, setRestTheme] = useState<BuiltinThemeId>('theme-5');

  // Staff Portal Login
  const [portalSlug, setPortalSlug] = useState(initialPortalSlug || activeRestaurant.slug);
  const [staffUsername, setStaffUsername] = useState(initialPortalUsername || '');
  const [staffPassword, setStaffPassword] = useState('');
  const [pendingStaffId, setPendingStaffId] = useState<string | null>(null);
  const [pendingStaffScreens, setPendingStaffScreens] = useState<string[]>([]);
  const [pendingStaffStations, setPendingStaffStations] = useState<string[]>([]);
  const [newPassword, setNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [googleAuthUrl, setGoogleAuthUrl] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

  const inIframe = typeof window !== 'undefined' && window.self !== window.top;
  const ownerSessionActive = Boolean(isAuthenticated && authEmail && !activeStaffUser);

  useEffect(() => {
    setTab(initialTab);
    if (initialPortalSlug) setPortalSlug(initialPortalSlug);
    if (initialPortalUsername) setStaffUsername(initialPortalUsername);
  }, [initialTab, initialPortalSlug, initialPortalUsername]);

  useEffect(() => {
    if (authError) {
      setError(authError);
    }
  }, [authError]);

  // Restore any saved restaurant draft when opening the modal
  useEffect(() => {
    if (!open) return;
    setError(authError || '');
    setNotice('');
    try {
      const raw = localStorage.getItem('soufra_pending_restaurant_draft');
      if (raw) {
        const draft = JSON.parse(raw);
        if (draft.nameAr) setRestNameAr(draft.nameAr);
        if (draft.nameEn) setRestNameEn(draft.nameEn);
        if (draft.slug) setRestSlug(draft.slug);
        if (draft.whatsappNumber) setRestWhatsapp(draft.whatsappNumber);
        if (draft.activeTheme) setRestTheme(draft.activeTheme);
      }
    } catch {
      // ignore invalid draft
    }
  }, [open, authError]);

  // Pre-fetch direct Google OAuth URL inside iframe so clicking the Google button opens in 1 single click
  useEffect(() => {
    if (!open || !supabaseReady || ownerSessionActive || !inIframe) return;
    let cancelled = false;
    setGoogleLoading(true);
    getGoogleOAuthUrl()
      .then((res) => {
        if (cancelled) return;
        if (res.url) setGoogleAuthUrl(res.url);
      })
      .finally(() => {
        if (!cancelled) setGoogleLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, supabaseReady, ownerSessionActive, inIframe, getGoogleOAuthUrl]);

  if (!open) return null;

  const portalRest =
    restaurants.find((r) => r.slug.toLowerCase() === portalSlug.toLowerCase()) || activeRestaurant;

  const saveOAuthIntent = (intent: 'signin' | 'register_restaurant') => {
    try {
      localStorage.setItem('soufra_oauth_intent', intent);
      if (intent === 'register_restaurant' && (restNameAr.trim() || restSlug.trim())) {
        localStorage.setItem(
          'soufra_pending_restaurant_draft',
          JSON.stringify({
            nameAr: restNameAr.trim(),
            nameEn: restNameEn.trim(),
            slug: restSlug.trim(),
            whatsappNumber: restWhatsapp.trim(),
            activeTheme: restTheme,
          }),
        );
      }
    } catch {
      // ignore storage errors
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;
    if (emailAuthMode === 'signup' && password.trim().length < 6) {
      setError(
        isEn
          ? 'Password must be at least 6 characters.'
          : 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.',
      );
      return;
    }

    setLoading(true);
    setError('');
    setNotice('');
    clearAuthError();
    try {
      if (emailAuthMode === 'signup') {
        const res = await signUpWithSupabase(email, password, fullName);
        if (!res.ok) {
          setError(res.error || (isEn ? 'Could not create account' : 'تعذر إنشاء الحساب'));
          return;
        }
        if (res.needsEmailConfirm) {
          setNotice(
            isEn
              ? 'Account created! Please check your email inbox and click the confirmation link, then sign in.'
              : 'تم إنشاء الحساب بنجاح! افتح بريدك الإلكتروني واضغط رابط التأكيد ثم سجّل الدخول (أو عطّل خيار Confirm Email من لوحة Supabase للدخول الفوري).',
          );
          setEmailAuthMode('signin');
          return;
        }
        if (isSuperAdminEmail(email)) {
          onSuperAdminAuthenticated?.();
        }
        onClose();
        return;
      }

      const res = await signInWithSupabase(email, password);
      if (!res.ok) {
        setError(res.error || (isEn ? 'Authentication failed' : 'تعذر تسجيل الدخول'));
        return;
      }
      if (isSuperAdminEmail(email)) {
        onSuperAdminAuthenticated?.();
      }
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restNameAr.trim() || !restSlug.trim()) {
      setError(
        isEn
          ? 'Please enter restaurant name and slug.'
          : 'يرجى كتابة اسم المطعم والرابط المختصر (Slug).',
      );
      return;
    }
    if (!ownerSessionActive && (!email.trim() || !password.trim())) {
      setError(
        isEn
          ? 'Please sign in with Google above or enter your email and password.'
          : 'يرجى الدخول بحساب جوجل بالأعلى أو إدخال البريد الإلكتروني وكلمة المرور.',
      );
      return;
    }
    if (!ownerSessionActive && regAuthMode === 'signup' && password.trim().length < 6) {
      setError(
        isEn
          ? 'Password must be at least 6 characters.'
          : 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.',
      );
      return;
    }

    setLoading(true);
    setError('');
    setNotice('');
    clearAuthError();
    try {
      const res = await registerNewRestaurantOwner({
        ownerName: ownerName.trim() || authEmail.split('@')[0] || email.split('@')[0],
        email: ownerSessionActive ? authEmail : email.trim(),
        password,
        nameAr: restNameAr.trim(),
        nameEn: restNameEn.trim() || restNameAr.trim(),
        slug: restSlug.trim(),
        whatsappNumber: restWhatsapp.trim(),
        activeTheme: restTheme,
        useExistingSession: ownerSessionActive,
        authMode: regAuthMode,
      });
      if (!res.ok) {
        if (res.needsEmailConfirm) {
          setNotice(res.error || '');
          setRegAuthMode('signin');
        } else {
          setError(res.error || (isEn ? 'Registration failed' : 'تعذر إنشاء المطعم'));
        }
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

  const handleGoogleTopLevel = async (intent: 'signin' | 'register_restaurant') => {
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

  const renderGoogleAction = (intent: 'signin' | 'register_restaurant', labelAr: string, labelEn: string) => {
    if (inIframe && googleAuthUrl) {
      return (
        <div className="space-y-1.5">
          <a
            href={googleAuthUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              saveOAuthIntent(intent);
              setNotice(
                isEn
                  ? 'Google Sign-In opened in a new tab. Complete login there to continue.'
                  : 'تم فتح نافذة Google في تبويب جديد — أكمل تسجيل الدخول هناك للمتابعة.',
              );
            }}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2.5 transition-colors"
          >
            <GoogleLogoIcon />
            <span>{isEn ? labelEn : labelAr}</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </a>
          <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Opens secure Google sign-in in a new tab outside preview iframe.'
              : 'يفتح تسجيل Google الآمن في تبويب جديد خارج إطار المعاينة.'}
          </p>
        </div>
      );
    }

    return (
      <button
        type="button"
        disabled={loading || googleLoading}
        onClick={() => handleGoogleTopLevel(intent)}
        className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
      >
        <GoogleLogoIcon />
        <span>
          {googleLoading
            ? isEn
              ? 'Preparing Google Sign-In...'
              : 'جاري تجهيز رابط جوجل...'
            : isEn
              ? labelEn
              : labelAr}
        </span>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/soufra_QR_logo_3920b39d.png"
              alt="Soufra QR"
              className="w-9 h-9 rounded-lg object-cover"
            />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {tab === 'staff_portal'
                  ? isEn
                    ? `Employee Portal — ${portalRest.nameEn}`
                    : `بوابة الموظفين — ${portalRest.nameAr}`
                  : tab === 'register_restaurant'
                    ? isEn
                      ? 'Register Your Restaurant'
                      : 'تسجيل مطعم جديد على سفرة QR'
                    : emailAuthMode === 'signup' && !ownerSessionActive
                      ? isEn
                        ? 'Create Account on Soufra QR'
                        : 'إنشاء حساب جديد في سفرة QR'
                      : isEn
                        ? 'Sign In to Soufra QR'
                        : 'تسجيل الدخول إلى سفرة QR'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {tab === 'staff_portal'
                  ? isEn
                    ? 'Sign in with your restaurant username & password'
                    : 'سجّل الدخول باسم المستخدم وكلمة المرور الخاصة بمطعمك'
                  : isEn
                    ? 'Restaurant Owners, Managers & Staff Portals'
                    : 'أصحاب المطاعم، المديرون، وبوابة الموظفين'}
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

        {/* 3 Clear Auth Tabs */}
        <div className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setTab('signin');
              setError('');
              setNotice('');
            }}
            className={`py-2.5 border-b-2 transition-colors ${
              tab === 'signin'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500'
            }`}
          >
            {isEn ? 'Sign In / Sign Up' : 'دخول / إنشاء حساب'}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register_restaurant');
              setError('');
              setNotice('');
            }}
            className={`py-2.5 border-b-2 transition-colors ${
              tab === 'register_restaurant'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500'
            }`}
          >
            {isEn ? 'New Restaurant' : 'تسجيل مطعم'}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('staff_portal');
              setError('');
              setNotice('');
            }}
            className={`py-2.5 border-b-2 transition-colors ${
              tab === 'staff_portal'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500'
            }`}
          >
            {isEn ? 'Staff Portal' : 'دخول الموظفين'}
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto">
          {tab === 'signin' && (
            <>
              {ownerSessionActive ? (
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
                      onClick={() => setTab('register_restaurant')}
                      className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2"
                    >
                      <Store className="w-4 h-4 text-amber-500" />
                      <span>{isEn ? 'Create Another Restaurant' : 'إنشاء مطعم جديد بهذا الحساب'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => signOutSupabase()}
                      className="w-full py-2 px-4 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 flex items-center justify-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Sign Out / Switch Account' : 'تسجيل الخروج / تبديل الحساب'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {renderGoogleAction(
                    'signin',
                    'المتابعة باستخدام جوجل (Google)',
                    'Continue with Google',
                  )}

                  <div className="flex items-center gap-3 text-[11px] text-slate-400">
                    <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
                    <span>{isEn ? 'or with email & password' : 'أو بالإيميل وكلمة المرور'}</span>
                    <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
                  </div>

                  {/* Sign In vs Create Account Switch */}
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setEmailAuthMode('signin');
                        setError('');
                        setNotice('');
                      }}
                      className={`py-2 rounded-lg transition-colors ${
                        emailAuthMode === 'signin'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      {isEn ? 'Sign In' : 'لدي حساب (دخول)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEmailAuthMode('signup');
                        setError('');
                        setNotice('');
                      }}
                      className={`py-2 rounded-lg transition-colors ${
                        emailAuthMode === 'signup'
                          ? 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      {isEn ? 'Create Account' : 'إنشاء حساب جديد'}
                    </button>
                  </div>

                  <form onSubmit={handleEmailAuthSubmit} className="space-y-3">
                    {emailAuthMode === 'signup' && (
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder={isEn ? 'Full Name' : 'الاسم الكامل'}
                          className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                        />
                      </div>
                    )}

                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="email@restaurant.com"
                        dir="ltr"
                        required
                        className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={
                          emailAuthMode === 'signup'
                            ? isEn
                              ? 'Password (min 6 chars)'
                              : 'كلمة المرور (6 أحرف على الأقل)'
                            : isEn
                              ? 'Password'
                              : 'كلمة المرور'
                        }
                        dir="ltr"
                        required
                        className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                      />
                    </div>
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
                      className="w-full py-2.5 text-xs font-semibold rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90 disabled:opacity-60"
                    >
                      {loading
                        ? isEn
                          ? 'Please wait...'
                          : 'جاري التنفيذ...'
                        : emailAuthMode === 'signup'
                          ? isEn
                            ? 'Create Account'
                            : 'إنشاء الحساب الآن'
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

          {tab === 'register_restaurant' && (
            <form onSubmit={handleRegisterRestaurant} className="space-y-3">
              {ownerSessionActive ? (
                <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <div className="text-xs truncate">
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                        {isEn ? 'Signed in as: ' : 'مسجل بالحساب: '}
                      </span>
                      <span className="font-mono text-slate-800 dark:text-slate-200" dir="ltr">
                        {authEmail}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => signOutSupabase()}
                    className="text-[11px] font-semibold text-rose-500 hover:underline shrink-0"
                  >
                    {isEn ? 'Switch' : 'تغيير'}
                  </button>
                </div>
              ) : (
                <div className="space-y-3 pb-2 border-b border-slate-200 dark:border-slate-800">
                  {renderGoogleAction(
                    'register_restaurant',
                    'التسجيل بجوجل (Google) لإنشاء المطعم',
                    'Continue with Google to Create Restaurant',
                  )}

                  <div className="flex items-center gap-3 text-[11px] text-slate-400">
                    <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
                    <span>{isEn ? 'or create / use email account' : 'أو سجل بالإيميل وكلمة المرور'}</span>
                    <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setRegAuthMode('signup');
                        setError('');
                      }}
                      className={`py-1.5 rounded-lg ${
                        regAuthMode === 'signup'
                          ? 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      {isEn ? 'New Owner Account' : 'حساب مالك جديد'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRegAuthMode('signin');
                        setError('');
                      }}
                      className={`py-1.5 rounded-lg ${
                        regAuthMode === 'signin'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      {isEn ? 'I Have an Account' : 'لدي حساب بالفعل'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@horus.com"
                      dir="ltr"
                      required
                      className="px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        regAuthMode === 'signup'
                          ? isEn
                            ? 'Password (min 6 chars)'
                            : 'كلمة المرور (6 أحرف+)'
                          : isEn
                            ? 'Password'
                            : 'كلمة المرور'
                      }
                      dir="ltr"
                      required
                      className="px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder={isEn ? 'Owner Name' : 'اسم صاحب المطعم'}
                    className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={restNameEn}
                  onChange={(e) => setRestNameEn(e.target.value)}
                  placeholder={isEn ? 'Restaurant Name (EN)' : 'اسم المطعم بالإنجليزي'}
                  className="px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={restSlug}
                  onChange={(e) => setRestSlug(e.target.value)}
                  placeholder="horus-restaurant"
                  dir="ltr"
                  required
                  className="px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={restWhatsapp}
                  onChange={(e) => setRestWhatsapp(e.target.value)}
                  placeholder="2010..."
                  dir="ltr"
                  className="px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
                />
                <select
                  value={restTheme}
                  onChange={(e) => setRestTheme(e.target.value as BuiltinThemeId)}
                  className="px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                >
                  {MENU_THEMES.map((t) => (
                    <option key={t.id} value={t.id}>
                      #{t.number} · {isEn ? t.nameEn : t.nameAr}
                    </option>
                  ))}
                </select>
              </div>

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
                className="w-full py-2.5 text-xs font-bold rounded-xl bg-amber-500 text-slate-950 hover:opacity-90 disabled:opacity-60"
              >
                {loading
                  ? isEn
                    ? 'Creating Workspace...'
                    : 'جاري إنشاء المطعم...'
                  : isEn
                    ? 'Create My Restaurant Workspace'
                    : 'أنشئ مطعمي الآن وافتح لوحة الإدارة'}
              </button>
            </form>
          )}

          {tab === 'staff_portal' && !pendingStaffId && (
            <form onSubmit={handleStaffLogin} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  {isEn ? 'Restaurant Portal' : 'المطعم التابع له الموظف'}
                </label>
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
                  type="password"
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  placeholder={isEn ? 'Password (default temp: 123456)' : 'كلمة المرور (المؤقتة: 123456)'}
                  dir="ltr"
                  required
                  className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>

              {error && <div className="text-xs text-rose-500">{error}</div>}

              <button
                type="submit"
                className="w-full py-2.5 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
              >
                {isEn ? 'Enter My Assigned Screens Only' : 'دخول إلى شاشاتي المصرح بها فقط'}
              </button>
            </form>
          )}

          {tab === 'staff_portal' && pendingStaffId && (
            <form onSubmit={handleSaveNewPassword} className="space-y-3">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>
                  {isEn
                    ? 'First login detected: please set your personal password before accessing your workspace.'
                    : 'أول تسجيل دخول: يرجى تغيير كلمة المرور المؤقتة إلى كلمة مرور خاصة بك الآن.'}
                </span>
              </div>

              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={isEn ? 'New Personal Password' : 'كلمة المرور الجديدة'}
                dir="ltr"
                required
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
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
