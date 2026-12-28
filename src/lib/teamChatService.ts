import { isSupabaseConfigured, supabase } from './supabaseClient';
import { uploadImageToSupabaseStorage } from './supabaseStorage';
import {
  BranchChatMessage,
  BranchChatThread,
  BranchChatThreadType,
  BranchColleague,
  StaffMember,
} from '../types/soufra';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export interface BranchChatWorkspaceData {
  actorKey: string;
  actorRole: string;
  actorName: string;
  branchId: string;
  threads: BranchChatThread[];
  messages: BranchChatMessage[];
  colleagues: BranchColleague[];
  usingCloud: boolean;
}

export function isSafeMediaUrl(url?: string): boolean {
  const clean = (url || '').trim();
  if (!clean) return false;
  return (
    clean.startsWith('https://') ||
    clean.startsWith('http://') ||
    clean.startsWith('data:image/') ||
    clean.startsWith('/')
  );
}

function mapThreadRow(raw: Record<string, any>): BranchChatThread {
  return {
    id: String(raw.id || ''),
    restaurantId: String(raw.restaurant_id || raw.restaurantId || ''),
    branchId: String(raw.branch_id || raw.branchId || 'main'),
    threadType: (raw.thread_type || raw.threadType || 'branch_general') as BranchChatThreadType,
    titleAr: String(raw.title_ar || raw.titleAr || ''),
    titleEn: String(raw.title_en || raw.titleEn || ''),
    directPairKey: String(raw.direct_pair_key || raw.directPairKey || ''),
    participantKeys: Array.isArray(raw.participant_keys)
      ? raw.participant_keys.map(String)
      : Array.isArray(raw.participantKeys)
        ? raw.participantKeys.map(String)
        : [],
    createdByKey: String(raw.created_by_key || raw.createdByKey || ''),
    lastMessagePreview: String(raw.last_message_preview || raw.lastMessagePreview || ''),
    lastMessageAt: String(raw.last_message_at || raw.lastMessageAt || new Date().toISOString()),
    createdAt: String(raw.created_at || raw.createdAt || new Date().toISOString()),
  };
}

function mapMessageRow(raw: Record<string, any>): BranchChatMessage {
  return {
    id: String(raw.id || ''),
    threadId: String(raw.thread_id || raw.threadId || ''),
    restaurantId: String(raw.restaurant_id || raw.restaurantId || ''),
    branchId: String(raw.branch_id || raw.branchId || 'main'),
    senderKey: String(raw.sender_key || raw.senderKey || ''),
    senderName: String(raw.sender_name || raw.senderName || ''),
    senderRole: String(raw.sender_role || raw.senderRole || 'staff'),
    content: String(raw.content || ''),
    attachmentUrl: String(raw.attachment_url || raw.attachmentUrl || ''),
    refLabel: String(raw.ref_label || raw.refLabel || ''),
    reactions:
      raw.reactions && typeof raw.reactions === 'object' && !Array.isArray(raw.reactions)
        ? (raw.reactions as Record<string, string[]>)
        : {},
    createdAt: String(raw.created_at || raw.createdAt || new Date().toISOString()),
    expiresAt: raw.expires_at || raw.expiresAt ? String(raw.expires_at || raw.expiresAt) : undefined,
  };
}

function isWithin30Days(msg: BranchChatMessage): boolean {
  const nowMs = Date.now();
  if (msg.expiresAt) {
    const expMs = Date.parse(msg.expiresAt);
    if (Number.isFinite(expMs)) return expMs > nowMs;
  }
  const createdMs = Date.parse(msg.createdAt || '');
  if (Number.isFinite(createdMs)) return nowMs - createdMs <= THIRTY_DAYS_MS;
  return true;
}

function localStorageKey(restId: string, branchId: string): string {
  return `tygos_branch_chat_v2_${restId}_${branchId}`;
}

