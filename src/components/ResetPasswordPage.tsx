import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Lock, AlertTriangle } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { validateNewPassword } from '../lib/passwordRules';
import { clearStoredRecoveryUrl, getStoredRecoveryUrl } from '../lib/recoveryHandoff';

interface ResetPasswordPageProps {
  onBackToLogin: () => void;
  onSuccess: () => void;
}

type RecoveryStatus = 'checking' | 'ready' | 'expired' | 'done';

interface ParsedRecoveryParams {
  accessToken: string;
  refreshToken: string;
  code: string;
  errorCode: string;
  error: string;
  errorDescription: string;
}

function parseRecoveryUrl(rawUrl: string): ParsedRecoveryParams {
  try {
    const parsed = new URL(
      rawUrl,
      typeof window !== 'undefined' ? window.location.origin : 'https://localhost',
    );
    const searchParams = parsed.searchParams;
    const hashRaw = parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash;
    const hashParams = new URLSearchParams(hashRaw);

    const pick = (key: string): string =>
      (hashParams.get(key) || searchParams.get(key) || '').trim();

    return {
      accessToken: pick('access_token'),
      refreshToken: pick('refresh_token'),
      code: (searchParams.get('code') || hashParams.get('code') || '').trim(),
      errorCode: pick('error_code'),
      error: pick('error'),
      errorDescription: pick('error_description'),
    };
  } catch {
    return {
      accessToken: '',
      refreshToken: '',
      code: '',
      errorCode: '',
      error: '',
      errorDescription: '',
    };
  }
}

function formatSupabaseError(err: unknown): string {
  if (!err || typeof err !== 'object') return String(err || 'unknown_error');
  const e = err as { code?: string; status?: number; message?: string };
  const code = e.code || (e.status ? `HTTP_${e.status}` : '');
  const msg = (e.message || '').trim();
  if (code && msg) return `${code}: ${msg}`;
  return code || msg || 'unknown_error';
}

// Guard single-use PKCE codes so remounts cannot double-consume the same code
const codeExchangeResults = new Map<string, Promise<{ ok: boolean; error?: string }>>();

export function ResetPasswordPage({ onBackToLogin, onSuccess }: ResetPasswordPageProps) {
  const [status, setStatus] = useState<RecoveryStatus>('checking');
  const [diagnosticCode, setDiagnosticCode] = useState<string>('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const resolveRecovery = async () => {
      if (!supabase) {
        clearStoredRecoveryUrl();
        if (!cancelled) {
          setDiagnosticCode('supabase_not_configured');
          setStatus('expired');
        }
        return;
      }
      const sb = supabase;

      // Read from sessionStorage first, then window.location.href
      const storedUrl = getStoredRecoveryUrl();
      const liveUrl = typeof window !== 'undefined' ? window.location.href : '';
      const candidates = [storedUrl, liveUrl].filter(
        (u, idx, arr): u is string => Boolean(u) && arr.indexOf(u) === idx,
      );

      const reasons: string[] = [];

      // Attempt 1 & 2: Explicit token shapes across candidate URLs
      for (const candidate of candidates) {
        const p = parseRecoveryUrl(candidate);

        // Shape 1: #access_token=...&refresh_token=...&type=recovery
        if (p.accessToken && p.refreshToken) {
          try {
            const { data, error: setErr } = await sb.auth.setSession({
              access_token: p.accessToken,
              refresh_token: p.refreshToken,
            });
            if (!setErr && data.session) {
              clearStoredRecoveryUrl();
              if (typeof window !== 'undefined') {
                window.history.replaceState({}, '', '/reset-password');
              }
              if (!cancelled) setStatus('ready');
              return;
            }
            reasons.push(`setSession(${formatSupabaseError(setErr || 'no_session')})`);
          } catch (err) {
            reasons.push(`setSession(${formatSupabaseError(err)})`);
          }
        } else if (p.accessToken && !p.refreshToken) {
          reasons.push('missing_refresh_token');
        }

        // Shape 2: ?code=... (PKCE flow)
        if (p.code) {
          let pending = codeExchangeResults.get(p.code);
          if (!pending) {
            pending = sb.auth
              .exchangeCodeForSession(p.code)
              .then(({ data, error: exErr }) => {
                if (!exErr && data.session) return { ok: true };
                return { ok: false, error: formatSupabaseError(exErr || 'no_session') };
              })
              .catch((err) => ({ ok: false, error: formatSupabaseError(err) }));
            codeExchangeResults.set(p.code, pending);
          }
          const result = await pending;
          if (result.ok) {
            clearStoredRecoveryUrl();
            if (typeof window !== 'undefined') {
              window.history.replaceState({}, '', '/reset-password');
            }
            if (!cancelled) setStatus('ready');
            return;
          }
          reasons.push(`exchangeCodeForSession(${result.error || 'failed'})`);
        }

        // Shape 3: ?error=...&error_code=... (or hash equivalent)
        if (p.errorCode || p.error || p.errorDescription) {
          const codeLabel = p.errorCode || p.error || 'url_error';
          const desc = p.errorDescription ? ` (${p.errorDescription})` : '';
          reasons.push(`${codeLabel}${desc}`);
        }
      }

      // All three explicit shapes failed — clear handoff key only now
      clearStoredRecoveryUrl();

      if (!cancelled) {
        setDiagnosticCode(
          reasons.length > 0 ? reasons.join(' | ') : 'no_recovery_token_in_url',
        );
        setStatus('expired');
      }
    };

    void resolveRecovery();

    return () => {
      cancelled = true;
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
      setDiagnosticCode('supabase_not_configured');
      setStatus('expired');
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateErr) {
        const formatted = formatSupabaseError(updateErr);
        if (/session|expired|invalid|token/i.test(updateErr.message || '')) {
          setDiagnosticCode(formatted);
          setStatus('expired');
          return;
        }
        setError(`تعذر تحديث كلمة السر حالياً: ${formatted}`);
        return;
      }
      clearStoredRecoveryUrl();
      setStatus('done');
      setTimeout(() => {
        onSuccess();
      }, 900);
    } catch (err) {
      setError(`تعذر تحديث كلمة السر حالياً: ${formatSupabaseError(err)}`);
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
              {diagnosticCode && (
                <p
                  dir="ltr"
                  className="mt-2 px-2.5 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-[10px] font-mono text-rose-700 dark:text-rose-300 break-all"
                >
                  {diagnosticCode}
                </p>
              )}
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
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-xs font-bold text-rose-600 dark:text-rose-300 break-words">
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
