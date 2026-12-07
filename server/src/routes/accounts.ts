import { Hono } from 'hono';
import { z } from 'zod';
import type { AccountService } from '../services/account-service.js';
import { parseIdParam, parseJsonBody } from './error-handler.js';

const createAccountSchema = z.object({
  name: z.string().trim().min(1, 'Nome é obrigatório'),
  type: z.enum(['checking', 'wallet', 'savings', 'other']).default('checking'),
  color: z.string().trim().min(1).default('#0ea5e9'),
});

const updateAccountSchema = z.object({
  name: z.string().trim().min(1).optional(),
  type: z.enum(['checking', 'wallet', 'savings', 'other']).optional(),
  color: z.string().trim().min(1).optional(),
  isArchived: z.boolean().optional(),
});

export function createAccountsRouter(service: AccountService): Hono {
  const router = new Hono();

  router.get('/', (c) => {
    const includeArchived = c.req.query('includeArchived') === 'true';
    return c.json({ items: service.list(includeArchived) });
  });

  router.post('/', async (c) => {
    const body = await parseJsonBody(c, createAccountSchema);
    const created = service.create(body);
    return c.json(created, 201);
  });

  router.patch('/:id', async (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID da conta');
    const body = await parseJsonBody(c, updateAccountSchema);
    const updated = service.update(id, body);
    return c.json(updated);
  });

  router.delete('/:id', (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID da conta');
    service.delete(id);
    return c.body(null, 204);
  });

  return router;
}
