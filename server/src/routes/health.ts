import { Hono } from 'hono';
import type { OverviewService } from '../services/overview-service.js';

export function createHealthRouter(
  overviewService: OverviewService,
  checkDatabase: () => boolean,
): Hono {
  const router = new Hono();

  router.get('/health', (c) => {
    const ok = checkDatabase();
    return c.json({
      status: ok ? 'ok' : 'error',
      database: ok ? 'connected' : 'error',
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/overview', (c) => {
    const month = c.req.query('month');
    return c.json(overviewService.getMonthlyOverview(month));
  });

  return router;
}
