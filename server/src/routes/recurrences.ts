import { Hono } from 'hono';
import { z } from 'zod';
import type { Clock } from '../domain/clock.js';
import type { RecurrenceService } from '../services/recurrence-service.js';
import { parseIdParam, parseJsonBody } from './error-handler.js';

const createRecurrenceSchema = z.object({
  description: z.string().trim().min(1, 'Descrição é obrigatória'),
  type: z.enum(['income', 'expense']),
  amountCents: z.number().int().positive('Valor deve ser maior que zero'),
  frequency: z.enum(['monthly', 'yearly']).default('monthly'),
  dayOfMonth: z.number().int().min(1).max(31).default(1),
  categoryId: z.number().int().positive().nullable().optional(),
  accountId: z.number().int().positive().nullable().optional(),
  creditCardId: z.number().int().positive().nullable().optional(),
  startMonth: z.string().min(1),
  endMonth: z.string().nullable().optional(),
  initialStatus: z.enum(['pending', 'paid']).optional(),
});

const updateRecurrenceSchema = createRecurrenceSchema.partial().extend({
  isActive: z.boolean().optional(),
});

const materializeSchema = z.object({
  month: z.string().optional(),
});

export function createRecurrencesRouter(service: RecurrenceService, clock: Clock): Hono {
  const router = new Hono();

  router.get('/', (c) => {
    return c.json({ items: service.list() });
  });

  router.post('/', async (c) => {
    const body = await parseJsonBody(c, createRecurrenceSchema);
    return c.json(service.create(body), 201);
  });

  router.patch('/:id', async (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID da recorrência');
    const body = await parseJsonBody(c, updateRecurrenceSchema);
    return c.json(service.update(id, body));
  });

  router.delete('/:id', (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID da recorrência');
    service.delete(id);
    return c.body(null, 204);
  });

  router.post('/materialize', async (c) => {
    const body = await parseJsonBody(c, materializeSchema);
    const month = body.month ?? clock.currentMonthKey();
    return c.json(service.materializeForMonth(month));
  });

  return router;
}
