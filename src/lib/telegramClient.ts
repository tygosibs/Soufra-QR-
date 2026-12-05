import { isSupabaseConfigured, supabase } from './supabaseClient';
import { TelegramBotStatusView, TelegramOwnerAlertPrefs } from '../types/soufra';
import type { TelegramDispatchEventType } from './telegramServer';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const dispatchedDedupeKeys = new Set<string>();

function rememberDispatchKey(dedupeKey?: string): boolean {
  if (!dedupeKey) return true;
  if (dispatchedDedupeKeys.has(dedupeKey)) return false;
  dispatchedDedupeKeys.add(dedupeKey);
  if (dispatchedDedupeKeys.size > 250) {
    const first = dispatchedDedupeKeys.values().next().value;
    if (first) dispatchedDedupeKeys.delete(first);
  }
  return true;
}

async function getBearerToken(): Promise<string | undefined> {
  if (!isSupabaseConfigured || !supabase) return undefined;
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || undefined;
  } catch {
    return undefined;
  }
}

export async function checkTelegramWorkerHealth(): Promise<{ telegramReady: boolean }> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { telegramReady: false };
    const json = (await res.json()) as { telegramReady?: boolean };
    return { telegramReady: Boolean(json.telegramReady) };
  } catch {
    return { telegramReady: false };
  }
}

export async function fetchTelegramBotStatus(
  restaurantId: string,
  staffId?: string | null,
): Promise<TelegramBotStatusView | null> {
  if (!isSupabaseConfigured || !supabase || !UUID_REGEX.test(restaurantId)) return null;
  const cleanStaff = staffId && UUID_REGEX.test(staffId) ? staffId : null;
  const { data, error } = await supabase.rpc('get_telegram_bot_status', {
    p_rest_id: restaurantId,
    p_staff_id: cleanStaff,
  });
  if (error || !data || typeof data !== 'object') return null;
  return data as TelegramBotStatusView;
}

export async function saveTelegramBotConfig(input: {
  restaurantId: string;
  botToken: string;
  botUsername?: string;
  isEnabled: boolean;
  ownerAlertPrefs: TelegramOwnerAlertPrefs;
  activeCashierAlerts: boolean;
  captainShiftAlerts: boolean;
}): Promise<{ ok: boolean; botUsername?: string; webhookUrl?: string; serviceRoleReady?: boolean; error?: string }> {
  const token = await getBearerToken();
  if (!token) {
    return { ok: false, error: 'owner_session_required' };
  }
  try {
    const res = await fetch('/api/telegram/config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      botUsername?: string;
      webhookUrl?: string;
      serviceRoleReady?: boolean;
      error?: string;
    };
    return {
      ok: Boolean(res.ok && data.ok),
      botUsername: data.botUsername,
      webhookUrl: data.webhookUrl,
      serviceRoleReady: data.serviceRoleReady,
      error: data.error,
    };
  } catch {
    return { ok: false, error: 'network_error' };
  }
}

export async function createTelegramPairingCode(input: {
  restaurantId: string;
  staffId?: string | null;
  branchId?: string;
  targetActorKey: string;
  targetRole: string;
  targetName: string;
}): Promise<{ ok: boolean; pairingCode: string; botUsername: string; deepLink: string } | null> {
  if (!isSupabaseConfigured || !supabase || !UUID_REGEX.test(input.restaurantId)) return null;
  const cleanStaff = input.staffId && UUID_REGEX.test(input.staffId) ? input.staffId : null;
  const { data, error } = await supabase.rpc('create_telegram_pairing_code', {
    p_rest_id: input.restaurantId,
    p_staff_id: cleanStaff,
    p_branch_id: input.branchId || '',
    p_target_actor_key: input.targetActorKey,
    p_target_role: input.targetRole,
    p_target_name: input.targetName,
  });
  if (error || !data || typeof data !== 'object') return null;
  const d = data as { ok?: boolean; pairingCode?: string; botUsername?: string };
  if (!d.ok || !d.pairingCode) return null;
  const cleanUser = (d.botUsername || '').replace(/^@/, '').trim();
  const deepLink = cleanUser ? `https://t.me/${cleanUser}?start=${d.pairingCode}` : '';
  return {
    ok: true,
    pairingCode: d.pairingCode,
    botUsername: cleanUser,
    deepLink,
  };
}

export async function revokeTelegramBinding(
  restaurantId: string,
  staffId?: string | null,
  bindingId?: string | null,
): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase || !UUID_REGEX.test(restaurantId)) return false;
  const cleanStaff = staffId && UUID_REGEX.test(staffId) ? staffId : null;
  const cleanBinding = bindingId && UUID_REGEX.test(bindingId) ? bindingId : null;
  const { data, error } = await supabase.rpc('revoke_telegram_binding', {
    p_rest_id: restaurantId,
    p_staff_id: cleanStaff,
    p_binding_id: cleanBinding,
  });
  return !error && Boolean(data);
}

export async function dispatchTelegramEvent(input: {
  restaurantId: string;
  staffId?: string | null;
  eventType: TelegramDispatchEventType;
  branchId?: string;
  hallId?: string;
  refId?: string;
  titleAr: string;
  bodyAr?: string;
  extraLines?: string[];
  dedupeKey?: string;
}): Promise<{ ok: boolean; sentCount?: number; error?: string }> {
  if (!UUID_REGEX.test(input.restaurantId)) return { ok: false, error: 'non_cloud_restaurant' };
  if (!rememberDispatchKey(input.dedupeKey)) {
    return { ok: true, sentCount: 0 };
  }

  const token = await getBearerToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch('/api/telegram/dispatch', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        restaurantId: input.restaurantId,
        staffId: input.staffId || undefined,
        eventType: input.eventType,
        branchId: input.branchId || '',
        hallId: input.hallId || '',
        refId: input.refId || '',
        titleAr: input.titleAr,
        bodyAr: input.bodyAr || '',
        extraLines: input.extraLines || [],
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      sentCount?: number;
      error?: string;
    };
    return { ok: Boolean(res.ok && json.ok), sentCount: json.sentCount, error: json.error };
  } catch {
    return { ok: false, error: 'network_error' };
  }
}
