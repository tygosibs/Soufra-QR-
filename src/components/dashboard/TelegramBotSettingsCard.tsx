import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Link2,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  checkTelegramWorkerHealth,
  createTelegramPairingCode,
  dispatchTelegramEvent,
  fetchTelegramBotStatus,
  revokeTelegramBinding,
  saveTelegramBotConfig,
} from '../../lib/telegramClient';
import { TelegramBotStatusView, TelegramOwnerAlertPrefs } from '../../types/soufra';

const DEFAULT_PREFS: TelegramOwnerAlertPrefs = {
  shiftCloseVariance: true,
  cancellationsEdits: true,
  lowStock: true,
  overdueBills: true,
  newOrders: false,
};

export function TelegramBotSettingsCard() {
  const { lang, activeRestaurant, staff } = useApp();
  const isEn = lang === 'en';

  const [status, setStatus] = useState<TelegramBotStatusView | null>(null);
  const [workerReady, setWorkerReady] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);

  const [botTokenInput, setBotTokenInput] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);
  const [prefs, setPrefs] = useState<TelegramOwnerAlertPrefs>(DEFAULT_PREFS);
  const [cashierAlerts, setCashierAlerts] = useState(true);
  const [captainAlerts, setCaptainAlerts] = useState(true);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // One-time pairing link generator
  const [selectedActorKey, setSelectedActorKey] = useState<string>('owner');
  const [pairingBusy, setPairingBusy] = useState(false);
  const [generatedLink, setGeneratedLink] = useState<{
    actorName: string;
    pairingCode: string;
    deepLink: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string>('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [health, st] = await Promise.all([
        checkTelegramWorkerHealth(),
        fetchTelegramBotStatus(activeRestaurant.id),
      ]);
      setWorkerReady(health.telegramReady);
      if (st) {
        setStatus(st);
        setIsEnabled(st.isEnabled);
        setPrefs({ ...DEFAULT_PREFS, ...(st.ownerAlertPrefs || {}) });
        setCashierAlerts(st.activeCashierAlerts !== false);
        setCaptainAlerts(st.captainShiftAlerts !== false);
      }
    } finally {
      setLoading(false);
    }
  }, [activeRestaurant.id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const tokenToSend = botTokenInput.trim() || (status?.isConfigured ? '__KEEP__' : '');
      if (!tokenToSend) {
        setFeedback({
          ok: false,
          text: isEn
            ? 'Please enter the Bot Token from @BotFather first.'
            : 'أدخل Bot Token الذي حصلت عليه من @BotFather أولاً.',
        });
        return;
      }
      const res = await saveTelegramBotConfig({
        restaurantId: activeRestaurant.id,
        botToken: tokenToSend,
        botUsername: status?.botUsername,
        isEnabled,
        ownerAlertPrefs: prefs,
        activeCashierAlerts: cashierAlerts,
        captainShiftAlerts: captainAlerts,
      });

      if (res.ok) {
        setBotTokenInput('');
        if (res.serviceRoleReady !== undefined) setWorkerReady(res.serviceRoleReady);
        setFeedback({
          ok: true,
          text: isEn
            ? `Saved & connected @${res.botUsername || status?.botUsername || 'bot'} webhook cleanly.`
            : `تم حفظ إعدادات البوت وربط الـ Webhook تلقائياً (@${res.botUsername || status?.botUsername || 'bot'}) ✓`,
        });
        await loadData();
      } else {
        setFeedback({
          ok: false,
          text:
            res.error === 'telegram_getme_rejected' || res.error === 'invalid_bot_token_format'
              ? isEn
                ? 'Telegram rejected this Bot Token. Double-check the token copied from @BotFather.'
                : 'رفض تليجرام هذا التوكن — تأكد من نسخه كاملاً بشكل صحيح من @BotFather.'
              : isEn
                ? `Could not save config (${res.error || 'error'}). Make sure Batch 14 SQL is installed.`
                : `تعذر الحفظ (${res.error || 'خطأ'}) — تأكد من تنفيذ الدفعة ١٤ في Supabase.`,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleGeneratePairing = async () => {
    setPairingBusy(true);
    setFeedback(null);
    try {
      const targetStaff =
        selectedActorKey === 'owner'
          ? null
          : staff.find((s) => s.id === selectedActorKey);
      const targetName = targetStaff
        ? targetStaff.name
        : activeRestaurant.ownerName || (isEn ? 'Owner' : 'المالك');
      const targetRole = targetStaff ? targetStaff.role : 'owner';
      const branchId = targetStaff?.branchId || activeRestaurant.activeBranchId || 'main';

      const res = await createTelegramPairingCode({
        restaurantId: activeRestaurant.id,
        branchId,
        targetActorKey: selectedActorKey,
        targetRole,
        targetName,
      });
      if (res) {
        setGeneratedLink({
          actorName: targetName,
          pairingCode: res.pairingCode,
          deepLink: res.deepLink,
        });
        await loadData();
      } else {
        setFeedback({
          ok: false,
          text: isEn
            ? 'Save your restaurant Bot Token above first, then generate pairing links.'
            : 'احفظ توكن البوت الخاص بالمطعم أعلاه أولاً ثم ولّد رابط الربط.',
        });
      }
    } finally {
      setPairingBusy(false);
    }
  };

  const handleSendTest = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await dispatchTelegramEvent({
        restaurantId: activeRestaurant.id,
        eventType: 'test',
        branchId: activeRestaurant.activeBranchId || 'main',
        titleAr: 'اختبار ربط بوت تايجوس بنجاح ✅',
        bodyAr: `البوت متصل ومستعد لإرسال تنبيهات الورديات والإدارة لمنشأة ${activeRestaurant.nameAr}.`,
        extraLines: ['توجيه ذكي حسب الوردية المفتوحة فعلياً', 'عزل تام لكل مطعم'],
      });
      if (res.ok && (res.sentCount || 0) > 0) {
        setFeedback({
          ok: true,
          text: isEn
            ? `Test alert sent to ${res.sentCount} owner chat(s).`
            : `تم إرسال رسالة الاختبار إلى ${res.sentCount} حساب إدارة على تليجرام بنجاح ✓`,
        });
      } else {
        setFeedback({
          ok: false,
          text: !workerReady
            ? isEn
              ? 'Worker missing SUPABASE_SERVICE_ROLE_KEY secret.'
              : 'مطلوب إضافة متغير SUPABASE_SERVICE_ROLE_KEY في Cloudflare Worker لتفعيل الإرسال.'
            : isEn
              ? 'No verified Owner Telegram chat linked yet. Generate & click the Owner link below first.'
              : 'لم يتم ربط حساب تليجرام للمالك بعد — ولّد رابط المالك بالأسفل واضغط Start في تليجرام أولاً.',
        });
      }
    } finally {
      setTesting(false);
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 2000);
  };

  const handleRevoke = async (bindingId: string) => {
    await revokeTelegramBinding(activeRestaurant.id, null, bindingId);
    await loadData();
  };

  const prefItems: Array<{
    key: keyof TelegramOwnerAlertPrefs;
    labelAr: string;
    labelEn: string;
    hintAr: string;
    hintEn: string;
  }> = [
    {
      key: 'shiftCloseVariance',
      labelAr: 'إغلاق الوردية وعجز/زيادة الدرج',
      labelEn: 'Shift Closing & Cash Variance',
      hintAr: 'ملخص الكاش والفيزا والفارق المالي عند تقفيل كل وردية',
      hintEn: 'Cash, card totals & drawer variance on shift close',
    },
    {
      key: 'cancellationsEdits',
      labelAr: 'إلغاء وتعديل وإعادة فتح الشيكات',
      labelEn: 'Check Voids, Edits & Reopens',
      hintAr: 'تنبيه رقابي فوري بالسبب واسم الموظف',
      hintEn: 'Immediate audit alert with reason and staff name',
    },
    {
      key: 'lowStock',
      labelAr: 'نواقص المخزون والخامات (تكاليفي)',
      labelEn: 'Low Stock Inventory Alerts',
      hintAr: 'عند وصول أي خامة إلى حد الطلب الأدنى بعد السحب',
      hintEn: 'Triggered when an ingredient drops below minimum stock',
    },
    {
      key: 'overdueBills',
      labelAr: 'طلبات الشيك والطاولات المتأخرة',
      labelEn: 'Check Requests & Overdue Tables',
      hintAr: 'تنبيه فوري لضمان سرعة التحصيل وخدمة الضيف',
      hintEn: 'Faster table turnover and check settlement',
    },
    {
      key: 'newOrders',
      labelAr: 'كل طلب جديد يدخل للمطبخ (قد يسبب ضغط تنبيهات)',
      labelEn: 'Every New Order (High Volume)',
      hintAr: 'يُنصح بتركه مغلقاً للمالك والاكتفاء بالكاشير المناوب فقط',
      hintEn: 'Recommended OFF for owners (routed to active-shift cashier instead)',
    },
  ];

  return (
    <div className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
              <span>{isEn ? 'Private Restaurant Telegram Bot' : 'بوت تليجرام المستقل لهذه المنشأة'}</span>
              {status?.isConfigured && (
                <span className="text-xs font-mono font-bold text-sky-600 dark:text-sky-400" dir="ltr">
                  @{status.botUsername}
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isEn
                ? 'Connect your own @BotFather bot. Alerts automatically route ONLY to the currently open shift Cashier & Hall Captains (zero off-shift spam).'
                : 'اربط بوت @BotFather الخاص بمطعمك فقط — الإشعارات تذهب آلياً للكاشير والكابتن أصحاب الوردية المفتوحة حالياً فقط دون إزعاج خارج أوقات العمل.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSendTest}
          disabled={testing || !status?.isConfigured}
          className="px-3.5 py-2 rounded-xl border border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 text-xs font-bold hover:bg-sky-500/20 disabled:opacity-45 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{testing ? (isEn ? 'Sending...' : 'جاري الإرسال...') : isEn ? 'Send Test Alert' : 'إرسال رسالة تجريبية'}</span>
        </button>
      </div>

      {!workerReady && (
        <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">
              {isEn
                ? 'Worker Server Secret Needed: '
                : 'إجراء مطلوب في Cloudflare Worker لإرسال الرسائل: '}
            </span>
            <span>
              {isEn
                ? 'Add SUPABASE_SERVICE_ROLE_KEY in your Cloudflare Worker Variables & Secrets so the server can send Telegram alerts without exposing your Bot Token to browsers.'
                : 'أضف متغير SUPABASE_SERVICE_ROLE_KEY في إعدادات Cloudflare Worker (Variables & Secrets) ليعمل البوت بأمان تام دون كشف توكن تليجرام للمتصفح.'}
            </span>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            feedback.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Bot Token & Alert Preferences Form */}
      <form onSubmit={handleSaveConfig} className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-sky-500" />
                <span>{isEn ? 'Telegram Bot Token (@BotFather)' : 'توكن البوت من @BotFather'}</span>
              </span>
              {status?.maskedToken && (
                <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400" dir="ltr">
                  {status.maskedToken}
                </span>
              )}
            </label>
            <input
              type="password"
              value={botTokenInput}
              onChange={(e) => setBotTokenInput(e.target.value)}
              dir="ltr"
              placeholder={
                status?.isConfigured
                  ? isEn
                    ? 'Leave blank to keep existing token, or paste new token...'
                    : 'اتركه فارغاً للإبقاء على التوكن المحفوظ أو الصق توكن جديداً...'
                  : '1234567890:AAHxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white"
            />
            <p className="text-[11px] text-slate-500">
              {isEn
                ? 'Stored encrypted server-side only; never sent back to client browsers.'
                : 'يُحفظ التوكن في السيرفر فقط ولا يظهر أو يُقرأ من المتصفح نهائياً.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 space-y-2.5 text-xs">
            <label className="flex items-center justify-between gap-3 cursor-pointer font-bold text-slate-800 dark:text-slate-100">
              <span>{isEn ? 'Enable Restaurant Telegram Bot' : 'تفعيل إرسال تنبيهات تليجرام لهذا المطعم'}</span>
              <input
                type="checkbox"
                checked={isEnabled}
                onChange={(e) => setIsEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#E8833A]"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer text-slate-700 dark:text-slate-300">
              <span>{isEn ? 'Route orders & checks ONLY to Active-Shift Cashier' : 'توجيه الطلبات وطلبات الشيك لكاشير الوردية المفتوحة فقط'}</span>
              <input
                type="checkbox"
                checked={cashierAlerts}
                onChange={(e) => setCashierAlerts(e.target.checked)}
                className="w-4 h-4 accent-[#E8833A]"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer text-slate-700 dark:text-slate-300">
              <span>{isEn ? 'Route service calls & ready dishes to Shift Captains' : 'توجيه نداءات الطاولة والأطباق الجاهزة لكابتن الوردية'}</span>
              <input
                type="checkbox"
                checked={captainAlerts}
                onChange={(e) => setCaptainAlerts(e.target.checked)}
                className="w-4 h-4 accent-[#E8833A]"
              />
            </label>
          </div>
        </div>

        {/* Owner Anti-Noise Alert Filter Checkboxes */}
        <div className="space-y-2">
          <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#E8833A]" />
            <span>{isEn ? 'Owner & GM Telegram Alerts (Prevent Noise)' : 'اختيار تنبيهات المالك والمدير العام (لمنع الإزعاج)'}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {prefItems.map((item) => (
              <label
                key={item.key}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-start justify-between gap-2.5 cursor-pointer text-xs hover:border-[#E8833A]/50"
              >
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-800 dark:text-slate-100">
                    {isEn ? item.labelEn : item.labelAr}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {isEn ? item.hintEn : item.hintAr}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(prefs[item.key])}
                  onChange={(e) =>
                    setPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                  }
                  className="w-4 h-4 mt-0.5 accent-[#E8833A] shrink-0"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-[11px] font-mono text-slate-500 truncate max-w-md" dir="ltr">
            Webhook: https://saas.tygos.workers.dev/api/telegram/webhook/{activeRestaurant.id}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-[#0E2356] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-extrabold hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-2 whitespace-nowrap"
          >
            {saving && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
            <span>{isEn ? 'Save & Register Bot Webhook' : 'حفظ وتفعيل البوت وربط الويب هوك'}</span>
          </button>
        </div>
      </form>

      {/* One-Time Staff / Owner Pairing Generator + Linked Accounts Table */}
      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1 flex-1">
            <label className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-sky-500" />
              <span>{isEn ? 'Generate One-Time Pairing Link for Owner or Staff' : 'توليد رابط ربط مؤقت للمالك أو لموظف في الفريق'}</span>
            </label>
            <select
              value={selectedActorKey}
              onChange={(e) => setSelectedActorKey(e.target.value)}
              className="w-full sm:max-w-sm px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
            >
              <option value="owner">
                {activeRestaurant.ownerName || (isEn ? 'Establishment Owner' : 'مالك المنشأة')} · (owner)
              </option>
              {staff
                .filter((s) => s.isActive)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · ({s.jobTitleAr || s.role})
                  </option>
                ))}
            </select>
          </div>

          <button
            type="button"
            disabled={pairingBusy || loading || !status?.isConfigured}
            onClick={handleGeneratePairing}
            className="px-4 py-2 rounded-xl border border-[#0E2356] dark:border-[#E8833A] text-[#0E2356] dark:text-[#FDBA74] text-xs font-bold hover:bg-[#0E2356]/5 disabled:opacity-45 whitespace-nowrap"
          >
            {pairingBusy
              ? isEn ? 'Generating...' : 'جاري التوليد...'
              : isEn ? '+ Generate 15-Min Telegram Link' : '+ توليد رابط الربط (١٥ دقيقة)'}
          </button>
        </div>

        {generatedLink && (
          <div className="p-3.5 rounded-xl border border-sky-500/40 bg-sky-500/10 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5">
              <div className="font-bold text-sky-900 dark:text-sky-200">
                {isEn
                  ? `Pairing ready for ${generatedLink.actorName}:`
                  : `رابط الربط الجاهز لحساب "${generatedLink.actorName}":`}
              </div>
              <div className="text-[11px] font-mono text-sky-700 dark:text-sky-300" dir="ltr">
                /start {generatedLink.pairingCode}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {generatedLink.deepLink && (
                <a
                  href={generatedLink.deepLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-sky-600 text-white font-bold hover:bg-sky-700 inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Open in Telegram' : 'فتح في تليجرام'}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    generatedLink.deepLink || `/start ${generatedLink.pairingCode}`,
                    'gen_link',
                  )
                }
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold inline-flex items-center gap-1"
              >
                {copiedKey === 'gen_link' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{isEn ? 'Copy Link' : 'نسخ الرابط'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Linked Accounts List */}
        {status && status.bindings && status.bindings.length > 0 && (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden text-xs">
            {status.bindings.map((b) => (
              <div
                key={b.id}
                className="px-3.5 py-2.5 bg-slate-50/50 dark:bg-slate-950/30 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-bold text-slate-900 dark:text-white truncate">
                    {b.actorName}
                  </span>
                  <span className="text-slate-500">· {b.actorRole}</span>
                  {b.telegramUsername && (
                    <span className="font-mono text-sky-600 dark:text-sky-400" dir="ltr">
                      @{b.telegramUsername}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <span
                    className={`font-bold ${
                      b.isVerified
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {b.isVerified
                      ? isEn ? 'Verified ✓' : 'مفعّل ✓'
                      : isEn ? 'Waiting /start' : 'بانتظار الضغط على Start'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRevoke(b.id)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
                    title={isEn ? 'Unlink' : 'إلغاء الربط'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
