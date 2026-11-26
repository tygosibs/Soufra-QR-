import { useMemo, useState } from 'react';
import { MessageSquare, Send, RefreshCw, Search, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { WhatsAppMessageStatus, WhatsAppProvider } from '../../types/soufra';

export function WhatsAppHubTab() {
  const {
    lang,
    activeRestaurant,
    whatsappMessages,
    orders,
    updateWhatsappConfig,
    sendWhatsAppMessage,
  } = useApp();
  const isEn = lang === 'en';

  const [filterStatus, setFilterStatus] = useState<'all' | WhatsAppMessageStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [phoneInput, setPhoneInput] = useState('201012345678');
  const [recipientName, setRecipientName] = useState(isEn ? 'Guest' : 'عميل');
  const [messageText, setMessageText] = useState(
    isEn
      ? 'Thank you for dining with us! Your receipt is attached.'
      : 'شكراً لزيارتكم! تم إصدار فاتورتكم الإلكترونية بنجاح.',
  );
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState('');

  const filteredMessages = useMemo(() => {
    return whatsappMessages.filter((m) => {
      if (filterStatus !== 'all' && m.status !== filterStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          m.recipientPhone.includes(q) ||
          m.recipientName.toLowerCase().includes(q) ||
          m.body.toLowerCase().includes(q) ||
          (m.orderNumber || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [filterStatus, searchQuery, whatsappMessages]);

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneInput.trim() || !messageText.trim()) return;
    setSending(true);
    setFeedback('');
    try {
      const msg = await sendWhatsAppMessage({
        phone: phoneInput,
        recipientName,
        messageType: 'receipt',
        body: messageText,
      });
      setFeedback(
        isEn
          ? `Dispatched via ${msg.provider.toUpperCase()} (${msg.latencyMs}ms)`
          : `تم الإرسال عبر ${msg.provider.toUpperCase()} خلال ${msg.latencyMs}ms`,
      );
    } finally {
      setSending(false);
    }
  };

  const handleResendOrderReceipt = async (orderId: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    await sendWhatsAppMessage({
      order,
      phone: order.customerPhone || activeRestaurant.whatsappNumber,
      recipientName: order.customerName,
      messageType: 'receipt',
      body: isEn
        ? `Receipt #${order.orderNumber} from ${activeRestaurant.nameEn}: Total ${order.total.toFixed(2)} ${activeRestaurant.currency}`
        : `فاتورة #${order.orderNumber} من ${activeRestaurant.nameAr}: الإجمالي ${order.total.toFixed(2)} ${activeRestaurant.currency}`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEn
              ? 'WhatsApp Communications & Digital Receipts'
              : 'مركز اتصالات وإيصالات واتساب'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Manage Evolution API & WAHA sessions, automated order receipts, and customer replies.'
              : 'إدارة ربط Evolution API و WAHA وإرسال الفواتير التلقائية ومتابعة ردود العملاء.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(['evolution', 'waha'] as WhatsAppProvider[]).map((prov) => (
            <button
              key={prov}
              type="button"
              onClick={() => updateWhatsappConfig({ provider: prov })}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                activeRestaurant.whatsappConfig.provider === prov
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {prov === 'evolution' ? 'Evolution API' : 'WAHA HTTP API'}
            </button>
          ))}
        </div>
      </div>

      {/* Gateway Settings & Quick Receipt Composer */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {isEn ? 'Gateway Session & Automation' : 'إعدادات الجلسة والأتمتة'}
          </h3>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">
                {isEn ? 'Instance / Session Name' : 'اسم الجلسة (Instance)'}
              </label>
              <input
                type="text"
                value={activeRestaurant.whatsappConfig.instanceName}
                onChange={(e) => updateWhatsappConfig({ instanceName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
              />
            </div>

            <div className="flex items-center justify-between py-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-slate-700 dark:text-slate-300">
                {isEn ? 'Auto-send receipt on checkout' : 'إرسال الفاتورة تلقائياً عند الطلب'}
              </span>
              <input
                type="checkbox"
                checked={activeRestaurant.whatsappConfig.autoSendReceipt}
                onChange={(e) => updateWhatsappConfig({ autoSendReceipt: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
            </div>

            <div className="flex items-center justify-between py-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-slate-700 dark:text-slate-300">
                {isEn ? 'Send KDS "Order Ready" alert' : 'تنبيه جاهزية الطلب من المطبخ'}
              </span>
              <input
                type="checkbox"
                checked={activeRestaurant.whatsappConfig.autoSendReadyAlert}
                onChange={(e) => updateWhatsappConfig({ autoSendReadyAlert: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
            </div>

            <div className="pt-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono break-all">
              Webhook: {activeRestaurant.whatsappConfig.webhookUrl}
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSendTest}
          className="lg:col-span-2 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {isEn ? 'Dispatch WhatsApp Receipt / Message' : 'إرسال إيصال أو رسالة واتساب فورية'}
            </h3>
            {feedback && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {feedback}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                {isEn ? 'Customer WhatsApp (with country code)' : 'رقم واتساب العميل (بكود الدولة)'}
              </label>
              <input
                type="text"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                dir="ltr"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                {isEn ? 'Guest Name' : 'اسم العميل'}
              </label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              {isEn ? 'Message / Receipt Body' : 'نص الرسالة أو الفاتورة'}
            </label>
            <textarea
              rows={3}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {orders.slice(0, 2).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => handleResendOrderReceipt(o.id)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>
                    {isEn ? `Send #${o.orderNumber}` : `إرسال فاتورة #${o.orderNumber}`}
                  </span>
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={sending}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sending ? (isEn ? 'Sending...' : 'جارٍ الإرسال...') : isEn ? 'Send via Gateway' : 'إرسال عبر واتساب'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Message Log Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <MessageSquare className="w-4 h-4 text-emerald-500" />
            <span>{isEn ? 'Communications Audit Log' : 'سجل الرسائل والإيصالات المباشر'}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-2.5 start-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isEn ? 'Search phone or order...' : 'بحث بالرقم أو الطلب...'}
                className="ps-8 pe-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg">
              {(['all', 'read', 'delivered', 'failed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                    filterStatus === st
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Guest' : 'العميل'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Type / Gateway' : 'النوع / البوابة'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Content' : 'المحتوى'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Status' : 'الحالة'}</th>
                <th className="px-4 py-3 text-end font-medium">{isEn ? 'Latency' : 'الاستجابة'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredMessages.map((msg) => (
                <tr key={msg.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900 dark:text-white">{msg.recipientName}</div>
                    <div className="text-slate-500 font-mono">{msg.recipientPhone}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {msg.direction} · {msg.messageType} · {msg.provider.toUpperCase()}
                  </td>
                  <td className="px-4 py-3 max-w-md text-slate-700 dark:text-slate-300">
                    <p className="line-clamp-2">{msg.body}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`font-semibold ${
                        msg.status === 'read'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : msg.status === 'delivered'
                            ? 'text-blue-600 dark:text-blue-400'
                            : msg.status === 'failed'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600'
                      }`}
                    >
                      {msg.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-end font-mono tabular-nums text-slate-500">
                    {msg.latencyMs} ms
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
