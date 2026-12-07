import type { MonthlySummary, TransactionRecord } from './types.js';

export function calculateMonthlySummary(items: readonly TransactionRecord[]): MonthlySummary {
  const totals = items.reduce(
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

  return {
    ...totals,
    realizedBalanceCents: totals.realizedIncomeCents - totals.realizedExpenseCents,
    projectedBalanceCents: totals.projectedIncomeCents - totals.projectedExpenseCents,
  };
}
