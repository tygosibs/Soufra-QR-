import { CANONICAL_ORIGIN, injectOgMetaIntoHtml, type RouteSeoMeta } from './src/lib/routeSeoMeta';
import {
  handleTelegramConfigRequest,
  handleTelegramDispatchRequest,
  handleTelegramWebhookRequest,
} from './src/lib/telegramServer';
import {
  handleOnboardingParseMenuRequest,
  handleOnboardingProvisionOwnerRequest,
} from './src/lib/onboardingServer';

const SECURITY_HEADERS: Record<string, string> = {
  'X-Frame-Options': 'SAMEORIGIN',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy-Report-Only':
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://accounts.google.com https://apis.google.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://accounts.google.com; frame-src 'self' https://accounts.google.com; object-src 'none'; base-uri 'self';",
};

function applySecurityHeaders(headers: Headers): void {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    headers.set(k, v);
  }
}

interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

interface WorkerEnv {
  ASSETS: AssetsBinding;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  GEMINI_API_KEY?: string;
  APP_VERSION?: string;
  COMMIT_SHA?: string;
  BUILT_AT?: string;
}

interface ResolvedMenuBrandInfo {
  name: string;
  tagline: string;
  rawLogo: string;
  slug: string;
}

async function fetchPublicMenuBrandInfo(
  rawSlug: string,
  env: WorkerEnv,
): Promise<ResolvedMenuBrandInfo | null> {
  if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) return null;
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(slug).trim();
  } catch {
    slug = slug.trim();
  }
  if (!slug) return null;

  const baseUrl = env.VITE_SUPABASE_URL.replace(/\/+$/, '');
  const apiKey = env.SUPABASE_SERVICE_ROLE_KEY || env.VITE_SUPABASE_ANON_KEY;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1400);

  try {
    const rpcRes = await fetch(`${baseUrl}/rest/v1/rpc/lookup_public_menu_by_slug`, {
      method: 'POST',
      headers: {
        apikey: env.VITE_SUPABASE_ANON_KEY,
        Authorization: `Bearer ${env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_slug: slug }),
      signal: controller.signal,
    });
    if (!rpcRes.ok) return null;

    const rpcJson = (await rpcRes.json()) as
      | Array<{ restaurant_id?: string; branch_id?: string; matched_slug?: string }>
      | { restaurant_id?: string; branch_id?: string; matched_slug?: string }
      | null;
    const hit = Array.isArray(rpcJson) ? rpcJson[0] : rpcJson;
    if (!hit?.restaurant_id) return null;

    const restRes = await fetch(
      `${baseUrl}/rest/v1/public_restaurants_view?id=eq.${encodeURIComponent(hit.restaurant_id)}&select=name,name_en,tagline,tagline_en,logo_url,branches&limit=1`,
      {
        method: 'GET',
        headers: {
          apikey: apiKey,
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
      },
    );
    if (!restRes.ok) return null;

    const restRows = (await restRes.json()) as Array<{
      name?: string;
      name_en?: string;
      tagline?: string;
      tagline_en?: string;
      logo_url?: string;
      branches?: Array<{ id?: string; nameAr?: string; nameEn?: string; menuSlug?: string }>;
    }>;
    const rest = Array.isArray(restRows) ? restRows[0] : null;
    if (!rest) return null;

    const matchedBranch =
      hit.branch_id && Array.isArray(rest.branches)
        ? rest.branches.find((b) => String(b.id) === String(hit.branch_id))
        : undefined;
    const baseName = (rest.name || rest.name_en || slug).trim();
    const branchSuffix = matchedBranch?.nameAr?.trim();
    const displayName =
      branchSuffix && !baseName.includes(branchSuffix) ? `${baseName} — ${branchSuffix}` : baseName;

    return {
      name: displayName,
      tagline: (rest.tagline || rest.tagline_en || '').trim(),
      rawLogo: (rest.logo_url || '').trim(),
      slug,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function resolvePublicMenuOgOverride(
  pathname: string,
  origin: string,
  env: WorkerEnv,
): Promise<Partial<RouteSeoMeta> | undefined> {
  const m = pathname.match(/^\/m\/([^/?#]+)/i);
  if (!m?.[1]) return undefined;

  const brand = await fetchPublicMenuBrandInfo(m[1], env);
  if (!brand) return undefined;

  let validOgLogo: string | undefined;
  if (brand.rawLogo.startsWith('data:image/')) {
    validOgLogo = `${origin}/api/og-logo/${encodeURIComponent(brand.slug)}`;
  } else if (brand.rawLogo) {
    validOgLogo = brand.rawLogo.startsWith('http')
      ? brand.rawLogo
      : `${origin}${brand.rawLogo.startsWith('/') ? '' : '/'}${brand.rawLogo}`;
  }

  return {
    title: `${brand.name} — المنيو الإلكتروني | سفرة كيو آر`,
    description:
      brand.tagline ||
      `تصفّح منيو ${brand.name} واطلب مباشرة من طاولتك عبر سفرة كيو آر من تايجوس (TYGOS).`,
    imageUrl: validOgLogo,
  };
}

function decodeBase64Bytes(base64Str: string): Uint8Array {
  const binary = atob(base64Str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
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

    const onboardingEnv = {
      supabaseUrl: env.VITE_SUPABASE_URL,
      supabaseAnonKey: env.VITE_SUPABASE_ANON_KEY,
      supabaseServiceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
      geminiApiKey: env.GEMINI_API_KEY,
    };

    if (url.pathname === '/api/health') {
      return Response.json({
        ok: true,
        app: 'TYGOS',
        runtime: 'cloudflare-workers',
        version: env.APP_VERSION || '2026.12.1',
        commit: env.COMMIT_SHA || 'local',
        builtAt: env.BUILT_AT || null,
        supabaseConfigured: Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY),
        telegramReady: Boolean(env.SUPABASE_SERVICE_ROLE_KEY),
        onboardingAiReady: Boolean(env.GEMINI_API_KEY),
        timestamp: new Date().toISOString(),
      });
    }

    if (url.pathname.startsWith('/api/og-logo/') && (request.method === 'GET' || request.method === 'HEAD')) {
      const rawSlug = url.pathname.slice('/api/og-logo/'.length).split('/')[0] || '';
      const brand = rawSlug ? await fetchPublicMenuBrandInfo(rawSlug, env) : null;
      if (brand?.rawLogo?.startsWith('data:image/')) {
        const match = brand.rawLogo.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
        if (match?.[1] && match?.[2]) {
          try {
            const bytes = decodeBase64Bytes(match[2]);
            return new Response(request.method === 'HEAD' ? null : (bytes.buffer as ArrayBuffer), {
              status: 200,
              headers: {
                'Content-Type': match[1],
                'Cache-Control': 'public, max-age=3600',
              },
            });
          } catch {
            // fallback below
          }
        }
      } else if (brand?.rawLogo?.startsWith('http')) {
        return Response.redirect(brand.rawLogo, 302);
      }
      return env.ASSETS.fetch(new Request(new URL('/assets/aistudio/soufra_QR_logo_218efa08.png', url.origin).toString()));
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

    if (url.pathname === '/api/onboarding/parse-menu' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const out = await handleOnboardingParseMenuRequest(onboardingEnv, body, bearerJwt);
      return Response.json(out.body, { status: out.status });
    }

    if (url.pathname === '/api/onboarding/provision-owner' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const out = await handleOnboardingProvisionOwnerRequest(onboardingEnv, body, bearerJwt);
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
        applySecurityHeaders(headers);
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
