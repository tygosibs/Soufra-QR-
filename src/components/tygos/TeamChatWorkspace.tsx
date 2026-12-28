import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Clock,
  ImagePlus,
  Link2,
  Lock,
  MessageSquare,
  Plus,
  Search,
  Send,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { supabase } from '../../lib/supabaseClient';
import {
  isSafeMediaUrl,
  loadBranchChatWorkspace,
  openOrCreateBranchThread,
  reactToBranchMessage,
  sendBranchChatMessage,
  uploadChatAttachmentImage,
} from '../../lib/teamChatService';
import {
  BranchChatMessage,
  BranchChatThread,
  BranchColleague,
} from '../../types/soufra';

const ROLE_LABELS_AR: Record<string, string> = {
  owner: 'المالك',
  general_manager: 'مدير عام',
  manager: 'مدير تشغيل',
  branch_manager: 'مدير فرع',
  accountant: 'محاسب',
  hall_manager: 'مدير صالة',
  cashier: 'كاشير',
  kitchen: 'مطبخ',
  bar: 'باريستا',
  pastry: 'حلواني',
  captain: 'كابتن',
  host: 'هوست',
  station_staff: 'طاقم تحضير',
};

const REACTION_CHOICES = ['👍', '✅', '🔥', '👀'] as const;

interface TeamChatWorkspaceProps {
  compact?: boolean;
}

