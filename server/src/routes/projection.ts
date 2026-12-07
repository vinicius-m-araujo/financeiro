import { Hono } from 'hono';
import type { ProjectionService } from '../services/projection-service.js';

export function createProjectionRouter(service: ProjectionService): Hono {
  const router = new Hono();

  router.get('/', (c) => {
    const startMonth = c.req.query('startMonth');
    const rawMonths = c.req.query('months');
    const months = rawMonths ? Number(rawMonths) : 6;
    return c.json(service.getProjection(startMonth, months));
  });

  return router;
}
