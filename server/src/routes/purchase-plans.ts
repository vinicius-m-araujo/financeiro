import { Hono } from 'hono';
import { z } from 'zod';
import type { PurchasePlanService } from '../services/purchase-plan-service.js';
import { parseIdParam, parseJsonBody } from './error-handler.js';

const createPlanSchema = z.object({
  name: z.string().trim().min(1, 'Nome do plano é obrigatório'),
  estimatedAmountCents: z.number().int().positive('Valor estimado deve ser maior que zero'),
  installmentCount: z.number().int().min(1).max(120).default(1),
  creditCardId: z.number().int().positive().nullable().optional(),
  categoryId: z.number().int().positive().nullable().optional(),
  plannedStartMonth: z.string().min(1),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  isSimulated: z.boolean().default(true),
  notes: z.string().nullable().optional(),
});

const updatePlanSchema = createPlanSchema.partial().extend({
  status: z.enum(['planned', 'converted', 'discarded']).optional(),
});

const convertPlanSchema = z.object({
  purchaseDate: z.string().optional(),
});

export function createPurchasePlansRouter(service: PurchasePlanService): Hono {
  const router = new Hono();

  router.get('/', (c) => {
    return c.json({ items: service.list() });
  });

  router.post('/', async (c) => {
    const body = await parseJsonBody(c, createPlanSchema);
    return c.json(service.create(body), 201);
  });

  router.patch('/:id', async (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID do plano');
    const body = await parseJsonBody(c, updatePlanSchema);
    return c.json(service.update(id, body));
  });

  router.post('/:id/convert', async (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID do plano');
    const body = await parseJsonBody(c, convertPlanSchema);
    return c.json(service.convertToRealPurchase(id, body.purchaseDate));
  });

  router.delete('/:id', (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID do plano');
    service.delete(id);
    return c.body(null, 204);
  });

  return router;
}
