import { CANONICAL_ORIGIN } from './routeSeoMeta.ts';

export interface TelegramServerEnv {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabaseServiceRoleKey?: string;
  origin?: string;
}

export type TelegramDispatchEventType =
  | 'test'
  | 'new_order'
  | 'bill_requested'
  | 'service_call'
  | 'dish_ready'
  | 'shift_closed_variance'
  | 'order_edited'
  | 'low_stock'
  | 'overdue_bill';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BOT_TOKEN_REGEX = /^\d{6,15}:[A-Za-z0-9_-]{20,}$/;
const ALLOWED_EVENTS = new Set<TelegramDispatchEventType>([
  'test',
  'new_order',
  'bill_requested',
  'service_call',
  'dish_ready',
  'shift_closed_variance',
  'order_edited',
  'low_stock',
  'overdue_bill',
]);

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function normalizeOrigin(origin?: string): string {
  const clean = (origin || CANONICAL_ORIGIN).trim().replace(/\/+$/, '');
  return clean.startsWith('http') ? clean : CANONICAL_ORIGIN;
}

function generateWebhookSecret(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function callSupabaseRpc<T>(
  env: TelegramServerEnv,
  fnName: string,
  payload: Record<string, unknown>,
  options: { bearerJwt?: string; useServiceRole?: boolean } = {},
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  const baseUrl = (env.supabaseUrl || '').trim().replace(/\/+$/, '');
  const anonKey = (env.supabaseAnonKey || '').trim();
  const serviceKey = (env.supabaseServiceRoleKey || '').trim();

  if (!baseUrl || !anonKey) {
    return { ok: false, status: 503, error: 'supabase_not_configured' };
  }

  if (options.useServiceRole && !serviceKey) {
    return { ok: false, status: 503, error: 'missing_service_role_key' };
  }

  const apiKey = options.useServiceRole ? serviceKey : anonKey;
  const authToken = options.useServiceRole ? serviceKey : (options.bearerJwt || anonKey);

  try {
    const res = await fetch(`${baseUrl}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { ok: false, status: res.status, error: errText || `rpc_${fnName}_failed` };
    }

    const text = await res.text();
    const parsed = text ? (JSON.parse(text) as T) : (undefined as T);
    return { ok: true, status: 200, data: parsed };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: err instanceof Error ? err.message : 'rpc_network_error',
    };
  }
}

async function sendTelegramMessage(botToken: string, chatId: string, htmlText: string): Promise<boolean> {
  if (!botToken || !chatId || !htmlText) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: htmlText,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function handleTelegramConfigRequest(
  env: TelegramServerEnv,
  rawBody: unknown,
  bearerJwt?: string,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Record<string, unknown>;
  const restaurantId = String(body.restaurantId || '').trim();

  if (!UUID_REGEX.test(restaurantId)) {
    return { status: 400, body: { ok: false, error: 'invalid_restaurant_id' } };
  }
  if (!bearerJwt) {
    return { status: 401, body: { ok: false, error: 'unauthorized' } };
  }

  const rawToken = String(body.botToken ?? '__KEEP__').trim();
  const isKeepingExisting = rawToken === '__KEEP__' || rawToken === '';
  let botUsername = String(body.botUsername || '').trim().replace(/^@/, '');
  let webhookSecret = '';
  let webhookUrl = `${normalizeOrigin(env.origin)}/api/telegram/webhook/${restaurantId}`;

  if (!isKeepingExisting) {
    if (!BOT_TOKEN_REGEX.test(rawToken)) {
      return { status: 400, body: { ok: false, error: 'invalid_bot_token_format' } };
    }

    // 1. Validate bot token directly against Telegram Bot API
    const getMeRes = await fetch(`https://api.telegram.org/bot${rawToken}/getMe`).catch(() => null);
    if (!getMeRes || !getMeRes.ok) {
      return { status: 400, body: { ok: false, error: 'telegram_getme_rejected' } };
    }
    const meJson = (await getMeRes.json().catch(() => null)) as {
      ok?: boolean;
      result?: { username?: string };
    } | null;
    if (!meJson?.ok || !meJson.result?.username) {
      return { status: 400, body: { ok: false, error: 'telegram_getme_rejected' } };
    }
    botUsername = meJson.result.username;

    // 2. Register per-restaurant webhook with cryptographically strong secret_token
    webhookSecret = generateWebhookSecret();
    const setWebhookRes = await fetch(`https://api.telegram.org/bot${rawToken}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: webhookUrl,
        secret_token: webhookSecret,
        allowed_updates: ['message'],
        drop_pending_updates: false,
      }),
    }).catch(() => null);

    const webhookJson = setWebhookRes
      ? ((await setWebhookRes.json().catch(() => null)) as { ok?: boolean; description?: string } | null)
      : null;

    if (!setWebhookRes?.ok || !webhookJson?.ok) {
      return {
        status: 400,
        body: {
          ok: false,
          error: 'telegram_setwebhook_failed',
          detail: webhookJson?.description || 'Failed to register webhook on Telegram',
        },
      };
    }
  }

  const rpcRes = await callSupabaseRpc<boolean>(
    env,
    'owner_upsert_telegram_bot',
    {
      p_rest_id: restaurantId,
      p_bot_token: isKeepingExisting ? '__KEEP__' : rawToken,
      p_bot_username: botUsername,
      p_webhook_secret: webhookSecret,
      p_prefs:
        body.ownerAlertPrefs && typeof body.ownerAlertPrefs === 'object'
          ? body.ownerAlertPrefs
          : {
              shiftCloseVariance: true,
              cancellationsEdits: true,
              lowStock: true,
              overdueBills: true,
              newOrders: false,
            },
      p_is_enabled: body.isEnabled !== false,
      p_cashier_alerts: body.activeCashierAlerts !== false,
      p_captain_alerts: body.captainShiftAlerts !== false,
    },
    { bearerJwt },
  );

  if (!rpcRes.ok || rpcRes.data !== true) {
    return {
      status: rpcRes.status === 503 ? 503 : 403,
      body: { ok: false, error: rpcRes.error || 'owner_save_denied' },
    };
  }

  return {
    status: 200,
    body: {
      ok: true,
      botUsername,
      webhookUrl,
      serviceRoleReady: Boolean((env.supabaseServiceRoleKey || '').trim()),
    },
  };
}

export async function handleTelegramWebhookRequest(
  env: TelegramServerEnv,
  restaurantId: string,
  secretHeader: string | null,
  rawUpdate: unknown,
): Promise<{ status: number; body: Record<string, unknown> }> {
  if (!UUID_REGEX.test(restaurantId) || !secretHeader) {
    return { status: 401, body: { ok: false, error: 'invalid_webhook_auth' } };
  }

  const update = (rawUpdate && typeof rawUpdate === 'object' ? rawUpdate : {}) as {
    message?: {
      chat?: { id?: number | string };
      from?: { username?: string; first_name?: string };
      text?: string;
    };
  };

  const chatId = update.message?.chat?.id !== undefined ? String(update.message.chat.id) : '';
  const text = String(update.message?.text || '').trim();
  const tgUser = String(update.message?.from?.username || '').trim();
  const tgName = String(update.message?.from?.first_name || '').trim();

  if (!chatId || !text) {
    return { status: 200, body: { ok: true, ignored: true } };
  }

  let cmdCode = '__STATUS__';
  if (/^\/start\s+([A-Za-z0-9_-]{6,64})/i.test(text)) {
    const match = text.match(/^\/start\s+([A-Za-z0-9_-]{6,64})/i);
    cmdCode = match?.[1] || '__STATUS__';
  } else if (/^\/(stop|unlink)/i.test(text)) {
    cmdCode = '__UNLINK__';
  } else if (/^\/status/i.test(text) || /^\/start$/i.test(text)) {
    cmdCode = '__STATUS__';
  } else {
    cmdCode = '__STATUS__';
  }

  const rpcRes = await callSupabaseRpc<{
    ok?: boolean;
    botToken?: string;
    restaurantName?: string;
    actorName?: string;
    actorRole?: string;
  } | null>(
    env,
    'telegram_webhook_pair_and_info',
    {
      p_rest_id: restaurantId,
      p_secret: secretHeader,
      p_pair_code: cmdCode,
      p_chat_id: chatId,
      p_tg_user: tgUser,
      p_tg_name: tgName,
    },
    { useServiceRole: true },
  );

  if (!rpcRes.ok || rpcRes.data === null || !rpcRes.data?.botToken) {
    return { status: rpcRes.status === 503 ? 503 : 401, body: { ok: false, error: 'unauthorized_webhook' } };
  }

  const { ok: matched, botToken, restaurantName, actorName, actorRole } = rpcRes.data;
  const venueLabel = escapeHtml(restaurantName || 'TYGOS');

  if (cmdCode === '__UNLINK__') {
    await sendTelegramMessage(
      botToken,
      chatId,
      `✅ تم إلغاء ربط إشعارات <b>${venueLabel}</b> عن هذا الحساب بنجاح.`,
    );
  } else if (cmdCode === '__STATUS__') {
    if (matched) {
      await sendTelegramMessage(
        botToken,
        chatId,
        `🟢 حسابك مربوط حالياً مع <b>${venueLabel}</b>\n👤 الاسم: <b>${escapeHtml(actorName)}</b> (${escapeHtml(actorRole)})\n\nسيتم إرسال التنبيهات الخاصة بدورك وورديتك تلقائياً.\nلإلغاء الربط في أي وقت أرسل /unlink`,
      );
    } else {
      await sendTelegramMessage(
        botToken,
        chatId,
        `👋 أهلاً بك في بوت <b>${venueLabel}</b>.\nللربط، افتح شاشة تايجوس ثم اضغط زر <b>ربط تليجرام</b> وافتح الرابط المباشر من هناك.`,
      );
    }
  } else if (matched) {
    await sendTelegramMessage(
      botToken,
      chatId,
      `✅ <b>تم تفعيل الربط بنجاح!</b>\n🏪 المنشأة: <b>${venueLabel}</b>\n👤 الحساب: <b>${escapeHtml(actorName)}</b> (${escapeHtml(actorRole)})\n\nستصلك إشعارات الوردية والتنبيهات المخصصة لك هنا لحظياً.`,
    );
  } else {
    await sendTelegramMessage(
      botToken,
      chatId,
      `⚠️ كود الربط غير صالح أو انتهت صلاحيته (١٥ دقيقة).\nيرجى توليد كود جديد من لوحة <b>${venueLabel}</b> والمحاولة مرة أخرى.`,
    );
  }

  return { status: 200, body: { ok: true } };
}

export async function handleTelegramDispatchRequest(
  env: TelegramServerEnv,
  rawBody: unknown,
  bearerJwt?: string,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Record<string, unknown>;
  const restaurantId = String(body.restaurantId || '').trim();
  const eventType = String(body.eventType || '').trim() as TelegramDispatchEventType;
  const staffId = String(body.staffId || '').trim();
  const branchId = String(body.branchId || '').trim();
  const hallId = String(body.hallId || '').trim();
  const refId = String(body.refId || '').trim();

  if (!UUID_REGEX.test(restaurantId) || !ALLOWED_EVENTS.has(eventType)) {
    return { status: 400, body: { ok: false, error: 'invalid_dispatch_payload' } };
  }

  // Test ping requires authenticated Owner JWT
  if (eventType === 'test' && !bearerJwt) {
    return { status: 401, body: { ok: false, error: 'owner_auth_required' } };
  }

  // Privileged internal operations require owner JWT or verified staffId
  const internalEvents = new Set<TelegramDispatchEventType>([
    'shift_closed_variance',
    'order_edited',
    'low_stock',
    'dish_ready',
  ]);
  if (internalEvents.has(eventType)) {
    if (!bearerJwt && !UUID_REGEX.test(staffId)) {
      return { status: 401, body: { ok: false, error: 'actor_verification_required' } };
    }
    if (!bearerJwt && UUID_REGEX.test(staffId)) {
      const staffCheck = await callSupabaseRpc<boolean>(env, 'is_verified_portal_staff', {
        p_rest_id: restaurantId,
        p_staff_id: staffId,
      });
      if (!staffCheck.ok || staffCheck.data !== true) {
        return { status: 403, body: { ok: false, error: 'staff_not_verified' } };
      }
    }
  }

  const resolved = await callSupabaseRpc<{
    ok?: boolean;
    botToken?: string;
    restaurantName?: string;
    chatIds?: string[];
  }>(
    env,
    'telegram_resolve_dispatch',
    {
      p_rest_id: restaurantId,
      p_event_type: eventType,
      p_branch_id: branchId,
      p_ref_id: refId,
      p_hall_id: hallId,
    },
    { useServiceRole: true },
  );

  if (!resolved.ok) {
    return {
      status: resolved.status === 503 ? 503 : 500,
      body: { ok: false, error: resolved.error || 'dispatch_lookup_failed' },
    };
  }

  const botToken = resolved.data?.botToken || '';
  const chatIds = Array.isArray(resolved.data?.chatIds) ? resolved.data!.chatIds : [];
  if (!resolved.data?.ok || !botToken || chatIds.length === 0) {
    return {
      status: 200,
      body: { ok: true, sentCount: 0, skippedReason: !botToken ? 'bot_disabled' : 'no_active_recipients' },
    };
  }

  const venueName = escapeHtml(resolved.data?.restaurantName || 'TYGOS');
  const titleAr = escapeHtml(String(body.titleAr || '').slice(0, 160));
  const bodyAr = escapeHtml(String(body.bodyAr || '').slice(0, 1000));
  const extraLines = Array.isArray(body.extraLines)
    ? body.extraLines
        .slice(0, 8)
        .map((line) => `• ${escapeHtml(String(line).slice(0, 160))}`)
        .join('\n')
    : '';

  const emojiMap: Record<TelegramDispatchEventType, string> = {
    test: '🔔',
    new_order: '🧾',
    bill_requested: '💳',
    service_call: '🙋',
    dish_ready: '🍽️',
    shift_closed_variance: '💼',
    order_edited: '🛡️',
    low_stock: '📦',
    overdue_bill: '⏳',
  };

  const formattedMsg = [
    `${emojiMap[eventType] || '🔔'} <b>${titleAr || venueName}</b>`,
    `🏪 ${venueName}`,
    bodyAr ? `\n${bodyAr}` : '',
    extraLines ? `\n${extraLines}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const results = await Promise.allSettled(
    chatIds.map((cid) => sendTelegramMessage(botToken, cid, formattedMsg)),
  );
  const sentCount = results.filter((r) => r.status === 'fulfilled' && r.value).length;

  return { status: 200, body: { ok: true, sentCount } };
}
