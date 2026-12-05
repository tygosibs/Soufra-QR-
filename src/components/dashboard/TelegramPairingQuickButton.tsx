import { useState } from 'react';
import { Check, CheckCircle2, Copy, ExternalLink, RefreshCw, Send, Unlink, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  createTelegramPairingCode,
  fetchTelegramBotStatus,
  revokeTelegramBinding,
} from '../../lib/telegramClient';
import { TelegramBotStatusView } from '../../types/soufra';

export function TelegramPairingQuickButton() {
  const { lang, activeRestaurant, activeStaffUser } = useApp();
  const isEn = lang === 'en';

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<TelegramBotStatusView | null>(null);
  const [pairingInfo, setPairingInfo] = useState<{
    pairingCode: string;
    botUsername: string;
    deepLink: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const actorKey = activeStaffUser?.id || 'owner';
  const actorRole = activeStaffUser?.role || 'owner';
  const actorName = activeStaffUser?.name || activeRestaurant.ownerName || 'المالك';
  const branchId = activeStaffUser?.branchId || activeRestaurant.activeBranchId || 'main';

  const loadStatus = async () => {
    setLoading(true);
    try {
      const res = await fetchTelegramBotStatus(activeRestaurant.id, activeStaffUser?.id);
      setStatus(res);
    } finally {
      setLoading(false);
    }
  };

  const handleOpen = () => {
    setOpen(true);
    void loadStatus();
  };

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const res = await createTelegramPairingCode({
        restaurantId: activeRestaurant.id,
        staffId: activeStaffUser?.id,
        branchId,
        targetActorKey: actorKey,
        targetRole: actorRole,
        targetName: actorName,
      });
      if (res) {
        setPairingInfo(res);
        await loadStatus();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUnlink = async () => {
    setLoading(true);
    try {
      await revokeTelegramBinding(activeRestaurant.id, activeStaffUser?.id);
      setPairingInfo(null);
      await loadStatus();
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCommand = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
    } catch {
      // ignore
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="px-2.5 py-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 font-bold hover:bg-sky-500/20 inline-flex items-center gap-1.5 whitespace-nowrap"
      >
        <Send className="w-3.5 h-3.5" />
        <span>{isEn ? 'Shift Telegram' : 'ربط تليجرام للوردية'}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Send className="w-4 h-4 text-sky-500" />
                  <span>{isEn ? 'Active-Shift Telegram Alerts' : 'ربط تنبيهات تليجرام للوردية'}</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {isEn
                    ? 'You will receive Telegram alerts only while your shift is open.'
                    : 'ستصلك إشعارات الطلبات والشيكات على تليجرام فقط أثناء فتح ورديتك دون أي إزعاج خارج وقت العمل.'}
                </p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            {loading && !status ? (
              <div className="py-6 text-center text-xs text-slate-500">
                {isEn ? 'Checking bot status...' : 'جاري التحقق من حالة بوت المطعم...'}
              </div>
            ) : !status?.isConfigured ? (
              <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                <div className="font-bold">
                  {isEn ? 'Restaurant bot not configured yet' : 'لم يتم ربط بوت تليجرام لهذا المطعم بعد'}
                </div>
                <p className="text-[11px] opacity-90">
                  {isEn
                    ? 'Ask the establishment owner to add their @BotFather token in Establishment Settings.'
                    : 'اطلب من مالك المنشأة إضافة توكن بوت المطعم من صفحة إعدادات المنشأة ليتم تفعيل الربط فوراً.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">{isEn ? 'Restaurant Bot' : 'بوت المنشأة'}</span>
                    <span className="font-mono font-bold text-sky-600 dark:text-sky-400" dir="ltr">
                      @{status.botUsername}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">{isEn ? 'Your Status' : 'حالة ربطك'}</span>
                    {status.myBinding?.isVerified ? (
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {isEn ? 'Linked' : 'مربوط'} {status.myBinding.telegramUsername ? `(@${status.myBinding.telegramUsername})` : ''}
                        </span>
                      </span>
                    ) : (
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        {isEn ? 'Not Linked Yet' : 'غير مربوط بعد'}
                      </span>
                    )}
                  </div>
                </div>

                {(pairingInfo || status.myBinding?.pairingCode) && (
                  <div className="p-3.5 rounded-xl border border-sky-500/40 bg-sky-500/10 space-y-2.5 text-xs">
                    <div className="font-bold text-sky-900 dark:text-sky-200">
                      {isEn ? '15-Minute Pairing Link Ready' : 'كود الربط جاهز (صالح لمدة ١٥ دقيقة):'}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(pairingInfo?.deepLink || (status.botUsername && status.myBinding?.pairingCode)) && (
                        <a
                          href={
                            pairingInfo?.deepLink ||
                            `https://t.me/${status.botUsername}?start=${status.myBinding?.pairingCode}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-2 rounded-xl bg-sky-600 text-white font-bold hover:bg-sky-700 inline-flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Open Telegram & Tap Start' : 'افتح تليجرام واضغط Start'}</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyCommand(
                            `/start ${pairingInfo?.pairingCode || status.myBinding?.pairingCode || ''}`,
                          )
                        }
                        className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-[11px] inline-flex items-center gap-1"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>/start {(pairingInfo?.pairingCode || status.myBinding?.pairingCode || '').slice(0, 10)}...</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGenerate}
                    className="px-3.5 py-2 rounded-xl bg-[#0E2356] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>
                      {status.myBinding?.isVerified
                        ? isEn ? 'Relink Telegram' : 'إعادة ربط تليجرام'
                        : isEn ? 'Generate Pairing Link' : 'توليد رابط الربط الفوري'}
                    </span>
                  </button>

                  {status.myBinding?.isVerified && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleUnlink}
                      className="px-3 py-2 rounded-xl border border-rose-500/40 text-rose-600 dark:text-rose-400 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-rose-500/10"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Unlink' : 'إلغاء الربط'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
