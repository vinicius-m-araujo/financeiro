import { Hono } from 'hono';
import { z } from 'zod';
import type { ImportExportService } from '../services/import-export-service.js';
import { parseJsonBody } from './error-handler.js';

const mappingSchema = z
  .object({
    dateColumn: z.string().min(1),
    descriptionColumn: z.string().min(1),
    amountColumn: z.string().min(1),
    invertSign: z.boolean().optional(),
  })
  .optional();

const previewSchema = z.object({
  csvText: z.string().min(1, 'Conteúdo CSV é obrigatório'),
  parserId: z.string().optional(),
  mapping: mappingSchema,
});

const commitSchema = previewSchema.extend({
  status: z.enum(['pending', 'paid']).default('paid'),
  categoryId: z.number().int().positive().nullable().optional(),
  accountId: z.number().int().positive().nullable().optional(),
  creditCardId: z.number().int().positive().nullable().optional(),
  competenceMonth: z.string().optional(),
});

export function createImportExportRouter(service: ImportExportService): Hono {
  const router = new Hono();

  router.post('/csv/preview', async (c) => {
    const body = await parseJsonBody(c, previewSchema);
    return c.json(service.previewCsv(body.csvText, body.parserId, body.mapping));
  });

  router.post('/csv/commit', async (c) => {
    const body = await parseJsonBody(c, commitSchema);
    return c.json(service.importCsv(body), 201);
  });

  router.get('/csv/template', (_c) => {
    const { filename, content } = service.getCsvTemplate();
    return new Response(content, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  });

  router.get('/csv/export', (c) => {
    const month = c.req.query('month');
    const { filename, content } = service.exportMonthCsv(month);
    return new Response(content, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  });

  router.get('/backup', async (_c) => {
    const { filename, data } = await service.createBackup();
    return new Response(new Uint8Array(data), {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  });

  router.post('/backup/snapshot', async (c) => {
    const force = c.req.query('force') === 'true';
    const result = await service.createSnapshotIfNeeded(force);
    return c.json(result, result.created ? 201 : 200);
  });

  router.get('/backups', async (c) => {
    const items = await service.listSavedBackups();
    return c.json({ items });
  });

  router.get('/backups/:filename', async (c) => {
    const { filename, data } = await service.getSavedBackupBuffer(c.req.param('filename'));
    return new Response(new Uint8Array(data), {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  });

  return router;
}
