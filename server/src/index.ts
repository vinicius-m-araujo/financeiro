import fs from 'node:fs';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { createAppContainer } from './container.js';
import { initializeDatabase, sqlite } from './db/index.js';
import { seedDefaultCategories } from './db/seed.js';
import { env } from './env.js';

initializeDatabase();
seedDefaultCategories();

const app = new Hono();
const { api, importExportService, telegramBotService } = createAppContainer();

app.route('/api', api);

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

const server = serve(
  {
    fetch: app.fetch,
    port: env.port,
    hostname: '0.0.0.0',
  },
  (info) => {
    console.log(`Servidor rodando em http://localhost:${info.port}`);
    telegramBotService?.start();
  },
);

let shuttingDown = false;

async function gracefulShutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Recebido ${signal}; encerrando servidor...`);

  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });

  if (telegramBotService) {
    try {
      await telegramBotService.stop();
    } catch (err) {
      console.error('Erro ao encerrar bot do Telegram:', err);
    }
  }

  if (env.autoBackupOnShutdown) {
    try {
      const backup = await importExportService.createShutdownBackup();
      console.log(`Backup automático salvo: ${backup.filename} (${backup.sizeBytes} bytes)`);
    } catch (err) {
      console.error('Erro ao gerar backup automático no encerramento:', err);
    }
  }

  try {
    sqlite.pragma('wal_checkpoint(TRUNCATE)');
    sqlite.close();
  } catch (err) {
    console.error('Erro ao fechar SQLite:', err);
  }

  process.exit(0);
}

process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
