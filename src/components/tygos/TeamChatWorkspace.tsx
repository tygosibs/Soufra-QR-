import React, { useMemo, useState } from 'react';
import { Hash, MessageSquare, Send, Users } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

interface ChatChannel {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  unread: number;
}

interface ChatMessage {
  id: string;
  channelId: string;
  senderName: string;
  senderRole: string;
  content: string;
  timestamp: string;
  isCurrentUser?: boolean;
  reactions: Array<{ emoji: string; count: number }>;
}

const CHANNELS: ChatChannel[] = [
  {
    id: 'ch-kitchen',
    nameAr: 'المطبخ والتحضير KDS',
    nameEn: 'Kitchen & Prep KDS',
    descAr: 'نداءات تجهيز الأطباق، نفاد المكونات الفوري، وتنسيق خطوط السخن والجريل',
    descEn: 'Dish prep alerts, 86d stock calls, and hot-line coordination',
    unread: 2,
  },
  {
    id: 'ch-floor',
    nameAr: 'الصالة والكباتن والهوست',
    nameEn: 'Dining Floor & Captains',
    descAr: 'حالة الطاولات، حجوزات VIP، وطلبات الضيوف الخاصة',
    descEn: 'Table turnover, VIP bookings, and guest service handovers',
    unread: 1,
  },
  {
    id: 'ch-cashier',
    nameAr: 'الكاشير وتسليم الورديات',
    nameEn: 'Cashier & Shift Handover',
    descAr: 'مراجعة العهدة النقدية، شيكات الدفع المقسم، وإغلاق الدرج',
    descEn: 'Opening float notes, split-check alerts, and drawer closing',
    unread: 0,
  },
  {
    id: 'ch-management',
    nameAr: 'الإدارة والمخازن والمشتريات',
    nameEn: 'Management & Purchasing',
    descAr: 'استلام الموردين، فوارق الجرد، وتنبيهات تكلفة الوصفات',
    descEn: 'Supplier deliveries, stock variances, and food-cost alerts',
    unread: 1,
  },
];

const SEED_MESSAGES: Record<string, ChatMessage[]> = {
  'ch-kitchen': [
    {
      id: 'm1',
      channelId: 'ch-kitchen',
      senderName: 'شيف عمر محمود',
      senderRole: 'Head Chef',
      content: 'رصيد جبن موتزاريلا بافلو وصل إلى ١١ كجم — يرجى تأكيد استلام طلب الشراء #PO-2026-102 قبل وردية المساء.',
      timestamp: '13:45',
      reactions: [{ emoji: '🔥', count: 2 }, { emoji: '✅', count: 1 }],
    },
    {
      id: 'm2',
      channelId: 'ch-kitchen',
      senderName: 'زياد فؤاد',
      senderRole: 'Barista',
      content: 'شراب الزعفران والماتشا جاهز بالبار — تم تحضير دفعة جديدة تكفي ٦٠ طلب.',
      timestamp: '14:05',
      reactions: [{ emoji: '👍', count: 3 }],
    },
  ],
  'ch-floor': [
    {
      id: 'm3',
      channelId: 'ch-floor',
      senderName: 'كريم طارق',
      senderRole: 'Floor Captain',
      content: 'طاولة T7 (٤ ضيوف VIP) طلبت فصل الشيك على شخصين عبر منيو سفرة QR.',
      timestamp: '14:12',
      reactions: [{ emoji: '✅', count: 2 }],
    },
  ],
  'ch-cashier': [
    {
      id: 'm4',
      channelId: 'ch-cashier',
      senderName: 'ياسمين نبيل',
      senderRole: 'Senior Cashier',
      content: 'تم فتح وردية الصباح بعهدة 1,500 ج.م — درج النقدية متطابق 100%.',
      timestamp: '09:05',
      reactions: [{ emoji: '👍', count: 1 }],
    },
  ],
  'ch-management': [
    {
      id: 'm5',
      channelId: 'ch-management',
      senderName: 'هشام عبد العزيز',
      senderRole: 'Finance Manager',
      content: 'تذكير: يرجى تسجيل أي هالك تحضير يومي داخل وحدة تكاليفي قبل الساعة 11 مساءً لتحديث القيد الآلي.',
      timestamp: '12:30',
      reactions: [{ emoji: '✅', count: 4 }],
    },
  ],
};

