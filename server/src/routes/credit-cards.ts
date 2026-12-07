import { Hono } from 'hono';
import { z } from 'zod';
import type { Clock } from '../domain/clock.js';
import type { CreditCardService } from '../services/credit-card-service.js';
import { parseIdParam, parseJsonBody } from './error-handler.js';

const createCardSchema = z.object({
  name: z.string().trim().min(1, 'Nome do cartão é obrigatório'),
  closingDay: z.number().int().min(1).max(31),
  dueDay: z.number().int().min(1).max(31),
  limitCents: z.number().int().positive().nullable().optional(),
  color: z.string().trim().min(1).default('#8b5cf6'),
});

const updateCardSchema = createCardSchema.partial().extend({
  isArchived: z.boolean().optional(),
});

const payInvoiceSchema = z.object({
  month: z.string().optional(),
});

export function createCreditCardsRouter(service: CreditCardService, clock: Clock): Hono {
  const router = new Hono();

  router.get('/', (c) => {
    const includeArchived = c.req.query('includeArchived') === 'true';
    return c.json({ items: service.list(includeArchived) });
  });

  router.post('/', async (c) => {
    const body = await parseJsonBody(c, createCardSchema);
    return c.json(service.create(body), 201);
  });

  router.patch('/:id', async (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID do cartão');
    const body = await parseJsonBody(c, updateCardSchema);
    return c.json(service.update(id, body));
  });

  router.delete('/:id', (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID do cartão');
    service.delete(id);
    return c.body(null, 204);
  });

  router.get('/:id/invoice', (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID do cartão');
    const month = c.req.query('month') ?? clock.currentMonthKey();
    return c.json(service.getInvoice(id, month));
  });

  router.post('/:id/invoice/pay', async (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID do cartão');
    const body = await parseJsonBody(c, payInvoiceSchema);
    const month = body.month ?? clock.currentMonthKey();
    return c.json(service.payInvoice(id, month));
  });

  return router;
}
