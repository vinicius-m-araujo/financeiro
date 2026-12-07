import { Hono } from 'hono';
import { count, eq } from 'drizzle-orm';
import { db, sqlite } from '../db/index.js';
import { categories, creditCards, purchasePlans, transactions } from '../db/schema.js';

export const healthRouter = new Hono();

healthRouter.get('/health', (c) => {
  const row = sqlite.prepare('SELECT 1 AS ok').get() as { ok: number };
  return c.json({
    status: 'ok',
    database: row.ok === 1 ? 'connected' : 'error',
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get('/overview', (c) => {
  const currentMonth = c.req.query('month') ?? new Date().toISOString().slice(0, 7);

  const monthTransactions = db
    .select()
    .from(transactions)
    .where(eq(transactions.competenceMonth, currentMonth))
    .all();

  const summary = monthTransactions.reduce(
    (acc, item) => {
      if (item.type === 'income') {
        acc.projectedIncomeCents += item.amountCents;
        if (item.status === 'paid') {
          acc.realizedIncomeCents += item.amountCents;
        }
      } else {
        acc.projectedExpenseCents += item.amountCents;
        if (item.status === 'paid') {
          acc.realizedExpenseCents += item.amountCents;
        }
      }
      return acc;
    },
    {
      realizedIncomeCents: 0,
      projectedIncomeCents: 0,
      realizedExpenseCents: 0,
      projectedExpenseCents: 0,
    },
  );

  const [{ categoryCount }] = db.select({ categoryCount: count() }).from(categories).all();
  const [{ cardCount }] = db.select({ cardCount: count() }).from(creditCards).all();
  const [{ planCount }] = db.select({ planCount: count() }).from(purchasePlans).all();

  return c.json({
    month: currentMonth,
    summary: {
      ...summary,
      realizedBalanceCents: summary.realizedIncomeCents - summary.realizedExpenseCents,
      projectedBalanceCents: summary.projectedIncomeCents - summary.projectedExpenseCents,
    },
    counts: {
      categories: categoryCount,
      creditCards: cardCount,
      purchasePlans: planCount,
      monthTransactions: monthTransactions.length,
    },
  });
});