export const TeamChatWorkspace: React.FC = () => {
  const { lang, isRtl, activeRestaurant, activeStaffUser } = useApp();
  const isEn = lang === 'en';
  const storageKey = `tygos_team_chat_${activeRestaurant.id || 'default'}`;

  const [selectedChannelId, setSelectedChannelId] = useState<string>('ch-kitchen');
  const [messagesByChannel, setMessagesByChannel] = useState<Record<string, ChatMessage[]>>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) return JSON.parse(saved) as Record<string, ChatMessage[]>;
    } catch {
      // ignore storage errors
    }
    return SEED_MESSAGES;
  });
  const [inputText, setInputText] = useState('');

  const activeChannel = useMemo(
    () => CHANNELS.find((c) => c.id === selectedChannelId) || CHANNELS[0],
    [selectedChannelId],
  );
  const currentMessages = messagesByChannel[selectedChannelId] || [];

  const persistMessages = (next: Record<string, ChatMessage[]>) => {
    setMessagesByChannel(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputText.trim();
    if (!clean) return;
    const msg: ChatMessage = {
      id: `msg_${Date.now()}`,
      channelId: selectedChannelId,
      senderName: activeStaffUser?.name || (isEn ? 'Restaurant Manager' : 'مدير المنشأة'),
      senderRole: activeStaffUser?.jobTitleEn || 'Management',
      content: clean,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isCurrentUser: true,
      reactions: [],
    };
    persistMessages({
      ...messagesByChannel,
      [selectedChannelId]: [...currentMessages, msg],
    });
    setInputText('');
  };

  const handleReaction = (msgId: string, emoji: string) => {
    const updated = currentMessages.map((m) => {
      if (m.id !== msgId) return m;
      const exists = m.reactions.find((r) => r.emoji === emoji);
      const reactions = exists
        ? m.reactions.map((r) => (r.emoji === emoji ? { ...r, count: r.count + 1 } : r))
        : [...m.reactions, { emoji, count: 1 }];
      return { ...m, reactions };
    });
    persistMessages({ ...messagesByChannel, [selectedChannelId]: updated });
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#0E2356] dark:text-white">
            {isEn ? 'Internal Team Communications' : 'قنوات تواصل فريق العمل والورديات'}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            {isEn
              ? 'Instant coordination across Kitchen KDS, Floor Captains, Cashier, and Warehouse Purchasing.'
              : 'تنسيق مباشر بين المطبخ (KDS)، الكباتن بالصالة، الكاشير، وإدارة المخازن والمشتريات.'}
          </p>
        </div>
        <span className="text-xs font-bold text-[#F97316] tabular-nums">
          {CHANNELS.length} {isEn ? 'Department Channels' : 'قنوات أقسام'}
        </span>
      </div>

      <div className="rounded-2xl border border-[#E4D8C5] dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[540px]">
        {/* Channels Sidebar */}
        <aside className="md:col-span-4 border-b md:border-b-0 md:border-e border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-[#0B1120] p-3 flex flex-col justify-between">
          <div className="space-y-1.5">
            <div className="px-2 py-1.5 text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
              {isEn ? 'Channels' : 'قنوات الأقسام'}
            </div>
            {CHANNELS.map((ch) => {
              const selected = ch.id === selectedChannelId;
              const lastMsg = (messagesByChannel[ch.id] || []).slice(-1)[0];
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setSelectedChannelId(ch.id)}
                  className={`w-full text-start p-3 rounded-xl transition-colors ${
                    selected
                      ? 'bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950'
                      : 'hover:bg-white dark:hover:bg-slate-900 text-[#0E2356] dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold truncate">
                      <Hash className={`w-3.5 h-3.5 shrink-0 ${selected ? '' : 'text-[#F97316]'}`} />
                      <span className="truncate">{isEn ? ch.nameEn : ch.nameAr}</span>
                    </span>
                    {ch.unread > 0 && !selected && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#F97316] text-white text-[10px] font-bold tabular-nums">
                        {ch.unread}
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-[11px] mt-1 truncate ${
                      selected ? 'opacity-85' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {lastMsg ? lastMsg.content : isEn ? ch.descEn : ch.descAr}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="pt-3 mt-4 border-t border-[#E4D8C5] dark:border-slate-800 px-2 flex items-center justify-between text-[11px] text-slate-500">
            <span className="truncate font-semibold">
              {activeStaffUser?.name || (isEn ? 'Manager Account' : 'حساب الإدارة')}
            </span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
              {isEn ? 'Connected' : 'متصل'}
            </span>
          </div>
        </aside>

        {/* Active Chat Stream */}
        <div className="md:col-span-8 flex flex-col justify-between bg-white dark:bg-[#0F172A]">
          <div className="px-4 py-3 border-b border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE]/60 dark:bg-[#0B1120]/70 flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-extrabold text-[#0E2356] dark:text-white flex items-center gap-1.5">
                <Hash className="w-4 h-4 text-[#F97316]" />
                <span>{isEn ? activeChannel.nameEn : activeChannel.nameAr}</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isEn ? activeChannel.descEn : activeChannel.descAr}
              </p>
            </div>
            <Users className="w-4 h-4 text-slate-400 shrink-0" />
          </div>

          <div className="p-4 space-y-3 overflow-y-auto flex-1 max-h-[380px]">
            {currentMessages.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-500">
                <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p>{isEn ? 'No messages in this channel yet.' : 'لا توجد رسائل في هذه القناة بعد.'}</p>
              </div>
            ) : (
              currentMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.isCurrentUser ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-2 text-[11px] mb-1">
                    <span className="font-bold text-[#0E2356] dark:text-white">{msg.senderName}</span>
                    <span className="text-[10px] font-semibold text-[#F97316]">{msg.senderRole}</span>
                    <span className="text-[10px] font-mono text-slate-400 tabular-nums" dir="ltr">
                      {msg.timestamp}
                    </span>
                  </div>
                  <div
                    className={`group relative max-w-md rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.isCurrentUser
                        ? 'bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950'
                        : 'bg-[#FAF6EE] dark:bg-slate-800 text-[#0E2356] dark:text-slate-100 border border-[#E4D8C5] dark:border-slate-700'
                    }`}
                  >
                    <p>{msg.content}</p>
                    {msg.reactions.length > 0 && (
                      <div className="flex items-center gap-1 mt-1.5">
                        {msg.reactions.map((r) => (
                          <span
                            key={r.emoji}
                            className="px-1.5 py-0.5 rounded-md bg-black/10 dark:bg-white/10 text-[10px] font-mono tabular-nums"
                            dir="ltr"
                          >
                            {r.emoji} {r.count}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="hidden group-hover:flex items-center gap-1 mt-1.5 pt-1 border-t border-black/10 dark:border-white/10">
                      {['👍', '🔥', '✅'].map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => handleReaction(msg.id, em)}
                          className="text-xs hover:scale-125 transition-transform"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSend}
            className="p-3 border-t border-[#E4D8C5] dark:border-slate-800 bg-[#FAF6EE] dark:bg-[#0B1120] flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                isEn
                  ? `Message #${activeChannel.nameEn}...`
                  : `أرسل رسالة إلى ${activeChannel.nameAr}...`
              }
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#E4D8C5] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#0E2356] dark:text-white focus:outline-none focus:border-[#F97316]"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="p-2.5 rounded-xl bg-[#F97316] text-white disabled:opacity-40 hover:opacity-90 transition-opacity"
            >
              <Send className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
