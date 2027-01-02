import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Lock, AlertTriangle } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { validateNewPassword } from '../lib/passwordRules';

interface ResetPasswordPageProps {
  onBackToLogin: () => void;
  onSuccess: () => void;
}

type RecoveryStatus = 'checking' | 'ready' | 'expired' | 'done';

export function ResetPasswordPage({ onBackToLogin, onSuccess }: ResetPasswordPageProps) {
  const [status, setStatus] = useState<RecoveryStatus>('checking');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setStatus('expired');
      return;
    }
    const sb = supabase;

    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
    const searchParams = new URLSearchParams(search);

    const hasUrlError = Boolean(
      hashParams.get('error') ||
        hashParams.get('error_code') ||
        searchParams.get('error') ||
        searchParams.get('error_code'),
    );
    if (hasUrlError) {
      setStatus('expired');
      return;
    }

    const hasRecoveryMarker =
      hashParams.get('type') === 'recovery' ||
      searchParams.get('type') === 'recovery' ||
      Boolean(hashParams.get('access_token')) ||
      Boolean(searchParams.get('code'));

    const { data: authSub } = sb.auth.onAuthStateChange((event, session) => {
      if (cancelled) return;
      if (event === 'PASSWORD_RECOVERY' && session) {
        setStatus('ready');
      } else if (hasRecoveryMarker && session) {
        setStatus('ready');
      }
    });

    const resolveSession = async () => {
      const code = searchParams.get('code');
      if (code) {
        try {
          await sb.auth.exchangeCodeForSession(code);
        } catch {
          // Will fall through to getSession check below
        }
      }

      const { data } = await sb.auth.getSession();
      if (cancelled) return;
      if (data.session && hasRecoveryMarker) {
        setStatus('ready');
        return;
      }

      if (hasRecoveryMarker) {
        // Give Supabase URL session detector a brief window before declaring expired
        retryTimer = setTimeout(async () => {
          if (cancelled) return;
          const retry = await sb.auth.getSession();
          if (cancelled) return;
          setStatus(retry.data.session ? 'ready' : 'expired');
        }, 600);
        return;
      }

      // If user navigated straight to /reset-password without a recovery token or active recovery event
      setStatus('expired');
    };

    void resolveSession();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      authSub.subscription.unsubscribe();
    };
  }, []);

  const mismatchError =
    confirmPassword.length > 0 && newPassword !== confirmPassword
      ? 'كلمتا السر غير متطابقتين.'
      : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const validationError = validateNewPassword(newPassword, confirmPassword);
    if (validationError) {
      setError(validationError);
      return;
    }
    if (!supabase) {
      setStatus('expired');
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateErr) {
        if (/session|expired|invalid|token/i.test(updateErr.message || '')) {
          setStatus('expired');
          return;
        }
        setError('تعذر تحديث كلمة السر حالياً. يرجى المحاولة مرة أخرى.');
        return;
      }
      setStatus('done');
      setTimeout(() => {
        onSuccess();
      }, 900);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-[calc(100vh-5rem)] flex items-center justify-center px-4 py-10 bg-[#F5EEE1] dark:bg-[#081536]"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#DDD0B8] dark:border-[#254185] bg-[#FCF8F0] dark:bg-[#0F2354] shadow-xl p-6 space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-[#DDD0B8] dark:border-[#254185]">
          <div className="w-10 h-10 rounded-xl bg-[#0F2354] dark:bg-[#F97316] text-[#FDBA74] dark:text-[#081536] flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
              إعادة تعيين كلمة السر
            </h1>
            <p className="text-[11px] text-slate-600 dark:text-[#B9AC96]">
              اكتب كلمة سر جديدة قوية لحسابك
            </p>
          </div>
        </div>

        {status === 'checking' && (
          <div className="py-8 flex flex-col items-center gap-3 text-xs font-bold text-slate-600 dark:text-[#B9AC96]">
            <div className="w-6 h-6 rounded-full border-2 border-[#EA6A10] border-t-transparent animate-spin" />
            <span>جاري التحقق من رابط إعادة التعيين...</span>
          </div>
        )}

        {status === 'expired' && (
          <div className="space-y-4 text-center py-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-300 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-extrabold text-rose-600 dark:text-rose-300">
                اللينك انتهت صلاحيته
              </h2>
              <p className="text-xs text-slate-600 dark:text-[#B9AC96] leading-relaxed">
                الرابط غير صالح أو انتهت مدته. يمكنك العودة لتسجيل الدخول وطلب رابط جديد.
              </p>
            </div>
            <button
              type="button"
              onClick={onBackToLogin}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0F2354] dark:bg-[#F97316] text-[#F5EDE0] dark:text-[#081536] text-xs font-extrabold hover:opacity-90"
            >
              رجوع لتسجيل الدخول وطلب لينك جديد
            </button>
          </div>
        )}

        {status === 'done' && (
          <div className="space-y-4 text-center py-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                تم تغيير كلمة السر بنجاح
              </h2>
              <p className="text-xs text-slate-600 dark:text-[#B9AC96]">
                جاري تحويلك إلى لوحة التحكم...
              </p>
            </div>
          </div>
        )}

        {status === 'ready' && (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-[#0B1E4B] dark:text-[#EDE3D2]">
                كلمة السر الجديدة
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                <input
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="8 أحرف على الأقل (حروف وأرقام)"
                  dir="ltr"
                  required
                  minLength={8}
                  className="w-full ps-9 pe-10 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#081536] text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
                  className="absolute top-2.5 end-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-[#0B1E4B] dark:text-[#EDE3D2]">
                تأكيد كلمة السر الجديدة
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
                <input
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="أعد كتابة كلمة السر الجديدة"
                  dir="ltr"
                  required
                  className="w-full ps-9 pe-10 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#081536] text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
                  className="absolute top-2.5 end-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {mismatchError && (
                <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                  {mismatchError}
                </p>
              )}
            </div>

            <p className="text-[11px] text-slate-500 dark:text-[#B9AC96]">
              يجب أن تكون 8 أحرف على الأقل وتحتوي على حروف وأرقام.
            </p>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-xs font-bold text-rose-600 dark:text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0F2354] dark:bg-[#F97316] text-[#F5EDE0] dark:text-[#081536] text-xs font-extrabold hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? 'جاري حفظ كلمة السر...' : 'حفظ كلمة السر والدخول'}
            </button>

            <button
              type="button"
              onClick={onBackToLogin}
              className="w-full py-2 text-[11px] font-bold text-slate-500 dark:text-[#B9AC96] hover:text-[#EA6A10]"
            >
              رجوع لتسجيل الدخول
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