function buildFallbackWorkspace(params: {
  restaurantId: string;
  branchId: string;
  actorKey: string;
  actorName: string;
  actorRole: string;
  ownerName: string;
  staff: StaffMember[];
}): BranchChatWorkspaceData {
  const { restaurantId, branchId, actorKey, actorName, actorRole, ownerName, staff } = params;
  const isMgmt = ['owner', 'general_manager', 'manager', 'branch_manager', 'accountant', 'hall_manager'].includes(
    actorRole,
  );
  const key = localStorageKey(restaurantId, branchId);
  let saved: { threads?: BranchChatThread[]; messages?: BranchChatMessage[] } = {};
  try {
    const raw = localStorage.getItem(key);
    if (raw) saved = JSON.parse(raw);
  } catch {
    saved = {};
  }

  const nowIso = new Date().toISOString();
  const baseThreads: BranchChatThread[] = saved.threads?.length
    ? saved.threads
    : [
        {
          id: `mgmt_${branchId}`,
          restaurantId,
          branchId,
          threadType: 'management',
          titleAr: 'جروب الإدارة والمشرفين',
          titleEn: 'Management Group',
          participantKeys: ['owner'],
          createdByKey: 'owner',
          lastMessagePreview: 'متابعة القرارات والتسويات المالية للفرع',
          lastMessageAt: nowIso,
          createdAt: nowIso,
        },
        {
          id: `gen_${branchId}`,
          restaurantId,
          branchId,
          threadType: 'branch_general',
          titleAr: 'الجروب العام للفرع',
          titleEn: 'Branch General Chat',
          participantKeys: [],
          createdByKey: 'owner',
          lastMessagePreview: 'تواصل جميع أقسام الفرع لحظياً (حفظ 30 يوماً)',
          lastMessageAt: nowIso,
          createdAt: nowIso,
        },
      ];

  const messages = (saved.messages || []).filter(isWithin30Days);
  const visibleThreads = baseThreads.filter(
    (t) =>
      t.threadType === 'branch_general' ||
      (t.threadType === 'management' && (isMgmt || t.participantKeys.includes(actorKey))) ||
      (t.threadType === 'direct' && t.participantKeys.includes(actorKey)),
  );

  const colleagues: BranchColleague[] = [
    {
      key: 'owner',
      name: ownerName || 'مالك المنشأة',
      role: 'owner',
      jobTitleAr: 'مالك المنشأة',
      branchId: 'all',
    },
    ...staff
      .filter(
        (s) =>
          s.isActive &&
          (!s.branchId || s.branchId === branchId || s.role === 'owner' || s.role === 'general_manager'),
      )
      .map((s) => ({
        key: s.id,
        name: s.name,
        role: s.role,
        jobTitleAr: s.jobTitleAr || s.role,
        branchId: s.branchId || '',
      })),
  ];

  return {
    actorKey,
    actorRole,
    actorName,
    branchId,
    threads: visibleThreads,
    messages,
    colleagues,
    usingCloud: false,
  };
}

function saveFallbackWorkspace(restId: string, branchId: string, threads: BranchChatThread[], messages: BranchChatMessage[]) {
  try {
    localStorage.setItem(
      localStorageKey(restId, branchId),
      JSON.stringify({ threads, messages: messages.filter(isWithin30Days).slice(-250) }),
    );
  } catch {
    // ignore storage quota
  }
}

export async function loadBranchChatWorkspace(params: {
  restaurantId: string;
  staffId?: string | null;
  portalToken?: string | null;
  branchId: string;
  ownerName: string;
  actorName: string;
  actorRole: string;
  staff: StaffMember[];
}): Promise<BranchChatWorkspaceData> {
  const cleanBranch = (params.branchId || 'main').trim() || 'main';
  const fallbackActorKey = params.staffId || 'owner';

  if (isSupabaseConfigured && supabase && UUID_REGEX.test(params.restaurantId)) {
    const cleanStaffUuid = params.staffId && UUID_REGEX.test(params.staffId) ? params.staffId : null;
    let res = await supabase.rpc('chat_load_branch_workspace_secure', {
      p_rest_id: params.restaurantId,
      p_staff_id: cleanStaffUuid,
      p_branch_id: cleanBranch,
      p_portal_token: params.portalToken || null,
    });
    if (res.error?.code === 'PGRST202') {
      res = await supabase.rpc('chat_load_branch_workspace', {
        p_rest_id: params.restaurantId,
        p_staff_id: cleanStaffUuid,
        p_branch_id: cleanBranch,
      });
    }
    const { data, error } = res;

    if (!error && data && typeof data === 'object') {
      const d = data as Record<string, any>;
      return {
        actorKey: String(d.actorKey || fallbackActorKey),
        actorRole: String(d.actorRole || params.actorRole),
        actorName: String(d.actorName || params.actorName),
        branchId: String(d.branchId || cleanBranch),
        threads: Array.isArray(d.threads) ? d.threads.map(mapThreadRow) : [],
        messages: Array.isArray(d.messages)
          ? d.messages.map(mapMessageRow).filter(isWithin30Days)
          : [],
        colleagues: Array.isArray(d.colleagues) ? (d.colleagues as BranchColleague[]) : [],
        usingCloud: true,
      };
    }
  }

  return buildFallbackWorkspace({
    restaurantId: params.restaurantId,
    branchId: cleanBranch,
    actorKey: fallbackActorKey,
    actorName: params.actorName,
    actorRole: params.actorRole,
    ownerName: params.ownerName,
    staff: params.staff,
  });
}

