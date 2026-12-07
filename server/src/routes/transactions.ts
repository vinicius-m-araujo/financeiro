import { Hono } from 'hono';
import { z } from 'zod';
import type { Clock } from '../domain/clock.js';
import type { TransactionService } from '../services/transaction-service.js';
import { parseIdParam, parseJsonBody } from './error-handler.js';

const createTransactionSchema = z.object({
  description: z.string().trim().min(1, 'Descrição é obrigatória'),
  type: z.enum(['income', 'expense']),
  amountCents: z.number().int().positive('Valor deve ser maior que zero'),
  transactionDate: z.string().min(1),
  competenceMonth: z.string().optional(),
  status: z.enum(['pending', 'paid']).default('paid'),
  categoryId: z.number().int().positive().nullable().optional(),
  accountId: z.number().int().positive().nullable().optional(),
  creditCardId: z.number().int().positive().nullable().optional(),
  notes: z.string().nullable().optional(),
});

const updateTransactionSchema = createTransactionSchema.partial().extend({
  applyToFuture: z.boolean().optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(['pending', 'paid']),
});

function parseOptionalIntQuery(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export function createTransactionsRouter(service: TransactionService, clock: Clock): Hono {
  const router = new Hono();

  router.get('/', (c) => {
    const month = c.req.query('month') ?? clock.currentMonthKey();
    const type = c.req.query('type');
    const status = c.req.query('status');

    const items = service.list({
      month,
      type: type === 'income' || type === 'expense' ? type : undefined,
      status: status === 'pending' || status === 'paid' ? status : undefined,
      categoryId: parseOptionalIntQuery(c.req.query('categoryId')),
      accountId: parseOptionalIntQuery(c.req.query('accountId')),
      creditCardId: parseOptionalIntQuery(c.req.query('creditCardId')),
    });

    return c.json({ month, items });
  });

  router.post('/', async (c) => {
    const body = await parseJsonBody(c, createTransactionSchema);
    const created = service.create(body);
    return c.json(created, 201);
  });

  router.patch('/:id', async (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID do lançamento');
    const body = await parseJsonBody(c, updateTransactionSchema);
    const updated = service.update(id, body);
    return c.json(updated);
  });

  router.patch('/:id/status', async (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID do lançamento');
    const body = await parseJsonBody(c, updateStatusSchema);
    const updated = service.updateStatus(id, body.status);
    return c.json(updated);
  });

  router.delete('/:id', (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID do lançamento');
    service.delete(id);
    return c.body(null, 204);
  });

  return router;
}
