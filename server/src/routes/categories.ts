import { Hono } from 'hono';
import { z } from 'zod';
import type { CategoryService } from '../services/category-service.js';
import { parseIdParam, parseJsonBody } from './error-handler.js';

const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'Nome é obrigatório'),
  type: z.enum(['income', 'expense', 'both']).default('expense'),
  color: z.string().trim().min(1).default('#64748b'),
});

const updateCategorySchema = z.object({
  name: z.string().trim().min(1).optional(),
  type: z.enum(['income', 'expense', 'both']).optional(),
  color: z.string().trim().min(1).optional(),
});

export function createCategoriesRouter(service: CategoryService): Hono {
  const router = new Hono();

  router.get('/', (c) => {
    return c.json({ items: service.list() });
  });

  router.post('/', async (c) => {
    const body = await parseJsonBody(c, createCategorySchema);
    const created = service.create(body);
    return c.json(created, 201);
  });

  router.patch('/:id', async (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID da categoria');
    const body = await parseJsonBody(c, updateCategorySchema);
    const updated = service.update(id, body);
    return c.json(updated);
  });

  router.delete('/:id', (c) => {
    const id = parseIdParam(c.req.param('id'), 'ID da categoria');
    service.delete(id);
    return c.body(null, 204);
  });

  return router;
}
