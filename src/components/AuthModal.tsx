import { useEffect, useState } from 'react';
import { X, Mail, Lock, User, ShieldCheck, Store, KeyRound } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { MENU_THEMES } from '../data/themes';
import { SUPER_ADMIN_EMAIL } from '../lib/supabaseClient';
import { BuiltinThemeId } from '../types/soufra';

interface AuthModalProps {
  open: boolean;
  initialTab?: 'signin' | 'register_restaurant' | 'staff_portal';
  initialPortalSlug?: string;
  initialPortalUsername?: string;
  onClose: () => void;
  onStaffAuthenticated?: (allowedScreens: string[], allowedStations: string[]) => void;
  onOwnerRegistered?: () => void;
}

export function AuthModal({
  open,
  initialTab = 'signin',
  initialPortalSlug = '',
  initialPortalUsername = '',
  onClose,
  onStaffAuthenticated,
  onOwnerRegistered,
}: AuthModalProps) {
  const {
    lang,
    supabaseReady,
    restaurants,
    activeRestaurant,
    signInWithSupabase,
    signInWithGoogle,
    registerNewRestaurantOwner,
    loginStaffWithUsername,
    changeStaffPassword,
    setRoleMode,
  } = useApp();
  const isEn = lang === 'en';

  const [tab, setTab] = useState<'signin' | 'register_restaurant' | 'staff_portal'>(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Self-service Restaurant Registration
  const [ownerName, setOwnerName] = useState('');
  const [restNameAr, setRestNameAr] = useState('');
  const [restNameEn, setRestNameEn] = useState('');
  const [restSlug, setRestSlug] = useState('');
  const [restWhatsapp, setRestWhatsapp] = useState('2010');
  const [restTheme, setRestTheme] = useState<BuiltinThemeId>('theme-5');

  // Staff Portal Login (Restaurant-scoped Username + Password + Mandatory Password Change)
  const [portalSlug, setPortalSlug] = useState(initialPortalSlug || activeRestaurant.slug);
  const [staffUsername, setStaffUsername] = useState(initialPortalUsername || '');
  const [staffPassword, setStaffPassword] = useState('');
  const [pendingStaffId, setPendingStaffId] = useState<string | null>(null);
  const [pendingStaffScreens, setPendingStaffScreens] = useState<string[]>([]);
  const [pendingStaffStations, setPendingStaffStations] = useState<string[]>([]);
  const [newPassword, setNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setTab(initialTab);
    if (initialPortalSlug) setPortalSlug(initialPortalSlug);
    if (initialPortalUsername) setStaffUsername(initialPortalUsername);
  }, [initialTab, initialPortalSlug, initialPortalUsername]);

  if (!open) return null;

  const portalRest =
    restaurants.find((r) => r.slug.toLowerCase() === portalSlug.toLowerCase()) || activeRestaurant;

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await signInWithSupabase(email, password);
      if (!res.ok) {
        setError(res.error || (isEn ? 'Authentication failed' : 'تعذر تسجيل الدخول'));
        return;
      }
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restNameAr.trim() || !restSlug.trim() || !email.trim() || !password.trim()) {
      setError(isEn ? 'Please fill all required fields.' : 'يرجى استكمال جميع الحقول المطلوبة.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await registerNewRestaurantOwner({
        ownerName: ownerName.trim() || email.split('@')[0],
        email: email.trim(),
        password,
        nameAr: restNameAr.trim(),
        nameEn: restNameEn.trim() || restNameAr.trim(),
        slug: restSlug.trim(),
        whatsappNumber: restWhatsapp.trim(),
        activeTheme: restTheme,
      });
      if (!res.ok) {
        setError(res.error || (isEn ? 'Registration failed' : 'تعذر إنشاء المطعم'));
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
      setError(isEn ? 'Password must be at least 4 characters.' : 'كلمة المرور الجديدة يجب أن تكون 4 أحرف على الأقل.');
      return;
    }
    changeStaffPassword(pendingStaffId, newPassword.trim());
    onStaffAuthenticated?.(pendingStaffScreens, pendingStaffStations);
    setPendingStaffId(null);
    setNewPassword('');
    onClose();
  };

  const handleGoogle = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await signInWithGoogle();
      if (!res.ok) {
        setError(res.error || 'Google Sign-In error');
        return;
      }
      if (!supabaseReady) onClose();
    } finally {
      setLoading(false);
    }
  };

  const quickDemoRole = async (targetEmail: string, role: 'superadmin' | 'owner') => {
    await signInWithSupabase(targetEmail, 'preview');
    setRoleMode(role);
    onClose();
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
                    ? 'Super Admin, Restaurant Owners & Staff Portals'
                    : 'السوبر أدمن، أصحاب المطاعم، وبوابة موظفي كل مطعم'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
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
            }}
            className={`py-2.5 border-b-2 transition-colors ${
              tab === 'signin'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500'
            }`}
          >
            {isEn ? 'Sign In' : 'تسجيل الدخول'}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register_restaurant');
              setError('');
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
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogle}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2.5"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
                  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
                </svg>
                <span>{isEn ? 'Continue with Google' : 'المتابعة باستخدام جوجل (Google)'}</span>
              </button>

              <form onSubmit={handleSignIn} className="space-y-3">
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
                    placeholder={isEn ? 'Password' : 'كلمة المرور'}
                    dir="ltr"
                    required
                    className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                {error && <div className="text-xs text-rose-500">{error}</div>}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 text-xs font-semibold rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90"
                >
                  {isEn ? 'Sign In' : 'دخول'}
                </button>
              </form>

              {!supabaseReady && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
                    <span>{isEn ? 'Quick Role Preview:' : 'معاينة سريعة:'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => quickDemoRole(SUPER_ADMIN_EMAIL, 'superadmin')}
                      className="py-1.5 px-2 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-semibold"
                    >
                      {isEn ? 'Super Admin' : 'السوبر أدمن'}
                    </button>
                    <button
                      type="button"
                      onClick={() => quickDemoRole('owner@saffronhouse.com', 'owner')}
                      className="py-1.5 px-2 rounded-lg border border-slate-300 dark:border-slate-700 font-medium"
                    >
                      {isEn ? 'Restaurant Owner' : 'صاحب مطعم'}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'register_restaurant' && (
            <form onSubmit={handleRegisterRestaurant} className="space-y-3">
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
                  placeholder={isEn ? 'Password' : 'كلمة المرور'}
                  dir="ltr"
                  required
                  className="px-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>

              {error && <div className="text-xs text-rose-500">{error}</div>}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 text-xs font-bold rounded-xl bg-amber-500 text-slate-950 hover:opacity-90"
              >
                {isEn ? 'Create My Restaurant Workspace' : 'أنشئ مطعمي الآن وافتح لوحة الإدارة'}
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
