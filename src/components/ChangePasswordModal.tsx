import { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Lock, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { supabase } from '../lib/supabaseClient';
import { validateNewPassword } from '../lib/passwordRules';

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
}

export function ChangePasswordModal({ open, onClose }: ChangePasswordModalProps) {
  const { authEmail, activeStaffUser, activeRestaurant } = useApp();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  if (!open) return null;

  const mismatchError =
    confirmPassword.length > 0 && newPassword !== confirmPassword
      ? 'كلمتا السر غير متطابقتين.'
      : '';

  const resetAndClose = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setSuccess('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!currentPassword) {
      setError('يرجى إدخال كلمة السر الحالية.');
      return;
    }

    const validationError = validateNewPassword(newPassword, confirmPassword);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (!supabase) {
      setError('لا يوجد اتصال بقاعدة البيانات حالياً.');
      return;
    }

    setLoading(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const sessionEmail = sessionData.session?.user?.email?.trim() || '';

      // Staff portal session (authenticated via username/password RPC, no Supabase Auth email)
      if (!sessionEmail && activeStaffUser) {
        const portal = (activeRestaurant.facilityCode || activeRestaurant.slug || '').trim();
        const verifyRes = await supabase.rpc('verify_staff_portal_credentials', {
          p_portal: portal,
          p_username: activeStaffUser.username,
          p_password: currentPassword,
        });
        const row = Array.isArray(verifyRes.data) ? verifyRes.data[0] : verifyRes.data;
        if (verifyRes.error || !row?.staff_id) {
          setError('كلمة السر الحالية غير صحيحة');
          return;
        }
        const updRes = await supabase.rpc('update_staff_portal_password', {
          p_staff_id: activeStaffUser.id,
          p_old_password: currentPassword,
          p_new_password: newPassword,
        });
        if (updRes.error || updRes.data === false) {
          setError('تعذر تحديث كلمة السر حالياً. يرجى المحاولة مرة أخرى.');
          return;
        }
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setSuccess('تم تغيير كلمة السر بنجاح.');
        return;
      }

      const targetEmail = sessionEmail || authEmail.trim();
      if (!targetEmail) {
        setError('يرجى تسجيل الدخول أولاً.');
        return;
      }

      // Verify current password first via signInWithPassword; change nothing if it fails
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: targetEmail,
        password: currentPassword,
      });
      if (verifyError) {
        setError('كلمة السر الحالية غير صحيحة');
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateError) {
        setError('تعذر تحديث كلمة السر حالياً. يرجى المحاولة مرة أخرى.');
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess('تم تغيير كلمة السر بنجاح.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[70] bg-[#081536]/65 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={resetAndClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-[#FCF8F0] dark:bg-[#0F2354] shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#DDD0B8] dark:border-[#254185] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0F2354] dark:bg-[#F97316] text-[#FDBA74] dark:text-[#081536] flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#0B1E4B] dark:text-[#F5EDE0]">
                تغيير كلمة السر
              </h2>
              <p className="text-[11px] font-mono text-slate-500 dark:text-[#FDBA74]" dir="ltr">
                {activeStaffUser ? `@${activeStaffUser.username}` : authEmail}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-[#F5EEE1] dark:hover:bg-[#1A377C]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-3.5">
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-[#0B1E4B] dark:text-[#EDE3D2]">
              كلمة السر الحالية
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute top-3 start-3" />
              <input
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="أدخل كلمة السر الحالية"
                dir="ltr"
                required
                className="w-full ps-9 pe-10 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-[#2B4A96] bg-white dark:bg-[#081536] text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                aria-label={showCurrent ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
                className="absolute top-2.5 end-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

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

          {success && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#0F2354] dark:bg-[#F97316] text-[#F5EDE0] dark:text-[#081536] text-xs font-extrabold hover:opacity-90 disabled:opacity-50"
            >
              {loading ? 'جاري التحديث...' : 'حفظ كلمة السر الجديدة'}
            </button>
            <button
              type="button"
              onClick={resetAndClose}
              className="py-2.5 px-4 rounded-xl border border-[#DDD0B8] dark:border-[#2B4A96] bg-white dark:bg-[#152E6B] text-xs font-bold text-[#0B1E4B] dark:text-[#EDE3D2]"
            >
              إغلاق
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
