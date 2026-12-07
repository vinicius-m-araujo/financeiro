import fs from 'node:fs';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { initializeDatabase } from './db/index.js';
import { seedDefaultCategories } from './db/seed.js';
import { env } from './env.js';
import { healthRouter } from './routes/health.js';

initializeDatabase();
seedDefaultCategories();

const app = new Hono();

app.route('/api', healthRouter);

if (fs.existsSync(env.clientDistPath)) {
  const staticRoot = path.relative(process.cwd(), env.clientDistPath).replaceAll('\\', '/') || '.';
  const indexHtmlPath = path.join(env.clientDistPath, 'index.html');

  app.use('/*', serveStatic({ root: staticRoot }));
  app.get('*', (c) => {
    if (c.req.path.startsWith('/api')) {
      return c.json({ error: 'Rota não encontrada' }, 404);
    }
    const html = fs.readFileSync(indexHtmlPath, 'utf-8');
    return c.html(html);
  });
}

serve(
  {
    fetch: app.fetch,
    port: env.port,
    hostname: '0.0.0.0',
  },
  (info) => {
    console.log(`Servidor rodando em http://localhost:${info.port}`);
  },
);
