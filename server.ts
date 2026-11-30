import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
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

  res.json({
    ok: true,
    app: 'Soufra QR',
    supabaseConfigured,
    whatsappMode: 'free_wa_link',
    timestamp: new Date().toISOString(),
  });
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
    res.setHeader('Content-Disposition', 'attachment; filename="soufra_qr_supabase_schema.sql"');
    res.send(sql);
    return;
  }
  res.json({ sql });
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
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Soufra QR server listening on http://localhost:${PORT}`);
  });
}

startServer();
