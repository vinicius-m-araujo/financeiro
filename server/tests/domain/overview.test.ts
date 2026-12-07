import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { calculateMonthlySummary } from '../../src/domain/overview.js';
import type { TransactionRecord } from '../../src/domain/types.js';

function makeTx(partial: Partial<TransactionRecord>): TransactionRecord {
  return {
    id: 1,
    description: 'Teste',
    type: 'expense',
    amountCents: 1000,
    transactionDate: '2026-12-07',
    competenceMonth: '2026-12',
    status: 'paid',
    categoryId: null,
    accountId: null,
    creditCardId: null,
    installmentGroupId: null,
    installmentNumber: null,
    installmentCount: null,
    recurringRuleId: null,
    source: 'manual',
    notes: null,
    createdAt: '2026-12-07T00:00:00.000Z',
    ...partial,
  };
}

describe('calculateMonthlySummary', () => {
  it('calcula realizado e projetado separando pago e pendente', () => {
    const summary = calculateMonthlySummary([
      makeTx({ type: 'income', amountCents: 500000, status: 'paid' }),
      makeTx({ type: 'income', amountCents: 100000, status: 'pending' }),
      makeTx({ type: 'expense', amountCents: 150000, status: 'paid' }),
      makeTx({ type: 'expense', amountCents: 50000, status: 'pending' }),
    ]);

    assert.deepEqual(summary, {
      realizedIncomeCents: 500000,
      projectedIncomeCents: 600000,
      realizedExpenseCents: 150000,
      projectedExpenseCents: 200000,
      realizedBalanceCents: 350000,
      projectedBalanceCents: 400000,
    });
  });
});
