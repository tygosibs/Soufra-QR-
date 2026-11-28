import { useMemo, useState } from 'react';
import { MessageSquare, ExternalLink, Search, Copy, Check, Phone, Share2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  buildMenuWhatsAppShareText,
  buildWhatsAppReceiptText,
  buildWhatsAppShareUrl,
} from '../../lib/thermalPrinter';
import { WhatsAppMessageStatus } from '../../types/soufra';

export function WhatsAppHubTab() {
  const {
    lang,
    activeRestaurant,
    whatsappMessages,
    orders,
    updateRestaurant,
    updateWhatsappConfig,
    sendWhatsAppMessage,
  } = useApp();
  const isEn = lang === 'en';

  const [filterStatus, setFilterStatus] = useState<'all' | WhatsAppMessageStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [phoneInput, setPhoneInput] = useState(
    activeRestaurant.whatsappConfig.sharePhone || activeRestaurant.whatsappNumber || '201012345678',
  );
  const [recipientName, setRecipientName] = useState(isEn ? 'Guest' : 'عميل');
  const [messageText, setMessageText] = useState(
    isEn
      ? `Thank you for ordering from ${activeRestaurant.nameEn}!`
      : `شكراً لطلبكم من ${activeRestaurant.nameAr}!`,
  );
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(
    () => buildWhatsAppShareUrl(phoneInput, messageText),
    [phoneInput, messageText],
  );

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

  const handleLogWhatsAppOpen = async () => {
    if (!messageText.trim()) return;
    await sendWhatsAppMessage({
      phone: phoneInput,
      recipientName,
      messageType: 'receipt',
      body: messageText,
      status: 'opened',
    });
  };

  const handleCopyText = async () => {
    if (!messageText.trim()) return;
    await navigator.clipboard.writeText(messageText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    await sendWhatsAppMessage({
      phone: phoneInput,
      recipientName,
      messageType: 'receipt',
      body: messageText,
      status: 'copied',
    });
  };

  const loadOrderIntoComposer = (orderId: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    setPhoneInput(order.customerPhone || activeRestaurant.whatsappNumber);
    setRecipientName(order.customerName);
    setMessageText(buildWhatsAppReceiptText(activeRestaurant, order, lang));
  };

  const loadMenuLinkIntoComposer = () => {
    const activeBr = activeRestaurant.branches?.find((b) => b.id === activeRestaurant.activeBranchId);
    const targetSlug = activeBr?.menuSlug || activeRestaurant.slug;
    const menuUrl = `${window.location.origin}/m/${encodeURIComponent(targetSlug)}`;
    setMessageText(buildMenuWhatsAppShareText(activeRestaurant, menuUrl, lang));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEn
              ? 'Free WhatsApp Phone Sharing (wa.me)'
              : 'المشاركة المباشرة عبر واتساب برقم التليفون (مجاناً)'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Share orders, digital receipts, and your QR menu link directly via phone numbers with zero paid bots or external subscriptions.'
              : 'مشاركة الطلبات والفواتير ورابط المنيو مباشرة عبر أرقام التليفونات (wa.me) مجاناً بدون أي اشتراكات أو بوابات مدفوعة.'}
          </p>
        </div>

        <button
          type="button"
          onClick={loadMenuLinkIntoComposer}
          className="px-4 py-2 text-xs font-semibold rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 flex items-center gap-2 whitespace-nowrap"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{isEn ? 'Load QR Menu Share Link' : 'تجهيز رابط مشاركة المنيو'}</span>
        </button>
      </div>

      {/* Restaurant WhatsApp Phone Config & Direct Share Composer */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Phone className="w-4 h-4 text-emerald-500" />
            <span>{isEn ? 'Restaurant WhatsApp Number' : 'رقم واتساب المطعم للاستلام'}</span>
          </h3>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">
                {isEn ? 'Receiving Phone (with country code)' : 'رقم استقبال الطلبات (بكود الدولة)'}
              </label>
              <input
                type="text"
                value={activeRestaurant.whatsappNumber}
                onChange={(e) => {
                  updateRestaurant(activeRestaurant.id, { whatsappNumber: e.target.value });
                  updateWhatsappConfig({ sharePhone: e.target.value });
                }}
                dir="ltr"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-mono"
              />
            </div>

            <div className="flex items-center justify-between py-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-slate-700 dark:text-slate-300">
                {isEn ? 'Include order & menu link' : 'إرفاق رابط الطلب والمنيو'}
              </span>
              <input
                type="checkbox"
                checked={activeRestaurant.whatsappConfig.includeOrderLink}
                onChange={(e) => updateWhatsappConfig({ includeOrderLink: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
            </div>

            <div className="flex items-center justify-between py-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-slate-700 dark:text-slate-300">
                {isEn ? 'Include full item breakdown' : 'تضمين تفاصيل الأصناف والأسعار'}
              </span>
              <input
                type="checkbox"
                checked={activeRestaurant.whatsappConfig.includeItemDetails}
                onChange={(e) => updateWhatsappConfig({ includeItemDetails: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {isEn ? 'Compose & Share via Phone Number' : 'تجهيز ومشاركة فاتورة أو منيو عبر واتساب'}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                {isEn ? 'Target Phone (with country code)' : 'رقم الهاتف المستهدف (بكود الدولة)'}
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
                {isEn ? 'Recipient Name' : 'اسم المستلم'}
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
              {isEn ? 'Message / Receipt Content' : 'نص الرسالة أو الفاتورة'}
            </label>
            <textarea
              rows={4}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {orders.slice(0, 3).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => loadOrderIntoComposer(o.id)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {isEn ? `Load #${o.orderNumber}` : `تجهيز فاتورة #${o.orderNumber}`}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyText}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? (isEn ? 'Copied' : 'تم النسخ') : isEn ? 'Copy Text' : 'نسخ النص'}</span>
              </button>

              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleLogWhatsAppOpen}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isEn ? 'Open & Share on WhatsApp' : 'فتح ومشاركة عبر واتساب'}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Direct Share History Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <MessageSquare className="w-4 h-4 text-emerald-500" />
            <span>{isEn ? 'Prepared & Shared Receipts Log' : 'سجل مشاركات الفواتير والمنيو'}</span>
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
              {(['all', 'opened', 'prepared', 'copied'] as const).map((st) => (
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
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Phone / Guest' : 'الرقم / المستلم'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Share Type' : 'نوع المشاركة'}</th>
                <th className="px-4 py-3 text-start font-medium">{isEn ? 'Content' : 'المحتوى'}</th>
                <th className="px-4 py-3 text-end font-medium">{isEn ? 'Open Link' : 'فتح واتساب'}</th>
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
                    {msg.messageType} · {msg.status}
                  </td>
                  <td className="px-4 py-3 max-w-md text-slate-700 dark:text-slate-300">
                    <p className="line-clamp-2">{msg.body}</p>
                  </td>
                  <td className="px-4 py-3 text-end">
                    <a
                      href={msg.shareUrl || buildWhatsAppShareUrl(msg.recipientPhone, msg.body)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1 rounded-lg border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 inline-flex items-center gap-1 font-semibold"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>{isEn ? 'Share' : 'مشاركة'}</span>
                    </a>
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