export function TeamChatWorkspace({ compact = false }: TeamChatWorkspaceProps) {
  const {
    lang,
    activeRestaurant,
    activeStaffUser,
    staffPortalToken,
    isSuperAdmin,
    staff,
    orders,
    tables,
    setActiveBranchId,
  } = useApp();
  const isEn = lang === 'en';

  const branches = activeRestaurant.branches || [];
  const canSwitchBranch =
    isSuperAdmin ||
    !activeStaffUser ||
    activeStaffUser.role === 'owner' ||
    activeStaffUser.role === 'general_manager';

  const resolvedBranchId = useMemo(() => {
    if (!canSwitchBranch && activeStaffUser?.branchId) {
      return activeStaffUser.branchId;
    }
    return activeRestaurant.activeBranchId || branches[0]?.id || 'main';
  }, [canSwitchBranch, activeStaffUser?.branchId, activeRestaurant.activeBranchId, branches]);

  const activeBranchObj =
    branches.find((b) => b.id === resolvedBranchId) || branches[0];
  const branchLabel = activeBranchObj
    ? isEn
      ? activeBranchObj.nameEn
      : activeBranchObj.nameAr
    : isEn
      ? 'Main Branch'
      : 'الفرع الرئيسي';

  const actorKeyFallback = activeStaffUser?.id || 'owner';
  const actorNameFallback =
    activeStaffUser?.name || activeRestaurant.ownerName || (isEn ? 'Owner' : 'المالك');
  const actorRoleFallback = activeStaffUser?.role || 'owner';

  const [loading, setLoading] = useState(true);
  const [actorKey, setActorKey] = useState(actorKeyFallback);
  const [actorRole, setActorRole] = useState<string>(actorRoleFallback);
  const [threads, setThreads] = useState<BranchChatThread[]>([]);
  const [messages, setMessages] = useState<BranchChatMessage[]>([]);
  const [colleagues, setColleagues] = useState<BranchColleague[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<string>('');
  const [mobileShowThread, setMobileShowThread] = useState(false);

  const [colleagueSearch, setColleagueSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [refLabel, setRefLabel] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [urlInputOpen, setUrlInputOpen] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [sending, setSending] = useState(false);

  // Management group modal state
  const [mgmtModalOpen, setMgmtModalOpen] = useState(false);
  const [newMgmtTitleAr, setNewMgmtTitleAr] = useState('');
  const [selectedMgmtMembers, setSelectedMgmtMembers] = useState<string[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const endOfMessagesRef = useRef<HTMLDivElement | null>(null);
  const broadcastChannelRef = useRef<ReturnType<NonNullable<typeof supabase>['channel']> | null>(null);

  const isMgmtActor = useMemo(
    () =>
      isSuperAdmin ||
      !activeStaffUser ||
      ['owner', 'general_manager', 'manager', 'branch_manager', 'accountant', 'hall_manager'].includes(
        actorRole,
      ),
    [isSuperAdmin, activeStaffUser, actorRole],
  );

  const fetchChat = useCallback(async () => {
    const res = await loadBranchChatWorkspace({
      restaurantId: activeRestaurant.id,
      staffId: activeStaffUser?.id,
      portalToken: staffPortalToken,
      branchId: resolvedBranchId,
      ownerName: activeRestaurant.ownerName || (isEn ? 'Owner' : 'المالك'),
      actorName: actorNameFallback,
      actorRole: actorRoleFallback,
      staff,
    });
    setActorKey(res.actorKey);
    setActorRole(res.actorRole);
    setThreads(res.threads);
    setMessages(res.messages);
    setColleagues(res.colleagues);
    setSelectedThreadId((prev) => {
      if (prev && res.threads.some((t) => t.id === prev)) return prev;
      const gen = res.threads.find((t) => t.threadType === 'branch_general');
      return gen?.id || res.threads[0]?.id || '';
    });
    setLoading(false);
  }, [
    activeRestaurant.id,
    activeRestaurant.ownerName,
    activeStaffUser?.id,
    staffPortalToken,
    actorNameFallback,
    actorRoleFallback,
    isEn,
    resolvedBranchId,
    staff,
  ]);

  useEffect(() => {
    setLoading(true);
    void fetchChat();
  }, [fetchChat]);

  // Real-time Postgres Changes + Supabase Broadcast + 5s Fallback Sync
  useEffect(() => {
    if (!supabase || !activeRestaurant.id) return;
    const chName = `branch_chat_${activeRestaurant.id}_${resolvedBranchId}`;
    const channel = supabase
      .channel(chName, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'chat_pulse' }, () => {
        void fetchChat();
      })
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'branch_chat_messages',
          filter: `restaurant_id=eq.${activeRestaurant.id}`,
        },
        () => {
          void fetchChat();
        },
      )
      .subscribe();

    broadcastChannelRef.current = channel;
    const interval = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        void fetchChat();
      }
    }, 5000);

    return () => {
      window.clearInterval(interval);
      if (broadcastChannelRef.current === channel) broadcastChannelRef.current = null;
      void supabase?.removeChannel(channel);
    };
  }, [activeRestaurant.id, resolvedBranchId, fetchChat]);

  const emitChatPulse = useCallback(() => {
    void broadcastChannelRef.current?.send({
      type: 'broadcast',
      event: 'chat_pulse',
      payload: { at: Date.now() },
    });
  }, []);

  const managementThreads = useMemo(
    () => threads.filter((t) => t.threadType === 'management'),
    [threads],
  );
  const generalThreads = useMemo(
    () => threads.filter((t) => t.threadType === 'branch_general'),
    [threads],
  );
  const directThreads = useMemo(
    () => threads.filter((t) => t.threadType === 'direct'),
    [threads],
  );

  const colleagueMap = useMemo(() => {
    const map = new Map<string, BranchColleague>();
    for (const c of colleagues) map.set(c.key, c);
    return map;
  }, [colleagues]);

  const resolveThreadDisplayTitle = useCallback(
    (t: BranchChatThread): string => {
      if (t.threadType === 'direct') {
        const otherKey = t.participantKeys.find((k) => k !== actorKey) || t.participantKeys[0];
        const otherColleague = otherKey ? colleagueMap.get(otherKey) : undefined;
        if (otherColleague) return otherColleague.name;
      }
      return isEn ? t.titleEn || t.titleAr : t.titleAr || t.titleEn;
    },
    [actorKey, colleagueMap, isEn],
  );

  const selectedThread = useMemo(
    () => threads.find((t) => t.id === selectedThreadId) || null,
    [threads, selectedThreadId],
  );

  const activeMessages = useMemo(
    () => messages.filter((m) => m.threadId === selectedThreadId),
    [messages, selectedThreadId],
  );

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, selectedThreadId]);

  const filteredColleagues = useMemo(() => {
    const q = colleagueSearch.trim().toLowerCase();
    return colleagues.filter((c) => {
      if (c.key === actorKey) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.jobTitleAr.toLowerCase().includes(q) ||
        (ROLE_LABELS_AR[c.role] || '').includes(q)
      );
    });
  }, [colleagues, actorKey, colleagueSearch]);

  const openDirectWith = async (colleague: BranchColleague) => {
    const existing = directThreads.find(
      (t) => t.participantKeys.includes(colleague.key) && t.participantKeys.includes(actorKey),
    );
    if (existing) {
      setSelectedThreadId(existing.id);
      setMobileShowThread(true);
      return;
    }
    const created = await openOrCreateBranchThread({
      restaurantId: activeRestaurant.id,
      staffId: activeStaffUser?.id,
      portalToken: staffPortalToken,
      branchId: resolvedBranchId,
      threadType: 'direct',
      titleAr: colleague.name,
      titleEn: colleague.name,
      targetKeys: [colleague.key],
      actorKey,
    });
    if (created) {
      setThreads((prev) => (prev.some((t) => t.id === created.id) ? prev : [...prev, created]));
      setSelectedThreadId(created.id);
      setMobileShowThread(true);
      emitChatPulse();
    }
  };

  const handleCreateMgmtRoom = async () => {
    if (!newMgmtTitleAr.trim()) return;
    const created = await openOrCreateBranchThread({
      restaurantId: activeRestaurant.id,
      staffId: activeStaffUser?.id,
      portalToken: staffPortalToken,
      branchId: resolvedBranchId,
      threadType: 'management',
      titleAr: newMgmtTitleAr.trim(),
      titleEn: newMgmtTitleAr.trim(),
      targetKeys: selectedMgmtMembers,
      actorKey,
    });
    if (created) {
      setThreads((prev) => [created, ...prev]);
      setSelectedThreadId(created.id);
      setNewMgmtTitleAr('');
      setSelectedMgmtMembers([]);
      setMgmtModalOpen(false);
      setMobileShowThread(true);
      emitChatPulse();
    }
  };

  const handleUploadImage = async (file: File) => {
    setUploadingImg(true);
    try {
      const url = await uploadChatAttachmentImage(file, activeRestaurant.id);
      if (url) setAttachmentUrl(url);
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThread || (!draft.trim() && !attachmentUrl.trim()) || sending) return;
    setSending(true);
    try {
      const sent = await sendBranchChatMessage({
        restaurantId: activeRestaurant.id,
        staffId: activeStaffUser?.id,
        portalToken: staffPortalToken,
        branchId: resolvedBranchId,
        threadId: selectedThread.id,
        content: draft,
        attachmentUrl: isSafeMediaUrl(attachmentUrl) ? attachmentUrl : '',
        refLabel,
        actorKey,
        actorName: actorNameFallback,
        actorRole: actorRoleFallback,
      });
      if (sent) {
        setMessages((prev) => [...prev, sent]);
        setDraft('');
        setAttachmentUrl('');
        setRefLabel('');
        setUrlInputOpen(false);
        emitChatPulse();
      }
    } finally {
      setSending(false);
    }
  };

  const handleReact = async (msgId: string, emoji: string) => {
    const updated = await reactToBranchMessage({
      restaurantId: activeRestaurant.id,
      staffId: activeStaffUser?.id,
      portalToken: staffPortalToken,
      branchId: resolvedBranchId,
      messageId: msgId,
      emoji,
      actorKey,
    });
    if (updated) {
      setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      emitChatPulse();
    }
  };

  const openOrderTags = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'completed' && o.status !== 'cancelled')
        .slice(0, 6)
        .map((o) => (o.tableNumber ? `#${o.orderNumber} · طاولة ${o.tableNumber}` : `#${o.orderNumber}`)),
    [orders],
  );

  const tableTags = useMemo(
    () => tables.slice(0, 5).map((t) => `${isEn ? 'Table' : 'طاولة'} ${t.tableNumber}`),
    [tables, isEn],
  );

  return (
    <div
      className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col ${
        compact ? 'h-[76vh] min-h-[480px]' : 'h-[calc(100vh-11rem)] min-h-[580px]'
      }`}
    >
      {/* Top Branch Scope & 30-Day Retention Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0E2356] text-white dark:bg-[#E8833A] dark:text-slate-950 flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
              {isEn ? 'Branch Team Chat' : 'التواصل الداخلي لفريق الفرع'}
            </h2>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-[#0E2356] dark:text-amber-300 inline-flex items-center gap-1">
                <Building2 className="w-3 h-3" />
                {branchLabel}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {isEn ? '30-day message retention' : 'يتم حفظ المحادثات ٣٠ يوماً تلقائياً'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canSwitchBranch && branches.length > 1 && (
            <select
              value={resolvedBranchId}
              onChange={(e) => setActiveBranchId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {isEn ? b.nameEn : b.nameAr}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Main Split View */}
      <div className="flex-1 min-h-0 flex">
        {/* Sidebar: 3 Thread Categories */}
        <aside
          className={`${
            mobileShowThread ? 'hidden md:flex' : 'flex'
          } w-full md:w-72 lg:w-80 shrink-0 border-e border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex-col min-h-0`}
        >
          <div className="p-3 overflow-y-auto space-y-4 flex-1">
            {/* 1. Management Group */}
            {(isMgmtActor || managementThreads.length > 0) && (
              <div className="space-y-1.5">
                <div className="px-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[#E8833A]" />
                    <span>{isEn ? '1. Management Group' : '١. جروب الإدارة'}</span>
                  </span>
                  {isMgmtActor && (
                    <button
                      type="button"
                      onClick={() => setMgmtModalOpen(true)}
                      className="text-[11px] font-bold text-[#0E2356] dark:text-[#FDBA74] hover:underline inline-flex items-center gap-0.5"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{isEn ? 'New' : 'جديد'}</span>
                    </button>
                  )}
                </div>

                {managementThreads.map((t) => {
                  const active = t.id === selectedThreadId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setSelectedThreadId(t.id);
                        setMobileShowThread(true);
                      }}
                      className={`w-full text-start p-2.5 rounded-xl border transition-colors ${
                        active
                          ? 'bg-[#0E2356] border-[#0E2356] text-white dark:bg-[#E8833A] dark:border-[#E8833A] dark:text-slate-950'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 hover:border-[#E8833A]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span className="truncate">{resolveThreadDisplayTitle(t)}</span>
                        <Lock className="w-3 h-3 shrink-0 opacity-70" />
                      </div>
                      {t.lastMessagePreview && (
                        <div className="text-[11px] opacity-75 truncate mt-0.5">
                          {t.lastMessagePreview}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* 2. Branch General Group */}
            <div className="space-y-1.5">
              <div className="px-1.5 flex items-center gap-1.5 text-[11px] font-extrabold text-slate-600 dark:text-slate-400">
                <Users className="w-3.5 h-3.5 text-emerald-500" />
                <span>{isEn ? '2. Branch General Group' : '٢. الجروب العام للفرع'}</span>
              </div>

              {generalThreads.map((t) => {
                const active = t.id === selectedThreadId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setSelectedThreadId(t.id);
                      setMobileShowThread(true);
                    }}
                    className={`w-full text-start p-2.5 rounded-xl border transition-colors ${
                      active
                        ? 'bg-[#0E2356] border-[#0E2356] text-white dark:bg-[#E8833A] dark:border-[#E8833A] dark:text-slate-950'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 hover:border-[#E8833A]/60'
                    }`}
                  >
                    <div className="text-xs font-bold truncate">
                      # {resolveThreadDisplayTitle(t)}
                    </div>
                    {t.lastMessagePreview && (
                      <div className="text-[11px] opacity-75 truncate mt-0.5">
                        {t.lastMessagePreview}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* 3. Private 1-on-1 Direct Chats (Branch Colleagues Only) */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="px-1.5 text-[11px] font-extrabold text-slate-600 dark:text-slate-400">
                {isEn ? '3. Private Direct (Branch Staff)' : '٣. محادثات خاصة (موظفو الفرع)'}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5" />
                <input
                  type="text"
                  value={colleagueSearch}
                  onChange={(e) => setColleagueSearch(e.target.value)}
                  placeholder={isEn ? 'Search branch colleague...' : 'ابحث عن موظف بالفرع...'}
                  className="w-full ps-8 pe-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1">
                {filteredColleagues.length === 0 ? (
                  <p className="text-[11px] text-slate-500 px-1.5 py-2">
                    {isEn ? 'No other active staff in this branch yet.' : 'لا يوجد موظفون آخرون في هذا الفرع حالياً.'}
                  </p>
                ) : (
                  filteredColleagues.map((col) => {
                    const matchedThread = directThreads.find(
                      (t) => t.participantKeys.includes(col.key) && t.participantKeys.includes(actorKey),
                    );
                    const active = matchedThread?.id === selectedThreadId;
                    return (
                      <button
                        key={col.key}
                        type="button"
                        onClick={() => openDirectWith(col)}
                        className={`w-full text-start px-2.5 py-2 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-[#0E2356] border-[#0E2356] text-white dark:bg-[#E8833A] dark:border-[#E8833A] dark:text-slate-950'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 hover:border-[#E8833A]/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{col.name}</div>
                          <div className="text-[10px] opacity-75 truncate">
                            {col.jobTitleAr || ROLE_LABELS_AR[col.role] || col.role}
                            {matchedThread?.lastMessagePreview ? ` · ${matchedThread.lastMessagePreview}` : ''}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </aside>

        {/* Conversation Feed */}
        <section
          className={`${
            mobileShowThread ? 'flex' : 'hidden md:flex'
          } flex-1 min-w-0 flex-col bg-white dark:bg-slate-900`}
        >
          {/* Thread Header */}
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileShowThread(false)}
                className="md:hidden px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                {isEn ? 'Back' : 'القنوات'}
              </button>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {selectedThread
                    ? resolveThreadDisplayTitle(selectedThread)
                    : isEn
                      ? 'Select a channel'
                      : 'اختر محادثة'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {selectedThread?.threadType === 'management'
                    ? isEn
                      ? 'Management & Supervisors Only'
                      : 'قناة خاصة بالإدارة والمشرفين'
                    : selectedThread?.threadType === 'direct'
                      ? isEn
                        ? 'Private 1-on-1 Branch Chat'
                        : 'محادثة خاصة ١ لـ ١ داخل الفرع'
                      : isEn
                        ? 'All active staff in this branch'
                        : 'كل فريق عمل هذا الفرع · تحذف الرسائل بعد ٣٠ يوماً'}
                </div>
              </div>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50 dark:bg-slate-950/30">
            {loading ? (
              <div className="text-xs text-slate-500 text-center py-10">
                {isEn ? 'Loading branch chat...' : 'جاري تحميل محادثات الفرع...'}
              </div>
            ) : activeMessages.length === 0 ? (
              <div className="text-center py-12 space-y-1.5">
                <MessageSquare className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-700" />
                <p className="text-xs font-bold text-slate-600 dark:text-slate-400">
                  {isEn ? 'No messages in the last 30 days yet.' : 'لا توجد رسائل خلال آخر ٣٠ يوماً — ابدأ المحادثة الآن'}
                </p>
              </div>
            ) : (
              activeMessages.map((msg) => {
                const isMine = msg.senderKey === actorKey;
                const timeStr = new Date(msg.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const roleLabel = ROLE_LABELS_AR[msg.senderRole] || msg.senderRole;

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 border text-xs space-y-1.5 ${
                        isMine
                          ? 'bg-[#0E2356] border-[#0E2356] text-white dark:bg-[#1E3A7A] dark:border-[#2B4E9E]'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[10px] opacity-80">
                        <span className="font-bold">
                          {msg.senderName} · {roleLabel}
                        </span>
                        <span className="font-mono tabular-nums" dir="ltr">
                          {timeStr}
                        </span>
                      </div>

                      {msg.refLabel && (
                        <div className="text-[10px] font-mono font-bold text-[#FDBA74] dark:text-[#FDBA74]">
                          [{msg.refLabel}]
                        </div>
                      )}

                      {msg.content && (
                        <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.content}</p>
                      )}

                      {msg.attachmentUrl && isSafeMediaUrl(msg.attachmentUrl) && (
                        <img
                          src={msg.attachmentUrl}
                          alt="chat attachment"
                          referrerPolicy="no-referrer"
                          className="max-h-56 rounded-xl object-cover border border-black/10 dark:border-white/15"
                        />
                      )}

                      {/* Compact Reactions */}
                      <div className="flex flex-wrap items-center gap-1 pt-1">
                        {REACTION_CHOICES.map((emoji) => {
                          const users = msg.reactions?.[emoji] || [];
                          const reacted = users.includes(actorKey);
                          if (users.length === 0 && !reacted) {
                            return (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => handleReact(msg.id, emoji)}
                                className="px-1.5 py-0.5 rounded text-[10px] opacity-40 hover:opacity-100 transition-opacity"
                                title={emoji}
                              >
                                {emoji}
                              </button>
                            );
                          }
                          return (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => handleReact(msg.id, emoji)}
                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums border ${
                                reacted
                                  ? 'border-[#E8833A] bg-[#E8833A]/20 text-amber-200'
                                  : 'border-white/20 bg-black/10 dark:bg-white/10'
                              }`}
                            >
                              {emoji} {users.length}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endOfMessagesRef} />
          </div>

          {/* Quick Order / Table Reference Strip */}
          {(openOrderTags.length > 0 || tableTags.length > 0) && (
            <div className="px-3 py-1.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex items-center gap-2 overflow-x-auto text-[11px]">
              <span className="text-slate-500 shrink-0 font-semibold">
                {isEn ? 'Attach Ref:' : 'إرفاق إشارة:'}
              </span>
              {[...openOrderTags, ...tableTags].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setRefLabel((prev) => (prev === tag ? '' : tag))}
                  className={`px-2 py-0.5 rounded-md border whitespace-nowrap shrink-0 font-mono transition-colors ${
                    refLabel === tag
                      ? 'bg-[#E8833A] border-[#E8833A] text-slate-950 font-bold'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={handleSend}
            className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2"
          >
            {attachmentUrl && (
              <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={attachmentUrl}
                    alt="preview"
                    className="w-9 h-9 rounded object-cover shrink-0"
                  />
                  <span className="truncate text-slate-600 dark:text-slate-300">
                    {isEn ? 'Compressed image ready' : 'تم تجهيز الصورة المضغوطة'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachmentUrl('')}
                  className="p-1 text-rose-500 hover:bg-rose-500/10 rounded"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {urlInputOpen && (
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={attachmentUrl}
                  onChange={(e) => setAttachmentUrl(e.target.value)}
                  dir="ltr"
                  placeholder="https://example.com/image.jpg"
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => setUrlInputOpen(false)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                >
                  {isEn ? 'Done' : 'تم'}
                </button>
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUploadImage(file);
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                disabled={uploadingImg}
                onClick={() => fileInputRef.current?.click()}
                title={isEn ? 'Upload compressed photo' : 'رفع صورة مضغوطة'}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 disabled:opacity-50"
              >
                <ImagePlus className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setUrlInputOpen((v) => !v)}
                title={isEn ? 'Paste image URL' : 'إرفاق رابط صورة'}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <Link2 className="w-4 h-4" />
              </button>

              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={!selectedThread}
                placeholder={
                  isEn
                    ? `Message ${selectedThread ? resolveThreadDisplayTitle(selectedThread) : ''}...`
                    : `اكتب رسالة إلى ${selectedThread ? resolveThreadDisplayTitle(selectedThread) : ''}...`
                }
                className="flex-1 min-w-0 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
              />

              <button
                type="submit"
                disabled={sending || !selectedThread || (!draft.trim() && !attachmentUrl.trim())}
                className="px-4 py-2 rounded-xl bg-[#0E2356] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-bold hover:opacity-90 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isEn ? 'Send' : 'إرسال'}</span>
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Create Custom Management Room Modal */}
      {mgmtModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setMgmtModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {isEn ? 'New Management Room' : 'إنشاء جروب إدارة جديد بالفرع'}
              </h3>
              <button type="button" onClick={() => setMgmtModalOpen(false)} className="p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {isEn ? 'Group Name' : 'اسم جروب الإدارة'}
              </label>
              <input
                type="text"
                value={newMgmtTitleAr}
                onChange={(e) => setNewMgmtTitleAr(e.target.value)}
                placeholder={isEn ? 'e.g. Shift Supervisors & Audit' : 'مثال: مشرفي الورديات والمراجعة'}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
            </div>

            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {isEn ? 'Select Additional Members (Managers included automatically)' : 'اختر أعضاء إضافيين (المديرون مضافون تلقائياً)'}
              </div>
              {colleagues
                .filter((c) => c.key !== actorKey)
                .map((col) => {
                  const checked = selectedMgmtMembers.includes(col.key);
                  return (
                    <label
                      key={col.key}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs cursor-pointer"
                    >
                      <span>
                        {col.name} · <span className="text-slate-500">{col.jobTitleAr}</span>
                      </span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedMgmtMembers((prev) =>
                            checked ? prev.filter((k) => k !== col.key) : [...prev, col.key],
                          )
                        }
                      />
                    </label>
                  );
                })}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMgmtModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </button>
              <button
                type="button"
                onClick={handleCreateMgmtRoom}
                className="px-4 py-1.5 rounded-lg bg-[#0E2356] text-white dark:bg-[#E8833A] dark:text-slate-950 text-xs font-bold"
              >
                {isEn ? 'Create Room' : 'إنشاء الجروب'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
