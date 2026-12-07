import { Hono } from 'hono';
import { z } from 'zod';
import type { InstallmentService } from '../services/installment-service.js';
import { parseIdParam, parseJsonBody } from './error-handler.js';

const createInstallmentSchema = z.object({
  description: z.string().trim().min(1, 'Descrição é obrigatória'),
  totalAmountCents: z.number().int().positive('Valor total deve ser maior que zero'),
  installmentCount: z.number().int().min(1).max(120),
  paidInstallmentsCount: z.number().int().min(0).max(120).default(0),
  purchaseDate: z.string().min(1),
  creditCardId: z.number().int().positive().nullable().optional(),
  accountId: z.number().int().positive().nullable().optional(),
  categoryId: z.number().int().positive().nullable().optional(),
  firstCompetenceMonth: z.string().optional(),
  notes: z.string().nullable().optional(),
});

export function createInstallmentsRouter(service: InstallmentService): Hono {
  const router = new Hono();

  router.get('/', (c) => {
    return c.json({ items: service.listGroups() });
  });

  router.post('/', async (c) => {
    const body = await parseJsonBody(c, createInstallmentSchema);
    return c.json(service.createPurchase(body), 201);
  });

  router.delete('/:id', (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID do parcelamento');
    service.deleteGroup(id);
    return c.body(null, 204);
  });

  return router;
}
