import { Hono } from 'hono';
import { z } from 'zod';
import type { SavingsBoxService } from '../services/savings-box-service.js';
import { parseIdParam, parseJsonBody } from './error-handler.js';

const createBoxSchema = z.object({
  name: z.string().trim().min(1, 'Nome da caixinha é obrigatório'),
  targetAmountCents: z.number().int().positive('Meta deve ser maior que zero'),
  initialAmountCents: z.number().int().min(0).default(0),
  targetMonth: z.string().nullable().optional(),
  monthlyContributionCents: z.number().int().positive().nullable().optional(),
  createRecurringExpense: z.boolean().optional(),
  color: z.string().trim().min(1).default('#15803d'),
  notes: z.string().nullable().optional(),
});

const updateBoxSchema = z.object({
  name: z.string().trim().min(1).optional(),
  targetAmountCents: z.number().int().positive().optional(),
  targetMonth: z.string().nullable().optional(),
  color: z.string().trim().min(1).optional(),
  notes: z.string().nullable().optional(),
  isArchived: z.boolean().optional(),
});

const movementSchema = z.object({
  type: z.enum(['deposit', 'withdraw']),
  amountCents: z.number().int().positive('Valor deve ser maior que zero'),
  movementDate: z.string().optional(),
  notes: z.string().nullable().optional(),
  createTransaction: z.boolean().optional(),
});

export function createSavingsBoxesRouter(service: SavingsBoxService): Hono {
  const router = new Hono();

  router.get('/', (c) => {
    const includeArchived = c.req.query('includeArchived') === 'true';
    return c.json(service.list(includeArchived));
  });

  router.post('/', async (c) => {
    const body = await parseJsonBody(c, createBoxSchema);
    return c.json(service.create(body), 201);
  });

  router.patch('/:id', async (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID da caixinha');
    const body = await parseJsonBody(c, updateBoxSchema);
    return c.json(service.update(id, body));
  });

  router.delete('/:id', (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID da caixinha');
    service.delete(id);
    return c.body(null, 204);
  });

  router.get('/:id/movements', (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID da caixinha');
    return c.json({ items: service.listMovements(id) });
  });

  router.post('/:id/movements', async (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID da caixinha');
    const body = await parseJsonBody(c, movementSchema);
    return c.json(service.recordMovement(id, body), 201);
  });

  return router;
}
