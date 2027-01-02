import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { injectOgMetaIntoHtml } from './src/lib/routeSeoMeta.ts';
import {
  handleTelegramConfigRequest,
  handleTelegramDispatchRequest,
  handleTelegramWebhookRequest,
} from './src/lib/telegramServer.ts';
import {
  handleOnboardingParseMenuRequest,
  handleOnboardingProvisionOwnerRequest,
} from './src/lib/onboardingServer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

// Dedicated higher JSON payload limit for PDF/image menu uploads during Turnkey Onboarding
app.post('/api/onboarding/parse-menu', express.json({ limit: '12mb' }), async (req, res) => {
  const out = await handleOnboardingParseMenuRequest(
    {
      supabaseUrl: process.env.VITE_SUPABASE_URL,
      supabaseAnonKey: process.env.VITE_SUPABASE_ANON_KEY,
      supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      geminiApiKey: process.env.GEMINI_API_KEY,
    },
    req.body,
    getBearerFromReq(req),
  );
  res.status(out.status).json(out.body);
});

app.use(express.json({ limit: '1mb' }));

function getServerTelegramEnv(req: express.Request) {
  const host = req.get('host');
  const origin = host ? `${req.protocol}://${host}` : process.env.APP_URL;
  return {
    supabaseUrl: process.env.VITE_SUPABASE_URL,
    supabaseAnonKey: process.env.VITE_SUPABASE_ANON_KEY,
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    origin,
  };
}

function getBearerFromReq(req: express.Request): string | undefined {
  const authHeader = req.get('authorization') || '';
  return authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : undefined;
}

// Health & integration status check (never leaks secret values)
app.get('/api/health', (_req, res) => {
  const supabaseConfigured = Boolean(
    process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY,
  );

  res.json({
    ok: true,
    app: 'TYGOS',
    version: process.env.APP_VERSION || '2026.12.1',
    commit: process.env.COMMIT_SHA || 'local',
    builtAt: process.env.BUILT_AT || null,
    supabaseConfigured,
    telegramReady: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    onboardingAiReady: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    whatsappMode: 'free_wa_link',
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/telegram/config', async (req, res) => {
  const out = await handleTelegramConfigRequest(
    getServerTelegramEnv(req),
    req.body,
    getBearerFromReq(req),
  );
  res.status(out.status).json(out.body);
});

app.post('/api/telegram/dispatch', async (req, res) => {
  const out = await handleTelegramDispatchRequest(
    getServerTelegramEnv(req),
    req.body,
    getBearerFromReq(req),
  );
  res.status(out.status).json(out.body);
});

app.post('/api/onboarding/provision-owner', async (req, res) => {
  const out = await handleOnboardingProvisionOwnerRequest(
    {
      supabaseUrl: process.env.VITE_SUPABASE_URL,
      supabaseAnonKey: process.env.VITE_SUPABASE_ANON_KEY,
      supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      geminiApiKey: process.env.GEMINI_API_KEY,
    },
    req.body,
    getBearerFromReq(req),
  );
  res.status(out.status).json(out.body);
});

app.post('/api/telegram/webhook/:restaurantId', async (req, res) => {
  const secretHeader = req.get('x-telegram-bot-api-secret-token') || null;
  const out = await handleTelegramWebhookRequest(
    getServerTelegramEnv(req),
    String(req.params.restaurantId || ''),
    secretHeader,
    req.body,
  );
  res.status(out.status).json(out.body);
});

// Resolve public Google OAuth Client ID dynamically from Supabase Auth redirect header
app.get('/api/auth/google-client-id', async (_req, res) => {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  if (!supabaseUrl) {
    res.json({ clientId: null });
    return;
  }
  try {
    const authRes = await fetch(`${supabaseUrl}/auth/v1/authorize?provider=google`, {
      redirect: 'manual',
    });
    const location = authRes.headers.get('location') || '';
    const clientId = location ? new URL(location).searchParams.get('client_id') : null;
    res.json({ clientId });
  } catch {
    res.json({ clientId: null });
  }
});

// Serve the Supabase PostgreSQL schema file directly for quick copy/download
app.get('/api/schema', (req, res) => {
  const schemaPath = path.resolve(__dirname, 'supabase_schema.sql');
  if (!fs.existsSync(schemaPath)) {
    res.status(404).json({ error: 'Schema file not found' });
    return;
  }
  const sql = fs.readFileSync(schemaPath, 'utf-8');
  if (req.query.download === '1') {
    res.setHeader('Content-Type', 'application/sql; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="tygos_supabase_schema.sql"');
    res.send(sql);
    return;
  }
  res.json({ sql });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '1d',
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`) && !filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
          }
        },
      }),
    );
    app.get('*', (req, res) => {
      const indexHtmlPath = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexHtmlPath)) {
        res.status(503).send('Build output not found. Run npm run build first.');
        return;
      }
      const indexHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
      const host = req.get('host');
      const origin = host ? `${req.protocol}://${host}` : undefined;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
      res.setHeader(
        'Content-Security-Policy-Report-Only',
        "default-src 'self'; script-src 'self' 'unsafe-inline' https://accounts.google.com https://apis.google.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://accounts.google.com; frame-src 'self' https://accounts.google.com; object-src 'none'; base-uri 'self';",
      );
      res.send(injectOgMetaIntoHtml(indexHtml, req.path, origin));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TYGOS server listening on http://localhost:${PORT}`);
  });
}

startServer();