export async function openOrCreateBranchThread(params: {
  restaurantId: string;
  staffId?: string | null;
  portalToken?: string | null;
  branchId: string;
  threadType: 'direct' | 'management';
  titleAr: string;
  titleEn: string;
  targetKeys: string[];
  actorKey: string;
}): Promise<BranchChatThread | null> {
  const cleanBranch = (params.branchId || 'main').trim() || 'main';
  if (isSupabaseConfigured && supabase && UUID_REGEX.test(params.restaurantId)) {
    const cleanStaffUuid = params.staffId && UUID_REGEX.test(params.staffId) ? params.staffId : null;
    let res = await supabase.rpc('chat_open_or_create_thread_secure', {
      p_rest_id: params.restaurantId,
      p_staff_id: cleanStaffUuid,
      p_branch_id: cleanBranch,
      p_thread_type: params.threadType,
      p_title_ar: params.titleAr,
      p_title_en: params.titleEn,
      p_target_keys: params.targetKeys,
      p_portal_token: params.portalToken || null,
    });
    if (res.error?.code === 'PGRST202') {
      res = await supabase.rpc('chat_open_or_create_thread', {
        p_rest_id: params.restaurantId,
        p_staff_id: cleanStaffUuid,
        p_branch_id: cleanBranch,
        p_thread_type: params.threadType,
        p_title_ar: params.titleAr,
        p_title_en: params.titleEn,
        p_target_keys: params.targetKeys,
      });
    }
    const { data, error } = res;
    if (!error && data && typeof data === 'object') {
      return mapThreadRow(data as Record<string, any>);
    }
  }

  // Fallback local/sandbox mode
  const key = localStorageKey(params.restaurantId, cleanBranch);
  let saved: { threads?: BranchChatThread[]; messages?: BranchChatMessage[] } = {};
  try {
    const raw = localStorage.getItem(key);
    if (raw) saved = JSON.parse(raw);
  } catch {
    saved = {};
  }
  const existingThreads = saved.threads || [];
  if (params.threadType === 'direct') {
    const other = params.targetKeys[0];
    if (!other || other === params.actorKey) return null;
    const pairKey = [params.actorKey, other].sort().join('__');
    const found = existingThreads.find(
      (t) => t.threadType === 'direct' && t.directPairKey === pairKey,
    );
    if (found) return found;
    const created: BranchChatThread = {
      id: `dm_${Date.now()}`,
      restaurantId: params.restaurantId,
      branchId: cleanBranch,
      threadType: 'direct',
      titleAr: params.titleAr || 'محادثة خاصة',
      titleEn: params.titleEn || 'Direct Message',
      directPairKey: pairKey,
      participantKeys: [params.actorKey, other],
      createdByKey: params.actorKey,
      lastMessagePreview: '',
      lastMessageAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    saveFallbackWorkspace(params.restaurantId, cleanBranch, [...existingThreads, created], saved.messages || []);
    return created;
  }

  const created: BranchChatThread = {
    id: `mgmt_room_${Date.now()}`,
    restaurantId: params.restaurantId,
    branchId: cleanBranch,
    threadType: 'management',
    titleAr: params.titleAr || 'مجموعة إدارة',
    titleEn: params.titleEn || 'Management Group',
    participantKeys: Array.from(new Set([...params.targetKeys, params.actorKey])),
    createdByKey: params.actorKey,
    lastMessagePreview: '',
    lastMessageAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  saveFallbackWorkspace(params.restaurantId, cleanBranch, [...existingThreads, created], saved.messages || []);
  return created;
}

export async function sendBranchChatMessage(params: {
  restaurantId: string;
  staffId?: string | null;
  portalToken?: string | null;
  branchId: string;
  threadId: string;
  content: string;
  attachmentUrl?: string;
  refLabel?: string;
  actorKey: string;
  actorName: string;
  actorRole: string;
}): Promise<BranchChatMessage | null> {
  const cleanAttachment = isSafeMediaUrl(params.attachmentUrl) ? params.attachmentUrl!.trim() : '';

  if (isSupabaseConfigured && supabase && UUID_REGEX.test(params.restaurantId) && UUID_REGEX.test(params.threadId)) {
    const cleanStaffUuid = params.staffId && UUID_REGEX.test(params.staffId) ? params.staffId : null;
    let res = await supabase.rpc('chat_send_message_secure', {
      p_rest_id: params.restaurantId,
      p_staff_id: cleanStaffUuid,
      p_thread_id: params.threadId,
      p_content: params.content,
      p_attachment_url: cleanAttachment,
      p_ref_label: params.refLabel || '',
      p_portal_token: params.portalToken || null,
    });
    if (res.error?.code === 'PGRST202') {
      res = await supabase.rpc('chat_send_message', {
        p_rest_id: params.restaurantId,
        p_staff_id: cleanStaffUuid,
        p_thread_id: params.threadId,
        p_content: params.content,
        p_attachment_url: cleanAttachment,
        p_ref_label: params.refLabel || '',
      });
    }
    const { data, error } = res;
    if (!error && data && typeof data === 'object') {
      return mapMessageRow(data as Record<string, any>);
    }
  }

  const cleanBranch = (params.branchId || 'main').trim() || 'main';
  const key = localStorageKey(params.restaurantId, cleanBranch);
  let saved: { threads?: BranchChatThread[]; messages?: BranchChatMessage[] } = {};
  try {
    const raw = localStorage.getItem(key);
    if (raw) saved = JSON.parse(raw);
  } catch {
    saved = {};
  }
  const now = Date.now();
  const created: BranchChatMessage = {
    id: `msg_${now}`,
    threadId: params.threadId,
    restaurantId: params.restaurantId,
    branchId: cleanBranch,
    senderKey: params.actorKey,
    senderName: params.actorName,
    senderRole: params.actorRole,
    content: params.content.trim(),
    attachmentUrl: cleanAttachment || undefined,
    refLabel: params.refLabel?.trim() || undefined,
    reactions: {},
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + THIRTY_DAYS_MS).toISOString(),
  };
  const nextMsgs = [...(saved.messages || []), created];
  const nextThreads = (saved.threads || []).map((t) =>
    t.id === params.threadId
      ? {
          ...t,
          lastMessagePreview: created.content.slice(0, 90) || '📷 صورة مرفقة',
          lastMessageAt: created.createdAt,
        }
      : t,
  );
  saveFallbackWorkspace(params.restaurantId, cleanBranch, nextThreads, nextMsgs);
  return created;
}

export async function reactToBranchMessage(params: {
  restaurantId: string;
  staffId?: string | null;
  portalToken?: string | null;
  branchId: string;
  messageId: string;
  emoji: string;
  actorKey: string;
}): Promise<BranchChatMessage | null> {
  if (isSupabaseConfigured && supabase && UUID_REGEX.test(params.restaurantId) && UUID_REGEX.test(params.messageId)) {
    const cleanStaffUuid = params.staffId && UUID_REGEX.test(params.staffId) ? params.staffId : null;
    let res = await supabase.rpc('chat_react_message_secure', {
      p_rest_id: params.restaurantId,
      p_staff_id: cleanStaffUuid,
      p_message_id: params.messageId,
      p_emoji: params.emoji,
      p_portal_token: params.portalToken || null,
    });
    if (res.error?.code === 'PGRST202') {
      res = await supabase.rpc('chat_react_message', {
        p_rest_id: params.restaurantId,
        p_staff_id: cleanStaffUuid,
        p_message_id: params.messageId,
        p_emoji: params.emoji,
      });
    }
    const { data, error } = res;
    if (!error && data && typeof data === 'object') {
      return mapMessageRow(data as Record<string, any>);
    }
  }
  return null;
}

export async function uploadChatAttachmentImage(file: File, restaurantId: string): Promise<string> {
  const uploaded = await uploadImageToSupabaseStorage(file, {
    folder: 'chat',
    restaurantId,
    maxDimension: 960,
    quality: 0.78,
    targetMaxKb: 90,
  });
  return uploaded.url;
}
