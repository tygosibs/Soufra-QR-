import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '1mb' }));

// Health & integration status check (never leaks secret values)
app.get('/api/health', (_req, res) => {
  const supabaseConfigured = Boolean(
    process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY,
  );
  const evolutionConfigured = Boolean(
    process.env.EVOLUTION_API_URL && process.env.EVOLUTION_API_KEY,
  );
  const wahaConfigured = Boolean(process.env.WAHA_API_URL && process.env.WAHA_API_KEY);

  res.json({
    ok: true,
    app: 'Soufra QR',
    supabaseConfigured,
    whatsapp: {
      provider: process.env.WHATSAPP_PROVIDER || 'evolution',
      evolutionConfigured,
      wahaConfigured,
    },
    timestamp: new Date().toISOString(),
  });
});

// Serve the Supabase PostgreSQL schema file directly for quick copy/download
app.get('/api/schema', (_req, res) => {
  const schemaPath = path.resolve(__dirname, 'supabase_schema.sql');
  if (!fs.existsSync(schemaPath)) {
    res.status(404).json({ error: 'Schema file not found' });
    return;
  }
  const sql = fs.readFileSync(schemaPath, 'utf-8');
  res.json({ sql });
});

// Server-side WhatsApp Gateway proxy (Evolution API / WAHA)
app.post('/api/whatsapp/send', async (req, res) => {
  const startedAt = Date.now();
  try {
    const {
      provider = process.env.WHATSAPP_PROVIDER || 'evolution',
      phone,
      message,
      instanceName = process.env.EVOLUTION_INSTANCE_NAME || 'soufra-qr',
    } = req.body ?? {};

    if (!phone || typeof phone !== 'string' || !message || typeof message !== 'string') {
      res.status(400).json({ ok: false, error: 'Missing required phone or message' });
      return;
    }

    const sanitizedPhone = phone.replace(/[^\d]/g, '');
    if (sanitizedPhone.length < 8 || sanitizedPhone.length > 16) {
      res.status(400).json({ ok: false, error: 'Invalid WhatsApp phone number format' });
      return;
    }

    if (provider === 'evolution' && process.env.EVOLUTION_API_URL && process.env.EVOLUTION_API_KEY) {
      const baseUrl = process.env.EVOLUTION_API_URL.replace(/\/$/, '');
      const url = `${baseUrl}/message/sendText/${encodeURIComponent(instanceName)}`;
      const upstream = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: process.env.EVOLUTION_API_KEY,
        },
        body: JSON.stringify({
          number: sanitizedPhone,
          text: message,
        }),
      });
      const data = await upstream.json().catch(() => ({}));
      const latencyMs = Date.now() - startedAt;
      if (!upstream.ok) {
        res.status(502).json({ ok: false, mode: 'live', latencyMs, error: data?.message || 'Evolution API error' });
        return;
      }
      res.json({
        ok: true,
        mode: 'live',
        provider: 'evolution',
        latencyMs,
        externalMessageId: data?.key?.id || `evo_${Date.now()}`,
      });
      return;
    }

    if (provider === 'waha' && process.env.WAHA_API_URL && process.env.WAHA_API_KEY) {
      const baseUrl = process.env.WAHA_API_URL.replace(/\/$/, '');
      const url = `${baseUrl}/api/sendText`;
      const upstream = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Api-Key': process.env.WAHA_API_KEY,
        },
        body: JSON.stringify({
          session: instanceName,
          chatId: `${sanitizedPhone}@c.us`,
          text: message,
        }),
      });
      const data = await upstream.json().catch(() => ({}));
      const latencyMs = Date.now() - startedAt;
      if (!upstream.ok) {
        res.status(502).json({ ok: false, mode: 'live', latencyMs, error: data?.message || 'WAHA API error' });
        return;
      }
      res.json({
        ok: true,
        mode: 'live',
        provider: 'waha',
        latencyMs,
        externalMessageId: data?.id || `waha_${Date.now()}`,
      });
      return;
    }

    // Graceful preview simulation when Evolution/WAHA credentials are not yet configured
    res.json({
      ok: true,
      mode: 'preview',
      provider,
      latencyMs: Date.now() - startedAt + 140,
      externalMessageId: `sim_${crypto.randomUUID().slice(0, 8)}`,
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Unexpected gateway error',
    });
  }
});

// Webhook endpoint for Evolution API / WAHA status & inbound messages
app.post('/api/whatsapp/webhook', (req, res) => {
  const configuredSecret = process.env.WHATSAPP_WEBHOOK_SECRET;
  if (configuredSecret) {
    const provided = req.headers['x-webhook-secret'];
    if (typeof provided !== 'string' || provided !== configuredSecret) {
      res.status(401).json({ ok: false, error: 'Unauthorized webhook' });
      return;
    }
  }
  res.json({ ok: true, receivedAt: new Date().toISOString() });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Soufra QR server listening on http://localhost:${PORT}`);
  });
}

startServer();
