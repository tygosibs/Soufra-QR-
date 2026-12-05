import { CANONICAL_ORIGIN, injectOgMetaIntoHtml, type RouteSeoMeta } from './src/lib/routeSeoMeta';
import {
  handleTelegramConfigRequest,
  handleTelegramDispatchRequest,
  handleTelegramWebhookRequest,
} from './src/lib/telegramServer';

interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

interface WorkerEnv {
  ASSETS: AssetsBinding;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

async function resolvePublicMenuOgOverride(
  pathname: string,
  origin: string,
  env: WorkerEnv,
): Promise<Partial<RouteSeoMeta> | undefined> {
  const m = pathname.match(/^\/m\/([^/?#]+)/i);
  if (!m?.[1] || !env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) return undefined;

  let slug = m[1];
  try {
    slug = decodeURIComponent(slug).trim();
  } catch {
    slug = slug.trim();
  }
  if (!slug) return undefined;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 750);

  try {
    const res = await fetch(`${env.VITE_SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/rpc/lookup_public_menu_by_slug`, {
      method: 'POST',
      headers: {
        apikey: env.VITE_SUPABASE_ANON_KEY,
        Authorization: `Bearer ${env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_slug: slug }),
      signal: controller.signal,
    });
    if (!res.ok) return undefined;
    const data = (await res.json()) as {
      restaurant?: {
        name_ar?: string;
        name_en?: string;
        tagline_ar?: string;
        logo_url?: string;
      };
    } | null;

    const rest = data?.restaurant;
    if (!rest) return undefined;

    const name = (rest.name_ar || rest.name_en || slug).trim();
    const rawLogo = (rest.logo_url || '').trim();
    const validOgLogo =
      rawLogo && !rawLogo.startsWith('data:')
        ? rawLogo.startsWith('http')
          ? rawLogo
          : `${origin}${rawLogo.startsWith('/') ? '' : '/'}${rawLogo}`
        : undefined;

    return {
      title: `${name} — المنيو الإلكتروني | سفرة كيو آر`,
      description:
        (rest.tagline_ar || '').trim() ||
        `تصفّح منيو ${name} واطلب مباشرة من طاولتك عبر سفرة كيو آر من TYGOS.`,
      imageUrl: validOgLogo,
    };
  } catch {
    return undefined;
  } finally {
    clearTimeout(timeout);
  }
}

function isHtmlPageCandidate(pathname: string): boolean {
  if (pathname === '/' || pathname === '') return true;
  if (pathname.startsWith('/api/')) return false;
  // Static asset extensions pass directly to ASSETS binding
  return !/\.[a-z0-9]{1,8}$/i.test(pathname);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const origin = url.origin.startsWith('http') ? url.origin : CANONICAL_ORIGIN;
    const tgEnv = {
      supabaseUrl: env.VITE_SUPABASE_URL,
      supabaseAnonKey: env.VITE_SUPABASE_ANON_KEY,
      supabaseServiceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
      origin,
    };
    const authHeader = request.headers.get('Authorization') || '';
    const bearerJwt = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : undefined;

    if (url.pathname === '/api/health') {
      return Response.json({
        ok: true,
        app: 'TYGOS',
        runtime: 'cloudflare-workers',
        supabaseConfigured: Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY),
        telegramReady: Boolean(env.SUPABASE_SERVICE_ROLE_KEY),
        timestamp: new Date().toISOString(),
      });
    }

    if (url.pathname === '/api/telegram/config' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const out = await handleTelegramConfigRequest(tgEnv, body, bearerJwt);
      return Response.json(out.body, { status: out.status });
    }

    if (url.pathname === '/api/telegram/dispatch' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const out = await handleTelegramDispatchRequest(tgEnv, body, bearerJwt);
      return Response.json(out.body, { status: out.status });
    }

    if (url.pathname.startsWith('/api/telegram/webhook/') && request.method === 'POST') {
      const restId = url.pathname.replace('/api/telegram/webhook/', '').split('/')[0] || '';
      const secretHeader = request.headers.get('X-Telegram-Bot-Api-Secret-Token');
      const body = await request.json().catch(() => ({}));
      const out = await handleTelegramWebhookRequest(tgEnv, restId, secretHeader, body);
      return Response.json(out.body, { status: out.status });
    }

    if (url.pathname === '/api/auth/google-client-id') {
      if (!env.VITE_SUPABASE_URL) {
        return Response.json({ clientId: null });
      }
      try {
        const authRes = await fetch(`${env.VITE_SUPABASE_URL}/auth/v1/authorize?provider=google`, {
          redirect: 'manual',
        });
        const location = authRes.headers.get('location') || '';
        const clientId = location ? new URL(location).searchParams.get('client_id') : null;
        return Response.json({ clientId });
      } catch {
        return Response.json({ clientId: null });
      }
    }

    if ((request.method === 'GET' || request.method === 'HEAD') && isHtmlPageCandidate(url.pathname)) {
      const indexUrl = new URL('/index.html', url.origin);
      const assetResponse = await env.ASSETS.fetch(new Request(indexUrl.toString(), { method: 'GET' }));

      if (assetResponse.ok) {
        const rawHtml = await assetResponse.text();
        const menuOverride = url.pathname.startsWith('/m/')
          ? await resolvePublicMenuOgOverride(url.pathname, origin, env)
          : undefined;

        const injectedHtml = injectOgMetaIntoHtml(rawHtml, url.pathname, origin, menuOverride);
        const headers = new Headers(assetResponse.headers);
        headers.set('Content-Type', 'text/html; charset=utf-8');
        headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
        headers.delete('Content-Length');

        return new Response(request.method === 'HEAD' ? null : injectedHtml, {
          status: 200,
          headers,
        });
      }
    }

    return env.ASSETS.fetch(request);
  },
};
